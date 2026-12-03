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
