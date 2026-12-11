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
  end
end
