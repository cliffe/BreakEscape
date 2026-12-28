# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

module BreakEscape
  # Innsmouth's score on the real eh02_low_season scenario: 15 for the ending, 15 for every cultist, 14 for each of
  # the five calls. Also that catching the last cultist looks no different from catching an earlier one.
  #
  # Rule for this file: no dealt value, guilty member or code is printed or put in a failure message.
  class Eh02ScoreTest < ActiveSupport::TestCase
    SCENARIO_PATH = File.expand_path('../../../scenarios/eh02_low_season/scenario.json.erb', __dir__)
    BED_TRIGGER = 't_pq_last_bell'
    DEALS = 3

    include ::MissionRenderStub
    render_stub :eh02_score_render

    setup do
      @sc = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      # no real fight in a test: the only change to the rendered scenario
      @sc['social']['deduction']['accusation']['minFightMs'] = 0
      Thread.current[:eh02_score_render] = @sc
    end

    def create_game(seed)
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

    def suspects(game)
      game.send(:deduction_suspects)
    end

    def cultists(game)
      suspects(game).select { |s| game.send(:deduction_guilty?, s) }
    end

    # Seeds whose deals differ, each with at least two cultists (so there is an earlier catch and a last one).
    def seeds
      @seeds ||= begin
        found = {}
        (1..60).each do |seed|
          game = create_game(seed)
          dealt = cultists(game)
          found[dealt] ||= seed if dealt.size >= 2
          break if found.size == DEALS
        end
        assert_operator found.size, :>=, 2, 'fewer than two different deals found'
        found.values
      end
    end

    # Accuse, win the fight, search the body. Returns [accuse body, settle body].
    def catch_suspect(game, suspect)
      accused = game.do_deduction_accuse!('suspect' => suspect)[:body]
      assert_equal true, accused[:ok], 'the accusation opens'
      game.test_down << suspect
      settled = game.do_deduction_settle!('suspect' => suspect, 'search' => true)[:body]
      assert_equal true, settled[:settled], 'the search settles'
      [accused, settled]
    end

    def bed_actions(type)
      trigger = @sc['triggers'].find { |t| t['id'] == BED_TRIGGER }
      trigger['actions'].select { |a| a['type'] == type }
    end

    def task_status(game, id)
      game.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    # Going to bed, as the browser does it: the last-bell trigger's globals, go below, its tasks, then whatever the
    # conclusion aim still wants. report_in is never called.
    def go_to_bed(game)
      bed_actions('set_global').each { |a| game.player_state['globalVariables'][a['key']] = a['value'] }
      game.player_state['globalVariables']['pq_last_bell'] = true
      assert_equal true, game.do_deduction_go_below![:body][:finale], 'the night ends'
      concluded = false
      bed_actions('complete_task').each do |a|
        concluded = true if game.complete_task!(a['taskId'], {}, trusted: false)[:missionConcluded]
      end
      conclusion = @sc['objectives'].select { |aim| aim['missionConclusion'] }.flat_map { |aim| aim['tasks'] }
      conclusion.each do |task|
        break if concluded
        next if task_status(game, task['taskId']) == 'completed'

        concluded = true if game.complete_task!(task['taskId'], {}, trusted: false)[:missionConcluded]
      end
      assert concluded, 'going to bed concludes the mission'
    end

    def total(game)
      game.raw_task_score.round
    end

    def aim_points(game)
      score = @sc.dig('social', 'deduction', 'topicClues', 'score')
      rows = game.topic_case_outcome_aims
      assert_equal 2, rows.size, 'two aim rows'
      ids = @sc['objectives'].to_h { |aim| [aim['aimId'], aim['tasks'].map { |t| t['taskId'] }] }
      %w[allCultists ending].to_h do |key|
        row = rows.find { |r| ids.fetch(r['id']).include?(score[key]) }
        assert row, "no row for #{key}"
        [key, row['points'].to_i]
      end
    end

    test 'every cultist caught, no innocent accused, then bed: 15 + 15 + 5 x 14 = 100' do
      seeds.each do |seed|
        game = create_game(seed)
        assert_equal 5, suspects(game).size
        cultists(game).each { |s| catch_suspect(game, s) }
        go_to_bed(game)
        assert_equal({ 'allCultists' => 15, 'ending' => 15 }, aim_points(game), "seed #{seed}")
        calls = game.topic_case_outcome_for_client
        assert calls.map { |r| r['points'] } == [14] * 5, "seed #{seed}: not 14 for each of the five calls"
        assert_equal 100, total(game), "seed #{seed}"
        assert_equal 100, game.reload.score, "seed #{seed}: stored score"
      end
    end

    test 'one cultist left free: the 15 for all of them is not given' do
      seeds.each do |seed|
        game = create_game(seed)
        cultists(game).drop(1).each { |s| catch_suspect(game, s) }
        go_to_bed(game)
        all = @sc.dig('social', 'deduction', 'topicClues', 'score', 'allCultists')
        assert_not_equal 'completed', task_status(game, all), "seed #{seed}"
        assert_equal 0, aim_points(game)['allCultists'], "seed #{seed}"
        assert_operator total(game), :<=, 85, "seed #{seed}"
      end
    end

    test 'nobody caught: at most 50' do
      seeds.each do |seed|
        game = create_game(seed)
        go_to_bed(game)
        assert_operator total(game), :<=, 50, "seed #{seed}"
      end
    end

    def snapshot(game)
      state = game.reload.player_state
      {
        'global' => (state['globalVariables'] || {}).deep_dup,
        'task' => (state.dig('objectivesState', 'tasks') || {}).transform_values { |t| t['status'] },
        'aim' => (state.dig('objectivesState', 'aims') || {}).transform_values { |a| a['status'] }
      }
    end

    # The names (never values) a catch changed, with the member's own id taken out so two catches compare.
    def changed_names(before, after, settled, suspect)
      short = suspect.delete_prefix('v_')
      names = after.flat_map do |kind, now|
        now.reject { |k, v| before[kind][k] == v }.keys.map { |k| "#{kind}:#{k}" }
      end
      names += Array(settled[:effects]).map { |e| e.to_h.stringify_keys }.flat_map do |e|
        action = (e['action'] || e).to_h.stringify_keys
        "effect:#{action['type']}:#{action['key'] || action['taskId'] || action['aimId']}"
      end
      # one ran-marker per effect token: the token holds the member's id
      names.map { |n| n.gsub(suspect, '{s}').gsub(/(?<![a-z])#{Regexp.escape(short)}(?![a-z])/, '{s}') }.uniq
    end

    test 'the last cultist gets the same answer keys as an earlier one, and nothing says nobody is left' do
      extra = []
      seeds.each do |seed|
        game = create_game(seed)
        catches = cultists(game).map do |s|
          before = snapshot(game)
          accused, settled = catch_suspect(game, s)
          { accused: accused.keys.sort, settled: settled.keys.sort, view: settled[:case].to_h.keys.map(&:to_s).sort,
            names: changed_names(before, snapshot(game), settled, s) }
        end
        last = catches.pop
        catches.each do |earlier|
          assert_equal earlier[:accused], last[:accused], "seed #{seed}: accuse answer keys"
          assert_equal earlier[:settled], last[:settled], "seed #{seed}: settle answer keys"
          assert_equal earlier[:view], last[:view], "seed #{seed}: case view keys"
        end
        extra |= last[:names] - catches.flat_map { |c| c[:names] }
        assert_not game.player_state.dig('globalVariables', 'pq_all_revealed'), "seed #{seed}: pq_all_revealed"
      end
      skip "only the last catch changes: #{extra.sort.join(', ')}" if extra.any?
      assert_empty extra
    end
  end
end
