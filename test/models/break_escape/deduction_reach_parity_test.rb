# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Mistakes-cost slice I: the board's "out of reach" is the client's reading of the same route closure the server
# applies in deduction_claim_ok?. test/fixtures/files/reach_parity.json holds cells and cases; the node test
# (test/js/social-deduction-board-casebook-model.test.mjs) checks the model's count against the fixture's list, and
# this test checks the server's reading of every cell against the same list, so the two cannot drift apart.
module BreakEscape
  class DeductionReachParityTest < ActiveSupport::TestCase
    def fixture
      @fixture ||= JSON.parse(File.read(File.expand_path('../../fixtures/files/reach_parity.json', __dir__)))
    end

    def game_with(globals)
      s = DeductionCaseScenario.scenario.deep_dup
      s['social']['intelFacts'].merge!(fixture['intelFacts'])
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:test_user),
                                   scenario: s, state: { 'globalVariables' => globals, 'encounteredNPCs' => ['witness'] })
    end

    # The server's reading: no route of the cell passes the claim check once everything else is satisfied.
    def server_closed?(game, fact)
      routes = fixture['intelFacts'][fact]['deduction']['routes']
      routes.none? { |r| game.send(:deduction_claim_ok?, fact, r['via'], r['id']) }
    end

    test 'the server closes exactly the cells the fixture lists as out of reach' do
      fixture['cases'].each do |c|
        game = game_with(c['globals'])
        closed = fixture['intelFacts'].keys.select { |f| server_closed?(game, f) }
        assert_equal c['outOfReach'].sort, closed.sort, c['name']
      end
    end

    # The browser never holds an unearned cell's routes, so the skeleton carries each all-closable cell's gate names
    # and the client reads them against live globals. That reading must give the same list.
    test 'the skeleton gates, read against the globals, give the same out-of-reach list' do
      game = game_with({})
      gates = fixture['intelFacts'].transform_values { |f| game.send(:skeleton_gates, f['deduction']) }
      fixture['cases'].each do |c|
        out = gates.select { |_f, lists| lists&.all? { |l| l.any? { |n| c['globals'][n] == true } } }.keys
        assert_equal c['outOfReach'].sort, out.sort, c['name']
      end
    end

    test 'a cell with an always-open route sends no gates' do
      game = game_with({})
      assert_nil game.send(:skeleton_gates, { 'routes' => [{ 'via' => 'trigger', 'closedBy' => 'g1' }, { 'via' => 'object' }] })
      assert_nil game.send(:skeleton_gates, { 'routes' => [] })
      assert_equal [%w[g1], %w[g2 g3]], game.send(:skeleton_gates, { 'routes' => [{ 'closedBy' => 'g1' }, { 'closedBy' => %w[g2 g3] }] })
    end

    # Slice I R1 (M2): the debrief's reach line reads one fact id the server wrote with the verdict, so a clue the call's own
    # consequences faded afterwards is never blamed on the call, and a verdict that is not a call (kind none) records nothing.
    def verdict_game(globals)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:test_user),
                                   scenario: DeductionCaseScenario.scenario.deep_dup, state: { 'globalVariables' => globals })
    end

    test 'a call made while a settling cell was closed records that cell, one scalar' do
      game = verdict_game('gate_closed' => true)
      game.send(:store_deduction_verdict!, 'ded_b', 'guilty', 'accuse')
      rec = game.deduction_record['verdicts']['ded_b']
      assert_includes rec['settling'], 'c_b_closed'
      assert_equal 'c_b_closed', rec['outOfReach']
    end

    test 'a call made while every settling cell was in reach records nothing' do
      game = verdict_game({})
      game.send(:store_deduction_verdict!, 'ded_b', 'guilty', 'accuse')
      assert_not game.deduction_record['verdicts']['ded_b'].key?('outOfReach')
    end

    test 'no call (kind none) records no reach, and a cell faded after the call is not recorded' do
      game = verdict_game('gate_closed' => true)
      game.send(:store_deduction_verdict!, 'ded_b', 'clear', 'none')
      assert_not game.deduction_record['verdicts']['ded_b'].key?('outOfReach')
      game2 = verdict_game({})
      game2.send(:store_deduction_verdict!, 'ded_b', 'guilty', 'accuse')
      game2.player_state['globalVariables']['deduction_faded_c_b_office'] = true
      assert_not game2.deduction_record['verdicts']['ded_b'].key?('outOfReach'), 'the snapshot is written once, at the call'
    end

    test 'the skeleton gates are deduplicated and sorted, so they do not count routes' do
      game = game_with({})
      gates = game.send(:skeleton_gates, { 'routes' => [{ 'closedBy' => %w[g3 g2 g2] }, { 'closedBy' => 'g1' }, { 'closedBy' => %w[g2 g3] }] })
      assert_equal [%w[g1], %w[g2 g3]], gates
    end
  end
end
