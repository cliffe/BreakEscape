require 'test_helper'

module BreakEscape
  # E-NP: a key lock authored `pickable: false` (a warded lock) refuses a lockpick on the
  # server, for doors and containers; the real key and every other lock are unaffected.
  class WardedLockTest < ActiveSupport::TestCase
    PICK = { 'type' => 'lockpick', 'name' => 'Lock Pick Kit' }.freeze
    KEY = { 'type' => 'key', 'opens_lock' => 'loft_key', 'name' => 'Loft key' }.freeze

    setup do
      rooms = {
        'hall' => {
          'type' => 'room_office', 'locked' => false, 'connections' => { 'north' => 'loft' },
          'objects' => [
            { 'id' => 'warded_box', 'type' => 'safe', 'locked' => true, 'lockType' => 'key', 'requires' => 'loft_key',
              'pickable' => false, 'wardedMessage' => 'Fine wards. Only the key.' },
            { 'id' => 'warded_blank_type', 'type' => 'safe', 'locked' => true, 'requires' => 'loft_key', 'pickable' => false },
            { 'id' => 'plain_box', 'type' => 'safe', 'locked' => true, 'lockType' => 'key', 'requires' => 'loft_key' },
            { 'id' => 'pickable_true_box', 'type' => 'safe', 'locked' => true, 'lockType' => 'key', 'requires' => 'loft_key',
              'pickable' => true },
            { 'id' => 'pin_box', 'type' => 'safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234', 'pickable' => false }
          ]
        },
        'loft' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'loft_key',
                    'pickable' => false, 'connections' => { 'south' => 'hall' }, 'objects' => [] },
        'cellar' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'loft_key',
                      'connections' => {}, 'objects' => [] },
        'pinroom' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => '4321',
                       'pickable' => false, 'connections' => {}, 'objects' => [] }
      }
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'hall', 'rooms' => rooms },
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => ['hall'], 'inventory' => [PICK.dup, KEY.dup],
                        'encounteredNPCs' => [] }
      )
    end

    def with_inventory(*items)
      @game.player_state['inventory'] = items.map(&:dup)
    end

    test 'a lockpick is refused on a warded door even when held' do
      assert_equal false, @game.validate_unlock('door', 'loft', nil, 'lockpick')
    end

    test 'a lockpick is refused on a warded container, with or without a lockType' do
      assert_equal false, @game.validate_unlock('item', 'warded_box', nil, 'lockpick')
      assert_equal false, @game.validate_unlock('item', 'warded_blank_type', nil, 'lockpick')
    end

    test 'the real key still opens a warded door and a warded container' do
      assert_equal true, @game.validate_unlock('door', 'loft', nil, 'key')
      assert_equal true, @game.validate_unlock('item', 'warded_box', nil, 'key')
    end

    test 'without the key a warded lock stays shut' do
      with_inventory(PICK)
      assert_equal false, @game.validate_unlock('door', 'loft', nil, 'key')
      assert_equal false, @game.validate_unlock('item', 'warded_box', nil, 'key')
    end

    test 'ordinary key locks still take a lockpick' do
      with_inventory(PICK)
      assert_equal true, @game.validate_unlock('door', 'cellar', nil, 'lockpick')
      assert_equal true, @game.validate_unlock('item', 'plain_box', nil, 'lockpick')
      assert_equal true, @game.validate_unlock('item', 'pickable_true_box', nil, 'lockpick')
    end

    test 'a lockpick without a kit is still refused on an ordinary lock' do
      with_inventory(KEY)
      assert_equal false, @game.validate_unlock('item', 'plain_box', nil, 'lockpick')
    end

    test 'non-key lock types ignore the flag' do
      assert_equal true, @game.validate_unlock('item', 'pin_box', '1234', 'pin')
      assert_equal true, @game.validate_unlock('door', 'pinroom', '4321', 'pin')
      assert_equal false, @game.validate_unlock('item', 'pin_box', '0000', 'pin')
      assert_nil @game.warded_lockpick_refusal('item', 'pin_box', 'lockpick')
      assert_nil @game.warded_lockpick_refusal('door', 'pinroom', 'lockpick')
    end

    test 'the refusal names not_pickable with the authored line or the default' do
      custom = @game.warded_lockpick_refusal('item', 'warded_box', 'lockpick')
      assert_equal 'not_pickable', custom[:reason]
      assert_equal 'Fine wards. Only the key.', custom[:message]

      default = @game.warded_lockpick_refusal('door', 'loft', 'lockpick')
      assert_equal 'not_pickable', default[:reason]
      assert_equal 'This lock is too fine to pick.', default[:message]
    end

    test 'no refusal for other methods, ordinary locks or invented ids' do
      assert_nil @game.warded_lockpick_refusal('door', 'loft', 'key')
      assert_nil @game.warded_lockpick_refusal('item', 'plain_box', 'lockpick')
      assert_nil @game.warded_lockpick_refusal('door', 'no_such_room', 'lockpick')
      assert_nil @game.warded_lockpick_refusal('item', 'no_such_object', 'lockpick')
    end

    test 'the client room data keeps pickable on a warded door' do
      room = @game.filtered_room_data('loft')
      assert_equal false, room['pickable']
    end

    test 'the bootstrap scenario keeps pickable and wardedMessage, for a nil and a blank lockType too' do
      @game.scenario_data['rooms']['loft']['wardedMessage'] = 'Fine wards.'
      @game.scenario_data['rooms']['blank_type'] = { 'type' => 'room_office', 'locked' => true, 'lockType' => '',
                                                     'requires' => 'loft_key', 'pickable' => false,
                                                     'connections' => {}, 'objects' => [] }
      rooms = @game.filtered_scenario_for_bootstrap['rooms']
      assert_equal false, rooms['loft']['pickable']
      assert_equal 'Fine wards.', rooms['loft']['wardedMessage']
      assert_equal false, rooms['blank_type']['pickable']
      assert_equal false, @game.validate_unlock('door', 'blank_type', nil, 'lockpick')
      assert_equal 'not_pickable', @game.warded_lockpick_refusal('door', 'blank_type', 'lockpick')[:reason]
    end
  end
end
