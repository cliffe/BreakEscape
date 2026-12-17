require 'test_helper'
require_relative '../../support/room_preview_scenario'

module BreakEscape
  # Room preload slice S1: POST /unlock with opener: 'npc' (ROOM_PRELOAD_PLAN 3.3). Downgrade only.
  class NpcOpenerUnlockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def build(opt_in: true, unlocked: %w[office], state: {}, scenario: nil)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario || RoomPreviewScenario.chain(opt_in: opt_in, ward: state.key?('npcRouteRooms')),
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => unlocked }.merge(state)
      )
    end

    def open_door(game, room, extra = {})
      post unlock_game_url(game), params: { targetType: 'door', targetId: room, method: 'unlocked' }.merge(extra), as: :json
    end

    def snapshot(game)
      game.reload
      [game.player_state.deep_dup, game.updated_at, game.has_progress?]
    end

    test 'opener npc downgrades: a preview answer, nothing promoted, no encounter, no write' do
      game = build
      before = snapshot(game)
      open_door(game, 'annexe', opener: 'npc', npcId: 'pat')
      assert_response :success
      body = JSON.parse(response.body)
      assert_equal true, body['success']
      assert_equal true, body['preview']
      assert_equal false, body['promoted']
      assert_includes JSON.generate(body['roomData']), 'ANNEXE_TEXT_OK'
      assert_equal before, snapshot(game)
      refute_includes game.player_state['unlockedRooms'], 'annexe'
    end

    test 'a forged npcId changes nothing: the opener never promotes' do
      game = build
      open_door(game, 'corridor', opener: 'npc', npcId: 'no_such_npc')
      assert_response :success
      assert_equal true, JSON.parse(response.body)['preview']
      open_door(game, 'corridor', opener: 'npc', npcId: 'lee')
      refute_includes game.reload.player_state['unlockedRooms'], 'corridor'
      assert_equal [], Array(game.player_state['encounteredNPCs'])
    end

    test 'refused where the room is not previewable: falls through to today and answers as today' do
      game = build
      # beyond is lockless but behind a lock; stepper and keystep carry a secondStep. store is
      # locked, so the locked check refuses it first (see the next test); it is not asked of previewable_room?.
      %w[beyond stepper].each do |room|
        open_door(game, room, opener: 'npc', npcId: 'pat')
        assert_response :unprocessable_entity, room
        refute JSON.parse(response.body).key?('preview'), room
        assert_equal 'not_reachable', JSON.parse(response.body)['reason'], room
      end
      refute_includes game.reload.player_state['unlockedRooms'], 'beyond'
    end

    test 'a locked room never enters the opener branch: refused as today, even when its neighbour is reached' do
      game = build(unlocked: %w[office corridor])
      %w[store keystep].each do |room|
        open_door(game, room, opener: 'npc', npcId: 'pat')
        assert_response :unprocessable_entity, room
        refute JSON.parse(response.body).key?('preview'), room
      end
      refute_includes game.reload.player_state['unlockedRooms'], 'store'
    end

    test 'a lockless route room is left to today path: the opener changes nothing about the answer' do
      scenario = RoomPreviewScenario.chain(ward: true)
      state = { 'npcRouteRooms' => %w[ward] }
      game = build(scenario: scenario, unlocked: %w[office], state: state)
      assert game.previewable_room?('ward'), 'precondition: a route room is reached, so previewable'

      open_door(game, 'ward', opener: 'npc', npcId: 'pat')
      with_opener = [response.status, JSON.parse(response.body)]
      refute with_opener[1].key?('preview'), 'a route room is never answered as a preview'

      twin = build(scenario: scenario, unlocked: %w[office], state: state)
      open_door(twin, 'ward')
      assert_equal [response.status, JSON.parse(response.body)], with_opener, 'same as the request without the flag'
      assert_equal game.reload.player_state['unlockedRooms'], twin.reload.player_state['unlockedRooms']
    end

    test 'the opener needs method unlocked: with method npc the gated route-room split still records the room' do
      scenario = RoomPreviewScenario.with_gated_room(RoomPreviewScenario.chain)
      game = build(scenario: scenario, unlocked: %w[office corridor], state: { 'encounteredNPCs' => %w[pat] })
      assert game.previewable_room?('gated'), 'precondition: the corridor previews the gated room'
      assert game.gated_route_room?('pat', 'gated'), 'precondition: pat opens it by the gated split'

      post unlock_game_url(game), params: { targetType: 'door', targetId: 'gated', attempt: 'pat', method: 'npc',
                                            opener: 'npc', npcId: 'pat' }, as: :json
      assert_response :success, response.body
      refute JSON.parse(response.body).key?('preview'), 'method npc is not the opener path'
      st = game.reload.player_state
      assert_includes Array(st['npcRouteRooms']), 'gated', 'the slip-in is recorded'
      refute_includes Array(st['unlockedRooms']), 'gated'

      # control: the same room with method unlocked and the opener flag is a preview and records nothing
      twin = build(scenario: scenario, unlocked: %w[office corridor], state: { 'encounteredNPCs' => %w[pat] })
      open_door(twin, 'gated', opener: 'npc', npcId: 'pat')
      assert_equal true, JSON.parse(response.body)['preview']
      assert_empty Array(twin.reload.player_state['npcRouteRooms'])
    end

    test 'default off: the opener flag does nothing on a scenario without roomPreload' do
      game = build(opt_in: false)
      open_door(game, 'annexe', opener: 'npc', npcId: 'pat')
      assert_response :unprocessable_entity
      assert_equal 'not_reachable', JSON.parse(response.body)['reason']
      refute_includes game.reload.player_state['unlockedRooms'], 'annexe'
      # and on a reachable lockless door it behaves exactly as without the flag: it promotes
      open_door(game, 'corridor', opener: 'npc', npcId: 'pat')
      assert_response :success
      refute JSON.parse(response.body).key?('preview')
      assert_includes game.reload.player_state['unlockedRooms'], 'corridor'
    end

    test 'without the opener flag a player handshake for a reachable lockless door promotes as today' do
      game = build(unlocked: %w[office corridor])
      open_door(game, 'annexe')
      assert_response :success
      refute JSON.parse(response.body).key?('preview')
      assert_includes game.reload.player_state['unlockedRooms'], 'annexe'
    end

    test 'a player handshake after an NPC preview open promotes, and update_room add_object is 403 before, 200 after' do
      game = build
      open_door(game, 'corridor') # the player walked through
      open_door(game, 'annexe', opener: 'npc', npcId: 'pat')
      assert_equal true, JSON.parse(response.body)['preview']
      item = { type: 'notes', id: 'dropped_note', name: 'Dropped Note' }
      post update_room_game_url(game), params: { roomId: 'annexe', actionType: 'add_object', data: item }, as: :json
      assert_response :forbidden

      open_door(game, 'annexe')
      assert_response :success
      assert_includes game.reload.player_state['unlockedRooms'], 'annexe'
      assert_includes game.player_state['encounteredNPCs'], 'lee'
      post update_room_game_url(game), params: { roomId: 'annexe', actionType: 'add_object', data: item }, as: :json
      assert_response :success
    end

    test 'a non-door target with the opener flag answers exactly as without it, and never as a preview' do
      game = build(unlocked: %w[office corridor])
      post unlock_game_url(game), params: { targetType: 'object', targetId: 'corridor_board', method: 'unlocked',
                                            opener: 'npc', npcId: 'pat' }, as: :json
      with_opener = [response.status, JSON.parse(response.body)]
      refute with_opener[1].key?('preview')
      twin = build(unlocked: %w[office corridor])
      post unlock_game_url(twin), params: { targetType: 'object', targetId: 'corridor_board', method: 'unlocked' }, as: :json
      assert_equal [response.status, JSON.parse(response.body)], with_opener
    end

    test 'an opener value other than npc is the player path: it promotes' do
      game = build
      open_door(game, 'corridor', opener: 'player', npcId: 'pat')
      assert_response :success
      refute JSON.parse(response.body).key?('preview')
      assert_includes game.reload.player_state['unlockedRooms'], 'corridor'
    end

    test 'a gate on either side of the door keeps the opener off the preview path (eh_lodge shape)' do
      game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: RoomPreviewScenario.lodge,
        player_state: { 'currentRoom' => 'quay', 'unlockedRooms' => %w[quay porch] }
      )
      refute game.previewable_room?('foyer'), 'precondition: the gate sits on the foyer door only'
      open_door(game, 'foyer', opener: 'npc', npcId: 'pat')
      refute JSON.parse(response.body).key?('preview'), 'a gated edge is never answered as a preview'
    end

    test 'a locked door with the opener flag is untouched: wrong key still refused' do
      game = build(unlocked: %w[office corridor])
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'store', method: 'key', attempt: 'wrong', opener: 'npc', npcId: 'pat' }, as: :json
      assert_response :unprocessable_entity
      refute_includes game.reload.player_state['unlockedRooms'], 'store'
    end
  end
end
