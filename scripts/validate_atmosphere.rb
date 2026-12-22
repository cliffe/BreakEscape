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
#   - the test marker (probe) set by a scenario whose id does not start with test_.
#
# A scenario with no `atmosphere` anywhere gets no line from this file.
ATMOSPHERE_KEYS_JS = File.expand_path('../public/break_escape/js/systems/atmosphere/keys.js', __dir__)

# The effect ids, read from keys.js so the list cannot drift (a test compares them with the schema).
def known_atmosphere_keys
  File.read(ATMOSPHERE_KEYS_JS).scan(/\{ id: '(\w+)'/).flatten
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
  issues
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
