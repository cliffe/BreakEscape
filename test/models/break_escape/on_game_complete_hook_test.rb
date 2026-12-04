require 'test_helper'

# on_game_complete must fire exactly once for each real save that finishes a
# game (or moves its task progress), whichever column set that save carries.
#
# Game declares `after_commit :fire_completion_callback` once per case. Rails
# dedupes callbacks by method symbol, so when it was declared three times only
# the last declaration survived, and that one is false for a save that sets
# status = 'completed'. conclude_mission! (and so POST /conclude) saves exactly
# that, so the host's hook (Hacktivity: GameScoringJob) never ran on a real
# conclusion. These tests drive real saves and the real request, not
# fire_completion_callback directly.
module BreakEscape
  class OnGameCompleteHookTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PLAYER_STATE = {
      'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [],
      'inventory' => [], 'encounteredNPCs' => [], 'globalVariables' => {},
      'notes' => [], 'health' => 100, 'objectivesState' => { 'tasks' => {}, 'aims' => {} }
    }.freeze

    SCENARIO = {
      'startRoom' => 'lobby',
      'rooms' => { 'lobby' => { 'locked' => false, 'connections' => {}, 'objects' => [], 'npcs' => [] } },
      'objectives' => [{
        'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active',
        'missionConclusion' => true,
        'tasks' => [{ 'taskId' => 'final_task', 'title' => 'Final', 'type' => 'custom', 'status' => 'active' }]
      }]
    }.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @fired = []
      fired = @fired
      BreakEscape.configuration.on_game_complete = ->(game) { fired << game.id }
      @game = Game.create!(mission: @mission, player: @owner,
                           scenario_data: SCENARIO.deep_dup, player_state: PLAYER_STATE.deep_dup)
      @fired.clear # creation is not a completion
    end

    teardown do
      BreakEscape.configuration.on_game_complete = nil
    end

    test 'conclude_mission! fires the hook exactly once' do
      result = @game.conclude_mission!

      assert result[:concluded]
      assert_equal 'completed', @game.reload.status
      assert_equal [@game.id], @fired
    end

    test 'POST /conclude fires the hook exactly once and a repeat does not fire again' do
      post conclude_game_url(@game), as: :json
      assert_response :success
      assert_equal true, JSON.parse(@response.body)['success']
      assert_equal [@game.id], @fired

      post conclude_game_url(@game), as: :json
      assert_response :success
      assert_equal [@game.id], @fired, 'an already-concluded replay is not a second completion'
    end

    test 'completing the conclusion task over the request fires the hook exactly once' do
      post complete_task_game_url(@game, task_id: 'final_task'), as: :json
      assert_response :success
      assert_equal true, JSON.parse(@response.body)['missionConcluded']
      assert_equal 1, @fired.size, 'one completion, one hook call'
    end

    test 'a plain status change to completed fires the hook exactly once' do
      @game.update!(status: 'completed', completed_at: Time.current)

      assert_equal [@game.id], @fired
    end

    test 'a conclusion stamp without a status change fires the hook exactly once' do
      @game.update!(mission_concluded_at: Time.current)

      assert_equal [@game.id], @fired
    end

    test 'a task-progress change fires the hook exactly once' do
      @game.update!(tasks_completed: @game.tasks_completed.to_i + 1)

      assert_equal [@game.id], @fired
    end

    test 'unrelated saves and abandonment do not fire the hook' do
      @game.update!(score: 50)
      @game.update!(status: 'abandoned')

      assert_empty @fired
    end
  end
end
