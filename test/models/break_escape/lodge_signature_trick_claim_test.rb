# frozen_string_literal: true

require 'test_helper'

# Signature tricks (Hargreaves, Quayle): the show-me ask (B cell) and the trick (W cell) are exclusive. Once the
# player has taken one, successfully or not, the server refuses a claim by talk on the other cell.
module BreakEscape
  class LodgeSignatureTrickClaimTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')

    SUSPECTS = {
      'hargreaves' => { npc: 'ded_l_hargreaves', b: 'lodge_hargreaves_b', w: 'lodge_hargreaves_w' },
      'quayle' => { npc: 'ded_l_quayle', b: 'lodge_quayle_b', w: 'lodge_quayle_w' }
    }.freeze

    def claim_ok?(fact, npc, globals)
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      game = Game.new(scenario_data: data, player_state: { 'encounteredNPCs' => [npc], 'globalVariables' => globals })
      game.deal_deduction_case!(seed: 1)
      game.send(:deduction_claim_ok?, fact, 'npc', npc)
    end

    SUSPECTS.each do |s, c|
      test "#{s}: both talk claims are open before either option is taken" do
        assert claim_ok?(c[:b], c[:npc], {})
        assert claim_ok?(c[:w], c[:npc], {})
      end

      test "#{s}: a successful or refused show-me closes the trick claim and leaves its own" do
        assert_not claim_ok?(c[:w], c[:npc], "#{s}_show_won" => true)
        assert_not claim_ok?(c[:w], c[:npc], "ded_l_#{s}_show_refused" => true)
        assert claim_ok?(c[:b], c[:npc], "#{s}_show_won" => true)
      end

      test "#{s}: a successful or failed trick closes the show-me claim and leaves its own" do
        assert_not claim_ok?(c[:b], c[:npc], "#{s}_trick_won" => true)
        assert_not claim_ok?(c[:b], c[:npc], "#{s}_trick_done" => true)
        assert claim_ok?(c[:w], c[:npc], "#{s}_trick_won" => true)
      end

      test "#{s}: a Cold suspect closes both talk claims" do
        assert_not claim_ok?(c[:b], c[:npc], "ded_l_#{s}_cold" => true)
        assert_not claim_ok?(c[:w], c[:npc], "ded_l_#{s}_cold" => true)
      end
    end
  end
end
