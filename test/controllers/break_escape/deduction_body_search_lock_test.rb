require 'test_helper'
require 'timeout'
require_relative '../../support/deduction_case_scenario'

# accusation.searchBody (KO2 item 2): a tap search and a leave-the-room search of one body, sent together, settle it
# once. The lock is the controller's with_game_lock (@game.with_lock reloads the row FOR UPDATE): the second request
# loads the game before the first writes, waits at the lock, then re-reads and answers the stored result. Threads need
# real commits, so this class is not transactional and removes the games it makes.
module BreakEscape
  class DeductionBodySearchLockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    self.use_transactional_tests = false

    PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    VALE = 'ded_pq_vale'.freeze # the cultist in fixture A
    ROSS = 'ded_pq_ross'.freeze # innocent in fixture A
    OLD = 10_000

    # Holds the first settle inside its lock until released, after the game row has been re-read.
    module Pause
      def do_deduction_settle!(params)
        gate = Thread.current[:settle_pause]
        if gate
          Thread.current[:settle_pause] = nil
          gate[:inside].push(true)
          gate[:release].pop
        end
        super
      end
    end

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @games = []
      BreakEscape::Game.prepend(Pause) unless BreakEscape::Game < Pause
    end

    teardown do
      BreakEscape::Game.where(id: @games.map(&:id)).delete_all
    end

    def scenario
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      game = Game.new(scenario_data: data)
      game.deal_deduction_case!(seed: nil, fixture: 'A')
      s = game.scenario_data
      s['social']['deduction']['accusation']['searchBody'] = true
      s
    end

    def accused_and_down(who)
      state = { 'encounteredNPCs' => [VALE, ROSS, 'ded_pq_nkem', 'ded_pq_handler'], 'inventory' => [] }
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: scenario)
      @games << game
      post deduction_accuse_game_url(game), params: { suspect: who }, as: :json
      assert_response :ok
      game.reload.player_state['npcHostility'] = (game.player_state['npcHostility'] || {}).merge(who => { 'ko' => true })
      game.player_state['deduction']['accusations'][who]['at'] -= OLD
      game.save!
      game
    end

    def level(game)
      Game.new(scenario_data: game.scenario_data, player_state: game.reload.player_state).doom_level
    end

    # The tap search goes first and stops inside the lock; the leave search then loads the game (the copy before the
    # tap writes) and must wait at the lock. Returns both [status, body].
    def tap_and_leave(game, who)
      gate = { inside: Queue.new, release: Queue.new }
      first = second = nil
      second_done = Queue.new
      path = deduction_settle_game_path(game)
      tap = Thread.new do
        Thread.current[:settle_pause] = gate
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post path, params: { suspect: who, search: true }, as: :json
          first = [s.response.status, s.response.parsed_body]
        end
      end
      assert Timeout.timeout(10) { gate[:inside].pop }, 'the tap search never reached its lock'
      leave = Thread.new do
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post path, params: { suspect: who, search: true, auto: true }, as: :json
          second = [s.response.status, s.response.parsed_body]
          second_done.push(true)
        end
      end
      sleep 0.7
      assert second_done.empty?, 'the leave search ran while the tap search held the game lock'
      gate[:release].push(true)
      tap.join(15)
      leave.join(15)
      [first, second]
    end

    test 'an innocent searched by a tap and a room leave together: one settle, the tide rises once' do
      game = accused_and_down(ROSS)
      before = level(game)
      first, second = tap_and_leave(game, ROSS)
      assert_equal 200, first[0]
      assert_equal 200, second[0]
      assert first[1]['settled'] && second[1]['settled']
      assert_equal({}, first[1]['facts'])
      assert_equal first[1]['facts'], second[1]['facts'], 'the repeat answers the stored result'
      assert_equal before + 25, level(game), 'the wronged penalty landed once'
      assert_equal %w[settled wronged], game.reload.player_state.dig('deduction', 'accusations', ROSS).values_at('state', 'result')
    end

    test 'a cultist searched by a tap and a room leave together: one settle, four cells once, the tide falls once' do
      game = accused_and_down(VALE)
      before = level(game)
      first, second = tap_and_leave(game, VALE)
      assert_equal [200, 200], [first[0], second[0]]
      assert_equal 4, first[1]['facts'].size
      assert_equal first[1]['facts'].keys.sort, second[1]['facts'].keys.sort
      assert_equal before - 12, level(game), 'the beaten reward landed once'
      earned = Array(game.reload.player_state.dig('deduction', 'earned'))
      assert_equal earned.uniq, earned, 'no cell earned twice'
      assert_equal 4, (earned & %w[pq_vale_w pq_vale_o pq_vale_b pq_vale_m]).size
    end
  end
end
