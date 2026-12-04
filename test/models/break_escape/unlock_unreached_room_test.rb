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
                'locked' => true, 'lockType' => 'pin', 'requires' => '2468',
                'contents' => [{ 'id' => 'inner_box', 'type' => 'safe', 'name' => 'Inner box',
                                 'locked' => true, 'lockType' => 'pin', 'requires' => '1111' }] },
              { 'id' => 'office_drawer', 'type' => 'filing_cabinet', 'name' => 'Drawer',
                'contents' => [{ 'id' => 'secret_note', 'type' => 'notes', 'name' => 'Secret', 'text' => 'TOPSECRET' }] },
              { 'type' => 'phone', 'name' => 'Work Phone', 'takeable' => true,
                'locked' => true, 'lockType' => 'pin', 'requires' => '8642' },
              { 'id' => 'reward_safe', 'type' => 'safe', 'name' => 'Reward safe', 'locked' => true, 'lockType' => 'flag' }
            ]
          },
          'lobby' => {
            'type' => 'office', 'locked' => false,
            'connections' => { 'west' => 'reception' },
            'objects' => [
              { 'id' => 'lobby_box', 'type' => 'safe', 'name' => 'Lobby box',
                'locked' => true, 'lockType' => 'pin', 'requires' => '1357' },
              { 'type' => 'phone', 'name' => 'Work Phone', 'takeable' => true,
                'locked' => true, 'lockType' => 'pin', 'requires' => '1111' },
              { 'id' => 'reward_station', 'type' => 'flag-station', 'name' => 'Station',
                'flagRewards' => { 'FLAG{OPEN_SAFE}' => { 'type' => 'unlock_object', 'objectId' => 'reward_safe' } } }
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

    # ---- Review R1 ----

    test 'B1: flag_reward does not open an unlocked container in an unopened room' do
      game = build

      assert_not game.validate_unlock('object', 'office_drawer', nil, 'flag_reward')
      assert_not game.validate_unlock('object', 'no_such_drawer', nil, 'flag_reward'), 'baseline: an invented id'
    end

    test 'B1: a claimed reward still opens its object in an unopened room, remotely' do
      game = build(extra: { 'flag_rewards_claimed' => ['FLAG{OPEN_SAFE}'] })
      assert game.object_room_unreached?('reward_safe')
      assert game.validate_unlock('object', 'reward_safe', nil, 'flag_reward')

      assert_not build.validate_unlock('object', 'reward_safe', nil, 'flag_reward'), 'unclaimed: refused'
    end

    test 'B1: flag_reward on an unlocked container in an opened room keeps the old answer' do
      game = build(unlocked: %w[reception office])

      assert game.validate_unlock('object', 'office_drawer', nil, 'flag_reward')
    end

    test 'm1: a held id-less item with the same type and name does not stand for one in an unopened room' do
      held = { 'type' => 'phone', 'name' => 'Work Phone' }
      game = build(inventory: [CRACKER, held])
      office_phone = "office_phone_#{scenario['rooms']['office']['objects'].index { |o| o['type'] == 'phone' }}"

      assert game.object_room_unreached?(office_phone), 'a name match is not a held copy'
      assert_nil game.pin_cracker_feedback('object', office_phone, '8642')
      assert_not game.validate_unlock('object', office_phone, '8642', 'pin')
    end

    test 'm1: only a takeable object counts as held' do
      held = { 'type' => 'safe', 'id' => 'office_safe', 'name' => 'Office safe' }
      game = build(inventory: [CRACKER, held])

      assert game.object_room_unreached?('office_safe'), 'a safe cannot be carried off'
    end

    test 'm4: a target inside a held container is reachable; inside an unheld one it is not' do
      held = { 'type' => 'briefcase', 'id' => 'gift_case', 'name' => 'Gift case' }
      game = build(inventory: [CRACKER, held])
      assert_not game.object_room_unreached?('inner_box')
      assert_equal({ rightPlace: 4, rightNumber: 0 }, game.pin_cracker_feedback('object', 'inner_box', '1111'))

      game = build
      assert game.object_room_unreached?('inner_box')
      assert_nil game.pin_cracker_feedback('object', 'inner_box', '1111')
    end

    test 'm4: an object already unlocked in an unopened room still answers as unlocked' do
      game = build(extra: { 'unlockedObjects' => %w[office_safe] })

      assert game.object_room_unreached?('office_safe')
      assert game.validate_unlock('object', 'office_safe', nil, 'unlocked')
      assert game.validate_unlock('object', 'office_safe', '0000', 'pin')
    end

    test 'm4: a biometric object in an unopened room is refused, the method being client-trusted' do
      bio = { 'id' => 'bio_case', 'type' => 'suitcase', 'name' => 'Case', 'locked' => true,
              'lockType' => 'biometric', 'requires' => 'boss' }
      data = scenario
      data['rooms']['office']['objects'] << bio
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data,
                          player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => %w[reception],
                                          'unlockedObjects' => [], 'inventory' => [], 'globalVariables' => {} })

      assert_not game.validate_unlock('object', 'bio_case', 'boss', 'biometric')
      game.player_state['unlockedRooms'] << 'office'
      assert game.validate_unlock('object', 'bio_case', 'boss', 'biometric')
    end

    test 'm3: the awareness world room counts as reached, as player_reached_room? has it' do
      data = scenario
      data['social'] = { 'awarenessEpisode' => { 'world' => { 'room' => 'office' } } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data,
                          player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => %w[reception],
                                          'unlockedObjects' => [], 'inventory' => [CRACKER], 'globalVariables' => {} })

      assert game.room_reached_durably?('office')
      assert game.player_reached_room?('office')
      assert_not game.object_room_unreached?('office_safe')
    end

    test 'm3: currentRoom alone does not count for object reach' do
      game = build(extra: { 'currentRoom' => 'office' })

      assert game.player_reached_room?('office'), 'the soft disjunct'
      assert_not game.room_reached_durably?('office')
      assert game.object_room_unreached?('office_safe')
    end
  end
end
