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
#   room_preload_run_everywhere     WARNING  top-level runWhilePreviewed is true
#
# A mapping whose event only fires while its own NPC's room is awake (self_bound?) is skipped by the three
# mapping rules. Also here: preview_component / start_component (the static twin of Game#previewable_room?),
# used by check_unheard_room_triggers and validate_npc_needs, and preload_report (--preload-report).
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
    if all_run
      issues << "⚠️ WARNING: [room_preload_run_everywhere] top-level runWhilePreviewed is true, so every NPC acts from rooms the player cannot see " \
                'and every other room_preload rule is skipped. Set runWhilePreviewed on the NPCs that need it (patrols, scripted NPCs) instead.'
    end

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
          next if self_bound?(m, id, room_id)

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

  # The runtime's `has` (npc-manager.js _holdForDormancy): anything except null, undefined and false counts,
  # so `actions: []`, `needs: {}` and `knot: ""` are present.
  def used?(value)
    !(value.nil? || value == false)
  end

  # A mapping whose event cannot fire while its own NPC's room is only previewed, so none of the dormancy
  # rules can apply to it (ROOM_PRELOAD_S4_R1 M1):
  #   room_entered:<own room>   the room is woken under the player's feet before the event fires
  #   npc_arrived:<self>, npc_left:<self>   a sleeping NPC does not walk
  #   npc_used:*  with a condition that pins data.npcId to the NPC itself   only its own needs job emits it
  # A condition that needs a global which is true only while the player is in the room is not detected.
  def self_bound?(mapping, npc_id, room_id)
    pat = mapping['eventPattern']
    return false unless pat.is_a?(String) && !npc_id.empty?
    return true if pat == "room_entered:#{room_id}" || pat == "npc_arrived:#{npc_id}" || pat == "npc_left:#{npc_id}"

    pat.start_with?('npc_used:') && pins_npc?(mapping['condition'], npc_id)
  end

  # `data.npcId === '<id>'` in a condition with no `||` (an alternative would let another NPC through).
  def pins_npc?(condition, npc_id)
    text = condition.to_s
    return false if text.include?('||')

    text.match?(/\bdata\.npcId\s*===?\s*(["'])#{Regexp.escape(npc_id)}\1/)
  end

  # Fields that only present (bark text, trigger bookkeeping): a missed mapping with nothing else harms nobody.
  # check_unheard_room_triggers reads the same list.
  PRESENTATION_ONLY_FIELDS = %w[eventPattern condition onceOnly maxTriggers cooldown fireOnlyWhenLoaded bark message barkDelay _comment].freeze
  # Mapping keys that open a conversation or minigame or walk an NPC in, out or to the player: the agency keys that
  # are held while a room sleeps and replayed at wake (plan section 15 rules 1-2), so the replay can come late or fail
  # its condition. check_unheard_room_triggers keeps judging these under preload. The README lists the same keys.
  OPENER_KEYS = %w[knot targetKnot conversationMode ring openMinigame endingCheck navigateToPlayer walkIn walkOut].freeze

  # Rooms the preload walk can reach from `seeds` over preview edges (game.rb preview_edge?, read from static
  # data): the far room is not `locked`, has no secondStep, and no door of either room of the edge carries a gate.
  # A route room or awareness world room cannot be told apart statically and counts as any other room.
  def preview_component(json_data, seeds)
    rooms = json_data.is_a?(Hash) && json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}
    seen = []
    queue = Array(seeds).select { |r| rooms[r].is_a?(Hash) }
    queue.each { |r| seen << r unless seen.include?(r) }
    until queue.empty?
      cur = queue.shift
      neighbours(rooms, cur).each do |other|
        next if seen.include?(other) || !preview_edge?(rooms, cur, other)

        seen << other
        queue << other
      end
    end
    seen
  end

  def start_component(json_data)
    start = json_data.is_a?(Hash) ? json_data['startRoom'] : nil
    start.is_a?(String) ? preview_component(json_data, [start]) : []
  end

  def neighbours(rooms, room_id)
    exits = lambda do |room|
      room.is_a?(Hash) && room['connections'].is_a?(Hash) ? room['connections'].values.flat_map { |v| Array(v) }.grep(String) : []
    end
    naming = rooms.select { |id, room| id != room_id && exits.call(room).include?(room_id) }.keys
    (exits.call(rooms[room_id]) + naming).uniq - [room_id]
  end

  def preview_edge?(rooms, from_id, to_id)
    to = rooms[to_id]
    return false unless to.is_a?(Hash)
    return false if to['locked'] == true
    return false unless [nil, false, '', {}, []].include?(to['secondStep'])

    !edge_gated?(rooms, from_id, to_id) && !edge_gated?(rooms, to_id, from_id)
  end

  def edge_gated?(rooms, room_id, other_id)
    doors = rooms[room_id].is_a?(Hash) && rooms[room_id]['doors'].is_a?(Array) ? rooms[room_id]['doors'] : []
    doors.any? { |d| d.is_a?(Hash) && d['connectedRoom'] == other_id && d['gate'].is_a?(Hash) }
  end

  # --preload-report: every `fireOnlyWhenLoaded` mapping with a lasting effect on an NPC that sits in the start
  # room's preview component outside the start room. Such a mapping was written to be missed when its room has
  # not loaded; with preload on that room is registered at boot, so it may now fire. Names only, no values.
  def preload_report(json_data)
    return [] unless json_data.is_a?(Hash) && json_data['rooms'].is_a?(Hash)

    component = start_component(json_data) - [json_data['startRoom']]
    lines = []
    component.each do |room_id|
      Array(json_data['rooms'][room_id]['npcs']).each do |npc|
        next unless npc.is_a?(Hash) && npc['eventMappings'].is_a?(Array)

        npc['eventMappings'].each_with_index do |m, i|
          next unless m.is_a?(Hash) && m['fireOnlyWhenLoaded'] == true

          lasting = m.keys - PRESENTATION_ONLY_FIELDS
          next if lasting.empty?

          lines << "NPC '#{npc['id']}' (room '#{room_id}') eventMappings[#{i}]#{pattern_note(m)}: lasting keys #{lasting.join(', ')}"
        end
      end
    end
    lines
  end

  def pattern_note(mapping)
    pat = mapping['eventPattern']
    pat.is_a?(String) && pat.match?(/\A[\w:.*\-]{1,80}\z/) ? " (eventPattern #{pat})" : ''
  end
end

def check_room_preload(json_data)
  ValidateRoomPreload.check_room_preload(json_data)
end
