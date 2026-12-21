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
  end
end
