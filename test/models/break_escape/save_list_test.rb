require 'test_helper'

module BreakEscape
  # The resume screen's save list (Game::SaveList): one query, this player's saves in this mission
  # only, numbered by creation order, started ones first. STARTED_SQL and Game#has_progress? agree.
  class SaveListTest < ActiveSupport::TestCase
    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      @base = Time.utc(2026, 12, 1, 12, 0, 0)
      @made = 0
    end

    SCENARIO = { 'startRoom' => 'reception',
                 'rooms' => { 'reception' => { 'type' => 'room_reception', 'connections' => {}, 'locked' => false,
                                               'objects' => [] } } }.freeze

    # A save with the given state, made @made minutes after @base (so numbering follows the order made)
    # and last played at played (minutes after @base).
    def make_game(state: { 'unlockedRooms' => ['reception'] }, played: 0, player: @player, mission: @mission,
                  done: 0, total: 0, concluded: nil)
      game = Game.create!(mission: mission, player: player, scenario_data: SCENARIO.deep_dup,
                          player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'] })
      @made += 1
      game.update_columns(player_state: state, created_at: @base + @made.minutes, updated_at: @base + played.minutes,
                          tasks_completed: done, total_tasks: total, mission_concluded_at: concluded)
      game
    end

    def started_state
      { 'unlockedRooms' => %w[reception office] }
    end

    def entry_for(game)
      Game.save_entries_for(@player, @mission).find { |e| e.id == game.id }
    end

    test 'the SQL and has_progress? give the same answer, odd rows included' do
      cases = {
        'new' => [{ 'unlockedRooms' => ['reception'], 'encounteredNPCs' => [] }, false],
        'no lists at all' => [{}, false],
        'one room' => [{ 'unlockedRooms' => ['a'] }, false],
        'two rooms' => [{ 'unlockedRooms' => %w[a b] }, true],
        'someone met' => [{ 'unlockedRooms' => ['a'], 'encounteredNPCs' => ['npc'] }, true],
        'met, as a null' => [{ 'encounteredNPCs' => [nil] }, true],
        'objectives present' => [{ 'objectivesState' => { 'aims' => {} } }, true],
        'empty objectives' => [{ 'objectivesState' => {} }, false],
        'empty objectives list' => [{ 'objectivesState' => [] }, false],
        'objectives list' => [{ 'objectivesState' => [1] }, true],
        'null objectives' => [{ 'objectivesState' => nil }, false],
        'blank objectives' => [{ 'objectivesState' => " \n " }, false],
        'empty string objectives' => [{ 'objectivesState' => '' }, false],
        'objectives text' => [{ 'objectivesState' => 'x' }, true],
        'objectives false' => [{ 'objectivesState' => false }, false],
        'objectives true' => [{ 'objectivesState' => true }, true],
        'objectives zero' => [{ 'objectivesState' => 0 }, true],
        'rooms as a string' => [{ 'unlockedRooms' => 'ab' }, false],
        'rooms as a hash' => [{ 'unlockedRooms' => { 'a' => 1, 'b' => 2 } }, false],
        'rooms as a number' => [{ 'unlockedRooms' => 5 }, false],
        'met as a string' => [{ 'encounteredNPCs' => 'x' }, false],
        'met as a hash (old saves)' => [{ 'encounteredNPCs' => { 'a' => 1 } }, true],
        'met as an empty hash' => [{ 'encounteredNPCs' => {} }, false],
        'met as null' => [{ 'encounteredNPCs' => nil }, false],
        'state is a list' => [[1, 2], false],
        'state is a string' => ['x', false],
        'state is a number' => [3, false]
      }
      cases.each do |name, (state, want)|
        game = make_game(state: state)
        assert_equal want, game.reload.has_progress?, "has_progress?: #{name}"
        assert_equal want, entry_for(game).started, "SQL: #{name}"
      end
    end

    test "only this player's saves in this mission, numbered by creation order over all of them" do
      first = make_game(played: 5)
      make_game(player: break_escape_demo_users(:other_user), state: started_state, played: 50)
      other_mission = make_game(mission: break_escape_missions(:secgen_vm_lab), state: started_state, played: 60)
      second = make_game(state: started_state, played: 10)
      third = make_game(state: started_state, played: 30)

      list = Game.save_list_for(@player, @mission, open: second)
      assert_equal 3, list.total
      assert_equal second.id, list.current.id
      assert_equal 2, list.current.number
      assert_equal [[third.id, 3], [first.id, 1]], list.others.map { |e| [e.id, e.number] }
      assert_not_includes list.others.map(&:id), other_mission.id

      # The open save is not its player's: no current line, every save listed
      assert_nil Game.save_list_for(break_escape_demo_users(:other_user), @mission, open: second).current
    end

    test 'started saves first, last played first; then unstarted ones; a finished save counts as started' do
      old_new = make_game(played: 1)
      started_early = make_game(state: started_state, played: 10)
      fresh = make_game(played: 40)
      finished = make_game(state: {}, played: 20, concluded: @base)
      started_late = make_game(state: started_state, played: 30)

      list = Game.save_list_for(@player, @mission, open: nil)
      assert_equal [started_late, finished, started_early, fresh, old_new].map(&:id), list.others.map(&:id)
    end

    test 'unstarted saves are left out once there are more than six others; the count keeps them' do
      open = make_game(state: started_state, played: 100)
      started = Array.new(5) { |i| make_game(state: started_state, played: i) }
      make_game(played: 50)
      list = Game.save_list_for(@player, @mission, open: open)
      assert_equal 6, list.others.size, 'six others in all: all shown'
      assert_equal 0, list.left_out

      make_game(played: 60)
      list = Game.save_list_for(@player, @mission, open: open)
      assert_equal started.reverse.map(&:id), list.others.map(&:id), 'seven others: unstarted ones left out'
      assert_equal 8, list.total
      assert_equal 2, list.left_out

      3.times { |i| make_game(state: started_state, played: 10 + i) }
      assert_equal 8, Game.save_list_for(@player, @mission, open: open).others.size, 'started ones are never left out'
    end

    test 'the line for each kind of save' do
      played = Time.utc(Time.now.utc.year, 12, 24, 18, 2)
      entry = ->(**kw) { SaveList::Entry.new(**{ id: 1, number: 3, played_at: played }.merge(kw)) }
      assert_equal 'Session #3', entry.call(started: true).name
      assert_equal '4 of 13 tasks done, played', entry.call(started: true, tasks_completed: 4, total_tasks: 13).detail
      assert_equal 'No tasks done yet, played', entry.call(started: true, tasks_completed: 0, total_tasks: 13).detail
      assert_equal 'Played', entry.call(started: true, tasks_completed: 2, total_tasks: 0).detail
      assert_equal 'Finished, played', entry.call(started: false, finished: true, tasks_completed: 13, total_tasks: 13).detail

      not_started = entry.call(started: false, tasks_completed: 0, total_tasks: 13)
      assert_equal 'Not started', not_started.detail
      assert_nil not_started.time
      assert_nil not_started.time_text

      started = entry.call(started: true)
      assert_equal played.iso8601, started.datetime
      assert_equal '24 Dec, 18:02 UTC', started.time_text
      assert_equal '24 Dec 2025, 18:02 UTC', entry.call(started: true, played_at: Time.utc(2025, 12, 24, 18, 2))
                                                  .time_text(Time.utc(2026, 1, 2))
    end

    test 'with no scored task done, the line counts every finished task, or else the clues found' do
      done = { 'status' => 'completed' }
      line = lambda do |extra, scored = 0|
        entry_for(make_game(state: started_state.merge(extra), done: scored, total: 13)).detail
      end
      tasks = ->(*rows) { { 'objectivesState' => { 'tasks' => rows.each_with_index.to_h { |r, i| ["t#{i}", r] } } } }
      clues = ->(*ids) { { 'deduction' => { 'v' => 1, 'earned' => ids } } }

      assert_equal '1 task done, played', line.call(tasks.call(done, { 'status' => 'active' }))
      assert_equal '2 tasks done, played', line.call(tasks.call(done, done).merge(clues.call('a')))
      assert_equal '1 clue found, played', line.call(clues.call('a'))
      assert_equal '3 clues found, played', line.call(clues.call('a', 'b', 'c').merge(tasks.call({ 'progress' => 1 })))
      assert_equal 'No tasks done yet, played', line.call(clues.call)
      odd = { 'objectivesState' => { 'tasks' => ['x'] }, 'deduction' => { 'earned' => 'x' } }
      assert_equal 'No tasks done yet, played', line.call(odd)
      assert_equal 'No tasks done yet, played', line.call(tasks.call('completed', nil))
      # a scored task done: the line is as it was
      assert_equal '4 of 13 tasks done, played', line.call(tasks.call(done).merge(clues.call('a')), 4)
    end

    test 'the count alone: own saves in this mission, no save read' do
      2.times { make_game(state: started_state) }
      make_game(player: break_escape_demo_users(:other_user), state: started_state)
      list = Game.save_count_for(@player, @mission)
      assert_equal [nil, [], 2, 0], [list.current, list.others, list.total, list.left_out]
    end

    test 'the list reads no player_state or scenario_data' do
      make_game(state: started_state)
      sql = []
      callback = ->(*, payload) { sql << payload[:sql] if payload[:sql].include?('break_escape_games') }
      ActiveSupport::Notifications.subscribed(callback, 'sql.active_record') do
        Game.save_list_for(@player, @mission, open: nil)
      end
      assert_equal 1, sql.size, sql.inspect
      assert_no_match(/scenario_data/, sql.first)
      assert_no_match(/"player_state"|\.player_state\b|SELECT \*/, sql.first.sub(SaveList::STARTED_SQL, ''))
    end
  end
end
