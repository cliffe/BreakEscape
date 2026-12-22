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
