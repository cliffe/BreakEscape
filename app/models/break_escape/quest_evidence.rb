# frozen_string_literal: true

module BreakEscape
  # Personal quests, step evidence (docs: tmp/handover/eh/plans/PERSONAL_QUESTS_PLAN.md, 1.3).
  #
  # A quest step is ticked when the server already holds its evidence. A browser's cell claim alone ticks
  # nothing: the server records a claimed cell as earned only after checking its route. This concern is the one reader of that evidence: `quest_evidence_met?(kind, id)` answers for
  # the ten kinds, from records the server wrote itself, and stores nothing. It is read-only, so the
  # tick is computed when the case is read and adds no state.
  #
  # It also owns the one new record, `logsRead` (POST /log_read), written by `record_log_read!`.
  #
  #   kind            record read                                              enforcement
  #   signed_in       signedInPcs                                              hard
  #   helpdesk_reset  accountResets (a password or MFA reset)                   hard
  #   capture         seCaptures / plantedItems / droppedItems / captureProof  hard
  #   cracked         crackedAccounts                                          hard
  #   unlocked        unlockedObjects                                          hard for PIN and password, best-effort for lockpick
  #   held            the server's inventory                                   hard
  #   log_read        logsRead                                                 hard
  #   feed_fact       feedRevealed (served), then tapped (se_intel_) or shown (se_feed_read_)  hard on the serve, best-effort on the read
  #   talked          an ink-set global                                        best-effort (cheat policy)
  #   cell            the case record's earned list                            as hard as the route that earned the cell
  module QuestEvidence
    extend ActiveSupport::Concern

    EVIDENCE_KINDS = %w[signed_in helpdesk_reset capture cracked unlocked held log_read feed_fact talked cell].freeze
    # Item types a bare-object `capture` step accepts as a capture device (a keylogger or a USB drop).
    CAPTURE_DEVICE_TYPES = %w[keylogger usb].freeze

    # True when this scenario records log reads at all: it declares `social.trackLogReads` (the flag the
    # browser also reads, so the same in every deal) or a deduction case with `roleSets`, `quests` or `topicClues`.
    # Any other scenario (one without the flag) never posts and never writes `logsRead`.
    def quest_log_tracking?
      social = scenario_data.is_a?(Hash) ? scenario_data['social'] : nil
      return false unless social.is_a?(Hash)
      return true if social['trackLogReads'] == true

      deduction = social['deduction']
      deduction.is_a?(Hash) && (deduction.key?('roleSets') || deduction.key?('quests') || deduction['topicClues'].is_a?(Hash))
    end

    # Adds a declared source id to logsRead. Returns :added, :known (already held, no save) or nil
    # (not a declared source, tracking is off for this scenario, or the list is full). Saves only when
    # it adds. The caller has already run every reach check; this repeats the declared-source check, so
    # the list can never hold an invented id or outgrow the scenario's sources.
    def record_log_read!(source_id)
      return nil unless quest_log_tracking?
      return nil unless source_id.is_a?(String) && !source_id.empty?

      declared = OpsLog.sources_for(scenario_data).map(&:first)
      return nil unless declared.include?(source_id)

      held = logs_read & declared
      return :known if held.include?(source_id)

      player_state['logsRead'] = (held + [source_id]).sort
      save!
      :added
    end

    # Sorted source ids the player has been served. Reads only.
    def logs_read
      list = player_state['logsRead']
      list.is_a?(Array) ? list.grep(String) : []
    end

    # True when the server holds the evidence. Unknown kinds and malformed ids are false.
    def quest_evidence_met?(kind, id)
      return false unless kind.is_a?(String) && id.is_a?(String) && !id.empty?

      case kind
      when 'signed_in' then signed_in_pcs.include?(id)
      when 'helpdesk_reset' then quest_helpdesk_reset?(id)
      when 'capture' then quest_se_capture?(id) || quest_capture?(id)
      when 'cracked' then Array(player_state['crackedAccounts']).include?(id)
      when 'unlocked' then Array(player_state['unlockedObjects']).include?(id)
      when 'held' then quest_item_held?(id)
      when 'log_read' then logs_read.include?(id)
      when 'feed_fact' then quest_feed_fact?(id)
      when 'global' then global_true?(id)
      when 'talked' then global_true?(id) # the stored value: a scenario default of true must not tick at the start
      when 'cell' then deduction_case? && deduction_earned_cells.include?(id)
      else false
      end
    end

    private

    # Any reset the desk has done for the account (a password, an MFA or a typed one).
    def quest_helpdesk_reset?(npc_id)
      entry = account_resets_view[npc_id]
      entry.is_a?(Hash) && (entry['password'] == true || entry['mfa'] == true)
    end

    # An SE capture recorded for the id (addCapture's seCaptures), unless it is marked unproven.
    def quest_se_capture?(id)
      entry = player_state['seCaptures'].is_a?(Hash) ? player_state['seCaptures'][id] : nil
      entry.is_a?(Hash) && entry['proven'] != false
    end

    # A capture of an NPC's account (any of its authored capture proofs holds), at an object (a capture
    # device planted on it: a keylogger or USB item, or the one item an `object:item` id names) or an
    # item of that id dropped. A plant of any other consumed item on an object is not a capture.
    def quest_capture?(id)
      on, item = id.split(':', 2)
      return planted_capture?(on, item) if item && !item.empty?

      npc = AccessWork.room_npc(scenario_data, id)
      if npc
        proofs = capture_proofs_for(npc)
        if proofs.is_a?(Array) && proofs.any?
          taken = Array(player_state['takenBackPlants']).flat_map { |e| Array(e['held']) }
          return proofs.any? { |proof| capture_proof_holds?(proof) || taken.include?(proof) }
        end
      end
      planted_capture?(id, nil) || Array(player_state['droppedItems']).include?(id)
    end

    def planted_capture?(object_id, item_id)
      (Array(player_state['plantedItems']) + Array(player_state['takenBackPlants'])).any? do |e|
        next false unless e.is_a?(Hash) && e['on'] == object_id

        item_id ? e['item'] == item_id : CAPTURE_DEVICE_TYPES.include?(scenario_item_type(e['item']))
      end
    end

    # The `type` of an authored item, from the server's scenario copy (inventory, room objects, contents).
    def scenario_item_type(item_id)
      walk = lambda do |list|
        Array(list).each do |obj|
          next unless obj.is_a?(Hash)
          return obj['type'].to_s if obj['id'] == item_id

          found = walk.call(obj['contents'])
          return found if found
        end
        nil
      end
      found = walk.call(scenario_data['startItemsInInventory'])
      return found if found

      Array(scenario_data['rooms']&.values).each do |room|
        next unless room.is_a?(Hash)

        found = walk.call(room['objects'])
        return found if found

        # A device an NPC hands over (itemsHeld) counts too.
        Array(room['npcs']).each do |npc|
          found = npc.is_a?(Hash) ? walk.call(npc['itemsHeld']) : nil
          return found if found
        end
      end
      nil
    end

    def quest_item_held?(id)
      Array(player_state['inventory']).any? do |item|
        next false unless item.is_a?(Hash) && !ItemIdentity.client_forged?(item)

        data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
        data['id'] == id || item['id'] == id
      end
    end

    # A non-cell feed fact: a post the server has served and the player has read (tapped, or shown on
    # screen for a moment: see EarnedFacts#feed_fact_read?), whose fact is not one of the case's cells (a cell is earned through its
    # own route, so a cell never ticks a step). A serve alone does not tick.
    def quest_feed_fact?(id)
      fact = id.delete_prefix(EarnedFacts::FEED_FACT_PREFIX)
      return false if deduction_case? && deduction_cell_ids.include?(fact)

      feed_fact_read?(fact)
    end
  end
end
