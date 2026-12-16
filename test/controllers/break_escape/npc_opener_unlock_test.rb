require 'test_helper'
require_relative '../../support/room_preview_scenario'

module BreakEscape
  # Room preload slice S1: POST /unlock with opener: 'npc' (ROOM_PRELOAD_PLAN 3.3). Downgrade only.
  class NpcOpenerUnlockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def build(opt_in: true, unlocked: %w[office])
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: RoomPreviewScenario.chain(opt_in: opt_in),
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => unlocked }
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
      %w[store beyond stepper].each do |room|
        open_door(game, room, opener: 'npc', npcId: 'pat')
        assert_response :unprocessable_entity, room
        refute JSON.parse(response.body).key?('preview'), room
        assert_equal 'not_reachable', JSON.parse(response.body)['reason'] if room != 'store'
      end
      refute_includes game.reload.player_state['unlockedRooms'], 'beyond'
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

    test 'a locked door with the opener flag is untouched: wrong key still refused' do
      game = build(unlocked: %w[office corridor])
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'store', method: 'key', attempt: 'wrong', opener: 'npc', npcId: 'pat' }, as: :json
      assert_response :unprocessable_entity
      refute_includes game.reload.player_state['unlockedRooms'], 'store'
    end
  end
end
