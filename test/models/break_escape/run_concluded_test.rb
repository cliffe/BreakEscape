require 'test_helper'

module BreakEscape
  # Game#run_concluded? / #run_restarted?: the run on screen, as against the
  # host's completion record (mission_concluded_at, which a reset keeps).
  # Legacy rule (rows with the column set and no key): plan section 6 of
  # tmp/handover/be0/plans/RESTART_AFTER_CONCLUSION_PLAN.md.
  class RunConcludedTest < ActiveSupport::TestCase
    KEY = Game::RUN_RESTARTED_KEY
    # Non-zero microseconds, as a real Postgres datetime holds them.
    STAMP = Time.utc(2026, 3, 1, 12, 0, 0, 123_456)

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
    end

    def aim(screen = 'bond_visualiser')
      a = { 'aimId' => 'finish', 'title' => 'Finish', 'missionConclusion' => true,
            'tasks' => [{ 'taskId' => 't1' }, { 'taskId' => 't2' }] }
      a['conclusionScreen'] = { 'type' => screen } if screen
      a
    end

    # An old-shape row: column set by hand, no key, state as given.
    def old_row(objectives_state: :absent, screen: 'bond_visualiser', objectives: nil, extra: {})
      game = Game.create!(
        mission: @mission, player: @player,
        scenario_data: { 'startRoom' => 'reception', 'rooms' => {}, 'objectives' => objectives || [aim(screen)] },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'unlockedObjects' => [],
                        'inventory' => [], 'encounteredNPCs' => [], 'globalVariables' => {}, 'health' => 100 }
      )
      state = game.player_state.merge(extra)
      state['objectivesState'] = objectives_state unless objectives_state == :absent
      game.update_columns(player_state: state, mission_concluded_at: STAMP, status: 'completed', completed_at: STAMP)
      Game.find(game.id)
    end

    def later(secs = 60, zone = nil)
      t = STAMP + secs
      zone ? t.getlocal(zone).iso8601 : t.iso8601
    end

    def done(at)
      { 'status' => 'completed', 'completedAt' => at }
    end

    def state(tasks: {}, aims: {}, items: nil)
      s = { 'aims' => aims, 'tasks' => tasks }
      s['itemCounts'] = items if items
      s
    end

    # --- keyed games ---------------------------------------------------------

    test 'run_concluded? is false before a conclusion and run_restarted? is false' do
      game = Game.create!(mission: @mission, player: @player, scenario_data: { 'startRoom' => 'reception', 'rooms' => {} })
      refute game.run_concluded?
      refute game.run_restarted?
      refute game.player_state.key?(KEY)
    end

    test 'the key decides, whatever the column or the state say' do
      game = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      game.player_state[KEY] = true
      assert game.run_restarted?
      refute game.run_concluded?
      game.player_state[KEY] = false
      refute game.run_restarted?
      assert game.run_concluded?
    end

    test 'reset of a concluded game writes true, leaves the host record, and run_concluded? is false' do
      game = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      assert game.run_concluded?, 'fixture guard'
      before = game.slice(:mission_concluded_at, :status, :completed_at)
      game.reset_player_state!
      game.reload
      assert_equal true, game.player_state[KEY]
      assert_equal before, game.slice(:mission_concluded_at, :status, :completed_at)
      refute game.run_concluded?
      assert game.run_restarted?
      refute game.replays_credits?
    end

    test 'reset before conclusion writes no key' do
      game = Game.create!(mission: @mission, player: @player, scenario_data: { 'startRoom' => 'reception', 'rooms' => {} })
      game.reset_player_state!
      refute game.reload.player_state.key?(KEY)
    end

    test 'the key is written before initialize_player_state runs and survives it' do
      game = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      seen = :unset
      game.define_singleton_method(:initialize_player_state) do
        seen = player_state[KEY]
        super()
      end
      game.reset_player_state!
      assert_equal true, seen
      assert_equal true, game.reload.player_state[KEY]
    end

    test 'two resets in a row leave true' do
      game = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      game.reset_player_state!
      game.reset_player_state!
      assert_equal true, game.reload.player_state[KEY]
      assert_equal 1, game.player_state.keys.count { |k| k == KEY }
    end

    test 'state size: a reset of a concluded game adds one boolean, a fresh game none' do
      fresh = Game.create!(mission: @mission, player: @player, scenario_data: { 'startRoom' => 'reception', 'rooms' => {} })
      game = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      game.reset_player_state!
      extra = game.reload.player_state.keys - fresh.reload.player_state.keys
      assert_equal [KEY], extra - %w[storySnapshot unlockedAvatars].select { |k| extra.include?(k) }
      assert_includes [true, false], game.player_state[KEY]
      refute fresh.player_state.key?(KEY)
    end

    test 'avatar unlocks and carry-over still count the restarted game (host record)' do
      game = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      game.reset_player_state!
      assert game.reload.mission_completed?
      assert_not_nil game.mission_concluded_at
    end

    # --- narrow row ----------------------------------------------------------

    test 'a narrow sync row answers both predicates without raising, with and without the key' do
      columns = GamesController::SYNC_STATE_COLUMNS
      plain = old_row(objectives_state: state)
      narrow = Game.select(*columns).find(plain.id)
      refute narrow.run_restarted?
      refute narrow.run_concluded?, 'old shape, nothing done: in play'

      done_row = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      assert Game.select(*columns).find(done_row.id).run_concluded?

      keyed = old_row
      keyed.update_columns(player_state: keyed.player_state.merge(KEY => true))
      narrow = Game.select(*columns).find(keyed.id)
      queries = 0
      sub = ActiveSupport::Notifications.subscribe('sql.active_record') { |*, payload| queries += 1 unless payload[:name] == 'SCHEMA' }
      begin
        assert narrow.run_restarted?
        refute narrow.run_concluded?
      ensure
        ActiveSupport::Notifications.unsubscribe(sub)
      end
      assert_equal 0, queries, 'a keyed row decides with no query'
    end

    # --- legacy rule: in play ------------------------------------------------

    IN_PLAY = {
      'objectivesState absent' => :absent,
      'objectivesState empty' => {},
      'empty skeleton' => { 'aims' => {}, 'tasks' => {}, 'itemCounts' => {} },
      'empty skeleton without itemCounts' => { 'aims' => {}, 'tasks' => {} },
      'unlock entries only' => { 'aims' => { 'finish' => { 'status' => 'active' } }, 'tasks' => { 't1' => { 'status' => 'active' } } },
      'progress entry only' => { 'aims' => {}, 'tasks' => { 't1' => { 'status' => 'active', 'progress' => 1 } } },
      'submittedFlags entry only' => { 'aims' => {}, 'tasks' => { 't1' => { 'status' => 'active', 'submittedFlags' => ['a'] } } }
    }.freeze

    IN_PLAY.each do |name, st|
      test "legacy: in play, #{name}" do
        game = old_row(objectives_state: st)
        refute game.run_concluded?
        refute game.replays_credits?
      end

      test "legacy: in play, #{name}, after an NPC is encountered" do
        refute old_row(objectives_state: st, extra: { 'encounteredNPCs' => ['npc_a'] }).run_concluded?
      end
    end

    test 'legacy: completed tasks all stamped later than the column are in play' do
      st = state(tasks: { 't1' => done(later(5)), 't2' => done(later(500)) })
      refute old_row(objectives_state: st).run_concluded?
      refute old_row(objectives_state: st, extra: { 'encounteredNPCs' => ['x'] }).run_concluded?
    end

    test 'legacy: a skipped task with a later skippedAt is in play' do
      st = state(tasks: { 't1' => { 'status' => 'skipped', 'skippedAt' => later } })
      refute old_row(objectives_state: st).run_concluded?
    end

    test 'legacy: a completed non-conclusion aim with a later time is in play' do
      st = state(aims: { 'side' => done(later) })
      refute old_row(objectives_state: st).run_concluded?
    end

    test 'legacy: a later time written with a +01:00 offset is in play' do
      st = state(tasks: { 't1' => done(later(3600, '+01:00')) })
      assert_includes later(3600, '+01:00'), '+01:00'
      refute old_row(objectives_state: st).run_concluded?
    end

    test 'legacy residue B: a credits row concluded by /conclude whose only completed task is stamped after the column is in play' do
      # A retried post of the ending's own task landed after the column was set. Pinned: today's stated answer.
      refute old_row(objectives_state: state(tasks: { 't2' => done(later(2)) })).run_concluded?
    end

    test 'legacy: the lab_physical_pentest gate shape (signedIn evidence, bond_visualiser) with one later task is in play' do
      objectives = [aim.merge('concludeRequires' => { 'evidence' => [{ 'signedIn' => 'pc' }] })]
      game = old_row(objectives: objectives, objectives_state: state(tasks: { 't1' => done(later) }))
      refute game.run_concluded?
      refute game.replays_credits?
    end

    # --- legacy rule: concluded ----------------------------------------------

    test 'legacy: no conclusion aim is concluded' do
      assert old_row(objectives: [{ 'aimId' => 'x', 'tasks' => [] }]).run_concluded?
    end

    test 'legacy: malformed scenario shapes answer concluded and do not raise' do
      game = old_row
      game.scenario_data = nil
      assert game.run_concluded?
      game.scenario_data = { 'objectives' => nil }
      assert game.run_concluded?
      game.scenario_data = { 'objectives' => { 'aimId' => 'finish', 'missionConclusion' => true } }
      assert game.run_concluded?
      game.scenario_data = { 'objectives' => ['finish'] }
      assert game.run_concluded?
      refute game.replays_credits?, 'no credits screen to replay on a malformed scenario'
    end

    test 'legacy: the conclusion aim completed is concluded, even with later task times' do
      st = state(aims: { 'finish' => { 'status' => 'completed' } }, tasks: { 't1' => done(later) })
      game = old_row(objectives_state: st)
      assert game.run_concluded?
      assert game.replays_credits?
    end

    test 'legacy: one task time in the same second as the column is concluded' do
      st = state(tasks: { 't1' => done(STAMP.iso8601) })
      assert STAMP.iso8601 != STAMP.to_s, 'fixture guard'
      assert old_row(objectives_state: st).run_concluded?
    end

    test 'legacy: a task time equal to the column, aim still open, is concluded (rule 4 is strictly later)' do
      st = state(tasks: { 't1' => done(STAMP.iso8601(6)), 't2' => done(later) })
      assert_equal STAMP, Time.iso8601(STAMP.iso8601(6)), 'fixture guard: exact equality'
      assert old_row(objectives_state: st).run_concluded?
    end

    test 'legacy: completing a task that was skipped before the conclusion keeps the row concluded' do
      # Old row, no key, concluded by /conclude with the aim open; the only earlier entry is a skipped task.
      # complete_task! must keep that skippedAt, or the evidence moves forwards and the run reads in play.
      st = state(tasks: { 't1' => { 'status' => 'skipped', 'skippedAt' => later(-30) } })
      game = old_row(objectives_state: st)
      assert game.run_concluded?
      credits_before = game.replays_credits?

      game.complete_task!('t1')
      game.save!
      game = Game.find(game.id)
      entry = game.player_state.dig('objectivesState', 'tasks', 't1')
      assert_equal 'completed', entry['status']
      assert_equal later(-30), entry['skippedAt']
      assert game.run_concluded?, 'still concluded after the write'
      assert_equal credits_before, game.replays_credits?
      assert game.send(:lure_case_closed?), 'lure sends stay refused'
      refute game.player_state.key?(KEY), 'a never-reset concluded row is not stamped'
    end

    test 'legacy: one earlier time among later ones is concluded' do
      assert old_row(objectives_state: state(tasks: { 't1' => done(later(-30)), 't2' => done(later(60)) })).run_concluded?
    end

    test 'legacy: a completed entry with no time is concluded' do
      assert old_row(objectives_state: state(tasks: { 't1' => { 'status' => 'completed' } })).run_concluded?
    end

    test 'legacy: a skipped entry with no skippedAt is concluded' do
      assert old_row(objectives_state: state(tasks: { 't1' => { 'status' => 'skipped' } })).run_concluded?
    end

    test 'legacy: unusable times are concluded' do
      [nil, '', 'yesterday', 12_345, [later]].each do |bad|
        game = old_row(objectives_state: state(tasks: { 't1' => { 'status' => 'completed', 'completedAt' => bad } }))
        assert game.run_concluded?, "completedAt #{bad.inspect}"
      end
    end

    test 'legacy: a skippedAt that is unusable is concluded' do
      st = state(tasks: { 't1' => { 'status' => 'skipped', 'skippedAt' => 'soon' } })
      assert old_row(objectives_state: st).run_concluded?
    end

    test 'legacy: malformed state is concluded' do
      ['junk', ['x'], 5].each do |bad|
        assert old_row(objectives_state: bad).run_concluded?, "objectivesState #{bad.inspect}"
      end
      ['junk', ['x']].each do |bad|
        assert old_row(objectives_state: { 'aims' => {}, 'tasks' => bad }).run_concluded?, "tasks #{bad.inspect}"
        assert old_row(objectives_state: { 'aims' => bad, 'tasks' => {} }).run_concluded?, "aims #{bad.inspect}"
      end
      assert old_row(objectives_state: state(tasks: { 't1' => 'done' })).run_concluded?, 'entry a String'
      assert old_row(objectives_state: state(aims: { 'a' => ['x'] })).run_concluded?, 'entry an Array'
    end

    test 'legacy residue D: conclusion aim completed with its gate unmet is concluded (pinned on purpose)' do
      # An old reset game whose player redid the conclusion aim's own tasks while the concludeRequires gate stayed
      # unmet. Before the fix the aim still wrote 'completed'. Rule 2 reads it concluded and it replays its old
      # ending, as it does today. The answer is pinned on purpose: change it only by changing the plan.
      objectives = [aim.merge('concludeRequires' => { 'globals' => ['never_set'] })]
      game = old_row(objectives: objectives, objectives_state: state(aims: { 'finish' => done(later) }, tasks: { 't1' => done(later) }))
      assert game.run_concluded?
      assert game.replays_credits?
    end

    test 'legacy: a row repaired by the host rake (column equals the latest task time, aim completed) is concluded' do
      game = old_row(objectives_state: state(aims: { 'finish' => done(STAMP.iso8601) }, tasks: { 't1' => done(STAMP.iso8601) }))
      assert game.run_concluded?
    end

    test 'legacy: a never-reset concluded row never writes the key' do
      game = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      game.run_concluded?
      game.replays_credits?
      refute game.reload.player_state.key?(KEY)
    end

    # --- adoption (private) --------------------------------------------------

    test 'adopt_legacy_restart! stamps true on an in-play old row, in memory, and nothing else' do
      game = old_row(objectives_state: state)
      assert game.send(:legacy_restart_adoptable?)
      game.send(:adopt_legacy_restart!)
      assert_equal true, game.player_state[KEY]
      assert_nil Game.find(game.id).player_state[KEY], 'no save of its own'
      refute game.send(:legacy_restart_adoptable?), 'once keyed it is not adoptable again'
    end

    test 'adopt_legacy_restart! leaves a concluded old row, a keyed row and an unconcluded row alone' do
      concluded = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      concluded.send(:adopt_legacy_restart!)
      refute concluded.player_state.key?(KEY)

      keyed = old_row(objectives_state: state)
      keyed.player_state[KEY] = false
      keyed.send(:adopt_legacy_restart!)
      assert_equal false, keyed.player_state[KEY]

      open = Game.create!(mission: @mission, player: @player, scenario_data: { 'startRoom' => 'reception', 'rooms' => {} })
      open.send(:adopt_legacy_restart!)
      refute open.player_state.key?(KEY)
    end

    test 'replays_credits? follows the run: a reset credits game no longer replays' do
      game = old_row(objectives_state: state(aims: { 'finish' => { 'status' => 'completed' } }))
      assert game.replays_credits?
      game.reset_player_state!
      refute game.replays_credits?
    end
  end
end
