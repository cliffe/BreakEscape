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
  end
end
