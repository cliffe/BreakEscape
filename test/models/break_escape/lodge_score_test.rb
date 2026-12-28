# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

# Lodge C1b: the Eldritch scoring rule on the rendered lodge (topicClues.score and earlyCatch, validator TC25). Five
# verdict tasks are the only scored tasks (14 each), two scored aims hold one task each (15 each), and the early catch
# is a -4 tide source that can apply once per cultist. Through the model: beat every cultist, go below, close the gate,
# and both 15s tick at the end, with nothing ticked before it.
#
# Rule for this file: no dealt value or guilty member is printed or put in a failure message. Renders only the lodge.
module BreakEscape
  class LodgeScoreTest < ActiveSupport::TestCase
    include ::MissionRenderStub
    render_stub :lodge_score_render

    SUSPECTS = %w[ded_l_quayle ded_l_menon ded_l_oduya ded_l_wrona ded_l_hargreaves].freeze

    def self.lodge_data
      @lodge_data ||= JSON.parse(ScenarioBinding.render(File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))))
    end

    def data
      JSON.parse(JSON.generate(self.class.lodge_data))
    end

    def score_cfg
      data.dig('social', 'deduction', 'topicClues', 'score')
    end

    def all_tasks(aims)
      aims.flat_map { |a| Array(a['tasks']) }
    end

    test 'exactly five scored tasks and two scored aims: 14 a verdict, 15 an aim' do
      aims = data['objectives']
      scored_tasks = all_tasks(aims).reject { |t| t['scored'] == false }.map { |t| t['taskId'] }
      scored_aims = aims.reject { |a| a['scored'] == false }
      assert_equal score_cfg['verdicts'].values.sort, scored_tasks.sort
      assert_equal 5, scored_tasks.size
      assert_equal 2, scored_aims.size
      assert_equal [score_cfg['allCultists'], score_cfg['ending']].sort,
                   scored_aims.map { |a| a['tasks'].map { |t| t['taskId'] } }.flatten.sort
      assert(scored_aims.all? { |a| a['tasks'].size == 1 && a['tasks'].first['scored'] == false })
      assert_equal 14, (70.0 / scored_tasks.size).round
      assert_equal 15, (30.0 / scored_aims.size).round
    end

    test 'the verdicts name the five suspects, and no authored row completes or skips a score task' do
      assert_equal SUSPECTS.sort, score_cfg['verdicts'].keys.sort
      assert_equal SUSPECTS.sort, data.dig('social', 'deduction', 'suspects').map { |s| s.is_a?(Hash) ? s['id'] : s }.sort
      ids = score_cfg['verdicts'].values + [score_cfg['allCultists'], score_cfg['ending']]
      text = File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))
      ids.each do |id|
        assert_equal 2, text.scan(/"#{id}"/).size, "#{id} appears only in the score block and its own task"
      end
      assert_nil data.dig('social', 'deduction', 'stakes', 'solvedTask'), 'lodge_case_solved is retired'
      refute(all_tasks(data['objectives']).any? { |t| t['taskId'] == 'lodge_case_solved' })
    end

    test 'the early catch: a -4 tide source that repeats once per cultist the deal can hold' do
      assert_equal({ 'doomSource' => 'caught' }, data.dig('social', 'deduction', 'topicClues', 'earlyCatch'))
      src = data.dig('doom', 'sources', 'caught')
      assert_equal(-4, src['amount'])
      assert_equal data.dig('social', 'deduction', 'topicClues', 'cultists', 'max'), src['repeat']
      assert src['reason'].is_a?(String) && !src['reason'].empty?
    end

    # --- through the model -------------------------------------------------------------------------------------------

    def create_game(seed)
      sc = data
      sc['social']['deduction']['accusation']['minFightMs'] = 0
      Thread.current[:lodge_score_render] = sc
      mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      game = DeductionDeal.stub(:new_seed, seed) do
        Game.create!(mission: mission, player: break_escape_demo_users(:test_user))
      end
      down = []
      game.define_singleton_method(:npc_defeated?) { |id| down.include?(id) }
      game.define_singleton_method(:test_down) { down }
      game
    end

    def beat(game, suspect)
      res = game.do_deduction_accuse!('suspect' => suspect)
      assert_equal({ ok: true }, res[:body], 'the accusation opens')
      game.test_down << suspect
      game.do_deduction_settle!('suspect' => suspect)
    end

    def ticked(game)
      ids = score_cfg['verdicts'].values + [score_cfg['allCultists'], score_cfg['ending']]
      ids.select { |id| game.player_state.dig('objectivesState', 'tasks', id, 'status') == 'completed' }
    end

    test 'every cultist beaten, then below and the gate closed: both 15s and every verdict, nothing ticked before' do
      [3, 11].each do |seed|
        game = create_game(seed)
        cultists = SUSPECTS.select { |s| game.send(:deduction_guilty?, s) }
        refute_empty cultists
        cultists.each { |s| beat(game, s) }
        game.player_state['globalVariables']['pq_seal'] = true
        below = game.do_deduction_go_below!
        assert_equal true, below[:body][:finale], 'the finale is stamped'
        assert_empty ticked(game), 'nothing ticked before the end'
        %w[lodge_go_down lodge_find_gate].each { |t| assert game.complete_task!(t, {}, trusted: true)[:success], t }
        res = game.complete_task!('lodge_close_gate', {}, trusted: true)
        assert res[:success], 'the gate closes'
        assert res[:missionConcluded], 'and the mission concludes'
        assert_includes ticked(game), score_cfg['allCultists']
        assert_includes ticked(game), score_cfg['ending']
        assert_equal 7, ticked(game).size, 'every verdict pays on a perfect night'
        assert_equal 100, game.raw_task_score.round
      end
    end
  end
end
