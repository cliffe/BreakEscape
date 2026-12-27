# frozen_string_literal: true

module BreakEscape
  # EH1 9A: what a finished run carries to the next mission. A scenario opts in with top-level
  #   "carriedRecord": { "prefix": "eh_lodge", "techniques": [techniqueId],
  #                      "upgrades": { "tension_wrench": { "id": x or [x, y] } or { "type": t } },
  #                      "role": true }
  # Just before each story snapshot the server writes, for every declared name:
  #   <prefix>_t_<technique>  true when a card of that technique is held
  #   <prefix>_k_<technique>  how many different machines the technique has worked on
  #   <prefix>_u_<upgrade>    true when the upgrade item is held
  #   <prefix>_role           the picked role id, "" when none
  # A name not in globalVariables is skipped (the validator makes it an error). The client can
  # never write one (client_unwritable_global_names). Mirrored in scripts/server_owned_globals.rb.
  module CarriedRecord
    # The declared names, read-only to the client. On sync_state's narrow row they come from the
    # memo (HeldItemGlobals#seed_record_global_memos!), so a save reads no scenario_data.
    def carried_record_global_names
      return record_global_memo(HeldItemGlobals::CARRIED_MEMO_KEY) unless has_attribute?(:scenario_data)

      _rules, declared, block = held_item_global_sources
      CarriedRecordModel.global_names(block, declared)
    end

    private

    # Called from write_story_snapshot. Every snapshot writer holds a full row (they read the aims);
    # a row without scenario_data writes nothing rather than guess. No block, no work.
    def write_carried_record!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)

      block = scenario_data['carriedRecord']
      names = CarriedRecordModel.global_names(block, scenario_data['globalVariables'])
      return if names.empty?

      write_server_globals!(carried_record_values(block).slice(*names))
    end

    def carried_record_values(block)
      prefix = block['prefix']
      held = ops_held_items
      techniques = held.filter_map { |item| ops_card_technique(item['id']) }
      values = {}
      Array(block['techniques']).grep(String).each do |tid|
        values["#{prefix}_t_#{tid}"] = techniques.include?(tid)
        values["#{prefix}_k_#{tid}"] = ops_knack_machines(tid).length
      end
      (block['upgrades'].is_a?(Hash) ? block['upgrades'] : {}).each do |key, rule|
        values["#{prefix}_u_#{key}"] = rule.is_a?(Hash) && carried_upgrade_held?(rule)
      end
      values["#{prefix}_role"] = player_role_id.to_s if block['role'] == true
      values
    end

    # Checked against the authored item definition, as a technique card is, never against the
    # stored inventory copy's own id and type.
    def carried_upgrade_held?(rule)
      Array(rule['id']).any? { |id| ops_item_held?(id) } || Array(rule['type']).any? { |type| ops_item_type_held?(type) }
    end
  end
end
