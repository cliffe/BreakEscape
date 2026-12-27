require 'test_helper'

module BreakEscape
  # Found Wi-Fi keys over the wire: GET /capture_secrets carries wifiKeys only in a scenario with a
  # keyed network; the bootstrap never carries a key; PUT /sync_state keeps a looked-at card only
  # when it is a served card holding a key.
  class FoundWifiKeysRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    KEY = 'Lantern-Ferry-42'.freeze

    def scenario(wifi: true)
      data = {
        'startRoom' => 'lobby',
        'rooms' => {
          'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [
            { 'id' => 'wallcard', 'type' => 'notes1', 'name' => 'Wall card', 'readable' => true,
              'takeable' => false, 'addToNotes' => false, 'text' => "GuestNet: #{KEY}" }
          ] },
          'vault' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [
            { 'id' => 'vaultcard', 'type' => 'notes1', 'name' => 'Vault card', 'readable' => true,
              'takeable' => false, 'addToNotes' => false, 'text' => "Also #{KEY}" }
          ] }
        }
      }
      data['networks'] = { 'guest' => { 'name' => 'Guest', 'wifi' => { 'ssid' => 'GuestNet', 'psk' => KEY } } } if wifi
      data
    end

    def build_game(wifi: true, player_state: {})
      Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: scenario(wifi: wifi),
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] }.merge(player_state)
      )
    end

    def wifi_keys(game)
      get capture_secrets_game_url(game), as: :json
      assert_response :success
      response.parsed_body
    end

    test 'a scenario with no Wi-Fi network has no wifiKeys key at all' do
      refute wifi_keys(build_game(wifi: false)).key?('wifiKeys')
    end

    test 'wifiKeys is an empty list before the card is looked at, and the key is not in the answer' do
      game = build_game
      get capture_secrets_game_url(game), as: :json
      assert_equal [], response.parsed_body['wifiKeys']
      refute_includes response.body, KEY
    end

    test 'm6: GET /capture_secrets computes the capture secrets once' do
      game = build_game
      calls = 0
      original = Game.instance_method(:capture_secrets_for_client)
      Game.define_method(:capture_secrets_for_client) { |*args| calls += 1; original.bind_call(self, *args) }
      begin
        wifi_keys(game)
      ensure
        Game.define_method(:capture_secrets_for_client, original)
      end
      assert_equal 1, calls
    end

    test 'the bootstrap never carries the key, before or after it is found' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['wallcard'] })
      get scenario_game_url(game), as: :json
      assert_response :success
      refute_includes response.body, KEY, 'room text is served by GET /room, never the bootstrap'
      body = response.parsed_body
      assert_equal ['wallcard'], body['savedWifiCardsSeen'], 'the looked-at ids ride the bootstrap'
      refute body.key?('networks'), 'networks are withheld from the bootstrap'
      refute body.key?('wifiKeys')
    end

    test 'the bootstrap marks a keyed game (wifiKeyed) and leaves a game with no keyed Wi-Fi as it was' do
      get scenario_game_url(build_game), as: :json
      assert_equal({ 'toldWhen' => [] }, response.parsed_body['wifiKeyed'])
      get scenario_game_url(build_game(wifi: false)), as: :json
      refute response.parsed_body.key?('wifiKeyed')
    end

    test 'the bootstrap names each toldWhen global once, names only' do
      game = build_game
      data = game.scenario_data.deep_dup
      data['globalVariables'] = { 'told_key' => false }
      data['networks']['guest']['wifi']['toldWhen'] = 'told_key'
      data['networks']['back'] = { 'name' => 'Back', 'wifi' => { 'ssid' => 'Back', 'psk' => 'Copper-Kettle-77', 'toldWhen' => 'told_key' } }
      game.update_column(:scenario_data, data)
      get scenario_game_url(game), as: :json
      assert_equal({ 'toldWhen' => ['told_key'] }, response.parsed_body['wifiKeyed'])
      refute_includes response.body, 'Copper-Kettle-77'
    end

    test "another player's game gives no keys and takes no card" do
      game = build_game(player_state: { 'wifiCardsSeen' => ['wallcard'] })
      game.update!(player: break_escape_demo_users(:other_user))
      get capture_secrets_game_url(game), as: :json
      refute response.successful?
      refute_includes response.body, KEY
      game.update!(player_state: game.player_state.except('wifiCardsSeen'))
      put sync_state_game_url(game), params: { wifiCardsSeen: { 'wallcard' => true } }, as: :json
      refute response.successful?
      assert_nil game.reload.player_state['wifiCardsSeen']
    end

    test 'a synced wifiCardsSeen delta lists the card key; a forged or unserved id is dropped' do
      game = build_game
      put sync_state_game_url(game), params: { wifiCardsSeen: { 'wallcard' => true, 'vaultcard' => true, 'made_up' => true } },
                                     as: :json
      assert_response :success
      assert_equal ['wallcard'], game.reload.player_state['wifiCardsSeen']
      keys = wifi_keys(game)['wifiKeys']
      assert_equal 1, keys.size
      assert_equal({ 'secret' => KEY, 'where' => 'Wall card', 'network' => 'GuestNet' },
                   keys.first.except('id'))
    end
  end
end
