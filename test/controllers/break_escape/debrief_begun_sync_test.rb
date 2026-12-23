require 'test_helper'
require_relative '../../support/network_model_scenario'

module BreakEscape
  # The saved global __debrief_begun (scenario timers freeze once the final debrief has begun) through the real
  # sync_state request and the load of the game. No scenario declares it: the server keeps it like any other
  # undeclared global, and the client clears it by sending null.
  class DebriefBegunSyncTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    KEY = '__debrief_begun'.freeze
    VALUE = 'debrief-chat@1766500000000'.freeze
    SCENARIO = {
      'startRoom' => 'office',
      'rooms' => { 'office' => { 'connections' => {} } }
    }.freeze

    setup { build_network_game({}, SCENARIO) }

    def globals(game = @game)
      game.reload.player_state['globalVariables'] || {}
    end

    def loaded_globals
      bootstrap = bootstrap_scenario
      assert_response :success, response.body
      bootstrap['savedGlobalVariables'] || {}
    end

    def begin_debrief
      sync_globals(KEY => VALUE, '__ending_committed' => true, 'other' => 1)
      assert_response :success, response.body
      assert_equal VALUE, globals[KEY]
    end

    test 'a sync stores it and loading the game again gets it back' do
      begin_debrief
      assert_equal 1, globals['other']
      assert_equal VALUE, loaded_globals[KEY]

      sync_globals('other' => 2)
      assert_response :success, response.body
      assert_equal VALUE, loaded_globals[KEY], 'a later sync without it leaves it there'
    end

    test 'a null from the client clears it, as for a refused ending or a backed-out debrief' do
      begin_debrief
      sync_globals(KEY => nil)
      assert_response :success, response.body
      refute globals.key?(KEY)
      refute loaded_globals.key?(KEY)
      assert_equal 1, globals['other']
    end

    test 'a concluded game still stores and returns it' do
      @game.update!(mission_concluded_at: Time.current)
      sync_globals(KEY => VALUE)
      assert_response :success, response.body
      assert_equal VALUE, loaded_globals[KEY]
    end

    test 'Restart drops it' do
      begin_debrief
      post game_path('reset'), as: :json
      assert_response :success, response.body
      refute globals.key?(KEY)
      refute loaded_globals.key?(KEY)
    end

    test 'Restart of a concluded mission drops it' do
      begin_debrief
      @game.reload.update!(mission_concluded_at: Time.current)
      post game_path('reset'), as: :json
      assert_response :success, response.body
      refute loaded_globals.key?(KEY)
    end

    test 'Start over makes a new game without it' do
      begin_debrief
      post game_path('new_session'), as: :json
      assert_response :success, response.body
      fresh = Game.where(player: @game.player, mission: @game.mission).order(:id).last
      refute_equal @game.id, fresh.id
      refute globals(fresh).key?(KEY)
      @game = fresh
      refute loaded_globals.key?(KEY)
    end

    test 'a save made before the freeze existed loads with no such global and a sync adds none' do
      build_network_game({ 'globalVariables' => { '__ending_committed' => true, 'other' => 7 } }, SCENARIO)
      loaded = loaded_globals
      assert_equal 7, loaded['other']
      assert_equal true, loaded['__ending_committed']
      refute loaded.key?(KEY)

      sync_globals('other' => 8)
      assert_response :success, response.body
      refute globals.key?(KEY)
    end
  end
end
