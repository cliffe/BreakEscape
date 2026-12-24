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
      assert_empty check_blank_credential_locks(scenario('lockType' => type, 'requires' => ['x1']))
      assert_empty check_blank_credential_locks(scenario('lockType' => type, 'locked' => false))
    end
    %w[login ble].each { |t| assert_empty check_blank_credential_locks(scenario('lockType' => t)) }
  end

  test 'an access list or a pick-only mark explains a blank requires' do
    assert_empty check_blank_credential_locks(scenario('lockType' => 'rfid', 'access' => { 'roles' => ['staff'] }))
    assert_empty check_blank_credential_locks(scenario('lockType' => 'key', 'puzzle_graph_pick_only' => true))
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

  test 'both checks run in the validator' do
    source = File.read(File.expand_path('../../scripts/validate_scenario.rb', __dir__))
    %w[check_blank_credential_locks check_locked_object_text].each { |c| assert_includes source, "run.call('#{c}')" }
  end
end
