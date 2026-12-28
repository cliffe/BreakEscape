require 'test_helper'
require 'open3'
require 'tmpdir'
require 'json'

# EH2 slice A1 validator checks: atmosphere keys, wall tops, snuffable candles. The check functions are called
# directly; one test goes through validate_scenario.rb to prove they are wired in, and the demo scenario is clean.
require_relative '../../scripts/validate_atmosphere'
require_relative '../../scripts/validate_wall_tops'
require_relative '../../scripts/validate_candle_snuff'

class ValidateAtmosphereTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  def room(extra = {})
    { 'type' => 'room_reception', 'connections' => {}, 'objects' => [] }.merge(extra)
  end

  test 'windowLight and screenLight need the lighting system' do
    %w[windowLight screenLight].each do |key|
      assert_match(/atmosphere #{key} is set but the scenario has no lighting block/, check_atmosphere('atmosphere' => { key => true }, 'rooms' => { 'a' => room('type' => 'room_uni_staff') }).join)
      lit = check_atmosphere('atmosphere' => { key => true }, 'lighting' => { 'enabled' => true }, 'rooms' => { 'a' => room('type' => 'room_uni_staff') }).join
      assert_no_match(/#{key} is set but/, lit)
    end
  end

  test 'windowLight warns for a room with no window sprite unless windows spans are given' do
    lit = { 'enabled' => true }
    on = ->(cfg) { { 'lighting' => { 'atmosphere' => { 'windowLight' => cfg } } } }
    assert_empty check_atmosphere('lighting' => lit, 'rooms' => { 'a' => room(on.call(true).merge('type' => 'room_uni_staff')) })
    assert_match(/windowLight on room a: its map places no back-wall window sprite/, check_atmosphere('lighting' => lit, 'rooms' => { 'a' => room(on.call(true)) }).join)
    assert_empty check_atmosphere('lighting' => lit, 'rooms' => { 'a' => room(on.call('windows' => [[2, 1]])) })
    assert_match(/windowLight is on for the scenario but no room places a back-wall window sprite/, check_atmosphere('lighting' => lit, 'atmosphere' => { 'windowLight' => true }, 'rooms' => { 'a' => room }).join)
    assert_empty check_atmosphere('lighting' => lit, 'atmosphere' => { 'windowLight' => true }, 'rooms' => { 'a' => room('type' => 'room_zds_office') })
  end

  test 'windowLight counts only windows on the back wall' do
    lit = { 'enabled' => true }
    on = { 'atmosphere' => { 'windowLight' => true } }
    low = room('type' => 'none_such', 'lighting' => on)
    assert room_has_window_sprite?(low), 'no map file: left to other validators'
    Dir.mktmpdir do |dir|
      tiles = [{ 'id' => 0, 'image' => 'x/window_blinds1.png', 'imageheight' => 32 }]
      { 'high' => 50, 'low' => 200 }.each do |name, y|
        map = { 'tilesets' => [{ 'firstgid' => 1, 'tiles' => tiles }], 'layers' => [{ 'objects' => [{ 'gid' => 1, 'y' => y, 'height' => 32 }] }] }
        File.write(File.join(dir, "#{name}.json"), JSON.generate(map))
      end
      assert room_has_window_sprite?({ 'type' => 'high' }, dir)
      assert_not room_has_window_sprite?({ 'type' => 'low' }, dir)
      assert_not room_has_window_sprite?({ 'type' => 'low', 'objects' => [{ 'type' => 'window_blinds1' }] }, dir)
      assert room_has_window_sprite?({ 'type' => 'low', 'objects' => [{ 'type' => 'window_blinds1', 'position' => { 'x' => 2, 'y' => 1 } }] }, dir)
    end
    assert_empty check_atmosphere('lighting' => lit, 'rooms' => { 'a' => room('type' => 'room_uni_staff', 'lighting' => on) })
  end

  test 'scenario-wide steam is checked against the rooms' do
    none = /steam is on for the scenario but no room places a steaming prop/
    assert_match(none, check_atmosphere('atmosphere' => { 'steam' => true }, 'rooms' => { 'a' => room }).join)
    assert_empty check_atmosphere('atmosphere' => { 'steam' => true }, 'rooms' => { 'a' => room, 'b' => room('type' => 'room_uni_staff') })
    off = room('type' => 'room_uni_staff', 'lighting' => { 'atmosphere' => { 'steam' => false } })
    assert_match(none, check_atmosphere('atmosphere' => { 'steam' => true }, 'rooms' => { 'a' => room, 'b' => off }).join)
    at = room('lighting' => { 'atmosphere' => { 'steam' => { 'at' => [[1, 1]] } } })
    assert_empty check_atmosphere('atmosphere' => { 'steam' => true }, 'rooms' => { 'a' => at })
  end

  test 'steam warns for a room with nothing to steam from unless at positions are given' do
    on = ->(cfg, type = 'room_reception') { room('type' => type, 'lighting' => { 'atmosphere' => { 'steam' => cfg } }) }
    assert_match(/steam on room a: its map places no steaming prop/, check_atmosphere('rooms' => { 'a' => on.call(true) }).join)
    assert_empty check_atmosphere('rooms' => { 'a' => on.call({ 'at' => [[3, 2]] }) })
    assert_empty check_atmosphere('rooms' => { 'a' => on.call(true, 'room_uni_staff') })
    assert_empty check_atmosphere('rooms' => { 'a' => on.call(true).merge('objects' => [{ 'type' => 'kettle1' }]) })
    assert_match(/no steaming prop \(boiler_pipe\)/, check_atmosphere('rooms' => { 'a' => on.call({ 'props' => ['boiler_pipe'] }, 'room_uni_staff') }).join)
    assert_empty check_atmosphere('atmosphere' => { 'steam' => { 'at' => [[1, 1]] } }, 'rooms' => { 'a' => on.call(true) })
  end

  test 'steam when must read globalVars' do
    staff = ->(cfg) { room('type' => 'room_uni_staff', 'lighting' => { 'atmosphere' => { 'steam' => cfg } }) }
    assert_match(/steam when on room a \("on"\) does not read globalVars/, check_atmosphere('rooms' => { 'a' => staff.call({ 'when' => 'on' }) }).join)
    assert_match(/steam when on room a \("hot"\)/, check_atmosphere('rooms' => { 'a' => staff.call({ 'at' => [{ 'x' => 1, 'y' => 1, 'when' => 'hot' }] }) }).join)
    assert_match(/steam when on the scenario/, check_atmosphere('atmosphere' => { 'steam' => { 'when' => 'x' } }, 'rooms' => {}).join)
    assert_empty check_atmosphere('rooms' => { 'a' => staff.call({ 'when' => 'globalVars.kettle_on === true' }) })
  end

  test 'steam and coldBreath are known keys and need no lighting block' do
    assert_includes known_atmosphere_keys, 'steam'
    assert_includes known_atmosphere_keys, 'coldBreath'
    out = check_atmosphere('atmosphere' => { 'coldBreath' => { 'every' => 4 }, 'steam' => true }, 'rooms' => { 'a' => room('type' => 'room_uni_staff') }).join
    assert_no_match(/lighting block|unknown/i, out)
  end

  test 'windowLight night must be true or a globalVars condition' do
    lit = { 'enabled' => true }
    zds = room('type' => 'room_zds_office')
    assert_match(/windowLight night on the scenario \("night"\) does not read globalVars/, check_atmosphere('lighting' => lit, 'atmosphere' => { 'windowLight' => { 'night' => 'night' } }, 'rooms' => { 'a' => zds }).join)
    assert_empty check_atmosphere('lighting' => lit, 'atmosphere' => { 'windowLight' => { 'night' => 'globalVars.night === true' } }, 'rooms' => { 'a' => zds })
    assert_match(/windowLight night on room a/, check_atmosphere('lighting' => lit, 'rooms' => { 'a' => zds.merge('lighting' => { 'atmosphere' => { 'windowLight' => { 'night' => 'dark' } } }) }).join)
  end

  test 'no atmosphere anywhere gives no line' do
    assert_empty check_atmosphere('rooms' => { 'a' => room })
  end

  test 'a vignette with no lighting block warns; with lighting it does not' do
    assert_match(/vignette is set but the scenario has no lighting block/, check_atmosphere('atmosphere' => { 'vignette' => true }).join)
    assert_match(/vignette is set but/, check_atmosphere('rooms' => { 'a' => room('lighting' => { 'atmosphere' => { 'vignette' => { 'strength' => 0.4 } } }) }).join)
    assert_match(/vignette is set but/, check_atmosphere('atmosphere' => { 'vignette' => true }, 'lighting' => { 'enabled' => false }).join)
    assert_empty check_atmosphere('atmosphere' => { 'vignette' => true }, 'lighting' => { 'enabled' => true })
    assert_empty check_atmosphere('atmosphere' => { 'vignette' => false })
  end

  test 'the key list is the schema list' do
    schema = JSON.parse(File.read(File.join(ROOT, 'scripts/scenario-schema.json')))
    assert_equal schema['definitions']['atmosphere']['properties'].keys.sort, known_atmosphere_keys.sort
  end

  test 'an unknown key warns, a known one does not' do
    assert_match(/key "sparkles" on the scenario is unknown/, check_atmosphere('atmosphere' => { 'sparkles' => true }).join)
    assert_empty check_atmosphere('atmosphere' => { 'dust' => true })
  end

  test 'windowRain is a known key, quiet on a window room and warns where no window shows' do
    on = { 'lighting' => { 'atmosphere' => { 'windowRain' => true } } }
    assert_empty check_atmosphere('rooms' => { 'a' => room(on.merge('type' => 'room_eh_lodge_office')) })
    assert_match(/windowRain on room a: its map places no window with pane data/, check_atmosphere('rooms' => { 'a' => room(on.merge('type' => 'room_lodge_vestry')) }).join)
    assert_match(/windowRain is on for the scenario but no room places a window/, check_atmosphere('atmosphere' => { 'windowRain' => true }, 'rooms' => { 'a' => room }).join)
    assert_empty check_atmosphere('atmosphere' => { 'windowRain' => true }, 'rooms' => { 'a' => room('type' => 'room_eh_lodge_office') })
    assert_empty check_atmosphere('atmosphere' => { 'windowRain' => false }, 'rooms' => { 'a' => room })
  end

  test 'the probe marker warns outside a test_ scenario and is quiet inside one' do
    assert_match(/"probe" on the scenario is the test marker/, check_atmosphere({ 'atmosphere' => { 'probe' => true } }, 'm01_first_contact').join)
    assert_match(/"probe" on room a is the test marker/, check_atmosphere('rooms' => { 'a' => room('lighting' => { 'atmosphere' => { 'probe' => true } }) }).join)
    assert_empty check_atmosphere({ 'atmosphere' => { 'probe' => true } }, 'test_atmosphere_fx')
  end

  test 'a room-level atmosphere block warns; the lighting one is read' do
    assert_match(/belongs inside the room's lighting block/, check_atmosphere('rooms' => { 'a' => room('atmosphere' => { 'dust' => true }) }).join)
    assert_empty check_atmosphere('rooms' => { 'a' => room('lighting' => { 'atmosphere' => { 'dust' => true } }) })
    assert_match(/key "nope" on room a is unknown/, check_atmosphere('rooms' => { 'a' => room('lighting' => { 'atmosphere' => { 'nope' => 1 } }) }).join)
  end

  test 'bad dust rects and a reversed lightning gap warn' do
    assert_match(/dust rects/, check_atmosphere('atmosphere' => { 'dust' => { 'rects' => [[1, 2, 0, 3]] } }).join)
    assert_empty check_atmosphere('atmosphere' => { 'dust' => { 'rects' => [[1, 2, 3, 3]] } })
    assert_match(/gapS/, check_atmosphere('atmosphere' => { 'lightning' => { 'gapS' => [40, 12] } }).join)
    assert_empty check_atmosphere('atmosphere' => { 'lightning' => { 'gapS' => [12, 40] } })
  end

  test 'wall tops: known materials and a good tint are clean; an odd tint or material warns' do
    assert_empty check_wall_tops('wallTop' => 'oak', 'rooms' => { 'a' => room('type' => 'room_eh_lodge_foyer', 'wallTop' => { 'material' => 'stone', 'tint' => '#aabbcc' }) })
    assert_match(/tint "red" on room a is not #rrggbb/, check_wall_tops('rooms' => { 'a' => room('wallTop' => { 'material' => 'plank', 'tint' => 'red' }) }).join)
    assert_match(/"velvet".*uses stone/, check_wall_tops('wallTop' => 'velvet').join)
    assert_empty check_wall_tops('rooms' => { 'a' => room })
  end

  # room_lodge_quay is 640x320 px (20x10 tiles); one east door puts a lane at x 544-640, y 64-96.
  def wet_room(water, extra = {})
    { 'rooms' => { 'q' => room({ 'type' => 'room_lodge_quay', 'connections' => { 'east' => 'b' }, 'lighting' => { 'atmosphere' => { 'waterLap' => water } } }.merge(extra)),
                   'b' => room('connections' => { 'west' => 'q' }) } }
  end

  test 'waterLap: a clean config is silent, an unknown loop and bad masks warn' do
    assert_empty check_atmosphere(wet_room('edges' => [{ 'x' => 2, 'y' => 7.75, 'w' => 8, 'side' => 'n' }], 'masks' => [[1, 1, 2, 2]]))
    assert_match(/edges 0 in room q names loop "foam"/, check_atmosphere(wet_room('edges' => [{ 'x' => 2, 'y' => 7.75, 'w' => 8, 'side' => 'n', 'loop' => 'foam' }])).join)
    assert_match(/mask \[1, 1, 0, 2\] in room q must be/, check_atmosphere(wet_room('masks' => [[1, 1, 0, 2]])).join)
  end

  test 'waterLap: a shape partly or wholly outside the room warns separately' do
    assert_match(/rect 0 in room q is partly outside the 640x320 px room/, check_atmosphere(wet_room('rects' => [{ 'x' => 2, 'y' => 8, 'w' => 4, 'h' => 3 }])).join)
    assert_match(/rect 0 in room q is wholly outside/, check_atmosphere(wet_room('rects' => [{ 'x' => 2, 'y' => 12, 'w' => 4, 'h' => 3 }])).join)
    assert_empty check_atmosphere(wet_room('rects' => [{ 'x' => 2, 'y' => 7, 'w' => 4, 'h' => 3 }]))
  end

  test 'waterLap: a shape over a door lane warns until a mask covers the overlap' do
    edge = [{ 'x' => 17, 'y' => 2, 'w' => 3, 'side' => 'n' }]
    assert_match(/edge 0 in room q runs over the east door lane/, check_atmosphere(wet_room('edges' => edge)).join)
    assert_empty check_atmosphere(wet_room('edges' => edge, 'masks' => [[17, 2, 3, 1]]))
    assert_match(/east door lane/, check_atmosphere(wet_room('edges' => edge, 'masks' => [[17, 2, 1, 1]])).join)
  end

  test 'waterLap: the lane is the door bounds plus 64 px each way, as the engine cuts it, and the message asks for no mask' do
    # the east door is x 608-640, y 64-96, so the cut is x 544-704, y 0-160
    assert_match(/edge 0 in room q runs over the east door lane/, check_atmosphere(wet_room('edges' => [{ 'x' => 17, 'y' => 4.5, 'w' => 3, 'side' => 'n' }])).join)
    assert_empty check_atmosphere(wet_room('edges' => [{ 'x' => 17, 'y' => 5, 'w' => 3, 'side' => 'n' }]))
    assert_empty check_atmosphere(wet_room('edges' => [{ 'x' => 15, 'y' => 2, 'w' => 2, 'side' => 'n' }]))
    assert_no_match(/add a mask/, check_atmosphere(wet_room('edges' => [{ 'x' => 17, 'y' => 2, 'w' => 3, 'side' => 'n' }])).join)
  end

  test 'waterLap: channel rows clamp to the loop frame height, as the engine does' do
    run = ->(extra) { check_atmosphere(wet_room('channels' => [{ 'x' => 2, 'y' => 2, 'len' => 4, 'dir' => 'e' }.merge(extra)])) }
    assert_empty run.call('loop' => 'shore', 'rows' => 24)
    assert_empty run.call('rows' => 40)
    # at y 304 a 24-row channel runs off the 320 px room; a shore channel stops at 16 rows and fits
    tall = check_atmosphere(wet_room('channels' => [{ 'x' => 2, 'y' => 9.5, 'len' => 4, 'dir' => 'e', 'loop' => 'shore', 'rows' => 24 }]))
    assert_empty tall
    assert_match(/channel 0 in room q is partly outside/, check_atmosphere(wet_room('channels' => [{ 'x' => 2, 'y' => 9.5, 'len' => 4, 'dir' => 'e', 'rows' => 24 }])).join)
  end

  test 'waterLap: the font loop is known and is quiet on a 100 x 32 px ellipse; any other size warns in one line' do
    font = ->(w, h) { check_atmosphere(wet_room('rects' => [{ 'x' => 2, 'y' => 2, 'w' => w, 'h' => h, 'shape' => 'ellipse', 'loop' => 'font' }])) }
    assert_empty font.call(3.125, 1)
    out = font.call(4, 1)
    assert_equal 1, out.length
    assert_match(/rects 0 in room q uses loop "font", drawn for one 100x32 px ellipse rect/, out.first)
    assert_no_match(/names loop/, out.first)
    square = check_atmosphere(wet_room('rects' => [{ 'x' => 2, 'y' => 2, 'w' => 3.125, 'h' => 1, 'loop' => 'font' }]))
    assert_match(/drawn for one 100x32 px ellipse rect/, square.join)
  end

  test 'waterLap: the schema names the same loops as the validator' do
    schema = JSON.parse(File.read(File.join(ROOT, 'scripts/scenario-schema.json')))
    assert_equal WATER_LOOPS.sort, schema['definitions']['waterLoop']['enum'].sort
  end

  test 'waterLap: an ellipse over 256 px wide warns, a narrower one and a wide plain rect do not' do
    ellipse = ->(w, shape) { check_atmosphere(wet_room('rects' => [{ 'x' => 1, 'y' => 1, 'w' => w, 'h' => 4, 'shape' => shape }.compact])) }
    assert_match(/rect 0 in room q is an ellipse 288 px wide/, ellipse.call(9, 'ellipse').join)
    assert_empty ellipse.call(8, 'ellipse')
    assert_empty ellipse.call(9, nil)
  end

  test 'waterLap: a top-level config applies to every room, and an open join has no lane' do
    top = { 'atmosphere' => { 'waterLap' => { 'edges' => [{ 'x' => 17, 'y' => 2, 'w' => 3, 'side' => 'n' }] } },
            'rooms' => wet_room({})['rooms'] }
    assert_match(/in room q runs over the east door lane/, check_atmosphere(top).join)
    open = { 'outdoor' => { 'openSides' => ['east'] } }
    top['rooms']['q'].merge!(open)
    top['rooms']['b'].merge!('outdoor' => { 'openSides' => ['west'] })
    assert_empty check_atmosphere(top).grep(/door lane/)
  end

  test 'wall tops: the built list is read from wall-top-patterns.js; an unbuilt material warns' do
    assert_includes wall_top_built_materials, 'stone'
    assert_match(/"iron" on room a is not drawn yet.*uses stone/, check_wall_tops('rooms' => { 'a' => room('wallTop' => 'iron') }).join)
    assert_empty check_wall_tops({ 'wallTop' => 'iron' }, WALL_TOP_MATERIALS)
    assert_equal WALL_TOP_MATERIALS, wall_top_built_materials('/no/such/file.js')
  end

  test 'wall tops: an object with extra keys, no material, or a non-string value warns' do
    assert_match(/keys evil; only material and tint/, check_wall_tops('wallTop' => { 'material' => 'stone', 'evil' => { 'x' => 1 } }).join)
    assert_match(/no material string/, check_wall_tops('rooms' => { 'a' => room('wallTop' => { 'material' => { 'x' => 1 } }) }).join)
    assert_match(/not a material name/, check_wall_tops('wallTop' => 7).join)
  end

  def candle(extra = {})
    {
      'id' => 'wick', 'type' => 'candle', 'snuffable' => { 'by' => 'hostile' },
      'spriteVariants' => [{ 'condition' => 'globalVars.wick_snuffed', 'value' => 'aed_cabinet1' }]
    }.merge(extra)
  end

  def candle_room(obj, emitters = nil)
    emitters ||= { 'wick' => [{ 'condition' => 'globalVars.wick_snuffed', 'color' => '#000000', 'radius' => 1 }, { 'color' => '#ffcc66', 'radius' => 40 }] }
    room('objects' => [obj], 'lighting' => { 'emitters' => emitters })
  end

  test 'a well-formed snuffable candle is clean; no snuffable gives no line' do
    assert_empty check_candle_snuff({ 'rooms' => { 'a' => candle_room(candle) } }, ROOT)
    assert_empty check_candle_snuff({ 'rooms' => { 'a' => room('objects' => [{ 'id' => 'x' }]) } }, ROOT)
  end

  test 'a snuffable with no id, no variant row, a missing sprite or no emitter list is an error' do
    assert_match(/has no id/, check_candle_snuff({ 'rooms' => { 'a' => candle_room(candle('id' => nil)) } }, ROOT).join)
    assert_match(/no spriteVariants row with condition globalVars.wick_snuffed/, check_candle_snuff({ 'rooms' => { 'a' => candle_room(candle('spriteVariants' => [])) } }, ROOT).join)
    missing = candle('spriteVariants' => [{ 'condition' => 'globalVars.wick_snuffed', 'value' => 'no_such_candle_sprite' }])
    assert_match(/has no file assets\/objects\/no_such_candle_sprite.png/, check_candle_snuff({ 'rooms' => { 'a' => candle_room(missing) } }, ROOT).join)
    assert_match(/no id-keyed list in lighting.emitters/, check_candle_snuff({ 'rooms' => { 'a' => candle_room(candle, {}) } }, ROOT).join)
  end

  test 'the emitter list must read the global first and carry a colour and radius second' do
    wrong_first = { 'wick' => [{ 'color' => '#fff', 'radius' => 3 }, { 'color' => '#ffcc66', 'radius' => 40 }] }
    assert_match(/first emitter entry must have condition globalVars.wick_snuffed/, check_candle_snuff({ 'rooms' => { 'a' => candle_room(candle, wrong_first) } }, ROOT).join)
    no_second = { 'wick' => [{ 'condition' => 'globalVars.wick_snuffed' }, { 'radius' => 40 }] }
    assert_match(/second emitter entry/, check_candle_snuff({ 'rooms' => { 'a' => candle_room(candle, no_second) } }, ROOT).join)
  end

  test 'lighting emitters given as a list (not an id-keyed hash) do not crash the check' do
    r = room('objects' => [candle], 'lighting' => { 'emitters' => [{ 'color' => '#fff', 'radius' => 3 }] })
    assert_nothing_raised { check_candle_snuff({ 'rooms' => { 'a' => r } }, ROOT) }
  end

  test 'a lighting variant that sets the emitters without the snuffed entry warns' do
    r = candle_room(candle)
    r['lighting']['variants'] = [{ 'emitters' => { 'wick' => [{ 'color' => '#fff', 'radius' => 9 }] } }]
    assert_match(/lighting.variants\[0\] sets emitters for snuffable 'wick'/, check_candle_snuff({ 'rooms' => { 'a' => r } }, ROOT).join)
  end

  test 'validate_scenario.rb runs the checks, and the demo scenario is clean' do
    out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'),
                           File.join(ROOT, 'scenarios/test_atmosphere_fx/scenario.json.erb'), '--skip-ink', '--no-graph', chdir: ROOT)
    assert_match(/Result: 0 errors/, out)
    assert_no_match(/atmosphere|wallTop|snuffable/i, out.lines.grep(/ERROR|WARNING/).join)
    bad = JSON.parse(File.read(File.join(ROOT, 'scenarios/test_atmosphere_fx/scenario.json.erb')))
    bad['atmosphere']['sparkles'] = true
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json')
      File.write(path, JSON.generate(bad))
      wired, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, '--skip-ink', '--no-graph', chdir: ROOT)
      assert_match(/atmosphere key "sparkles"/, wired)
    end
  end
end
