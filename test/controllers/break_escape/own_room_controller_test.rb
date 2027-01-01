require 'test_helper'

module BreakEscape
  # Own rooms (gate.ownRoom): a guest goes in offstage on the client; the server refuses every NPC
  # unlock of the room, whoever sends it, and records nothing. The room's own lock (key, pick,
  # password, PIN) still opens it for the player.
  class OwnRoomControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    ROOM_TEXT = 'Guest diary: the safe code is under the lamp'.freeze

    # One guest room per lock kind; the guest names the room in unlockable and an unlockDoor mapping,
    # so the refusal is the ownRoom rule and not a missing permission.
    def scenario(lock)
      {
        'startRoom' => 'hall',
        'rooms' => {
          'hall' => {
            'type' => 'room_office',
            'connections' => { 'north' => 'guest_room' },
            'doors' => [
              { 'connectedRoom' => 'guest_room', 'direction' => 'north',
                'gate' => { 'openFor' => ['amira'], 'ownRoom' => true } }
            ],
            'npcs' => [
              { 'id' => 'amira', 'displayName' => 'Amira', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
                'unlockable' => ['guest_room'],
                'eventMappings' => [{ 'eventPattern' => 'amira_never_fires', 'unlockDoor' => 'guest_room' }] }
            ]
          },
          'guest_room' => {
            'type' => 'room_office', 'locked' => true
          }.merge(lock).merge(
            'objects' => [{ 'type' => 'notes', 'id' => 'guest_diary', 'name' => 'Guest diary', 'text' => ROOM_TEXT, 'takeable' => true }]
          )
        }
      }
    end

    KEY_LOCK = { 'lockType' => 'key', 'requires' => 'guest_key' }.freeze

    def build(lock = KEY_LOCK, player_state = {})
      create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: scenario(lock),
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => %w[hall], 'encounteredNPCs' => %w[amira] }.merge(player_state)
      )
    end

    def assert_nothing_recorded(game)
      state = game.reload.player_state
      refute_includes Array(state['unlockedRooms']), 'guest_room', 'never unlocked for the player'
      refute_includes Array(state['npcRouteRooms']), 'guest_room', 'never a route room'
      refute game.room_unlocked?('guest_room')
      refute game.in_npc_route_room?('guest_room')
    end

    def assert_refused_without_data
      assert_response :forbidden
      body = response.parsed_body
      assert_equal false, body['success']
      assert_equal 'own_room', body['reason']
      refute body.key?('roomData'), 'no room data'
      refute_includes response.body, 'guest_diary'
      refute_includes response.body, ROOM_TEXT
    end

    test 'the guest NPC unlock (as a console forge would send it) is refused and records nothing' do
      game = build
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', attempt: 'amira', method: 'npc' }, as: :json
      assert_refused_without_data
      assert_nothing_recorded(game)
    end

    test 'reportRepeat, an npc opener with method unlocked, and an unknown NPC are refused alike' do
      game = build
      [
        { attempt: 'amira', method: 'npc', reportRepeat: true },
        { attempt: 'amira', method: 'unlocked', opener: 'npc', npcId: 'amira' },
        { attempt: 'nobody', method: 'npc' }
      ].each do |extra|
        post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room' }.merge(extra), as: :json
        assert_refused_without_data
      end
      assert_nothing_recorded(game)
    end

    test 'after a refused NPC unlock the room is not served, not reachable and its objects stay shut' do
      game = build
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', attempt: 'amira', method: 'npc' }, as: :json
      get room_game_url(game, room_id: 'guest_room'), as: :json
      assert_response :forbidden
      refute_includes response.body, ROOM_TEXT
      refute game.reload.player_reached_room?('guest_room') if game.respond_to?(:player_reached_room?)
      put sync_state_game_url(game), params: { currentRoom: 'guest_room' }, as: :json
      assert_includes Array(response.parsed_body['notSaved']), 'currentRoom', 'the player cannot claim to stand in it'
      assert_nothing_recorded(game)
    end

    test 'the page bootstrap (GET scenario) carries none of the own room objects or text' do
      game = build
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', attempt: 'amira', method: 'npc' }, as: :json
      get scenario_game_url(game), as: :json
      assert_response :success
      assert response.body.include?('guest_room'), 'the room id itself is on the map'
      refute_includes response.body, ROOM_TEXT
      refute_includes response.body, 'guest_diary'
    end

    test 'the key still opens it for the player and then serves it' do
      game = build(KEY_LOCK, 'inventory' => [{ 'type' => 'key', 'id' => 'guest_key', 'key_id' => 'guest_key', 'opens_lock' => 'guest_key', 'name' => 'Guest key' }])
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', method: 'key' }, as: :json
      assert_response :success
      assert response.parsed_body['roomData'].present?
      assert_includes Array(game.reload.player_state['unlockedRooms']), 'guest_room'
      refute response.parsed_body['routeRoom'], 'earned, not a route room'
    end

    test 'a lockpick still opens a pickable own room' do
      game = build(KEY_LOCK, 'inventory' => [{ 'type' => 'lockpick', 'id' => 'lockpick', 'name' => 'Lock pick' }])
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', method: 'lockpick' }, as: :json
      assert_response :success
      assert_includes Array(game.reload.player_state['unlockedRooms']), 'guest_room'
    end

    test 'a warded own room refuses the lockpick' do
      game = build(KEY_LOCK.merge('pickable' => false), 'inventory' => [{ 'type' => 'lockpick', 'id' => 'lockpick', 'name' => 'Lock pick' }])
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', method: 'lockpick' }, as: :json
      refute response.parsed_body['success']
      assert_nothing_recorded(game)
    end

    test 'a PIN and a password still open their own rooms, and a wrong one does not' do
      { 'pin' => '4817', 'password' => 'heron' }.each do |kind, secret|
        game = build({ 'lockType' => kind, 'requires' => secret })
        post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', method: kind, attempt: 'wrong0' }, as: :json
        refute response.parsed_body['success'], "a wrong #{kind} is refused"
        assert_nothing_recorded(game)
        post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', method: kind, attempt: secret }, as: :json
        assert_response :success
        assert_includes Array(game.reload.player_state['unlockedRooms']), 'guest_room', "the #{kind} opens it"
      end
    end

    test 'an NPC unlock after the player earned it is still refused and takes nothing away' do
      game = build(KEY_LOCK, 'unlockedRooms' => %w[hall guest_room])
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', attempt: 'amira', method: 'npc' }, as: :json
      assert_response :forbidden
      assert_includes Array(game.reload.player_state['unlockedRooms']), 'guest_room'
      get room_game_url(game, room_id: 'guest_room'), as: :json
      assert_response :success
    end

  test 'a prop_door aimed at an unearned own room is refused 403 own_room and writes nothing' do
    data = scenario(KEY_LOCK)
    data['rooms']['hall']['npcs'][0]['workarounds'] = [{ 'at' => 40, 'do' => 'prop_door', 'door' => 'guest_room', 'prop' => 'wedge' }]
    game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
                              player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => %w[hall], 'encounteredNPCs' => %w[amira] })
    before = game.reload.player_state.deep_dup
    [false, true].each do |dropped|
      post npc_workaround_game_url(game), params: { npc_id: 'amira', index: 0, hand: 1, dropped: dropped }, as: :json
      assert_response :forbidden
      assert_equal 'own_room', response.parsed_body['reason']
      refute response.parsed_body.key?('roomData')
      refute_includes response.body, ROOM_TEXT
    end
    assert_equal before, game.reload.player_state
    assert_nothing_recorded(game)
  end

  test 'a second, ungated door into the own room refuses the NPC unlock too' do
    data = scenario(KEY_LOCK)
    data['rooms']['hall']['connections']['east'] = 'side'
    data['rooms']['side'] = { 'type' => 'room_office', 'connections' => { 'west' => 'hall', 'north' => 'guest_room' },
                              'doors' => [{ 'connectedRoom' => 'guest_room', 'direction' => 'north' }] }
    data['rooms'] = data['rooms'].slice('side').merge(data['rooms']) # the ungated door is found first
    game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
                              player_state: { 'currentRoom' => 'side', 'unlockedRooms' => %w[hall side], 'encounteredNPCs' => %w[amira] })
    post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', attempt: 'amira', method: 'npc' }, as: :json
    assert_refused_without_data
    assert_nothing_recorded(game)
  end

  test 'an rfid own room: the NPC is refused, the player with the card gets in' do
    lock = { 'lockType' => 'rfid', 'requires' => 'guest_card' }
    game = build(lock, 'inventory' => [{ 'type' => 'keycard', 'id' => 'guest_card', 'card_id' => 'guest_card', 'name' => 'Guest card' }])
    post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', attempt: 'amira', method: 'npc' }, as: :json
    assert_refused_without_data
    assert_nothing_recorded(game)
    post unlock_game_url(game), params: { targetType: 'door', targetId: 'guest_room', method: 'rfid' }, as: :json
    assert_response :success
    assert response.parsed_body['roomData'].present?
    assert_includes Array(game.reload.player_state['unlockedRooms']), 'guest_room'
  end
  end
end
