# frozen_string_literal: true

# Wall tops (EH2 slice A1 adds the key checks; slice B adds the door-topper and curtain lints).
# One entry point, check_wall_tops, called by scripts/validate_scenario.rb. The schema accepts only the
# seven materials; this warns when the tint is not #rrggbb (the engine ignores it) and when a material
# is not one the engine draws (it falls back to oak). The material warning cannot fire on a scenario that
# passes the schema (its enum already errors); it is there for runs that skip the schema.
WALL_TOP_MATERIALS = %w[stone brick oak plank plaster rock iron].freeze
WALL_TOP_TINT_RE = /\A#[0-9a-f]{6}\z/i

def check_wall_tops(json_data)
  issues = []
  return issues unless json_data.is_a?(Hash)

  check_spec = lambda do |spec, where|
    return unless spec

    material = spec.is_a?(String) ? spec : (spec.is_a?(Hash) ? spec['material'] : nil)
    if material.is_a?(String) && !WALL_TOP_MATERIALS.include?(material)
      issues << "⚠️ WARNING: wallTop #{material.inspect} on #{where} is not one of #{WALL_TOP_MATERIALS.join(', ')}; the engine uses oak"
    end
    return unless spec.is_a?(Hash) && spec.key?('tint')

    tint = spec['tint']
    issues << "⚠️ WARNING: wallTop tint #{tint.to_s.inspect} on #{where} is not #rrggbb; the engine ignores it" unless tint.is_a?(String) && WALL_TOP_TINT_RE.match?(tint)
  end

  check_spec.call(json_data['wallTop'], 'the scenario')
  rooms = json_data['rooms']
  return issues unless rooms.is_a?(Hash)

  rooms.each { |id, room| check_spec.call(room['wallTop'], "room #{id}") if room.is_a?(Hash) }
  issues
end
