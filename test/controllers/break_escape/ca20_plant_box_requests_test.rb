require 'test_helper'

module BreakEscape
  # ca20 trap stage: the 403s a persona log showed beside plant_the_box and the ca20_trap_done sync
  # were the client's GETs for room/cafe_porch (not yet unlocked, the designed answer), mis-read
  # because Puma interleaves request log lines. This pins the honest path: while that locked-room
  # fetch is refused, the task completion and both global syncs succeed and are saved.
  class Ca20PlantBoxRequestsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = Mission.create!(name: 'ca20_remote_and_mobile_working', display_name: 'CA20', published: true,
                                 difficulty_level: 1)
      @game = Game.create!(mission: @mission, player: break_escape_demo_users(:test_user)).reload
      @game.player_state['currentRoom'] = 'cafe'
      @game.player_state['unlockedRooms'] = %w[training_room cafe]
      @game.save!
    end

    def state
      @game.reload.player_state
    end

    test 'plant_the_box is a custom task with no server-side evidence gate' do
      task = @game.send(:find_task_in_scenario, 'plant_the_box')
      assert_equal 'custom', task['type']
      refute_includes Array(state['serverCompletedOnly']), 'plant_the_box'
    end

    test 'the locked porch GET is 403 while plant_the_box and the trap syncs succeed' do
      get room_game_url(@game, room_id: 'cafe_porch'), as: :json
      assert_response :forbidden

      put sync_state_game_url(@game), params: { clientTs: 1000, globalVariables: { 'ca20_twin_guest' => true } }, as: :json
      assert_response :success

      post complete_task_game_url(@game, task_id: 'plant_the_box'), as: :json
      assert_response :success
      assert_equal true, response.parsed_body['success']
      assert_equal 'completed', state.dig('objectivesState', 'tasks', 'plant_the_box', 'status')

      get room_game_url(@game, room_id: 'cafe_porch'), as: :json
      assert_response :forbidden

      put sync_state_game_url(@game), params: { clientTs: 2000, globalVariables: { 'ca20_trap_done' => true } }, as: :json
      assert_response :success
      assert_equal true, state.dig('globalVariables', 'ca20_twin_guest')
      assert_equal true, state.dig('globalVariables', 'ca20_trap_done')
    end

    test 'the same honest path holds when the three requests arrive in the other order' do
      post complete_task_game_url(@game, task_id: 'plant_the_box'), as: :json
      assert_response :success
      get room_game_url(@game, room_id: 'cafe_porch'), as: :json
      assert_response :forbidden
      put sync_state_game_url(@game), params: { clientTs: 3000, globalVariables: { 'ca20_trap_done' => true } }, as: :json
      assert_response :success
      assert_equal 'completed', state.dig('objectivesState', 'tasks', 'plant_the_box', 'status')
    end

    test 'GET objectives shows a finished aim and task as completed, not the authored active' do
      get objectives_game_url(@game), as: :json
      assert_response :success
      aim = response.parsed_body['objectives'].find { |a| a['aimId'] == 'attacker_morning_aim' }
      assert_equal 'active', aim['status']

      post complete_task_game_url(@game, task_id: 'plant_the_box'), as: :json
      assert_response :success

      get objectives_game_url(@game), as: :json
      body = response.parsed_body
      aim = body['objectives'].find { |a| a['aimId'] == 'attacker_morning_aim' }
      assert_equal 'completed', body.dig('state', 'aims', 'attacker_morning_aim', 'status')
      assert_equal 'completed', aim['status']
      assert_equal 'completed', aim['tasks'].first['status']
      other = body['objectives'].find { |a| a['aimId'] == 'tell_them_apart_aim' }
      assert_equal 'active', other['status']
    end
  end
end
