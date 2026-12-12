require 'test_helper'

module BreakEscape
  # Game#lockless_door_unreachable? and #neighbour_room_ids on a hand-written map:
  #   lobby (start) -- hall (no lock) -- annex (no lock)
  #   lobby -- vault (locked, pin) -- archive (no lock, declared on archive's side only)
  #   chapel (no lock, the awareness world room, joined to nothing)
  #   ops (no lock) joined only to vault; quinn in lobby may open ops (unlockable)
  class LocklessDoorReachModelTest < ActiveSupport::TestCase
    def scenario
      {
        'scenario_brief' => 'reach',
        'startRoom' => 'lobby',
        'social' => { 'awarenessEpisode' => { 'world' => { 'room' => 'chapel' } } },
        'rooms' => {
          'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'hall', 'east' => 'vault' },
                       'npcs' => [{ 'id' => 'quinn', 'displayName' => 'Quinn', 'npcType' => 'person',
                                    'unlockable' => ['ops'] }] },
          'hall' => { 'type' => 'room_office', 'connections' => { 'south' => 'lobby', 'north' => 'annex' } },
          'annex' => { 'type' => 'room_office', 'connections' => { 'south' => 'hall' } },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
                       'connections' => { 'west' => 'lobby', 'north' => 'ops' } },
          'archive' => { 'type' => 'room_office', 'connections' => { 'west' => 'vault' } },
          'ops' => { 'type' => 'room_office', 'connections' => { 'south' => 'vault' } },
          'chapel' => { 'type' => 'room_office' }
        }
      }
    end

    def game(player_state = {})
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: scenario, player_state: { 'unlockedRooms' => ['lobby'] }.merge(player_state))
    end

    test 'neighbours are read from both sides of a connection' do
      g = game
      assert_equal %w[lobby ops archive].sort, g.neighbour_room_ids('vault').sort
      assert_equal ['vault'], g.neighbour_room_ids('archive')
      assert_equal [], g.neighbour_room_ids('chapel')
      assert_equal [], g.neighbour_room_ids('nowhere')
    end

    test 'a lockless door next to a reached room is reachable; one further on is not until the player gets there' do
      g = game
      refute g.lockless_door_unreachable?('hall', 'unlocked', nil)
      assert g.lockless_door_unreachable?('annex', 'unlocked', nil), 'two doors away'
      g.player_state['unlockedRooms'] << 'hall'
      refute g.lockless_door_unreachable?('annex', 'unlocked', nil)
    end

    test 'a lockless room behind a locked one is refused until the locked room is open, from either declared side' do
      g = game
      assert g.lockless_door_unreachable?('archive', 'unlocked', nil)
      assert g.lockless_door_unreachable?('ops', 'unlocked', nil)
      g.player_state['unlockedRooms'] << 'vault'
      refute g.lockless_door_unreachable?('archive', 'unlocked', nil), 'connection declared on archive only'
      refute g.lockless_door_unreachable?('ops', 'unlocked', nil)
    end

    test 'a locked door, an unknown room, a reached room and the awareness world room are never refused here' do
      g = game
      refute g.lockless_door_unreachable?('vault', 'unlocked', nil), 'a locked door keeps its own checks'
      refute g.lockless_door_unreachable?('nowhere', 'unlocked', nil), 'validate_unlock refuses it'
      refute g.lockless_door_unreachable?('lobby', 'unlocked', nil)
      refute g.lockless_door_unreachable?('chapel', 'unlocked', nil)
    end

    test 'an NPC route room counts as reached for its neighbours' do
      g = game('npcRouteRooms' => ['vault'])
      refute g.lockless_door_unreachable?('ops', 'unlocked', nil)
    end

    test 'an npc unlock passes only under that NPC permission, once the NPC is met' do
      g = game
      assert g.lockless_door_unreachable?('ops', 'npc', 'quinn'), 'quinn not met yet'
      g.player_state['encounteredNPCs'] = ['quinn']
      refute g.lockless_door_unreachable?('ops', 'npc', 'quinn')
      assert g.lockless_door_unreachable?('archive', 'npc', 'quinn'), 'no permission for archive'
      assert g.lockless_door_unreachable?('ops', 'unlocked', 'quinn'), 'the exemption is for the npc method only'
    end
  end
end
