require 'test_helper'

module BreakEscape
  # Server trust S7 opt-in on lab_physical_pentest (SERVER_TRUST_FIX_PLAN.md S7): store_picked needs
  # roomUnlocked store_room, use_creds needs a sign-in at the hot desk or the door controller. Run on the
  # rendered lab scenario through the real endpoints (POST /complete_task, /unlock, /login).
  class LabTaskCompleteRequiresTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = Mission.find_by(name: 'lab_physical_pentest') ||
                 Mission.create!(name: 'lab_physical_pentest', display_name: 'Physical pentest', published: true, difficulty_level: 1)
    end

    def new_game(player = :test_user)
      Game.create!(mission: @mission, player: break_escape_demo_users(player)).reload
    end

    def complete(game, id)
      post complete_task_game_url(game, task_id: id), as: :json
      JSON.parse(response.body)
    end

    def status(game, id)
      game.reload.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    def assert_evidence_refusal(body)
      assert_response :unprocessable_entity
      assert_equal({ 'success' => false, 'error' => 'Not yet', 'reason' => 'evidence', 'retryable' => true }, body)
    end

    def pick_store_room(game)
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'store_room', method: 'lockpick' }, as: :json
      assert_response :success, response.body
    end

    def password_of(game, npc_id)
      Game.scenario_room_npcs(game.scenario_data).find { |n| n['id'] == npc_id }['creds']
    end

    def sign_in(game, pc_id, npc_id)
      creds = password_of(game, npc_id)
      post login_game_url(game), params: { pc_id: pc_id, username: creds['username'], password: creds['password'] }, as: :json
      assert_response :success, response.body
    end

    test 'the lab declares both gates, and each has its reconcile mapping' do
      game = new_game
      tasks = game.scenario_data['objectives'].flat_map { |aim| aim['tasks'] }.to_h { |t| [t['taskId'], t] }
      assert_equal({ 'roomUnlocked' => 'store_room' }, tasks['store_picked']['completeRequires'])
      assert_equal({ 'signedIn' => %w[hot_desk_pc store_controller] }, tasks['use_creds']['completeRequires'])
    end

    test 'a forged store_picked before the lockpick unlock is refused, retryable, and scores nothing' do
      game = new_game
      before_state = game.player_state.deep_dup
      before_score = game.score

      assert_evidence_refusal(complete(game, 'store_picked'))
      game.reload
      assert_nil status(game, 'store_picked')
      assert_equal before_score, game.score
      assert_equal before_state, game.player_state

      # the game still plays: a refusal blocks nothing else
      assert_nil game.player_state['unlockedRooms'].to_a.find { |r| r == 'store_room' }
      pick_store_room(game)
      assert_includes game.reload.player_state['unlockedRooms'], 'store_room'
    end

    test 'store_picked completes after the real lockpick unlock, and another player gets 403' do
      game = new_game
      assert_evidence_refusal(complete(game, 'store_picked'))
      pick_store_room(game)

      body = complete(game, 'store_picked')
      assert_response :success
      assert_equal true, body['success']
      assert_equal 'completed', status(game, 'store_picked')

      other = new_game(:other_user)
      complete(other, 'store_picked')
      assert_response :forbidden
      assert_nil status(other, 'store_picked')
    end

    test 'a forged use_creds with no sign-in is refused, retryable, and scores nothing' do
      game = new_game
      before_state = game.player_state.deep_dup
      assert_evidence_refusal(complete(game, 'use_creds'))
      assert_equal before_state, game.reload.player_state
      assert_nil status(game, 'use_creds')
    end

    test 'use_creds completes after a hot desk password sign-in is on record' do
      game = new_game
      assert_evidence_refusal(complete(game, 'use_creds'))
      sign_in(game, 'hot_desk_pc', 'hampshire')
      assert_includes game.reload.player_state['signedInPcs'], 'hot_desk_pc'

      body = complete(game, 'use_creds')
      assert_response :success
      assert_equal true, body['success']
      assert_equal 'completed', status(game, 'use_creds')

      other = new_game(:other_user)
      complete(other, 'use_creds')
      assert_response :forbidden
    end
  end
end
