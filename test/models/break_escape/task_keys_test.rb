require 'test_helper'

module BreakEscape
  # Cult penalty plan E-A1: the opt-in task keys requireServerGlobal, refuseWhenServerGlobal, skipsOnComplete,
  # scored: false and conclusionCredit: false (CULT_PENALTY_PLAN.md section 7). A task with none of the keys behaves
  # as before; the last tests pin the plan's scores (100 / 90 / 55 / 65) on a focused scenario shaped like the lodge's.
  class TaskKeysTest < ActiveSupport::TestCase
    SERVER_GLOBAL = 'kp_badge_tailgated'.freeze # a creditOnPass global: server-owned, readable by the client

    def aims
      [
        # the case aim: four scored tasks, the last is the "solved" task a lost case skips
        { 'aimId' => 'case', 'title' => 'The case', 'status' => 'active', 'order' => 0, 'tasks' => [
          { 'taskId' => 'b1', 'title' => 'One', 'type' => 'manual', 'status' => 'active' },
          { 'taskId' => 'b2', 'title' => 'Two', 'type' => 'manual', 'status' => 'active' },
          { 'taskId' => 'b3', 'title' => 'Three', 'type' => 'manual', 'status' => 'active' },
          { 'taskId' => 'b4', 'title' => 'Solved', 'type' => 'manual', 'status' => 'active' }
        ] },
        # the conclusion aim: three scored tasks and the hidden, unscored "lost" task
        { 'aimId' => 'rite', 'title' => 'Stop the rite', 'status' => 'active', 'order' => 1,
          'missionConclusion' => true, 'concludeRequires' => {}, 'tasks' => [
            { 'taskId' => 'go_down', 'title' => 'Go down', 'type' => 'manual', 'status' => 'active' },
            { 'taskId' => 'find_gate', 'title' => 'Find the gate', 'type' => 'manual', 'status' => 'active' },
            { 'taskId' => 'close_gate', 'title' => 'Close the gate', 'type' => 'manual', 'status' => 'active',
              'refuseWhenServerGlobal' => SERVER_GLOBAL },
            { 'taskId' => 'rite_lost', 'title' => 'The rite is lost', 'type' => 'manual', 'status' => 'locked',
              'optional' => true, 'requireServerGlobal' => SERVER_GLOBAL, 'skippedLabel' => 'lost',
              'skipsOnComplete' => %w[find_gate close_gate], 'endingCheck' => false, 'scored' => false,
              'conclusionCredit' => false }
          ] }
      ]
    end

    def scenario(objectives = aims)
      {
        'startRoom' => 'lobby',
        'globalVariables' => { SERVER_GLOBAL => false, 'kp_records_cloned' => false, 'client_flag' => false },
        'objectives' => objectives,
        'rooms' => {
          'lobby' => {
            'type' => 'room_office',
            'connections' => { 'north' => 'secure_area' },
            'doors' => [
              { 'connectedRoom' => 'secure_area', 'direction' => 'north', 'requires' => 'badge',
                'gate' => { 'openFor' => ['len'], 'openRadius' => 72, 'playerMayPassIf' => 'courier_ready',
                            'creditOnPass' => { 'viaPass' => { 'setGlobal' => { SERVER_GLOBAL => true } } } } }
            ],
            'objects' => []
          },
          'secure_area' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'rfid', 'requires' => 'badge', 'objects' => [] }
        }
      }
    end

    def build(objectives = aims, globals = {})
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: scenario(objectives),
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'globalVariables' => globals }
      )
    end

    def status(game, id)
      game.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    def set_global(game, name, value = true)
      game.player_state['globalVariables'] ||= {}
      game.player_state['globalVariables'][name] = value
      game.save!
    end

    def done(game, *ids)
      ids.each { |id| assert game.complete_task!(id)[:success], "#{id} completes" }
    end

    # ---------------------------------------------------------------- requireServerGlobal

    test 'requireServerGlobal refuses until the server global is true, and a client-only global never counts' do
      game = build
      refused = game.complete_task!('rite_lost')
      refute refused[:success]
      refute_equal 'completed', status(game, 'rite_lost')

      # a client-writable global named by the task is not server-owned: refused even when true
      other = build([aims[1].merge('tasks' => [aims[1]['tasks'].last.merge('requireServerGlobal' => 'client_flag')])],
                    'client_flag' => true)
      refute other.complete_task!('rite_lost')[:success], 'a global no server list writes never satisfies the key'

      set_global(game, SERVER_GLOBAL, true)
      result = game.complete_task!('rite_lost')
      assert result[:success], 'the locked task completes once the server global is true'
      assert_equal 'completed', status(game, 'rite_lost')
    end

    test 'a task without the keys is unchanged' do
      game = build
      result = game.complete_task!('b1')
      assert result[:success]
      assert_nil result[:skippedTasks]
      assert_equal 1, game.tasks_completed
    end

    test 'a trusted completion that skips carries serverSkippedTasks beside serverCompletedTasks; a client one does not' do
      game = build(aims, SERVER_GLOBAL => true)
      assert game.complete_task!('rite_lost', {}, trusted: true)[:success]
      body = game.add_server_writes_to_answer!({})
      assert_equal %w[rite_lost], body[:serverCompletedTasks]
      assert_equal %w[find_gate close_gate], body[:serverSkippedTasks]

      client = build(aims, SERVER_GLOBAL => true)
      assert client.complete_task!('rite_lost')[:success]
      refute client.add_server_writes_to_answer!({}).key?(:serverSkippedTasks), 'the POST answer already says skippedTasks'
    end

    # ---------------------------------------------------------------- refuseWhenServerGlobal

    test 'refuseWhenServerGlobal: refused while true, an untrusted skip too, a trusted skip allowed' do
      game = build(aims, SERVER_GLOBAL => true)
      assert_equal 'Closed off', game.complete_task!('close_gate')[:error]
      refute_equal 'completed', status(game, 'close_gate')
      skip = game.skip_task!('close_gate')
      refute skip[:success], 'the untrusted skip is refused'
      refute_equal 'skipped', status(game, 'close_gate')
      trusted = game.skip_task!('close_gate', trusted: true)
      assert trusted[:success]
      assert_equal 'skipped', status(game, 'close_gate'), 'the story\'s own skip still runs'
    end

    test 'refuseWhenServerGlobal: completion and skip are allowed while the global is false' do
      game = build
      assert game.skip_task!('close_gate')[:success]
      assert_equal 'skipped', status(game, 'close_gate')
      other = build
      assert other.complete_task!('close_gate')[:success]
      assert_equal 'completed', status(other, 'close_gate')
    end

    # ---------------------------------------------------------------- skipsOnComplete

    test 'skipsOnComplete skips the named tasks as the server, answers skippedTasks and lets the aim complete with gaps' do
      game = build
      done(game, 'go_down')
      set_global(game, SERVER_GLOBAL, true)
      result = game.complete_task!('rite_lost')
      assert result[:success]
      assert_equal %w[find_gate close_gate], result[:skippedTasks]
      assert_equal 'skipped', status(game, 'find_gate')
      assert_equal 'skipped', status(game, 'close_gate'), 'a trusted skip passes refuseWhenServerGlobal'
      assert_equal 'completed', game.player_state.dig('objectivesState', 'aims', 'rite', 'status')
      assert result[:missionConcluded], 'the conclusion aim completes with the gaps'
    end

    test 'skipsOnComplete leaves a completed task and an unknown id alone' do
      objectives = aims
      objectives[1]['tasks'].last['skipsOnComplete'] = %w[find_gate nope]
      game = build(objectives)
      done(game, 'find_gate')
      set_global(game, SERVER_GLOBAL, true)
      result = game.complete_task!('rite_lost')
      assert_nil result[:skippedTasks], 'nothing new was skipped'
      assert_equal 'completed', status(game, 'find_gate')
    end

    test 'skipsOnComplete leaves a server-completed-only (credited) task alone' do
      game = build
      game.player_state['serverCompletedOnly'] = %w[find_gate]
      done(game, 'go_down')
      set_global(game, SERVER_GLOBAL, true)
      result = game.complete_task!('rite_lost')
      assert result[:success]
      assert_equal %w[close_gate], result[:skippedTasks]
      assert_not_equal 'skipped', status(game, 'find_gate')
    end

    # ---------------------------------------------------------------- scored: false

    test 'scored: false keeps a task out of total_tasks and out of tasks_completed' do
      game = build
      assert_equal 7, game.total_tasks, 'eight tasks, the hidden one is not scored'
      set_global(game, SERVER_GLOBAL, true)
      game.complete_task!('rite_lost')
      assert_equal 0, game.tasks_completed
    end

    test 'a scenario without scored: false counts every task' do
      objectives = aims
      objectives[1]['tasks'].last.delete('scored')
      assert_equal 8, build(objectives).total_tasks
    end

    # ---------------------------------------------------------------- the score: 100 / 90 / 55 / 65

    def score(game)
      game.raw_task_score.round
    end

    test 'every task done scores 100' do
      game = build
      done(game, 'b1', 'b2', 'b3', 'b4', 'go_down', 'find_gate', 'close_gate')
      assert_equal 100, score(game)
      assert_equal 'completed', game.player_state.dig('objectivesState', 'aims', 'rite', 'status')
    end

    test 'a win with the case lost scores 90' do
      game = build
      done(game, 'b1', 'b2', 'b3')
      assert game.skip_task!('b4', trusted: true)[:success]
      done(game, 'go_down', 'find_gate', 'close_gate')
      assert_equal 90, score(game)
    end

    def lost_game(find_gate:, conclude_first:)
      game = build
      done(game, 'b1', 'b2', 'b3')
      assert game.skip_task!('b4', trusted: true)[:success]
      done(game, 'go_down')
      done(game, 'find_gate') if find_gate
      set_global(game, SERVER_GLOBAL, true)
      game.conclude_mission! if conclude_first
      assert game.complete_task!('rite_lost')[:success]
      game.conclude_mission! unless conclude_first
      game.reload
      game
    end

    test 'LOST scores 55, or 65 with the gate found, in either order of the credits conclude and the task answer' do
      [true, false].each do |conclude_first|
        lost = lost_game(find_gate: false, conclude_first: conclude_first)
        assert_equal 55, score(lost), "conclude_first=#{conclude_first}"
        assert_equal 55, lost.score.round
        assert_equal 1, lost.objectives_completed, 'the case aim only: the conclusion aim adds no share'
        assert lost.mission_concluded_at.present?

        found = lost_game(find_gate: true, conclude_first: conclude_first)
        assert_equal 65, score(found), "conclude_first=#{conclude_first}"
        assert_equal 65, found.score.round
      end
    end

    test 'without conclusionCredit: false the same LOST path earns the aim share' do
      objectives = aims
      objectives[1]['tasks'].last.delete('conclusionCredit')
      game = build(objectives)
      done(game, 'b1', 'b2', 'b3', 'go_down')
      game.skip_task!('b4', trusted: true)
      set_global(game, SERVER_GLOBAL, true)
      game.complete_task!('rite_lost')
      assert_equal 2, game.objectives_completed
    end

    test 'the breakdown aims line agrees with the stored score: a conclusionCredit: false aim is not counted done' do
      lost = lost_game(find_gate: false, conclude_first: true)
      assert_equal 1, lost.objectives_completed
      assert_equal 1, lost.score_breakdown[:aims][:done]
      assert_equal 2, lost.score_breakdown[:aims][:total]

      objectives = aims
      objectives[1]['tasks'].last.delete('conclusionCredit')
      game = build(objectives)
      done(game, 'b1', 'b2', 'b3', 'go_down')
      game.skip_task!('b4', trusted: true)
      set_global(game, SERVER_GLOBAL, true)
      game.complete_task!('rite_lost')
      assert_equal game.objectives_completed, game.score_breakdown[:aims][:done]
    end
  end
end
