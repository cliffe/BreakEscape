# frozen_string_literal: true

# Room preload validator rules (ROOM_PRELOAD_PLAN.md sections 6, 15 and 16, slice S4).
#
#   check_room_preload(json_data, js_path: DORMANCY_JS) -> issue strings
#
# Every rule applies only when the scenario has `"roomPreload": true`. With the flag off or absent the
# result is always [], so a mission that has not opted in keeps its validator output exactly.
#
# The key lists come from NPCManager.DORMANCY_KEYS in npc-manager.js, parsed here at load time. They are
# never copied: test/js/validator-room-preload.test.mjs compares this parse with the real constant.
#
# Rule ids (they open each message):
#   room_preload_mixed_mapping      ERROR    agency key beside a repeating state key, NPC may be dormant
#   room_preload_self_condition     WARNING  condition reads a global the same mapping sets
#   room_preload_delay_gate_state   WARNING  delayMs + whenPerceivable/whenInView + a state key
#   room_preload_flag_shape         ERROR    runWhilePreviewed is not a boolean
#
# "Previewable NPC": an NPC in any room except the start room, not a phone NPC, without
# runWhilePreviewed. Route rooms are decided at run time (an NPC route opens them for the player), so
# they cannot be told apart here and are checked like any other room.
#
# No line quotes a value: NPC ids, room ids, mapping positions and event patterns only.
require 'json'

module ValidateRoomPreload
  DORMANCY_JS = File.expand_path('../public/break_escape/js/systems/npc-manager.js', __dir__)
  # Not in DORMANCY_KEYS: `targetKnot` is folded into `knot` by the engine (S3a R1 M4), so it is held too.
  AGENCY_ALIASES = %w[targetKnot].freeze

  module_function

  # { 'agency' => [...], 'idempotent' => [...], 'repeating' => [...] } read from the JS constant.
  def dormancy_keys(js_path = DORMANCY_JS)
    src = File.read(js_path)
    block = src[/static\s+DORMANCY_KEYS\s*=\s*Object\.freeze\(\{(.*?)\n  \}\);/m, 1]
    raise "DORMANCY_KEYS not found in #{File.basename(js_path)}" unless block

    %w[agency idempotent repeating].to_h do |name|
      list = block[/\b#{name}:\s*Object\.freeze\(\[(.*?)\]\)/m, 1]
      raise "DORMANCY_KEYS.#{name} not found in #{File.basename(js_path)}" unless list

      [name, list.scan(/'([^']+)'/).flatten.freeze]
    end.freeze
  end

  def check_room_preload(json_data, js_path: DORMANCY_JS)
    return [] unless json_data.is_a?(Hash) && json_data['roomPreload'] == true

    keys = dormancy_keys(js_path)
    agency = keys['agency'] + AGENCY_ALIASES
    state = keys['idempotent'] + keys['repeating']
    repeating = keys['repeating']
    issues = []
    rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}
    scenario_runs = json_data['runWhilePreviewed']
    if !scenario_runs.nil? && ![true, false].include?(scenario_runs)
      issues << "❌ ERROR: [room_preload_flag_shape] top-level runWhilePreviewed must be true or false."
    end
    all_run = scenario_runs == true

    rooms.each do |room_id, room|
      next unless room.is_a?(Hash)

      Array(room['npcs']).each do |npc|
        next unless npc.is_a?(Hash)

        id = npc['id'].to_s
        run = npc['runWhilePreviewed']
        if !run.nil? && ![true, false].include?(run)
          issues << "❌ ERROR: [room_preload_flag_shape] NPC '#{id}' in room '#{room_id}': runWhilePreviewed must be true or false."
        end
        next if room_id == json_data['startRoom']
        next if npc['npcType'] == 'phone' || run == true || all_run

        mappings = npc['eventMappings']
        next unless mappings.is_a?(Array)

        mappings.each_with_index do |m, i|
          next unless m.is_a?(Hash)

          where = "NPC '#{id}' (room '#{room_id}') eventMappings[#{i}]#{pattern_note(m)}"
          held = agency.select { |k| used?(m[k]) }
          mixed = held.any? ? repeating.select { |k| used?(m[k]) } : []
          if mixed.any?
            issues << "❌ ERROR: [room_preload_mixed_mapping] #{where} mixes #{held.join(', ')} " \
                      "with #{mixed.join(', ')}. While the room is only previewed the agency half is held and the other half " \
                      'runs at once, and a second run of it would repeat. Split it into two mappings (state on one, agency on the other), ' \
                      "or set runWhilePreviewed on this NPC."
          end

          if held.any? && m['setGlobal'].is_a?(Hash)
            read = m['condition'].to_s.scan(/globalVars\.(\w+)/).flatten.uniq
            clash = read & m['setGlobal'].keys
            if clash.any?
              issues << "⚠️ WARNING: [room_preload_self_condition] #{where} has a condition that reads #{clash.join(', ')}, " \
                        'which the same mapping sets. The state half sets it before the room wakes, so when the held half is replayed ' \
                        'the condition may no longer hold. Gate it on a different global.'
            end
          end

          delayed = m['delayMs'].is_a?(Numeric) && m['delayMs'].positive?
          gated = m['whenPerceivable'] == true || m['whenInView'] == true
          fired = state.select { |k| used?(m[k]) }
          if delayed && gated && fired.any?
            issues << "⚠️ WARNING: [room_preload_delay_gate_state] #{where} combines delayMs with whenPerceivable/whenInView " \
                      "and the state key #{fired.join(', ')}. In a room that is only previewed the state effect runs on time " \
                      'without waiting for the player to see the NPC; only the agency half waits. Split the state key into its own mapping if it should wait.'
          end
        end
      end
    end
    issues
  end

  def used?(value)
    !(value.nil? || value == false || (value.respond_to?(:empty?) && value.empty?))
  end

  def pattern_note(mapping)
    pat = mapping['eventPattern']
    pat.is_a?(String) && pat.match?(/\A[\w:.*\-]{1,80}\z/) ? " (eventPattern #{pat})" : ''
  end
end

def check_room_preload(json_data)
  ValidateRoomPreload.check_room_preload(json_data)
end
