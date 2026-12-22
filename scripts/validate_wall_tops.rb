# frozen_string_literal: true

# Wall tops (systems/wall-tops.js; the door-topper and curtain lints come with the door styles).
# One entry point, check_wall_tops, called by scripts/validate_scenario.rb. Warnings:
# - a material outside the seven (the schema enum also errors; this covers runs that skip the schema);
# - a material the engine does not draw yet (not in BUILT in wall-top-patterns.js, read by text): it is
#   drawn as stone;
# - an object with no material string (the engine ignores it), or with keys other than material and
#   tint (the server drops them from the bootstrap);
# - an empty material (the engine ignores it, so the top-level value or none applies);
# - a tint that is not #rrggbb (the engine ignores it);
# - a room with a wallTop (own or top-level) whose map has no tileset named like its type (nothing is painted).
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

WALL_TOP_ROOMS_DIR = File.expand_path('../public/break_escape/assets/rooms', __dir__)

# Tileset names in a room type's map; nil when the map cannot be read (no warning is raised then).
def wall_top_tileset_names(type, dir = WALL_TOP_ROOMS_DIR)
  return nil unless type.is_a?(String) && type.match?(/\A[\w-]+\z/)

  path = File.join(dir, "#{type}.json")
  return nil unless File.exist?(path)

  tilesets = JSON.parse(File.read(path))['tilesets']
  tilesets.is_a?(Array) ? tilesets.map { |t| t.is_a?(Hash) ? t['name'] : nil } : nil
rescue JSON::ParserError
  nil
end

# True when the engine would read a material from this value (a non-empty string, or a Hash with one).
def wall_top_spec_usable?(spec)
  material = spec.is_a?(Hash) ? spec['material'] : spec
  material.is_a?(String) && !material.empty?
end

def check_wall_tops(json_data, built = wall_top_built_materials, rooms_dir = WALL_TOP_ROOMS_DIR)
  issues = []
  return issues unless json_data.is_a?(Hash)

  check_spec = lambda do |spec, where|
    return if spec.nil?

    if (spec.is_a?(String) && spec.empty?) || (spec.is_a?(Hash) && spec['material'] == '')
      issues << "⚠️ WARNING: wallTop on #{where} has an empty material; the engine ignores it"
      return
    end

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

  rooms.each do |id, room|
    next unless room.is_a?(Hash)

    check_spec.call(room['wallTop'], "room #{id}")
    next unless wall_top_spec_usable?(room['wallTop']) || wall_top_spec_usable?(json_data['wallTop'])

    names = wall_top_tileset_names(room['type'], rooms_dir)
    next if names.nil? || names.include?(room['type'])

    issues << "⚠️ WARNING: room #{id} has a wallTop but its map #{room['type']}.json has no tileset named #{room['type']}; the engine paints nothing there"
  end
  issues
end
