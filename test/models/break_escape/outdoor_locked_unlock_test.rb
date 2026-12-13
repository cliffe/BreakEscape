require 'test_helper'

module BreakEscape
  # Outdoor rooms (systems/outdoor-rooms.js): a locked room never forms an open join, and the server
  # still refuses method 'unlocked' for it even when the scenario marks it outdoor. An open join is
  # opened through that same handshake, so this refusal is what keeps a lock from being bypassed.
  class OutdoorLockedUnlockTest < ActiveSupport::TestCase
    def scenario
      {
        'startRoom' => 'quay_w',
        'rooms' => {
          'quay_w' => {
            'type' => 'room_reception', 'locked' => false,
            'connections' => { 'east' => 'quay_e', 'west' => 'shed' },
            'outdoor' => { 'openSides' => %w[east south] }, 'objects' => []
          },
          'quay_e' => {
            'type' => 'room_reception', 'locked' => true, 'lockType' => 'pin', 'requires' => '4271',
            'connections' => { 'west' => 'quay_w' },
            'outdoor' => { 'openSides' => %w[west north] }, 'objects' => []
          },
          'quay_open' => {
            'type' => 'room_reception', 'locked' => false,
            'connections' => { 'north' => 'quay_w' },
            'outdoor' => { 'openSides' => %w[north] }, 'objects' => []
          },
          'shed' => { 'type' => 'room_office', 'locked' => false, 'connections' => { 'east' => 'quay_w' }, 'objects' => [] }
        }
      }
    end

    def build
      Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: scenario,
        player_state: { 'currentRoom' => 'quay_w', 'unlockedRooms' => %w[quay_w], 'unlockedObjects' => [],
                        'inventory' => [], 'encounteredNPCs' => [], 'globalVariables' => {} }
      )
    end

    test "method 'unlocked' is refused for a locked room marked outdoor" do
      game = build

      assert_not game.validate_unlock('door', 'quay_e', nil, 'unlocked'), 'the open-join handshake cannot open a locked room'
      assert_not game.player_state['unlockedRooms'].include?('quay_e')
    end

    test "method 'unlocked' still opens an unlocked outdoor room (the open-join handshake)" do
      game = build

      assert game.validate_unlock('door', 'quay_open', nil, 'unlocked')
    end

    test 'the right PIN opens the locked outdoor room, as for any locked room' do
      game = build

      assert game.validate_unlock('door', 'quay_e', '4271', 'pin')
    end
  end
end
