# frozen_string_literal: true

# The one validator-side list of globals a client sync_state cannot write: the static mirror of
# Game#client_unwritable_global_names. validate_scenario.rb, validate_network_ops.rb,
# validate_area_attack.rb and generate_dungeon_graph.rb all read it, so none of them keeps a list of
# its own (test/unit/server_evidence_drift_test.rb compares it with the Game union).
require 'set'
require_relative '../lib/break_escape/wearable_model'
require_relative '../lib/break_escape/helpdesk_model'
require_relative '../lib/break_escape/carried_record_model'
require_relative '../lib/break_escape/tide_event_model'
require_relative 'validate_social/deduction'

# The name an import is known by in this mission (Game CarryOver.import_name).
def carry_over_import_name(entry)
  return nil unless entry.is_a?(Hash)
  return entry['completed'].to_s if entry.key?('completed')
  return entry['as'].to_s if entry['as'].is_a?(String) && !entry['as'].empty?

  prefix = entry['from'].to_s[/\A((?:m|sis)\d\d)_/, 1]
  prefix && entry['var'].is_a?(String) ? "#{prefix}_#{entry['var']}" : nil
end

# The runtime server-owned global names (Game::SERVER_OWNED_GLOBAL_NAMES). Kept in step by
# carry_over_server_owned_globals_test, which guards that the two literals agree.
GATED_SERVER_OWNED_GLOBALS = %w[se_captures].freeze

# Server trust S1: the scenario's server-owned globals, the same union Game#client_unwritable_global_names
# holds (worn with pp_disguise, imported, creditOnPass, deduction, doom, lure and the named constant),
# which server_owned_global_name?, sync and the S6 setGlobal guard all read. The validator cannot load
# the Rails concerns that hold the deduction, doom and lure lists, so it derives them here;
# test/unit/server_evidence_drift_test.rb asserts this equals the Game union on every deployed and
# fixture scenario, so the two cannot drift. Game's union also holds the fade globals of cells the
# player has earned (deduction_earned_fade_global_names); none is earned when a game starts, so a
# static set has none, and the drift test compares against a game at creation.
def scenario_server_owned_globals(json_data)
  return Set.new unless json_data.is_a?(Hash)

  worn = BreakEscape::WearableModel.worn_globals(json_data)
  # pp_disguise joins the worn globals when the scenario has any (Game#wearable_read_only_globals).
  names = worn + (worn.empty? ? [] : %w[pp_disguise])
  # Game imports only what resolve_imported_globals writes: an entry with a String `from` and a
  # non-empty name (CarryOver.import_name gives nil for `completed: ""`). A server-owned name is
  # dropped there but stays in the set through GATED_SERVER_OWNED_GLOBALS below.
  names += Array(json_data['importGlobals']).filter_map do |e|
    name = carry_over_import_name(e)
    name if e['from'].is_a?(String) && name.is_a?(String) && !name.empty?
  end
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}
  rooms.each_value do |room|
    next unless room.is_a?(Hash) && room['doors'].is_a?(Array)

    room['doors'].each do |door|
      credit = door.is_a?(Hash) && door['gate'].is_a?(Hash) ? door['gate']['creditOnPass'] : nil
      next unless credit.is_a?(Hash)

      credit.each_value do |block|
        set = block.is_a?(Hash) ? block['setGlobal'] : nil
        names += set.keys.map(&:to_s) if set.is_a?(Hash)
      end
    end
  end
  names += ValidateSocial::Deduction.server_owned_names(json_data)[0]
  names += validator_doom_global_names(json_data)
  names += validator_lure_global_names(json_data)
  names += validator_reset_mail_global_names(json_data)
  names += BreakEscape::HelpdeskModel.on_fail_global_names(json_data) # HelpdeskAccess#server_helpdesk_burn_global_names
  # T5 TideEvents#server_tide_global_names: every pool due/cost and fixed due, with the doom bar (the run state needs it).
  names += BreakEscape::TideEventModel.server_only_names(BreakEscape::TideEventModel.config_in(json_data)) unless validator_doom_global_names(json_data).empty?
  names += GATED_SERVER_OWNED_GLOBALS
  # EH1 HeldItemGlobals#held_item_global_names: the declared keys of heldItemGlobals.
  held = json_data['heldItemGlobals']
  if held.is_a?(Hash) && json_data['globalVariables'].is_a?(Hash)
    names += held.select { |n, rule| rule.is_a?(Hash) && json_data['globalVariables'].key?(n) }.keys
  end
  # EH1 9A CarriedRecord#carried_record_global_names: the declared names carriedRecord yields.
  names += BreakEscape::CarriedRecordModel.global_names(json_data['carriedRecord'], json_data['globalVariables'])
  # EH1 PlayerRoles#server_role_global_names: player_role, for a mission with playerRoles.
  roles = Array(json_data['playerRoles']).select { |r| r.is_a?(Hash) && r['id'].is_a?(String) && !r['id'].empty? }
  if roles.any?
    names << 'player_role'
    # ... and every declared name any role's startGlobals sets.
    declared = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
    # ... except the assistant's token count, which the game spends.
    assistant = json_data.dig('networkView', 'assistant') if json_data['networkView'].is_a?(Hash)
    tokens = assistant['tokensGlobal'] if assistant.is_a?(Hash)
    roles.each { |r| r['startGlobals'].each_key { |n| names << n if declared.key?(n) && n != tokens } if r['startGlobals'].is_a?(Hash) }
  end
  names.map(&:to_s).to_set
end

# Game.doom_config_in + doom_thresholds_in: the switched-on doom block's thresholds, sorted.
def validator_doom_thresholds(json_data)
  cfg = json_data.is_a?(Hash) ? json_data['doom'] : nil
  return [] unless cfg.is_a?(Hash) && cfg['max'].is_a?(Integer) && cfg['max'].positive?

  list = cfg['thresholds'].is_a?(Array) ? cfg['thresholds'].grep(Hash) : []
  list.select { |t| t['id'].is_a?(String) && t['at'].is_a?(Integer) }.sort_by { |t| t['at'] }
end

# Game.doom_global_names_in: doom_level, each threshold's doom_threshold_<id> and its set_global keys.
def validator_doom_global_names(json_data)
  cfg = json_data.is_a?(Hash) ? json_data['doom'] : nil
  return [] unless cfg.is_a?(Hash) && cfg['max'].is_a?(Integer) && cfg['max'].positive?

  names = ['doom_level']
  validator_doom_thresholds(json_data).each do |t|
    names << "doom_threshold_#{t['id']}"
    Array(t['actions']).grep(Hash).each do |a|
      names << a['key'].to_s if a['type'] == 'set_global' && a['key'].is_a?(String) && !a['key'].empty?
    end
  end
  names.uniq.sort
end

# Game.lure_global_names_in: a serverJudge phish target's outcome.setGlobal names.
def validator_lure_global_names(json_data)
  targets = json_data.is_a?(Hash) && json_data['social'].is_a?(Hash) ? json_data['social']['phishTargets'] : nil
  Array(targets).flat_map do |t|
    next [] unless t.is_a?(Hash) && t['serverJudge'] == true

    sets = t['outcome'].is_a?(Hash) ? t['outcome']['setGlobal'] : nil
    sets.is_a?(Hash) ? sets.keys.grep(String) : []
  end.uniq.sort
end

# HelpdeskAccess#server_reset_mail_global_names: the unlockedBy global of each mailClient account that
# has unlockedByReset, sorted.
def validator_reset_mail_global_names(json_data)
  mail = json_data.is_a?(Hash) && json_data['social'].is_a?(Hash) ? json_data['social']['mailClient'] : nil
  accounts = mail.is_a?(Hash) ? mail['accounts'] : nil
  Array(accounts).filter_map do |acct|
    next unless acct.is_a?(Hash) && acct['unlockedByReset'].is_a?(String) && !acct['unlockedByReset'].empty?

    acct['unlockedBy'] if acct['unlockedBy'].is_a?(String) && !acct['unlockedBy'].empty?
  end.uniq.sort
end
