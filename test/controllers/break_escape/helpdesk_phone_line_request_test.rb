# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/helpdesk_route_scenario'

module BreakEscape
  # A phoneLine desk through the real routes: the room is served by the server (unlock, then GET
  # room), and only then does POST /helpdesk/request reach the desk with its person never met.
  class HelpdeskPhoneLineRequestTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    HS = HelpdeskRouteScenario
    T0 = Time.zone.at(1_800_000_000)
    LINE = 'quay_line'

    setup do
      travel_to T0
      data = HS.scenario('phoneLine' => LINE)
      data['rooms']['lobby']['npcs'] << { 'id' => LINE, 'displayName' => 'Quay line', 'npcType' => 'phone', 'phoneId' => 'quay_phone' }
      data['rooms']['finance_office']['objects'] << { 'id' => 'quay_wall_phone', 'type' => 'phone', 'name' => 'Wall phone',
                                                      'takeable' => false, 'phoneId' => 'quay_phone', 'npcIds' => [LINE] }
      build_network_game({ 'unlockedRooms' => [], 'encounteredNPCs' => %w[sam] }, data)
    end

    teardown { travel_back }

    def ask
      post game_path('helpdesk/request'),
           params: { desk_id: 'it_desk', username: 'sokafor', what: 'password', answers: HS::RIGHT_SAM }, as: :json
    end

    test 'refused until the server has served the room holding the phone, then granted' do
      ask
      assert_response :unprocessable_entity
      assert_equal 'unavailable', response.parsed_body['reason']

      get game_path('room/finance_office')
      assert_response :forbidden
      ask
      assert_equal 'unavailable', response.parsed_body['reason']

      post game_path('unlock'), params: { targetType: 'door', targetId: 'finance_office', attempt: '4455', method: 'pin' }, as: :json
      assert_response :success, response.body
      get game_path('room/finance_office')
      assert_response :success, response.body
      ask
      assert_response :success, response.body
      assert_equal true, response.parsed_body['granted']
      assert_not_includes @game.reload.player_state['encounteredNPCs'], 'ria'
    end

    test 'a phone in a served but unpromoted route room does not count until the room is unlocked' do
      @game.player_state['npcRouteRooms'] = %w[finance_office]
      @game.save!
      assert @game.in_npc_route_room?('finance_office')
      ask
      assert_response :unprocessable_entity
      assert_equal 'unavailable', response.parsed_body['reason']

      post game_path('unlock'), params: { targetType: 'door', targetId: 'finance_office', attempt: '4455', method: 'pin' }, as: :json
      assert_response :success, response.body
      assert_includes @game.reload.player_state['unlockedRooms'], 'finance_office'
      ask
      assert_response :success, response.body
      assert_equal true, response.parsed_body['granted']
    end

    # Both sides of one rule on one state: the room is served by the real gated-door NPC route but
    # not yet earned. The §3.6 object-action gate and the helpdesk phone-line check must agree, and
    # both must open together when the room is earned. Earn here is the PIN unlock of the split
    # gated door, which writes unlockedRooms. viaCredential (rfid or key) would also drop the room
    # from npcRouteRooms; this fixture's door is a PIN lock, and viaPass needs a server-owned pass
    # global the fixture lacks. room_earned? and the object gate both treat unlockedRooms as earned.
    test 'a served route room refuses the phone to the object gate and the desk alike until promoted' do
      data = HS.scenario('phoneLine' => LINE)
      data['rooms']['lobby']['npcs'] << { 'id' => LINE, 'displayName' => 'Quay line', 'npcType' => 'phone', 'phoneId' => 'quay_phone' }
      data['rooms']['lobby']['npcs'] << { 'id' => 'len', 'displayName' => 'Len', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
                                          'eventMappings' => [{ 'eventPattern' => 'len_never_fires', 'unlockDoor' => 'finance_office' }] }
      data['rooms']['lobby']['objects'] << { 'type' => 'rfid_cloner', 'id' => 'cloner', 'name' => 'RFID cloner' }
      data['rooms']['desk_room']['doors'] = [{ 'connectedRoom' => 'finance_office', 'direction' => 'north', 'requires' => '4455',
                                               'gate' => { 'openFor' => ['len'], 'openRadius' => 72, 'playerMayPassIf' => 'courier_ready' } }]
      data['rooms']['finance_office']['objects'] << { 'id' => 'quay_wall_phone', 'type' => 'phone', 'name' => 'Wall phone',
                                                      'takeable' => false, 'phoneId' => 'quay_phone', 'npcIds' => [LINE] }
      build_network_game({ 'unlockedRooms' => [], 'encounteredNPCs' => %w[sam len] }, data)
      assert @game.gated_route_room?('len', 'finance_office'), 'the fixture door must split'

      post game_path('unlock'), params: { targetType: 'door', targetId: 'finance_office', attempt: 'len', method: 'npc' }, as: :json
      assert_response :success, response.body
      assert_equal true, response.parsed_body['routeRoom']
      @game.reload
      assert_includes @game.player_state['npcRouteRooms'], 'finance_office'
      assert_not_includes @game.player_state['unlockedRooms'], 'finance_office'
      assert @game.room_reached_durably?('finance_office'), 'a route room counts as reached'
      assert_not @game.room_earned?('finance_office'), 'a route room is not earned'

      object_action = lambda do
        post game_path('unlock'), params: { targetType: 'object', targetId: 'quay_wall_phone', method: 'unlocked' }, as: :json
      end

      object_action.call
      assert_response :forbidden
      assert_equal 'room_not_reachable', response.parsed_body['reason']
      ask
      assert_response :unprocessable_entity
      assert_equal 'unavailable', response.parsed_body['reason']

      post game_path('unlock'), params: { targetType: 'door', targetId: 'finance_office', attempt: '4455', method: 'pin' }, as: :json
      assert_response :success, response.body
      @game.reload
      assert_includes @game.player_state['unlockedRooms'], 'finance_office'
      # PIN does not take the viaCredential branch, so the room is still listed as a route room; it
      # is earned all the same, and the object gate and the desk both key on that.
      assert_includes Array(@game.player_state['npcRouteRooms']), 'finance_office'
      assert @game.room_earned?('finance_office'), 'a PIN-unlocked room is earned while still in npcRouteRooms'

      object_action.call
      assert_response :success, response.body
      ask
      assert_response :success, response.body
      assert_equal true, response.parsed_body['granted']
    end
  end
end
