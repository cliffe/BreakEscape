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
    assert_equal 2, out.grep(/WARNING.*matches no object/).size
  end

  test 'variants are checked too' do
    out = issues({ 'variants' => [{ 'condition' => 'globalVars.a === true', 'glow' => [{ 'id' => 'ghost' }] }] })
    assert_equal 1, out.grep(/variants\[0\]\/glow\[0\]/).size
  end

  test 'too many rects or glows warn' do
    rects = Array.new(9) { |i| [i, 0, 1, 1] }
    glows = Array.new(33) { |i| { 'x' => i, 'y' => 1 } }
    out = issues({ 'fog' => { 'rects' => rects }, 'glow' => glows })
    assert_equal 1, out.grep(/keeps the first 8/).size
    assert_equal 1, out.grep(/at most 32/).size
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
