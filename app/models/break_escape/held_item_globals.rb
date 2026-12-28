# frozen_string_literal: true

module BreakEscape
  # EH1: global variables that say what the player holds, for ink and gates to read. A scenario
  # opts in with top-level heldItemGlobals: { "name" => { "id" => x or [x, y] } or { "type" => t } }.
  # Only the server writes them, from its own copy of the inventory.
  module HeldItemGlobals
    # player_state memos of the declared names, written only for a scenario that declares any. A save
    # loads no scenario_data, so without a memo it must cost no extra query.
    HELD_MEMO_KEY = 'serverHeldItemGlobals'
    CARRIED_MEMO_KEY = 'serverCarriedRecordGlobals'

    # The declared names, read-only to the client (client_unwritable_global_names).
    # Mirrored in scripts/server_owned_globals.rb.
    def held_item_global_names
      return held_item_global_rules.keys if has_attribute?(:scenario_data)

      record_global_memo(HELD_MEMO_KEY)
    end

    # Seeds both memos (initialize_player_state, and once for a game stored without them). Returns
    # true when it wrote one. Nothing is written for a scenario that declares neither block.
    def seed_record_global_memos!
      return false unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)

      wrote = false
      { HELD_MEMO_KEY => held_item_global_names, CARRIED_MEMO_KEY => carried_record_global_names }.each do |key, names|
        next if names.empty? || player_state[key] == names

        player_state[key] = names
        wrote = true
      end
      wrote
    end

    # Under the row lock, for a game stored without the memos (called from ensure_current_format!).
    def memoise_record_global_names!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)
      return if player_state.key?(HELD_MEMO_KEY) || player_state.key?(CARRIED_MEMO_KEY)
      return if held_item_global_names.empty? && carried_record_global_names.empty?

      with_lock { save!(validate: false) if seed_record_global_memos! }
    end

    # Bring the flags in step with the inventory. Writes only a changed value, so nothing is
    # reported to the client when nothing changed. Does not save: the caller does.
    def sync_held_item_globals!
      sync_relic_ready_globals! # relic quests: pq_<s>_ready follows the same inventory changes
      return if !has_attribute?(:scenario_data) && record_global_memo(HELD_MEMO_KEY).empty?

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

    def record_global_memo(key)
      names = player_state.is_a?(Hash) ? player_state[key] : nil
      names.is_a?(Array) ? names.grep(String) : []
    end

    def held_item_global_rules
      rules, declared = held_item_global_sources
      return {} unless rules.is_a?(Hash) && declared.is_a?(Hash)

      rules.select { |name, rule| rule.is_a?(Hash) && declared.key?(name) }
    end

    # [heldItemGlobals, globalVariables, carriedRecord] of the scenario. sync_state locks a narrow
    # row without scenario_data (SYNC_STATE_COLUMNS), so there only these keys are read, in one
    # query per request, and only in a game whose memo says it declares held-item globals.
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
