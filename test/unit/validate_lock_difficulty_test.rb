require 'test_helper'
require_relative '../../scripts/validate_scenario'

# A lock's difficulty word must be one the lockpicking minigame reads; 'feel' turns the
# binding-order glow off. Any other word on a lock is an error.
class ValidateLockDifficultyTest < ActiveSupport::TestCase
  def scenario(object = {}, room = {})
    object = { 'type' => 'safe', 'name' => 'Box', 'locked' => true, 'lockType' => 'key' }.merge(object)
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => [object] }.merge(room) } }
  end

  test 'every known word passes, on objects and on rooms' do
    %w[tutorial easy medium hard feel].each do |word|
      assert_empty check_lock_difficulty(scenario('difficulty' => word)), word
      assert_empty check_lock_difficulty(scenario({}, 'locked' => true, 'lockType' => 'key', 'difficulty' => word)), word
    end
  end

  test 'a typo or another type on a lock is an error that names the lock' do
    ['fell', 'Feel', 'expert', 3, nil].each do |bad|
      out = check_lock_difficulty(scenario('difficulty' => bad))
      assert_equal 1, out.size, bad.inspect
      assert_match(/ERROR.*objects\[0\].*Box.*difficulty must be one of/, out.first)
    end
  end

  test 'a door entry and a keyPins-only entry count as locks' do
    door = { 'doors' => [{ 'connectedRoom' => 'x', 'keyPins' => [1, 2, 3], 'difficulty' => 'tough' }] }
    assert_equal 1, check_lock_difficulty({ 'rooms' => { 'r' => door } }).size
  end

  test 'a difficulty on something that is not a lock is left alone' do
    assert_empty check_lock_difficulty({ 'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'n', 'difficulty' => 'tough' }] } } })
    assert_empty check_lock_difficulty({ 'combat' => { 'fightDifficulty' => 'story', 'difficulty' => 'x' } })
  end
end
