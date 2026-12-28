# frozen_string_literal: true

require 'json'
require 'set'
require_relative 'room_loader_art_sets'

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
#   - waterLap, per room, on the room's effective config (top level merged with the room's own): a loop name
#     that is not sea, shore, channel or font; the font loop on anything but a 100 x 32 px rect; masks that are not [x, y, w, h] with a positive size; a shape partly or
#     wholly outside the room (size from the room's tilemap json); a shape over a door lane that no mask clears
#     (lanes as scripts/check_door_lanes.py; open outdoor joins have no door and are skipped).
#   - windowRain switched on in a room whose map places no window that has pane data (nothing would show).
#
# A scenario with no `atmosphere` anywhere gets no line from this file.

ATMOSPHERE_KEYS_JS = File.expand_path('../public/break_escape/js/systems/atmosphere/keys.js', __dir__)
ATMOSPHERE_GAME_JS = File.expand_path('../public/break_escape/js/core/game.js', __dir__)
ATMOSPHERE_ROOMS_DIR = File.expand_path('../public/break_escape/assets/rooms', __dir__)
WATER_LOOPS = %w[sea shore channel font].freeze
WATER_LOOP_ROWS = { 'sea' => 64, 'shore' => 16, 'channel' => 24, 'font' => 32 }.freeze # frame heights, as LOOPS fh in water-lap.js
WATER_FONT_PX = [100, 32].freeze # the font loop is drawn for this one ellipse rect (the lodge font)
WATER_EDGE_PX = 16
WATER_DOOR_LANE_PX = 64 # kept clear round every door sprite (DOOR_LANE_PX in water-lap.js)
WATER_ELLIPSE_MAX_W = 4096 / 16 # an ellipse draws its 16 frames side by side: the canvas stays within 4096 px
WATER_TILE = 32
WATER_OPP = { 'north' => 'south', 'south' => 'north', 'east' => 'west', 'west' => 'east' }.freeze

# Room pixel size for a room type: the json game.js loads for it, width/height times the tile size. nil if unknown.
def atmosphere_room_size(type)
  @atmosphere_room_sizes ||= {}
  return @atmosphere_room_sizes[type] if @atmosphere_room_sizes.key?(type)

  @atmosphere_loader_source ||= "#{File.read(ATMOSPHERE_GAME_JS)}\n#{art_sets_loader_source(File.expand_path('..', __dir__))}"
  file = @atmosphere_loader_source[/tilemapTiledJSON\('#{Regexp.escape(type.to_s)}',\s*'rooms\/([\w.-]+)'/, 1]
  path = file && File.join(ATMOSPHERE_ROOMS_DIR, file)
  size = nil
  if path && File.exist?(path)
    j = JSON.parse(File.read(path))
    size = [j['width'] * j['tilewidth'], j['height'] * j['tileheight']] if j['width'] && j['tilewidth']
  end
  @atmosphere_room_sizes[type] = size
end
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
  issues.concat(check_water_lap(json_data)) if rooms.is_a?(Hash)
  if vignette_without_lighting?(json_data)
    issues << '⚠️ WARNING: atmosphere vignette is set but the scenario has no lighting block (or lighting.enabled is false); the engine draws no vignette without the lighting system'
  end
  %w[windowLight screenLight].each do |key|
    next unless effect_without_lighting?(json_data, key)

    issues << "⚠️ WARNING: atmosphere #{key} is set but the scenario has no lighting block (or lighting.enabled is false); it draws through the light map, so nothing shows"
  end
  issues + window_rain_issues(json_data) + window_light_issues(json_data) + steam_issues(json_data)
end

# The shapes a waterLap config draws, in room pixels, as [label, { x:, y:, w:, h: }] (as water-lap.js runsFor).
def water_shapes(cfg)
  px = ->(t) { (t * WATER_TILE).round }
  num = ->(v) { v.is_a?(Numeric) }
  shapes = []
  Array(cfg['edges']).each_with_index do |e, i|
    next unless e.is_a?(Hash) && num.call(e['x']) && num.call(e['y']) && num.call(e['w']) && e['w'].positive?

    x = px.call(e['x'])
    y = px.call(e['y'])
    w = px.call(e['w'])
    h = px.call(num.call(e['h']) && e['h'].positive? ? e['h'] : 1)
    rect = case e['side']
    when 'n' then { x: x, y: y, w: w, h: WATER_EDGE_PX }
    when 's' then { x: x, y: y + h - WATER_EDGE_PX, w: w, h: WATER_EDGE_PX }
    when 'w' then { x: x, y: y, w: WATER_EDGE_PX, h: h }
    when 'e' then { x: x + w - WATER_EDGE_PX, y: y, w: WATER_EDGE_PX, h: h }
    end
    shapes << ["edge #{i}", rect] if rect
  end
  Array(cfg['rects']).each_with_index do |r, i|
    next unless r.is_a?(Hash) && %w[x y w h].all? { |k| num.call(r[k]) } && r['w'].positive? && r['h'].positive?

    shapes << ["rect #{i}", { x: px.call(r['x']), y: px.call(r['y']), w: px.call(r['w']), h: px.call(r['h']) }]
  end
  Array(cfg['channels']).each_with_index do |c, i|
    next unless c.is_a?(Hash) && num.call(c['x']) && num.call(c['y']) && num.call(c['len']) && c['len'].positive? && %w[e w n s].include?(c['dir'])

    max_rows = WATER_LOOP_ROWS.fetch(c['loop'] || 'channel', 24)
    rows = num.call(c['rows']) ? c['rows'].round.clamp(1, max_rows) : max_rows
    len = px.call(c['len'])
    horizontal = %w[e w].include?(c['dir'])
    shapes << ["channel #{i}", { x: px.call(c['x']), y: px.call(c['y']), w: horizontal ? len : rows, h: horizontal ? rows : len }]
  end
  shapes
end

def water_rect_overlap?(a, b)
  a[:x] < b[:x] + b[:w] && b[:x] < a[:x] + a[:w] && a[:y] < b[:y] + b[:h] && b[:y] < a[:y] + a[:h]
end

# `rect` minus every hole, as a list of rects (empty when fully covered).
def water_subtract(rect, holes)
  holes.reduce([rect]) do |pieces, h|
    pieces.flat_map do |p|
      next [p] unless water_rect_overlap?(p, h)

      y0 = [p[:y], h[:y]].max
      y1 = [p[:y] + p[:h], h[:y] + h[:h]].min
      out = []
      out << { x: p[:x], y: p[:y], w: p[:w], h: h[:y] - p[:y] } if h[:y] > p[:y]
      out << { x: p[:x], y: h[:y] + h[:h], w: p[:w], h: p[:y] + p[:h] - (h[:y] + h[:h]) } if h[:y] + h[:h] < p[:y] + p[:h]
      out << { x: p[:x], y: y0, w: h[:x] - p[:x], h: y1 - y0 } if h[:x] > p[:x]
      out << { x: h[:x] + h[:w], y: y0, w: p[:x] + p[:w] - (h[:x] + h[:w]), h: y1 - y0 } if h[:x] + h[:w] < p[:x] + p[:w]
      out
    end
  end
end

# True when `side` of room `id` is an outdoor open join (no door): see check_door_alignment.py open_join.
def water_open_join?(rooms, id, side)
  ra = rooms[id]
  to = ra['connections'].is_a?(Hash) ? ra['connections'][side] : nil
  open_a = ra['outdoor'].is_a?(Hash) ? ra['outdoor']['openSides'] : nil
  return false if ra['locked'] || !open_a.is_a?(Array) || !open_a.include?(side) || !to.is_a?(String)

  rb = rooms[to]
  return false unless rb.is_a?(Hash) && !rb['locked']

  open_b = rb['outdoor'].is_a?(Hash) ? rb['outdoor']['openSides'] : nil
  open_b.is_a?(Array) && open_b.include?(WATER_OPP[side]) && rb['connections'].is_a?(Hash) && rb['connections'][WATER_OPP[side]] == id
end

# Door lanes of a room as [label, rect], skipping open joins.
def water_door_lanes(rooms, id, w, h)
  lanes = []
  (rooms[id]['connections'] || {}).each do |side, to|
    next unless WATER_OPP.key?(side) && !to.nil? && !water_open_join?(rooms, id, side)

    n = to.is_a?(Array) ? to.length : 1
    horizontal_wall = %w[north south].include?(side)
    centres =
      if horizontal_wall
        n == 1 ? [48, w - 48] : (0...n).map { |i| ((48 + ((w - 96).to_f / (n - 1) * i)).floor / WATER_TILE + 0.5) * WATER_TILE }
      else
        n == 1 ? [80] : (0...n).map { |i| 80 + ((h - 160).to_f / (n - 1) * i) }
      end
    centres.each do |c|
      c = c.to_i
      # the door sprite's bounds (doors.js: N/S 32x64 flush with the wall, E/W 32x32 centred 2.5 tiles down), grown
      # by the lane on every side as water-lap.js doorHoles does
      door = case side
      when 'north' then { x: c - 16, y: 0, w: 32, h: 64 }
      when 'south' then { x: c - 16, y: h - 64, w: 32, h: 64 }
      when 'east' then { x: w - 32, y: c - 16, w: 32, h: 32 }
      else { x: 0, y: c - 16, w: 32, h: 32 }
      end
      g = WATER_DOOR_LANE_PX
      lanes << ["#{side} door lane", { x: door[:x] - g, y: door[:y] - g, w: door[:w] + g * 2, h: door[:h] + g * 2 }]
    end
  end
  lanes
end

# waterLap warnings for every room with a config (top-level atmosphere merged with the room's own).
def check_water_lap(json_data)
  issues = []
  rooms = json_data['rooms']
  hash_at = ->(h, key) { h.is_a?(Hash) ? h[key] : nil }
  top = hash_at.call(json_data['atmosphere'], 'waterLap')
  rooms.each do |id, room|
    next unless room.is_a?(Hash)

    own = hash_at.call(hash_at.call(room['lighting'], 'atmosphere'), 'waterLap')
    cfg = {}
    cfg = cfg.merge(top) if top.is_a?(Hash)
    cfg = cfg.merge(own) if own.is_a?(Hash)
    next if cfg.empty?

    %w[edges rects channels].each do |list|
      Array(cfg[list]).each_with_index do |entry, i|
        loop_name = entry['loop'] if entry.is_a?(Hash)
        if loop_name == 'font' && !(list == 'rects' && entry['shape'] == 'ellipse' && [entry['w'], entry['h']].all?(Numeric) &&
                                     [(entry['w'] * WATER_TILE).round, (entry['h'] * WATER_TILE).round] == WATER_FONT_PX)
          issues << "⚠️ WARNING: waterLap #{list} #{i} in room #{id} uses loop \"font\", drawn for one #{WATER_FONT_PX.join('x')} px ellipse rect; at another size its ripples tile or crop"
        end
        next if loop_name.nil? || WATER_LOOPS.include?(loop_name)

        issues << "⚠️ WARNING: waterLap #{list} #{i} in room #{id} names loop #{loop_name.inspect} (the engine has #{WATER_LOOPS.join(', ')}); it is skipped"
      end
    end
    masks = []
    Array(cfg['masks']).each do |m|
      if m.is_a?(Array) && m.length == 4 && m.all?(Numeric) && m[2].positive? && m[3].positive?
        masks << m.map { |v| (v * WATER_TILE).round }.then { |a| { x: a[0], y: a[1], w: a[2], h: a[3] } }
      else
        issues << "⚠️ WARNING: waterLap mask #{m.inspect} in room #{id} must be [x, y, w, h] in tiles with a positive width and height; it is ignored"
      end
    end

    Array(cfg['rects']).each_with_index do |r, i|
      next unless r.is_a?(Hash) && r['shape'] == 'ellipse' && r['w'].is_a?(Numeric) && r['w'] * WATER_TILE > WATER_ELLIPSE_MAX_W

      issues << "⚠️ WARNING: waterLap rect #{i} in room #{id} is an ellipse #{(r['w'] * WATER_TILE).round} px wide; over #{WATER_ELLIPSE_MAX_W} px the engine draws no ellipse (its canvas would pass 4096 px), so the painted water stays"
    end

    size = atmosphere_room_size(room['type'])
    shapes = water_shapes(cfg)
    next if shapes.empty?

    if size
      w, h = size
      shapes.each do |label, r|
        inside = r[:x] >= 0 && r[:y] >= 0 && r[:x] + r[:w] <= w && r[:y] + r[:h] <= h
        next if inside

        wholly_out = r[:x] >= w || r[:y] >= h || r[:x] + r[:w] <= 0 || r[:y] + r[:h] <= 0
        issues << "⚠️ WARNING: waterLap #{label} in room #{id} is #{wholly_out ? 'wholly outside' : 'partly outside'} the #{w}x#{h} px room; #{wholly_out ? 'nothing is drawn' : 'it is clipped'}"
      end
      water_door_lanes(rooms, id, w, h).each do |lane_label, lane|
        shapes.each do |label, r|
          next unless water_rect_overlap?(r, lane)

          ix0 = [r[:x], lane[:x]].max
          iy0 = [r[:y], lane[:y]].max
          common = { x: ix0, y: iy0, w: [r[:x] + r[:w], lane[:x] + lane[:w]].min - ix0, h: [r[:y] + r[:h], lane[:y] + lane[:h]].min - iy0 }
          next if water_subtract(common, masks).empty?

          issues << "⚠️ WARNING: waterLap #{label} in room #{id} runs over the #{lane_label} (the engine cuts a gap there, the door plus #{WATER_DOOR_LANE_PX} px each way, so that water is not drawn)"
        end
      end
    end
  end
  issues
end

# True when a vignette is switched on (top level, or in a room's lighting.atmosphere) and the scenario has no
# usable top-level lighting block.
def vignette_without_lighting?(json_data)
  effect_without_lighting?(json_data, 'vignette')
end

# True when the effect is set somewhere but the scenario has no lighting block (or lighting.enabled is false).
def effect_without_lighting?(json_data, key)
  lighting = json_data['lighting']
  return false if lighting && !(lighting.is_a?(Hash) && lighting['enabled'] == false)

  on = ->(v) { v == true || v.is_a?(Hash) }
  return true if json_data['atmosphere'].is_a?(Hash) && on.call(json_data['atmosphere'][key])

  rooms = json_data['rooms']
  return false unless rooms.is_a?(Hash)

  rooms.values.any? { |r| r.is_a?(Hash) && r['lighting'].is_a?(Hash) && r['lighting']['atmosphere'].is_a?(Hash) && on.call(r['lighting']['atmosphere'][key]) }
end

WINDOW_WALL_REACH_PX = 80 # a window whose bottom is this close to the room top is on the back wall (window-light.js)
ATMOSPHERE_OBJECTS_DIR = File.expand_path('../public/break_escape/assets/objects', __dir__)

# True when the room's map, or a scenario object given a tile position, places a window on the back wall, by the
# rule window-light.js findWindows uses: a texture name with "window" (not "rain") whose bottom is within
# WINDOW_WALL_REACH_PX of the room's top. An object with no tile position takes a map slot (seen in the map) or a
# floor spot. A room type with no map file answers true (the map check belongs to other validators).
def room_has_window_sprite?(room, maps_dir = ROOM_MAPS_DIR)
  window = ->(name) { name.match?(/window/i) && !name.match?(/rain/i) }
  objects = room['objects'].is_a?(Array) ? room['objects'] : []
  placed = objects.any? do |o|
    next false unless o.is_a?(Hash) && o['position'].is_a?(Hash) && o['position']['y'].is_a?(Numeric)

    name = [o['sprite'], o['type']].map(&:to_s).find { |k| window.call(k) }
    name && (o['position']['y'] * WATER_TILE) + png_height(File.join(ATMOSPHERE_OBJECTS_DIR, "#{File.basename(name)}.png")) <= WINDOW_WALL_REACH_PX
  end
  return true if placed

  path = File.join(maps_dir, "#{room['type']}.json")
  return true unless room['type'].is_a?(String) && File.exist?(path)

  map = JSON.parse(File.read(path))
  heights = {}
  (map['tilesets'] || []).each do |ts|
    (ts['tiles'] || []).each do |tile|
      heights[ts['firstgid'] + tile['id']] = tile['imageheight'] if window.call(File.basename(tile['image'].to_s, '.png'))
    end
  end
  (map['layers'] || []).any? do |l|
    (l['objects'] || []).any? do |o|
      gid = o['gid'].to_i & 0x1fffffff
      next false unless heights.key?(gid)

      # Tiled gives a tile object's bottom edge; the game keeps its top and draws the image at its own height
      o['y'].to_f - o['height'].to_f + (heights[gid] || o['height']).to_f <= WINDOW_WALL_REACH_PX
    end
  end
rescue JSON::ParserError
  true
end

# Height in px from a PNG's header; 0 when there is no file.
def png_height(path)
  File.exist?(path) ? File.binread(path, 4, 20).unpack1('N') : 0
end

# True when the room's map or a scenario object places a sprite whose texture name passes the block.
# A room type with no map file answers true (the map check belongs to other validators).
def room_places_sprite?(room, &match)
  objects = room['objects'].is_a?(Array) ? room['objects'] : []
  return true if objects.any? { |o| o.is_a?(Hash) && [o['sprite'], o['type']].any? { |k| match.call(k.to_s) } }

  path = File.join(ROOM_MAPS_DIR, "#{room['type']}.json")
  return true unless room['type'].is_a?(String) && File.exist?(path)

  map = JSON.parse(File.read(path))
  gids = Set.new
  (map['tilesets'] || []).each do |ts|
    (ts['tiles'] || []).each do |tile|
      name = File.basename(tile['image'].to_s, '.png')
      gids << (ts['firstgid'] + tile['id']) if match.call(name)
    end
  end
  return false if gids.empty?

  (map['layers'] || []).any? { |l| (l['objects'] || []).any? { |o| gids.include?(o['gid'].to_i & 0x1fffffff) } }
rescue JSON::ParserError
  true
end

# windowLight checks: a night value that is not a condition, and a room that has no window to light from.
def window_light_issues(json_data)
  issues = []
  night_check = lambda do |cfg, where|
    next unless cfg.is_a?(Hash) && cfg['night'].is_a?(String)

    issues << "⚠️ WARNING: atmosphere windowLight night on #{where} (#{cfg['night'].inspect}) does not read globalVars, so it never changes; use true, or a condition such as \"globalVars.night === true\"" unless cfg['night'].include?('globalVars')
  end
  top = json_data['atmosphere'].is_a?(Hash) ? json_data['atmosphere']['windowLight'] : nil
  night_check.call(top, 'the scenario')
  rooms = json_data['rooms']
  return issues unless rooms.is_a?(Hash)

  top_on = top == true || top.is_a?(Hash)
  rooms.each do |id, room|
    next unless room.is_a?(Hash)

    block = room.dig('lighting', 'atmosphere') if room['lighting'].is_a?(Hash)
    next if block == false

    own = block.is_a?(Hash) ? block['windowLight'] : nil
    night_check.call(own, "room #{id}")
    next unless own == true || own.is_a?(Hash)
    next if [own, top].any? { |c| c.is_a?(Hash) && c['windows'].is_a?(Array) && !c['windows'].empty? }

    issues << "⚠️ WARNING: atmosphere windowLight on room #{id}: its map places no back-wall window sprite and no windows spans are set, so nothing shows" unless room_has_window_sprite?(room)
  end
  issues << '⚠️ WARNING: atmosphere windowLight is on for the scenario but no room places a back-wall window sprite (and no windows spans are set), so nothing shows' if top_on && !(top.is_a?(Hash) && top['windows'].is_a?(Array) && !top['windows'].empty?) && rooms.values.none? { |r| r.is_a?(Hash) && room_has_window_sprite?(r) }
  issues
end

# Texture-name fragments steam rises from by default (as steam.js DEFAULT_PROPS).
STEAM_PROPS = %w[kettle coffee_station coffee_machine espresso hot_water_boiler urn].freeze

# steam checks: when conditions that never change, and a room with nothing to steam from.
def steam_issues(json_data)
  issues = []
  when_check = lambda do |cfg, where|
    next unless cfg.is_a?(Hash)

    conds = [cfg['when']] + (cfg['at'].is_a?(Array) ? cfg['at'].map { |a| a.is_a?(Hash) ? a['when'] : nil } : [])
    conds.each do |c|
      next unless c.is_a?(String) && !c.include?('globalVars')

      issues << "⚠️ WARNING: atmosphere steam when on #{where} (#{c.inspect}) does not read globalVars, so it never changes; use a condition such as \"globalVars.boiler_on === true\""
    end
  end
  top = json_data['atmosphere'].is_a?(Hash) ? json_data['atmosphere']['steam'] : nil
  when_check.call(top, 'the scenario')
  rooms = json_data['rooms']
  return issues unless rooms.is_a?(Hash)

  top_on = top == true || top.is_a?(Hash)
  any_source = false
  rooms.each do |id, room|
    next unless room.is_a?(Hash)

    block = room.dig('lighting', 'atmosphere') if room['lighting'].is_a?(Hash)
    next if block == false

    own = block.is_a?(Hash) ? block['steam'] : nil
    when_check.call(own, "room #{id}")
    own_on = own == true || own.is_a?(Hash)
    next if own == false || !(top_on || own_on)

    cfg = (top.is_a?(Hash) ? top : {}).merge(own.is_a?(Hash) ? own : {})   # as registry.js effectConfig
    props = cfg['props'].is_a?(Array) ? cfg['props'].grep(String).map(&:downcase) : STEAM_PROPS
    source = (cfg['at'].is_a?(Array) && !cfg['at'].empty?) ||
             (!props.empty? && room_places_sprite?(room) { |name| props.any? { |p| name.downcase.include?(p) } })
    any_source ||= source
    next if source || !own_on

    issues << "⚠️ WARNING: atmosphere steam on room #{id}: its map places no steaming prop (#{props.join(', ')}) and no at positions are set, so nothing shows"
  end
  issues << '⚠️ WARNING: atmosphere steam is on for the scenario but no room places a steaming prop (and no at positions are set), so nothing shows' if top_on && !any_source
  issues
end
