require 'test_helper'
require_relative '../../support/network_model_scenario'

module BreakEscape
  # The closing scene record __scene_open through the real sync_state request, whose narrow row has no
  # scenario_data and no mission_concluded_at (SYNC_STATE_COLUMNS). scene_record_test.rb covers the rules on a
  # whole record; a check that read a missing column there answered 500 to every sync while a debrief was open.
  class SceneRecordSyncTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    PATTERN = 'global_variable_changed:mission_done'.freeze
    SCENARIO = {
      'startRoom' => 'office',
      'rooms' => { 'office' => { 'connections' => {}, 'npcs' => [
        { 'id' => 'debrief', 'npcType' => 'person',
          'eventMappings' => [{ 'eventPattern' => PATTERN, 'conversationMode' => 'person-chat', 'onceOnly' => true,
                                'disableClose' => true, 'endingCheck' => true, 'targetKnot' => 'start' }] }
      ] } }
    }.freeze

    setup { build_network_game({}, SCENARIO) }

    def record(changes = {})
      { 'npcId' => 'debrief', 'eventPattern' => PATTERN, 'handlerIndex' => 0, 'at' => 1_766_500_000_000 }.merge(changes)
    end

    def globals
      @game.reload.player_state['globalVariables'] || {}
    end

    test 'a record sent by a sync is stored with the rest of the sync, resent and cleared' do
      sync_globals('__scene_open' => record, 'other' => 1)
      assert_response :success, response.body
      assert_equal record, globals['__scene_open']
      assert_equal 1, globals['other']
      assert_equal SCENARIO['startRoom'], @game.scenario_data['startRoom'], 'the scenario is left as it was'

      sync_globals('__scene_open' => record, 'other' => 2)
      assert_response :success, response.body
      assert_equal record, globals['__scene_open']
      assert_equal 2, globals['other']

      sync_globals('__scene_open' => nil)
      assert_response :success, response.body
      refute globals.key?('__scene_open')
    end

    test 'a refused record answers success and the rest of the sync is stored' do
      sync_globals('__scene_open' => record('npcId' => 'nobody'), 'other' => 3)
      assert_response :success, response.body
      refute globals.key?('__scene_open')
      assert_equal 3, globals['other']
    end

    test 'once the mission is concluded a new record is refused and the sync still succeeds' do
      @game.update!(mission_concluded_at: Time.current)
      sync_globals('__scene_open' => record, 'other' => 4)
      assert_response :success, response.body
      refute globals.key?('__scene_open')
      assert_equal 4, globals['other']
      assert @game.mission_concluded_at.present?
    end

    test 'after a restart of a concluded mission a sync stores a new record' do
      @game.update!(mission_concluded_at: Time.current,
                    player_state: @game.player_state.merge(Game::RUN_RESTARTED_KEY => true))
      sync_globals('__scene_open' => record, 'other' => 5)
      assert_response :success, response.body
      assert_equal record, globals['__scene_open']
      assert_equal 5, globals['other']
    end
  end
end
