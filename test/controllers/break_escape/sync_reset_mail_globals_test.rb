require 'test_helper'
require_relative '../../support/network_model_scenario'

module BreakEscape
  # Personal quests slice 2: PUT /sync_state on the narrow row (no scenario_data column) must still
  # treat a reset-opened found mailbox's global as server-owned. The list is memoised into
  # player_state at creation (serverResetMailGlobals), read from there on sync, and never sent back.
  class SyncResetMailGlobalsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    MAIL_GLOBAL = 'acct_reset_mail'.freeze

    def scenario
      data = NetworkModelScenario.scenario.deep_dup
      data['globalVariables'] = (data['globalVariables'] || {}).merge('plain_flag' => false, MAIL_GLOBAL => false)
      data['social'] = (data['social'] || {}).merge(
        'mailClient' => { 'accounts' => [
          { 'id' => 'found_box', 'kind' => 'found', 'mailbox' => 'found',
            'unlockedBy' => MAIL_GLOBAL, 'unlockedByReset' => 'sam' }
        ] }
      )
      data
    end

    def state
      @game.reload.player_state
    end

    test 'PUT /sync_state answers 200 for a scenario with globalVariables and a reset-opened mailbox' do
      build_network_game({}, scenario)
      body = sync_globals('plain_flag' => true)
      assert_response :success, response.body
      assert_equal true, state['globalVariables']['plain_flag'], 'an ordinary global still syncs'
      assert_kind_of Hash, body
    end

    test 'a client cannot write the reset-mail global through sync_state' do
      build_network_game({}, scenario)
      sync_globals(MAIL_GLOBAL => true, 'plain_flag' => true)
      assert_response :success, response.body
      assert_not_equal true, state['globalVariables'][MAIL_GLOBAL], 'the reset-opened mailbox global is server-owned'
      assert_equal true, state['globalVariables']['plain_flag']
    end

    test 'the list is memoised once at creation and a sync neither grows nor resends it' do
      build_network_game({}, scenario)
      assert_equal [MAIL_GLOBAL], state['serverResetMailGlobals']
      before = state['serverResetMailGlobals']
      3.times { sync_globals('plain_flag' => true) }
      assert_equal before, state['serverResetMailGlobals']
      body = sync_globals('plain_flag' => true)
      assert_not_includes body.to_json, 'serverResetMailGlobals'
      # A client-sent copy is ignored too.
      put game_path('sync_state'), params: { serverResetMailGlobals: [], globalVariables: {} }, as: :json
      assert_equal before, state['serverResetMailGlobals']
    end

    test 'a scenario with no reset-opened mailbox stores no memo' do
      build_network_game({}, NetworkModelScenario.scenario)
      assert_not state.key?('serverResetMailGlobals')
      sync_globals('plain_flag' => true)
      assert_response :success
    end

    test 'a game stored without the memo is memoised on its next scenario load' do
      build_network_game({}, scenario)
      @game.player_state.delete('serverResetMailGlobals')
      @game.save!
      get game_path('scenario'), as: :json
      assert_equal [MAIL_GLOBAL], state['serverResetMailGlobals']
    end
  end
end
