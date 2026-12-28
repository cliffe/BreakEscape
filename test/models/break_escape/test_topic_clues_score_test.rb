# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

# The scenario test_topic_clues itself: its score adds up to 100, its threat sum leaves room, and the second ending
# ("Report in") does not depend on anybody who can be knocked out. The scoring rules have their own fixture test,
# topic_case_score_test.rb. No dealt value is printed or put in a failure message.
module BreakEscape
  class TestTopicCluesScoreTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/test_topic_clues/scenario.json.erb')
    INK = Engine.root.join('scenarios/test_topic_clues/ink')
    SUSPECTS = %w[ash bram cole dara eve].freeze

    include ::MissionRenderStub
    render_stub :test_topic_clues_render

    setup do
      @sc = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      # no real fight in a test: the only change to the rendered scenario
      @sc['social']['deduction']['accusation']['minFightMs'] = 0
      Thread.current[:test_topic_clues_render] = @sc
    end

    def create_game
      mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      game = DeductionDeal.stub(:new_seed, 9) { Game.create!(mission: mission, player: break_escape_demo_users(:test_user)) }
      down = []
      game.define_singleton_method(:npc_defeated?) { |id| down.include?(id) }
      game.define_singleton_method(:test_down) { down }
      game
    end

    def beat_cultists(game)
      SUSPECTS.select { |s| game.send(:deduction_guilty?, s) }.each do |s|
        assert_equal({ ok: true }, game.do_deduction_accuse!('suspect' => s)[:body], 'the accusation opens')
        game.test_down << s
        res = game.do_deduction_settle!('suspect' => s, 'search' => true)
        assert_nil res[:body][:reason], 'the search settles'
        assert game.send(:deduction_member_revealed?, s), 'the search unmasks them'
      end
    end

    test 'the score adds up to 100 through the real ending' do
      game = create_game
      assert_equal 5, game.total_tasks
      assert_equal 2, game.total_aims

      beat_cultists(game)
      game.player_state['globalVariables']['pq_seal'] = true
      assert_equal true, game.do_deduction_go_below![:body][:finale]
      assert game.complete_task!('t_end', {}, trusted: false)[:missionConcluded]
      assert_equal 100, game.raw_task_score.round
    end

    def go_below_and_conclude(game)
      game.player_state['globalVariables']['pq_seal'] = true
      assert_equal true, game.do_deduction_go_below![:body][:finale]
      assert game.complete_task!('t_end', {}, trusted: false)[:missionConcluded]
    end

    def done?(game, id)
      game.player_state.dig('objectivesState', 'tasks', id, 'status') == 'completed'
    end

    test 'nobody stopped is a lost case: 0, no finale task ticked, and the closing line says the rite went ahead' do
      game = create_game
      go_below_and_conclude(game)
      assert_equal 0, game.raw_task_score.round
      (SUSPECTS.map { |s| "v_#{s}" } + %w[t_all t_win]).each { |id| refute done?(game, id), id }
      assert_equal false, game.player_state['globalVariables']['pq_rite_stopped']
    end

    test 'one cultist stopped still wins' do
      game = create_game
      s = SUSPECTS.find { |id| game.send(:deduction_guilty?, id) }
      assert_equal({ ok: true }, game.do_deduction_accuse!('suspect' => s)[:body])
      game.test_down << s
      game.do_deduction_settle!('suspect' => s, 'search' => true)
      go_below_and_conclude(game)
      assert done?(game, 't_win')
      assert_equal true, game.player_state['globalVariables']['pq_rite_stopped']
    end

    test 'every score task is unscored on its own aim, or in the unscored verdict aim' do
      aims = @sc['objectives'].to_h { |a| [a['aimId'], a] }
      assert_equal false, aims['verdicts']['scored']
      %w[all_of_them hold].each do |id|
        assert aims[id].fetch('scored', true), id
        assert_equal [false], aims[id]['tasks'].map { |t| t['scored'] }, id
      end
      assert_equal false, aims['night_over']['scored']
      assert_equal true, aims['night_over']['missionConclusion']
    end

    test 'the Tide: everything once leaves room, both errands handed to members fills it' do
      doom = @sc['doom']
      ded = @sc['social']['deduction']
      topic = ded['topicClues']
      sources = doom['sources']
      charges = {
        'tc_ask' => SUSPECTS.size * topic['askCap']['perSpeaker'],
        'tc_breakin' => topic['breakIns'].keys.grep_v(/\A_/).size,
        'tc_errand' => ded['quests'].values.count { |q| q['onReveal'].to_a.any? { |a| a['source'] == 'tc_errand' } }
      }
      charges.each { |id, n| assert_operator sources[id]['repeat'], :>=, n, id }
      cost = ->(id) { sources[id]['amount'] * charges[id] }

      once = doom['start'] + cost.call('tc_ask') + cost.call('tc_breakin')
      assert_equal 80, once
      assert_equal doom['max'], once + cost.call('tc_errand')
      assert_equal [doom['max']], doom['thresholds'].map { |t| t['at'] }
      assert_operator sources['tc_caught']['amount'], :<, 0
    end

    test 'Report in works with every suspect knocked out' do
      office = @sc['rooms']['tc_office']['npcs'].find { |n| n['id'] == 'office' }
      assert_equal 'phone', office['npcType']
      assert_not_includes SUSPECTS, office['id']
      assert_includes @sc['startItemsInInventory'].find { |i| i['id'] == 'player_phone' }['npcIds'], 'office'
      assert_includes File.read(INK.join('tc_office_phone.ink')), '#report_in:'
      assert_not_includes File.read(INK.join('tc_office_phone.ink')), '_ko'
      assert_not_includes File.read(INK.join('tc_bram_phone.ink')), '#report_in'

      game = create_game
      beat_cultists(game)
      SUSPECTS.each { |s| game.test_down << s unless game.test_down.include?(s) }
      assert_equal true, game.do_deduction_report_in![:body][:ok]
      assert_equal true, game.player_state['globalVariables']['pq_all_revealed']
    end
  end
end
