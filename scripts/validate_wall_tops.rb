# frozen_string_literal: true

# Wall tops (systems/wall-tops.js; the door-topper and curtain lints come with the door styles).
# One entry point, check_wall_tops, called by scripts/validate_scenario.rb. Warnings:
# - a material outside the seven (the schema enum also errors; this covers runs that skip the schema);
# - a material the engine does not draw yet (not in BUILT in wall-top-patterns.js, read by text): it is
#   drawn as stone;
# - an object with no material string (the engine ignores it), or with keys other than material and
#   tint (the server drops them from the bootstrap);
# - a tint that is not #rrggbb (the engine ignores it).
WALL_TOP_MATERIALS = %w[stone brick oak plank plaster rock iron].freeze
WALL_TOP_TINT_RE = /\A#[0-9a-f]{6}\z/i
WALL_TOP_KEYS = %w[material tint].freeze
WALL_TOP_PATTERNS_JS = File.expand_path('../public/break_escape/js/systems/wall-top-patterns.js', __dir__)

# Materials the engine paints, from `const BUILT = new Set([...])` in wall-top-patterns.js. All seven when
# the file or the line cannot be read, so a missing file raises no false warnings.
def wall_top_built_materials(path = WALL_TOP_PATTERNS_JS)
  line = File.exist?(path) ? File.read(path)[/const BUILT = new Set\(\[([^\]]*)\]\)/, 1] : nil
  return WALL_TOP_MATERIALS if line.nil?

  line.scan(/'([a-z]+)'/).flatten
end

def check_wall_tops(json_data, built = wall_top_built_materials)
  issues = []
  return issues unless json_data.is_a?(Hash)

  check_spec = lambda do |spec, where|
    return if spec.nil?

    if spec.is_a?(Hash)
      extra = spec.keys - WALL_TOP_KEYS
      issues << "⚠️ WARNING: wallTop on #{where} has keys #{extra.join(', ')}; only material and tint reach the engine" unless extra.empty?
      unless spec['material'].is_a?(String)
        issues << "⚠️ WARNING: wallTop on #{where} has no material string; the engine ignores it"
        return
      end
    elsif !spec.is_a?(String)
      issues << "⚠️ WARNING: wallTop on #{where} is not a material name or { material, tint }; the engine ignores it"
      return
    end

    material = spec.is_a?(String) ? spec : spec['material']
    if !WALL_TOP_MATERIALS.include?(material)
      issues << "⚠️ WARNING: wallTop #{material.inspect} on #{where} is not one of #{WALL_TOP_MATERIALS.join(', ')}; the engine uses stone"
    elsif !built.include?(material)
      issues << "⚠️ WARNING: wallTop #{material.inspect} on #{where} is not drawn yet (built: #{built.join(', ')}); the engine uses stone"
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
