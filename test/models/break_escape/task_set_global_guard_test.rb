require 'test_helper'
require_relative '../../support/fake_hacktivity_vm'

module BreakEscape
  # Server trust plan S6 (F8): an untrusted completion never writes a server-owned global from the
  # task's onComplete.setGlobal. A trusted completion (creditOnPass, the flag path) still does, and an
  # ordinary global is unaffected either way.
  class TaskSetGlobalGuardTest < ActiveSupport::TestCase
    OWNED = 'kp_badge_tailgated'.freeze # a creditOnPass global: server-owned, client-readable
    OTHER = 'kp_records_cloned'.freeze # a second creditOnPass global, written only by a task's onComplete here
    FLAG  = 'flag{one}'.freeze

    def scenario
      {
        'startRoom' => 'lobby',
        'globalVariables' => { OWNED => false, OTHER => false, 'plain_global' => false, 'se_captures' => 0, 'from_flags' => false },
        'flags' => { 'target_vm' => { 'flag_1' => FLAG } },
        'objectives' => [{ 'aimId' => 'a1', 'title' => 'A', 'tasks' => [
          { 'taskId' => 'forge', 'title' => 'Forge', 'type' => 'manual', 'status' => 'active',
            'onComplete' => { 'setGlobal' => { OWNED => true, 'se_captures' => 9, 'plain_global' => true } } },
          { 'taskId' => 'credit_task', 'title' => 'Credited', 'type' => 'manual', 'status' => 'active',
            'onComplete' => { 'setGlobal' => { OTHER => true } } },
          { 'taskId' => 'flags', 'title' => 'Flags', 'type' => 'submit_flags', 'status' => 'active',
            'targetFlags' => ['target_vm:flag_1'],
            'onComplete' => { 'setGlobal' => { OWNED => true, 'from_flags' => true } } }
        ] }],
        'rooms' => {
          'lobby' => {
            'type' => 'room_office', 'connections' => { 'north' => 'vault' },
            'doors' => [{ 'connectedRoom' => 'vault', 'direction' => 'north', 'requires' => 'badge',
                          'gate' => { 'openFor' => ['len'], 'openRadius' => 72, 'playerMayPassIf' => 'x',
                                      'creditOnPass' => {
                                        'viaPass' => { 'setGlobal' => { OWNED => true }, 'completeTask' => 'credit_task' },
                                        'viaCredential' => { 'setGlobal' => { OTHER => true } }
                                      } } }],
            'objects' => [{ 'type' => 'flag-station', 'id' => 'station_a', 'name' => 'Station A',
                            'acceptsVms' => ['target_vm'], 'flags' => ['target_vm:flag_1'] }]
          },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'rfid', 'requires' => 'badge', 'objects' => [] }
        }
      }
    end

    def build
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: scenario, player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
    end

    def globals(game)
      game.reload.player_state['globalVariables'] || {}
    end

    test 'an untrusted completion leaves a server-owned global unset and still applies a plain one' do
      game = build
      assert game.server_owned_global_name?(OWNED)
      assert game.server_owned_global_name?('se_captures')
      assert game.complete_task!('forge', {}, trusted: false)[:success]
      g = globals(game)
      refute_equal true, g[OWNED]
      refute_equal 9, g['se_captures']
      assert_equal true, g['plain_global']
    end

    test 'a creditOnPass completion (trusted) writes the server-owned global from onComplete' do
      game = build
      assert game.server_owned_global_name?(OTHER)
      refute_equal true, globals(game)[OTHER]
      assert game.send(:apply_credit_on_pass!, 'vault', 'viaPass')
      g = globals(game)
      assert_equal 'completed', game.reload.player_state.dig('objectivesState', 'tasks', 'credit_task', 'status')
      assert_equal true, g[OWNED]
      assert_equal true, g[OTHER] # only the credited task's onComplete sets it
    end

    test 'the guard and the sync read-only list share one name list (pp_disguise included)' do
      game = build
      game.define_singleton_method(:wearable_read_only_globals) { %w[worn_x pp_disguise] }
      assert game.server_owned_global_name?('pp_disguise')
      game.merge_global_variables!('pp_disguise' => 'forged', 'plain_global' => true, OWNED => true)
      g = game.player_state['globalVariables']
      refute g.key?('pp_disguise')
      refute_equal true, g[OWNED]
      assert_equal true, g['plain_global']
    end

    test 'the flag path still applies a server-owned setGlobal' do
      game = build
      assert game.submit_flag(FLAG)[:success]
      result = game.process_flag_task_completions!(['target_vm:flag_1'])
      game.save!
      assert_includes result[:completed_tasks], 'flags'
      g = globals(game)
      assert_equal 'completed', game.reload.player_state.dig('objectivesState', 'tasks', 'flags', 'status')
      assert_equal true, g[OWNED]
      assert_equal true, g['from_flags']
    end

    test 'process_task_completion requires the trusted keyword' do
      game = build
      task = scenario['objectives'].first['tasks'].first
      assert_raises(ArgumentError) { game.send(:process_task_completion, task) }
    end
  end
end
