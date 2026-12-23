require 'test_helper'
require_relative '../../support/network_model_scenario'

module BreakEscape
  # Hearsay deal, the sync side (HSFIX blocker): the engine-set stance ink VARs (each card's saysGlobal, and
  # hearsay_dealt) are never stored from a sync. PUT /sync_state and POST /doom/tick load the narrow
  # SYNC_STATE_COLUMNS row, which has no scenario_data, so the refusal reads the serverHearsayStanceVars memo in
  # player_state (seeded at creation, and on load for a game stored without it). The first version read scenario_data
  # there and every sync answered 500; its test called merge_global_variables! on a fully loaded game, never through
  # the narrow select.
  class SyncHearsayStanceVarsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    LODGE_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    START = 'lodge_foyer'.freeze
    MEMO = EarnedFacts::HEARSAY_STANCE_MEMO_KEY

    def build_lodge
      data = JSON.parse(ScenarioBinding.render(File.read(LODGE_PATH)))
      game = Game.new(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: data,
        player_state: { 'currentRoom' => START, 'unlockedRooms' => [START], 'inventory' => [] }
      )
      game.deal_deduction_case!(seed: 1, fixture: 'A')
      game.prepare_scenario_data!
      game.save!
      @game = game
    end

    def stance_names
      EarnedFacts.hearsay_stance_var_names_in(@game.scenario_data)
    end

    def state
      Game.find(@game.id).player_state
    end

    # Counts every load of the scenario_data column, including a whole-row select of the games table.
    def count_scenario_loads
      count = 0
      sub = ActiveSupport::Notifications.subscribe('sql.active_record') do |*, payload|
        sql = payload[:sql].to_s
        named = sql.include?('"scenario_data"')
        whole_row = sql.include?('"break_escape_games".*') || sql.match?(/\ASELECT\s+\*\s+FROM\s+"break_escape_games"/)
        count += 1 if sql.start_with?('SELECT') && (named || whole_row)
      end
      yield
      count
    ensure
      ActiveSupport::Notifications.unsubscribe(sub) if sub
    end

    test 'a dealt lodge game: the memo is seeded at creation and holds every stance name' do
      build_lodge
      names = stance_names
      assert_operator names.size, :>, 1, 'the lodge cards carry saysGlobal'
      assert_includes names, 'hearsay_dealt'
      assert_equal names.sort, state[MEMO].sort
    end

    test 'a dealt lodge game: a real sync saves ordinary globals, refuses stance names, loads no scenario_data' do
      build_lodge
      names = stance_names
      sent = names.to_h { |n| [n, true] }.merge('lodge_nar_hs_heard' => true)
      loads = count_scenario_loads { sync_globals(sent) }
      assert_response :success, response.body
      assert_equal 0, loads, 'an ordinary sync never loads scenario_data'
      stored = state['globalVariables'] || {}
      assert_equal true, stored['lodge_nar_hs_heard'], 'an ordinary global is saved'
      names.each { |n| refute stored.key?(n), "#{n} is never stored from a sync" }
      # a client-sent copy of the memo is ignored
      put game_path('sync_state'), params: { MEMO => [], globalVariables: {} }, as: :json
      assert_response :success, response.body
      assert_equal names.sort, state[MEMO].sort
    end

    test 'a lodge game stored without the memo syncs (no 500), and its first load writes the memo' do
      build_lodge
      names = stance_names
      @game.player_state.delete(MEMO)
      @game.save!
      sync_globals('lodge_nar_hs_heard' => true)
      assert_response :success, response.body
      assert_equal true, state['globalVariables']['lodge_nar_hs_heard']
      refute state.key?(MEMO), 'the narrow row neither loads scenario_data nor writes the memo'
      get game_path('scenario'), as: :json
      assert_response :success
      assert_equal names.sort, state[MEMO].sort, 'the load writes the memo'
      sync_globals(names.to_h { |n| [n, true] })
      assert_response :success, response.body
      names.each { |n| refute (state['globalVariables'] || {}).key?(n), "#{n} refused once memoised" }
    end

    test 'a dealt lodge game: doom/tick on the narrow row does not fail' do
      build_lodge
      post game_path('doom/tick'), params: {}, as: :json
      assert_includes [200, 204, 404], response.status, response.body
    end

    test 'a plain scenario: no memo, a sync saves globals and loads no scenario_data' do
      scenario = NetworkModelScenario.scenario
      scenario['globalVariables'] = (scenario['globalVariables'] || {}).merge('plain_flag' => false)
      build_network_game({}, scenario)
      refute state.key?(MEMO)
      loads = count_scenario_loads { sync_globals('plain_flag' => true, 'hearsay_dealt' => true) }
      assert_response :success, response.body
      assert_equal 0, loads
      assert_equal true, state['globalVariables']['plain_flag']
      # no hearsay cards: the name means nothing to this game and is stored like any other global
      assert_equal true, state['globalVariables']['hearsay_dealt']
    end
  end
end
