require 'test_helper'
require_relative '../../support/network_model_scenario'

module BreakEscape
  # ca20 café slice E1 (server): a venue access point hidden by revealOnGlobal answers 403
  # unreachable until its global is true, and one with wifiLinkItem: false records the
  # foothold with no network_link item. A lab-shaped access point is unchanged.
  class NetworkWifiVenueTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    NS = NetworkModelScenario

    def venue_scenario
      data = NS.scenario
      data['networks']['cafe_guest'] = { 'name' => 'Cafe Guest', 'wifi' => { 'ssid' => 'Cafe Guest' } }
      data['networks']['plain_wifi'] = { 'name' => 'Plain Wi-Fi', 'wifi' => { 'ssid' => 'Plain-Open' } }
      data['rooms']['lobby']['objects'] << { 'id' => 'cafe_ap', 'type' => 'pc', 'sprite' => 'wifi_ap1', 'name' => 'Cafe AP',
                                             'wifiAp' => true, 'network' => 'cafe_guest', 'wifiLinkItem' => false,
                                             'revealOnGlobal' => 'cafe_open' }
      data['rooms']['lobby']['objects'] << { 'id' => 'plain_ap', 'type' => 'pc', 'sprite' => 'wifi_ap1', 'name' => 'Plain AP',
                                             'wifiAp' => true, 'network' => 'plain_wifi' }
      data
    end

    def join(ap_id)
      post game_path('network/join'), params: { ap_id: ap_id }, as: :json
      response.parsed_body
    end

    def join_delta(ap_id)
      post game_path('network/join'), params: { ap_id: ap_id, delta: true }, as: :json
      response.parsed_body
    end

    def state
      @game.reload.player_state
    end

    test 'a hidden access point refuses a forged join with 403 unreachable until its global is true' do
      build_network_game({}, venue_scenario)
      body = join('cafe_ap')
      assert_response :forbidden
      assert_equal 'unreachable', body['reason']
      assert_nil state['footholds']&.dig('wifi_cafe_guest')
      build_network_game({ 'globalVariables' => { 'cafe_open' => true } }, venue_scenario)
      join('cafe_ap')
      assert_response :success
    end

    test 'wifiLinkItem false records the foothold with no link item, in the first and already answers' do
      build_network_game({ 'globalVariables' => { 'cafe_open' => true } }, venue_scenario)
      body = join('cafe_ap')
      assert_response :success, body.inspect
      assert_equal false, body.dig('foothold', 'wifiLinkItem')
      refute body['foothold'].key?('itemId')
      assert state['footholds'].key?('wifi_cafe_guest')
      refute(state['inventory'].any? { |i| i['type'] == 'network_link' })
      again = join('cafe_ap')
      assert_equal true, again['already']
      refute again['foothold'].key?('itemId')
      refute(state['inventory'].any? { |i| i['type'] == 'network_link' })
    end

    test 'the delta answer names no link item for a venue foothold' do
      build_network_game({ 'globalVariables' => { 'cafe_open' => true } }, venue_scenario)
      body = join_delta('cafe_ap')
      assert_response :success, body.inspect
      assert_equal [], body['added']
    end

    test 'the bootstrap foothold carries the flag and no itemId' do
      build_network_game({ 'globalVariables' => { 'cafe_open' => true } }, venue_scenario)
      join('cafe_ap')
      foothold = @game.reload.network_footholds_for_test('wifi_cafe_guest') if @game.respond_to?(:network_footholds_for_test)
      foothold ||= @game.send(:footholds_for_client).find { |f| f['id'] == 'wifi_cafe_guest' }
      assert_equal false, foothold['wifiLinkItem']
      refute foothold.key?('itemId')
    end

    test 'a lab-shaped access point still gets its link item and itemId' do
      build_network_game({}, venue_scenario)
      body = join('plain_ap')
      assert_response :success, body.inspect
      assert_equal 'netlink_wifi_plain_wifi', body.dig('foothold', 'itemId')
      refute body['foothold'].key?('wifiLinkItem')
      assert(state['inventory'].any? { |i| i['id'] == 'netlink_wifi_plain_wifi' })
    end
  end
end
