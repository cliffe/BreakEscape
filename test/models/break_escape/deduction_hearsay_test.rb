# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Mistakes-cost slice B: hearsay is client-side. A fact with a `hearsay` block and no `deduction` is never a cell,
# so grading, the truth, the claim check and the public view's earned-cell filter behave as if it were not there.
module BreakEscape
  class DeductionHearsayTest < ActiveSupport::TestCase
    HEARSAY_ID = 'c_hs_one'

    def with_hearsay
      s = DeductionCaseScenario.scenario.deep_dup
      s['social']['intelFacts'][HEARSAY_ID] = {
        'text' => 'Ded A says ded_b had the motive.', 'label' => 'A says: B had the motive',
        'subject' => 'ded_b', 'source' => 'ded_a',
        'hearsay' => { 'suspect' => 'ded_b', 'clue' => s['social']['deduction']['clues'].keys.first, 'source' => 'ded_a' }
      }
      s
    end

    def create(scenario)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:test_user), scenario: scenario)
    end

    test 'the evaluator reads no hearsay: cells, truth and every evaluation are unchanged, even holding the item' do
      base = DeductionCaseScenario.scenario
      hs = with_hearsay
      ded = hs['social']['deduction']
      cells = DeductionEval.cells_of(base['social']['deduction'], base['social']['intelFacts'])
      assert_equal cells, DeductionEval.cells_of(ded, hs['social']['intelFacts'])
      assert_not_includes cells.map { |c| c['fact'] || c[:fact] }, HEARSAY_ID
      ids = cells.map { |c| c['fact'] || c[:fact] }
      assert_equal DeductionEval.truth(base['social']['deduction'], base['social']['intelFacts']),
                   DeductionEval.truth(ded, hs['social']['intelFacts'])
      assert_equal DeductionEval.evaluate_all(ids.first(2), base['social']['deduction'], base['social']['intelFacts']),
                   DeductionEval.evaluate_all(ids.first(2) + [HEARSAY_ID], ded, hs['social']['intelFacts'])
    end

    test 'the server refuses a claim on a hearsay fact (no deduction block, no route)' do
      game = create(with_hearsay)
      %w[object trigger npc].each { |via| assert_not game.send(:deduction_claim_ok?, HEARSAY_ID, via, 'anything') }
    end

    test 'the public view keeps hearsay while it withholds unearned cells' do
      game = create(with_hearsay)
      facts = game.filtered_scenario_for_bootstrap['social']['intelFacts']
      assert facts.key?(HEARSAY_ID), 'hearsay reaches the client'
      assert_nil facts[HEARSAY_ID]['deduction']
      (DeductionRoutes.intel_facts(game.scenario_data).keys - [HEARSAY_ID]).each do |id|
        next unless game.scenario_data['social']['intelFacts'][id]['deduction']

        assert_not facts.key?(id), "unearned cell #{id} stays out of the payload"
      end
    end
  end
end
