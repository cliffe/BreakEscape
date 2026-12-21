require 'test_helper'

module BreakEscape
  # A room load, the bootstrap, a container answer and an inventory echo carry the pins a cutless key
  # needs (so the minigame refuses a wrong key) and never `requires`; stored state is left alone.
  class KeyPinsPayloadTest < ActiveSupport::TestCase
    PINS = [31, 42, 53, 37].freeze

    setup do
      mission = Mission.create!(name: 'test_simple_success', display_name: 'Key pins', published: true, difficulty_level: 1)
      @game = Game.create!(mission: mission, player: break_escape_demo_users(:test_user)).reload
      @game.scenario_data = {
        'rooms' => {
          'office' => {
            'type' => 'room_office', 'connections' => { 'north' => 'vault' },
            'objects' => [
              { 'id' => 'case_a', 'type' => 'safe', 'lockType' => 'key', 'locked' => true, 'requires' => 'lock_a', 'keyPins' => PINS.dup },
              { 'id' => 'box', 'type' => 'safe', 'lockType' => 'key', 'locked' => true, 'requires' => 'box_key' },
              { 'id' => 'loose_key', 'type' => 'key', 'name' => 'Loose key', 'opens_lock' => 'lock_a', 'takeable' => true },
              { 'id' => 'decoy', 'type' => 'key', 'name' => 'Decoy', 'takeable' => true }
            ]
          },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vault_key', 'connections' => { 'south' => 'office' } }
        }
      }
      @game.player_state = Game::ACCESS_STATE_DEFAULTS.transform_values(&:dup).merge(
        'inventory' => [{ 'type' => 'key', 'name' => 'Loose key', 'opens_lock' => 'lock_a' }],
        'unlockedRooms' => %w[office]
      )
    end

    test 'a room load derives key pins and never carries requires' do
      objs = @game.filtered_room_data('office')['objects']
      assert_equal PINS, objs.find { |o| o['id'] == 'loose_key' }['keyPins']
      decoy = objs.find { |o| o['id'] == 'decoy' }
      assert_nil decoy['noFit']
      assert_equal 4, decoy['keyPins'].length
      assert_not_includes [PINS, objs.find { |o| o['id'] == 'box' }['keyPins']], decoy['keyPins']
      box = objs.find { |o| o['id'] == 'box' }
      assert_equal 4, box['keyPins'].length
      refute_includes JSON.generate(objs), 'requires'
    end

    test 'an inventory echo derives key pins and never carries requires' do
      echo = @game.client_inventory.first
      assert_equal PINS, echo['keyPins']
      assert_equal PINS, @game.send(:item_for_answer, @game.player_state['inventory'].first)['keyPins']
      refute_includes JSON.generate(echo), 'requires'
    end

    test 'the bootstrap gives a pin-less key door seeded pins and no requires' do
      vault = @game.filtered_scenario_for_bootstrap['rooms']['vault']
      assert_equal 4, vault['keyPins'].length
      refute vault.key?('requires')
    end

    test 'the bootstrap carries no requires in its rooms' do
      refute_includes JSON.generate(@game.filtered_scenario_for_bootstrap['rooms']), 'requires'
    end

    test 'a cutless key in a top-level NPC itemsHeld is derived in the bootstrap' do
      @game.scenario_data['npcs'] = [{ 'id' => 'steward', 'itemsHeld' => [{ 'type' => 'key', 'id' => 'steward_key', 'opens_lock' => 'lock_a' }] }]
      held = @game.filtered_scenario_for_bootstrap['npcs'].first['itemsHeld'].first
      assert_equal PINS, held['keyPins']
      assert_nil held['noFit']
    end

    test 'the pin index is rebuilt when scenario_data is replaced between calls' do
      key = { 'type' => 'key', 'opens_lock' => 'lock_a' }
      @game.derive_key_pins_for_client!(key)
      assert_equal PINS, key['keyPins']
      replaced = @game.scenario_data.deep_dup
      replaced['rooms']['office']['objects'].first['keyPins'] = [60, 61, 62, 63]
      @game.scenario_data = replaced
      again = { 'type' => 'key', 'opens_lock' => 'lock_a' }
      @game.derive_key_pins_for_client!(again)
      assert_equal [60, 61, 62, 63], again['keyPins']
    end

    test 'a pin-less lock and its key get the same pins' do
      objs = @game.filtered_room_data('office')['objects']
      box = objs.find { |o| o['id'] == 'box' }
      key = { 'type' => 'key', 'opens_lock' => 'box_key' }
      @game.derive_key_pins_for_client!(key)
      assert_equal box['keyPins'], key['keyPins']
    end

    test 'nothing is written to scenario_data or player_state' do
      before_scenario = @game.scenario_data.deep_dup
      before_state = @game.player_state.deep_dup
      @game.filtered_room_data('office')
      @game.client_inventory
      @game.filtered_scenario_for_bootstrap
      assert_equal before_scenario, @game.scenario_data
      assert_equal before_state, @game.player_state
    end
  end
end
