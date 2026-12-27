module BreakEscape
  # Engine-set ink values of a topic-clue case (ENGINE_PLAN_B.md 5.7, plan A 1.5, BE0's ruling of 27 Dec): server
  # globals the ink reads through globalVariables, written with write_server_globals! so they ride the answer of the
  # request that changed them (add_server_writes_to_answer!). Their names are in the case's server-global memo
  # (deduction_global_names_in), so a client sync can never write one.
  #
  # Every value is something the player already knows: whether they can ask someone, whether they hold someone's
  # story mark, and counts of what they hold. None ever carries a clue id, a clue value or a role.
  #
  # Refreshed by every earn point (earn_cells!, stamp_earned_facts!), by the ask and break-in endpoints after they store
  # their record, and by a sync that brought in a newly read feed fact. Only changed values are written.
  module TopicClueGlobals
    extend ActiveSupport::Concern

    # Whether the player holds any of `suspect`'s openers in `held` (a Set of earned fact ids). The opening cell opens
    # its own suspect whatever the openers list says.
    def topic_opener_held?(suspect, held = topic_held_set)
      tc = TopicClues.config(scenario_data) || {}
      ids = tc.dig('openers', suspect)
      ids = ids.is_a?(Array) ? ids.grep(String) : []
      opening = tc.dig('opening', 'cell')
      owner = opening.is_a?(String) ? BreakEscape::DeductionRoutes.intel_facts(scenario_data).dig(opening, 'deduction', 'suspect') : nil
      ids += [opening] if owner == suspect
      ids.any? { |id| held.include?(id) }
    end

    # Every fact the server knows the player holds (cells included), as a Set.
    def topic_held_set
      Set.new(earned_fact_ids)
    end

    # The values, name => value, for every name TopicClues.ink_var_names gives. {} outside a topic-clue case.
    def topic_clue_ink_values
      return {} unless has_attribute?(:scenario_data) && TopicClues.on?(scenario_data)

      tc = TopicClues.config(scenario_data)
      held = topic_held_set
      cells = deduction_earned_cells
      rec = deduction_record || {}
      marks = tc['storyMarks'].is_a?(Hash) ? tc['storyMarks'] : {}
      out = {}
      openers = 0
      deduction_suspects.each do |s|
        open = topic_opener_held?(s, held)
        openers += 1 if open
        out["tc_open_#{s}"] = open
        out["tc_mark_#{s}"] = marks[s].is_a?(String) && held.include?(marks[s])
        TopicClues::TOPICS.each do |t|
          n = TopicClues.config(scenario_data).dig('tiles', t).to_i
          out["tc_held_#{s}_#{t}"] = (0...n).count { |i| cells.include?(TopicClues.cell_id(s, t, i)) }
        end
        out["tc_held_#{s}"] = TopicClues::TOPICS.sum { |t| out["tc_held_#{s}_#{t}"] }
      end
      TopicClues::TOPICS.each do |t|
        out["tc_held_#{t}"] = deduction_suspects.sum { |s| out["tc_held_#{s}_#{t}"] }
      end
      out['tc_openers'] = openers
      out['tc_breakins'] = rec['breakIns'].is_a?(Hash) ? rec['breakIns'].size : 0
      out['tc_asked'] = rec['asked'].is_a?(Hash) ? rec['asked'].size : 0
      out
    end

    # Writes the values that differ from the stored globals. Never saves (every caller saves). Returns the names written.
    def refresh_topic_clue_globals!
      values = topic_clue_ink_values
      return [] if values.empty?

      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      changed = values.reject { |k, v| globals.key?(k) && globals[k] == v }
      write_server_globals!(changed) if changed.any?
      changed.keys
    end
  end
end
