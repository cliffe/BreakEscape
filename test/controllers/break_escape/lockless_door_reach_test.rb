require 'test_helper'

module BreakEscape
  # Lockless door reach (gap D, door half for rooms with no lock). validate_unlock grants any door
  # whose room has no lock, whatever the method, and serving it adds the room to unlockedRooms and
  # marks its NPCs met. A POST /unlock for such a door is now accepted only when the player has
  # reached a room on one side of it (Game#lockless_door_unreachable?). Against the REAL sis01 file:
  # major_incident_room has no lock and its only neighbour is it_security_office (rfid).
  class LocklessDoorReachTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    MIR = 'major_incident_room'.freeze
    OFFICE = 'it_security_office'.freeze

    setup do
      @owner = break_escape_demo_users(:test_user)
      @other = break_escape_demo_users(:other_user)
      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
    end

    def mission
      Mission.find_by(name: 'sis01_healthcare') ||
        Mission.create!(name: 'sis01_healthcare', display_name: 'Northgate General', published: true, difficulty_level: 1)
    end

    def new_game(player: @owner)
      Game.create!(mission: mission, player: player).reload
    end

    def unlock_door(game, room, method: 'unlocked', attempt: nil)
      params = { targetType: 'door', targetId: room, method: method }
      params[:attempt] = attempt if attempt
      post unlock_game_url(game), params: params, as: :json
      JSON.parse(response.body)
    end

    def mir_npc_ids(game)
      Array(game.scenario_data.dig('rooms', MIR, 'npcs')).map { |n| n['id'] }
    end

    def take_card_and_open_office(game)
      card = game.scenario_data['rooms']['ward_7']['npcs'].find { |n| n['id'] == 'sarah_mitchell' }['itemsHeld'].first
      get room_game_url(game, room_id: 'ward_7')
      post inventory_game_url(game), params: { action_type: 'add', item: card, source_npc_id: 'sarah_mitchell' }, as: :json
      assert_response :success, response.body
      body = unlock_door(game, OFFICE, method: 'rfid')
      assert_response :success, body.inspect
    end

    test 'the rendered sis01 map: major_incident_room has no lock and only the locked office next to it' do
      game = new_game
      room = game.scenario_data['rooms'][MIR]
      refute room['locked']
      assert_equal [OFFICE], room['connections'].values.flat_map { |v| Array(v) }
      assert_equal true, game.scenario_data['rooms'][OFFICE]['locked']
    end

    test 'a forged unlocked POST for major_incident_room from ward_7 is refused and writes nothing' do
      game = new_game
      before = game.player_state.deep_dup

      body = unlock_door(game, MIR)

      assert_response :unprocessable_entity
      assert_equal false, body['success']
      assert_equal 'not_reachable', body['reason']
      assert_nil body['roomData'], 'no room data for a refused door'
      game.reload
      refute_includes Array(game.player_state['unlockedRooms']), MIR
      mir_npc_ids(game).each { |id| refute_includes Array(game.player_state['encounteredNPCs']), id }
      assert_equal before['unlockedRooms'], game.player_state['unlockedRooms']
      get room_game_url(game, room_id: MIR)
      assert_response :forbidden, 'the room stays unserved'
    end

    test 'every other method on the lockless door is refused the same way from an unreached side' do
      game = new_game
      %w[key lockpick pin password rfid bluetooth biometric].each do |method|
        body = unlock_door(game, MIR, method: method, attempt: 'x')
        assert_response :unprocessable_entity, method
        assert_equal 'not_reachable', body['reason'], method
      end
      refute_includes Array(game.reload.player_state['unlockedRooms']), MIR
    end

    test 'an npc POST naming an NPC with no permission for the door is refused from an unreached side' do
      game = new_game
      body = unlock_door(game, MIR, method: 'npc', attempt: 'sarah_mitchell')
      assert_response :unprocessable_entity
      assert_equal 'not_reachable', body['reason']
    end

    test 'honest route: card, office door, then the lockless door is served and Priya is met' do
      game = new_game
      take_card_and_open_office(game)

      body = unlock_door(game, MIR)

      assert_response :success, body.inspect
      assert_equal true, body['success']
      assert body['roomData'].is_a?(Hash)
      game.reload
      assert_includes game.player_state['unlockedRooms'], MIR
      mir_npc_ids(game).each { |id| assert_includes game.player_state['encounteredNPCs'], id }
      # A repeat (reload, door clicked again) is still accepted
      unlock_door(game, MIR)
      assert_response :success
    end

    test 'a lockless room is served from the open office side: its neighbour, not the room itself, is what counts' do
      game = new_game
      take_card_and_open_office(game)
      # major_incident_room is not yet in unlockedRooms: only its neighbour (the office) is reached,
      # so this passes through the neighbour logic, not the already-reached short cut
      refute_includes game.reload.player_state['unlockedRooms'], MIR
      body = unlock_door(game, MIR, method: 'unlocked')
      assert_response :success, body.inspect
      # and from MIR the reverse door to the office answers yes
      body = unlock_door(game, OFFICE, method: 'unlocked')
      assert_response :success, body.inspect
    end

    test 'an npc POST from a met NPC with permission for a lockless room is served from the unreached side; an unmet NPC is refused' do
      scenario = {
        'scenario_brief' => 'reach', 'startRoom' => 'lobby',
        'rooms' => {
          'lobby' => { 'type' => 'room_office', 'connections' => { 'east' => 'vault' },
                       'npcs' => [{ 'id' => 'quinn', 'displayName' => 'Quinn', 'npcType' => 'person', 'unlockable' => ['ops'] }] },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
                       'connections' => { 'west' => 'lobby', 'north' => 'ops' } },
          'ops' => { 'type' => 'room_office', 'connections' => { 'south' => 'vault' } }
        }
      }
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: @owner, scenario: scenario,
                                player_state: { 'unlockedRooms' => ['lobby'] })

      body = unlock_door(game, 'ops', method: 'npc', attempt: 'quinn')
      assert_response :unprocessable_entity, 'quinn is not met yet'
      assert_equal 'not_reachable', body['reason']
      refute_includes game.reload.player_state['unlockedRooms'], 'ops'

      game.update_column(:player_state, game.player_state.merge('encounteredNPCs' => ['quinn']))
      body = unlock_door(game, 'ops', method: 'npc', attempt: 'quinn')
      assert_response :success, body.inspect
      assert_includes game.reload.player_state['unlockedRooms'], 'ops'
    end

    test "a POST on another player's game is 403 and writes nothing" do
      theirs = new_game(player: @other)
      before = theirs.player_state.deep_dup
      post unlock_game_url(theirs), params: { targetType: 'door', targetId: MIR, method: 'unlocked' }, as: :json
      assert_response :forbidden
      assert_equal before, theirs.reload.player_state
    end
  end
end
