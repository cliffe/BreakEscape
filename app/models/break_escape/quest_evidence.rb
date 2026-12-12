# frozen_string_literal: true

module BreakEscape
  # Personal quests, step evidence (docs: tmp/handover/eh/plans/PERSONAL_QUESTS_PLAN.md, 1.3).
  #
  # A quest step is ticked when the server already holds its evidence. Nothing is ticked from a cell
  # claim. This concern is the one reader of that evidence: `quest_evidence_met?(kind, id)` answers for
  # the nine kinds, from records the server wrote itself, and stores nothing. It is read-only, so the
  # tick is computed when the case is read and adds no state.
  #
  # It also owns the one new record, `logsRead` (POST /log_read), written by `record_log_read!`.
  #
  #   kind            record read                                              enforcement
  #   signed_in       signedInPcs                                              hard
  #   helpdesk_reset  accountResets (a password, MFA or typed reset)           hard
  #   capture         plantedItems / droppedItems / the NPC's captureProof     hard
  #   cracked         crackedAccounts                                          hard
  #   unlocked        unlockedObjects                                          hard for PIN and password, best-effort for lockpick
  #   held            the server's inventory                                   hard
  #   log_read        logsRead                                                 hard
  #   feed_fact       feedRevealed, minus the case's cells                     hard
  #   talked          an ink-set global                                        best-effort (cheat policy)
  module QuestEvidence
    extend ActiveSupport::Concern

    EVIDENCE_KINDS = %w[signed_in helpdesk_reset capture cracked unlocked held log_read feed_fact talked].freeze
    # The cap on logsRead is the number of declared sources, never more than this (OpsLog::MAX_SOURCES).
    LOGS_READ_CAP = OpsLog::MAX_SOURCES + 2

    # Adds a declared source id to logsRead. Returns :added, :known (already held, no save) or nil
    # (not a declared source, or the list is at its cap). Saves only when it adds. The caller has
    # already run every reach check; this repeats the declared-source and the cap checks, so the list
    # can never hold an invented id or outgrow the scenario's sources.
    def record_log_read!(source_id)
      return nil unless source_id.is_a?(String) && !source_id.empty?

      declared = OpsLog.sources_for(scenario_data).map(&:first)
      return nil unless declared.include?(source_id)

      held = logs_read
      return :known if held.include?(source_id)
      return nil if held.length >= [declared.length, LOGS_READ_CAP].min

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
      when 'capture' then quest_capture?(id)
      when 'cracked' then Array(player_state['crackedAccounts']).include?(id)
      when 'unlocked' then Array(player_state['unlockedObjects']).include?(id)
      when 'held' then quest_item_held?(id)
      when 'log_read' then logs_read.include?(id)
      when 'feed_fact' then quest_feed_fact?(id)
      when 'talked' then global_variable_value(id) == true
      else false
      end
    end

    private

    # Any reset the desk has done for the account (a password, an MFA or a typed one).
    def quest_helpdesk_reset?(npc_id)
      entry = player_state['accountResets'].is_a?(Hash) ? player_state['accountResets'][npc_id] : nil
      entry.is_a?(Hash) && entry.values.any? { |v| v == true }
    end

    # A capture of an NPC's account (any of its authored capture proofs holds) or at an object (an item
    # planted on it, or an item of that id dropped).
    def quest_capture?(id)
      npc = AccessWork.room_npc(scenario_data, id)
      if npc
        proofs = capture_proofs_for(npc)
        return proofs.any? { |proof| capture_proof_holds?(proof) } if proofs.is_a?(Array) && proofs.any?
      end
      Array(player_state['plantedItems']).any? { |e| e.is_a?(Hash) && e['on'] == id } ||
        Array(player_state['droppedItems']).include?(id)
    end

    def quest_item_held?(id)
      Array(player_state['inventory']).any? do |item|
        next false unless item.is_a?(Hash) && !ItemIdentity.client_forged?(item)

        data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
        data['id'] == id || item['id'] == id
      end
    end

    # A non-cell feed fact: a post the server has served whose fact is not one of the case's cells (a
    # cell is earned through its own route, so a cell never ticks a step).
    def quest_feed_fact?(id)
      fact = id.delete_prefix(EarnedFacts::FEED_FACT_PREFIX)
      return false if deduction_case? && deduction_cell_ids.include?(fact)

      served_feed_fact_ids.include?(fact)
    end
  end
end
