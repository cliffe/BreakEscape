require 'test_helper'

module BreakEscape
  # Server trust S3, sis01 half, against the REAL sis01_healthcare scenario file (not a fixture).
  # Its ncsc_debrief aim requires `roomUnlocked: it_security_office` (rfid, ravi_rfid_card from Sarah).
  # Every honest route to the debrief passes that door (tmp/handover/sis01_trust/SLICE_NOTES.md), so:
  #   - a forged run of task POSTs plus /conclude that never unlocks the office is refused and capped at 99 (S2);
  #     the gate does not stop the card-plus-rfid-POST forge below (Sarah's card is free)
  #   - each honest ending still concludes and scores 100 through the real endpoints;
  #   - the short forge sequence (card, real rfid unlock, tasks, conclude) still concludes. That is the
  #     documented residue (SERVER_TRUST_FIX_PLAN.md section 1, sis01), NOT a regression: the server
  #     cannot prove more here without a design change.
  class Sis01ConcludeEvidenceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    ROOM = 'it_security_office'.freeze
    MISSING = ["evidence:roomUnlocked:#{ROOM}"].freeze
    POLICIES = %w[completion completion_objectives objectives task_completion].freeze

    setup do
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

    def mission
      Mission.find_by(name: 'sis01_healthcare') ||
        Mission.create!(name: 'sis01_healthcare', display_name: 'Northgate General', published: true, difficulty_level: 1)
    end

    def new_game(player: @owner)
      Game.create!(mission: mission, player: player).reload
    end

    def aim(game)
      game.scenario_data['objectives'].find { |a| a['aimId'] == 'ncsc_debrief' }
    end

    def task_ids(game)
      game.scenario_data['objectives'].flat_map { |a| Array(a['tasks']).map { |t| t['taskId'] } }
    end

    # What serving a room does for honest play and for a forger alike (gap D): the NPCs in it are met.
    def visit(game, room)
      # The client reports every door it walks through (an unlocked door as method 'unlocked'); the
      # server then lets the room be served. A forger can send the same POST (finding in the handover).
      post unlock_game_url(game), params: { targetType: 'door', targetId: room, method: 'unlocked' }, as: :json unless room == 'ward_7'
      get room_game_url(game, room_id: room)
      assert_response :success, "#{room}: #{response.body}"
    end

    # Gap D used to serve major_incident_room (no lock) to a forger and mark Priya met. Its only
    # neighbour is the locked office, so the door POST is refused (lockless door reach) and the room
    # is not served; the forger's task POSTs below then run without it.
    def forged_visit_refused(game)
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'major_incident_room', method: 'unlocked' }, as: :json
      assert_response :unprocessable_entity
      get room_game_url(game, room_id: 'major_incident_room')
      assert_response :forbidden
    end

    def post_every_task(game)
      task_ids(game).each { |id| post complete_task_game_url(game, task_id: id), as: :json }
    end

    def conclude(game)
      post conclude_game_url(game), as: :json
      JSON.parse(response.body)
    end

    def take_card(game)
      visit(game, 'ward_7')
      card = game.scenario_data['rooms']['ward_7']['npcs'].find { |n| n['id'] == 'sarah_mitchell' }['itemsHeld'].first
      post inventory_game_url(game), params: { action_type: 'add', item: card, source_npc_id: 'sarah_mitchell' }, as: :json
      assert_response :success, response.body
    end

    def rfid_unlock(game)
      post unlock_game_url(game), params: { targetType: 'door', targetId: ROOM, method: 'rfid' }, as: :json
      assert_response :success, response.body
      assert_includes game.reload.player_state['unlockedRooms'], ROOM
    end

    def assert_capped(game, label)
      game.reload
      assert game.conclusion_gated?, "#{label}: gated"
      assert game.score_breakdown[:conclusion_gated], "#{label}: breakdown gated"
      POLICIES.each do |policy|
        assert_operator game.policy_score(policy), :<=, 99.0, "#{label}: #{policy} stays at 99 or less"
      end
    end

    def assert_concluded(game, label)
      game.reload
      assert game.mission_concluded_at.present?, "#{label}: concluded"
      assert_equal 'completed', game.status, label
      refute game.score_breakdown[:conclusion_gated], "#{label}: no longer gated"
    end

    # The honest end of the three debrief routes, as the client does it (a complete_task POST):
    # route 1 npc_sharma.ink debrief_end, route 3 the same ink after the forced start, route 4 taskOnKO.
    def finish_debrief(game)
      visit(game, 'major_incident_room')
      post complete_task_game_url(game, task_id: 'attend_debrief'), as: :json
      assert_response :success, response.body
    end

    # ---- the gate is on the rendered scenario ------------------------------------------------------

    test 'the rendered ncsc_debrief aim requires roomUnlocked it_security_office and nothing else' do
      game = new_game
      assert_equal({ 'evidence' => [{ 'roomUnlocked' => ROOM }] }, aim(game)['concludeRequires'])
      assert_equal true, aim(game)['missionConclusion']
      room = game.scenario_data['rooms'][ROOM]
      assert_equal 'rfid', room['lockType']
      assert_equal true, room['locked']
      assert_equal ['ravi_rfid_card'], Array(room['requires'])
    end

    # ---- forged ------------------------------------------------------------------------------------

    test 'a forged run (room visits, every task POST, conclude) is refused and the score is capped at 99' do
      game = new_game
      forged_visit_refused(game) # lockless door reach: the door of the unlocked room is refused now
      post_every_task(game)
      # Priya was never served, so her debrief task no longer completes for the forger either
      refute_equal 'completed', game.reload.player_state.dig('objectivesState', 'tasks', 'attend_debrief', 'status'),
                   'attend_debrief needs the unserved room'
      refute_includes game.player_state['unlockedRooms'], ROOM
      before = @completions

      body = conclude(game)

      assert_equal false, body['success']
      assert_equal MISSING, body['missing']
      assert_equal 'in_progress', body['status']
      assert_nil body['missionConcludedAt']
      assert_equal before, @completions, 'a refused conclusion fires no on_game_complete'
      game.reload
      assert_equal 'in_progress', game.status
      assert_nil game.mission_concluded_at
      assert_nil game.completed_at
      assert_capped(game, 'forged')
    end

    # The old gap D state: before the lockless door reach gate a forger got major_incident_room served
    # and attend_debrief completed. Seed that state directly (no honest or forged route reaches it now)
    # so the 99 cap is proved by the evidence gate and not by an incomplete task.
    test 'every task complete including attend_debrief, office never unlocked: gated, refused, capped at 99' do
      game = new_game
      post_every_task(game)
      state = game.reload.player_state.deep_dup
      state['objectivesState'] ||= {}
      tasks = (state['objectivesState']['tasks'] ||= {})
      tasks['attend_debrief'] = (tasks['attend_debrief'] || {}).merge('status' => 'completed')
      state['unlockedRooms'] = (Array(state['unlockedRooms']) + ['major_incident_room']).uniq
      game.update_column(:player_state, state)
      assert_equal 'completed', game.reload.player_state.dig('objectivesState', 'tasks', 'attend_debrief', 'status')
      refute_includes game.player_state['unlockedRooms'], ROOM

      body = conclude(game)

      assert_equal false, body['success']
      assert_equal MISSING, body['missing']
      assert_equal 'in_progress', body['status']
      assert_capped(game, 'all tasks, office locked')
    end

    test 'forged task POSTs alone (no conclude) also stay capped at 99 under every policy' do
      game = new_game
      forged_visit_refused(game)
      post_every_task(game)
      assert_capped(game, 'tasks only')
    end

    test 'a forged unlock of the office with no card is refused and writes nothing' do
      game = new_game
      post unlock_game_url(game), params: { targetType: 'door', targetId: ROOM, method: 'rfid' }, as: :json
      refute_includes game.reload.player_state['unlockedRooms'], ROOM
      assert_equal MISSING, conclude(game)['missing']
    end

    # Gap B: ward_7 is the start room, so serving it would record Sarah anyway (the same record GET
    # /ink and the room GET make). An add before that is repaired, so it equals the honest take_card;
    # the conclusion stays capped until the tasks are done (assert_capped tests above).
    test 'an item add of the card with no met record yet records Sarah, as serving ward_7 would' do
      game = new_game
      card = game.scenario_data['rooms']['ward_7']['npcs'].find { |n| n['id'] == 'sarah_mitchell' }['itemsHeld'].first
      post inventory_game_url(game), params: { action_type: 'add', item: card }, as: :json
      assert_includes game.reload.player_state['encounteredNPCs'], 'sarah_mitchell'
    end

    test "a /conclude on another player's game is 403 and changes nothing" do
      theirs = new_game(player: @other)
      before_state = theirs.player_state.deep_dup
      before_cols = theirs.attributes.slice('status', 'mission_concluded_at', 'completed_at', 'score')
      post conclude_game_url(theirs), as: :json
      assert_response :forbidden
      theirs.reload
      assert_equal before_state, theirs.player_state
      assert_equal before_cols, theirs.attributes.slice('status', 'mission_concluded_at', 'completed_at', 'score')
      assert_nil theirs.mission_concluded_at
    end

    # ---- residue ---------------------------------------------------------------------------------

    test 'RESIDUE (documented, not a regression): card, real rfid unlock, tasks and conclude still concludes' do
      game = new_game
      take_card(game)
      rfid_unlock(game)
      visit(game, ROOM)
      visit(game, 'major_incident_room')
      post_every_task(game)

      body = conclude(game)

      assert_equal true, body['success'], body.inspect
      assert_equal 'completed', body['status']
      assert_concluded(game, 'residue')
      assert_equal 100.0, game.policy_score('completion')
    end

    # ---- honest endings -----------------------------------------------------------------------------

    test 'honest route 1, the normal debrief: card, door, debrief, conclude, score 100' do
      game = new_game
      take_card(game)
      rfid_unlock(game)
      visit(game, ROOM)
      post_every_task(game)
      assert_operator game.reload.policy_score('completion'), :<=, 99.0, 'capped until the conclusion lands'
      finish_debrief(game)

      body = conclude(game)

      assert_equal true, body['success'], body.inspect
      assert_empty body['missing']
      assert_concluded(game, 'route 1')
      assert_equal 100.0, game.policy_score('completion'), 'default policy scores 100'
      assert_equal game.calculate_task_score, game.policy_score('objectives'), 'objectives is the raw task score once concluded (no 99 cap)'
      assert_equal 1, @completions, 'the hook fires once'
      assert_equal true, conclude(game)['success'], 'a repeated /conclude is accepted as already concluded'
      assert_equal 1, @completions
    end

    test 'honest route 3, the ICO-deadline forced debrief: deadline global synced, tasks skipped, debrief, conclude' do
      game = new_game
      take_card(game)
      rfid_unlock(game)
      visit(game, ROOM)
      # The 45-minute timer sets ico_deadline_missed in the client; Sarah's relay sets debrief_started.
      st = game.reload.player_state.deep_dup
      st['globalVariables'] = (st['globalVariables'] || {}).merge('ico_deadline_missed' => true, 'debrief_started' => true,
                                                                  'debrief_forced' => true)
      put sync_state_game_url(game), params: { globalVariables: st['globalVariables'] }, as: :json
      assert_response :success, response.body
      # The forced debrief closes the ICO advisory task off (skipTask mapping) and Priya completes attend_debrief.
      post skip_task_game_url(game, task_id: 'helen_ico_advisory'), as: :json
      finish_debrief(game)

      body = conclude(game)

      assert_equal true, body['success'], body.inspect
      assert_equal 'completed', body['status']
      assert_concluded(game, 'route 3')
    end

    test 'honest route 4, a KO of dr_sharma: taskOnKO completes attend_debrief, conclude succeeds' do
      game = new_game
      take_card(game)
      rfid_unlock(game)
      visit(game, ROOM)
      visit(game, 'major_incident_room')
      # taskOnKO: the client reports the KO, then posts the task (no conversation was held).
      post complete_task_game_url(game, task_id: 'attend_debrief'), as: :json
      assert_response :success, response.body

      body = conclude(game)

      assert_equal true, body['success'], body.inspect
      assert game.reload.mission_concluded_at.present?
    end

    test 'honest route 5, a reload: the unlocked room and the finished tasks persist and the conclusion lands' do
      game = new_game
      take_card(game)
      rfid_unlock(game)
      reloaded = Game.find(game.id)
      assert_includes reloaded.player_state['unlockedRooms'], ROOM
      get game_url(reloaded)
      assert_response :success
      assert_includes reloaded.reload.player_state['unlockedRooms'], ROOM, 'opening the game page loses nothing'
      finish_debrief(game)
      assert_equal true, conclude(game)['success']
    end
  end
end
