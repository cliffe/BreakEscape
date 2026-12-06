require 'test_helper'
require 'timeout'
require_relative '../../support/deduction_case_scenario'

# P10-S2, plan §11.9 "The lock": each new route runs under with_game_lock, so a browser sync_state
# interleaved with it cannot lose either write. Threads need real commits, so this class is not
# transactional and removes the games it makes.
module BreakEscape
  class DeductionLockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    self.use_transactional_tests = false

    # Pauses the route inside its lock, on its first read of the case record, until released.
    module Pause
      def deduction_record!
        gate = Thread.current[:ded_pause]
        if gate
          Thread.current[:ded_pause] = nil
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

    def sg(key, value = true)
      { 'type' => 'set_global', 'key' => key, 'value' => value }
    end

    def case_scenario(verdict_when: 'anytime')
      s = DeductionCaseScenario.scenario.deep_dup
      s['social']['deduction'] = {
        'title' => 'Who', 'suspects' => %w[ded_a ded_b],
        'slots' => [{ 'id' => 'motive', 'label' => 'Motive', 'perSuspect' => 'oneOrMore' }],
        'clues' => { 'clue_motive' => { 'slot' => 'motive', 'label' => 'Motive', 'count' => 1 } },
        'profiles' => [{ 'id' => 'insider', 'label' => 'Insider', 'text' => 'Has a motive.', 'rule' => { 'has' => 'clue_motive' } }],
        'verdicts' => { 'allowed' => %w[accuse report trust ko final], 'when' => verdict_when, 'reveal' => 'end' },
        'stakes' => { 'retry' => 1, 'onWrongGuilty' => [sg('wrong_x')], 'onClose' => [sg('closed_x')] },
        'favours' => { 'ded_b' => { 'reward' => [sg('b_helped')], 'onBackfire' => [sg('b_backfired')] } }
      }
      s
    end

    def new_game(state = {}, verdict_when: 'anytime')
      g = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: case_scenario(verdict_when: verdict_when))
      @games << g
      g
    end

    # Runs the route in a thread that stops inside its lock, sends a sync_state from a second thread,
    # checks that sync waits, releases the route, and returns both answers.
    def interleave(game, route_path, route_params)
      gate = { inside: Queue.new, release: Queue.new }
      route_status = sync_status = nil
      sync_done = Queue.new
      route = Thread.new do
        Thread.current[:ded_pause] = gate
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post route_path, params: route_params, as: :json
          route_status = s.response.status
        end
      end
      assert Timeout.timeout(10) { gate[:inside].pop }, 'the route never reached its lock'
      sync = Thread.new do
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.put sync_state_game_path(game), params: { globalVariables: { 'sync_marker' => 1 }, notes: [] }, as: :json
          sync_status = s.response.status
          sync_done.push(true)
        end
      end
      sleep 0.7
      assert sync_done.empty?, 'sync_state ran while the route held the game lock'
      gate[:release].push(true)
      route.join(15)
      sync.join(15)
      [route_status, sync_status]
    end

    def assert_both_kept(game, route_status, sync_status, key)
      assert_equal 200, route_status
      assert_equal 200, sync_status
      g = game.reload.player_state['globalVariables']
      assert_equal 1, g['sync_marker'], 'the sync write was lost'
      assert g.key?(key), "the route's write #{key} was lost"
    end

    test 'verdict and sync_state interleaved: both writes kept' do
      game = new_game
      r, s = interleave(game, deduction_verdict_game_path(game), { suspect: 'ded_b', value: 'guilty', kind: 'accuse' })
      assert_both_kept(game, r, s, 'deduction_verdict_ded_b')
      assert_equal 'guilty', game.player_state['globalVariables']['deduction_verdict_ded_b']
    end

    test 'close and sync_state interleaved: both writes kept' do
      game = new_game({}, verdict_when: 'final')
      r, s = interleave(game, deduction_close_game_path(game), { verdicts: [{ suspect: 'ded_a', value: 'guilty' }] })
      assert_both_kept(game, r, s, 'deduction_closed')
    end

    test 'retry and sync_state interleaved: both writes kept' do
      game = new_game({}, verdict_when: 'final')
      post deduction_close_game_url(game), params: { verdicts: [{ suspect: 'ded_a', value: 'clear' }, { suspect: 'ded_b', value: 'guilty' }] }, as: :json
      assert_equal 'due', response.parsed_body['retry']
      r, s = interleave(game, deduction_retry_game_path(game), { choice: 'retry' })
      assert_both_kept(game, r, s, 'deduction_verdict_ded_b')
      assert_equal '', game.player_state['globalVariables']['deduction_verdict_ded_b']
    end

    test 'favour and sync_state interleaved: both writes kept' do
      game = new_game({ 'encounteredNPCs' => %w[ded_b] }) # R1-S1: a favour needs the suspect met
      r, s = interleave(game, deduction_favour_game_path(game), { suspect: 'ded_b' })
      assert_both_kept(game, r, s, 'b_helped')
    end
  end
end
