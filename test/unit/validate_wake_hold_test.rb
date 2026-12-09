require 'test_helper'
require_relative '../../scripts/validate_scenario'

# hostile.wakeHoldGlobal must name a declared global that something sets true (npc-behavior.js _wakeHeld).
class ValidateWakeHoldTest < ActiveSupport::TestCase
  def scenario(name, globals: { 'hold' => false }, actions: [])
    {
      'globalVariables' => globals,
      'triggers' => [{ 'id' => 't', 'actions' => actions }],
      'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'boss', 'behavior' => { 'hostile' => { 'wakeHoldGlobal' => name } } }] } }
    }
  end

  test 'a declared global set by an action is clean' do
    data = scenario('hold', actions: [{ 'type' => 'set_global', 'key' => 'hold', 'value' => true }])
    assert_empty check_wake_hold_globals(data)
  end

  test 'a typo that is not a declared global is an error' do
    data = scenario('holdd', actions: [{ 'type' => 'set_global', 'key' => 'hold', 'value' => true }])
    out = check_wake_hold_globals(data)
    assert_equal 1, out.size
    assert_match(/ERROR.*holdd.*not declared/, out.first)
  end

  test 'a declared global nothing sets true is a warning' do
    out = check_wake_hold_globals(scenario('hold', actions: [{ 'type' => 'set_global', 'key' => 'hold', 'value' => false }]))
    assert_equal 1, out.size
    assert_match(/WARNING.*never held/, out.first)
  end

  test 'a scenario with no wakeHoldGlobal is untouched' do
    assert_empty check_wake_hold_globals({ 'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'a' }] } } })
  end

  test 'an empty name is an error' do
    assert_match(/ERROR/, check_wake_hold_globals(scenario(''))&.first.to_s)
  end
end
