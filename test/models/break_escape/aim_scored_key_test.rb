# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # Aim-level "scored": false (m07 feeders bonus): the aim is out of total_aims, never adds to
  # objectives_completed and is out of the breakdown's aims. An aim without the key counts as before,
  # a game saved before the change keeps its totals, and every scenario but m07 keeps its counts.
  class AimScoredKeyTest < ActiveSupport::TestCase
    def aims(bonus_scored: false)
      bonus = { 'aimId' => 'feeders', 'title' => 'Feeders', 'status' => 'locked', 'order' => 1,
                'unlockCondition' => { 'globalVariable' => 'sabotage_started' }, 'tasks' => [
                  { 'taskId' => 'reverse', 'title' => 'Reverse', 'type' => 'custom', 'status' => 'active',
                    'optional' => true, 'scored' => false }
                ] }
      bonus['scored'] = false unless bonus_scored
      [
        { 'aimId' => 'work', 'title' => 'Work', 'status' => 'active', 'order' => 0, 'tasks' => [
          { 'taskId' => 'w1', 'title' => 'One', 'type' => 'manual', 'status' => 'active' }
        ] },
        bonus,
        { 'aimId' => 'end', 'title' => 'End', 'status' => 'active', 'order' => 2, 'missionConclusion' => true,
          'tasks' => [{ 'taskId' => 'e1', 'title' => 'End it', 'type' => 'manual', 'status' => 'active' }] }
      ]
    end

    def build(objectives = aims)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: { 'startRoom' => 'lobby', 'globalVariables' => { 'sabotage_started' => false }, 'objectives' => objectives,
                    'rooms' => { 'lobby' => { 'type' => 'room_office', 'objects' => [] } } },
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] }
      )
    end

    def finish(game, ids = %w[w1 e1])
      ids.each { |id| assert game.complete_task!(id, {}, trusted: true)[:success], "#{id} completes" }
      game.reload
    end

    test 'Mercer stopped early: the bonus aim never opens, is not counted, and full marks are possible' do
      game = build
      assert_equal [2, 2], [game.total_aims, game.total_tasks]
      finish(game)
      assert game.mission_concluded_at.present?
      assert_equal [2, 2, 100], [game.objectives_completed, game.tasks_completed, game.score]
      bd = game.score_breakdown
      assert_equal({ done: 2, total: 2 }, bd[:aims])
      assert_equal [2, 2], [bd[:objectives][:done], bd[:objectives][:total]]
      assert_equal 100.0, bd[:raw_task_score]
    end

    test 'breakers repaired: same totals, nothing added, never over 100' do
      game = build
      assert game.unlock_objective!('aim', 'feeders')
      assert game.complete_task!('reverse', {}, trusted: true)[:success]
      game.reload
      assert_equal 'completed', game.player_state.dig('objectivesState', 'aims', 'feeders', 'status')
      assert_equal [0, 0], [game.objectives_completed, game.tasks_completed]
      finish(game)
      assert_equal [2, 2, 2, 2, 100], [game.total_aims, game.total_tasks, game.objectives_completed, game.tasks_completed, game.score]
      assert_equal({ done: 2, total: 2 }, game.score_breakdown[:aims])
      assert_operator game.raw_task_score, :<=, 100.0
    end

    test 'breakers lost: the bonus aim opens, its task is never done, and full marks are still possible' do
      game = build
      assert game.unlock_objective!('aim', 'feeders')
      game.reload
      assert_equal 'active', game.player_state.dig('objectivesState', 'aims', 'feeders', 'status')
      finish(game)
      assert_equal [2, 2], [game.total_aims, game.total_tasks]
      assert game.mission_concluded_at.present?, 'concludes with the bonus task never done'
      assert_equal 100, game.score
      assert_equal({ done: 2, total: 2 }, game.score_breakdown[:aims])
    end

    test 'an aim without the key counts exactly as before' do
      game = build(aims(bonus_scored: true))
      assert_equal [3, 2], [game.total_aims, game.total_tasks]
      finish(game)
      assert_equal [2, 2], [game.objectives_completed, game.tasks_completed]
      assert_equal 90, game.score # 70 + 30 x 2/3: the unopened aim costs its share, as it always did
      assert_equal({ done: 2, total: 3 }, game.score_breakdown[:aims])
    end

    test 'a game saved before the change keeps its totals and score' do
      # Its stored scenario_data was rendered before the key existed, and set_scoring_totals runs on create only
      game = build(aims(bonus_scored: true))
      game.update!(scenario_data: game.scenario_data.merge('objectives' => aims)) # the key arriving later changes nothing stored
      assert_equal [3, 2], [game.reload.total_aims, game.total_tasks]
      old = build(aims(bonus_scored: true))
      finish(old)
      before = [old.total_aims, old.total_tasks, old.objectives_completed, old.score]
      old.save!
      old.reload
      assert_equal before, [old.total_aims, old.total_tasks, old.objectives_completed, old.score]
      assert_equal [3, 2, 2, 90], before

      # The same old game with the bonus aim opened and done: the aim still counts
      done = build(aims(bonus_scored: true))
      assert done.unlock_objective!('aim', 'feeders')
      assert done.complete_task!('reverse', {}, trusted: true)[:success]
      finish(done.reload)
      assert_equal [3, 3], [done.total_aims, done.objectives_completed]
      assert_equal({ done: 3, total: 3 }, done.score_breakdown[:aims])
    end

    test 'finishing does not depend on the bonus aim on either route' do
      early = build
      finish(early)
      assert early.mission_concluded_at.present?, 'concludes with the bonus aim locked'
      repaired = build
      repaired.unlock_objective!('aim', 'feeders')
      repaired.complete_task!('reverse', {}, trusted: true)
      finish(repaired.reload)
      assert repaired.mission_concluded_at.present?, 'concludes after the repair'
    end

    # The old rule (before this change): every aim, and tasks except task-level scored: false
    def old_counts(objectives)
      [objectives.sum { |a| Array(a['tasks']).count { |t| !(t.is_a?(Hash) && t['scored'] == false) } }, objectives.size]
    end

    def new_counts(data)
      game = Game.new(scenario_data: data)
      game.send(:set_scoring_totals)
      [game.total_tasks, game.total_aims]
    end

    # Aim-level `scored: false` changes a total only in these: each scores one aim fewer than the old rule.
    # The test_tide_* names here are tide-events demos, whose bonus aim is unscored; eh_lodge has the same hidden aim.
    ONE_AIM_FEWER = %w[eh02_low_season eh03_dead_reckoning eh04_rlyeh eh_lodge m07_architects_gambit test_tide_caller test_tide_guest test_tide_lights test_tide_queue test_tide_sleepwalker test_topic_clues].freeze
    # A topic-clue case scores two aims only: its verdicts aim and its conclusion aim are both unscored.
    # eh_lodge leaves eleven unscored: the members' night, stopping the rite (its conclusion), the verdicts, the
    # hidden tide aim and the seven favour side quests (five guests, Gwen, Kwame). It still scores the same two aims
    # and five verdict tasks as before the favours came in. eh02_low_season leaves four: the night, its ending, the
    # verdicts and the optional favours aim. eh03_dead_reckoning leaves eight, as its favours are five aims, one a
    # person. eh04_rlyeh leaves five: the same four and its optional aim ashore.
    AIMS_FEWER = Hash.new(1).merge('eh02_low_season' => 4, 'eh03_dead_reckoning' => 8, 'eh04_rlyeh' => 5, 'eh_lodge' => 11, 'test_topic_clues' => 2).freeze

    test 'every scenario keeps its aim and task totals, except those with an unscored aim' do
      root = Engine.root.join('scenarios')
      paths = Dir[root.join('*/scenario.json.erb').to_s].sort
      checked = 0
      changed = []
      unrendered = []
      paths.each do |path|
        name = File.basename(File.dirname(path))
        data = begin
          JSON.parse(ScenarioBinding.render(File.read(path, encoding: 'UTF-8')))
        rescue StandardError, SyntaxError
          unrendered << name
          next
        end
        objectives = data['objectives'].is_a?(Array) ? data['objectives'] : []
        old = old_counts(objectives)
        now = new_counts(data)
        checked += 1
        next if old == now

        changed << name
        puts "#{name}: tasks #{old[0]} -> #{now[0]}, aims #{old[1]} -> #{now[1]}"
        # The expected number of aims fewer (one unless AIMS_FEWER says). A task's own scored: false is already in the old task rule here, so the task total
        # matches it; the separate m07 test checks that key is there (19 tasks before this change).
        assert_equal [old[0], old[1] - AIMS_FEWER[name]], now, name if ONE_AIM_FEWER.include?(name)
      end
      puts "aim totals: #{checked} scenarios checked, changed: #{changed.join(', ')}; not rendered: #{unrendered.size}"
      assert_equal ONE_AIM_FEWER, changed
      assert_operator checked, :>, 20
    end

    test 'm07: the conclusion does not depend on the feeders aim' do
      path = Engine.root.join('scenarios/m07_architects_gambit/scenario.json.erb')
      data = JSON.parse(ScenarioBinding.render(File.read(path, encoding: 'UTF-8')))
      objectives = data['objectives']
      feeders = objectives.find { |a| a['aimId'] == 'reclose_the_feeders' }
      conclusion = objectives.find { |a| a['missionConclusion'] }
      names = %w[reclose_the_feeders reverse_breakers mercer_sabotage_reversed]
      checks = {
        'feeders aim and task unscored' => feeders['scored'] == false && feeders['tasks'].all? { |t| t['scored'] == false },
        'feeders aim is not the conclusion aim' => !feeders['missionConclusion'],
        'concludeRequires names none of it' => names.none? { |n| conclusion['concludeRequires'].to_json.include?(n) },
        'conclusion aim tasks name none of it' => names.none? { |n| conclusion['tasks'].to_json.include?(n) },
        'no aim unlocks on the feeders aim' => objectives.none? { |a| a['unlockCondition'].to_json.include?('reclose_the_feeders') }
      }
      checks.each { |label, ok| puts "m07 #{label}: #{ok}" }
      assert checks.values.all?
    end
  end
end
