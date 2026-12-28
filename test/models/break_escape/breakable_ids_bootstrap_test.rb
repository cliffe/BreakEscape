require 'test_helper'

module BreakEscape
  # Break and mend: the bootstrap names the breakable objects (rooms arrive without contents), so a
  # spoiling in a room not yet loaded is still announced. No key without one (ops goldens).
  class BreakableIdsBootstrapTest < ActiveSupport::TestCase
    def bootstrap(objects)
      Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'hall', 'rooms' => { 'hall' => { 'type' => 'room_office', 'connections' => {}, 'objects' => objects } } },
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => ['hall'], 'inventory' => [], 'encounteredNPCs' => [] }
      ).filtered_scenario_for_bootstrap
    end

    test 'breakable object ids are listed, and only then' do
      urn = { 'id' => 'urn', 'type' => 'coffee_machine', 'affordance' => { 'breakable' => { 'spoil' => { 'label' => 'Unplug it' } } } }
      plain = { 'id' => 'kettle', 'type' => 'kettle', 'affordance' => { 'satisfies' => 'caffeine' } }
      assert_equal ['urn'], bootstrap([urn, plain])['breakableIds']
      assert_not bootstrap([plain]).key?('breakableIds')
    end
  end
end
