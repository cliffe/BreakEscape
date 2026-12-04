require 'test_helper'

module BreakEscape
  # S4b over POST /unlock: an object in a locked room the player has not opened gets the same
  # status and body as an invented id (no pips, no caseMismatch); opening the room restores the
  # normal answer; a door into the room still gets its pips.
  class UnlockUnreachedRoomControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: @player,
        scenario_data: {
          'startRoom' => 'reception',
          'rooms' => {
            'reception' => {
              'type' => 'room_reception', 'locked' => false,
              'connections' => { 'north' => 'office' },
              'objects' => [
                { 'id' => 'reward_station', 'type' => 'flag-station', 'name' => 'Station',
                  'flagRewards' => { 'FLAG{OPEN_SAFE}' => { 'type' => 'unlock_object', 'objectId' => 'reward_safe' } } }
              ],
              'npcs' => [{ 'id' => 'clerk', 'itemsHeld' => [{ 'id' => 'clerk_memo', 'type' => 'notes', 'name' => 'Memo',
                                                             'takeable' => true, 'text' => 'memo' }] }]
            },
            'office' => {
              'type' => 'office', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
              'connections' => { 'south' => 'reception' },
              'objects' => [
                { 'id' => 'office_safe', 'type' => 'safe', 'name' => 'Office safe',
                  'locked' => true, 'lockType' => 'pin', 'requires' => '0417' },
                { 'id' => 'office_laptop', 'type' => 'laptop', 'name' => 'Laptop',
                  'locked' => true, 'lockType' => 'password', 'requires' => 'CascadeWindow19' },
                { 'id' => 'office_drawer', 'type' => 'filing_cabinet', 'name' => 'Drawer',
                  'contents' => [{ 'id' => 'secret_note', 'type' => 'notes', 'name' => 'Secret',
                                   'takeable' => true, 'text' => 'TOPSECRET' }] },
                { 'id' => 'desk_note', 'type' => 'notes', 'name' => 'Desk note', 'takeable' => true, 'text' => 'x' },
                { 'id' => 'wall_notice', 'type' => 'notes', 'name' => 'Wall notice', 'text' => 'fixed' },
                { 'id' => 'bio_case', 'type' => 'suitcase', 'name' => 'Case', 'locked' => true,
                  'lockType' => 'biometric', 'requires' => 'boss' },
                { 'id' => 'reward_safe', 'type' => 'safe', 'name' => 'Reward safe', 'locked' => true, 'lockType' => 'flag',
                  'contents' => [{ 'id' => 'reward_note', 'type' => 'notes', 'name' => 'Reward', 'text' => 'r' }] },
                { 'id' => 'carry_case', 'type' => 'briefcase', 'name' => 'Carry case', 'takeable' => true,
                  'contents' => [{ 'id' => 'case_note', 'type' => 'notes', 'name' => 'Case note',
                                   'takeable' => true, 'text' => 'c' }] }
              ]
            }
          }
        },
        player_state: {
          'currentRoom' => 'reception', 'unlockedRooms' => %w[reception], 'unlockedObjects' => [],
          'inventory' => [{ 'type' => 'pin-cracker', 'id' => 'pin_cracker', 'name' => 'PIN Cracker' }],
          'encounteredNPCs' => [], 'globalVariables' => {}
        }
      )
    end

    def answer(target_type, target_id, attempt, method)
      post unlock_game_url(@game), params: { targetType: target_type, targetId: target_id, attempt: attempt, method: method }
      [@response.status, JSON.parse(@response.body)]
    end

    test 'a PIN on an object in an unopened room answers exactly as an invented id' do
      invented = answer('object', 'no_such_safe', '1234', 'pin')
      hidden = answer('object', 'office_safe', '1234', 'pin')

      assert_equal 422, invented.first
      assert_equal invented, hidden
      assert_nil hidden.last['feedback']
      assert_equal invented, answer('object', 'office_safe', '0417', 'pin'), 'the right PIN is refused too'
    end

    test 'a near-miss password on an object in an unopened room gets no case hint' do
      invented = answer('object', 'no_such_laptop', 'cascadewindow19', 'password')
      hidden = answer('object', 'office_laptop', 'cascadewindow19', 'password')

      assert_equal invented, hidden
      assert_nil hidden.last['caseMismatch']
    end

    test 'once the room is opened the object gets pips and the case hint' do
      @game.player_state['unlockedRooms'] = %w[reception office]
      @game.save!

      status, body = answer('object', 'office_safe', '1234', 'pin')
      assert_equal 422, status
      assert_equal({ 'rightPlace' => 0, 'rightNumber' => 2 }, body['feedback'])

      _status, body = answer('object', 'office_laptop', 'cascadewindow19', 'password')
      assert_equal true, body['caseMismatch']
    end

    test 'the door into the unopened room still answers with pips, and opens' do
      status, body = answer('door', 'office', '1243', 'pin')
      assert_equal 422, status
      assert_equal({ 'rightPlace' => 2, 'rightNumber' => 2 }, body['feedback'])

      status, body = answer('door', 'office', '1234', 'pin')
      assert_equal 200, status
      assert_equal true, body['success']
    end

    # ---- Review R1 ----

    def unlock_raw(target_id, method, attempt = nil)
      post unlock_game_url(@game), params: { targetType: 'object', targetId: target_id, attempt: attempt, method: method }
      [@response.status, @response.body]
    end

    # GET /container echoes the id it was asked for; the rest of the answer must match
    def container_raw(container_id)
      get "/break_escape/games/#{@game.id}/container/#{container_id}", as: :json
      [@response.status, @response.body.gsub(container_id, '<ID>')]
    end

    def inventory_add(item)
      post "/break_escape/games/#{@game.id}/inventory", params: { action_type: 'add', item: item }, as: :json
      [@response.status, @response.body]
    end

    def state_snapshot
      Game.find(@game.id).player_state.to_json
    end

    test 'B1: flag_reward on an unlocked container in an unopened room answers as an invented id and records nothing' do
      before = state_snapshot
      invented = unlock_raw('no_such_drawer', 'flag_reward')
      hidden = unlock_raw('office_drawer', 'flag_reward')

      assert_equal 422, invented.first
      assert_equal invented, hidden
      refute_includes hidden.last, 'TOPSECRET'
      assert_equal before, state_snapshot, 'player_state unchanged, no unlockedObjects entry'
      assert_empty Array(Game.find(@game.id).player_state['unlockedObjects'])

      assert_equal container_raw('no_such_drawer'), container_raw('office_drawer'), 'GET /container stays refused'
      assert_equal unlock_raw('no_such_drawer', 'unlocked'), unlock_raw('office_drawer', 'unlocked'),
                   'a later /unlock stays refused'
    end

    test 'B1: a claimed flag reward still opens its object in an unopened room' do
      @game.player_state['flag_rewards_claimed'] = ['FLAG{OPEN_SAFE}']
      @game.save!

      status, body = unlock_raw('reward_safe', 'flag_reward')
      assert_equal 200, status, body
      assert_includes Game.find(@game.id).player_state['unlockedObjects'], 'reward_safe'
      status, body = container_raw('reward_safe')
      assert_equal 200, status, 'a container opened remotely by its reward is served'
      assert_includes body, 'reward_note'
    end

    test 'M1: GET /container on a container in an unopened room answers as an invented id' do
      invented = container_raw('no_such_box')
      assert_equal 404, invented.first
      assert_equal invented, container_raw('office_drawer')
      assert_equal invented, container_raw('office_safe')
    end

    test 'M1: POST /inventory add from an unopened room answers as an invented item' do
      before = state_snapshot
      invented = inventory_add(id: 'no_such_note', type: 'notes', name: 'Nope')
      assert_equal 422, invented.first

      assert_equal invented, inventory_add(id: 'desk_note', type: 'notes', name: 'Desk note'), 'takeable: no room name'
      assert_equal invented, inventory_add(id: 'wall_notice', type: 'notes', name: 'Wall notice'), 'no "not takeable"'
      assert_equal invented, inventory_add(id: 'secret_note', type: 'notes', name: 'Secret'), 'in a container there'
      assert_equal before, state_snapshot
    end

    test 'M1: honest takes still work: an opened room, an NPC give, a carried container' do
      @game.player_state['encounteredNPCs'] = %w[clerk]
      @game.save!
      status, body = inventory_add(id: 'clerk_memo', type: 'notes', name: 'Memo')
      assert_equal 200, status, body

      # A carried container authored in the unopened room: GET /container and a take from it
      @game.reload
      @game.player_state['inventory'] << { 'id' => 'carry_case', 'type' => 'briefcase', 'name' => 'Carry case' }
      @game.player_state['unlockedObjects'] = %w[carry_case]
      @game.save!
      status, body = container_raw('carry_case')
      assert_equal 200, status, body
      assert_includes body, 'case_note'
      status, body = inventory_add(id: 'case_note', type: 'notes', name: 'Case note')
      assert_equal 200, status, body

      @game.reload
      @game.player_state['unlockedRooms'] = %w[reception office]
      @game.save!
      status, body = inventory_add(id: 'desk_note', type: 'notes', name: 'Desk note')
      assert_equal 200, status, body
      status, body = inventory_add(id: 'wall_notice', type: 'notes', name: 'Wall notice')
      assert_equal 422, status
      assert_includes body, 'not takeable', 'an opened room keeps the honest error'
    end

    test 'm4: a biometric request on an object in an unopened room answers as an invented id' do
      invented = unlock_raw('no_such_case', 'biometric', 'boss')
      assert_equal 422, invented.first
      assert_equal invented, unlock_raw('bio_case', 'biometric', 'boss')
    end

    test 'm4: an object already unlocked in an unopened room keeps answering 200' do
      @game.player_state['unlockedObjects'] = %w[office_safe]
      @game.save!

      status, body = unlock_raw('office_safe', 'pin', '0000')
      assert_equal 200, status, body
    end

    test 'm4: refusals leave player_state as it was and write no ops row' do
      before = state_snapshot
      answer('object', 'office_safe', '1234', 'pin')
      answer('object', 'office_laptop', 'cascadewindow19', 'password')
      unlock_raw('bio_case', 'biometric', 'boss')
      unlock_raw('office_drawer', 'flag_reward')

      assert_equal before, state_snapshot
      assert_nil Game.find(@game.id).player_state['opsLog']
    end
  end
end
