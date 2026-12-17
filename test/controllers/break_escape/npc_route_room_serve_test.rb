require 'test_helper'
require_relative '../../support/room_preview_scenario'

module BreakEscape
  # A room on an NPC's multiRoom patrol route, left open by the scenario, is served to the route
  # NPC's early fetch (a plain GET /room) read-only. Wren's corridor in test_room_preload was
  # refused 403 because only a runtime-recorded route room (npcRouteRooms) was allowed.
  class NpcRouteRoomServeTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    # Pat walks office -> corridor -> office; the corridor is open, the store is locked.
    def route_scenario(route_rooms: %w[office corridor], opt_in: false)
      scenario = RoomPreviewScenario.chain(opt_in: opt_in)
      pat = scenario['rooms']['office']['npcs'].first
      pat['behavior'] = { 'patrol' => { 'enabled' => true, 'multiRoom' => true,
                                        'route' => route_rooms.map { |r| { 'room' => r, 'waypoints' => [{ 'x' => 3, 'y' => 3 }, { 'x' => 5, 'y' => 5 }] } } } }
      scenario
    end

    def build(scenario:, unlocked: %w[office])
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario, player_state: { 'currentRoom' => 'office', 'unlockedRooms' => unlocked }
      )
    end

    def fetch(game, room)
      get room_game_url(game, room_id: room), as: :json
    end

    def snapshot(game)
      game.reload
      [game.player_state.deep_dup, game.updated_at, game.has_progress?]
    end

    test 'an open room on an NPC route is served to a plain GET, writing nothing' do
      game = build(scenario: route_scenario)
      before = snapshot(game)
      fetch(game, 'corridor')
      assert_response :success
      body = JSON.parse(response.body)
      assert_equal 'corridor', body['room_id']
      assert_includes JSON.generate(body['room']), 'CORRIDOR_TEXT_OK'
      refute_includes JSON.generate(body), 'SAFE_TEXT_SECRET'
      assert_equal before, snapshot(game), 'no unlockedRooms write, save or encounter'
      refute_includes game.player_state['unlockedRooms'], 'corridor'
    end

    test 'the same open room is still refused when no NPC route names it' do
      game = build(scenario: RoomPreviewScenario.chain(opt_in: false))
      fetch(game, 'corridor')
      assert_response :forbidden
    end

    test 'a locked room on a route is still refused' do
      game = build(scenario: route_scenario(route_rooms: %w[office corridor store]), unlocked: %w[office corridor])
      fetch(game, 'store')
      assert_response :forbidden
      refute_includes game.reload.player_state['unlockedRooms'], 'store'
    end

    test 'a route room with no reached neighbour is refused' do
      game = build(scenario: route_scenario(route_rooms: %w[office far]))
      fetch(game, 'far')
      assert_response :forbidden
    end

    test 'a route room behind a gated door is refused' do
      scenario = RoomPreviewScenario.with_gated_room(route_scenario(route_rooms: %w[office gated]))
      game = build(scenario: scenario)
      fetch(game, 'gated')
      assert_response :forbidden
    end

    test 'a route room with a secondStep is refused' do
      game = build(scenario: route_scenario(route_rooms: %w[office stepper]), unlocked: %w[office corridor])
      fetch(game, 'stepper')
      assert_response :forbidden
    end
  end
end
