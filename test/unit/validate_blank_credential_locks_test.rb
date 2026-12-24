require 'test_helper'
require_relative '../../scripts/validate_scenario'

# A key, card, fingerprint or Bluetooth lock with a blank requires never opens, and a
# locked object's own text reaches the browser before the unlock.
class ValidateBlankCredentialLocksTest < ActiveSupport::TestCase
  TYPES = %w[key rfid biometric bluetooth].freeze

  def scenario(object = {}, room = {})
    object = { 'type' => 'safe', 'name' => 'Box', 'locked' => true }.merge(object)
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => [object] }.merge(room) } }
  end

  test 'every credential lock with a blank requires is a warning' do
    TYPES.product([nil, '', ' ', [], ['']]).each do |type, blank|
      out = check_blank_credential_locks(scenario('lockType' => type, 'requires' => blank))
      assert_equal 1, out.size, "#{type} #{blank.inspect}"
      assert_match(/WARNING.*objects\[0\].*Box.*locked #{type} lock with no 'requires'/, out.first)
    end
  end

  test 'a named requires, an unlocked lock and other lock types are accepted' do
    TYPES.each do |type|
      assert_empty check_blank_credential_locks(scenario('lockType' => type, 'requires' => 'x1'))
      list = check_blank_credential_locks(scenario('lockType' => type, 'requires' => ['x1']))
      assert_equal %w[key bluetooth].include?(type) ? 1 : 0, list.size, type
      assert_empty check_blank_credential_locks(scenario('lockType' => type, 'locked' => false))
    end
    %w[login ble].each { |t| assert_empty check_blank_credential_locks(scenario('lockType' => t)) }
  end

  test 'an access list or a pick-only mark explains a blank requires' do
    assert_empty check_blank_credential_locks(scenario('lockType' => 'rfid', 'access' => { 'roles' => ['staff'] }))
    assert_empty check_blank_credential_locks(scenario('lockType' => 'key', 'puzzle_graph_pick_only' => true))
    assert_equal 1, check_blank_credential_locks(scenario('lockType' => 'key', 'puzzle_graph_pick_only' => true, 'pickable' => false)).size
    assert_equal 1, check_blank_credential_locks(scenario('lockType' => 'bluetooth', 'access' => { 'roles' => ['staff'] })).size
  end

  test 'a lock with no lockType is a key lock' do
    assert_match(/locked key lock/, check_blank_credential_locks(scenario('lockType' => nil)).first)
    assert_empty check_blank_credential_locks('rooms' => {}, 'board' => [{ 'locked' => true }])
  end

  test 'a lock an NPC, a flag reward or a doom threshold opens is accepted' do
    door = { 'locked' => true, 'lockType' => 'rfid' }
    npc = ->(extra) { { 'id' => 'guard', 'npcType' => 'person' }.merge(extra) }
    shut = { 'locked' => false }
    assert_equal 1, check_blank_credential_locks(scenario(shut, door)).size
    assert_empty check_blank_credential_locks(scenario(shut, door.merge('npcs' => [npc.call('unlockable' => ['r'])])))
    assert_empty check_blank_credential_locks(scenario(shut, door.merge('npcs' => [npc.call('eventMappings' => [{ 'eventPattern' => 'x', 'unlockDoor' => 'r' }])])))
    box = scenario('id' => 'box', 'lockType' => 'bluetooth')
    assert_empty check_blank_credential_locks(box.merge('flagRewards' => [{ 'type' => 'unlock_object', 'objectId' => 'box' }]))
    assert_equal 1, check_blank_credential_locks(box.merge('flagRewards' => [{ 'type' => 'unlock_object', 'objectId' => 'other' }])).size
    assert_empty check_blank_credential_locks(scenario(shut, door).merge('flagRewards' => [{ 'type' => 'unlock_door', 'target_room' => 'r' }]))
    doom = { 'doom' => { 'thresholds' => [{ 'at' => 3, 'actions' => [{ 'type' => 'unlock_door', 'room_id' => 'r' }] }] } }
    assert_empty check_blank_credential_locks(scenario(shut, door).merge(doom))
  end

  test 'a key lock the player can pick is accepted, a warded one is not' do
    pick = { 'startItemsInInventory' => [{ 'type' => 'lockpick' }] }
    assert_empty check_blank_credential_locks(scenario('lockType' => 'key').merge(pick))
    assert_equal 1, check_blank_credential_locks(scenario('lockType' => 'key', 'pickable' => false).merge(pick)).size
    assert_equal 1, check_blank_credential_locks(scenario('lockType' => 'bluetooth').merge(pick)).size
  end

  test 'a locked door and a nested container are checked too' do
    door = scenario({ 'locked' => false }, { 'locked' => true, 'lockType' => 'key' })
    assert_match(%r{'rooms/r'.*locked key lock}, check_blank_credential_locks(door).first)
    nested = scenario('lockType' => 'pin', 'requires' => '1234',
                      'contents' => [{ 'type' => 'phone', 'locked' => true, 'lockType' => 'bluetooth' }])
    assert_match(%r{contents\[0\]'.*bluetooth}, check_blank_credential_locks(nested).first)
  end

  test 'a locked object with its own text is a warning, and its observations are not' do
    out = check_locked_object_text(scenario('lockType' => 'pin', 'text' => 'Inside', 'observations' => 'A grey safe'))
    assert_equal 1, out.size
    assert_match(/WARNING.*Box.*locked but carries its own text,/, out.first)
    assert_no_match(/Inside|grey/, out.first)
    assert_empty check_locked_object_text(scenario('lockType' => 'pin', 'observations' => 'A grey safe'))
    assert_empty check_locked_object_text(scenario('lockType' => 'pin', 'locked' => false, 'text' => 'Open note'))
    assert_empty check_locked_object_text(scenario('lockType' => 'pin', 'contents' => [{ 'type' => 'notes', 'text' => 'Inside' }]))
  end

  test 'the text check covers other text fields, nested objects, untyped locks and items an NPC holds' do
    locked = { 'type' => 'safe', 'locked' => true, 'noteContent' => 'Inside' }
    assert_match(/noteContent/, check_locked_object_text(scenario(locked)).first)
    assert_match(/contents\[0\]/, check_locked_object_text(scenario('locked' => false, 'contents' => [locked])).first)
    held = scenario({ 'locked' => false }, 'npcs' => [{ 'id' => 'a', 'itemsHeld' => [locked] }])
    assert_match(%r{npcs\[0\]/itemsHeld\[0\]}, check_locked_object_text(held).first)
  end

  test 'both checks run in the validator' do
    source = File.read(File.expand_path('../../scripts/validate_scenario.rb', __dir__))
    %w[check_blank_credential_locks check_locked_object_text].each { |c| assert_includes source, "run.call('#{c}')" }
  end
end
