require 'test_helper'

module BreakEscape
  class GamesControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end

      @game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: {
          'startRoom' => 'reception',
          'startItemsInInventory' => [
            {
              'type' => 'lockpick',
              'name' => 'Lockpick',
              'id' => 'lockpick_1',
              'takeable' => true
            }
          ],
          'rooms' => {
            'reception' => {
              'type' => 'room_reception',
              'connections' => { 'north' => 'office' },
              'locked' => false,
              'objects' => []
            },
            'office' => {
              'type' => 'office',
              'connections' => { 'south' => 'reception' },
              'locked' => true,
              'lockType' => 'pin',
              'requires' => '1234',
              'objects' => []
            }
          }
        },
        player_state: {
          'currentRoom' => 'reception',
          'unlockedRooms' => ['reception'],
          'unlockedObjects' => [],
          'inventory' => [],
          'encounteredNPCs' => [],
          'globalVariables' => {},
          'biometricSamples' => [],
          'biometricUnlocks' => [],
          'bluetoothDevices' => [],
          'notes' => [],
          'health' => 100
        }
      )
    end

    # ─── Avatar / configuration guard ───────────────────────────────────────

    test 'show redirects to configuration when player has no avatar selected' do
      PlayerPreference.find_by(player: @player).update_column(:selected_sprite, nil)
      get game_url(@game)
      assert_redirected_to configuration_url(game_id: @game.id)
    end

    test "show redirects to configuration when selected avatar is excluded by the scenario's validSprites" do
      # @player has female_hacker_hood_v2; a male_* restriction excludes it
      restricted_game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: @game.scenario_data.merge('validSprites' => ['male_*']),
        player_state: @game.player_state.dup
      )
      get game_url(restricted_game)
      assert_redirected_to configuration_url(game_id: restricted_game.id)
    end

    test "show succeeds when selected avatar matches the scenario's validSprites" do
      permitted_game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: @game.scenario_data.merge('validSprites' => ['female_*']),
        player_state: @game.player_state.dup
      )
      get game_url(permitted_game)
      assert_response :success
    end

    # ─── Game show ───────────────────────────────────────────────────────────

    # The CyberChef page's own CSP gained frame-src data: (static_files_controller); the game page must not.
    test 'game page CSP is unchanged: no frame-src, default-src self https, object-src none' do
      get game_url(@game)
      assert_response :success
      csp = response.headers['Content-Security-Policy'].to_s
      assert_no_match(/frame-src/, csp)
      assert_match(/default-src 'self' https:/, csp)
      assert_match(/object-src 'none'/, csp)
    end

    test 'should show game' do
      get game_url(@game)
      assert_response :success
    end

    test 'show should return HTML with game container' do
      get game_url(@game)
      assert_response :success
      assert_select '#game-container'
      assert_match(/window\.breakEscapeConfig/, response.body)
    end

    # The config object is emitted inside a <script> tag. A scenario-author
    # string containing </script> must not close the tag and inject markup;
    # json_escape turns < > & into \uXXXX so the breakout is impossible.
    test 'a scenario-author display name cannot break out of the config script' do
      @mission.update!(display_name: %q{</script><script>alert('xss')</script>})
      get game_url(@game)
      assert_response :success

      # the raw breakout sequence must not reach the page
      assert_no_match(%r{</script><script>alert}, response.body)
      # the value is still present, escaped, so the game reads the real name
      assert_match(/missionDisplayName: "\\u003c\/script\\u003e\\u003cscript\\u003ealert/, response.body)
    end

    test 'show passes a host game shell its links, and leaves them null without a hook' do
      get game_url(@game)
      assert_match(/shellReturnUrl: null/, response.body)
      assert_match(/walkthroughUrl: null/, response.body)
      assert_select 'link[rel=icon]', 0

      BreakEscape.configuration.shell_links = lambda do |game|
        { menu_url: '/events/1/play/operations', return_url: "/events/1/play/operations/#{game.id}/debrief",
          return_label: 'Debrief', walkthrough_url: 'https://example.org/walkthrough',
          icon_url: '/assets/game-icon-96.png', ignored: 'x' }
      end
      get game_url(@game)
      assert_response :success
      assert_match(%r{shellMenuUrl: "/events/1/play/operations"}, response.body)
      assert_match(%r{shellReturnUrl: "/events/1/play/operations/#{@game.id}/debrief"}, response.body)
      assert_match(/shellReturnLabel: "Debrief"/, response.body)
      assert_match(%r{walkthroughUrl: "https://example.org/walkthrough"}, response.body)
      assert_select 'link[rel=icon][type="image/png"][href="/assets/game-icon-96.png"]', 1
      refute_match(/ignored/, response.body)

      # A failing hook never breaks the game page
      BreakEscape.configuration.shell_links = ->(_game) { raise 'boom' }
      get game_url(@game)
      assert_response :success
      assert_match(/shellReturnUrl: null/, response.body)
    ensure
      BreakEscape.configuration.shell_links = nil
    end

    test 'show should inject game configuration' do
      get game_url(@game)
      assert_response :success

      # Check that config is in the page
      assert_match(/gameId.*#{@game.id}/, response.body)
      assert_match(/apiBasePath/, response.body)
      assert_match(/csrfToken/, response.body)
    end

    test 'scenario endpoint should return JSON' do
      get scenario_game_url(@game)
      assert_response :success
      assert_equal 'application/json', @response.media_type

      json = JSON.parse(@response.body)
      assert json['startRoom']
      assert json['rooms']
    end

    test 'sync_state should update player state for current room' do
      put sync_state_game_url(@game), params: {
        currentRoom: 'reception'
      }

      assert_response :success
      json = JSON.parse(@response.body)
      assert json['success']

      @game.reload
      assert_equal 'reception', @game.player_state['currentRoom']
    end

    test 'SECURITY: sync_state rejects teleport to locked room' do
      # 'office' is locked and not in unlockedRooms; player is in 'reception'.
      # R4 MINOR 1: the forged room is skipped and reported in notSaved (not a batch rollback);
      # the saved room and unlockedRooms are untouched, so no teleport lands.
      put sync_state_game_url(@game), params: { currentRoom: 'office' }

      assert_response :success
      json = JSON.parse(@response.body)
      assert_equal true, json['success']
      assert_includes Array(json['notSaved']), 'currentRoom'

      @game.reload
      assert_equal 'reception', @game.player_state['currentRoom'],
                   'Player should still be in reception after rejected teleport'
      assert_not_includes @game.player_state['unlockedRooms'], 'office'
    end

    # Awareness world-play: the episode runner calls window.loadRoom(world.room),
    # which fetches the room endpoint. Only the declared world room is opened.
    test 'room endpoint serves the declared awareness world room without a key' do
      data = @game.scenario_data.deep_dup
      data['social'] = { 'awarenessEpisode' => { 'world' => { 'room' => 'office', 'startRoom' => 'reception' } } }
      @game.update!(scenario_data: data)

      get room_game_url(@game, room_id: 'office')

      assert_response :success
      assert_equal 'office', response.parsed_body['room_id']
      assert_includes @game.reload.player_state['unlockedRooms'], 'office'
    end

    test 'room endpoint still returns 403 for a locked room the episode does not declare' do
      data = @game.scenario_data.deep_dup
      data['rooms']['vault'] = { 'type' => 'office', 'connections' => {}, 'locked' => true,
                                 'lockType' => 'pin', 'requires' => '9999', 'objects' => [] }
      data['social'] = { 'awarenessEpisode' => { 'world' => { 'room' => 'office', 'startRoom' => 'reception' } } }
      @game.update!(scenario_data: data)

      get room_game_url(@game, room_id: 'vault')

      assert_response :forbidden
      assert_not_includes @game.reload.player_state['unlockedRooms'], 'vault'
    end

    test 'room endpoint is unchanged for a scenario with no world block' do
      data = @game.scenario_data.deep_dup
      data['social'] = { 'awarenessEpisode' => { 'id' => 'e_no_world' } }
      @game.update!(scenario_data: data)

      get room_game_url(@game, room_id: 'office')

      assert_response :forbidden
      assert_not_includes @game.reload.player_state['unlockedRooms'], 'office'
    end

    test 'room endpoint is unchanged for a scenario with no social block' do
      get room_game_url(@game, room_id: 'office')

      assert_response :forbidden
    end

    test 'SECURITY: submittedFlags pre-injection via update_task_progress is blocked' do
      # Build a game that has a submit_flags objective task.
      # Abandon @game first so the unique partial index allows the new in_progress record.
      @game.update!(status: 'abandoned')
      target_flags = ['FLAG{s3cr3t_capture}']
      flagged_game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: @game.scenario_data.merge(
          'objectives' => [
            {
              'aimId' => 'ctf',
              'title' => 'Capture the Flag',
              'tasks' => [
                {
                  'taskId' => 'submit_flag_1',
                  'type' => 'submit_flags',
                  'title' => 'Submit the flag',
                  'targetFlags' => target_flags
                }
              ]
            }
          ]
        ),
        player_state: @game.player_state.dup
      )

      # Step 1: Attacker pre-injects correct flags via update_task_progress
      put update_task_progress_game_url(flagged_game, task_id: 'submit_flag_1'),
          params: { progress: 1, submittedFlags: target_flags }
      assert_response :not_found # submit_flags tasks take no client progress

      # The endpoint no longer stores a client-supplied list at all
      flagged_game.reload
      stored_flags = flagged_game.player_state.dig('objectivesState', 'tasks', 'submit_flag_1', 'submittedFlags')
      assert_nil stored_flags, 'update_task_progress must not store client-supplied submittedFlags'

      # Step 2: Attacker calls complete_task WITHOUT submittedFlags in the request body
      # The fix ensures stored flags are NOT used — this must fail
      post complete_task_game_url(flagged_game, task_id: 'submit_flag_1')

      assert_response :unprocessable_entity,
                      'complete_task without submittedFlags in body must fail (pre-injected stored flags must not be used)'
      json = JSON.parse(@response.body)
      assert_equal false, json['success']
      assert_match(/flag/i, json['error'])

      # Confirm the task was NOT marked complete
      flagged_game.reload
      task_status = flagged_game.player_state.dig('objectivesState', 'tasks', 'submit_flag_1', 'status')
      assert_not_equal 'completed', task_status,
                       'Task must remain incomplete when valid flags are omitted from the request body'
    end

    test 'unlock endpoint should reject invalid attempts' do
      post unlock_game_url(@game), params: {
        targetType: 'room',
        targetId: 'office',
        attempt: 'wrong_code',
        method: 'pin'
      }

      assert_response :unprocessable_entity
      json = JSON.parse(@response.body)
      assert_equal false, json['success']
      assert_equal 'Invalid attempt', json['message']
    end

    # m02 playtest: the cracker lit four green pips for 1234 at a lock whose PIN
    # was 0417, because the client scored guesses against a default '1234'. The
    # server, which holds the PIN, now scores them.
    test 'a wrong PIN returns PIN cracker pips scored against the real PIN when the player carries one' do
      @game.scenario_data['rooms']['office']['requires'] = '0417'
      @game.player_state['inventory'] = [{ 'type' => 'pin-cracker', 'name' => 'PIN Cracker', 'id' => 'pin_cracker' }]
      @game.save!

      post unlock_game_url(@game), params: { targetType: 'door', targetId: 'office', attempt: '1234', method: 'pin' }

      assert_response :unprocessable_entity
      json = JSON.parse(@response.body)
      assert_equal false, json['success']
      assert_equal({ 'rightPlace' => 0, 'rightNumber' => 2 }, json['feedback'])
    end

    test 'a wrong PIN returns no pips without a PIN cracker' do
      post unlock_game_url(@game), params: { targetType: 'door', targetId: 'office', attempt: '1243', method: 'pin' }

      assert_response :unprocessable_entity
      assert_nil JSON.parse(@response.body)['feedback']
    end

    test 'a wrong password that differs only in case is flagged caseMismatch' do
      office = @game.scenario_data['rooms']['office']
      office['lockType'] = 'password'
      office['requires'] = 'CascadeWindow19'
      @game.save!

      post unlock_game_url(@game), params: { targetType: 'door', targetId: 'office', attempt: 'cascadewindow19', method: 'password' }
      assert_response :unprocessable_entity
      assert_equal true, JSON.parse(@response.body)['caseMismatch']

      post unlock_game_url(@game), params: { targetType: 'door', targetId: 'office', attempt: 'cascadewindow20', method: 'password' }
      assert_response :unprocessable_entity
      assert_nil JSON.parse(@response.body)['caseMismatch']
    end

    test 'mastermind scoring counts each PIN digit once' do
      score = ->(secret, guess) { Game.mastermind_feedback(secret, guess) }
      assert_equal({ rightPlace: 0, rightNumber: 2 }, score.('0417', '1234'))
      assert_equal({ rightPlace: 4, rightNumber: 0 }, score.('0417', '0417'))
      assert_equal({ rightPlace: 2, rightNumber: 2 }, score.('0417', '0471'))
      assert_equal({ rightPlace: 1, rightNumber: 0 }, score.('1987', '1111'))
      assert_equal({ rightPlace: 0, rightNumber: 4 }, score.('9090', '0909'))
      assert_equal({ rightPlace: 0, rightNumber: 2 }, score.('1123', '4511'))
      assert_equal({ rightPlace: 1, rightNumber: 1 }, score.('1123', '1415'))
    end

    test 'game setup has correct scenario data' do
      # Verify the test setup is correct before running unlock tests
      assert @game.scenario_data['rooms']['office'].present?
      office = @game.scenario_data['rooms']['office']
      assert_equal true, office['locked']
      assert_equal 'pin', office['lockType']
      assert_equal '1234', office['requires']
    end

    test 'unlock endpoint should accept correct pin code' do
      # Debug: Check scenario before making request
      assert @game.scenario_data['rooms']['office']['requires'] == '1234',
             "Office room should require PIN 1234, but requires: #{@game.scenario_data['rooms']['office']['requires']}"

      post unlock_game_url(@game), params: {
        targetType: 'door',
        targetId: 'office',
        attempt: '1234',
        method: 'pin'
      }

      assert_response :success,
                      "Expected 200, got #{@response.status}. Response: #{response.body}"
      json = JSON.parse(@response.body)
      assert json['success'], "Response success should be true: #{json}"
      assert_equal 'door', json['type']
      assert json['roomData']

      @game.reload
      assert_includes @game.player_state['unlockedRooms'], 'office'
    end

    test 'inventory endpoint should add items' do
      # Create a test scenario that doesn't include the lockpick in starting items
      @game.scenario_data['startItemsInInventory'] = []
      @game.scenario_data['rooms']['reception']['objects'] = [
        {
          'id' => 'note_1',
          'type' => 'note',
          'name' => 'Test Note',
          'takeable' => true
        }
      ]
      @game.player_state['inventory'] = []
      @game.save!

      post inventory_game_url(@game), params: {
        action_type: 'add',
        item: { type: 'note', name: 'Test Note', id: 'note_1' }
      }

      assert_response :success
      json = JSON.parse(@response.body)
      assert json['success']
      # Sync deltas P2: the /inventory add answer no longer echoes the inventory.
      assert_nil json['inventory']

      @game.reload
      assert_equal 1, @game.player_state['inventory'].length
    end

    test 'inventory endpoint accepts a room-map decor cup, keeps it, and removes it by id' do
      # room_hq_break is a real map with decor cups (ids "<room>_<image>_<Tiled id>")
      @game.scenario_data['rooms']['hq_break'] = { 'type' => 'room_hq_break', 'locked' => false, 'connections' => {}, 'objects' => [] }
      @game.player_state['unlockedRooms'] = Array(@game.player_state['unlockedRooms']) | ['hq_break']
      @game.player_state['inventory'] = []
      @game.save!

      cup = { type: 'office-misc-cup', name: 'Cup of coffee', id: 'hq_break_office-misc-cup_21', decor: true, takeable: true }
      post inventory_game_url(@game), params: { action_type: 'add', item: cup }, as: :json
      assert_response :success
      assert_equal 1, @game.reload.player_state['inventory'].length

      # A second cup of the same sprite elsewhere is a separate item
      post inventory_game_url(@game), params: { action_type: 'add', item: cup.merge(type: 'office-misc-cup2', id: 'hq_break_office-misc-cup2_16') }, as: :json
      assert_response :success
      assert_equal 2, @game.reload.player_state['inventory'].length

      post inventory_game_url(@game), params: { action_type: 'remove', item: { id: 'hq_break_office-misc-cup_21' } }
      assert_response :success
      assert_equal ['hq_break_office-misc-cup2_16'], @game.reload.player_state['inventory'].map { |i| i['id'] }
    end

    test 'inventory endpoint refuses decor on anything that is not a cup' do
      @game.player_state['inventory'] = []
      @game.save!
      post inventory_game_url(@game), params: {
        action_type: 'add', item: { type: 'key', name: 'Master Key', id: 'master_x', decor: true, takeable: true }
      }, as: :json
      assert_response :unprocessable_entity
      assert_empty @game.reload.player_state['inventory']
    end

    # Ink endpoint tests
    test 'ink endpoint should require npc parameter' do
      get ink_game_url(@game)
      assert_response :bad_request
      json = JSON.parse(response.body)
      assert_includes json['error'], 'npc'
    end

    test 'ink endpoint should return 404 for non-existent NPC' do
      get ink_game_url(@game), params: { npc: 'non-existent' }
      assert_response :not_found
    end

    test 'ink endpoint should return 404 for NPC without story file' do
      # Game doesn't have NPCs with story files by default
      get ink_game_url(@game), params: { npc: 'missing-npc' }
      assert_response :not_found
    end

    # ─── Security: flag answers must never reach the client ──────────────────

    SECRET_FLAGS = ['FLAG{s3cr3t_v4lu3}', 'FLAG{4n0th3r_fl4g}'].freeze

    def game_with_flag_objectives
      # Abandon the setup game so the unique partial index allows the new in_progress record.
      @game.update!(status: 'abandoned')
      Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: @game.scenario_data.merge(
          'objectives' => [
            {
              'aimId' => 'capture_flag',
              'title' => 'Capture the Flag',
              'tasks' => [
                {
                  'taskId' => 'submit_flag_1',
                  'type' => 'submit_flags',
                  'title' => 'Submit the CTF flag',
                  'targetFlags' => SECRET_FLAGS
                }
              ]
            }
          ]
        ),
        player_state: @game.player_state.dup
      )
    end

    test 'SECURITY: scenario endpoint does not expose targetFlags' do
      game = game_with_flag_objectives
      get scenario_game_url(game)
      assert_response :success

      body = response.body
      SECRET_FLAGS.each do |flag|
        assert_not body.include?(flag),
                   "SECURITY: scenario endpoint must not leak flag answer '#{flag}'"
      end

      json = JSON.parse(body)
      json['objectives']&.each do |aim|
        aim['tasks']&.each do |task|
          assert_nil task['targetFlags'],
                     "targetFlags must be absent from /scenario response (task: #{task['taskId']})"
        end
      end
    end

    test 'SECURITY: objectives endpoint does not expose targetFlags' do
      game = game_with_flag_objectives
      get objectives_game_url(game)
      assert_response :success

      body = response.body
      SECRET_FLAGS.each do |flag|
        assert_not body.include?(flag),
                   "SECURITY: objectives endpoint must not leak flag answer '#{flag}'"
      end

      json = JSON.parse(body)
      json['objectives']&.each do |aim|
        aim['tasks']&.each do |task|
          assert_nil task['targetFlags'],
                     "targetFlags must be absent from /objectives response (task: #{task['taskId']})"
        end
      end
    end

    test 'SECURITY: scenario endpoint strips targetFlags but preserves other task fields' do
      game = game_with_flag_objectives
      get scenario_game_url(game)
      assert_response :success

      json = JSON.parse(response.body)
      task = json['objectives']&.first&.dig('tasks', 0)
      assert task, 'Task should be present in objectives'
      assert_equal 'submit_flag_1', task['taskId']
      assert_equal 'submit_flags',  task['type']
      assert_equal 'Submit the CTF flag', task['title']
      assert_nil task['targetFlags'], 'targetFlags must be stripped'
    end

    # ─── Reset action ──────────────────────────────────────────────────────────

    test 'reset resets player state to initial values' do
      @game.player_state['unlockedRooms'] = %w[reception office]
      @game.player_state['encounteredNPCs'] = ['guard']
      @game.save!

      post reset_game_url(@game)

      assert_response :success
      json = JSON.parse(response.body)
      assert json['success']

      @game.reload
      assert_equal ['reception'], @game.player_state['unlockedRooms'],
                   'unlockedRooms should be reset to start room only'
      assert_empty @game.player_state['encounteredNPCs']
    end

    test 'reset preserves VM context keys' do
      @game.player_state['vm_set_id'] = 42
      @game.player_state['standalone_flags'] = ['FLAG{test}']
      @game.player_state['unlockedRooms'] = %w[reception office]
      @game.save!

      post reset_game_url(@game)

      assert_response :success
      @game.reload
      assert_equal 42, @game.player_state['vm_set_id'], 'vm_set_id must be preserved'
      assert_equal ['FLAG{test}'], @game.player_state['standalone_flags']
      assert_equal ['reception'], @game.player_state['unlockedRooms'], 'progress must be reset'
    end

    test "SECURITY: reset rejects another player's game" do
      other_player = break_escape_demo_users(:other_user)
      other_game = Game.create!(
        mission: @mission,
        player: other_player,
        scenario_data: @game.scenario_data,
        player_state: @game.player_state.dup
      )
      original_state = other_game.player_state.dup

      # current_player in standalone test mode is always :test_user
      post reset_game_url(other_game)

      # ApplicationController rescue_from Pundit::NotAuthorizedError redirects to root
      assert_response :redirect
      other_game.reload
      assert_equal original_state['unlockedRooms'], other_game.player_state['unlockedRooms'],
                   "Other player's state must be unchanged after rejected reset"
    end

    # ─── New Session action ────────────────────────────────────────────────────

    test 'new_session creates a new game for the same mission' do
      post new_session_game_url(@game)

      assert_response :success
      json = JSON.parse(response.body)
      assert json['success']
      assert json['redirect_url'].present?

      new_id = json['redirect_url'].split('/').last.to_i
      new_game = Game.find(new_id)
      assert_equal @mission, new_game.mission
      assert_equal @player,  new_game.player
      assert_not_equal @game.id, new_game.id
    end

    test 'new_session preserves VM context from original game' do
      @game.player_state['vm_set_id'] = 99
      @game.player_state['standalone_flags'] = ['FLAG{preserved}']
      @game.save!

      post new_session_game_url(@game)

      assert_response :success
      json = JSON.parse(response.body)
      new_id = json['redirect_url'].split('/').last.to_i
      new_game = Game.find(new_id)
      assert_equal 99, new_game.player_state['vm_set_id'], 'vm_set_id must carry over'
      assert_equal ['FLAG{preserved}'], new_game.player_state['standalone_flags']
    end

    test "SECURITY: new_session rejects another player's game" do
      other_player = break_escape_demo_users(:other_user)
      other_game = Game.create!(
        mission: @mission,
        player: other_player,
        scenario_data: @game.scenario_data,
        player_state: @game.player_state.dup
      )

      post new_session_game_url(other_game)

      # ApplicationController rescue_from Pundit::NotAuthorizedError redirects to root
      assert_response :redirect
    end

    test 'SECURITY: requires field is absent from scenario response for pin-locked rooms' do
      get scenario_game_url(@game)
      assert_response :success

      json = JSON.parse(response.body)
      office = json.dig('rooms', 'office')
      assert office, 'Office room should be present in scenario'
      assert_nil office['requires'],
                 "SECURITY: 'requires' (PIN answer) must not be sent to the client for pin-locked rooms"
    end

    # biometric_breach: a 5-digit door PIN (72958) could not be typed, because the
    # client never sees `requires` and the pad assumed 4 digits. The server now
    # sends the length, and still never the PIN or a password.
    test 'SECURITY: bootstrap and room payloads send pinLength but no PIN or password' do
      office = @game.scenario_data['rooms']['office']
      office['requires'] = '72958'
      office['objects'] = [
        { 'id' => 'safe', 'type' => 'safe', 'name' => 'Safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '204816' },
        { 'id' => 'pc', 'type' => 'pc', 'name' => 'PC', 'locked' => true, 'lockType' => 'password', 'requires' => 'hunter2secret' }
      ]
      @game.player_state['unlockedRooms'] = %w[reception office]
      @game.save!

      get scenario_game_url(@game)
      assert_response :success
      boot = JSON.parse(response.body)
      assert_equal 5, boot.dig('rooms', 'office', 'pinLength')
      assert_nil boot.dig('rooms', 'office', 'requires')

      get room_game_url(@game, room_id: 'office')
      assert_response :success
      room_body = response.body
      safe = JSON.parse(room_body).dig('room', 'objects').find { |o| o['id'] == 'safe' }
      assert_equal 6, safe['pinLength']

      { 'bootstrap' => JSON.generate(boot), 'room payload' => room_body }.each do |where, body|
        %w[72958 204816 hunter2secret].each do |secret|
          assert_not_includes body, secret, "SECURITY: lock answer #{secret} reached the #{where}"
        end
      end
    end

    # ─── vm_panel / vm_set_panel: standalone mode guard ───────────────────────

    # ========================================================================
    # SECURITY TESTS: VM Console Access Enforcement
    # ========================================================================
    # These tests verify that the vm_panel endpoint enforces room-based access
    # controls to prevent players from skipping game narrative and directly
    # accessing VM consoles.

    # D3: container contents are filtered with the same shared rule as room objects.
    CONTAINER_FILTER_CASES = [
        ['same name, different ids: kept', { 'type' => 'suitcase', 'name' => 'Locked Briefcase', 'id' => 'bag_2' }, { 'type' => 'suitcase', 'name' => 'Locked Briefcase', 'id' => 'bag_1' }, false],
        ['same id: hidden', { 'type' => 'suitcase', 'name' => 'Locked Briefcase', 'id' => 'bag_1' }, { 'type' => 'suitcase', 'name' => 'Locked Briefcase', 'id' => 'bag_1' }, true],
        ['room id only, same name: hidden by name', { 'type' => 'suitcase', 'name' => 'Locked Briefcase', 'id' => 'bag_1' }, { 'type' => 'suitcase', 'name' => 'Locked Briefcase' }, true],
        ['inventory id only, same name: hidden by name', { 'type' => 'suitcase', 'name' => 'Locked Briefcase' }, { 'type' => 'suitcase', 'name' => 'Locked Briefcase', 'id' => 'bag_1' }, true],
        ['both id-less, same name: hidden', { 'type' => 'suitcase', 'name' => 'Locked Briefcase' }, { 'type' => 'suitcase', 'name' => 'Locked Briefcase' }, true],
        ['opens_lock-only keys: hidden', { 'type' => 'key', 'name' => 'Office Key', 'opens_lock' => 'office' }, { 'type' => 'key', 'name' => 'Office Key', 'opens_lock' => 'office' }, true],
        ['opens_lock-only keys, different locks: kept', { 'type' => 'key', 'name' => 'Key', 'opens_lock' => 'a' }, { 'type' => 'key', 'name' => 'Key', 'opens_lock' => 'b' }, false],
        ['different type, same name: kept', { 'type' => 'notes', 'name' => 'Locked Briefcase' }, { 'type' => 'suitcase', 'name' => 'Locked Briefcase' }, false],
        ['room item with no id or name: hidden by type', { 'type' => 'suitcase' }, { 'type' => 'suitcase', 'name' => 'Locked Briefcase', 'id' => 'bag_1' }, true]
      ].freeze

    CONTAINER_FILTER_CASES.each_with_index do |(label, item, held, hidden), i|
      test "filter_container_contents item filter case #{i}: #{label}" do
        @game.player_state['inventory'] = [held.dup]
        controller = GamesController.new
        controller.instance_variable_set(:@game, @game)
        result = controller.send(:filter_container_contents, { 'contents' => [item.dup] })
        assert_equal hidden ? 0 : 1, result.length
      end
    end

    # EH1 m1: a cutless key that reaches the client by a server-granted path carries its lock's
    # pins, so the lockpicking pad never reads a fitting key as "none of your keys fit".
    KEY_FIRST_LOCK_PINS = [60, 20, 50, 30].freeze

    def key_first_scenario(npc_keys: [])
      {
        'startRoom' => 'hall',
        'rooms' => {
          'hall' => {
            'type' => 'room_reception',
            'connections' => {},
            'locked' => false,
            'npcs' => [{ 'id' => 'guard', 'itemsHeld' => npc_keys }],
            'objects' => [
              { 'id' => 'kf_locker', 'type' => 'suitcase', 'lockType' => 'key',
                'requires' => 'kf_lock', 'keyPins' => KEY_FIRST_LOCK_PINS.dup, 'locked' => true }
            ]
          }
        }
      }
    end

    test 'a cutless key in container contents comes out with the pins of the lock it opens' do
      @game.update!(scenario_data: key_first_scenario)
      controller = GamesController.new
      controller.instance_variable_set(:@game, @game)
      key = { 'type' => 'key', 'name' => 'Locker Key', 'opens_lock' => 'kf_lock' }
      result = controller.send(:filter_container_contents, { 'contents' => [key] })
      assert_equal 1, result.length
      assert_equal KEY_FIRST_LOCK_PINS, result.first['keyPins']
      assert_not result.first.key?('requires')
    end

    test 'a cutless key an NPC holds comes out of the room payload with the pins of the lock it opens' do
      key = { 'type' => 'key', 'name' => 'Locker Key', 'opens_lock' => 'kf_lock' }
      @game.update!(scenario_data: key_first_scenario(npc_keys: [key]))
      room = @game.filtered_room_data('hall')
      held = room['npcs'].find { |n| n['id'] == 'guard' }['itemsHeld']
      assert_equal 1, held.length
      assert_equal KEY_FIRST_LOCK_PINS, held.first['keyPins']
      assert_not held.first.key?('requires')
      assert_not room['objects'].find { |o| o['id'] == 'kf_locker' }.key?('requires')
    end

    test 'find_vm_launcher_room finds room containing vm-launcher for matching vm title' do
      controller = GamesController.new
      scenario = {
        'rooms' => {
          'server_room' => {
            'objects' => [
              { 'type' => 'vm-launcher', 'vm' => { 'title' => 'kali' } }
            ]
          },
          'start_room' => {
            'objects' => []
          }
        }
      }

      result = controller.send(:find_vm_launcher_room, scenario, 'kali')
      assert_equal 'server_room', result
    end

    test 'find_vm_launcher_room returns nil when vm title not found' do
      controller = GamesController.new
      scenario = {
        'rooms' => {
          'server_room' => {
            'objects' => [
              { 'type' => 'vm-launcher', 'vm' => { 'title' => 'ubuntu' } }
            ]
          }
        }
      }

      result = controller.send(:find_vm_launcher_room, scenario, 'kali')
      assert_nil result
    end

    test 'find_vm_launcher_room handles missing rooms gracefully' do
      controller = GamesController.new
      scenario = {}

      result = controller.send(:find_vm_launcher_room, scenario, 'kali')
      assert_nil result
    end

    test 'find_vm_launcher_room handles rooms without objects' do
      controller = GamesController.new
      scenario = {
        'rooms' => {
          'server_room' => {}
        }
      }

      result = controller.send(:find_vm_launcher_room, scenario, 'kali')
      assert_nil result
    end

    test 'SECURITY: room_unlocked? returns false for locked rooms' do
      game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: @game.scenario_data,
        player_state: {
          'currentRoom' => 'reception',
          'unlockedRooms' => ['reception'], # only reception is unlocked
          'unlockedObjects' => []
        }
      )

      # office is NOT in unlockedRooms
      assert_not game.room_unlocked?('office'),
                 'room_unlocked? should return false for locked rooms'
    end

    test 'SECURITY: room_unlocked? returns true for start room' do
      game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: @game.scenario_data,
        player_state: {
          'currentRoom' => 'reception',
          'unlockedRooms' => [], # empty
          'unlockedObjects' => []
        }
      )

      # reception is the start room
      assert game.room_unlocked?('reception'),
             'room_unlocked? should return true for start room even if not in unlockedRooms'
    end

    test 'SECURITY: room_unlocked? returns true for explicitly unlocked rooms' do
      game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: @game.scenario_data,
        player_state: {
          'currentRoom' => 'reception',
          'unlockedRooms' => %w[reception office], # office is unlocked
          'unlockedObjects' => []
        }
      )

      assert game.room_unlocked?('office'),
             'room_unlocked? should return true for rooms in unlockedRooms'
    end

    test 'SECURITY: vm_panel gate blocks access when room not unlocked' do
      # This test documents the gate behavior:
      # The find_vm_launcher_room returns a room_id,
      # then room_unlocked? is called.
      # If room_unlocked? returns false, vm_panel returns 403 Forbidden.

      game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: {
          'startRoom' => 'reception',
          'rooms' => {
            'reception' => { 'objects' => [] },
            'server_room' => {
              'objects' => [
                { 'type' => 'vm-launcher', 'vm' => { 'title' => 'kali' } }
              ]
            }
          }
        },
        player_state: {
          'currentRoom' => 'reception',
          'unlockedRooms' => ['reception'], # server_room NOT unlocked
          'unlockedObjects' => []
        }
      )

      controller = GamesController.new
      room_id = controller.send(:find_vm_launcher_room, game.scenario_data, 'kali')
      assert_equal 'server_room', room_id

      # The gate checks: if launcher_room_id && !game.room_unlocked?(launcher_room_id)
      assert_not game.room_unlocked?(room_id),
                 'Gate would block: room is found but not unlocked'
    end

    test 'SECURITY: vm_panel gate passes when room is unlocked' do
      # When find_vm_launcher_room returns a room AND room_unlocked? returns true,
      # the gate passes and console access is enabled.

      game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: {
          'startRoom' => 'reception',
          'rooms' => {
            'reception' => { 'objects' => [] },
            'server_room' => {
              'objects' => [
                { 'type' => 'vm-launcher', 'vm' => { 'title' => 'kali' } }
              ]
            }
          }
        },
        player_state: {
          'currentRoom' => 'reception',
          'unlockedRooms' => %w[reception server_room], # server_room IS unlocked
          'unlockedObjects' => []
        }
      )

      controller = GamesController.new
      room_id = controller.send(:find_vm_launcher_room, game.scenario_data, 'kali')
      assert_equal 'server_room', room_id

      # The gate checks: if launcher_room_id && !game.room_unlocked?(launcher_room_id)
      # Since room_unlocked? returns true, the gate passes
      assert game.room_unlocked?(room_id),
             'Gate would pass: room is found and unlocked'
    end

    test 'SECURITY: vm_panel gate gracefully degrades when vm_launcher not in scenario' do
      # When find_vm_launcher_room returns nil (launcher not found),
      # the gate skips the check (returns nil is falsy in the if condition)
      # This allows non-standard scenarios to work.

      game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: {
          'startRoom' => 'reception',
          'rooms' => {
            'reception' => { 'objects' => [] }
            # No server_room, no vm_launcher
          }
        },
        player_state: {
          'currentRoom' => 'reception',
          'unlockedRooms' => ['reception'],
          'unlockedObjects' => []
        }
      )

      controller = GamesController.new
      room_id = controller.send(:find_vm_launcher_room, game.scenario_data, 'kali')
      assert_nil room_id,
                 'find_vm_launcher_room returns nil when launcher not found'

      # Gate condition: if launcher_room_id && !game.room_unlocked?(launcher_room_id)
      # Since launcher_room_id is nil, the gate is skipped (no 403 returned)
    end

    # ========================================================================
    # STANDALONE MODE TESTS
    # ========================================================================

    test 'vm_panel returns 404 in standalone mode (hacktivity_mode? is false)' do
      # In the engine's test/dummy app, VmSet and FlagService are not defined,
      # so Mission.hacktivity_mode? returns false — both panel actions should 404.
      assert_not BreakEscape::Mission.hacktivity_mode?,
                 'Precondition: test/dummy must not have VmSet/FlagService defined'

      get vm_panel_game_url(@game)
      assert_response :not_found
    end

    test 'vm_set_panel returns 404 in standalone mode (hacktivity_mode? is false)' do
      assert_not BreakEscape::Mission.hacktivity_mode?,
                 'Precondition: test/dummy must not have VmSet/FlagService defined'

      get vm_set_panel_game_url(@game)
      assert_response :not_found
    end

    # ─── unlock_vm_console: the launcher-reached console unlock endpoint ────────

    test 'unlock_vm_console returns 404 in standalone mode (hacktivity_mode? is false)' do
      # The owner may reach the action (authorize passes), but with no VmSet/FlagService in the
      # dummy app it is standalone mode, so the endpoint is a no-op 404. The real unlock (and the
      # ::Vm.default_enable_console value) is exercised in Hacktivity's Vm#apply_default_console!
      # tests, which run where ::Vm exists.
      assert_not BreakEscape::Mission.hacktivity_mode?,
                 'Precondition: test/dummy must not have VmSet/FlagService defined'

      post unlock_vm_console_game_url(@game)
      assert_response :not_found
    end

    test "SECURITY: unlock_vm_console rejects another player's game" do
      other_player = break_escape_demo_users(:other_user)
      other_game = Game.create!(
        mission: @mission,
        player: other_player,
        scenario_data: @game.scenario_data,
        player_state: @game.player_state.dup
      )

      # current_player in standalone test mode is always :test_user, so this is a non-owner.
      post unlock_vm_console_game_url(other_game), as: :json
      assert_response :forbidden
    end

    test 'SECURITY: unlock_vm_console shares the room gate (blocked when launcher room is locked)' do
      # Documents that the endpoint uses the same find_vm_launcher_room + room_unlocked? gate as
      # vm_panel: a launcher the player has not reached is refused before any console change.
      game = Game.create!(
        mission: @mission,
        player: @player,
        scenario_data: {
          'startRoom' => 'reception',
          'rooms' => {
            'reception'   => { 'objects' => [] },
            'server_room' => { 'objects' => [{ 'type' => 'vm-launcher', 'vm' => { 'title' => 'kali' } }] }
          }
        },
        player_state: {
          'currentRoom' => 'reception',
          'unlockedRooms' => ['reception'], # server_room NOT unlocked
          'unlockedObjects' => []
        }
      )

      controller = GamesController.new
      room_id = controller.send(:find_vm_launcher_room, game.scenario_data, 'kali')
      assert_equal 'server_room', room_id
      assert_not game.room_unlocked?(room_id),
                 'Gate would block: launcher room found but not reached'
    end

    # ─── player_state row locking (lost-update race guard) ─────────────────────
    #
    # These endpoints read-modify-write @game.player_state then save!, with no
    # DB-level coordination otherwise. Two concurrent requests for the same
    # game (e.g. a scenario event firing several completeTask calls, or a
    # periodic sync_state landing next to a player action) can silently
    # overwrite each other's change. with_game_lock wraps these actions in
    # @game.with_lock so Postgres (production/staging) serializes them via
    # SELECT ... FOR UPDATE. We can't reliably exercise the actual locking
    # here — SQLite (the test DB) does not honor FOR UPDATE, so a threaded
    # race test against it would be flaky rather than meaningful — so instead
    # we assert the wiring itself is in place and hasn't silently regressed.

    test 'complete_task actually goes through Game#with_lock' do
      lock_calls = []
      Game.send(:define_method, :with_lock_spy) do |*args, &block|
        lock_calls << id
        with_lock_without_spy(*args, &block)
      end
      Game.send(:alias_method, :with_lock_without_spy, :with_lock)
      Game.send(:alias_method, :with_lock, :with_lock_spy)

      @game.scenario_data = @game.scenario_data.merge(
        'objectives' => [
          { 'aimId' => 'aim1', 'title' => 'Aim', 'tasks' => [
            { 'taskId' => 'task1', 'type' => 'custom', 'title' => 'Task' }
          ] }
        ]
      )
      @game.save!

      post complete_task_game_url(@game, task_id: 'task1')
      assert_response :success

      assert_includes lock_calls, @game.id, 'complete_task must acquire @game.with_lock'
    ensure
      Game.send(:alias_method, :with_lock, :with_lock_without_spy)
      Game.send(:remove_method, :with_lock_spy, :with_lock_without_spy)
    end

    test 'read-only actions like show are NOT wrapped in with_game_lock' do
      lock_calls = []
      Game.send(:define_method, :with_lock_spy) do |*args, &block|
        lock_calls << id
        with_lock_without_spy(*args, &block)
      end
      Game.send(:alias_method, :with_lock_without_spy, :with_lock)
      Game.send(:alias_method, :with_lock, :with_lock_spy)

      get game_url(@game)
      assert_response :success

      assert_empty lock_calls, 'show is read-only and should not pay the locking cost'
    ensure
      Game.send(:alias_method, :with_lock, :with_lock_without_spy)
      Game.send(:remove_method, :with_lock_spy, :with_lock_without_spy)
    end

    # ========================================================================
    # HELPERS FOR SECURITY TESTS
    # ========================================================================

    # Helper to test the room-access gate logic without full Hacktivity stubbing.
    # Since vm_panel returns 404 in standalone mode anyway, we test the helper
    # method and game.room_unlocked? separately, which are the core components.
    def verify_room_unlock_logic(game, room_id, should_be_unlocked)
      if should_be_unlocked
        assert game.room_unlocked?(room_id),
               "Room #{room_id} should be unlocked"
      else
        assert_not game.room_unlocked?(room_id),
                   "Room #{room_id} should NOT be unlocked"
      end
    end
  end
end
