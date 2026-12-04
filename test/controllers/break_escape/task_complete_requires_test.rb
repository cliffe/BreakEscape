require 'test_helper'

module BreakEscape
  # Server trust S7 (SERVER_TRUST_FIX_PLAN.md): a task's completeRequires is a ServerEvidence spec that
  # complete_task! reads on every untrusted completion. Through the real endpoints: a forged POST before
  # the evidence is refused, retryable, with nothing written; the same POST after the evidence completes.
  # Skips ignore the key; trusted completions (the /flags credit, a gate's creditOnPass) bypass it.
  # Fixture: test/fixtures/server_evidence/scenario.json (a takeable key, a locked vault, two manual tasks).
  class TaskCompleteRequiresTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FIXTURE = Engine.root.join('test/fixtures/server_evidence/scenario.json')
    SPEC = { 'roomUnlocked' => 'vault' }.freeze
    FLAG_ONE = 'flag{s7_one}'.freeze
    FLAG_REF = 'station:target_vm-flag1'.freeze

    STATE = {
      'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
      'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
      'objectivesState' => { 'tasks' => {}, 'aims' => {} }
    }.freeze

    def scenario(spec = SPEC)
      s = JSON.parse(File.read(FIXTURE))
      s['objectives'][0]['concludeRequires'] = {}
      s['objectives'][0]['tasks'][0]['completeRequires'] = spec
      s
    end

    def build(scen = scenario, player: :test_user)
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(player),
                         scenario: scen, player_state: STATE.deep_dup)
    end

    def complete(game, id = 'story_a')
      post complete_task_game_url(game, task_id: id), as: :json
      JSON.parse(response.body)
    end

    def status(game, id = 'story_a')
      game.reload.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    def take_key_and_unlock(game)
      key = JSON.parse(File.read(FIXTURE))['rooms']['lobby']['objects'][0]
      post inventory_game_url(game), params: { action_type: 'add', item: key }, as: :json
      assert_response :success, response.body
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'vault', method: 'key' }, as: :json
      assert_response :success, response.body
    end

    def assert_evidence_refusal(body)
      assert_response :unprocessable_entity
      assert_equal({ 'success' => false, 'error' => 'Not yet', 'reason' => 'evidence', 'retryable' => true }, body)
    end

    # ---- POST /complete_task (the route every ink tag, eventMapping and NPC completeTask drives) ----

    test 'a forged completion before the evidence is refused, retryable, and writes nothing' do
      game = build
      before_state = game.reload.player_state.deep_dup
      before_score = game.score

      assert_evidence_refusal(complete(game))
      game.reload
      assert_nil status(game)
      assert_equal 0, game.tasks_completed.to_i
      assert_equal before_score, game.score
      assert_equal before_state, game.player_state, 'a refusal leaves player_state byte-for-byte as it was'
    end

    test 'the same completion after the real unlock completes, once' do
      game = build
      assert_evidence_refusal(complete(game))
      take_key_and_unlock(game)

      body = complete(game)
      assert_response :success
      assert_equal true, body['success']
      assert_equal 'completed', status(game)
      assert_equal 1, game.tasks_completed

      body = complete(game)
      assert_response :success
      assert_equal 'Already completed', body['message']
      assert_equal 1, game.reload.tasks_completed
    end

    test 'an unmet anyOf refuses; one met branch completes' do
      game = build(scenario({ 'anyOf' => [{ 'roomUnlocked' => 'vault' }, { 'npcMet' => 'nobody' }] }))
      assert_evidence_refusal(complete(game))
      take_key_and_unlock(game)
      complete(game)
      assert_response :success
      assert_equal 'completed', status(game)
    end

    test 'a malformed spec fails closed, even once the vault is open' do
      [{ 'bogusKind' => 'vault' }, nil, [], { 'roomUnlocked' => 'no_such_room' }].each do |bad|
        game = build(scenario(bad))
        take_key_and_unlock(game)
        assert_evidence_refusal(complete(game))
        assert_nil status(game), "spec #{bad.inspect} must not complete"
      end
    end

    test 'a task without completeRequires completes as before' do
      game = build
      body = complete(game, 'story_b')
      assert_response :success
      assert_equal({ 'success' => true, 'taskId' => 'story_b', 'missionConcluded' => false }, body)
      assert_equal 'completed', status(game, 'story_b')
    end

    test 'requireServerGlobal refuses first, not retryable; the type check comes before completeRequires' do
      s = scenario
      s['objectives'][0]['tasks'][0]['requireServerGlobal'] = 'kp_badge_tailgated'
      game = build(s)
      body = complete(game)
      assert_response :unprocessable_entity
      assert_equal({ 'success' => false, 'error' => 'Not available yet' }, body)

      s = scenario
      s['objectives'][0]['tasks'][0].merge!('type' => 'unlock_room', 'targetRoom' => 'vault')
      game = build(s)
      body = complete(game)
      assert_response :unprocessable_entity
      assert_equal 'Room not unlocked', body['error']
    end

    test "another player's game: the completion is a 403 and writes nothing" do
      other = build(player: :other_user)
      take_key_and_unlock(build) # the owner's own game holds the evidence; the other game does not
      complete(other)
      assert_response :forbidden
      assert_nil status(other)
      assert_equal 0, other.reload.tasks_completed.to_i
    end

    # ---- POST /skip_task: the key is ignored (plan S7: scenarios skip on honest routes) ----

    test 'a skip of a gated task is not gated and earns no task count' do
      game = build
      post skip_task_game_url(game, task_id: 'story_a'), as: :json
      assert_response :success
      assert_equal 'skipped', status(game)
      assert_equal 0, game.tasks_completed.to_i

      assert_evidence_refusal(complete(game))
      take_key_and_unlock(game)
      complete(game)
      assert_response :success
      assert_equal 'completed', status(game), 'a skipped gated task still completes once the evidence lands'
      assert_equal 1, game.tasks_completed
    end

    # ---- POST /unlock on a flag-locked object whose completesTask names a gated task ----

    test 'a flag-locked object opens before the evidence, leaves the gated task undone, and sends nothing back' do
      s = scenario
      s['flags'] = { 'target_vm' => { 'flag_1' => FLAG_ONE } }
      s['rooms']['lobby']['objects'] << { 'type' => 'safe', 'id' => 'flag_safe', 'name' => 'Flag Safe', 'locked' => true,
                                          'lockType' => 'flag', 'requires' => 'target_vm:flag_1',
                                          'completesTask' => 'story_a' }
      game = build(s)

      post unlock_game_url(game), params: { targetType: 'object', targetId: 'flag_safe', attempt: FLAG_ONE, method: 'flag' }, as: :json
      assert_response :success, response.body
      body = JSON.parse(response.body)
      assert_equal true, body['success']
      assert_equal [], body['completedTasks'], 'the gate refused silently: nothing is reported completed'
      game.reload
      assert_includes Array(game.player_state['unlockedObjects']), 'flag_safe'
      assert_nil status(game), 'the gated task stays undone'
      assert_equal 0, game.tasks_completed.to_i

      take_key_and_unlock(game)
      complete(game)
      assert_response :success
      assert_equal 'completed', status(game)
      assert_equal 1, game.reload.tasks_completed
    end

    # ---- POST /flags: the flag credit is the server's own record, so it bypasses ----

    test 'a gated submit_flags task completes from the /flags credit; a forged POST of it is refused' do
      s = scenario
      s['objectives'][0]['tasks'] << { 'taskId' => 'sub_flag', 'title' => 'Submit', 'type' => 'submit_flags',
                                       'targetFlags' => [FLAG_REF], 'status' => 'active', 'completeRequires' => SPEC }
      s['flags'] = { 'target_vm' => { 'flag_1' => FLAG_ONE } }
      s['rooms']['lobby']['objects'] << { 'type' => 'flag-station', 'id' => 'station', 'name' => 'Drop Site',
                                          'acceptsVms' => ['target_vm'], 'flags' => ['target_vm:flag_1'] }
      game = build(s)

      complete(game, 'sub_flag')
      assert_response :unprocessable_entity
      assert_nil status(game, 'sub_flag')

      post flags_game_url(game), params: { flag: FLAG_ONE, stationId: 'station' }, as: :json
      assert_response :success, response.body
      assert_equal 'completed', status(game, 'sub_flag')
      assert_equal 1, game.tasks_completed
    end
  end

  # The creditOnPass path (a gate's server-checked passage) completes with trusted: true, so a task's
  # completeRequires never blocks it. Scenario as GatedServerCompletedTaskControllerTest.
  class TaskCompleteRequiresCreditTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def scenario
      gate = { 'openFor' => ['len'], 'openRadius' => 72, 'playerMayPassIf' => 'courier_ready',
               'creditOnPass' => { 'viaPass' => { 'setGlobal' => { 'kp_badge_tailgated' => true },
                                                  'completeTask' => 'tailgate_in' } } }
      {
        'startRoom' => 'lobby',
        'globalVariables' => { 'courier_ready' => false, 'kp_badge_tailgated' => false },
        'disguises' => { 'hivis' => { 'sprite' => 'courier_hivis' } },
        'objectives' => [
          { 'aimId' => 'a1', 'title' => 'Get in', 'tasks' => [
            { 'taskId' => 'tailgate_in', 'title' => 'Past the records door', 'type' => 'manual', 'status' => 'active',
              'completeRequires' => { 'roomUnlocked' => 'vault' } }
          ] }
        ],
        'rooms' => {
          'lobby' => {
            'type' => 'room_office',
            'connections' => { 'north' => 'secure_area', 'east' => 'vault' },
            'doors' => [{ 'connectedRoom' => 'secure_area', 'direction' => 'north', 'requires' => 'badge', 'gate' => gate }],
            'objects' => [{ 'type' => 'hivis', 'id' => 'vest', 'name' => 'Hi-vis', 'takeable' => true,
                            'wearable' => { 'costume' => 'hivis', 'global' => 'courier_ready' } }],
            'npcs' => [{ 'id' => 'len', 'displayName' => 'Len', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
                         'eventMappings' => [{ 'eventPattern' => 'len_never_fires', 'unlockDoor' => 'secure_area' }] }]
          },
          'secure_area' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'rfid', 'requires' => 'badge', 'objects' => [] },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k', 'objects' => [] }
        }
      }
    end

    test 'the viaPass credit completes a gated task whose evidence is unmet' do
      vest = scenario['rooms']['lobby']['objects'][0]
      game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'encounteredNPCs' => %w[len],
                        'inventory' => [vest] }
      )
      post wear_game_url(game), params: { item_id: 'vest', worn: true }, as: :json
      assert_response :success
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'len', method: 'npc' }, as: :json
      assert_response :success
      put sync_state_game_url(game), params: { currentRoom: 'secure_area' }, as: :json
      assert_response :success

      st = game.reload.player_state
      assert_not_includes Array(st['unlockedRooms']), 'vault'
      assert_equal 'completed', st.dig('objectivesState', 'tasks', 'tailgate_in', 'status')
    end
  end
end
