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

    # Personal quests slice rule (plan 10): slices 1 to 6 leave the live lodge unchanged. The deal path is on for every game
    # at creation, so the served eh_lodge bootstrap must be byte-identical with it run and with it off, and carry none of the
    # dealt-case keys the public view adds for a dealt game.
    test 'the eh_lodge bootstrap is byte-identical with the deal path on and off (PQ slice rule)' do
      rendered = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH))) # once: the ERB has random parts
      bootstrap = lambda do |dealt|
        game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: rendered.deep_dup)
        if dealt
          assert_nil game.deal_deduction_case!(seed: 1), 'eh_lodge has no roleSets, so the deal returns nothing'
        else
          game.define_singleton_method(:deal_deduction_case!) { |**| nil }
        end
        game.save(validate: false)
        JSON.generate(game.filtered_scenario_for_bootstrap)
      end
      on = bootstrap.call(true)
      assert_equal bootstrap.call(false), on
      view = JSON.parse(on).dig('social', 'deduction')
      assert_equal [], %w[cultists gate gates roleSets solution] & view.to_h.keys, 'the lodge shows no dealt-case key'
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
