# frozen_string_literal: true

module BreakEscape
  # Personal quests on the server (personal-quests plan 1.2 to 1.4 and 4.2, slice 4).
  #
  # A case with `social.deduction.quests` has one hand-in per member or staff id, `POST deduction/quest { suspect }`.
  # A step is ticked when the server already holds its evidence, read when asked and stored nowhere. A hand-in needs
  # both steps and the item, earns all four of a member's cells (both roles), removes the item, and runs one action
  # list: `reward` for an innocent or staff, `onReveal` for a cultist. The role leaves the server only in that answer.
  #
  # Everything here runs only for a case with `quests`; `deduction/favour` is not touched.
  module DeductionQuests
    extend ActiveSupport::Concern

    STEP_KINDS = QuestEvidence::EVIDENCE_KINDS

    # The authored quests, or {} (no case, or none authored).
    def deduction_quests
      cfg = deduction_config
      cfg.is_a?(Hash) && cfg['quests'].is_a?(Hash) ? cfg['quests'] : {}
    end

    def deduction_quests_case?
      deduction_case? && deduction_quests.any?
    end

    # [bool, bool]: whether the server already holds each step's evidence. Computed on every read. A relic quest with no
    # authored steps has none ([]): asking is its only condition.
    def deduction_quest_steps(suspect)
      steps = Array(deduction_quests.dig(suspect, 'steps'))
      return [] if steps.empty? && deduction_quests.dig(suspect, 'relic') == true

      two = steps.first(2).map { |step| deduction_quest_step_ticked?(step) }
      return two if influence_on? && !two.empty? # one step is enough with influence

      two.fill(false, two.size...2)
    end

    # Whether the hand-in's step rule is met. A relic quest with no authored steps needs none: asking the suspect (checked
    # by relic_hand_in_item) is its condition. Authored steps are ticked as for any quest.
    def deduction_quest_steps_done?(suspect, quest, relic)
      return true if relic && Array(quest['steps']).empty?

      deduction_quest_steps(suspect).all?
    end

    # One reader for step evidence: QuestEvidence#quest_evidence_met?, shared with the tests that call it. A step's
    # optional `or` ({ kind, id }) is a second piece of server evidence that ticks it too, for a player who gets the
    # same thing another way.
    def deduction_quest_step_ticked?(step)
      return false unless step.is_a?(Hash)

      [step, step['or']].any? { |ev| ev.is_a?(Hash) && quest_evidence_met?(ev['kind'], ev['id'].to_s) }
    end

    # The member ids and staff ids that have handed in (the record's own list, at most one entry each).
    def deduction_quests_handed
      Array(deduction_record&.dig('quests')).grep(String)
    end

    # The ids of items handed in for a favour or a quest, which never come back: not listed in a container, not taken
    # again, not in a person's hands. Derived from the case record (the favours done and quests handed, with each one's
    # item; a relic quest's is its asked relic's, every id of it). The same for either role. Empty without a case.
    def handed_in_item_ids
      rec = deduction_record
      return [] unless rec && deduction_config

      ids = Array(rec['favours']).grep(String).flat_map do |s|
        keepsake = TopicClues.on?(scenario_data) && TopicClues.relic_owner(scenario_data, s) == 'favour'
        keepsake ? relic_wanted_items(s) : [deduction_config.dig('favours', s, 'item')]
      end
      deduction_quests_handed.each do |s|
        quest = deduction_quests[s]
        next unless quest.is_a?(Hash)

        ids.concat(quest['relic'] == true && relic_quest_case?(s) ? relic_wanted_items(s) : [quest['item']])
      end
      ids.grep(String).reject(&:empty?)
    end

    # Whether the browser has run the effect under `token`. A cultist's reveal (`q:<s>`, with `pq_<s>_revealed`)
    # counts as run only once the reveal chat finished (`pq_<s>_seen`, set by the chat's last line): the browser
    # marks `ded_ran` when the forced chat starts, and a reload mid-chat must replay the monologue, not skip it.
    # The client can only forge "seen", which skips a reveal the server has already issued to that player.
    def deduction_effect_ran?(token, globals)
      return false unless globals["ded_ran:#{token}"] == true

      s = token.to_s.delete_prefix('q:')
      !(token.to_s.start_with?('q:') && globals["pq_#{s}_revealed"] == true && globals["pq_#{s}_seen"] != true)
    end

    # Suspect ids revealed (cultists handed in) whose reveal chat has not finished.
    def deduction_quest_unseen_reveals
      return [] unless deduction_quests_case?

      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      deduction_quests_handed.select { |s| globals["pq_#{s}_revealed"] == true && globals["pq_#{s}_seen"] != true }
    end

    # NPC ids a revealed cultist's walk-out has taken out of play for good: the hand-in was a reveal and the reveal
    # chat finished (`pq_<s>_seen`). Until then (a reload with the reveal pending or mid-chat) the member stays and
    # the reveal replays. Read from the server's own record on every bootstrap, so a reload before the browser's
    # visibility sync lands cannot bring the member back. {} without quests.
    def deduction_quest_departed_npcs
      return {} unless deduction_quests_case?

      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      # PQ S7a: a member left standing at the stamp is at the rite, never upstairs
      deduction_quests_handed.each_with_object(deduction_finale_departed_npcs) do |s, out|
        next unless globals["pq_#{s}_revealed"] == true && globals["pq_#{s}_seen"] == true

        Array(deduction_quests.dig(s, 'onReveal')).each do |a|
          out[a['npc']] = false if a.is_a?(Hash) && a['type'] == 'lose_ally' && a['leave'] != false && a['npc'].is_a?(String)
        end
      end
    end

    # POST deduction/quest { suspect }. Refusals carry no role. Success answers { case, facts, effects }.
    def do_deduction_quest!(params)
      return deduction_no_case unless deduction_quests_case?

      prune_deduction_effects!
      s = params['suspect'].to_s
      quest = deduction_quests[s]
      return deduction_quest_refusal('no quest') unless quest.is_a?(Hash)
      # keep: true (fix A2) once ended a show's claim on the item. Shows claim nothing now (review R2, major 5), so it
      # answers ok and writes nothing; it stays so a stray keep is never read as a hand-in.
      return { status: :ok, body: { case: deduction_client_case, kept: true } } if params['keep'] == true

      rec = deduction_record!
      token = "q:#{s}"
      member = deduction_suspects.include?(s)
      cells = member ? deduction_quest_cells(s) : []
      if deduction_quests_handed.include?(s)
        return { status: :ok, body: { case: deduction_client_case, facts: deduction_cell_entries(cells),
                                      effects: deduction_effects_for(token) } }
      end
      return deduction_quest_refusal('finale') if deduction_finale?
      return deduction_quest_refusal('not_dealt') if deduction_topic_undealt? # a vouch graded on an empty board (fix A2)
      return deduction_quest_refusal('accused') if deduction_accusations.key?(s) # an accusation closes the quest, for either role
      return deduction_quest_refusal('case closed') if rec['closed'] == true
      return deduction_quest_refusal('quest closed') if deduction_quest_closed_by_story?(quest)
      return deduction_quest_refusal('not offered') unless deduction_favour_offered?(s, quest)
      relic = quest['relic'] == true && relic_quest_case?(s)
      return deduction_quest_refusal('steps') unless deduction_quest_steps_done?(s, quest, relic)

      item = quest['item']
      relic_name = nil
      if relic
        # Relic quests: only after the request; the server picks the held copy, the client names only the suspect
        item, refusal = relic_hand_in_item(s)
        return deduction_quest_refusal(refusal) if refusal

        relic_name = relic_wanted_name(s)
      end
      return deduction_quest_refusal('item not held') if item.is_a?(String) && !item.empty? && !deduction_holds_item?(item)
      return deduction_quest_refusal('cap') if member && deduction_quest_cap_reached?(quest)
      return deduction_quest_show! if params['show'] == true

      deduction_complete_quest!(s, quest, cells, member, token, item: item, relic_name: relic_name)
    end

    # POST deduction/quest { suspect, show: true } (clues by topic): the check before the vouching popup. Only a hand-in
    # the server would take gets here (every refusal above has run), so a refusal comes back before the popup. It earns
    # nothing and writes nothing (LIVEFIX8 G): "Keep it for now" must give and cost nothing, so the errand's clue comes
    # only with the hand-in itself (deduction_complete_quest!), and a show sent from the browser cannot claim it while
    # the item stays held. Topic-clue cases only, so today's cases are unchanged.
    def deduction_quest_show!
      return deduction_quest_refusal('bad request') unless BreakEscape::TopicClues.on?(scenario_data)

      { status: :ok, body: { case: deduction_client_case, facts: {}, shown: true } }
    end

    # POST deduction/quest_steps. Read-only: { steps: { <id> => [bool, bool] }, itemIn?: { <id> => name } } for
    # every authored quest. Step evidence does not depend on the dealt roles, so no entry differs by role and nothing
    # is stored. Public keys only.
    def do_deduction_quest_steps!(_params)
      return deduction_no_case unless deduction_quests_case?

      steps = deduction_quests.each_key.with_object({}) { |s, out| out[s] = deduction_quest_steps(s) }
      body = { steps: steps }
      # T4 1b: where a quest item still sits, only for a locked container the player has opened (nothing they haven't seen)
      item_in = deduction_quests.each_with_object({}) do |(s, q), out|
        name = deduction_quest_item_opened_in(q, s)
        out[s] = name if name
      end
      body[:itemIn] = item_in if item_in.any?
      { status: :ok, body: body }
    end

    # The name of the locked container (in a room) that holds the quest's item, when the player has unlocked it and does
    # not hold the item; nil otherwise. A container that was never locked gives nil: nothing says it was opened.
    # A relic quest (`suspect` given) uses the wanted relic's items, and only after the request.
    def deduction_quest_item_opened_in(quest, suspect = nil)
      if quest.is_a?(Hash) && quest['relic'] == true && suspect && relic_quest_case?(suspect)
        items = relic_wanted_items(suspect)
        return nil if items.empty? || items.any? { |id| deduction_holds_item?(id) }

        return items.lazy.filter_map { |id| deduction_quest_holder_name(id) }.first
      end
      item = quest.is_a?(Hash) ? quest['item'] : nil
      return nil unless item.is_a?(String) && !item.empty?
      return nil if deduction_holds_item?(item)

      deduction_quest_holder_name(item)
    end

    # The name of the opened, once-locked container holding `item` directly, or nil.
    def deduction_quest_holder_name(item)
      holder = deduction_item_holder(item)
      return nil unless holder && holder['locked'] == true && holder['id'].is_a?(String) && object_unlocked?(holder['id'])

      name = holder['name']
      name.is_a?(String) && !name.strip.empty? ? name.strip[0, 80] : nil
    end

    # The room object (or nested container) whose contents list the item id directly, or nil.
    def deduction_item_holder(item_id)
      walk = lambda do |list|
        Array(list).each do |obj|
          next unless obj.is_a?(Hash) && obj['contents'].is_a?(Array)
          return obj if obj['contents'].any? { |c| c.is_a?(Hash) && c['id'] == item_id }

          found = walk.call(obj['contents'])
          return found if found
        end
        nil
      end
      (scenario_data['rooms'] || {}).each_value do |room|
        found = room.is_a?(Hash) ? walk.call(room['objects']) : nil
        return found if found
      end
      nil
    end

    # POST deduction/reach (EH1 "gone quiet"). Read-only, takes no params, stores nothing: { quiet: [cell ids], closed: [cell ids, only when any], case: }.
    # Cell ids only, the same for every role.
    def do_deduction_reach!(_params)
      return deduction_no_case unless deduction_case?

      view = deduction_client_case
      body = { quiet: view['quiet'] || [], case: view }
      body[:closed] = view['closedCells'] if view['closedCells']
      { status: :ok, body: body }
    end

    private

    # The browser closes a reveal chat early by setting `pq_<quest>_seen`, so the quest_reveal action carries the
    # quest id (the authored action names only the npc, which need not equal the quest id).
    def tag_quest_reveal(action, suspect)
      return action unless action.is_a?(Hash) && action['type'] == 'quest_reveal'

      action.merge('quest' => suspect)
    end

    # A quest's `closedBy` global is true in the server's copy of the globals: the story closed the quest (the panel
    # shows its closedText), so a hand-in is refused even when a client still offers it.
    def deduction_quest_closed_by_story?(quest)
      name = quest['closedBy']
      return false unless name.is_a?(String) && !name.empty?

      globals = player_state['globalVariables']
      globals.is_a?(Hash) && globals[name] == true
    end

    # The quests' `closedBy` global names in a scenario ([] without any). Bounded by authorship.
    def self.closed_by_names_in(data)
      quests = data.is_a?(Hash) ? data.dig('social', 'deduction', 'quests') : nil
      return [] unless quests.is_a?(Hash)

      quests.values.filter_map { |q| q['closedBy'] if q.is_a?(Hash) && q['closedBy'].is_a?(String) && !q['closedBy'].empty? }.uniq
    end

    # The quests' `closedBy` global names. Sticky-true in merge_global_variables!: once the server holds one as true, a
    # client sync cannot clear it, so a story-closed quest stays closed (vish R1 m1). sync_state's narrow load has no
    # scenario_data, so the list is memoised into player_state at creation like serverHelpdeskBurnGlobals: written
    # once, only for a scenario that names one, never sent by or to a sync.
    def deduction_quest_closed_by_names
      names = player_state.is_a?(Hash) ? player_state['serverQuestClosedByGlobals'] : nil
      return names.grep(String) if names.is_a?(Array)
      return [] unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)

      found = DeductionQuests.closed_by_names_in(scenario_data)
      player_state['serverQuestClosedByGlobals'] = found unless found.empty?
      found
    end

    # Writes the memo once for a game stored without it (called from ensure_current_format!), under the row lock,
    # only when a quest names a closedBy.
    def memoise_quest_closed_by_globals!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)
      return if player_state['serverQuestClosedByGlobals'].is_a?(Array)
      return if DeductionQuests.closed_by_names_in(scenario_data).empty?

      with_lock do
        reload
        seed_quest_closed_by_globals!(scenario_data) unless player_state['serverQuestClosedByGlobals'].is_a?(Array)
        save!
      end
    end

    def seed_quest_closed_by_globals!(data)
      found = DeductionQuests.closed_by_names_in(data)
      player_state['serverQuestClosedByGlobals'] = found unless found.empty?
    end

    def deduction_quest_refusal(error)
      { status: :unprocessable_entity, body: { error: error, case: deduction_client_case } }
    end

    # `roleSets.rules.handInCap`: nil or absent means no cap. Counts every member hand-in that counts to the gate,
    # whichever role, so the refusal is the same for both.
    def deduction_quest_cap_reached?(quest)
      cap = deduction_config.dig('roleSets', 'rules', 'handInCap')
      return false unless cap.is_a?(Integer) && quest['countsToGate'] == true

      deduction_quests_handed.count { |h| deduction_quests.dig(h, 'countsToGate') == true } >= cap
    end

    def deduction_complete_quest!(suspect, quest, cells, member, token, item: quest['item'], relic_name: nil)
      rec = deduction_record!
      guilty = member && deduction_truth.dig(suspect, 'status') == BreakEscape::DeductionEval::GUILTY
      origin = { 'how' => 'errand', 'from' => suspect }
      origin['item'] = relic_name if relic_name
      earn_cells!(cells, fade_check: false, origin: origin) if cells.any?
      (rec['quests'] ||= []) << suspect
      globals = { "pq_#{suspect}_handed" => true }
      globals["pq_#{suspect}_revealed"] = true if guilty
      # B2: helped is the hand-in to a cultist only (revealed is also written when an accusation settles), so
      # tideEvents.bringForward can hang on it
      globals["pq_#{suspect}_helped"] = true if guilty
      write_server_globals!(globals)
      deduction_mark_ran!(token)
      actions = []
      actions << { 'type' => 'remove_item', 'item' => item } if item.is_a?(String) && !item.empty?
      actions.concat(Array(guilty ? quest['onReveal'] : quest['reward']).map { |a| tag_quest_reveal(a, suspect) })
      effects = run_deduction_actions!(actions, token)
      deduction_write_gate_globals!
      sync_relic_ready_globals! # handed in: pq_<s>_ready goes false
      save!
      { status: :ok, body: { case: deduction_client_case, facts: deduction_cell_entries(cells), effects: effects } }
    end

    # The seal count: innocent members handed in that count to the gate. Written after every hand-in, so both roles
    # write the same keys; the seal is set the first time the count reaches the gate.
    def deduction_write_gate_globals!
      gate = deduction_config['gate']
      return unless gate.is_a?(Integer)

      helped = deduction_quests_handed.count do |h|
        deduction_suspects.include?(h) && deduction_quests.dig(h, 'countsToGate') == true &&
          deduction_truth.dig(h, 'status') != BreakEscape::DeductionEval::GUILTY
      end
      values = { 'pq_gate_count' => helped }
      values['pq_seal'] = true if gate.positive? && helped >= gate
      write_server_globals!(values)
    end
  end
end
