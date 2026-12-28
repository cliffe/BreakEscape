require 'test_helper'

module BreakEscape
  # Room NPCs (and so any hostile.areaAttack) must reach the client only through the lazy room fetch, never in the
  # bootstrap. Asserted on the live Game#filtered_scenario_for_bootstrap output for eh_lodge, so a future gate or a
  # leaked field fails here. test/js/fixtures/lodge_bootstrap.json is a trimmed one-off shape for the JS test and
  # is not compared with this output, so it never needs regenerating.
  class LodgeBootstrapFixtureTest < ActiveSupport::TestCase
    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)

    def current_bootstrap
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: data)
      game.save(validate: false)
      JSON.parse(JSON.generate(game.filtered_scenario_for_bootstrap))
    end

    # Personal quests slice 7: the lodge is dealt per game, so the served bootstrap is no longer the same with the deal on
    # and off. What must hold is that the public view carries none of the dealt-case keys: the player's browser never
    # sees the topic deal, the dealt record, the solution, the quest steps, the reveal lists or the accusation block.
    test 'the dealt eh_lodge bootstrap withholds roleSets, dealt, solution, steps, onReveal and accusation (PQ slice 7)' do
      rendered = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH))) # once: the ERB has random parts
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: rendered.deep_dup)
      assert game.deal_topic_clues!(seed: 1).is_a?(Hash), 'eh_lodge is dealt'
      game.save(validate: false)
      json = JSON.generate(game.filtered_scenario_for_bootstrap)
      view = JSON.parse(json).dig('social', 'deduction')
      assert_equal [], %w[roleSets dealt solution steps onReveal accusation] & view.to_h.keys, 'the lodge shows no withheld dealt-case key'
      assert_equal [], %w[dealt readers objectTexts postTexts] & view.to_h['topicClues'].to_h.keys, 'no topic deal or clue source'
      refute_includes view['cultists'].to_s, 'ded_l_', 'the public cultists entry names nobody'
      assert_nil JSON.parse(json).dig('social', 'deduction', 'topicClues', 'dealt'), 'no dealt record reaches the browser'
    end

    test 'no room in the bootstrap carries npcs or an areaAttack' do
      current = current_bootstrap
      assert current['rooms'].present?
      current['rooms'].each do |id, room|
        refute room.key?('npcs'), "room #{id} sends npcs in the bootstrap"
      end
      refute JSON.generate(current).include?('areaAttack')
    end
  end
end
