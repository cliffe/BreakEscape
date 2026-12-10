require 'test_helper'

module BreakEscape
  # Gated-door tailgating, Chunk A endpoints (GATED_DOOR_SERVER_CHECK_PLAN.md §3).
  # The NPC route POST lands in npcRouteRooms only (test 6); GET room serves a route room
  # without auto-unlocking it (test 10); sync accepts currentRoom for a route room without
  # promoting it (test 1); the object-action gate refuses a route-room object unlock (test 11a).
  class GatedRouteRoomControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def scenario
      {
        'startRoom' => 'lobby',
        'rooms' => {
          'lobby' => {
            'type' => 'room_office',
            'connections' => { 'north' => 'secure_area' },
            'doors' => [
              { 'connectedRoom' => 'secure_area', 'direction' => 'north', 'requires' => 'badge',
                'gate' => { 'openFor' => ['len'], 'openRadius' => 72, 'playerMayPassIf' => 'courier_ready' } }
            ],
            'objects' => [
              { 'type' => 'rfid_cloner', 'id' => 'cloner', 'name' => 'RFID cloner' }
            ],
            'npcs' => [
              { 'id' => 'len', 'displayName' => 'Len', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
                'eventMappings' => [{ 'eventPattern' => 'len_never_fires', 'unlockDoor' => 'secure_area' }] }
            ]
          },
          'secure_area' => {
            'type' => 'room_office', 'locked' => true, 'lockType' => 'rfid', 'requires' => 'badge',
            'objects' => [
              { 'type' => 'cabinet', 'id' => 'records_cabinet', 'name' => 'Records cabinet',
                'locked' => true, 'lockType' => 'key', 'requires' => 'cabinet_key',
                'contents' => [{ 'type' => 'notes', 'id' => 'records_file', 'name' => 'Records', 'takeable' => true }] }
            ]
          }
        }
      }
    end

    def build(player_state = {})
      create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'encounteredNPCs' => %w[len] }.merge(player_state)
      )
    end

    # Test 6: forge method: npc for the gate NPC -> npcRouteRooms only, never unlockedRooms.
    test 'an NPC route unlock of a splitting gate records the room in npcRouteRooms only' do
      game = build
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'len', method: 'npc' }, as: :json
      assert_response :success
      assert response.parsed_body['roomData'].present?, 'the route room is served'

      state = game.reload.player_state
      assert_includes Array(state['npcRouteRooms']), 'secure_area'
      refute_includes Array(state['unlockedRooms']), 'secure_area', 'the route unlock must not promote the room'
    end

    # Test 10: GET room on a route room serves it but does not auto-unlock it (§3.2 guard).
    test 'GET room on a route room serves it without adding it to unlockedRooms' do
      game = build('npcRouteRooms' => ['secure_area'])
      get room_game_url(game, room_id: 'secure_area'), as: :json
      assert_response :success
      refute_includes Array(game.reload.player_state['unlockedRooms']), 'secure_area',
                      'serving a route room must not auto-unlock it'
    end

    # Test 1: sync currentRoom for a route room is accepted (no snap-back) but does not promote.
    test 'sync accepts currentRoom for a route room without promoting it' do
      game = build('npcRouteRooms' => ['secure_area'])
      put sync_state_game_url(game), params: { currentRoom: 'secure_area' }, as: :json
      assert_response :success
      state = game.reload.player_state
      assert_equal 'secure_area', state['currentRoom'], 'the avatar room is saved'
      refute_includes Array(state['unlockedRooms']), 'secure_area', 'acceptance is not promotion (credit is Chunk B)'
    end

    test 'sync still refuses currentRoom for a locked room that is not a route room' do
      game = build
      # R4 MINOR 1: refused means skipped and reported in notSaved, not a batch rollback. The
      # room is still not saved and not promoted.
      put sync_state_game_url(game), params: { currentRoom: 'secure_area' }, as: :json
      assert_response :success
      assert_includes Array(response.parsed_body['notSaved']), 'currentRoom'
      state = game.reload.player_state
      assert_equal 'lobby', state['currentRoom'], 'the refused room is not saved'
      refute_includes Array(state['unlockedRooms']), 'secure_area', 'and not promoted'
    end

    # Test 11a: a route-room object unlock is refused even with the right key held.
    test 'the object-action gate refuses a route-room object unlock with the right key held' do
      game = build('npcRouteRooms' => ['secure_area'],
                   'inventory' => [{ 'type' => 'key', 'id' => 'cabinet_key', 'opens_lock' => 'cabinet_key', 'name' => 'Cabinet key' }])
      post unlock_game_url(game), params: { targetType: 'object', targetId: 'records_cabinet', method: 'key' }, as: :json

      assert_response :forbidden
      body = response.parsed_body
      assert_equal 'room_not_reachable', body['reason']
      assert_equal true, body['retryable']
      refute body['contents'].present?, 'no contents are served for a gated object'
      refute_includes Array(game.reload.player_state['unlockedObjects']), 'records_cabinet'
    end

    # E-Gate R2 M2: the NPC unlock answer says whether the run already held the room, so the needs
    # client stays quiet on a repeat (reload, second device) and speaks again after Start over.
    test 'an NPC door unlock answers alreadyUnlocked false first, true on a repeat, false after reset' do
      game = build
      npc_unlock = -> { post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'len', method: 'npc', reportRepeat: true }, as: :json }

      npc_unlock.call
      assert_response :success
      assert_equal false, response.parsed_body['alreadyUnlocked'], 'the first unlock is news'

      npc_unlock.call
      assert_response :success
      assert_equal true, response.parsed_body['alreadyUnlocked'], 'a repeat (route room already recorded) is not'

      post reset_game_url(game), as: :json
      assert_response :success
      game.reload
      game.player_state['currentRoom'] = 'lobby'
      game.player_state['encounteredNPCs'] = %w[len]
      game.save!
      npc_unlock.call
      assert_response :success
      assert_equal false, response.parsed_body['alreadyUnlocked'], 'after Start over the run is new again'
    end

    test 'an NPC door unlock of an already promoted room answers alreadyUnlocked true' do
      game = build('unlockedRooms' => %w[lobby secure_area])
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'len', method: 'npc', reportRepeat: true }, as: :json
      assert_response :success
      assert_equal true, response.parsed_body['alreadyUnlocked']
    end

    # Test-local variant: the secure room takes a key, and the lobby holds the key the player carries.
    def key_scenario
      data = scenario
      data['rooms']['lobby']['objects'] << { 'type' => 'key', 'id' => 'secure_key_item', 'name' => 'Secure key',
                                             'takeable' => true, 'opens_lock' => 'secure_key' }
      data['rooms']['secure_area'].merge!('lockType' => 'key', 'requires' => 'secure_key')
      data
    end

    def build_with_key
      create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: key_scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'encounteredNPCs' => %w[len],
                        'inventory' => [{ 'type' => 'key', 'id' => 'secure_key_item', 'name' => 'Secure key',
                                          'opens_lock' => 'secure_key' }] }
      )
    end

    test 'an NPC door unlock that does not ask carries no alreadyUnlocked field' do
      game = build
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'len', method: 'npc' }, as: :json
      assert_response :success
      assert_equal true, response.parsed_body['success']
      refute response.parsed_body.key?('alreadyUnlocked')
    end

    test 'a non-NPC door unlock carries no alreadyUnlocked field' do
      game = build_with_key
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'secure_key', method: 'key' }, as: :json
      assert_response :success
      assert_equal true, response.parsed_body['success']
      refute response.parsed_body.key?('alreadyUnlocked')
    end

    # E-Gate R1 m1: the flag is honoured for an accepted NPC unlock only.
    test 'reportRepeat on a successful player-method unlock carries no alreadyUnlocked field' do
      game = build_with_key
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'secure_key', method: 'key', reportRepeat: true }, as: :json
      assert_response :success
      assert_equal true, response.parsed_body['success']
      refute response.parsed_body.key?('alreadyUnlocked')
    end

    test 'reportRepeat on a refused NPC unlock carries no alreadyUnlocked field' do
      game = build('encounteredNPCs' => [])
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'len', method: 'npc', reportRepeat: true }, as: :json
      assert_response :unprocessable_entity
      assert_equal false, response.parsed_body['success']
      refute response.parsed_body.key?('alreadyUnlocked')
    end
  end
end
