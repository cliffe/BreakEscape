# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/network_ops_scenario'

module BreakEscape
  # Earned facts wait for the read; a game saved before that keeps what it already had. The bootstrap
  # (GET /scenario) stamps `feedReadLegacy` once from the served facts, takes no lock after that, and
  # the key never leaves the server. Uses scenarios/test_ops_crack (Dana's post earns `dana_town`).
  class FeedReadLegacyBootstrapTest < ActionDispatch::IntegrationTest
    include NetworkOpsRequests

    PATH = Engine.root.join('scenarios/test_ops_crack/scenario.json.erb')
    SERVED = { 'dana' => { 'shown' => %w[dana_post], 'at' => 1 } }.freeze

    def scenario
      JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    def build(extra = {})
      build_network_game({ 'unlockedRooms' => %w[lobby bay store], 'encounteredNPCs' => %w[dana] }.merge(extra), scenario)
    end

    def served_state
      post_id = scenario['rooms'].values.flat_map { |r| Array(r['npcs']) }.find { |n| n['id'] == 'dana' }.dig('feed', 'posts', 0, 'id')
      { 'dana' => { 'shown' => [post_id], 'at' => 1 } }
    end

    def old_game
      build('feedRevealed' => served_state).tap do |game|
        game.player_state.delete('feedReadLegacy')
        game.save!
      end
    end

    def sql_during
      seen = []
      sub = ActiveSupport::Notifications.subscribe('sql.active_record') { |*, payload| seen << payload[:sql] }
      yield
      seen
    ensure
      ActiveSupport::Notifications.unsubscribe(sub)
    end

    test 'a new game starts with an empty legacy list' do
      assert_equal [], build.player_state['feedReadLegacy']
    end

    test 'a restart gives an empty list, not the served facts' do
      game = build('feedRevealed' => served_state)
      game.reset_player_state!
      assert_equal [], game.player_state['feedReadLegacy']
    end

    test 'an old game is stamped with its served facts on the next GET /scenario, then never written again' do
      game = old_game
      assert_not game.reload.player_state.key?('feedReadLegacy')
      assert_equal %w[dana_town], game.earned_fact_ids, 'before the stamp the reader keeps every served fact'

      get game_path('scenario'), as: :json
      assert_response :success, response.body
      assert_equal %w[dana_town], game.reload.player_state['feedReadLegacy']
      assert_equal %w[dana_town], game.earned_fact_ids

      sql = sql_during { get game_path('scenario'), as: :json }
      assert_response :success
      assert_empty sql.grep(/FOR UPDATE/i), 'a stamped game takes no row lock'
      assert_empty sql.grep(/\A\s*UPDATE/i), 'and writes nothing'
    end

    test 'a game that has not been bootstrapped keeps its served chip; a new game does not' do
      assert_equal %w[dana_town], old_game.earned_fact_ids
      fresh = build('feedRevealed' => served_state)
      assert_equal [], fresh.earned_fact_ids
    end

    test 'the legacy key is in no bootstrap body and no sync answer' do
      old_game
      get game_path('scenario'), as: :json
      assert_not_includes response.body, 'feedReadLegacy'
      put game_path('sync_state'), params: { globalVariables: { 'x_flag' => true } }, as: :json
      assert_response :success
      assert_not_includes response.body, 'feedReadLegacy'
      get game_path('keyring'), as: :json
      assert_not_includes response.body, 'feedReadLegacy'
    end

    test 'a sync body cannot write the legacy list' do
      game = build('feedRevealed' => served_state)
      put game_path('sync_state'), params: { playerState: { 'feedReadLegacy' => %w[dana_town] }, feedReadLegacy: %w[dana_town] }, as: :json
      assert_equal [], game.reload.player_state['feedReadLegacy']
      assert_equal [], game.earned_fact_ids
    end
  end
end
