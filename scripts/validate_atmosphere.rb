# frozen_string_literal: true

# Atmosphere effects (EH2 slice A1; public/break_escape/js/systems/atmosphere/). One entry point,
# check_atmosphere, called by scripts/validate_scenario.rb. The schema (scenario-schema.json,
# definitions.atmosphere) errors on a wrong type or an out-of-range value; this file warns about what
# the schema cannot say:
#
#   - a key under atmosphere that the engine does not know (ignored by the engine);
#   - an `atmosphere` block in the wrong place (on a room instead of in the room's lighting block);
#   - dust rects that are not [x, y, w, h] with a positive width and height;
#   - lightning gapS whose first number is above its second;
#   - the test marker (probe) set by a scenario whose id does not start with test_;
#   - windowRain switched on in a room whose map places no window that has pane data (nothing would show).
#
# A scenario with no `atmosphere` anywhere gets no line from this file.
require 'json'
require 'set'

ATMOSPHERE_KEYS_JS = File.expand_path('../public/break_escape/js/systems/atmosphere/keys.js', __dir__)
WINDOW_PANES_JS = File.expand_path('../public/break_escape/js/systems/atmosphere/window-panes.js', __dir__)
ROOM_MAPS_DIR = File.expand_path('../public/break_escape/assets/rooms', __dir__)

# The effect ids, read from keys.js so the list cannot drift (a test compares them with the schema).
def known_atmosphere_keys
  File.read(ATMOSPHERE_KEYS_JS).scan(/\{ id: '(\w+)'/).flatten
end

# The window texture names that have pane data, read from window-panes.js (one entry per line).
def window_pane_keys
  File.read(WINDOW_PANES_JS).scan(/^\s+(\w+): \{ w:/).flatten
end

# True when the room's map places a window that has pane data, or a scenario object uses one as its sprite.
# A room type with no map file answers true (the map check belongs to other validators).
def room_has_pane_window?(room, pane_keys)
  objects = room['objects'].is_a?(Array) ? room['objects'] : []
  return true if objects.any? { |o| o.is_a?(Hash) && (pane_keys.include?(o['sprite']) || pane_keys.include?(o['type'])) }

  path = File.join(ROOM_MAPS_DIR, "#{room['type']}.json")
  return true unless room['type'].is_a?(String) && File.exist?(path)

  map = JSON.parse(File.read(path))
  gids = Set.new
  (map['tilesets'] || []).each do |ts|
    (ts['tiles'] || []).each do |tile|
      gids << (ts['firstgid'] + tile['id']) if pane_keys.include?(File.basename(tile['image'].to_s, '.png'))
    end
  end
  return false if gids.empty?

  (map['layers'] || []).any? { |l| (l['objects'] || []).any? { |o| gids.include?(o['gid'].to_i & 0x1fffffff) } }
rescue JSON::ParserError
  true
end

def window_rain_issues(json_data)
  rooms = json_data['rooms']
  return [] unless rooms.is_a?(Hash)

  top = json_data['atmosphere'].is_a?(Hash) ? json_data['atmosphere']['windowRain'] : nil
  top_on = top == true || top.is_a?(Hash)
  pane_keys = window_pane_keys
  issues = []
  any_window = false
  rooms.each do |id, room|
    next unless room.is_a?(Hash)

    block = room.dig('lighting', 'atmosphere') if room['lighting'].is_a?(Hash)
    next if block == false

    own = block.is_a?(Hash) ? block['windowRain'] : nil
    next if own == false

    has = room_has_pane_window?(room, pane_keys)
    any_window ||= has
    next unless own == true || own.is_a?(Hash)

    issues << "⚠️ WARNING: atmosphere windowRain on room #{id}: its map places no window with pane data (#{pane_keys.join(', ')}), so nothing shows" unless has
  end
  issues << "⚠️ WARNING: atmosphere windowRain is on for the scenario but no room places a window with pane data (#{pane_keys.join(', ')}), so nothing shows" if top_on && !any_window
  issues
end

def check_atmosphere(json_data, scenario_id = nil)
  issues = []
  return issues unless json_data.is_a?(Hash)

  known = known_atmosphere_keys
  test_scenario = scenario_id.to_s.start_with?('test_')
  check_block = lambda do |block, where|
    next unless block.is_a?(Hash)

    block.each do |key, value|
      unless known.include?(key)
        issues << "⚠️ WARNING: atmosphere key #{key.inspect} on #{where} is unknown (the engine reads #{known.join(', ')}); it is ignored"
        next
      end
      if key == 'probe' && !test_scenario
        issues << "⚠️ WARNING: atmosphere key \"probe\" on #{where} is the test marker (a magenta square in the room's corner); only test_ scenarios should set it"
      end
      next unless value.is_a?(Hash)

      if key == 'dust' && value['rects'].is_a?(Array)
        bad = value['rects'].reject { |r| r.is_a?(Array) && r.length == 4 && r.all?(Numeric) && r[2].positive? && r[3].positive? }
        issues << "⚠️ WARNING: atmosphere dust rects on #{where} must each be [x, y, w, h] in tiles with a positive width and height" unless bad.empty?
      end
      next unless key == 'lightning' && value['gapS'].is_a?(Array) && value['gapS'].length == 2 && value['gapS'].all?(Numeric)

      issues << "⚠️ WARNING: atmosphere lightning gapS on #{where} has its first number above its second; the engine swaps them" if value['gapS'][0] > value['gapS'][1]
    end
  end

  check_block.call(json_data['atmosphere'], 'the scenario')
  rooms = json_data['rooms']
  if rooms.is_a?(Hash)
    rooms.each do |id, room|
      next unless room.is_a?(Hash)

      issues << "⚠️ WARNING: Room '#{id}' has an atmosphere block of its own; it belongs inside the room's lighting block (lighting.atmosphere), so the engine ignores it" if room.key?('atmosphere')
      check_block.call(room.dig('lighting', 'atmosphere'), "room #{id}") if room['lighting'].is_a?(Hash)
    end
  end
  if vignette_without_lighting?(json_data)
    issues << '⚠️ WARNING: atmosphere vignette is set but the scenario has no lighting block (or lighting.enabled is false); the engine draws no vignette without the lighting system'
  end
  issues + window_rain_issues(json_data)
end

# True when a vignette is switched on (top level, or in a room's lighting.atmosphere) and the scenario has no
# usable top-level lighting block.
def vignette_without_lighting?(json_data)
  lighting = json_data['lighting']
  return false if lighting && !(lighting.is_a?(Hash) && lighting['enabled'] == false)

  on = ->(v) { v == true || v.is_a?(Hash) }
  return true if json_data['atmosphere'].is_a?(Hash) && on.call(json_data['atmosphere']['vignette'])

  rooms = json_data['rooms']
  return false unless rooms.is_a?(Hash)

  rooms.values.any? { |r| r.is_a?(Hash) && r['lighting'].is_a?(Hash) && r['lighting']['atmosphere'].is_a?(Hash) && on.call(r['lighting']['atmosphere']['vignette']) }
end
