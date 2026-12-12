require 'test_helper'

module BreakEscape
  # Server trust S3 (SERVER_TRUST_FIX_PLAN.md), lab_physical_pentest half: the debrief aim declares
  #   concludeRequires.evidence = [ task tailgate_in, roomUnlocked store_room, signedIn hot_desk_pc|store_controller ]
  # so a run of forged POSTs can no longer conclude the mission and score it. Run on the rendered
  # lab scenario through the real endpoints.
  #
  # Route enumeration (plan section 2 rule 14, step 1), confirmed against the rendered scenario:
  # - The debrief aim unlocks only on aimsCompleted [keylogger, usb, tailgate, mechanical_locks]; no
  #   eventMapping names it in unlockAim. closing_debrief is completed only by ruth_debrief.ink and no
  #   NPC has a taskOnKO for it. So every route to the credits crosses all four aims.
  # - tailgate (one task, tailgate_in): server-completed-only, credited by the secure_area gate's
  #   creditOnPass on both routes (hi-vis viaPass, cloned badge viaCredential). Records: task.
  # - mechanical_locks (one task, store_picked): completeRequires roomUnlocked store_room (S7), and
  #   store_room has no key, so only the lockpick opens it. Records: roomUnlocked.
  # - keylogger (use_creds): completeRequires signedIn hot_desk_pc|store_controller (S7). Builder check:
  #   the lab ink and scenario name no relay or token credential, so no route signs a person in
  #   without a signedInPcs record. Records: signedIn.
  # Every honest route therefore holds all three records before the debrief can start.
  #
  # Residue (section 1, documented not fixed): the short forge sequence below (lockpick unlock, a
  # seeded clone and cloner, the rfid unlock, a hot desk login, then the tasks) concludes. It needs
  # the real server paths for each record, but not the play between them.
  class LabConcludeEvidenceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = Mission.find_by(name: 'lab_physical_pentest') ||
                 Mission.create!(name: 'lab_physical_pentest', display_name: 'Physical pentest', published: true, difficulty_level: 1)
      @completions = 0
      @original_hook = BreakEscape.configuration.on_game_complete
      BreakEscape.configuration.on_game_complete = ->(_game) { @completions += 1 }
    end

    teardown do
      BreakEscape.configuration.on_game_complete = @original_hook
    end

    def new_game(player = :test_user)
      Game.create!(mission: @mission, player: break_escape_demo_users(player)).reload
    end

    def conclude(game)
      post conclude_game_url(game), as: :json
      JSON.parse(response.body)
    end

    def required_task_ids(game)
      game.scenario_data['objectives'].flat_map { |aim| aim['tasks'] }
          .reject { |t| t['optional'] }.map { |t| t['taskId'] }
    end

    # Every required task POSTed, as a forging client would. Refusals are expected and ignored.
    def forge_all_tasks(game)
      required_task_ids(game).each { |id| post complete_task_game_url(game, task_id: id), as: :json }
    end

    def pick_store_room(game)
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'store_room', method: 'lockpick' }, as: :json
      assert_response :success, response.body
    end

    def sign_in_hot_desk(game)
      creds = Game.scenario_room_npcs(game.scenario_data).find { |n| n['id'] == 'hampshire' }['creds']
      post login_game_url(game), params: { pc_id: 'hot_desk_pc', username: creds['username'], password: creds['password'] }, as: :json
      assert_response :success, response.body
    end

    # The cloned-card route, as lab_gated_door_test does it: a cloner held, a clone of the records
    # badge on record (Len's encounter), then the real rfid unlock of secure_area.
    def clone_and_enter_records(game)
      game.reload
      game.player_state = game.player_state.merge(
        'currentRoom' => 'briefing_room', 'encounteredNPCs' => %w[len],
        'inventory' => Array(game.player_state['inventory']) + [{ 'type' => 'rfid_cloner', 'id' => 'kit_rfid_cloner', 'name' => 'RFID cloner' }],
        'serverClones' => { 'cm_records_badge' => { 'uidOnly' => false } }
      )
      game.save!
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'secure_area', method: 'rfid' }, as: :json
      assert_response :success, response.body
    end

    def earn(game, which)
      { store: -> { pick_store_room(game) },
        signin: -> { sign_in_hot_desk(game) },
        tailgate: -> { clone_and_enter_records(game) } }.values_at(*which).each(&:call)
    end

    def assert_untouched(game)
      game.reload
      assert_equal 'in_progress', game.status
      assert_nil game.mission_concluded_at
      assert_nil game.completed_at
      assert_equal 0, @completions
    end

    test 'the debrief declares the three-record evidence spec' do
      aim = new_game.scenario_data['objectives'].find { |a| a['missionConclusion'] }
      assert_equal 'debrief', aim['aimId']
      assert_equal(
        { 'evidence' => [{ 'task' => 'tailgate_in' }, { 'roomUnlocked' => 'store_room' }, { 'signedIn' => %w[hot_desk_pc store_controller] }] },
        aim['concludeRequires']
      )
    end

    test 'forged tasks plus /conclude with no evidence is refused, capped at 99 and the game still plays' do
      game = new_game
      forge_all_tasks(game)
      body = conclude(game)

      assert_equal false, body['success'], body.inspect
      assert_equal %w[evidence:task:tailgate_in evidence:roomUnlocked:store_room], body['missing'].first(2)
      assert_equal 3, body['missing'].size
      assert_equal 'in_progress', body['status']
      assert_nil body['missionConcludedAt']
      assert_untouched(game)
      assert_operator game.policy_score('objectives'), :<=, 99.0
      assert_operator game.calculate_task_score, :<=, 99.0
      assert game.score_breakdown[:conclusion_gated]

      # nothing was blocked: the real unlock still works afterwards
      pick_store_room(game)
      assert_includes game.reload.player_state['unlockedRooms'], 'store_room'
    end

    test 'a forged unlock of store_room with no lockpick method is refused and the record stays unwritten' do
      game = new_game
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'store_room', method: 'key' }, as: :json
      assert_response :unprocessable_entity
      refute_includes game.reload.player_state['unlockedRooms'], 'store_room'
    end

    [
      [%i[signin tailgate], 'roomUnlocked:store_room'],
      [%i[store tailgate], 'signedIn:hot_desk_pc|store_controller'],
      [%i[store signin], 'task:tailgate_in']
    ].each do |present, missing_label|
      test "with #{present.join(' and ')} on record, the missing #{missing_label} still refuses" do
        game = new_game
        earn(game, present)
        forge_all_tasks(game)
        body = conclude(game)

        assert_equal false, body['success'], body.inspect
        assert_equal ["evidence:#{missing_label}"], body['missing']
        assert_untouched(game)
        assert_operator game.policy_score('objectives'), :<=, 99.0
      end
    end

    test 'the short forge sequence with all three records concludes, scores 100 and fires the hook once' do
      game = new_game
      earn(game, %i[store signin tailgate])
      forge_all_tasks(game)
      body = conclude(game)

      assert_equal true, body['success'], body.inspect
      assert_empty body['missing']
      assert_equal 'completed', body['status']
      game.reload
      assert game.mission_concluded_at.present?
      assert game.completed_at.present?
      assert_equal 1, @completions, 'an accepted conclusion fires on_game_complete exactly once'
      refute game.score_breakdown[:conclusion_gated]

      assert_equal true, conclude(game)['success'], 'a later /conclude is accepted as already concluded'
      assert_equal 1, @completions
    end

    test 'another player gets 403 on /conclude and nothing is written' do
      intruder = new_game(:other_user)
      post conclude_game_url(intruder), as: :json
      assert_response :forbidden
      assert_untouched(intruder)
    end
  end
end
