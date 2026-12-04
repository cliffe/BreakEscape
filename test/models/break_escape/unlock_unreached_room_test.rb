require 'test_helper'

module BreakEscape
  # S4b: /unlock on an object in a locked room the player has not opened answers as an invented
  # id would: refused, with no PIN pips and no letter-case hint, so a hand-built request cannot
  # probe for hidden objects. A door into that room stays attemptable, and an object the player
  # holds, a scoped or remote unlock, and an open (unlocked) room are not affected.
  class UnlockUnreachedRoomTest < ActiveSupport::TestCase
    CRACKER = { 'type' => 'pin-cracker', 'id' => 'pin_cracker', 'name' => 'PIN Cracker' }.freeze

    def scenario
      {
        'startRoom' => 'reception',
        'rooms' => {
          'reception' => {
            'type' => 'room_reception', 'locked' => false,
            'connections' => { 'north' => 'office', 'east' => 'lobby' },
            'objects' => [],
            'npcs' => [{ 'id' => 'guard', 'unlockable' => %w[office_safe] }]
          },
          'office' => {
            'type' => 'office', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
            'connections' => { 'south' => 'reception' },
            'objects' => [
              { 'id' => 'office_safe', 'type' => 'safe', 'name' => 'Office safe',
                'locked' => true, 'lockType' => 'pin', 'requires' => '0417' },
              { 'id' => 'office_laptop', 'type' => 'laptop', 'name' => 'Laptop',
                'locked' => true, 'lockType' => 'password', 'requires' => 'CascadeWindow19' },
              { 'id' => 'gift_case', 'type' => 'briefcase', 'name' => 'Gift case', 'takeable' => true,
                'locked' => true, 'lockType' => 'pin', 'requires' => '2468' }
            ]
          },
          'lobby' => {
            'type' => 'office', 'locked' => false,
            'connections' => { 'west' => 'reception' },
            'objects' => [
              { 'id' => 'lobby_box', 'type' => 'safe', 'name' => 'Lobby box',
                'locked' => true, 'lockType' => 'pin', 'requires' => '1357' }
            ]
          }
        }
      }
    end

    def build(inventory: [CRACKER], unlocked: %w[reception], extra: {})
      Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: scenario,
        player_state: {
          'currentRoom' => 'reception', 'unlockedRooms' => unlocked, 'unlockedObjects' => [],
          'inventory' => inventory, 'encounteredNPCs' => %w[guard], 'globalVariables' => {}
        }.merge(extra)
      )
    end

    test 'an object in an unopened locked room answers as an invented id' do
      game = build

      assert game.object_room_unreached?('office_safe')
      assert_nil game.pin_cracker_feedback('object', 'office_safe', '0000')
      assert_nil game.pin_cracker_feedback('object', 'no_such_object', '0000'), 'baseline: an invented id'
      assert_not game.password_case_mismatch?('object', 'office_laptop', 'cascadewindow19')
      assert_not game.validate_unlock('object', 'office_safe', '0417', 'pin'), 'even the right PIN is refused'
      assert_not game.validate_unlock('object', 'office_laptop', 'CascadeWindow19', 'password')
      assert_not game.validate_unlock('object', 'office_safe', nil, 'unlocked')
    end

    test 'the same object gives normal feedback once its room is opened' do
      game = build(unlocked: %w[reception office])

      assert_not game.object_room_unreached?('office_safe')
      assert_equal({ rightPlace: 0, rightNumber: 2 }, game.pin_cracker_feedback('object', 'office_safe', '1234'))
      assert game.password_case_mismatch?('object', 'office_laptop', 'cascadewindow19')
      assert game.validate_unlock('object', 'office_safe', '0417', 'pin')
    end

    test 'a door into the unopened room is still attemptable, with pips' do
      game = build

      assert_not game.object_room_unreached?('office'), 'a room id is not an object'
      assert_equal({ rightPlace: 4, rightNumber: 0 }, game.pin_cracker_feedback('door', 'office', '1234'))
      assert game.validate_unlock('door', 'office', '1234', 'pin')
    end

    test 'an object the player holds is reachable whatever room it was authored in' do
      held = { 'type' => 'briefcase', 'id' => 'gift_case', 'name' => 'Gift case' }
      game = build(inventory: [CRACKER, held])

      assert_not game.object_room_unreached?('gift_case')
      assert_equal({ rightPlace: 4, rightNumber: 0 }, game.pin_cracker_feedback('object', 'gift_case', '2468'))
      assert game.validate_unlock('object', 'gift_case', '2468', 'pin')
    end

    test 'a client-forged inventory copy does not count as held' do
      forged = { 'type' => 'briefcase', 'id' => 'gift_case', 'name' => 'Gift case',
                 BreakEscape::ItemIdentity::CLIENT_ADDED_MARKER => true }
      game = build(inventory: [CRACKER, forged])

      assert game.object_room_unreached?('gift_case')
    end

    test 'a dropped copy in an opened room counts; one in no opened room does not' do
      dropped = { 'type' => 'briefcase', 'id' => 'gift_case', 'name' => 'Gift case' }
      game = build(extra: { 'room_states' => { 'reception' => { 'objects_added' => [dropped] } } })
      assert_not game.object_room_unreached?('gift_case')

      game = build(extra: { 'room_states' => { 'office' => { 'objects_added' => [dropped] } } })
      assert game.object_room_unreached?('gift_case')
    end

    test 'an NPC unlock is remote and is not asked about the room' do
      game = build

      assert game.validate_unlock('object', 'office_safe', 'guard', 'npc')
    end

    test 'an object in a room with no lock counts as reachable' do
      game = build

      assert_not game.object_room_unreached?('lobby_box')
      assert_equal({ rightPlace: 4, rightNumber: 0 }, game.pin_cracker_feedback('object', 'lobby_box', '1357'))
    end

    test 'a route room the player slipped into is left to the route-room refusal' do
      game = build(extra: { 'npcRouteRooms' => %w[office] })

      assert_not game.object_room_unreached?('office_safe')
      assert_nil game.pin_cracker_feedback('object', 'office_safe', '0000'), 'route-room rule still hides pips'
    end
  end
end
