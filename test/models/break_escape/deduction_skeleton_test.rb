require 'test_helper'

# P10-S1, plan §4.1 "Added, derived: skeleton": the browser's skeleton takes each cell's slot from the
# clue table (`clues[<clue>].slot`; a fact's `deduction` names only its clue), and never carries the
# clue id or a label. Read against the real fixtures, whose facts carry no `slot` of their own: the
# support scenario once wrote `slot` on its facts, so a skeleton that read the fact's slot passed there
# and shipped null for every cell in a real case.
module BreakEscape
  class DeductionSkeletonTest < ActiveSupport::TestCase
    ROOT = File.expand_path('../../..', __dir__)
    FIXTURES = {
      'good' => 'test/js/fixtures/social_deduction/good/scenario.json',
      'A' => 'scenarios/test_social_deduction_a/scenario.json.erb',
      'B' => 'scenarios/test_social_deduction_b/scenario.json.erb',
      'C' => 'scenarios/test_social_deduction_c/scenario.json.erb',
      'D' => 'scenarios/test_social_deduction_d/scenario.json.erb'
    }.freeze

    def scenario(path)
      text = File.read(File.join(ROOT, path))
      text = ScenarioBinding.render(text) if path.end_with?('.erb')
      JSON.parse(text)
    end

    FIXTURES.each do |name, path|
      test "#{name}: every skeleton cell has its clue's slot, and no clue or label" do
        data = scenario(path)
        game = Game.new(scenario_data: data, player_state: {})
        config = game.deduction_config
        skeleton = game.deduction_public_view(config)['skeleton']
        facts = data.dig('social', 'intelFacts')

        assert_equal DeductionRoutes.cell_ids(data), skeleton.keys
        assert_not_empty skeleton
        skeleton.each do |id, entry|
          assert_equal %w[slot suspect], (entry.keys - %w[gates]).sort, id
          clue = facts[id]['deduction']['clue']
          assert_nil facts[id]['deduction']['slot'], "#{id}: a fact's deduction names its clue, not a slot"
          assert_equal config['clues'][clue]['slot'], entry['slot'], id
          assert_includes config['slots'].map { |y| y['id'] }, entry['slot'], id
          assert_equal facts[id]['deduction']['suspect'], entry['suspect'], id
          # A clue may share its slot's id (B's `grievance`); otherwise neither value is the clue id.
          assert_not_includes entry.values, clue, "#{id}: skeleton names its clue" unless clue == entry['slot']
          assert_not_includes entry.values, config['clues'][clue]['label'], id
        end

        # The board's cells from the public view match the full table's (suspect, slot) one for one.
        view = config.merge('skeleton' => skeleton)
        public_cells = DeductionEval.cells_of(view, {}).map { |c| [c['fact'], c['suspect'], c['slot']] }
        full_cells = DeductionEval.cells_of(config, facts).map { |c| [c['fact'], c['suspect'], c['slot']] }
        assert_equal full_cells, public_cells
      end
    end
  end
end
