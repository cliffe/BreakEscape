require 'test_helper'
require_relative '../../support/deduction_case_scenario'

module BreakEscape
  # P10: a rightly named cultist stores the profiles the player's own held set met. eh_lodge now takes no verdicts (it is a
  # quests case), so the engine rule is checked on the small deduction case, with accuse allowed and a two-mark profile.
  class LodgeP10ProfilesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    MOTIVE = 'c_a_motive'
    MEANS = 'c_a_means'

    def profiles_after_accusing(earned)
      data = DeductionCaseScenario.scenario
      deduction = data['social']['deduction']
      deduction['profiles'] = [{ 'id' => 'insider', 'rule' => { 'all' => [{ 'has' => 'clue_motive' }, { 'has' => 'clue_means' }] } }]
      deduction['suspects'] = %w[ded_a ded_b]
      # No count on the two marks, so the one not held cannot be worked out from how many suspects may have it
      %w[clue_motive clue_means].each { |id| deduction['clues'][id].delete('count') }
      deduction['verdicts'] = { 'allowed' => %w[accuse], 'when' => 'anytime', 'reveal' => 'end' }
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:test_user),
                                          state: { 'deduction' => { 'earned' => earned } }, scenario: data)
      post deduction_verdict_game_url(game), params: { suspect: 'ded_a', value: 'guilty', kind: 'accuse' }, as: :json
      assert_response :success, response.body
      verdict = Game.find(game.id).player_state.dig('deduction', 'verdicts', 'ded_a')
      assert_equal 'right_guilty', verdict['outcome']
      verdict['profiles']
    end

    test 'holding both marks meets the cultist profile' do
      assert_equal %w[insider], profiles_after_accusing([MOTIVE, MEANS])
    end

    test 'holding one mark meets no profile' do
      assert_equal [], profiles_after_accusing([MOTIVE])
    end
  end
end
