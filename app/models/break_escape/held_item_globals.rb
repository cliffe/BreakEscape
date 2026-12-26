# frozen_string_literal: true

module BreakEscape
  # EH1: global variables that say what the player holds, for ink and gates to read. A scenario
  # opts in with top-level heldItemGlobals: { "name" => { "id" => x or [x, y] } or { "type" => t } }.
  # Only the server writes them, from its own copy of the inventory.
  module HeldItemGlobals
    # The declared names, read-only to the client (client_unwritable_global_names).
    # Mirrored in scripts/server_owned_globals.rb.
    def held_item_global_names
      held_item_global_rules.keys
    end

    # Bring the flags in step with the inventory. Writes only a changed value, so nothing is
    # reported to the client when nothing changed. Does not save: the caller does.
    def sync_held_item_globals!
      rules = held_item_global_rules
      return if rules.empty?

      held = Array(player_state['inventory']).grep(Hash).map do |item|
        item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
      end
      current = player_state['globalVariables'] || {}
      changed = rules.each_with_object({}) do |(name, rule), out|
        value = held.any? { |item| held_item_matches?(item, rule) }
        out[name] = value unless (current[name] == true) == value
      end
      write_server_globals!(changed) if changed.any?
    end

    private

    def held_item_global_rules
      rules, declared = held_item_global_sources
      return {} unless rules.is_a?(Hash) && declared.is_a?(Hash)

      rules.select { |name, rule| rule.is_a?(Hash) && declared.key?(name) }
    end

    # [heldItemGlobals, globalVariables, carriedRecord] of the scenario. sync_state locks a narrow
    # row without scenario_data (SYNC_STATE_COLUMNS), so there only these keys are read, in one
    # query per request (CarriedRecord shares it).
    def held_item_global_sources
      if has_attribute?(:scenario_data)
        return scenario_data.is_a?(Hash) ? scenario_data.values_at('heldItemGlobals', 'globalVariables', 'carriedRecord') : []
      end

      @held_item_global_sources ||= Array(
        self.class.where(id: id).pick(Arel.sql("scenario_data -> 'heldItemGlobals'"),
                                      Arel.sql("scenario_data -> 'globalVariables'"),
                                      Arel.sql("scenario_data -> 'carriedRecord'"))
      )
    end

    def held_item_matches?(item, rule)
      %w[id type].any? { |key| Array(rule[key]).include?(item[key]) && !item[key].to_s.empty? }
    end
  end
end
