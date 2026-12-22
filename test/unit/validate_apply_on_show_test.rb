require 'test_helper'
require_relative '../../scripts/validate_scenario'

# eventMapping applyOnShow: a bark mapping whose setGlobal applies when the line is shown. Only a bark
# (or knot) and a setGlobal may be on it; anything that must run at fire goes in a second mapping.
class ValidateApplyOnShowTest < ActiveSupport::TestCase
  def found(mapping)
    sc = { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => [], 'npcs' => [{ 'id' => 'n1', 'npcType' => 'person', 'eventMappings' => [mapping] }] } } }
    check_unknown_fields(sc).grep(/applyOnShow/)
  end

  GOOD = { 'eventPattern' => 'door_unlock_attempt', 'bark' => 'Leave it.', 'onceOnly' => true, 'setGlobal' => { 'said' => true }, 'applyOnShow' => true }.freeze

  test 'a bark with a setGlobal is accepted' do
    assert_empty found(GOOD.dup)
  end

  test 'completeTask on an applyOnShow mapping is an error' do
    out = found(GOOD.merge('completeTask' => 't1'))
    assert_equal 1, out.size
    assert_match(/ERROR.*completeTask/, out.first)
  end

  test 'the timing flags for an open minigame are accepted' do
    assert_empty found(GOOD.merge('delayMs' => 60_000, 'overMinigame' => true, 'fireDuringMinigame' => true))
  end

  test 'actions and addCapture are refused too' do
    assert_match(/actions, addCapture/, found(GOOD.merge('actions' => [], 'addCapture' => {})).first)
  end

  test 'no bark or knot is an error' do
    assert_match(/needs a bark or a knot/, found(GOOD.reject { |k, _| k == 'bark' }).first)
  end

  test 'no setGlobal is an error' do
    assert_match(/needs a setGlobal/, found(GOOD.reject { |k, _| k == 'setGlobal' }).first)
  end

  test 'a mapping without the flag is not mentioned' do
    assert_empty found(GOOD.reject { |k, _| k == 'applyOnShow' }.merge('completeTask' => 't1'))
  end

  test 'barkOffRoom must be a boolean' do
    sc = { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => [], 'npcs' => [{ 'id' => 'n1', 'npcType' => 'person', 'eventMappings' => [{ 'eventPattern' => 'room_entered:r', 'bark' => 'Hi.', 'barkOffRoom' => 'yes' }] }] } } }
    out = check_unknown_fields(sc).grep(/barkOffRoom/)
    assert_equal 1, out.size
    assert_match(/ERROR.*barkOffRoom.*true or false/, out.first)
  end
end
