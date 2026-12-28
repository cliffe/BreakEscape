# frozen_string_literal: true

require 'test_helper'

# EH1 S8A: the lodge's rite seal is given by the first innocent member hand-in (deduction.gate is 1), never by a
# cultist's hand-in or by none. The count is the server's (DeductionQuests#deduction_write_gate_globals!).
module BreakEscape
  class LodgeSealGateTest < ActiveSupport::TestCase
    def lodge_game(seed)
      data = JSON.parse(ScenarioBinding.render(File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))))
      game = Game.new(scenario_data: data, player_state: {})
      assert game.deal_topic_clues!(seed: seed), "seed #{seed}: eh_lodge is dealt"
      game
    end

    def hand_in(game, members)
      game.send(:deduction_record!)['quests'] = members
      game.send(:deduction_write_gate_globals!)
      game.player_state['globalVariables']
    end

    def split(game)
      truth = game.send(:deduction_truth)
      game.send(:deduction_suspects).partition { |s| truth.dig(s, 'status') == DeductionEval::GUILTY }
    end

    test 'the lodge gate is one innocent hand-in' do
      assert_equal 1, lodge_game(5).send(:deduction_config)['gate']
    end

    test 'nothing handed in gives no seal, one innocent hand-in gives it, a cultist hand-in does not' do
      (1..6).each do |seed|
        game = lodge_game(seed)
        guilty, innocent = split(game)
        g = hand_in(game, [])
        assert_equal 0, g['pq_gate_count'], "seed #{seed}"
        assert_nil g['pq_seal'], "seed #{seed}: no seal before a hand-in"
        g = hand_in(game, [guilty.first])
        assert_equal 0, g['pq_gate_count'], "seed #{seed}: a cultist hand-in is not an innocent one"
        assert_nil g['pq_seal'], "seed #{seed}: a cultist hand-in gives no seal"
        g = hand_in(game, [innocent.first])
        assert_equal 1, g['pq_gate_count'], "seed #{seed}"
        assert_equal true, g['pq_seal'], "seed #{seed}: one innocent hand-in gives the seal"
      end
    end

    test 'hand-ins add up: a cultist then an innocent seals, a second innocent keeps the seal, any innocent counts' do
      (1..6).each do |seed|
        game = lodge_game(seed)
        guilty, innocent = split(game)
        g = hand_in(game, [guilty.first, innocent.first])
        assert_equal 1, g['pq_gate_count'], "seed #{seed}: only the innocent counts"
        assert_equal true, g['pq_seal'], "seed #{seed}: a cultist then an innocent gives the seal"
        if innocent.size > 1
          g = hand_in(game, innocent.first(2))
          assert_equal 2, g['pq_gate_count'], "seed #{seed}"
          assert_equal true, g['pq_seal'], "seed #{seed}: a second innocent keeps the seal"
        end
        innocent.each do |member|
          g = hand_in(lodge_game(seed), [member])
          assert_equal true, g['pq_seal'], "seed #{seed}: #{member} alone gives the seal"
        end
      end
    end
  end
end
