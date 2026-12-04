require 'test_helper'

# on_game_complete must fire exactly once for each real save that finishes a
# game (status completed or conclusion stamped), whichever column set that save
# carries. Task progress alone does not fire it: on_task_complete owns that.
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
      }, {
        'aimId' => 'side', 'title' => 'Side', 'status' => 'active',
        'tasks' => [
          { 'taskId' => 'side_task', 'title' => 'Side', 'type' => 'custom', 'status' => 'active' },
          { 'taskId' => 'skip_me', 'title' => 'Skip', 'type' => 'custom', 'status' => 'active' },
          { 'taskId' => 'flag_task', 'title' => 'Flag', 'type' => 'submit_flags', 'status' => 'active',
            'targetFlags' => ['flag{ogc}'] }
        ]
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
      @task_fired = []
      fired = @fired
      task_fired = @task_fired
      @saved_hooks = [BreakEscape.configuration.on_game_complete, BreakEscape.configuration.on_task_complete]
      BreakEscape.configuration.on_game_complete = ->(game) { fired << game.id }
      BreakEscape.configuration.on_task_complete = ->(game) { task_fired << game.id }
      @game = Game.create!(mission: @mission, player: @owner,
                           scenario_data: SCENARIO.deep_dup, player_state: PLAYER_STATE.deep_dup)
      @fired.clear # creation is not a completion
    end

    teardown do
      BreakEscape.configuration.on_game_complete, BreakEscape.configuration.on_task_complete = @saved_hooks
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

    test 'completing the conclusion task over the request fires on_game_complete once and on_task_complete once' do
      post complete_task_game_url(@game, task_id: 'final_task'), as: :json
      assert_response :success
      assert_equal true, JSON.parse(@response.body)['missionConcluded']
      assert_equal 1, @fired.size, 'one completion, one on_game_complete call'
      assert_equal 1, @task_fired.size, 'the controller fires on_task_complete once'
    end

    test 'completing a non-concluding task fires only on_task_complete' do
      post complete_task_game_url(@game, task_id: 'side_task'), as: :json
      assert_response :success
      assert_empty @fired
      assert_equal 1, @task_fired.size
    end

    test 'skip_task fires only on_task_complete' do
      post skip_task_game_url(@game, task_id: 'skip_me'), as: :json
      assert_response :success
      assert_empty @fired
      assert_equal 1, @task_fired.size
    end

    test 'a flag-completed task does not fire on_game_complete' do
      @game.process_flag_task_completions!(['flag{ogc}'])
      @game.save!

      assert_equal 'completed', @game.player_state.dig('objectivesState', 'tasks', 'flag_task', 'status')
      assert_empty @fired
    end

    test 'reset_player_state! does not fire on_game_complete' do
      @game.update!(tasks_completed: 2, objectives_completed: 1)
      @game.reset_player_state!

      assert_empty @fired
    end

    test 'a plain status change to completed fires the hook exactly once' do
      @game.update!(status: 'completed', completed_at: Time.current)

      assert_equal [@game.id], @fired
    end

    test 'a conclusion stamp without a status change fires the hook exactly once' do
      @game.update!(mission_concluded_at: Time.current)

      assert_equal [@game.id], @fired
    end

    test 'a task-progress-only save does not fire the hook' do
      @game.update!(tasks_completed: @game.tasks_completed.to_i + 1)

      assert_empty @fired
    end

    test 'unrelated saves and abandonment do not fire the hook' do
      @game.update!(score: 50)
      @game.update!(status: 'abandoned')

      assert_empty @fired
    end
  end
end
