require 'test_helper'

module BreakEscape
  # The "Already completed" answer of complete_task! (objective retry plan 3.10): a re-post of a
  # completed task also reports the siblings its skipsOnComplete closed and, once the mission has
  # concluded, missionConcludedAt. Read-only: the second call changes no stored state.
  class CompleteTaskIdempotentAnswerTest < ActiveSupport::TestCase
    def aims
      [
        { 'aimId' => 'side', 'title' => 'Side', 'status' => 'active', 'order' => 0, 'tasks' => [
          { 'taskId' => 'main', 'title' => 'Main', 'type' => 'manual', 'status' => 'active',
            'skipsOnComplete' => %w[sib_a sib_b] },
          { 'taskId' => 'sib_a', 'title' => 'A', 'type' => 'manual', 'status' => 'active' },
          { 'taskId' => 'sib_b', 'title' => 'B', 'type' => 'manual', 'status' => 'active' },
          { 'taskId' => 'plain', 'title' => 'Plain', 'type' => 'manual', 'status' => 'active' },
          { 'taskId' => 'open_vault', 'title' => 'Open the vault', 'type' => 'unlock_room',
            'targetRoom' => 'vault', 'status' => 'active' }
        ] }
      ]
    end

    def conclusion_aim
      { 'aimId' => 'rite', 'title' => 'Finish', 'status' => 'active', 'order' => 1,
        'missionConclusion' => true, 'concludeRequires' => {}, 'tasks' => [
          { 'taskId' => 'final', 'title' => 'Final', 'type' => 'manual', 'status' => 'active' }
        ] }
    end

    def build(objectives = aims)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: {
          'startRoom' => 'lobby',
          'objectives' => objectives,
          'rooms' => {
            'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'vault' }, 'objects' => [] },
            'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'key', 'objects' => [] }
          }
        },
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] }
      )
    end

    def stored(game, id)
      game.player_state.dig('objectivesState', 'tasks', id).deep_dup
    end

    # R1
    test 'the second answer repeats the skipped siblings and changes nothing stored' do
      game = build
      first = game.complete_task!('main')
      assert_equal %w[sib_a sib_b], first[:skippedTasks]
      before = { count: game.tasks_completed, score: game.score, a: stored(game, 'sib_a'), b: stored(game, 'sib_b'),
                 state: game.player_state.deep_dup }
      assert before[:a]['skippedAt'].present?

      second = game.complete_task!('main')
      assert_equal 'Already completed', second[:message]
      assert_equal %w[sib_a sib_b], second[:skippedTasks]
      assert_equal before[:count], game.tasks_completed
      assert_equal before[:score], game.score
      assert_equal before[:a], stored(game, 'sib_a')
      assert_equal before[:b], stored(game, 'sib_b')
      assert_equal before[:state], game.player_state, 'the second call wrote nothing to player_state'
      assert_equal before[:state], game.reload.player_state
    end

    # R2
    test 'a sibling completed after the skip is left out' do
      game = build
      game.complete_task!('main')
      assert game.complete_task!('sib_b')[:success]
      assert_equal %w[sib_a], game.complete_task!('main')[:skippedTasks]
    end

    # R3
    test 'a sibling skipped before the task completed is included' do
      game = build
      assert game.skip_task!('sib_a')[:success]
      first = game.complete_task!('main')
      assert_equal %w[sib_b], first[:skippedTasks], 'the first answer reports only what it skipped'
      assert_equal %w[sib_a sib_b], game.complete_task!('main')[:skippedTasks]
    end

    # N1
    test 'a duplicate id in skipsOnComplete is listed once' do
      objectives = aims
      objectives[0]['tasks'][0]['skipsOnComplete'] = %w[sib_a sib_a sib_b]
      game = build(objectives)
      game.complete_task!('main')
      assert_equal %w[sib_a sib_b], game.complete_task!('main')[:skippedTasks]
    end

    # R4
    test 'a task with no skipsOnComplete answers without skippedTasks' do
      game = build
      game.complete_task!('plain')
      second = game.complete_task!('plain')
      assert_equal 'Already completed', second[:message]
      assert_not second.key?(:skippedTasks)
    end

    # R5
    test 'a concluding task: the second answer carries missionConcludedAt and changes nothing' do
      game = build(aims + [conclusion_aim])
      first = game.complete_task!('final')
      assert_equal true, first[:missionConcluded]
      assert_not first.key?(:missionConcludedAt)
      game.reload
      completed_at = game.completed_at
      score = game.score
      concluded_at = game.mission_concluded_at
      assert concluded_at.present?

      second = game.complete_task!('final')
      assert_equal 'Already completed', second[:message]
      assert_equal false, second[:missionConcluded]
      assert_equal game.mission_concluded_at.iso8601, second[:missionConcludedAt]
      assert_equal concluded_at, game.reload.mission_concluded_at
      assert_equal completed_at, game.completed_at
      assert_equal score, game.score
    end

    # R6
    test 'a mission not concluded: no missionConcludedAt key' do
      game = build(aims + [conclusion_aim])
      game.complete_task!('plain')
      second = game.complete_task!('plain')
      assert_nil game.mission_concluded_at
      assert_not second.key?(:missionConcludedAt)
    end

    # R7
    test 'unlock_room re-post is idempotent' do
      game = build
      game.unlock_room!('vault')
      assert game.complete_task!('open_vault')[:success]
      count = game.tasks_completed
      second = game.complete_task!('open_vault')
      assert_equal 'Already completed', second[:message]
      assert_equal count, game.tasks_completed
      assert_not second.key?(:skippedTasks)
    end
  end
end
