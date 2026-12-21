require 'test_helper'

module BreakEscape
  # Every route that hands the client an item or a lock gives a cutless key the pins of the lock it
  # opens (so the minigame refuses a wrong key) and never ships `requires`.
  class KeyPinsRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FLAG = 'flag{pins_reward}'.freeze
    PINS = [31, 42, 53, 37].freeze

    def build_game(scenario)
      Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: scenario,
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => ['hall'], 'inventory' => [] }
      )
    end

    def flag_scenario
      {
        'startRoom' => 'hall',
        'flags' => { 'target_vm' => { 'flag_1' => FLAG } },
        'rooms' => {
          'hall' => {
            'type' => 'room_office',
            'objects' => [
              { 'type' => 'flag-station', 'id' => 'station', 'name' => 'Station', 'acceptsVms' => ['target_vm'],
                'flags' => ['target_vm:flag_1'],
                'flagRewards' => [{ 'type' => 'give_item', 'item_type' => 'key' }],
                'itemsHeld' => [{ 'type' => 'key', 'id' => 'reward_key', 'name' => 'Reward key', 'opens_lock' => 'reward_lock' }] },
              { 'type' => 'safe', 'id' => 'reward_safe', 'locked' => true, 'lockType' => 'key', 'requires' => 'reward_lock',
                'keyPins' => PINS.dup }
            ]
          }
        }
      }
    end

    test 'a flag reward key arrives with the pins of its lock and no requires' do
      game = build_game(flag_scenario)
      post flags_game_url(game), params: { flag: FLAG, stationId: 'station' }, as: :json

      assert_response :success, response.body
      reward = response.parsed_body['rewards'].find { |r| r['type'] == 'give_item' }
      assert_equal PINS, reward['item']['keyPins'], response.body
      assert_nil reward['item']['noFit']
      refute_includes JSON.generate(reward['item']), 'requires'
    end

    def vault_scenario
      {
        'startRoom' => 'hall',
        'rooms' => {
          'hall' => {
            'type' => 'room_office', 'connections' => { 'north' => 'vault' },
            'objects' => [
              { 'type' => 'safe', 'id' => 'hall_safe', 'name' => 'Hall safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '4321',
                'contents' => [{ 'type' => 'key', 'id' => 'inner_key', 'name' => 'Inner key', 'opens_lock' => 'inner_lock' },
                               { 'type' => 'key', 'id' => 'stray_key', 'name' => 'Stray key' }] },
              { 'type' => 'safe', 'id' => 'inner_case', 'locked' => true, 'lockType' => 'key', 'requires' => 'inner_lock', 'keyPins' => PINS.dup }
            ]
          },
          'vault' => {
            'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vault_key', 'connections' => { 'south' => 'hall' },
            'objects' => [
              { 'type' => 'safe', 'id' => 'vault_box', 'locked' => true, 'lockType' => 'key', 'requires' => 'box_key' },
              { 'type' => 'key', 'id' => 'box_key_item', 'name' => 'Box key', 'opens_lock' => 'box_key', 'takeable' => true }
            ]
          }
        }
      }
    end

    test 'a container unlock answer derives the keys inside and carries no requires' do
      game = build_game(vault_scenario)
      post unlock_game_url(game), params: { targetType: 'object', targetId: 'hall_safe', attempt: '4321', method: 'pin' }, as: :json

      assert_response :success, response.body
      contents = response.parsed_body['contents']
      assert_equal PINS, contents.find { |c| c['id'] == 'inner_key' }['keyPins']
      stray = contents.find { |c| c['id'] == 'stray_key' }
      assert_equal 4, stray['keyPins'].length
      assert_not_equal PINS, stray['keyPins']
      assert_nil stray['noFit']
      refute_includes response.body, 'requires'
    end

    test 'GET /container derives the keys inside too' do
      game = build_game(vault_scenario)
      post unlock_game_url(game), params: { targetType: 'object', targetId: 'hall_safe', attempt: '4321', method: 'pin' }, as: :json
      get "/break_escape/games/#{game.id}/container/hall_safe", as: :json

      assert_response :success, response.body
      key = response.parsed_body['contents'].find { |c| c['id'] == 'inner_key' }
      assert_equal PINS, key['keyPins']
    end

    test 'a door unlock answer carries the opened room with derived pins and no requires' do
      game = build_game(vault_scenario)
      game.player_state['inventory'] = [{ 'type' => 'key', 'id' => 'vault_key_item', 'name' => 'Vault key', 'opens_lock' => 'vault_key' }]
      game.save!
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'vault', attempt: 'vault_key', method: 'key' }, as: :json

      assert_response :success, response.body
      objs = response.parsed_body['roomData']['objects']
      box = objs.find { |o| o['id'] == 'vault_box' }
      assert_equal box['keyPins'], objs.find { |o| o['id'] == 'box_key_item' }['keyPins']
      refute_includes JSON.generate(response.parsed_body['roomData']), 'requires'
    end

    test 'GET /scenario derives a held key and an NPC key and carries no requires in rooms' do
      scenario = vault_scenario
      scenario['npcs'] = [{ 'id' => 'steward', 'itemsHeld' => [{ 'type' => 'key', 'id' => 'steward_key', 'opens_lock' => 'inner_lock' }] }]
      game = build_game(scenario)
      game.player_state['inventory'] = [{ 'type' => 'key', 'name' => 'Held', 'opens_lock' => 'inner_lock' }]
      game.save!
      get scenario_game_url(game), as: :json

      assert_response :success, response.body
      body = response.parsed_body
      assert_equal PINS, body['playerInventory'].first['keyPins']
      assert_equal PINS, body['npcs'].first['itemsHeld'].first['keyPins']
      refute_includes JSON.generate(body['rooms']), 'requires'
    end
  end
end
