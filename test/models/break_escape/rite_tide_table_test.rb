require 'test_helper'

# F5: the go-below tide rule. Every case of test/fixtures/doom/rite_tide_cases.json through the server's one decider,
# deduction_tide_full? (and deduction_finale_trigger for the order); test/js/rite-tide-table.test.mjs runs the same
# cases through the page's twins, so the casebook's Make the call shows exactly when going below would work.
module BreakEscape
  class RiteTideTableTest < ActiveSupport::TestCase
    CASES = JSON.parse(File.read(Engine.root.join('test/fixtures/doom/rite_tide_cases.json')))['cases']

    def game_for(c)
      ps = { 'globalVariables' => c['globals'].dup }
      if c['max']
        thresholds = c['riteAt'] ? [[DoomModel::RITE_THRESHOLD, c['riteAt']]] : []
        ps['serverDoom'] = { 'start' => 0, 'max' => c['max'], 'drift' => nil, 'thresholds' => thresholds,
                             'serverOnly' => [], 'sources' => {} }
        ps['doom'] = DoomModel.fresh_state.merge('added' => c['level'],
                                                 'crossed' => c['riteCrossed'] ? [DoomModel::RITE_THRESHOLD] : [])
        ps['globalVariables']['doom_level'] = c['level']
      end
      Game.new(scenario_data: {}, player_state: ps)
    end

    test 'every case: the server decides as the table says' do
      assert_operator CASES.size, :>=, 10
      CASES.each do |c|
        game = game_for(c)
        assert_equal c['full'], game.send(:deduction_tide_full?), "#{c['name']}: full"
        trigger = game.send(:deduction_finale_trigger)
        c['trigger'] ? assert_equal(c['trigger'], trigger, "#{c['name']}: trigger") : assert_nil(trigger, "#{c['name']}: trigger")
      end
    end
  end
end
