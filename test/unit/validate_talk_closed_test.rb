require 'test_helper'
require_relative '../../scripts/validate_scenario'

# talkClosed (systems/talk-closed.js): the refusal line must say something, and something must be able to open talk again.
class ValidateTalkClosedTest < ActiveSupport::TestCase
  def scenario(mappings: [], timers: [], npc: {}, line: 'Not now.')
    { 'startRoom' => 'r',
      'globalVariables' => { 'deep_in' => false, 'deep_clear' => false },
      'talkClosed' => { 'whenGlobal' => 'deep_in', 'untilGlobal' => 'deep_clear', 'line' => line },
      'timers' => timers,
      'rooms' => { 'r' => { 'objects' => [], 'npcs' => [{ 'id' => 'n1', 'eventMappings' => mappings }.merge(npc)] } } }
  end

  def stuck(data)
    check_engine_limits(data).grep(%r{talkClosed/untilGlobal})
  end

  test 'untilGlobal that nothing sets is an error' do
    out = stuck(scenario)
    assert_equal 1, out.size
    assert_match(/ERROR.*deep_clear/, out.first)
  end

  test 'a write of false alone does not open talk' do
    assert_equal 1, stuck(scenario(mappings: [{ 'eventPattern' => 'x', 'setGlobal' => { 'deep_clear' => false } }])).size
  end

  test 'a mapping, a timer, a set_global action or globalVarOnKO each count' do
    assert_empty stuck(scenario(mappings: [{ 'eventPattern' => 'x', 'setGlobal' => { 'deep_clear' => true } }]))
    assert_empty stuck(scenario(timers: [{ 'id' => 't', 'setGlobal' => { 'deep_clear' => true } }]))
    assert_empty stuck(scenario(mappings: [{ 'eventPattern' => 'x', 'applyActions' => [{ 'type' => 'set_global', 'key' => 'deep_clear', 'value' => true }] }]))
    assert_empty stuck(scenario(npc: { 'globalVarOnKO' => 'deep_clear' }))
  end

  test 'a talkClosed line of spaces fails the schema' do
    path = File.expand_path('../../scripts/scenario-schema.json', __dir__)
    errors = ->(line) { validate_json(scenario(line: line), path).grep(%r{talkClosed/line}) }
    assert_not_empty errors.call('   ')
    assert_empty errors.call('Not now.')
  end
end
