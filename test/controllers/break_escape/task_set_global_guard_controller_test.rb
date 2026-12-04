require 'test_helper'

module BreakEscape
  # S6 hostile POST: /complete_task for a task whose onComplete sets a server-owned global leaves
  # the global unset; another player's game is out of reach.
  class TaskSetGlobalGuardControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    OWNED = 'kp_badge_tailgated'.freeze

    def scenario
      {
        'startRoom' => 'lobby',
        'globalVariables' => { OWNED => false, 'plain_global' => false },
        'objectives' => [{ 'aimId' => 'a1', 'title' => 'A', 'tasks' => [
          { 'taskId' => 'forge', 'title' => 'Forge', 'type' => 'manual', 'status' => 'active',
            'onComplete' => { 'setGlobal' => { OWNED => true, 'plain_global' => true } } }
        ] }],
        'rooms' => {
          'lobby' => {
            'type' => 'room_office', 'connections' => { 'north' => 'vault' },
            'doors' => [{ 'connectedRoom' => 'vault', 'direction' => 'north', 'requires' => 'badge',
                          'gate' => { 'openFor' => ['len'], 'openRadius' => 72, 'playerMayPassIf' => 'x',
                                      'creditOnPass' => { 'viaPass' => { 'setGlobal' => { OWNED => true } } } } }],
            'objects' => []
          },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'rfid', 'requires' => 'badge', 'objects' => [] }
        }
      }
    end

    def build(player)
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: player, scenario: scenario,
                         player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
    end

    test 'a hostile complete_task POST leaves the server-owned global unset' do
      game = build(break_escape_demo_users(:test_user))
      post complete_task_game_url(game, task_id: 'forge'), as: :json
      assert_response :success
      g = game.reload.player_state['globalVariables']
      refute_equal true, g[OWNED]
      assert_equal true, g['plain_global']
    end

    test 'another player cannot complete a task in this game' do
      theirs = build(break_escape_demo_users(:other_user))
      stamp = theirs.updated_at
      post complete_task_game_url(theirs, task_id: 'forge'), as: :json
      assert_response :forbidden
      assert_equal stamp, theirs.reload.updated_at
      assert_nil theirs.reload.player_state.dig('objectivesState', 'tasks', 'forge', 'status')
      refute_equal true, theirs.player_state['globalVariables'][OWNED]
    end
  end
end
