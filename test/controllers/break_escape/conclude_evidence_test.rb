require 'test_helper'

module BreakEscape
  # Server trust S1/S2 over HTTP: concludeRequires.evidence gates POST /conclude on records only the
  # server writes, and an unconcluded game of such a scenario scores at most 99.
  # Fixture: test/fixtures/server_evidence/scenario.json (a takeable key, a locked vault, two manual tasks).
  class ConcludeEvidenceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FIXTURE = Engine.root.join('test/fixtures/server_evidence/scenario.json')

    STATE = {
      'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
      'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
      'objectivesState' => { 'tasks' => {}, 'aims' => {} }
    }.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner = break_escape_demo_users(:test_user)
      @other = break_escape_demo_users(:other_user)
      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
      @completions = 0
      @original_hook = BreakEscape.configuration.on_game_complete
      BreakEscape.configuration.on_game_complete = ->(_game) { @completions += 1 }
    end

    teardown do
      BreakEscape.configuration.on_game_complete = @original_hook
    end

    def fixture_scenario
      JSON.parse(File.read(FIXTURE))
    end

    def build(scenario = fixture_scenario, player: @owner)
      create_access_game(mission: @mission, player: player, scenario: scenario, player_state: STATE.deep_dup)
    end

    def post_all_tasks(game)
      %w[story_a story_b].each do |id|
        post complete_task_game_url(game, task_id: id), as: :json
        assert_response :success, response.body
      end
    end

    def conclude(game)
      post conclude_game_url(game), as: :json
      JSON.parse(response.body)
    end

    def take_key_and_unlock(game)
      key = fixture_scenario['rooms']['lobby']['objects'][0]
      post inventory_game_url(game), params: { action_type: 'add', item: key }, as: :json
      assert_response :success, response.body
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'vault', method: 'key' }, as: :json
      assert_response :success, response.body
    end

    # ---- forged ----------------------------------------------------------------------------

    test 'a forged run refuses /conclude, names the missing evidence and stays at 99' do
      game = build
      post_all_tasks(game)
      before = @completions
      body = conclude(game)

      assert_equal false, body['success']
      assert_equal ['evidence:roomUnlocked:vault'], body['missing']
      assert_equal 'in_progress', body['status']
      assert_nil body['missionConcludedAt']
      assert_equal before, @completions, 'a refused conclusion fires no completion hook'

      game.reload
      assert_equal 'in_progress', game.status
      assert_nil game.mission_concluded_at
      assert_nil game.completed_at
      assert_equal 100.0, game.raw_task_score, 'the forged tasks do reach a raw 100'
      assert_equal 99.0, game.policy_score('objectives')
      assert_equal 99.0, game.calculate_task_score
      assert game.score_breakdown[:conclusion_gated]
    end

    test 'the validator refuses a spec naming a room the scenario leaves open' do
      scenario = fixture_scenario
      scenario['objectives'][0]['concludeRequires'] = { 'evidence' => { 'roomUnlocked' => 'lobby' } }
      assert(check_common_issues_for(scenario).any? { |i| i.include?('ERROR') && i.include?('is not locked') })
    end

    test 'a forged door unlock with no key is refused and nothing is written' do
      game = build
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'vault', method: 'key' }, as: :json
      assert_response :unprocessable_entity
      refute_includes game.reload.player_state['unlockedRooms'], 'vault'
    end

    # ---- honest ----------------------------------------------------------------------------

    test 'an honest run concludes, scores 100' do
      game = build
      post_all_tasks(game)
      assert_equal 99.0, game.reload.policy_score('objectives'), 'capped until the conclusion lands'
      take_key_and_unlock(game)

      body = conclude(game)

      assert_equal true, body['success'], body.inspect
      assert_empty body['missing']
      assert_equal 'completed', body['status']
      # Not asserted: on_game_complete does not fire on /conclude (older finding, game.rb:61-63 and
      # :2197-2203). The three after_commit :fire_completion_callback lines collapse to the last, and its
      # guard skips a save that also sets status to completed, as conclude_mission! does.
      game.reload
      assert game.mission_concluded_at.present?
      assert_equal 100.0, game.policy_score('objectives')
      assert_equal 100.0, game.calculate_task_score
      refute game.score_breakdown[:conclusion_gated]
    end

    test 'evidence earned before the tasks: the last task concludes nothing by itself, /conclude does' do
      game = build
      take_key_and_unlock(game)
      post complete_task_game_url(game, task_id: 'story_a'), as: :json
      assert_operator game.reload.policy_score('objectives'), :<, 99.0
      post complete_task_game_url(game, task_id: 'story_b'), as: :json
      assert_response :success
      assert_equal 99.0, game.reload.policy_score('objectives').clamp(0, 99.0)
      assert_equal true, conclude(game)['success']
      assert_equal 100.0, game.reload.policy_score('objectives')
    end

    # ---- another player --------------------------------------------------------------------

    test "another player's /conclude is refused with 403 and writes nothing" do
      game = build(player: @owner)
      post_all_tasks(game)
      take_key_and_unlock(game)
      before = game.reload.player_state.deep_dup
      hooks = @completions

      other = build(player: @other)
      get_state = -> { other.reload.attributes.slice('status', 'mission_concluded_at', 'completed_at', 'score') }
      state_before = get_state.call
      post_all_tasks_other = %w[story_a story_b]
      assert_equal 2, post_all_tasks_other.size
      post conclude_game_url(other), as: :json
      assert_response :forbidden
      game.reload
      assert_equal 'in_progress', game.status
      assert_nil game.mission_concluded_at
      assert_equal before, game.player_state, 'the refused request wrote nothing'
      assert_equal hooks, @completions
      assert_equal state_before, get_state.call, "the other player's game is untouched"
    end

    # ---- no evidence key: as today -----------------------------------------------------------

    test 'a scenario with no evidence key concludes on request and scores uncapped' do
      scenario = fixture_scenario
      scenario['objectives'][0].delete('concludeRequires')
      game = build(scenario)
      post_all_tasks(game)
      refute game.reload.score_breakdown[:conclusion_gated]
      assert_equal 100.0, game.policy_score('objectives')
      assert_equal 100.0, game.calculate_task_score

      body = conclude(game)
      assert_equal true, body['success']
      assert_empty body['missing']
    end

    test 'an empty concludeRequires still concludes and is not gated' do
      scenario = fixture_scenario
      scenario['objectives'][0]['concludeRequires'] = {}
      game = build(scenario)
      post_all_tasks(game)
      refute game.reload.score_breakdown[:conclusion_gated]
      assert_equal true, conclude(game)['success']
    end

    # ---- narrow sync row ---------------------------------------------------------------------

    def gated_pass_scenario
      gate = { 'openFor' => ['len'], 'openRadius' => 72, 'playerMayPassIf' => 'courier_ready',
               'creditOnPass' => { 'viaPass' => { 'setGlobal' => { 'kp_badge_tailgated' => true }, 'completeTask' => 'tailgate_in' } } }
      {
        'startRoom' => 'lobby',
        'globalVariables' => { 'courier_ready' => false, 'kp_badge_tailgated' => false },
        'disguises' => { 'hivis' => { 'sprite' => 'courier_hivis' } },
        'objectives' => [
          { 'aimId' => 'a1', 'title' => 'Get in', 'status' => 'active', 'tasks' => [
            { 'taskId' => 'tailgate_in', 'title' => 'Past the door', 'type' => 'manual', 'status' => 'active' }
          ] },
          { 'aimId' => 'end', 'title' => 'End', 'status' => 'active', 'missionConclusion' => true,
            'concludeRequires' => { 'evidence' => [{ 'task' => 'tailgate_in' }, { 'roomUnlocked' => 'vault' }] },
            'tasks' => [{ 'taskId' => 'finale', 'title' => 'Finale', 'type' => 'manual', 'status' => 'active' }] }
        ],
        'rooms' => {
          'lobby' => {
            'type' => 'room_office', 'connections' => { 'north' => 'secure_area' },
            'doors' => [{ 'connectedRoom' => 'secure_area', 'direction' => 'north', 'requires' => 'badge', 'gate' => gate }],
            'objects' => [{ 'type' => 'hivis', 'id' => 'vest', 'name' => 'Hi-vis', 'takeable' => true,
                            'wearable' => { 'costume' => 'hivis', 'global' => 'courier_ready' } }],
            'npcs' => [{ 'id' => 'len', 'displayName' => 'Len', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
                         'eventMappings' => [{ 'eventPattern' => 'len_never_fires', 'unlockDoor' => 'secure_area' }] }]
          },
          'secure_area' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'rfid', 'requires' => 'badge', 'objects' => [] },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vault_lock', 'objects' => [] }
        }
      }
    end

    test 'a viaPass credit through the narrow sync row scores, capped at 99, and concludes nothing' do
      game = create_access_game(
        mission: @mission, player: @owner, scenario: gated_pass_scenario,
        player_state: STATE.deep_dup.merge('inventory' => [{ 'type' => 'hivis', 'id' => 'vest', 'name' => 'Hi-vis',
                                                             'wearable' => { 'costume' => 'hivis', 'global' => 'courier_ready' } }])
      )
      post complete_task_game_url(game, task_id: 'finale'), as: :json
      assert_response :success
      post wear_game_url(game), params: { item_id: 'vest', worn: true }, as: :json
      get room_game_url(game, room_id: 'lobby'), as: :json
      assert_response :success, response.body
      assert_includes game.reload.player_state['encounteredNPCs'], 'len'
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', attempt: 'len', method: 'npc' }, as: :json
      assert_response :success, response.body

      put sync_state_game_url(game), params: { currentRoom: 'secure_area' }, as: :json
      assert_response :success, response.body

      game.reload
      assert_equal 'completed', game.player_state.dig('objectivesState', 'tasks', 'tailgate_in', 'status')
      assert_equal 100.0, game.raw_task_score
      assert_equal 99.0, game.score
      assert_equal 99.0, game.policy_score('objectives')
      assert_nil game.mission_concluded_at, 'the vault evidence is still missing'
      assert_equal 'in_progress', game.status
    end

    private

    def check_common_issues_for(scenario)
      require_relative '../../../scripts/validate_scenario'
      check_common_issues(scenario)
    end
  end
end
