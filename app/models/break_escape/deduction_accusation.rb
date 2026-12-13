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
  #   write.
  # * `deduction/go_below { }` stamps the finale when a trigger is true, and freezes the case.
  # * The old verdict, close, retry, favour and finish routes are shut for a `quests` case: one refusal body for every
  #   suspect, role and value.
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

      accusations = (deduction_record!['accusations'] ||= {})
      current = accusations[s]
      return { status: :ok, body: { ok: true } } if current.is_a?(Hash) && current['state'] == 'open'
      return accusation_refusal('not_available') if current.is_a?(Hash) && current['state'] == 'settled'
      return accusation_refusal('not_available') if deduction_member_revealed?(s)
      return accusation_refusal('defeated') if npc_defeated?(s)

      accusations[s] = { 'at' => accusation_now_ms, 'state' => 'open' }
      save!
      { status: :ok, body: { ok: true } }
    end

    # POST deduction/settle { suspect, lost? }. Applies the outcome once; a repeat answers the stored effects.
    def do_deduction_settle!(params)
      return deduction_no_case unless deduction_quests_case?

      prune_deduction_effects!
      s = params['suspect'].to_s
      return accusation_refusal('not_accusable') unless deduction_suspects.include?(s)
      return accusation_refusal('finale') if deduction_finale?

      current = deduction_accusations[s]
      return accusation_refusal('no_accusation') unless current.is_a?(Hash)

      lost = params['lost'] == true || params['lost'].to_s == 'true'
      return settle_answer(s, current) if current['state'] == 'settled'
      return lost_repeat_answer(s, current) if lost && current['state'] == 'lost'
      # A `lost` that beat the member's KO sync to the server: the KO arrived after, so the beaten member still settles
      return accusation_refusal('not_open') unless settleable_state?(current, lost, s)

      if lost && !npc_defeated?(s)
        apply_lost_fight!(s)
      else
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
      return { status: :ok, body: { ok: true, level: nil, causes: [], drift: 0, finale: deduction_finale? } } unless view

      { status: :ok, body: { ok: true, level: view['level'], max: view['max'], drift: view['drift'], causes: view['causes'],
                             finale: deduction_finale? } }
    end

    # POST deduction/go_below. Stamps the finale once a trigger is true; one-way, and it freezes the case.
    def do_deduction_go_below!(_params = {})
      return deduction_no_case unless deduction_quests_case?

      prune_deduction_effects!
      rec = deduction_record!
      return { status: :ok, body: { ok: true, finale: true, trigger: rec['finale']['trigger'] } } if deduction_finale?

      trigger = deduction_finale_trigger
      return accusation_refusal('no_trigger') unless trigger

      rec['finale'] = { 'at' => accusation_now_ms, 'trigger' => trigger }
      (rec['accusations'] || {}).each_value { |a| a['state'] = 'closed' if a.is_a?(Hash) && a['state'] == 'open' }
      write_server_globals!('pq_finale' => true)
      room = deduction_accusation_config['finaleRoom']
      unlock_room!(room) if room.is_a?(String) && !room.empty?
      save!
      { status: :ok, body: { ok: true, finale: true, trigger: trigger } }
    end

    # The first true finale trigger (plan 1.6), or nil. Triggers 1 to 4 and the optional fifth; the answer carries only
    # the name, and each is true only from the player's own public acts.
    def deduction_finale_trigger
      return 'all_revealed' if deduction_all_cultists_revealed?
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

    def accusation_refusal(reason)
      { status: :unprocessable_entity, body: { ok: false, reason: reason } }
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

    def deduction_tide_full?
      config = doom_model_config
      level = doom_level
      config && level && level >= config['max']
    end

    def deduction_wrong_ko?
      deduction_accusations.each_value.any? { |a| a.is_a?(Hash) && a['result'] == 'wronged' }
    end

    # The outcome of a fight that ended in the member's KO. Nil when the state had already moved (no second write).
    def apply_settle!(suspect)
      guilty = deduction_guilty?(suspect)
      return nil unless accusation_move!(suspect, SETTLEABLE_STATES, 'settled', 'result' => guilty ? 'beaten' : 'wronged')

      cells = deduction_favour_cells(suspect)
      earn_cells!(cells, fade_check: false) if cells.any?
      globals = { "pq_#{suspect}_#{guilty ? 'beaten' : 'wronged'}" => true }
      globals["pq_#{suspect}_revealed"] = true if guilty
      globals['pq_wrong_ko_finale'] = true if !guilty && deduction_accusation_config['wrongKoTriggersFinale'] == true
      write_server_globals!(globals)
      quest = deduction_quests[suspect]
      list = quest.is_a?(Hash) ? Array(quest[guilty ? 'onBeaten' : 'onWronged']) : []
      run_deduction_actions!(list, settle_token(suspect))
      save!
      settle_answer(suspect, deduction_accusations[suspect])
    end

    def settle_token(suspect)
      "s:#{suspect}"
    end

    def settle_answer(suspect, _record)
      cells = deduction_favour_cells(suspect)
      { status: :ok, body: { ok: true, settled: true, case: deduction_client_case, facts: deduction_cell_entries(cells),
                             effects: deduction_effects_for(settle_token(suspect)) } }
    end

    # A fight the player lost: the accusation ends (lost), the lost-fight list runs. No cell, no tool, no role.
    def apply_lost_fight!(suspect)
      return accusation_refusal('not_open') unless accusation_move!(suspect, 'open', 'lost')

      token = lost_token(suspect)
      deduction_accusations[suspect]['lostToken'] = token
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
