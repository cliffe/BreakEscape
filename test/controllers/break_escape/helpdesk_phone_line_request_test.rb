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
  end
end
