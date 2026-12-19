require 'test_helper'
require 'minitest/mock'
require_relative '../../support/deduction_case_scenario'

# Signature tricks give a cell a second npc route with the same via and id as the show-me route. The claim check
# takes the first route still open, so a refused show-me ask does not shut out the trick route.
module BreakEscape
  class DeductionTwinRouteTest < ActionDispatch::IntegrationTest
    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def twin_facts
      DeductionCaseScenario.intel_facts.merge(
        'c_a_said' => DeductionCaseScenario.intel_facts['c_a_said'].deep_merge(
          'deduction' => { 'routes' => [
            { 'via' => 'npc', 'id' => 'witness', 'closedBy' => ['show_gone'] },
            { 'via' => 'npc', 'id' => 'witness', 'closedBy' => ['trick_gone'] }
          ] }
        )
      )
    end

    def ok?(globals)
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player,
                                          state: { 'encounteredNPCs' => ['witness'], 'globalVariables' => globals })
      BreakEscape::DeductionRoutes.stub(:intel_facts, twin_facts) do
        game.send(:deduction_claim_ok?, 'c_a_said', 'npc', 'witness')
      end
    end

    test 'the second route opens the claim when the first is closed, and both closed refuses it' do
      assert ok?({})
      assert ok?('show_gone' => true)
      assert ok?('trick_gone' => true)
      assert_not ok?('show_gone' => true, 'trick_gone' => true)
    end
  end
end
