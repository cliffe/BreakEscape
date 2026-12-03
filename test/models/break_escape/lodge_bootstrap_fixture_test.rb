require 'test_helper'

module BreakEscape
  # The bootstrap shape the browser gets for eh_lodge (Game#filtered_scenario_for_bootstrap), as a JSON fixture
  # that test/js/npc-area-attack.test.mjs reads: room NPCs (and so any hostile.areaAttack) must reach the client
  # only through the lazy room fetch, never in the bootstrap. The JS test checks the REAL filter output, so a
  # future gate on the bootstrap cannot slip past it; this test keeps the fixture from going stale.
  #
  # Regenerate after a change to the filter or to scenarios/eh_lodge:
  #   LODGE_BOOTSTRAP_REGEN=1 flock /home/deploy/BreakEscape/tmp/tests.lock bin/rails test test/models/break_escape/lodge_bootstrap_fixture_test.rb
  # and commit test/js/fixtures/lodge_bootstrap.json.
  class LodgeBootstrapFixtureTest < ActiveSupport::TestCase
    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    FIXTURE_PATH = File.expand_path('../../js/fixtures/lodge_bootstrap.json', __dir__)

    def current_bootstrap
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: data)
      game.save(validate: false)
      JSON.parse(JSON.generate(game.filtered_scenario_for_bootstrap))
    end

    test 'the committed bootstrap fixture matches the filter output for eh_lodge' do
      current = current_bootstrap
      if ENV['LODGE_BOOTSTRAP_REGEN'] == '1'
        File.write(FIXTURE_PATH, JSON.pretty_generate(current) + "\n")
      end
      assert_equal current, JSON.parse(File.read(FIXTURE_PATH)),
                   'test/js/fixtures/lodge_bootstrap.json is stale: regenerate with LODGE_BOOTSTRAP_REGEN=1 (see the header of this test)'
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
