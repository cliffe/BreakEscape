require 'test_helper'

module BreakEscape
  # Own rooms (gate.ownRoom): the gate always splits, and validate_unlock refuses every NPC unlock.
  class OwnRoomTest < ActiveSupport::TestCase
    def scenario(gate)
      {
        'startRoom' => 'hall',
        'rooms' => {
          'hall' => {
            'type' => 'room_office',
            'connections' => { 'north' => 'guest_room' },
            'doors' => [{ 'connectedRoom' => 'guest_room', 'direction' => 'north', 'gate' => gate }],
            'npcs' => [{ 'id' => 'amira', 'displayName' => 'Amira', 'npcType' => 'person', 'unlockable' => ['guest_room'] }]
          },
          'guest_room' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'guest_key' }
        }
      }
    end

    def build(gate)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: scenario(gate),
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => %w[hall], 'encounteredNPCs' => %w[amira] }
      )
    end

    test 'an ownRoom gate always splits, with no playerMayPassIf and no cloner' do
      gate = { 'openFor' => ['amira'], 'ownRoom' => true }
      assert ServerEvidence.gate_splits?(scenario(gate), gate, ->(_) { false })
      game = build(gate)
      assert game.own_room?('guest_room')
      assert game.split_gated_door?('guest_room')
      assert game.gated_route_room?('amira', 'guest_room')
    end

    test 'validate_unlock refuses the NPC unlock of an own room, permitted NPC or not' do
      game = build({ 'openFor' => ['amira'], 'ownRoom' => true })
      refute game.validate_unlock('door', 'guest_room', 'amira', 'npc')
      refute game.validate_unlock('door', 'guest_room', 'nobody', 'npc')
    end

    test 'without ownRoom the gate behaves as today' do
      gate = { 'openFor' => ['amira'] }
      refute ServerEvidence.gate_splits?(scenario(gate), gate, ->(_) { false })
      game = build(gate)
      refute game.own_room?('guest_room')
      assert game.validate_unlock('door', 'guest_room', 'amira', 'npc'), 'a permitted NPC still unlocks a plain gated room'
    end
  end
end
