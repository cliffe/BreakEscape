# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/network_model_scenario'

module BreakEscape
  # Aim-level "scored": false is read from the server's scenario_data only: a sync carrying the key for an
  # aim or a task, in any section the browser sends, changes no total, no counter and no stored scenario.
  class AimScoredSyncTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    setup { build_network_game }

    test 'a browser-sent scored: false for an aim or task changes nothing' do
      objectives = @game.scenario_data['objectives']
      aim = objectives.first
      task = aim['tasks'].first
      totals = [@game.total_aims, @game.total_tasks]
      forged = objectives.map { |a| a.merge('scored' => false, 'tasks' => a['tasks'].map { |t| t.merge('scored' => false) }) }
      body = {
        'objectives' => forged,
        'scenario' => { 'objectives' => forged },
        'objectivesState' => { 'aims' => { aim['aimId'] => { 'status' => 'active', 'scored' => false } },
                               'tasks' => { task['taskId'] => { 'status' => 'active', 'scored' => false } } },
        'globalVariables' => { 'scored' => false }
      }
      put game_path('sync_state'), params: body.to_json, headers: { 'CONTENT_TYPE' => 'application/json' }
      assert_response :success
      @game.reload
      assert_equal totals, [@game.total_aims, @game.total_tasks]
      assert_equal objectives, @game.scenario_data['objectives']
      assert(@game.scenario_data['objectives'].none? { |a| a.key?('scored') })
      assert_equal({ done: 0, total: totals[0] }, @game.score_breakdown[:aims])

      # The forged key in the synced state doesn't stop the aim counting when it completes
      completed = @game.objectives_completed
      # unlock_object tasks are checked against server state even when trusted: record the plant and the sign-in
      @game.update!(player_state: @game.player_state.merge('gainedFootholds' => ['comms_port'], 'signedInPcs' => ['lena_pc']))
      aim['tasks'].each { |t| assert @game.complete_task!(t['taskId'], {}, trusted: true)[:success], "#{t['taskId']} completes" }
      @game.reload
      assert_equal completed + 1, @game.objectives_completed
      assert_equal 1, @game.score_breakdown[:aims][:done]
    end
  end
end
