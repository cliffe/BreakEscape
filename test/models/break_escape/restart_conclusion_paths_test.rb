require 'test_helper'

# Slice 1b of tmp/handover/be0/plans/RESTART_AFTER_CONCLUSION_PLAN.md: every
# conclusion path follows the run (the key), not the host's column, so a run
# restarted after a conclusion can conclude again, and no path lets a request
# set the key.
module BreakEscape
  class RestartConclusionPathsTest < ActiveSupport::TestCase
    KEY = Game::RUN_RESTARTED_KEY
    STAMP = Time.utc(2026, 3, 1, 12, 0, 0, 123_456)

    PLAYER_STATE = {
      'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [],
      'inventory' => [], 'encounteredNPCs' => [], 'globalVariables' => {},
      'notes' => [], 'health' => 100
    }.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      @fired = []
      fired = @fired
      @saved_hook = BreakEscape.configuration.on_game_complete
      BreakEscape.configuration.on_game_complete = ->(game) { fired << game.id }
    end

    teardown do
      BreakEscape.configuration.on_game_complete = @saved_hook
    end

    def scenario(gate: nil, flag: false, screen: 'bond_visualiser')
      aim = { 'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active', 'missionConclusion' => true,
              'conclusionScreen' => { 'type' => screen },
              'tasks' => [{ 'taskId' => 't1', 'title' => 'One', 'type' => 'custom', 'status' => 'active' },
                          { 'taskId' => 't2', 'title' => 'Two', 'type' => 'custom', 'status' => 'active' }] }
      aim['concludeRequires'] = { 'globals' => [gate] } if gate
      aim['tasks'] << { 'taskId' => 'flag_task', 'title' => 'Flag', 'type' => 'submit_flags', 'status' => 'active',
                        'targetFlags' => ['flag{one}'] } if flag
      { 'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'locked' => false, 'connections' => {}, 'objects' => [], 'npcs' => [] } },
        'objectives' => [aim,
                         { 'aimId' => 'side', 'title' => 'Side', 'status' => 'active',
                           'tasks' => [{ 'taskId' => 'c1', 'title' => 'Collect', 'type' => 'collect_items',
                                         'status' => 'active', 'targetCount' => 3 }] }] }
    end

    def new_game(**opts)
      game = Game.create!(mission: @mission, player: @player, scenario_data: scenario(**opts),
                          player_state: PLAYER_STATE.deep_dup)
      @fired.clear
      game
    end

    def set_gate(game, name = 'gate')
      game.player_state['globalVariables'][name] = true
      game.save!
    end

    def play_to_end(game)
      game.complete_task!('t1')
      game.complete_task!('t2')
    end

    # An old-shape row: column set by hand, no key, state as given.
    def old_row(objectives_state:, **opts)
      game = new_game(**opts)
      state = game.player_state.merge('objectivesState' => objectives_state)
      game.update_columns(player_state: state, mission_concluded_at: STAMP, status: 'completed', completed_at: STAMP)
      @fired.clear
      Game.find(game.id)
    end

    def after_stamp(secs = 60)
      (STAMP + secs).iso8601
    end

    def stored(game)
      game.reload.player_state[KEY]
    end

    def raise_on_legacy(game)
      game.define_singleton_method(:legacy_run_concluded?) { raise 'legacy rule consulted' }
    end

    # --- first conclusion writes false ---------------------------------------

    test 'first conclusion by the aim writes the key false' do
      game = new_game
      refute game.player_state.key?(KEY), 'a fresh game has no key'
      assert play_to_end(game)[:missionConcluded]
      assert_equal false, stored(game)
      assert game.run_concluded?
    end

    test 'first conclusion by /conclude writes the key false' do
      game = new_game
      assert game.conclude_mission![:concluded]
      assert_equal false, stored(game)
    end

    test 'first conclusion by a flag task writes the key false' do
      game = new_game(flag: true)
      play_to_end(game)
      game.process_flag_task_completions!(['flag{one}'])
      assert game.reload.mission_concluded_at.present?
      assert_equal false, stored(game)
    end

    # --- a game concluded after the fix never asks the legacy rule -----------

    test 'a game concluded after the fix never consults the legacy rule' do
      game = new_game
      raise_on_legacy(game)
      play_to_end(game)
      assert game.run_concluded?
      assert game.replays_credits?
      game.complete_task!('t2') # re-post of the final task
      game.reset_player_state!
      refute game.run_concluded?
      set_gate_free = game.reload
      raise_on_legacy(set_gate_free)
      play_to_end(set_gate_free)
      assert set_gate_free.run_concluded?
      reloaded = Game.find(game.id)
      raise_on_legacy(reloaded)
      assert reloaded.run_concluded?
      assert reloaded.replays_credits?
    end

    # --- restarted run, aim route --------------------------------------------

    test 'restarted run: the final complete_task! concludes again and leaves the column and hook alone' do
      game = new_game
      play_to_end(game)
      first_at = game.reload.mission_concluded_at
      first_snapshot = game.player_state['storySnapshot']['at']
      @fired.clear
      game.reset_player_state!
      assert_equal true, stored(game)
      sleep 0.01

      game.reload.complete_task!('t1')
      answer = game.complete_task!('t2')
      game.reload

      assert answer[:missionConcluded], 'the ending opens live'
      assert_equal false, game.player_state[KEY]
      assert_equal first_at, game.mission_concluded_at
      assert_empty @fired, 'on_game_complete does not fire again'
      refute_equal first_snapshot, game.player_state['storySnapshot']['at'], 'the story snapshot is rewritten'
      assert game.run_concluded?
    end

    test 'restarted run with concludeRequires unmet: warning, key stays true' do
      game = new_game(gate: 'gate')
      set_gate(game)
      play_to_end(game)
      assert_equal false, stored(game)
      game.reset_player_state!
      game.reload.complete_task!('t1')
      answer = game.complete_task!('t2')
      assert_equal false, answer[:missionConcluded]
      assert answer[:warning].present?
      assert_equal true, stored(game)
    end

    test 'restarted run concludes once the gate is met again' do
      game = new_game(gate: 'gate')
      set_gate(game)
      play_to_end(game)
      game.reset_player_state!
      game.reload
      set_gate(game)
      game.complete_task!('t1')
      assert game.complete_task!('t2')[:missionConcluded]
      assert_equal false, stored(game)
    end

    test 'restarted run, flag route: process_flag_task_completions! concludes, column and hook unchanged' do
      game = new_game(flag: true)
      play_to_end(game)
      game.process_flag_task_completions!(['flag{one}'])
      first_at = game.reload.mission_concluded_at
      @fired.clear
      game.reset_player_state!
      game.reload
      play_to_end(game)
      assert_equal true, stored(game)
      game.process_flag_task_completions!(['flag{one}'])
      game.reload
      assert_equal false, game.player_state[KEY]
      assert_equal first_at, game.mission_concluded_at
      assert_empty @fired
    end

    test 'Already completed on a restarted run has no missionConcludedAt, and has it after re-conclusion' do
      game = new_game
      play_to_end(game)
      game.reset_player_state!
      game.reload.complete_task!('t1')
      mid = game.complete_task!('t1')
      assert_equal 'Already completed', mid[:message]
      assert_equal false, mid[:missionConcluded]
      refute mid.key?(:missionConcludedAt)

      game.complete_task!('t2')
      later = game.complete_task!('t2')
      assert_equal 'Already completed', later[:message]
      assert later.key?(:missionConcludedAt)
      assert_equal game.mission_concluded_at.iso8601, later[:missionConcludedAt]
    end

    test 'Already completed re-post concludes a restarted run whose gate global arrived late' do
      game = new_game(gate: 'gate')
      set_gate(game)
      play_to_end(game)
      game.reset_player_state!
      game.reload
      play_to_end(game)
      assert_equal true, stored(game)
      set_gate(game)
      answer = game.complete_task!('t2')
      assert answer[:missionConcluded]
      assert answer.key?(:missionConcludedAt)
      assert_equal false, stored(game)
    end

    test 'skip_task! on a restarted run can report the conclusion' do
      game = new_game
      play_to_end(game)
      game.reset_player_state!
      game.reload.complete_task!('t1')
      answer = game.skip_task!('t2')
      assert answer[:success]
      assert answer[:missionConcluded]
      assert_equal false, stored(game)
    end

    test 'a second conclusion sets the key false again, a second reset true again' do
      game = new_game
      play_to_end(game)
      assert_equal false, stored(game)
      game.reset_player_state!
      assert_equal true, stored(game)
      game.reload
      play_to_end(game)
      assert_equal false, stored(game)
      game.reset_player_state!
      assert_equal true, stored(game)
    end

    test 'a re-concluded run with its conclusion aim open still reads concluded: the key decides' do
      game = new_game
      play_to_end(game)
      game.reset_player_state!
      game.reload.conclude_mission!
      game.reload
      assert game.player_state['objectivesState'].blank? || game.player_state.dig('objectivesState', 'aims', 'finish').nil?
      assert_equal false, game.player_state[KEY]
      assert game.run_concluded?
      assert game.replays_credits?
    end

    # --- conclude_mission! on a restarted run --------------------------------

    test 'conclude_mission! on a restarted run closes it, answers already, and skips the flag gate (D1)' do
      game = new_game(flag: true)
      play_to_end(game)
      game.process_flag_task_completions!(['flag{one}'])
      first = game.reload.slice(:mission_concluded_at, :status, :completed_at, :score)
      @fired.clear
      game.reset_player_state!
      first_score = game.reload.score
      result = game.conclude_mission!
      assert_equal({ concluded: true, already: true, missing: [] }, result)
      game.reload
      assert_equal false, game.player_state[KEY]
      assert_equal first.except(:score), game.slice(:mission_concluded_at, :status, :completed_at)
      assert_equal first_score, game.score
      assert_empty @fired
    end

    test 'with restarted_run_may_reconclude? false the answer is unchanged and the key stays true (the OQ5 seam)' do
      game = new_game
      play_to_end(game)
      game.reset_player_state!
      game.reload
      game.define_singleton_method(:restarted_run_may_reconclude?) { |_aim| false }
      assert_equal({ concluded: true, already: true, missing: [] }, game.conclude_mission!)
      assert_equal true, stored(game)
    end

    test 'conclude_mission! on a never-restarted concluded game leaves the key false' do
      game = new_game
      play_to_end(game)
      assert game.conclude_mission![:already]
      assert_equal false, stored(game)
    end

    # --- backstop adoption ---------------------------------------------------

    def in_play_state
      { 'aims' => {}, 'tasks' => { 'x' => { 'status' => 'completed', 'completedAt' => after_stamp } }, 'itemCounts' => {} }
    end

    def adopted?(game)
      stored(game) == true
    end

    test 'backstop: each writer stamps true on the first write of an old reset row' do
      writers = {
        'complete_task!' => ->(g) { g.complete_task!('t1') },
        'skip_task!' => ->(g) { g.skip_task!('t1') },
        'update_task_progress!' => ->(g) { g.update_task_progress!('c1', 1) },
        'unlock_objective!' => ->(g) { g.unlock_objective!('task', 't1') },
        'process_flag_task_completions!' => ->(g) { g.process_flag_task_completions!(['flag{one}']) }
      }
      writers.each do |name, call|
        game = old_row(objectives_state: in_play_state, flag: true)
        refute game.run_concluded?, "#{name}: fixture reads in play"
        refute game.player_state.key?(KEY)
        call.call(game)
        game.save!
        assert_equal true, stored(game), "#{name} stamps the key"
      end
    end

    test 'backstop: conclude_mission! on an old reset row stamps true and then closes the run' do
      game = old_row(objectives_state: in_play_state)
      refute game.run_concluded?
      assert game.conclude_mission![:already]
      assert_equal false, stored(game)
      assert game.run_concluded?
    end

    test 'backstop: playing on to the end of an adopted old row answers missionConcluded true' do
      game = old_row(objectives_state: in_play_state)
      refute game.run_concluded?
      game.complete_task!('t1')
      assert_equal true, stored(game)
      assert game.complete_task!('t2')[:missionConcluded]
      assert_equal false, stored(game)
    end

    test 'backstop: a never-reset old concluded row is never stamped by any writer' do
      concluded_state = { 'aims' => { 'finish' => { 'status' => 'completed', 'completedAt' => after_stamp(-60) } },
                          'tasks' => { 't1' => { 'status' => 'completed', 'completedAt' => after_stamp(-60) } } }
      {
        'complete_task!' => ->(g) { g.complete_task!('t1') },
        'skip_task!' => ->(g) { g.skip_task!('t2') },
        'update_task_progress!' => ->(g) { g.update_task_progress!('c1', 1) },
        'unlock_objective!' => ->(g) { g.unlock_objective!('task', 't1') },
        'conclude_mission!' => ->(g) { g.conclude_mission! }
      }.each do |name, call|
        game = old_row(objectives_state: concluded_state.deep_dup)
        assert game.run_concluded?
        call.call(game)
        game.save!
        refute game.reload.player_state.key?(KEY), "#{name} must not write the key"
      end
    end

    test 'backstop: the Already completed answer warns on a restarted run whose gate is unmet' do
      game = new_game(gate: 'gate')
      play_to_end(game)
      game.update_columns(player_state: game.player_state.merge(KEY => true),
                          mission_concluded_at: STAMP, status: 'completed', completed_at: STAMP)
      game = Game.find(game.id)
      assert game.run_restarted?
      answer = game.complete_task!('t2')
      assert_equal 'Already completed', answer[:message]
      assert answer[:warning].present?, 'the warning follows the run, not the host column'
    end

    # --- state size ----------------------------------------------------------

    test 'a fresh game has no key; a concluded game has exactly one more top-level key' do
      game = new_game
      refute game.player_state.key?(KEY)
      before = game.player_state.keys
      play_to_end(game)
      after = game.reload.player_state.keys
      extra = after - before
      assert_includes extra, KEY
      assert_equal 1, (extra & [KEY]).size
      assert_equal 1, game.player_state.keys.count(KEY)
    end

    test 'after reset, play, re-conclusion and a second reset only the one boolean is added to a fresh game' do
      fresh_keys = new_game.player_state.keys
      game = new_game
      play_to_end(game)
      game.reset_player_state!
      game.reload
      play_to_end(game)
      game.reset_player_state!
      game.reload
      # reset keeps the story snapshot and the unlocked avatars on purpose
      extra = game.player_state.keys - fresh_keys - %w[storySnapshot unlockedAvatars]
      assert_equal [KEY], extra
      assert_equal true, game.player_state[KEY]
      assert_equal 1, game.player_state.keys.count(KEY)
    end

    # --- forged input never sets the key through a 1b path -------------------

    test 'a forged key in validation data never reaches the stored key' do
      game = new_game
      game.complete_task!('t1', { KEY => true, 'restartedAfterConclusion' => true })
      refute game.reload.player_state.key?(KEY)

      play_to_end(game)
      assert_equal false, stored(game)
      game.complete_task!('t2', { KEY => true })
      game.conclude_mission!
      assert_equal false, stored(game), 'a concluded run keeps false'
    end

    test 'a restarted run is not closed by validation data carrying the key false' do
      game = new_game
      play_to_end(game)
      game.reset_player_state!
      game.reload.complete_task!('t1', { KEY => false })
      assert_equal true, stored(game)
    end
  end
end
