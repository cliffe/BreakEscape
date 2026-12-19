# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/helpdesk_route_scenario'

module BreakEscape
  # A helpdesk's onFailGlobal through the real routes: PUT /sync_state loads the narrow row (no
  # scenario_data column), so the protection there rests on the serverHelpdeskBurnGlobals memo in
  # player_state. The memo is seeded at creation, read on sync, and never sent back.
  class SyncHelpdeskBurnGlobalsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    HS = HelpdeskRouteScenario
    T0 = Time.zone.at(1_800_000_000)
    BURN = 'it_desk_burned'

    def scenario
      data = HS.scenario('maxTries' => 2, 'onFailGlobal' => BURN)
      data['globalVariables'] = (data['globalVariables'] || {}).merge('plain_flag' => false, BURN => false)
      data
    end

    setup do
      travel_to T0
      build_network_game({ 'encounteredNPCs' => %w[ria sam lena ian] }, scenario)
    end

    teardown { travel_back }

    def state
      @game.reload.player_state
    end

    def ask(fields = {})
      body = { desk_id: 'it_desk', username: 'sokafor', what: 'password', answers: HS::WRONG }.merge(fields)
      post game_path('helpdesk/request'), params: body, as: :json
    end

    def burn!
      2.times { ask }
      assert_response :unprocessable_entity
      assert_equal true, state['globalVariables'][BURN], 'the second wrong answer burns the desk'
    end

    test 'the memo is stored at creation, and a sync neither grows nor resends it' do
      assert_equal [BURN], state['serverHelpdeskBurnGlobals']
      3.times { sync_globals('plain_flag' => true) }
      assert_equal [BURN], state['serverHelpdeskBurnGlobals']
      assert_not_includes sync_globals('plain_flag' => true).to_json, 'serverHelpdeskBurnGlobals'
      # a client-sent copy is ignored
      put game_path('sync_state'), params: { serverHelpdeskBurnGlobals: [], globalVariables: {} }, as: :json
      assert_equal [BURN], state['serverHelpdeskBurnGlobals']
    end

    test 'sync_state cannot pre-set the global on a fresh game' do
      sync_globals(BURN => true, 'plain_flag' => true)
      assert_response :success, response.body
      assert_not_equal true, state['globalVariables'][BURN]
      assert_equal true, state['globalVariables']['plain_flag'], 'an ordinary global still syncs'
      ask(answers: HS::RIGHT_SAM)
      assert_response :success, response.body
      assert_equal true, response.parsed_body['granted'], 'the desk still serves'
    end

    test 'sync_state cannot clear or delete the global after a burn, and the desk stays shut' do
      burn!
      [false, nil].each do |value|
        sync_globals(BURN => value, 'plain_flag' => true)
        assert_response :success, response.body
        assert_equal true, state['globalVariables'][BURN], "a client sending #{value.inspect} must not clear the burn"
        ask(answers: HS::RIGHT_SAM)
        assert_response :unprocessable_entity
        assert_equal 'unavailable', response.parsed_body['reason']
      end
      assert_not state['accountResets']&.dig('sam', 'password')
    end

    test 'the burn is protected only by the memo: without it the narrow row would let the clear through' do
      burn!
      assert_equal [BURN], state['serverHelpdeskBurnGlobals']
      # Drop the memo the way a game created by a path that never seeded it would lack it. The
      # narrow row cannot rebuild it, so this proves the memo is what stands between a sync and the global.
      @game.reload
      @game.player_state.delete('serverHelpdeskBurnGlobals')
      @game.save!
      sync_globals(BURN => false)
      assert_equal false, state['globalVariables'][BURN], 'with no memo the narrow row cannot protect the global'
      # a scenario load re-memoises (the migration path), after which the protection is back
      get game_path('scenario'), as: :json
      assert_equal [BURN], state['serverHelpdeskBurnGlobals']
      @game.player_state['globalVariables'][BURN] = true
      @game.save!
      sync_globals(BURN => false)
      assert_equal true, state['globalVariables'][BURN]
    end

    test 'a game stored without the memo is memoised on its next scenario load' do
      @game.player_state.delete('serverHelpdeskBurnGlobals')
      @game.save!
      get game_path('scenario'), as: :json
      assert_equal [BURN], state['serverHelpdeskBurnGlobals']
    end

    test 'a scenario with no onFailGlobal stores no memo' do
      build_network_game({}, HS.scenario)
      assert_not state.key?('serverHelpdeskBurnGlobals')
      sync_globals('plain_flag' => true)
      assert_response :success
    end
  end
end
