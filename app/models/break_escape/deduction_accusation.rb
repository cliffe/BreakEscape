# frozen_string_literal: true

module BreakEscape
  # Accusation, settle and go below (personal-quests plan 1.6, 1.7, 4.2 and 4.6, slice 5).
  #
  # A case with `social.deduction.quests` settles a suspicion by a fight, not a verdict:
  #
  # * `deduction/accuse { suspect }` writes the fight-start record and answers `{ ok: true }` for every member in every
  #   deal. It carries no role, no outcome and no truth, and it does the same server work for both roles.
  # * `deduction/settle { suspect }` applies the outcome once the server holds a claimable KO and 4 s have passed since
  #   the record; `{ suspect, lost: true }` ends a fight the player lost. Both move the accusation with one
  #   compare-and-set on its `state` under the game row lock, so one KO settles once and a settle and a `lost` never both
  #   write. The lock is the controller's with_game_lock (@game.with_lock, which re-reads the row FOR UPDATE), so a
  #   second request that loaded the game before the first wrote still sees the settled record
  #   (deduction_body_search_lock_test.rb).
  # * `deduction/go_below { }` stamps the finale when a trigger is true, and freezes the case.
  # * The old verdict, close, retry, favour and finish routes are shut for a `quests` case: one refusal body for every
  #   suspect, role and value.
  #
  # Graded endings (opt-in; absent = the all-or-nothing fed rule and no grade):
  #   accusation.fedAt                  the altar is fed once this many calls were wrong (wronged + standing + altar)
  #   accusation.grades                 [{ max:, id: }] in rising `max`, read by the finaleGlobals kind `grade`
  #   accusation.noneStoppedGrade       a grade id: a night not fed in which no cultist was beaten takes this grade
  #                                     whatever the mistakes. The score still reads the mistakes' grade.
  #
  # The record is `deduction.accusations[suspect] = { at, state: open|settled|lost|closed, result? }`. It is server-only:
  # the client case view lists only which members were accused. Everything here runs only for a `quests` case.
  #
  # Config (all server-side, under `social.deduction`):
  #   accusation.wrongKoTriggersFinale  false by default (owner call Q3, plan recommendation a): when true, a wrong KO is
  #                                     a fifth finale trigger. The +25 tide and the harder boss apply either way.
  #   accusation.minFightMs             the wait between the record and a settle (default 4000)
  #   accusation.onLost                 the action list a lost fight runs (the `lost_fight` tide source)
  #   accusation.finaleRoom             the room go below unlocks (the undercroft)
  #   accusation.searchBody             false by default. When true a KO settles nothing: the record stays open until
  #                                     the player searches the body (settle with `search: true`; a settle without it
  #                                     is refused `not_searched`), the page-load settle is off, and only a beaten
  #                                     member's settle earns their cells. Before the search nothing differs by role.
  #   quests.<member>.onBeaten / onWronged   the action lists of a settled cultist and a settled innocent
  module DeductionAccusation
    extend ActiveSupport::Concern

    NOT_AVAILABLE = { ok: false, reason: 'not_available' }.freeze
    DEFAULT_MIN_FIGHT_MS = 4000
    ACCUSATION_STATES = %w[open settled lost closed].freeze
    # States a settle can move to `settled`: `lost` is here for a lost call that beat the member's KO to the server.
    SETTLEABLE_STATES = %w[open lost].freeze
    LOST_TOKEN_SLOTS = 3

    # The authored accusation config, or {}.
    def deduction_accusation_config
      cfg = deduction_config
      cfg.is_a?(Hash) && cfg['accusation'].is_a?(Hash) ? cfg['accusation'] : {}
    end

    # accusation.reportIn false: the mission has no "Report in", so the call is refused and says nothing about whether anyone is left.
    def deduction_report_in?
      deduction_accusation_config['reportIn'] != false
    end

    # accusation.searchBody: the KO waits for a search of the body before it settles.
    def deduction_search_body?
      deduction_accusation_config['searchBody'] == true
    end

    # The cells a settled member's answer carries: the member's favour cells, or with searchBody only a beaten member's.
    def deduction_settle_cells(suspect)
      return [] if deduction_search_body? && deduction_accusations.dig(suspect, 'result') != 'beaten'
      return deduction_suspect_cells(suspect) if BreakEscape::TopicClues.on?(scenario_data)

      deduction_favour_cells(suspect)
    end

    # The fight-start records ({ suspect => { at, state, result? } }); {} without any.
    def deduction_accusations
      rec = deduction_record
      rec.is_a?(Hash) && rec['accusations'].is_a?(Hash) ? rec['accusations'] : {}
    end

    def deduction_finale?
      rec = deduction_record
      rec.is_a?(Hash) && rec['finale'].is_a?(Hash)
    end

    # Members the player has accused (any state): a closed quest. Bounded by the member list.
    def deduction_accused_members
      deduction_accusations.keys & deduction_suspects
    end

    # One refusal body for the old verdict, close, retry, favour and finish routes of a `quests` case. Never an outcome.
    def deduction_not_available
      { status: :unprocessable_entity, body: NOT_AVAILABLE.dup }
    end

    # POST deduction/accuse { suspect }. The answer is `{ ok: true }` for every member that may be accused, whatever the
    # deal; refusals are `{ ok: false, reason }` and name no role.
    def do_deduction_accuse!(params)
      return deduction_no_case unless deduction_quests_case?

      s = params['suspect'].to_s
      return accusation_refusal('not_accusable') unless deduction_suspects.include?(s)
      return accusation_refusal('finale') if deduction_finale?

      outcome = open_deduction_accusation!(s)
      return accusation_refusal(outcome) if outcome.is_a?(String)

      save! if outcome == :opened
      { status: :ok, body: { ok: true } }
    end

    # The one place an accusation opens (accuse and the revolver's shot). Does not save. Returns :open (already open),
    # :opened (written now) or a refusal reason. Reads nothing that depends on the role: `revealed` and `settled` follow
    # only the player's own public acts, and the KO record is the browser's.
    def open_deduction_accusation!(suspect)
      return 'not_dealt' if deduction_topic_undealt? # a failed topic deal: no truth to settle against (fix A2, step 5)

      accusations = (deduction_record!['accusations'] ||= {})
      current = accusations[suspect]
      return :open if current.is_a?(Hash) && current['state'] == 'open'
      return 'not_available' if current.is_a?(Hash) && current['state'] == 'settled'
      return 'not_available' if deduction_member_revealed?(suspect)
      return 'defeated' if npc_defeated?(suspect)

      accusations[suspect] = { 'at' => accusation_now_ms, 'state' => 'open' }
      # topicClues.earlyCatch: whether the player's found cells prove the person at this moment. Server-only, and the
      # same answer either way: only a settle that beats the member reads it.
      accusations[suspect]['proved'] = true if topic_early_catch_proved?(suspect)
      :opened
    end

    # --- The revolver's shot (EH1, T4 4.4; GUN_BUILD security points 1-8) -------------------------------------------
    #
    # social.deduction.shot { roundsGlobal, rounds, noiseSource, bossFraction, staffCool }. The rounds are a server-owned
    # global (client_unwritable_global_names through deduction_global_names_in), seeded by initialize_player_state, so
    # both Start over paths (clear_run_state!) put them back. POST deduction/shot { target, members, shotId } does, in
    # order under the game lock: the shotId repeat check, eligibility, the spend, the accusations (before the finale,
    # through open_deduction_accusation!), the noise (before the finale), the answer. It never settles, never reads the
    # truth or a cell, and answers `{ ok: true, rounds: n }` for every deal. Staff ids are never read.
    SHOT_REFUSALS = %w[empty bad_target finale_calm busy not_here not_dealt].freeze
    SHOT_ID_PATTERN = /\A[A-Za-z0-9_-]{1,64}\z/.freeze
    SHOT_IDS_KEPT = 8
    SHOT_MEMBERS_MAX = 32
    SHOT_DEFAULT_ROUNDS = 6
    GUN_ITEM_TYPE = 'revolver'

    # The rounds global a shot config names, or nil. Shared with DeductionCase.deduction_global_names_in.
    def self.shot_rounds_global(shot)
      name = shot.is_a?(Hash) ? shot['roundsGlobal'] : nil
      name.is_a?(String) && name.match?(/\A[A-Za-z][A-Za-z0-9_]{0,63}\z/) ? name : nil
    end

    # The config of a quests case that declares the shot, else nil (the route then answers 404).
    def deduction_shot_config
      return nil unless deduction_quests_case?

      shot = deduction_config['shot']
      DeductionAccusation.shot_rounds_global(shot) ? shot : nil
    end

    def deduction_shot_max_rounds(shot)
      n = shot['rounds']
      n.is_a?(Integer) && n.between?(1, 20) ? n : SHOT_DEFAULT_ROUNDS
    end

    # Rounds left: the stored global, clamped; a game seeded before the config has the full count.
    def deduction_shot_rounds_left(shot)
      max = deduction_shot_max_rounds(shot)
      g = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      v = g[DeductionAccusation.shot_rounds_global(shot)]
      v.is_a?(Integer) ? v.clamp(0, max) : max
    end

    # initialize_player_state: a fresh run (creation, either Start over) starts with the full count. A value already
    # stored is kept, since initialize_player_state also runs on a live game.
    def seed_shot_rounds!
      shot = deduction_shot_config if scenario_data.is_a?(Hash)
      return unless shot

      g = (player_state['globalVariables'] ||= {})
      name = DeductionAccusation.shot_rounds_global(shot)
      g[name] = deduction_shot_max_rounds(shot) unless g[name].is_a?(Integer)
    end

    # POST deduction/shot. See the block comment above.
    def do_deduction_shot!(params)
      shot = deduction_shot_config
      return { status: :not_found, body: nil } unless shot

      shot_id = params['shotId']
      return shot_refusal('bad_target') unless shot_id.is_a?(String) && shot_id.match?(SHOT_ID_PATTERN)

      done = deduction_shot_repeat(shot_id)
      return deduction_shot_repeat_answer(*done) if done

      # shot.accuses "target" (opt-in): the shot accuses its target only, and only one the player stands beside
      target_only = shot['accuses'] == 'target'
      refusal = deduction_shot_refusal(shot, params['target'])
      refusal ||= deduction_shot_target_refusal(params['target']) if target_only
      return shot_refusal(refusal) if refusal

      finale = deduction_finale?
      # T5 S3: a tide creature (the scenario's own `tideCreature` flag, never the request) is shot with no accusation;
      # the round and the noise still count.
      creature = find_npc_in_scenario(params['target'].to_s)&.dig('tideCreature') == true
      accused = finale || creature ? [] : deduction_shot_named(params['target'].to_s, target_only ? [] : params['members'])
      # A failed topic deal refuses the accusation (not_dealt): a shot whose own target is a member is refused before any
      # write; one at a fighter still fires, and the calm members in its line are left out, which the answer says
      # (members: false) so the browser turns none of them
      left_out = false
      if accused.any? && deduction_topic_undealt?
        return shot_refusal('not_dealt') if accused.include?(params['target'].to_s)

        accused = []
        left_out = true
      end

      left = deduction_shot_rounds_left(shot) - 1
      write_server_globals!(DeductionAccusation.shot_rounds_global(shot) => left) # the answer carries the count
      deduction_shot_accuse!(params['target'].to_s, accused)
      noise = shot['noiseSource']
      apply_doom_source!(noise, server: true) if !finale && noise.is_a?(String) && !noise.empty?
      rec = deduction_record!
      rec['shots'] = (Array(rec['shots']).select { |e| e.is_a?(Array) } + [left_out ? [shot_id, left, false] : [shot_id, left]]).last([SHOT_IDS_KEPT, deduction_shot_max_rounds(shot)].max) # every round's id
      save!
      body = { ok: true, rounds: left }
      body[:members] = false if left_out
      { status: :ok, body: body }
    end

    private

    # A repeat's answer: the stored count and the tide as it stands now (the public view the first answer carried, so a
    # browser whose first answer was lost can still draw the noise). No effects, nothing spent, nothing saved.
    def deduction_shot_repeat_answer(left, members = nil)
      body = { ok: true, rounds: left }
      body[:members] = false if members == false
      view = doom_client_view
      body[:doom] = view if view
      { status: :ok, body: body }
    end

    # [rounds left, false if members were left out] of a shot already spent under this id, or nil.
    def deduction_shot_repeat(shot_id)
      entry = Array(deduction_record&.dig('shots')).find { |e| e.is_a?(Array) && e[0] == shot_id }
      entry && entry[1].is_a?(Integer) ? entry[1..2] : nil
    end

    # The first refusal that applies, or nil. Reads nothing role-dependent: the inventory, the rounds, the scenario's
    # member and fighter lists, the browser's KO record and (in the finale) the stamped record's public standing list.
    def deduction_shot_refusal(shot, target)
      return 'busy' if deduction_record&.dig('closed') == true
      return 'bad_target' unless deduction_revolver_held?
      return 'empty' unless deduction_shot_rounds_left(shot).positive?
      return 'bad_target' unless target.is_a?(String) && !target.empty? && !npc_defeated?(target)

      if deduction_suspects.include?(target)
        # In the finale a member is a target only while standing at the rite (public once stamped); calm ones refuse
        return 'finale_calm' if deduction_finale? && !Array(deduction_record.dig('finale', 'standing')).include?(target)

        return nil
      end
      return nil if deduction_rite_figure_standing?(target)

      deduction_shot_fighter?(target) ? nil : 'bad_target'
    end

    # shot.accuses "target", after deduction_shot_refusal passed. Only a NEW accusation of a suspect is checked: a
    # settled or revealed one refuses; an open one (still standing, so mid-fight, maybe through a door) is the
    # finishing blow and skips the room. Finale shots, rite figures, fighters and the creature skip it all.
    def deduction_shot_target_refusal(target)
      return nil if deduction_finale? || !deduction_suspects.include?(target)

      current = deduction_accusations[target]
      return nil if current.is_a?(Hash) && current['state'] == 'open'
      return 'bad_target' if (current.is_a?(Hash) && current['state'] == 'settled') || deduction_member_revealed?(target)

      here = player_state['currentRoom']
      here.is_a?(String) && !here.empty? && deduction_npc_server_room(target) == here ? nil : 'not_here'
    end

    # The room the server places an NPC in: its npcs_added room if the server moved it, else its scenario room; nil
    # once it has left (hidden by the browser's synced visibility, or departed by the case record).
    def deduction_npc_server_room(npc_id)
      vis = player_state['npcVisibility'].is_a?(Hash) ? player_state['npcVisibility'] : {}
      return nil if vis[npc_id] == false || deduction_quest_departed_npcs[npc_id] == false

      states = player_state['room_states'].is_a?(Hash) ? player_state['room_states'] : {}
      states.each do |rid, st|
        return rid if st.is_a?(Hash) && Array(st['npcs_added']).any? { |n| n.is_a?(Hash) && n['id'] == npc_id }
      end
      return nil if states.values.any? { |st| st.is_a?(Hash) && Array(st['npcs_removed']).include?(npc_id) }

      DeductionRoutes.npc_room(scenario_data, npc_id)
    end

    # A robed copy at the rite (accusation.riteMembers): a target only once the finale is stamped and only for a member
    # still standing, the same rule that serves the figure to the browser (apply_finale_payload!). Any other copy
    # answers 'bad_target' like an unknown id, so the refusal tells nobody who is at the rite.
    def deduction_rite_figure_standing?(npc_id)
      return false unless deduction_finale?

      rite = deduction_accusation_config['riteMembers']
      member = rite.is_a?(Hash) ? rite.key(npc_id) : nil
      !member.nil? && Array(deduction_record.dig('finale', 'standing')).include?(member)
    end

    # A non-member target: a room NPC with an authored hostile block (not a bystander), never nonCombatant, never a
    # phone or account-only record. Staff and townsfolk have no such block, so they refuse. Members' roles never enter.
    def deduction_shot_fighter?(npc_id)
      npc = find_npc_in_scenario(npc_id)
      return false unless npc.is_a?(Hash) && npc['nonCombatant'] != true && npc['npcType'] != 'phone'
      return false if AccessIdentities.account_only?(npc)

      authored_fighter?(npc)
    end

    def deduction_revolver_held?
      Array(player_state['inventory']).any? do |item|
        next false unless item.is_a?(Hash)
        next false if BreakEscape::ItemIdentity.client_forged?(item)

        item['type'] == GUN_ITEM_TYPE || item['scenarioData']&.dig('type') == GUN_ITEM_TYPE
      end
    end

    # The suspects a shot names (its target and, unless shot.accuses is "target", the members), sorted. Reads no role.
    def deduction_shot_named(target, members)
      named = Array(members).first(SHOT_MEMBERS_MAX).grep(String)
      named << target
      (named.uniq & deduction_suspects).sort
    end

    # Before the finale: an accusation on every named member (and a member target), in a fixed order (deduction_shot_named). Unknown or
    # ineligible ids are dropped silently; nothing is echoed.
    def deduction_shot_accuse!(target, named)
      named.each do |s|
        outcome = open_deduction_accusation!(s)
        backdate_shot_accusation!(s) if s == target && !outcome.is_a?(String)
      end
    end

    # The shot's own target goes down at once, so its accusation counts as minFightMs old and the search that
    # follows isn't too_soon. The round is the cost. The same for either role.
    def backdate_shot_accusation!(target)
      record = deduction_record!['accusations'][target]
      record['at'] = [record['at'].to_i, accusation_now_ms - accusation_min_fight_ms].min
    end

    def shot_refusal(reason)
      { status: :unprocessable_entity, body: { ok: false, reason: SHOT_REFUSALS.include?(reason) ? reason : 'bad_target' } }
    end

    public

    # POST deduction/settle { suspect, lost? }. Applies the outcome once; a repeat answers the stored effects.
    def do_deduction_settle!(params)
      return deduction_no_case unless deduction_quests_case?

      prune_deduction_effects!
      s = params['suspect'].to_s
      return accusation_refusal('not_accusable') unless deduction_suspects.include?(s)
      return accusation_refusal('finale') if deduction_finale?
      return accusation_refusal('not_dealt') if deduction_topic_undealt?

      current = deduction_accusations[s]
      return accusation_refusal('no_accusation') unless current.is_a?(Hash)

      lost = params['lost'] == true || params['lost'].to_s == 'true'
      search = params['search'] == true || params['search'].to_s == 'true'
      return settle_answer(s, current) if current['state'] == 'settled'
      return lost_repeat_answer(s, current) if lost && current['state'] == 'lost'
      # A `lost` that beat the member's KO sync to the server: the KO arrived after, so the beaten member still settles
      return accusation_refusal('not_open') unless settleable_state?(current, lost, s)

      if lost && !npc_defeated?(s)
        apply_lost_fight!(s)
      else
        # searchBody: only a search of the body settles a KO, so no older caller can learn the role at the knockout
        return accusation_refusal('not_searched') if deduction_search_body? && !search
        return accusation_refusal('not_defeated') unless npc_defeated?(s)
        return accusation_refusal('too_soon') unless accusation_fight_long_enough?(current)

        apply_settle!(s)
      end
    end

    # POST deduction/rite. Read-only (plan 1.6): the tide, the drift and the causes the rite screen lists, from the doom
    # record. Nothing about a role: every cause is a source the player's own act applied, and a source never applied has
    # no line. No count of members, cultists or anything unrevealed. Does not save and takes no lock.
    def do_deduction_rite!(_params = {})
      return deduction_no_case unless deduction_quests_case?

      view = doom_rite_view
      unless view
        body = { ok: true, level: nil, causes: [], drift: 0, finale: deduction_finale? }
        return { status: :ok, body: body.merge(deduction_last_mistake) }
      end

      body = { ok: true, level: view['level'], max: view['max'], drift: view['drift'], causes: view['causes'],
               finale: deduction_finale? }
      body[:start] = view['start'] if view['start']
      if deduction_fed_by_known_acts?
        body[:fed] = true
        body[:lostBy] = deduction_known_mistakes.symbolize_keys # why it is lost: the counts that reached fedAt
      end
      { status: :ok, body: body.merge(deduction_last_mistake) }
    end

    # The night is already lost by what the player has been told: innocents wronged and cultists helped onto the altar
    # reach `accusation.fedAt`. Cultists still standing count at go below but are left out here, since saying so would
    # tell the player how many are hidden.
    def deduction_fed_by_known_acts?
      fed_at = deduction_accusation_config['fedAt']
      fed_at.is_a?(Integer) && deduction_known_mistakes.values.sum >= fed_at
    end

    # The mistakes the player has been told of: innocents wronged, and cultists helped onto the altar.
    def deduction_known_mistakes
      handed = deduction_quests_handed
      { 'wrong' => deduction_accusations.count { |_s, a| a.is_a?(Hash) && a['result'] == 'wronged' },
        'helped' => deduction_suspects.count { |s| handed.include?(s) && deduction_quest_revealed_global?(s) } }
    end

    # `{ lastMistake: counts }` when the known count stands one below `accusation.fedAt`, else {}. Read from the
    # player's own acts alone, so it says the same whether or not a cultist is still standing.
    def deduction_last_mistake
      fed_at = deduction_accusation_config['fedAt']
      return {} unless fed_at.is_a?(Integer)

      known = deduction_known_mistakes
      known.values.sum == fed_at - 1 ? { lastMistake: known } : {}
    end

    # POST deduction/go_below. Stamps the finale once a trigger is true; one-way, and it freezes the case.
    def do_deduction_go_below!(_params = {})
      return deduction_no_case unless deduction_quests_case?

      prune_deduction_effects!
      rec = deduction_record!
      return go_below_answer(rec['finale']['trigger'], deduction_settled_members) if deduction_finale?

      trigger = deduction_finale_trigger
      return accusation_refusal('no_trigger') unless trigger

      settled = deduction_settle_down_at_go_below!
      return accusation_refusal('not_available') unless settled

      rec = deduction_record! # a settle saves, which can replace player_state's hashes
      # Read before the open records close. Every downed member has settled by now, so the open records left belong to
      # members still standing.
      solved = deduction_case_solved_at_go_below?
      (rec['accusations'] || {}).each_value { |a| a['state'] = 'closed' if a.is_a?(Hash) && a['state'] == 'open' }
      finale = deduction_finale_record(trigger)
      # The stamp settles the doom level (ENG3), but this request's own lists still apply theirs, in the same order
      doom_going_below do
        rec['finale'] = finale
        write_server_globals!('pq_finale' => true)
        write_server_globals!(deduction_finale_display_globals(finale))
        write_server_globals!(deduction_finale_globals(finale))
        room = deduction_accusation_config['finaleRoom']
        unlock_room!(room) if room.is_a?(String) && !room.empty?
        run_go_below_effects!(finale)
        settle_solved_task_at_go_below!(solved)
        save!
      end
      go_below_answer(trigger, settled)
    end

    # POST deduction/report_in (PQ S7a): the player's own opt-in. The answer is `{ ok: true }` and nothing else, in every
    # deal and at every moment; the one write (`pq_all_revealed`) happens only when every cultist is already public, and
    # the same work (a read, a save) runs either way, so neither the body nor the timing tells a deal apart.
    # With accusation.reportIn false it refuses before it looks at anything, the same way at every moment.
    def do_deduction_report_in!(_params = {})
      return deduction_no_case unless deduction_quests_case? && deduction_report_in?

      deduction_record!
      write_server_globals!('pq_all_revealed' => true) if deduction_all_cultists_revealed?
      save!
      { status: :ok, body: { ok: true } }
    end

    # The stamped record's tier index (0-based) from the doom level against the public `tiers`; 0 without either.
    def deduction_tier_index
      level = doom_level
      tiers = deduction_config.is_a?(Hash) ? Array(deduction_config['tiers']) : []
      return 0 unless level.is_a?(Numeric)

      idx = 0
      tiers.each_with_index { |t, i| idx = i if t.is_a?(Hash) && t['at'].is_a?(Numeric) && level >= t['at'] }
      idx
    end

    # The go-below record (plan 2.4): everything the finale payload, scaling, credits and effects read.
    def deduction_finale_record(trigger)
      tiers = Array(deduction_config['tiers'])
      idx = deduction_tier_index
      cultists = deduction_suspects.select { |s| deduction_guilty?(s) }
      handed = deduction_quests_handed
      altar = cultists.select { |s| handed.include?(s) && deduction_quest_revealed_global?(s) }
      beaten = deduction_accusations.select { |_s, a| a.is_a?(Hash) && a['result'] == 'beaten' }.keys
      wronged = deduction_accusations.select { |_s, a| a.is_a?(Hash) && a['result'] == 'wronged' }.keys.sort
      standing = (cultists - altar - beaten).sort
      # Every cultist is on the altar and nobody else was rewarded: `handed` holds staff ids as well as members, so a staff
      # reward taken from an innocent breaks it too
      lost = (wronged + standing + altar).sort
      fed_at = deduction_accusation_config['fedAt']
      fed = if fed_at.is_a?(Integer)
        lost.length >= fed_at
      else
        cultists.any? && (cultists - altar).empty? && handed.all? { |s| cultists.include?(s) } && wronged.empty?
      end
      rec = { 'at' => accusation_now_ms, 'trigger' => trigger, 'tier' => tiers.dig(idx, 'label').to_s, 'tierIndex' => idx,
              'altar' => altar.sort, 'wronged' => wronged, 'standing' => standing, 'fed' => fed, 'lost' => lost,
              'mistakes' => lost.length }
      rec['credits'] = deduction_finale_credits(rec, beaten, handed, cultists)
      rec
    end

    def deduction_quest_revealed_global?(suspect)
      global_true?("pq_#{suspect}_revealed")
    end

    # Per member, then per other quest giver, the credits line for the outcome the player's own acts gave. Authored under
    # `accusation.credits.<id>.<outcome>`; an id with no template for an outcome gets no line. `errand_open` (a quest the
    # player took on and never handed in) replaces `untouched` where it is authored. A quest giver who is not a member
    # has `errand_done` and `errand_open` only, and no line for a quest never taken on.
    def deduction_finale_credits(rec, beaten, handed, cultists)
      cfg = deduction_accusation_config['credits']
      return [] unless cfg.is_a?(Hash)

      members = deduction_suspects.filter_map do |s|
        outcome = if rec['wronged'].include?(s) then 'wronged'
        elsif beaten.include?(s) then 'beaten'
        elsif rec['altar'].include?(s) then 'handed_cultist'
        elsif handed.include?(s) && !cultists.include?(s) then 'helped_innocent'
        elsif rec['standing'].include?(s) then 'standing'
        elsif deduction_quest_taken?(s) && deduction_credits_line(cfg, s, 'errand_open') then 'errand_open'
        else 'untouched'
        end
        deduction_credits_line(cfg, s, outcome)
      end
      members + (deduction_quests.keys - deduction_suspects).filter_map do |s|
        next deduction_credits_line(cfg, s, 'errand_done') if handed.include?(s)

        deduction_credits_line(cfg, s, 'errand_open') if deduction_quest_taken?(s)
      end
    end

    # The stamped credits as the browser gets them. The stamp is made before the undercroft, so a member "standing" there
    # may still be put down in their robes: with a `standing_downed` text the entry names the robed figure and carries that
    # line, and the browser picks it when the figure is down at the credits. A figure already down (a reload) gets the
    # line here. Words only: the record, the mistakes and the grade never change.
    def deduction_served_credits
      finale = deduction_record&.dig('finale')
      return [] unless finale.is_a?(Hash)

      cfg = deduction_accusation_config
      rite = cfg['riteMembers'].is_a?(Hash) ? cfg['riteMembers'] : {}
      standing = Array(finale['standing'])
      Array(finale['credits']).map do |entry|
        entry = entry.deep_dup
        next entry unless entry.is_a?(Hash) && standing.include?(entry['npc']) && rite[entry['npc']].is_a?(String)

        downed = deduction_credits_line(cfg['credits'] || {}, entry['npc'], 'standing_downed')
        next entry unless downed
        next downed if npc_defeated?(rite[entry['npc']])

        entry.merge('figure' => rite[entry['npc']], 'downedLine' => downed['line'])
      end
    end

    # Whether the player took the quest on: the global the ask's ink sets, which also lists it on the Quests page. The
    # client can write it, so it only ever picks a credits line, never a score or a grade.
    def deduction_quest_taken?(npc_id)
      global_true?("pq_#{npc_id}_taken")
    end

    def deduction_credits_line(cfg, npc_id, outcome)
      line = cfg.dig(npc_id, outcome) if cfg[npc_id].is_a?(Hash)
      { 'npc' => npc_id, 'line' => line } if line.is_a?(String) && !line.empty?
    end

    # The display globals every go-below writes (plan 2.4): scaling and credits read the record, never these.
    def deduction_finale_display_globals(finale)
      { 'pq_finale_tier' => finale['tierIndex'], 'pq_altar_waves' => finale['altar'].length,
        'pq_wrong_kos' => finale['wronged'].length }
    end

    # `accusation.finaleGlobals`: { global => kind }, derived from the record. Values are capped scalars or booleans, never
    # absent.
    def deduction_finale_globals(finale)
      cfg = deduction_accusation_config['finaleGlobals']
      return {} unless cfg.is_a?(Hash)

      cfg.each_with_object({}) do |(key, kind), out|
        out[key.to_s] = case kind
        when 'tier_index' then finale['tierIndex']
        when 'tier_index_ge_1' then finale['tierIndex'] >= 1
        when 'standing' then [finale['standing'].length, 2].min
        when 'wronged' then [finale['wronged'].length, 3].min
        when 'altar' then finale['altar'].length
        when 'none_standing' then finale['standing'].empty?
        when 'fed' then finale['fed'] == true
        when 'grade' then deduction_finale_grade(finale)
        when 'lost_ids' then Array(finale['lost']).join(',')
        when 'rite_stopped' then topic_finale_won?(finale)
        when 'none_stopped' then topic_none_stopped?
        end
      end.compact
    end

    # The ending's grade (finaleGlobals kind `grade`): "fed", else `accusation.noneStoppedGrade` when it is set and no
    # cultist was beaten, else the grade the mistakes give. Read only at the stamp. Never nil: a nil would drop the
    # global from the write.
    def deduction_finale_grade(finale)
      return 'fed' if finale['fed'] == true

      none = deduction_accusation_config['noneStoppedGrade']
      return none if none.is_a?(String) && !none.empty? && topic_none_stopped?

      deduction_mistakes_grade(finale)
    end

    # "fed", else the first `accusation.grades` entry whose `max` covers the mistakes, else the last. The score reads
    # this one (topic_finale_won?), so noneStoppedGrade changes the words of the ending and never the score.
    def deduction_mistakes_grade(finale)
      return 'fed' if finale['fed'] == true

      grades = Array(deduction_accusation_config['grades']).grep(Hash)
      entry = grades.find { |g| g['max'].is_a?(Integer) && g['max'] >= finale['mistakes'].to_i } || grades.last
      entry.to_h['id'].to_s
    end

    # The `onGoBelow` lists expanded for the record: always, then the tier's, then one copy per standing member and per
    # altar member with `{s}` replaced. Pure data, in a fixed order.
    def deduction_go_below_actions(finale)
      cfg = deduction_accusation_config['onGoBelow']
      return [] unless cfg.is_a?(Hash)

      by_tier = cfg['byTier'].is_a?(Hash) ? cfg['byTier'] : {}
      tier_list = by_tier.find { |k, _| k.to_s.casecmp?(finale['tier'].to_s) || k.to_s == finale['tierIndex'].to_s }&.last
      out = Array(cfg['always']) + Array(tier_list)
      out += finale['standing'].flat_map { |s| go_below_template(cfg['perStanding'], s) }
      out + finale['altar'].flat_map { |s| go_below_template(cfg['perAltar'], s) }
    end

    # NPC ids a standing member's `perStanding` lose_ally takes upstairs once the finale is stamped.
    def deduction_finale_departed_npcs
      return {} unless deduction_finale?

      cfg = deduction_accusation_config['onGoBelow']
      return {} unless cfg.is_a?(Hash)

      Array(deduction_record.dig('finale', 'standing')).each_with_object({}) do |s, out|
        go_below_template(cfg['perStanding'], s).each do |a|
          out[a['npc']] = false if a['type'] == 'lose_ally' && a['leave'] != false && a['npc'].is_a?(String)
        end
      end
    end

    # The first true finale trigger (plan 1.6), or nil. Triggers 1 to 4 and the optional fifth; the answer carries only
    # the name, and each is true only from the player's own public acts.
    def deduction_finale_trigger
      return 'all_revealed' if deduction_report_in? && global_true?('pq_all_revealed') && deduction_all_cultists_revealed?
      return 'tide' if deduction_tide_full?
      return 'seal' if global_true?('pq_seal')
      return 'last_bell' if global_true?('pq_last_bell')
      return 'wrong_ko' if deduction_accusation_config['wrongKoTriggersFinale'] == true && deduction_wrong_ko?

      nil
    end

    # True when a settle is due for a game that has not loaded yet: an open record whose member has a KO record and whose
    # fight has lasted long enough. Reads only the loaded copy (the bootstrap check).
    def deduction_settle_due?
      return false unless deduction_quests_case? && !deduction_finale?
      return false if deduction_search_body? # the KO waits for the player's search of the body

      deduction_accusations.any? do |s, a|
        a.is_a?(Hash) && SETTLEABLE_STATES.include?(a['state']) && npc_defeated?(s) && accusation_fight_long_enough?(a)
      end
    end

    # The case-read settle: a call lost on the network still lands, as pending effects the bootstrap sends. Returns true
    # when anything was applied (the caller saves).
    def deduction_settle_due!
      return false unless deduction_settle_due?

      changed = false
      deduction_accusations.keys.sort.each do |s|
        a = deduction_accusations[s]
        next unless a.is_a?(Hash) && SETTLEABLE_STATES.include?(a['state']) && npc_defeated?(s) && accusation_fight_long_enough?(a)

        changed = true if apply_settle!(s)
      end
      changed
    rescue BreakEscape::DeductionCase::InvalidCase => e
      # A rule set the truth cannot grade must not fail the whole load; the settle route answers it instead
      Rails.logger.warn "[deduction] case-read settle skipped: #{e.message}"
      changed
    end

    private

    # Every knock-out counts as settled at go below, however recent the fight: the case freezes here, so there is no
    # lost fight left to race. Returns the members settled, or nil when the case cannot be graded.
    def deduction_settle_down_at_go_below!
      # nothing is recorded for influence: these people were never shown to the player (CONTRACT 11.2)
      without_influence do
        deduction_accusations.keys.sort.select do |s|
          a = deduction_accusations[s]
          a.is_a?(Hash) && SETTLEABLE_STATES.include?(a['state']) && npc_defeated?(s) && apply_settle!(s)
        end
      end
    rescue BreakEscape::DeductionCase::InvalidCase => e
      Rails.logger.warn "[deduction] go below settle refused: #{e.message}"
      nil
    end

    # accusation.searchBody, KO2 item 3: a mission that ends by its missionConclusion aim (a task, a flag credit or the
    # credits' /conclude) rather than by go below still settles every downed, unsearched member first, so the score and
    # the snapshot count them as go below would. Nothing without the option, after the stamp, or while a settle is
    # already running (apply_settle! can skip the solved task, which re-enters check_mission_conclusion). Saves.
    def deduction_settle_before_end!
      return false unless deduction_search_body? && deduction_quests_case? && !deduction_finale?
      return false if @deduction_settling_before_end

      begin
        @deduction_settling_before_end = true
        Array(deduction_settle_down_at_go_below!).any?
      ensure
        @deduction_settling_before_end = false
      end
    end

    # The case view's `fighting`: the open accusations, and with searchBody a lost fight whose member is down (his body
    # still waits for its search, so a reload lays the spot). Neither depends on the role.
    def deduction_fighting_members
      search = deduction_search_body?
      deduction_accusations.select do |s, a|
        a.is_a?(Hash) && (a['state'] == 'open' || (search && a['state'] == 'lost' && npc_defeated?(s)))
      end.keys.sort
    end

    # True while deduction_settle_before_end! runs (check_mission_conclusion waits for the outer call).
    def deduction_settling_before_end?
      @deduction_settling_before_end == true
    end

    # For a repeat go below, after the stamp: the answer that carried a member's settle may have been lost.
    def deduction_settled_members
      deduction_accusations.keys.sort.select { |s| deduction_accusations[s].is_a?(Hash) && deduction_accusations[s]['state'] == 'settled' }
    end

    def go_below_template(list, suspect)
      Array(list).filter_map do |a|
        next unless a.is_a?(Hash)

        a.transform_values { |v| v.is_a?(String) ? v.gsub('{s}', suspect) : v }
      end
    end

    # One entry per action, token gb:<n>, so the bootstrap replay, the prune and `deduction_effects_for` need no special
    # case and a reload cut mid-run drops the rest (the marks are per token).
    def run_go_below_effects!(finale)
      deduction_go_below_actions(finale).each_with_index do |action, i|
        run_deduction_actions!([action], "gb:#{i}")
      end
    end

    # The stored effects of the stamp (a repeat answer gives the same list: the ones the browser has not marked run).
    # `settled` members (those this request settled; on a repeat, every settled one) send their unrun effects first and
    # the cells they earned, as a settle answer does.
    def go_below_answer(trigger, settled = [])
      effects = Array(deduction_record&.dig('effects')).select { |e| e.is_a?(Hash) && e['token'].to_s.start_with?('gb:') }
      g = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      effects = effects.reject { |e| g["ded_ran:#{e['token']}"] == true }.map(&:deep_dup)
      effects = settled.flat_map { |s| deduction_effects_for(settle_token(s)) } + effects
      credits = deduction_served_credits
      body = { ok: true, finale: true, trigger: trigger, effects: effects, credits: credits }
      solved = deduction_solved_task_id
      status = solved && player_state.dig('objectivesState', 'tasks', solved, 'status')
      body[:completedTasks] = [solved] if status == 'completed'
      body[:skippedTasks] = [solved] if status == 'skipped'
      cells = settled.flat_map { |s| deduction_settle_cells(s) }
      body.merge!(case: deduction_client_case, facts: deduction_cell_entries(cells)) if cells.any?
      { status: :ok, body: body }
    end

    def deduction_solved_task_id
      id = deduction_config.dig('stakes', 'solvedTask').to_s
      id.empty? ? nil : id
    end

    # stakes.solvedTask in a quests case ("accuse every cultist, and no innocent"): every cultist beaten in an accusation
    # fight (handed in does not count), and no innocent knocked out in one, settled ('wronged') or not yet (an open or
    # lost record whose member is down). Read at the stamp, when the finale record makes every part of it public: the
    # standing and altar members (credits, perStanding, finaleGlobals) and the wrong knockouts.
    def deduction_case_solved_at_go_below?
      cultists = deduction_suspects.select { |s| deduction_guilty?(s) }
      return false if cultists.empty?

      accusations = deduction_accusations
      all_beaten = cultists.all? { |s| accusations.dig(s, 'result') == 'beaten' }
      wronged = (deduction_suspects - cultists).any? do |s|
        a = accusations[s]
        a.is_a?(Hash) && (a['result'] == 'wronged' || (SETTLEABLE_STATES.include?(a['state']) && npc_defeated?(s)))
      end
      all_beaten && !wronged
    end

    # Once, at the stamp (a repeat go_below returns before it, and the answer reads the stored task status). The
    # completion is left off this request's serverCompletedTasks: the runtime shows its notice after the stamp's effects,
    # not over the finale's opening (go_below answer completedTasks).
    def settle_solved_task_at_go_below!(solved)
      id = deduction_solved_task_id
      return unless id

      if solved
        complete_task!(id, {}, trusted: true)
        server_write_record[:tasks].delete(id)
      else
        skip_task!(id, trusted: true)
      end
    end

    def accusation_refusal(reason)
      { status: :unprocessable_entity, body: { ok: false, reason: reason } }
    end

    # A clues-by-topic case whose deal failed (plan A 6.3, deduction_deal.rb drop_topic_clue_deal!): its cells hold no
    # dealt values, so the truth would grade an empty board. Accusing, settling and handing in are refused (not_dealt).
    def deduction_topic_undealt?
      BreakEscape::TopicClues.on?(scenario_data) && BreakEscape::TopicClues.dealt(scenario_data).nil?
    end

    def accusation_now_ms
      (Time.now.to_f * 1000).to_i
    end

    def accusation_min_fight_ms
      ms = deduction_accusation_config['minFightMs']
      ms.is_a?(Integer) && ms >= 0 ? ms : DEFAULT_MIN_FIGHT_MS
    end

    def accusation_fight_long_enough?(record)
      at = record['at']
      at.is_a?(Numeric) && accusation_now_ms - at.to_i >= accusation_min_fight_ms
    end

    # The one compare-and-set: `open` to `to`, never from anything else. False when someone got there first.
    def accusation_move!(suspect, from, to, extra = {})
      a = deduction_accusations[suspect]
      return false unless a.is_a?(Hash) && Array(from).include?(a['state'])

      a['state'] = to
      a.merge!(extra)
      true
    end

    def deduction_guilty?(suspect)
      deduction_truth.dig(suspect, 'status') == BreakEscape::DeductionEval::GUILTY
    end

    # Revealed to the player by their own act: a cultist handed in, or beaten. Public by then.
    def deduction_member_revealed?(suspect)
      return true if deduction_accusations.dig(suspect, 'result') == 'beaten'

      deduction_quests_handed.include?(suspect) && global_true?("pq_#{suspect}_revealed")
    end

    def deduction_all_cultists_revealed?
      cultists = deduction_suspects.select { |s| deduction_guilty?(s) }
      cultists.any? && cultists.all? { |s| deduction_member_revealed?(s) }
    end

    # The tide at the top, or the rite's mark already crossed: a crossing happens once and opens a screen with no X, so a
    # tide that falls afterwards (a second body searched on the way out of a room) must not close the way below again.
    def deduction_tide_full?
      config = doom_model_config
      level = doom_level
      return false unless config && level

      level >= config['max'] || Array(doom_record['crossed']).include?(DoomModel::RITE_THRESHOLD)
    end

    def deduction_wrong_ko?
      deduction_accusations.each_value.any? { |a| a.is_a?(Hash) && a['result'] == 'wronged' }
    end

    # The outcome of a fight that ended in the member's KO. Nil when the state had already moved (no second write).
    def apply_settle!(suspect)
      guilty = deduction_guilty?(suspect)
      return nil unless accusation_move!(suspect, SETTLEABLE_STATES, 'settled', 'result' => guilty ? 'beaten' : 'wronged')

      cells = deduction_settle_cells(suspect)
      earn_cells!(cells, fade_check: false, origin: { 'how' => 'search', 'from' => suspect }) if cells.any?
      globals = { "pq_#{suspect}_#{guilty ? 'beaten' : 'wronged'}" => true }
      globals["pq_#{suspect}_revealed"] = true if guilty
      # A fight lost earlier is superseded in the same save: at most one of lost, beaten and wronged is true
      globals["pq_#{suspect}_lost"] = false if global_true?("pq_#{suspect}_lost")
      globals['pq_wrong_ko_finale'] = true if !guilty && deduction_accusation_config['wrongKoTriggersFinale'] == true
      write_server_globals!(globals)
      note_influence_wronged!(suspect) unless guilty
      apply_topic_early_catch!(suspect) if guilty # topicClues.earlyCatch: the fall, once, when proved at the accusation
      quest = deduction_quests[suspect]
      list = quest.is_a?(Hash) ? Array(quest[guilty ? 'onBeaten' : 'onWronged']) : []
      run_deduction_actions!(list, settle_token(suspect))
      # stakes.solvedTaskLost "verdict": a quests case has no verdict calls, so the wrong knockout closes the solved task
      deduction_skip_solved_task_at_verdict!('wrong_guilty') if !guilty && reveal_now?
      save!
      settle_answer(suspect, deduction_accusations[suspect])
    end

    def settle_token(suspect)
      "s:#{suspect}"
    end

    def settle_answer(suspect, record)
      cells = deduction_settle_cells(suspect)
      body = { ok: true, settled: true, case: deduction_client_case, facts: deduction_cell_entries(cells),
               effects: deduction_effects_for(settle_token(suspect)) }
      body[:earlyCatch] = topic_early_catch_line if topic_early_caught?(suspect)
      # A cultist beaten in a case with an early catch, but not proved at the accusation: the browser says why nothing fell
      body[:noProof] = true if topic_early_catch_source && record.is_a?(Hash) && record['result'] == 'beaten' && !topic_early_caught?(suspect)
      solved = deduction_config.dig('stakes', 'solvedTask').to_s
      if record.is_a?(Hash) && record['result'] == 'wronged' && player_state.dig('objectivesState', 'tasks', solved, 'status') == 'skipped'
        body[:skippedTasks] = [solved]
      end
      { status: :ok, body: body }
    end

    # A fight the player lost: the accusation ends (lost), the lost-fight list runs. No cell, no tool, no role.
    def apply_lost_fight!(suspect)
      return accusation_refusal('not_open') unless accusation_move!(suspect, 'open', 'lost')

      token = lost_token(suspect)
      deduction_accusations[suspect]['lostToken'] = token
      # B2: a record of the loss only, for the ink; the accusation and every call stay as the lost state leaves them
      write_server_globals!("pq_#{suspect}_lost" => true)
      effects = run_deduction_actions!(Array(deduction_accusation_config['onLost']), token)
      save!
      { status: :ok, body: { ok: true, lost: true, case: deduction_client_case, effects: effects } }
    end

    # One token per member and a small slot count: the lost-fight list repeats at most LOST_TOKEN_SLOTS times a member, so
    # the client's `ded_ran:` globals stay bounded however often the player loses and accuses again.
    def lost_token(suspect)
      lost = (deduction_record!['lostFights'] ||= {})
      slot = [lost[suspect].to_i, LOST_TOKEN_SLOTS - 1].min
      lost[suspect] = lost[suspect].to_i + 1
      "l:#{suspect}:#{slot}"
    end

    def settleable_state?(record, lost, suspect)
      return true if record['state'] == 'open'

      record['state'] == 'lost' && !lost && npc_defeated?(suspect)
    end

    def lost_repeat_answer(_suspect, record)
      { status: :ok, body: { ok: true, lost: true, case: deduction_client_case,
                             effects: deduction_effects_for(record['lostToken'].to_s) } }
    end
  end
end
