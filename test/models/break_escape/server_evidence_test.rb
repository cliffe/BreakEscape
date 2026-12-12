require 'test_helper'
require 'set'

module BreakEscape
  # Server trust S1: BreakEscape::ServerEvidence (plan section 3). Runtime half (met?/unmet against a
  # game's records) and the static half the validator calls (validate). Anything malformed, unknown or
  # absent is not met.
  class ServerEvidenceTest < ActiveSupport::TestCase
    SE = BreakEscape::ServerEvidence

    SCENARIO = {
      'startRoom' => 'lobby',
      'importGlobals' => [{ 'from' => 'm01_first_contact', 'name' => 'met_rival', 'as' => 'rival_met_before' }],
      'globalVariables' => { 'plain_flag' => false, 'rival_met_before' => false, 'tailgated' => false,
                             'se_captures' => 0 },
      'flags' => { 'vm1' => { 'flag_1' => 'flag{root}' } },
      'objectives' => [
        { 'aimId' => 'a1', 'title' => 'A1', 'status' => 'active', 'tasks' => [
          { 'taskId' => 't_unlock_vault', 'title' => 'Vault', 'type' => 'unlock_room', 'targetRoom' => 'vault', 'status' => 'active' },
          { 'taskId' => 't_unlock_open', 'title' => 'Open', 'type' => 'unlock_room', 'targetRoom' => 'open_room', 'status' => 'active' },
          { 'taskId' => 't_enter_bio', 'title' => 'Bio', 'type' => 'enter_room', 'targetRoom' => 'bio_room', 'status' => 'active' },
          { 'taskId' => 't_safe', 'title' => 'Safe', 'type' => 'unlock_object', 'targetObject' => 'safe', 'status' => 'active' },
          { 'taskId' => 't_flag', 'title' => 'Flag', 'type' => 'submit_flags', 'targetFlags' => ['vm1:flag_1'], 'status' => 'active' },
          { 'taskId' => 't_station', 'title' => 'Station', 'type' => 'submit_flags', 'targetFlags' => ['drop:vm1-flag1'], 'status' => 'active' },
          { 'taskId' => 't_custom', 'title' => 'Custom', 'type' => 'custom', 'status' => 'active' },
          { 'taskId' => 't_manual', 'title' => 'Manual', 'type' => 'manual', 'status' => 'active' },
          { 'taskId' => 't_collect', 'title' => 'Collect', 'type' => 'collect_items', 'targetItems' => ['key'], 'status' => 'active' },
          { 'taskId' => 't_talk', 'title' => 'Talk', 'type' => 'npc_conversation', 'targetNPC' => 'guard', 'status' => 'active' },
          { 'taskId' => 'tailgate_in', 'title' => 'Tailgate', 'type' => 'manual', 'status' => 'active' }
        ] }
      ],
      'rooms' => {
        'lobby' => {
          'type' => 'room_office', 'locked' => false,
          'connections' => { 'north' => %w[vault open_room], 'east' => 'bio_room' },
          'doors' => [{ 'connectedRoom' => 'vault', 'direction' => 'north',
                        'gate' => { 'openFor' => ['guard'], 'playerMayPassIf' => 'tailgated',
                                    'creditOnPass' => { 'viaPass' => { 'setGlobal' => { 'tailgated_credit' => true },
                                                                       'completeTask' => 'tailgate_in' } } } }],
          'objects' => [
            { 'type' => 'safe', 'id' => 'safe', 'name' => 'Safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234' },
            { 'type' => 'pc', 'id' => 'pc_login', 'name' => 'PC', 'locked' => true, 'lockType' => 'login' },
            { 'type' => 'pc', 'id' => 'jack_1', 'name' => 'Wall jack', 'networkJack' => true },
            { 'type' => 'key', 'id' => 'vault_key', 'name' => 'Key', 'opens_lock' => 'vault_lock', 'takeable' => true }
          ],
          'npcs' => [
            { 'id' => 'guard', 'displayName' => 'Guard', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 } },
            { 'id' => 'ghost', 'displayName' => 'Ghost', 'npcType' => 'person', 'koImmune' => true, 'position' => { 'x' => 4, 'y' => 3 } }
          ]
        },
        'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vault_lock', 'objects' => [] },
        'open_room' => { 'type' => 'room_office', 'locked' => false, 'objects' => [] },
        'bio_room' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'biometric', 'objects' => [] }
      }
    }.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
    end

    def game(state = {}, scenario: SCENARIO)
      base = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
               'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
               'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      create_access_game(mission: @mission, player: @player, scenario: scenario, player_state: base.merge(state))
    end

    def done(*ids)
      { 'tasks' => ids.to_h { |id| [id, { 'status' => 'completed' }] }, 'aims' => {} }
    end

    def met?(state, spec)
      g = game(state)
      # creation rebuilds the import list from scenario importedGlobals; set it as a seeded game has it
      g.player_state['importedGlobalNames'] = state['importedGlobalNames'] if state.key?('importedGlobalNames')
      g.player_state['globalVariables'] = state['globalVariables'] if state.key?('globalVariables')
      SE.met?(g, spec)
    end

    # ---- one kind at a time ----------------------------------------------------------------

    test 'task: completed server-checked task is met, not-completed is not' do
      assert met?({ 'objectivesState' => done('t_unlock_vault') }, { 'task' => 't_unlock_vault' })
      refute met?({}, { 'task' => 't_unlock_vault' })
      assert met?({ 'objectivesState' => done('t_flag') }, { 'task' => 't_flag' }), 'submit_flags is server-checked'
      assert met?({ 'objectivesState' => done('t_safe') }, { 'task' => 't_safe' })
    end

    test 'task: a creditOnPass task counts once completed' do
      assert met?({ 'objectivesState' => done('tailgate_in') }, { 'task' => 'tailgate_in' })
    end

    test 'task: custom, manual, collect_items and npc_conversation are refused even when completed' do
      %w[t_custom t_manual t_collect t_talk].each do |id|
        refute met?({ 'objectivesState' => done(id) }, { 'task' => id }), "#{id} must not count"
      end
    end

    test 'task: a completed unlock_room task whose room is unlocked outright is not evidence' do
      refute met?({ 'objectivesState' => done('t_unlock_open') }, { 'task' => 't_unlock_open' })
      refute met?({ 'objectivesState' => done('t_enter_bio') }, { 'task' => 't_enter_bio' }), 'biometric room'
    end

    test 'task: an unknown task id is not met' do
      refute met?({ 'objectivesState' => done('nope') }, { 'task' => 'nope' })
    end

    test 'flag: a vm:flag_N ref is met only when the resolved flag was submitted' do
      refute met?({}, { 'flag' => 'vm1:flag_1' })
      assert met?({ 'submitted_flags' => ['flag{root}'] }, { 'flag' => 'vm1:flag_1' })
      assert met?({ 'submitted_flags' => ['FLAG{ROOT}'] }, { 'flag' => 'vm1:flag_1' }), 'case-insensitive like flag_submitted?'
      refute met?({ 'submitted_flags' => ['flag{root}'] }, { 'flag' => 'vm1:flag_2' }), 'unresolved ref'
      refute met?({ 'submitted_flags' => ['flag{root}'] }, { 'flag' => 'no_colon' })
    end

    # H1: the station form (the targetFlags form every deployed task uses) through the real /flags record.
    test 'flag: a station ref a submit_flags task lists is met once the server records the match' do
      g = game({})
      refute SE.met?(g, { 'flag' => 'drop:vm1-flag1' })
      g.send(:process_flag_task_completions!, ['drop:vm1-flag1'])
      assert_equal ['drop:vm1-flag1'], g.player_state.dig('flag_task_matches', 't_station')
      assert SE.met?(g, { 'flag' => 'drop:vm1-flag1' })
      refute SE.met?(g, { 'flag' => 'drop:vm1-flag2' }), 'a ref no task lists'
    end

    test 'flag: a station ref is not met by a submitted value or a client task record alone' do
      refute met?({ 'submitted_flags' => ['drop:vm1-flag1', 'flag{root}'] }, { 'flag' => 'drop:vm1-flag1' })
      refute met?({ 'objectivesState' => { 'tasks' => { 't_station' => { 'submittedFlags' => ['drop:vm1-flag1'] } }, 'aims' => {} } },
                  { 'flag' => 'drop:vm1-flag1' })
    end

    test 'flag: the validator accepts exactly the refs the server can meet' do
      assert_empty errors(check({ 'flag' => 'drop:vm1-flag1' })), 'listed by a submit_flags task'
      assert_empty errors(check({ 'flag' => 'vm1:flag_1' }))
      assert_empty errors(check({ 'flag' => 'vm1:flag_7' })), 'the VM is under flags; values arrive with the VM set'
      assert(errors(check({ 'flag' => 'drop:vm1-flag9' })).any? { |m| m.include?('unknown flag ref') }, 'station ref no task lists')
      assert(errors(check({ 'flag' => 'vm1:root_flag' })).any?, 'not the flag_N form and listed by no task')
      assert(errors(check({ 'flag' => 'vm9:flag_1' })).any?, 'VM not under flags')
      s = SCENARIO.deep_dup
      s['objectives'][0]['tasks'] << { 'taskId' => 't_cust_flag', 'title' => 'C', 'type' => 'custom', 'targetFlags' => ['x:y'], 'status' => 'active' }
      assert(errors(check({ 'flag' => 'x:y' }, scenario: s)).any?, 'only a submit_flags task makes a ref known')
    end

    test 'roomUnlocked: in unlockedRooms and a known room' do
      assert met?({ 'unlockedRooms' => %w[lobby vault] }, { 'roomUnlocked' => 'vault' })
      refute met?({}, { 'roomUnlocked' => 'vault' })
      refute met?({ 'unlockedRooms' => %w[lobby ghost_room] }, { 'roomUnlocked' => 'ghost_room' }), 'room not in scenario'
    end

    test 'roomReached: unlocked, route room or saved currentRoom' do
      assert met?({ 'unlockedRooms' => %w[lobby vault] }, { 'roomReached' => 'vault' })
      assert met?({ 'currentRoom' => 'vault' }, { 'roomReached' => 'vault' })
      assert met?({ 'npcRouteRooms' => ['vault'] }, { 'roomReached' => 'vault' })
      refute met?({}, { 'roomReached' => 'vault' })
      refute met?({ 'currentRoom' => 'nowhere' }, { 'roomReached' => 'nowhere' })
    end

    test 'objectUnlocked: in unlockedObjects' do
      assert met?({ 'unlockedObjects' => ['safe'] }, { 'objectUnlocked' => 'safe' })
      refute met?({}, { 'objectUnlocked' => 'safe' })
    end

    test 'signedIn: any listed PC counts' do
      assert met?({ 'signedInPcs' => ['pc_login'] }, { 'signedIn' => 'pc_login' })
      assert met?({ 'signedInPcs' => ['pc_login'] }, { 'signedIn' => %w[other_pc pc_login] }), 'a list means any'
      refute met?({}, { 'signedIn' => 'pc_login' })
      refute met?({ 'signedInPcs' => ['pc_login'] }, { 'signedIn' => %w[a b] })
    end

    test 'foothold: id in gainedFootholds' do
      assert met?({ 'gainedFootholds' => ['jack_1'] }, { 'foothold' => 'jack_1' })
      refute met?({}, { 'foothold' => 'jack_1' })
    end

    test 'npcKo: needs the KO record and a claimable (met) NPC' do
      ko = { 'encounteredNPCs' => ['guard'], 'npcHostility' => { 'guard' => { 'ko' => true } } }
      assert met?(ko, { 'npcKo' => 'guard' })
      refute met?({ 'encounteredNPCs' => ['guard'] }, { 'npcKo' => 'guard' }), 'no KO record'
      refute met?({ 'npcHostility' => { 'guard' => { 'ko' => true } } }, { 'npcKo' => 'guard' }), 'never met'
      refute met?({ 'encounteredNPCs' => ['ghost'], 'npcHostility' => { 'ghost' => { 'ko' => true } } },
                  { 'npcKo' => 'ghost' }), 'koImmune'
      assert met?({ 'encounteredNPCs' => ['guard'], 'room_states' => { 'lobby' => { 'npc_states' => { 'guard' => { 'isKO' => true } } } } },
                  { 'npcKo' => 'guard' }), 'room-state KO record'
    end

    test 'npcMet: id in encounteredNPCs' do
      assert met?({ 'encounteredNPCs' => ['guard'] }, { 'npcMet' => 'guard' })
      refute met?({}, { 'npcMet' => 'guard' })
    end

    test 'serverGlobal: a server-owned global, truthy or equals' do
      assert met?({ 'importedGlobalNames' => ['rival_met_before'], 'globalVariables' => { 'rival_met_before' => true } },
                  { 'serverGlobal' => { 'name' => 'rival_met_before' } })
      assert met?({ 'importedGlobalNames' => ['rival_met_before'], 'globalVariables' => { 'rival_met_before' => 'yes' } },
                  { 'serverGlobal' => { 'name' => 'rival_met_before', 'equals' => 'yes' } }), 'imported global with equals'
      refute met?({ 'importedGlobalNames' => ['rival_met_before'], 'globalVariables' => { 'rival_met_before' => 'no' } },
                  { 'serverGlobal' => { 'name' => 'rival_met_before', 'equals' => 'yes' } })
      assert met?({ 'globalVariables' => { 'tailgated_credit' => true } }, { 'serverGlobal' => { 'name' => 'tailgated_credit' } }), 'creditOnPass'
      assert met?({ 'globalVariables' => { 'se_captures' => 2 } }, { 'serverGlobal' => { 'name' => 'se_captures' } }), 'the named constant'
      refute met?({ 'importedGlobalNames' => ['rival_met_before'], 'globalVariables' => { 'rival_met_before' => false } }, { 'serverGlobal' => { 'name' => 'rival_met_before' } })
    end

    test 'serverGlobal: a plain global is never met, even when true' do
      refute met?({ 'globalVariables' => { 'plain_flag' => true } }, { 'serverGlobal' => { 'name' => 'plain_flag' } })
      refute met?({ 'globalVariables' => { 'plain_flag' => true } },
                  { 'serverGlobal' => { 'name' => 'plain_flag', 'equals' => true } })
    end

    test 'holding: an unforged inventory item with that id' do
      assert met?({ 'inventory' => [{ 'type' => 'key', 'id' => 'vault_key', 'name' => 'Key' }] }, { 'holding' => 'vault_key' })
      assert met?({ 'inventory' => [{ 'type' => 'key', 'scenarioData' => { 'id' => 'vault_key' } }] }, { 'holding' => 'vault_key' })
      refute met?({}, { 'holding' => 'vault_key' })
    end

    # m5: one identity rule, has_key_in_inventory?'s, on both sides
    test 'holding: a key is addressed by its opens_lock as well as its id, at runtime and in the validator' do
      key = { 'type' => 'key', 'opens_lock' => 'vault_lock', 'name' => 'Key' }
      assert met?({ 'inventory' => [key] }, { 'holding' => 'vault_lock' })
      assert met?({ 'inventory' => [{ 'type' => 'key', 'scenarioData' => key }] }, { 'holding' => 'vault_lock' })
      assert met?({ 'inventory' => [{ 'type' => 'key', 'id' => 'vault_key', 'opens_lock' => 'vault_lock' }] }, { 'holding' => 'vault_key' })
      refute met?({ 'inventory' => [key] }, { 'holding' => 'vault_key' }), 'no id on this copy'
      refute met?({ 'inventory' => [key.merge('clientAdded' => true)] }, { 'holding' => 'vault_lock' }), 'forged'

      assert_empty errors(check({ 'holding' => 'vault_lock' })), 'the lobby key opens vault_lock'
      assert(warnings(check({ 'holding' => 'vault_lock' })).any? { |m| m.include?('the item is free') })
      assert(errors(check({ 'holding' => 'vault' })).any? { |m| m.include?('no item with that id') })
    end

    test 'holding: the validator identity helper equals ItemIdentity.identity_candidates' do
      [{ 'id' => 'a' }, { 'opens_lock' => 'l' }, { 'id' => 'a', 'opens_lock' => 'l' }, { 'key_id' => 'k' },
       { 'id' => 'a', 'opens_lock' => 'l', 'key_id' => 'k' }, { 'opens_lock' => '', 'key_id' => 'k' }, { 'id' => '' },
       { 'id' => 'a', 'opens_lock' => 'a' }, { 'id' => 3 }, {}].each do |item|
        assert_equal BreakEscape::ItemIdentity.identity_candidates(item), SE.holding_ids(item), item.inspect
      end
    end

    test 'holding: notepads, decor and dispensed items never count' do
      [{ 'type' => 'notepad', 'id' => 'vault_key' },
       { 'type' => 'cup', 'id' => 'vault_key', 'decor' => true },
       { 'type' => 'drink', 'id' => 'vault_key', 'dispensed' => true }].each do |item|
        refute met?({ 'inventory' => [item] }, { 'holding' => 'vault_key' }), item.inspect
      end
    end

    # ---- combinators ----------------------------------------------------------------------

    test 'a list value means all of them' do
      spec = { 'roomUnlocked' => %w[vault open_room] }
      refute met?({ 'unlockedRooms' => %w[lobby vault] }, spec)
      assert met?({ 'unlockedRooms' => %w[lobby vault open_room] }, spec)
    end

    test 'an array of specs means all must be met' do
      spec = [{ 'roomUnlocked' => 'vault' }, { 'npcMet' => 'guard' }]
      refute met?({ 'unlockedRooms' => %w[lobby vault] }, spec)
      assert met?({ 'unlockedRooms' => %w[lobby vault], 'encounteredNPCs' => ['guard'] }, spec)
    end

    test 'anyOf needs one; nested all-of inside anyOf and the reverse' do
      spec = { 'anyOf' => [{ 'roomUnlocked' => 'vault' }, [{ 'npcMet' => 'guard' }, { 'objectUnlocked' => 'safe' }]] }
      refute met?({}, spec)
      assert met?({ 'unlockedRooms' => %w[lobby vault] }, spec)
      refute met?({ 'encounteredNPCs' => ['guard'] }, spec), 'half of the nested all-of'
      assert met?({ 'encounteredNPCs' => ['guard'], 'unlockedObjects' => ['safe'] }, spec)

      nested = [{ 'anyOf' => [{ 'roomUnlocked' => 'vault' }, { 'roomUnlocked' => 'open_room' }] }, { 'npcMet' => 'guard' }]
      refute met?({ 'unlockedRooms' => %w[lobby vault] }, nested)
      assert met?({ 'unlockedRooms' => %w[lobby open_room], 'encounteredNPCs' => ['guard'] }, nested)
    end

    # ---- unmet strings --------------------------------------------------------------------

    test 'unmet names what is missing, short and without scenario text' do
      g = game({ 'unlockedRooms' => %w[lobby vault] })
      assert_empty SE.unmet(g, { 'roomUnlocked' => 'vault' })
      assert_equal ['npcMet:guard'], SE.unmet(g, [{ 'roomUnlocked' => 'vault' }, { 'npcMet' => 'guard' }])
      assert_equal ['signedIn:a|b'], SE.unmet(g, { 'signedIn' => %w[a b] })
      assert_equal ['serverGlobal:plain_flag'], SE.unmet(g, { 'serverGlobal' => { 'name' => 'plain_flag' } })
      assert_equal ['anyOf(npcMet:guard|foothold:jack_1)'], SE.unmet(g, { 'anyOf' => [{ 'npcMet' => 'guard' }, { 'foothold' => 'jack_1' }] })
    end

    # ---- fail closed ----------------------------------------------------------------------

    test 'malformed, empty, unknown and mixed specs are not met' do
      state = { 'unlockedRooms' => %w[lobby vault], 'encounteredNPCs' => ['guard'] }
      [nil, '', 'vault', 42, {}, [], { 'anyOf' => [] }, { 'anyOf' => 'x' }, { 'bogus' => 'vault' },
       { 'roomUnlocked' => 'vault', 'npcMet' => 'guard' }, { 'roomUnlocked' => [] }, { 'roomUnlocked' => '' },
       { 'roomUnlocked' => 5 }, { 'roomUnlocked' => ['vault', nil] }, { 'serverGlobal' => 5 },
       { 'serverGlobal' => { 'name' => 'rival_met_before', 'extra' => 1 } }, { 'serverGlobal' => [] },
       [{ 'roomUnlocked' => 'vault' }, { 'bogus' => 1 }], [{ 'roomUnlocked' => 'vault' }, nil]].each do |spec|
        refute met?(state, spec), "#{spec.inspect} must not be met"
        assert_equal [SE::INVALID], SE.unmet(game(state), spec), "#{spec.inspect} reports invalid"
      end
    end

    test 'an id the scenario lacks is not met even when the record names it' do
      state = { 'unlockedRooms' => %w[lobby ghost], 'unlockedObjects' => ['ghost'], 'encounteredNPCs' => ['ghost'],
                'signedInPcs' => ['ghost'], 'gainedFootholds' => ['ghost'] }
      refute met?(state, { 'roomUnlocked' => 'ghost' })
      refute met?(state, { 'task' => 'ghost' })
      refute met?(state, { 'npcKo' => 'ghost_npc' })
    end

    test 'met? reads and never writes' do
      g = game({ 'unlockedRooms' => %w[lobby vault] })
      before = g.player_state.deep_dup
      SE.met?(g, [{ 'roomUnlocked' => 'vault' }, { 'npcMet' => 'guard' }])
      assert_equal before, g.player_state
      refute g.changed?
    end

    # ---- Game#unmet_conclude_requirements ---------------------------------------------------

    def concluding(requires)
      s = SCENARIO.deep_dup
      s['objectives'] << { 'aimId' => 'end', 'title' => 'End', 'status' => 'active', 'missionConclusion' => true,
                           'concludeRequires' => requires,
                           'tasks' => [{ 'taskId' => 't_end', 'title' => 'End', 'type' => 'manual', 'status' => 'active' }] }
      s
    end

    test 'unmet_conclude_requirements: evidence unmet, met, and mixed with tasksCompleted' do
      scenario = concluding('evidence' => { 'roomUnlocked' => 'vault' })
      assert_equal ['evidence:roomUnlocked:vault'], game({}, scenario: scenario).unmet_conclude_requirements(scenario['objectives'].last)
      assert_empty game({ 'unlockedRooms' => %w[lobby vault] }, scenario: scenario).unmet_conclude_requirements(scenario['objectives'].last)

      mixed = concluding('tasksCompleted' => ['t_flag'], 'evidence' => { 'roomUnlocked' => 'vault' })
      assert_equal %w[task:t_flag evidence:roomUnlocked:vault],
                   game({}, scenario: mixed).unmet_conclude_requirements(mixed['objectives'].last)
      only_evidence = game({ 'objectivesState' => done('t_flag') }, scenario: mixed).unmet_conclude_requirements(mixed['objectives'].last)
      assert_equal ['evidence:roomUnlocked:vault'], only_evidence
    end

    test 'unmet_conclude_requirements: a malformed evidence spec blocks, and {} still passes' do
      bad = concluding('evidence' => { 'bogus' => 'x' })
      assert_equal ["evidence:#{SE::INVALID}"], game({}, scenario: bad).unmet_conclude_requirements(bad['objectives'].last)
      empty = concluding({})
      assert_empty game({}, scenario: empty).unmet_conclude_requirements(empty['objectives'].last)
    end

    # ---- validator half --------------------------------------------------------------------

    OWNED = %w[tailgated rival_met_before tailgated_credit se_captures worn_thing].freeze

    def check(spec, scenario: SCENARIO, owned: OWNED, completed_only: ['tailgate_in'])
      SE.validate(spec, scenario, server_owned_globals: owned, server_completed_only_tasks: completed_only)
    end

    def errors(out)
      out.select { |i| i[:level] == :error }.map { |i| i[:message] }
    end

    def warnings(out)
      out.select { |i| i[:level] == :warning }.map { |i| i[:message] }
    end

    test 'validate: a locked key room is fine, with a free-key warning when the key is takeable in an open room' do
      out = check({ 'roomUnlocked' => 'vault' })
      assert_empty errors(out)
      assert(warnings(out).any? { |m| m.include?('evidence costs one POST plus taking the key') && m.include?('takeable in lobby') })
    end

    test 'validate: a lockpick in the start kit is a free-key warning' do
      s = SCENARIO.deep_dup
      s['objects'] = nil
      s['startItemsInInventory'] = [{ 'type' => 'lockpick', 'id' => 'pick', 'name' => 'Picks' }]
      s['rooms']['lobby']['objects'].reject! { |o| o['id'] == 'vault_key' }
      out = check({ 'roomUnlocked' => 'vault' }, scenario: s)
      assert_empty errors(out)
      assert(warnings(out).any? { |m| m.include?('startItemsInInventory') })
    end

    test 'validate: an rfid keycard identified only by card_id is a free-key warning' do
      s = SCENARIO.deep_dup
      s['rooms']['lobby']['objects'].reject! { |o| o['id'] == 'vault_key' }
      s['rooms']['lobby']['objects'] << { 'type' => 'keycard', 'name' => 'Card', 'card_id' => 'vault_card', 'takeable' => true }
      s['rooms']['vault']['lockType'] = 'rfid'
      s['rooms']['vault']['requires'] = 'vault_card'
      out = check({ 'roomUnlocked' => 'vault' }, scenario: s)
      assert_empty errors(out)
      assert(warnings(out).any? { |m| m.include?('takeable in lobby') })
    end

    test 'item_ids includes card_id and leaves other items unchanged' do
      assert_equal ['c1'], SE.send(:item_ids, { 'type' => 'keycard', 'card_id' => 'c1' })
      assert_equal %w[a b], SE.send(:item_ids, { 'id' => 'a', 'key_id' => 'b' })
    end

    test 'validate: roomUnlocked on an unlocked room is an ERROR' do
      assert(errors(check({ 'roomUnlocked' => 'open_room' })).any? { |m| m.include?('is not locked') })
      assert(errors(check({ 'roomReached' => 'lobby' })).any? { |m| m.include?('is not locked') })
    end

    test 'validate: a biometric room is an ERROR' do
      assert(errors(check({ 'roomUnlocked' => 'bio_room' })).any? { |m| m.include?('biometric') })
    end

    test 'validate: a room an unlockDoor mapping names, with no npcUnlockRequires, is an ERROR' do
      s = SCENARIO.deep_dup
      s['rooms']['lobby']['npcs'][0]['eventMappings'] = [{ 'eventPattern' => 'x', 'unlockDoor' => 'vault' }]
      s['rooms']['lobby']['doors'] = []
      assert(errors(check({ 'roomUnlocked' => 'vault' }, scenario: s)).any? { |m| m.include?('npcUnlockRequires') })
      s['rooms']['vault']['npcUnlockRequires'] = { 'evidence' => { 'npcMet' => 'guard' } }
      assert_empty errors(check({ 'roomUnlocked' => 'vault' }, scenario: s))
    end

    test 'validate: an NPC unlockable list names the room too' do
      s = SCENARIO.deep_dup
      s['rooms']['lobby']['npcs'][0]['unlockable'] = ['vault']
      s['rooms']['lobby']['doors'] = []
      assert(errors(check({ 'roomUnlocked' => 'vault' }, scenario: s)).any? { |m| m.include?('npcUnlockRequires') })
    end

    # The gate sits on the door entry in the neighbouring room (as the lab's open_plan does), never on the room.
    test 'validate: a split gate exempts roomUnlocked from the NPC rule but not roomReached' do
      s = SCENARIO.deep_dup
      s['rooms']['lobby']['npcs'][0]['eventMappings'] = [{ 'eventPattern' => 'x', 'unlockDoor' => 'vault' }]
      assert_empty errors(check({ 'roomUnlocked' => 'vault' }, scenario: s))
      assert(errors(check({ 'roomReached' => 'vault' }, scenario: s)).any? { |m| m.include?('npcUnlockRequires') })
    end

    # m8: the awareness world room is reached (and auto-unlocked on GET) for free
    test 'the awareness world room is never room evidence, in the validator or at runtime' do
      s = SCENARIO.deep_dup
      s['social'] = { 'awarenessEpisode' => { 'world' => { 'room' => 'vault' } } }
      %w[roomUnlocked roomReached].each do |kind|
        assert(errors(check({ kind => 'vault' }, scenario: s)).any? { |m| m.include?('awareness') }, kind)
      end
      assert(errors(check({ 'task' => 't_unlock_vault' }, scenario: s)).any? { |m| m.include?('awareness') })
      g = game({ 'unlockedRooms' => %w[lobby vault], 'objectivesState' => done('t_unlock_vault') }, scenario: s)
      assert g.player_reached_room?('vault')
      refute SE.met?(g, { 'roomUnlocked' => 'vault' })
      refute SE.met?(g, { 'roomReached' => 'vault' })
      refute SE.met?(g, { 'task' => 't_unlock_vault' })
    end

    # S4 m1: the validator's NPC list is the server's (room NPCs, then headless email records)
    test 'npc_entries lists the records Game.scenario_npc_records lists, headless email records included' do
      s = SCENARIO.deep_dup
      s['social'] = {
        'characters' => { 'pat' => { 'channels' => { 'email' => 'pat_mail' },
                                     'emailRecord' => { 'eventMappings' => [{ 'eventPattern' => 'z', 'unlockDoor' => 'vault' }] } },
                          'dup' => { 'channels' => { 'email' => 'guard' }, 'emailRecord' => {} },
                          'nomail' => { 'emailRecord' => {} } },
        'mailClient' => { 'contacts' => [{ 'npc' => 'ink_contact', 'emailRecord' => { 'unlockable' => ['safe'] } },
                                         { 'npc' => 'pat_mail', 'emailRecord' => {} }, { 'npc' => 'bare' }] }
      }
      s['npcs'] = [{ 'id' => 'top_level_only' }]
      ids = SE.npc_entries(s).map { |e| e[:npc]['id'] }
      assert_equal Game.scenario_npc_records(s).map { |n| n['id'] }, ids
      assert_includes ids, 'pat_mail'
      assert_includes ids, 'ink_contact'
      refute_includes ids, 'top_level_only'
      assert_equal 1, ids.count('guard'), 'a room NPC wins over a headless record with its id'
      %w[pat_mail ink_contact].each do |id|
        assert_equal Game.scenario_npc_records(s).find { |n| n['id'] == id }.slice('itemsHeld', 'unlockable', 'eventMappings'),
                     SE.npc_entries(s).find { |e| e[:npc]['id'] == id }[:npc].slice('itemsHeld', 'unlockable', 'eventMappings')
      end
      assert_includes SE.npc_unlock_targets(s), 'vault'
      assert_includes SE.npc_unlock_targets(s), 'safe'
      s['rooms']['lobby']['doors'] = []
      assert(errors(check({ 'roomUnlocked' => 'vault' }, scenario: s)).any? { |m| m.include?('npcUnlockRequires') },
             'a headless record that opens the vault blocks room evidence')
    end

    # ---- M1: the split-gate exemption mirrors the runtime (Game#gated_route_room?) -------------

    # A vault behind a gate that opens for the guard; the guard's eventMapping opens it.
    def split_scenario(pass: 'plain_flag')
      s = SCENARIO.deep_dup
      s['rooms']['lobby']['doors'] = [{ 'connectedRoom' => 'vault', 'direction' => 'north',
                                        'gate' => { 'openFor' => ['guard'], 'playerMayPassIf' => pass } }]
      s['rooms']['lobby']['npcs'][0]['eventMappings'] = [{ 'eventPattern' => 'x', 'unlockDoor' => 'vault' }]
      s
    end

    # [validator errors for roomUnlocked:vault, the runtime split for the guard], both judged with the
    # real game's server-owned globals.
    def split_verdict(scenario)
      g = game({}, scenario: scenario)
      owned = (%w[tailgated_credit se_captures plain_flag] + Array(g.player_state['wearableGlobals']))
              .select { |n| g.server_owned_global_name?(n) }
      [errors(check({ 'roomUnlocked' => 'vault' }, scenario: scenario, owned: owned)), g.gated_route_room?('guard', 'vault')]
    end

    def cloner
      { 'type' => 'rfid_cloner', 'id' => 'cloner', 'name' => 'Cloner', 'takeable' => true }
    end

    test 'split exemption: an rfid_cloner in a room container splits, at runtime and in the validator' do
      s = split_scenario
      s['rooms']['lobby']['objects'] << { 'type' => 'safe', 'id' => 'box', 'name' => 'Box', 'locked' => true,
                                          'lockType' => 'pin', 'requires' => '0000', 'contents' => [cloner] }
      errs, splits = split_verdict(s)
      assert splits, 'runtime splits'
      assert_empty errs
    end

    test 'split exemption: an rfid_cloner held only by an NPC or in the start kit does not split' do
      held = split_scenario
      held['rooms']['lobby']['npcs'][0]['itemsHeld'] = [cloner]
      kit = split_scenario
      kit['startItemsInInventory'] = [cloner]
      [held, kit].each do |s|
        errs, splits = split_verdict(s)
        refute splits, 'runtime does not split'
        assert(errs.any? { |m| m.include?('npcUnlockRequires') }, 'so the validator refuses the room')
      end
    end

    test 'split exemption: an NPC outside the gate openFor that also opens the room is not exempt' do
      s = split_scenario(pass: 'tailgated_credit')
      s['rooms']['lobby']['doors'][0]['gate']['creditOnPass'] = { 'viaPass' => { 'setGlobal' => { 'tailgated_credit' => true } } }
      errs, splits = split_verdict(s)
      assert splits
      assert_empty errs, 'the guard alone opens it, through the split'

      s['social'] = { 'mailClient' => { 'contacts' => [{ 'npc' => 'boss', 'emailRecord' => {
        'eventMappings' => [{ 'eventPattern' => 'y', 'unlockDoor' => 'vault' }]
      } }] } }
      errs, = split_verdict(s)
      assert(errs.any? { |m| m.include?('npcUnlockRequires') }, 'the boss opens it outside the split')
      refute game({}, scenario: s).gated_route_room?('boss', 'vault'), 'runtime: the boss path is not split'
    end

    test 'split exemption: the first door with a gate decides, as at runtime' do
      s = split_scenario(pass: 'plain_flag')
      s['rooms']['open_room']['doors'] = [{ 'connectedRoom' => 'vault', 'direction' => 'east',
                                            'gate' => { 'openFor' => ['guard'], 'playerMayPassIf' => 'tailgated_credit',
                                                        'creditOnPass' => { 'viaPass' => { 'setGlobal' => { 'tailgated_credit' => true } } } } }]
      errs, splits = split_verdict(s)
      refute splits, 'the lobby door comes first and does not split'
      assert(errs.any? { |m| m.include?('npcUnlockRequires') })
    end

    test 'the shared cloner rule matches the old Game walk on room objects' do
      room_obj = { 'type' => 'box', 'contents' => [{ 'scenarioData' => { 'type' => 'rfid_cloner' } }] }
      assert SE.object_subtree_rfid_cloner?(room_obj)
      refute SE.object_subtree_rfid_cloner?({ 'type' => 'box', 'scenarioData' => 'not a hash' })
      refute SE.scenario_has_rfid_cloner?({ 'rooms' => { 'a' => { 'npcs' => [{ 'itemsHeld' => [cloner] }] } } })
      assert SE.scenario_has_rfid_cloner?({ 'rooms' => { 'a' => { 'objects' => [room_obj] } } })
    end

    test 'validate: task evidence of an unlock_room task whose room is unlocked is an ERROR' do
      assert(errors(check({ 'task' => 't_unlock_open' })).any? { |m| m.include?('not server evidence') })
      assert_empty errors(check({ 'task' => 't_unlock_vault' }))
      assert_empty errors(check({ 'task' => 't_flag' }))
      assert_empty errors(check({ 'task' => 'tailgate_in' })), 'creditOnPass task'
      assert_empty errors(check({ 'task' => 't_safe' }))
    end

    test 'validate: custom, manual, collect_items and npc_conversation tasks are ERRORs' do
      %w[t_custom t_manual t_collect t_talk].each do |id|
        assert(errors(check({ 'task' => id })).any? { |m| m.include?('client completes on its own say') }, id)
      end
      assert(errors(check({ 'task' => 'nope' })).any? { |m| m.include?('no task with that id') })
      assert(errors(check({ 'task' => 'tailgate_in' }, completed_only: [])).any?, 'without the credit set it is manual')
    end

    test 'validate: npcMet is always a WARNING, and an unknown NPC an ERROR' do
      out = check({ 'npcMet' => 'guard' })
      assert_empty errors(out)
      assert(warnings(out).any? { |m| m.include?('presence floor only') })
      assert(errors(check({ 'npcMet' => 'nobody' })).any?)
    end

    test 'validate: npcKo behind unlocked doors is a WARNING; unKOable is an ERROR' do
      out = check({ 'npcKo' => 'guard' })
      assert_empty errors(out)
      assert(warnings(out).any? { |m| m.include?('met plus one POST') })
      assert(errors(check({ 'npcKo' => 'ghost' })).any? { |m| m.include?('cannot be KO') })
    end

    test 'validate: a vm:flag_N ref warns when no submit_flags task lists a flag of that VM' do
      assert_empty(warnings(check({ 'flag' => 'vm1:flag_1' })).grep(/without a VM set/), 'a task lists this VM')
      bare = SCENARIO.deep_dup
      bare['objectives'][0]['tasks'].reject! { |t| t['taskId'] == 't_flag' }
      out = check({ 'flag' => 'vm1:flag_1' }, scenario: bare)
      assert_empty errors(out)
      assert(warnings(out).any? { |m| m.include?('without a VM set') })
    end

    test 'validate: npcMet and npcKo naming an account-only NPC are ERRORs (never met at runtime)' do
      scenario = SCENARIO.deep_dup
      scenario['rooms']['lobby']['npcs'] << { 'id' => 'svc_acct', 'displayName' => 'svc', 'npcType' => 'person',
                                              'accountOnly' => true, 'position' => { 'x' => 5, 'y' => 3 } }
      assert(errors(check({ 'npcMet' => 'svc_acct' }, scenario: scenario)).any? { |m| m.include?('account-only') })
      assert(errors(check({ 'npcKo' => 'svc_acct' }, scenario: scenario)).any? { |m| m.include?('account-only') })
      assert_empty errors(check({ 'npcMet' => 'guard' }, scenario: scenario)), 'a person NPC is unaffected'
    end

    test 'validate: serverGlobal passes for credit, import name and the constant, fails for a plain global' do
      %w[tailgated_credit rival_met_before se_captures].each do |name|
        assert_empty errors(check({ 'serverGlobal' => { 'name' => name } })), name
      end
      assert(errors(check({ 'serverGlobal' => { 'name' => 'plain_flag', 'equals' => true } })).any? { |m| m.include?('not server-owned') })
    end

    test 'validate: signedIn, foothold, flag, objectUnlocked, holding' do
      assert_empty errors(check({ 'signedIn' => 'pc_login' }))
      assert(errors(check({ 'signedIn' => 'safe' })).any?)
      assert_empty errors(check({ 'foothold' => 'jack_1' }))
      assert(errors(check({ 'foothold' => 'safe' })).any?)
      assert_empty errors(check({ 'flag' => 'vm1:flag_1' }))
      assert(errors(check({ 'flag' => 'vm1:nope' })).any?)
      assert_empty errors(check({ 'objectUnlocked' => 'safe' }))
      assert(errors(check({ 'objectUnlocked' => 'jack_1' })).any? { |m| m.include?('not locked: true') })
      assert_empty errors(check({ 'holding' => 'vault_key' }))
      assert(warnings(check({ 'holding' => 'vault_key' })).any? { |m| m.include?('the item is free') })
      assert(errors(check({ 'holding' => 'nope' })).any?)
    end

    test 'validate: malformed spec is one ERROR, combinators validate every child' do
      assert_equal 1, errors(check({ 'bogus' => 'x' })).size
      assert(errors(check({ 'bogus' => 'x' })).first.include?('malformed'))
      out = check([{ 'roomUnlocked' => 'vault' }, { 'anyOf' => [{ 'roomUnlocked' => 'open_room' }, { 'task' => 't_custom' }] }])
      assert_equal 2, errors(out).size
    end

    # ---- server trust S8: `unlocked`, `ops` and the bare-string serverGlobal ----------------------

    OPS_SCENARIO = SCENARIO.deep_merge(
      'networks' => { 'lan' => {} },
      'hosts' => { 'srv' => { 'network' => 'lan', 'services' => [
        { 'name' => 'web', 'port' => 80,
          'weaknesses' => [
            { 'id' => 'creds', 'class' => 'default_creds', 'severity' => 'high',
              'grants' => { 'session' => { 'account' => 'sam', 'access' => 'user' } } },
            { 'id' => 'nogrant', 'class' => 'default_creds', 'severity' => 'low' }
          ],
          'decoys' => [{ 'id' => 'banner' }] }
      ] } }
    ).freeze

    test 'unlocked: a room id reads as roomUnlocked' do
      refute met?({}, { 'unlocked' => 'vault' })
      assert met?({ 'unlockedRooms' => %w[lobby vault] }, { 'unlocked' => 'vault' })
      refute met?({ 'unlockedObjects' => ['vault'] }, { 'unlocked' => 'vault' }), 'an object record does not open a room'
    end

    test 'unlocked: an object id reads as objectUnlocked' do
      refute met?({}, { 'unlocked' => 'safe' })
      assert met?({ 'unlockedObjects' => ['safe'] }, { 'unlocked' => 'safe' })
      refute met?({ 'unlockedRooms' => %w[lobby safe] }, { 'unlocked' => 'safe' }), 'a room record does not open an object'
    end

    test 'unlocked: an id with no record is unmet, and a list needs all of them' do
      refute met?({}, { 'unlocked' => 'nope' }), 'the validator rejects an unknown id; at runtime no record means unmet'
      assert met?({ 'unlockedRooms' => %w[lobby vault], 'unlockedObjects' => ['safe'] }, { 'unlocked' => %w[vault safe] })
      refute met?({ 'unlockedRooms' => %w[lobby vault] }, { 'unlocked' => %w[vault safe] })
    end

    test 'ops: met only once opsUsed holds the finding id' do
      spec = { 'ops' => 'srv.web.creds' }
      refute SE.met?(game({}, scenario: OPS_SCENARIO), spec)
      refute SE.met?(game({ 'opsUsed' => ['srv.web.other'] }, scenario: OPS_SCENARIO), spec)
      assert SE.met?(game({ 'opsUsed' => ['srv.web.creds'] }, scenario: OPS_SCENARIO), spec)
      assert SE.met?(game({ 'opsUsed' => ['srv.web.creds'] }, scenario: OPS_SCENARIO), { 'ops' => ['srv.web.creds'] })
      refute SE.met?(game({ 'opsUsed' => ['srv.web.creds'] }, scenario: OPS_SCENARIO), { 'ops' => %w[srv.web.creds srv.web.nogrant] })
    end

    test 'serverGlobal: a bare name string is the same as { name }' do
      assert met?({ 'globalVariables' => { 'tailgated_credit' => true } }, { 'serverGlobal' => 'tailgated_credit' })
      assert met?({ 'globalVariables' => { 'se_captures' => 2 } }, { 'serverGlobal' => 'se_captures' })
      refute met?({}, { 'serverGlobal' => 'tailgated_credit' })
      refute met?({ 'globalVariables' => { 'plain_flag' => true } }, { 'serverGlobal' => 'plain_flag' }), 'a plain global is still never met'
      assert met?({ 'globalVariables' => { 'tailgated_credit' => true } }, { 'serverGlobal' => ['tailgated_credit'] })
      refute met?({ 'globalVariables' => { 'tailgated_credit' => true } }, { 'serverGlobal' => ['tailgated_credit', 'plain_flag'] })
    end

    test 'validate: the bare-string serverGlobal passes for a server-owned global and fails for a plain one' do
      assert_empty errors(check({ 'serverGlobal' => 'tailgated_credit' }))
      assert(errors(check({ 'serverGlobal' => 'plain_flag' })).any? { |m| m.include?('not server-owned') })
    end

    test 'validate: unlocked is checked as a room or an object, an unknown id is an ERROR' do
      assert_empty errors(check({ 'unlocked' => 'vault' }))
      assert_empty errors(check({ 'unlocked' => 'safe' }))
      assert(errors(check({ 'unlocked' => 'open_room' })).any?, 'a room unlocked outright is no evidence')
      assert(errors(check({ 'unlocked' => 'nope' })).any? { |m| m.include?('no room or object with that id') })
    end

    test 'validate: ops needs a weakness with grants; unknown and decoy ids are ERRORs' do
      assert_empty errors(check({ 'ops' => 'srv.web.creds' }, scenario: OPS_SCENARIO))
      assert(errors(check({ 'ops' => 'srv.web.nogrant' }, scenario: OPS_SCENARIO)).any? { |m| m.include?('no grants') })
      assert(errors(check({ 'ops' => 'srv.web.banner' }, scenario: OPS_SCENARIO)).any? { |m| m.include?('decoy') })
      assert(errors(check({ 'ops' => 'srv.web.zzz' }, scenario: OPS_SCENARIO)).any? { |m| m.include?('no ops finding') })
      assert(errors(check({ 'ops' => 'srv.web.creds' })).any?, 'a scenario with no hosts has no such finding')
    end
  end
end
