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

    # MCI B R2 (M1): debriefText states the answer, so it reaches the browser only with the reveal.
    LIE_LINE = 'Ded A told you ded_b had the motive. He did not.'

    def with_debrief_text
      s = with_hearsay
      s['social']['intelFacts'][HEARSAY_ID]['debriefText'] = LIE_LINE
      s
    end

    test 'the bootstrap carries no debriefText and no truth flag on hearsay, even once the item is earned' do
      game = create(with_debrief_text)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [HEARSAY_ID] }
      game.player_state['globalVariables'] = { "se_intel_#{HEARSAY_ID}" => true }
      body = game.filtered_scenario_for_bootstrap
      facts = body['social']['intelFacts']
      assert facts.key?(HEARSAY_ID), 'hearsay reaches the client'
      assert_not facts[HEARSAY_ID].key?('debriefText')
      %w[false truth lie true correct].each { |k| assert_not facts[HEARSAY_ID].key?(k), "no #{k} flag" }
      assert_not_includes body.to_json, LIE_LINE
      assert_not game.deduction_bootstrap_keys.key?('deductionReveal'), 'no reveal before disclosure'
      assert_not_includes game.deduction_bootstrap_keys.to_json, LIE_LINE
    end

    test 'earned_fact_entries strips debriefText' do
      game = create(with_debrief_text)
      game.player_state['earnedFacts'] = [HEARSAY_ID]
      entries = game.earned_fact_entries([HEARSAY_ID])
      assert entries.key?(HEARSAY_ID) && !entries[HEARSAY_ID].key?('debriefText')
    end

    test 'the reveal ships the debrief line once the case is disclosed, in hearsayLines' do
      game = create(with_debrief_text)
      rec = game.send(:deduction_record!)
      rec['disclosed'] = true
      rec['closed'] = true
      reveal = game.deduction_reveal
      assert_equal({ HEARSAY_ID => LIE_LINE }, reveal['hearsayLines'])
      assert_not reveal['facts'].key?(HEARSAY_ID), 'the line is not smuggled in a cell entry'
      assert_equal LIE_LINE, game.deduction_bootstrap_keys['deductionReveal']['hearsayLines'][HEARSAY_ID]
    end

    # MCI B R3 (m2): a feed post can name a hearsay fact (post['fact']); the entry that ships with the post must not
    # carry debriefText (social_feed.rb feed_answer).
    test 'a feed post naming a hearsay fact ships its entry without debriefText' do
      scenario = with_debrief_text
      npc = { 'id' => 'feed_poster', 'displayName' => 'Poster', 'npcType' => 'person',
              'feed' => { 'site' => 'friendface', 'person' => 'poster',
                          'posts' => [{ 'id' => 'p1', 'text' => 'Ded A says ded_b had the motive.', 'fact' => HEARSAY_ID }] } }
      scenario['rooms'].values.first['npcs'] = Array(scenario['rooms'].values.first['npcs']) + [npc]
      game = create(scenario)
      answer = game.send(:feed_answer, npc, 'p1', 0, seq: 1)
      assert_equal HEARSAY_ID, answer.dig('fact', 'id'), 'the post carries the hearsay entry'
      entry = answer.dig('fact', 'entry')
      assert_equal 'A says: B had the motive', entry['label']
      assert_not entry.key?('debriefText'), 'debriefText stays server-side'
      assert_not_includes answer.to_json, LIE_LINE
    end

    # MCI B R3 (m2): a case that is closed with its retry still due is not disclosed, so no reveal travels.
    test 'a case closed with a retry due is not disclosed: no reveal and no hearsayLines' do
      game = create(with_debrief_text)
      rec = game.send(:deduction_record!)
      rec['closed'] = true
      rec['retry'] = 'due'
      rec.delete('disclosed')
      assert_nil game.deduction_reveal
      keys = game.deduction_bootstrap_keys
      assert_not keys.key?('deductionReveal')
      assert_not_includes keys.to_json, 'hearsayLines'
      assert_not_includes keys.to_json, LIE_LINE
    end
  end
end
