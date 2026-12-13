require 'test_helper'
require 'json-schema'
require_relative '../../scripts/validate_scenario'

# The atmosphere keys of a room's lighting block: what the validator and the schema say about
# rects, glow entries and the names a glow follows.
class ValidateLightingAtmosphereTest < ActiveSupport::TestCase
  SCHEMA = JSON.parse(File.read(File.expand_path('../../scripts/scenario-schema.json', __dir__)))

  def scenario(lighting, objects = [])
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'lighting' => lighting, 'objects' => objects } } }
  end

  def issues(lighting, objects = [])
    check_lighting_atmosphere(scenario(lighting, objects))
  end

  test 'a clean block is quiet' do
    objs = [{ 'type' => 'notes', 'id' => 'rune1' }]
    assert_empty issues({ 'fog' => { 'rects' => [[0, 2, 4, 3]] }, 'shimmer' => { 'rects' => [[1, 3, 2, 2]] },
                          'glow' => [{ 'x' => 1, 'y' => 2 }, { 'id' => 'rune1' }, { 'prefix' => 'notes' }] }, objs)
  end

  test 'a rect with no width or height is an error' do
    out = issues({ 'fog' => { 'rects' => [[0, 2, 0, 3]] }, 'shimmer' => { 'rects' => [[1, 3, 2, -1]] } })
    assert_equal 2, out.grep(/ERROR.*width or height/).size
  end

  test 'a glow naming nothing is an error, an x without a y too' do
    out = issues({ 'glow' => [{}, { 'x' => 3 }, { 'color' => '#fff' }] })
    assert_equal 3, out.grep(/ERROR.*names nothing|ERROR.*no x and y/).size
  end

  test 'a glow id or prefix that matches no object warns' do
    out = issues({ 'glow' => [{ 'id' => 'ghost' }, { 'prefix' => 'zzz' }] }, [{ 'type' => 'notes', 'id' => 'real' }])
    assert_equal 1, out.grep(/WARNING.*id 'ghost' matches no object/).size
    assert_equal 1, out.grep(/WARNING.*prefix 'zzz' may match no object/).size
  end

  test 'a glow prefix is matched against the emitter key: sprite, else type, plus spriteVariants' do
    objs = [{ 'type' => 'notes', 'sprite' => 'lamp_on', 'id' => 'a', 'image' => 'inv_thing' },
            { 'type' => 'plant', 'id' => 'b', 'spriteVariants' => [{ 'condition' => 'globalVars.x', 'value' => 'candle_lit' }] }]
    assert_empty issues({ 'glow' => [{ 'prefix' => 'lamp' }, { 'prefix' => 'plant' }, { 'prefix' => 'candle' }] }, objs)
    out = issues({ 'glow' => [{ 'prefix' => 'notes' }, { 'prefix' => 'inv_' }] }, objs)
    assert_equal 2, out.grep(/prefix .* may match no object/).size, 'the type under a sprite, and an inventory image, are not emitter keys'
  end

  test 'fog wisps over the room budget of 48 warn, using the engine count per rect' do
    # 14 x 10 tiles = 448 x 320 px: round(143360 / 9216) + 2 = 18, capped at 14 wisps a rect
    out = issues({ 'fog' => { 'rects' => [[0, 0, 14, 10]] * 4 } })
    assert_equal 1, out.grep(/fog' would make about 56 wisps.*at most 48/).size
    assert_empty issues({ 'fog' => { 'rects' => [[0, 0, 14, 10]] * 3 } }), '3 x 14 = 42 wisps'
    # 6 x 4 tiles = 192 x 128: round(24576 / 9216) + 2 = 5 a rect
    assert_empty issues({ 'fog' => { 'rects' => [[0, 0, 6, 4]] * 8 } }), '8 x 5 = 40 wisps'
  end

  test 'a small rect still makes at least 3 wisps and 3 glints' do
    assert_equal 3, lighting_wisps_for(32, 32)
    assert_equal 14, lighting_wisps_for(4000, 4000)
    assert_equal 3, lighting_glints_for(32, 32)
    assert_equal 40, lighting_glints_for(4000, 4000)
    assert_equal 18.clamp(3, 14), lighting_wisps_for(448, 320)
  end

  test 'glints over the room budget of 80 warn' do
    # 20 x 8 tiles = 640 x 256: round(163840 / 2304) = 71 glints, capped at 40 a rect
    assert_empty issues({ 'shimmer' => { 'rects' => [[0, 0, 20, 8]] * 2 } }), 'exactly 80 is within budget'
    out = issues({ 'shimmer' => { 'rects' => [[0, 0, 20, 8]] * 3 } })
    assert_equal 1, out.grep(/shimmer' would make about 120 glints.*at most 80/).size
  end

  test 'rects are clamped to the room type before counting' do
    d = geom_room_dimensions('room_reception', geom_type_to_tilemap(File.expand_path('../..', __dir__)), File.expand_path('../..', __dir__), {})
    skip 'room_reception tilemap not found' unless d
    per = lighting_wisps_for(d[:w_tiles] * 32, d[:h_tiles] * 32)
    scn = { 'startRoom' => 'r', 'rooms' => { 'r' => { 'type' => 'room_reception', 'objects' => [],
            'lighting' => { 'fog' => { 'rects' => [[-5, -5, 500, 500]] * 4 } } } } }
    out = check_lighting_atmosphere(scn).grep(/wisps/)
    assert_equal(per * 4 > 48 ? 1 : 0, out.size)
    assert_match(/about #{per * 4} wisps/, out.first.to_s) if per * 4 > 48
    # No rects at all is the whole room: one rect of the room's size
    scn['rooms']['r']['lighting'] = { 'fog' => {} }
    assert_empty check_lighting_atmosphere(scn).grep(/wisps/)
  end

  test 'a glow prefix matching more than 32 objects warns, as does a glow list that can reach more' do
    objs = Array.new(33) { |i| { 'type' => 'lamp', 'id' => "l#{i}" } }
    out = issues({ 'glow' => [{ 'prefix' => 'lamp' }] }, objs)
    assert_equal 1, out.grep(/prefix 'lamp' matches 33 objects.*at most 32/).size
    assert_empty out.grep(/can reach/), 'one warning, not two'
    objs2 = Array.new(20) { |i| { 'type' => 'lamp', 'id' => "l#{i}" } } + Array.new(20) { |i| { 'type' => 'candle', 'id' => "c#{i}" } }
    out2 = issues({ 'glow' => [{ 'prefix' => 'lamp' }, { 'prefix' => 'candle' }] }, objs2)
    assert_equal 1, out2.grep(/can reach 40 glow sprites/).size
    assert_empty issues({ 'glow' => [{ 'prefix' => 'lamp' }] }, objs.first(32))
  end

  test 'variants are checked too' do
    out = issues({ 'variants' => [{ 'condition' => 'globalVars.a === true', 'glow' => [{ 'id' => 'ghost' }] }] })
    assert_equal 1, out.grep(/variants\[0\]\/glow\[0\]/).size
  end

  test 'rect and glow list lengths are the schema\'s job, not the validator\'s' do
    rects = Array.new(9) { |i| [i, 0, 1, 1] }
    glows = Array.new(33) { |i| { 'x' => i, 'y' => 1 } }
    out = issues({ 'fog' => { 'rects' => rects }, 'glow' => glows })
    assert_empty out.grep(/keeps the first 8/)
    assert_empty out.grep(/at most 32 glow entries|has 33 entries/)
  end

  test 'the schema refuses an empty glow, an x without a y, and more than 8 rects or 32 glows' do
    defs = SCHEMA['definitions']
    check = ->(name, doc) { JSON::Validator.fully_validate(defs[name].merge('definitions' => defs), doc, strict: false) }
    assert_not_empty check.call('lightingGlow', [{}])
    assert_not_empty check.call('lightingGlow', [{ 'x' => 3 }])
    assert_empty check.call('lightingGlow', [{ 'x' => 3, 'y' => 1 }, { 'id' => 'a' }, { 'prefix' => 'b' }])
    assert_not_empty check.call('lightingGlow', Array.new(33) { { 'x' => 1, 'y' => 1 } })
    assert_not_empty check.call('lightingRects', Array.new(9) { [0, 0, 1, 1] })
    assert_empty check.call('lightingRects', Array.new(8) { [0, 0, 1, 1] })
  end
end
