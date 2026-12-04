require 'test_helper'

module BreakEscape
  # F19 + SERVER_TRUST_FIX_PLAN.md S4: an NPC eventMapping with `unlockDoor` lets that NPC open the
  # named door through the 'npc' unlock path, without the `unlockable` rule that ink #unlock_door
  # needs. Three layers: the mapping is the permission, the NPC having been met (their room was
  # served, or a headless email record) is the sanity check, and the room's npcUnlockRequires (a
  # ServerEvidence spec) is the hard check. Other rooms and other NPCs are still refused.
  class NpcMappingUnlockDoorTest < ActiveSupport::TestCase
    def scenario
      {
        'startRoom' => 'hall',
        'rooms' => {
          'hall' => {
            'type' => 'room_office',
            'connections' => { 'north' => 'vault', 'east' => 'annex' },
            'npcs' => [
              { 'id' => 'handler', 'npcType' => 'phone',
                'eventMappings' => [{ 'eventPattern' => 'global_variable_changed:alarm_off', 'unlockDoor' => 'vault' },
                                    { 'eventPattern' => 'x', 'unlockDoor' => %w[annex] }] },
              { 'id' => 'bystander', 'npcType' => 'person' },
              { 'id' => 'porter', 'npcType' => 'person', 'unlockable' => %w[strongroom] }
            ]
          },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k' },
          'annex' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k' },
          'cellar' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k' },
          'strongroom' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k' }
        }
      }
    end

    def build(scenario_data: scenario, met: [], unlocked: [])
      create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: scenario_data,
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => ['hall'] + unlocked, 'inventory' => [],
                        'encounteredNPCs' => met }
      )
    end

    def with_spec(room_id, spec)
      data = scenario
      data['rooms'][room_id]['npcUnlockRequires'] = spec
      data
    end

    test 'a mapping naming the room authorises the npc unlock once the NPC is met' do
      game = build(met: %w[handler])
      assert game.validate_unlock('door', 'vault', 'handler', 'npc')
      assert game.validate_unlock('door', 'annex', 'handler', 'npc'), 'a list form works too'
    end

    test 'an unmet NPC cannot open the door its mapping names' do
      game = build
      assert_not game.validate_unlock('door', 'vault', 'handler', 'npc')
      assert_not game.validate_unlock('door', 'annex', 'handler', 'npc')
    end

    test 'meeting some other NPC does not help' do
      game = build(met: %w[bystander])
      assert_not game.validate_unlock('door', 'vault', 'handler', 'npc')
    end

    test 'a headless email record counts as met' do
      data = scenario
      data['social'] = { 'characters' => { 'courier' => {
        'channels' => { 'email' => 'courier_mail' },
        'emailRecord' => { 'storyPath' => 'scenarios/ink/test-npc.json',
                           'eventMappings' => [{ 'eventPattern' => 'x', 'unlockDoor' => 'vault' }] }
      } } }
      game = build(scenario_data: data)
      assert game.headless_email_npc?('courier_mail')
      assert game.validate_unlock('door', 'vault', 'courier_mail', 'npc'), 'no room to be met in: the email is the encounter'
      assert_not game.validate_unlock('door', 'cellar', 'courier_mail', 'npc'), 'the mapping still names the door'
    end

    test 'a room no mapping names, or another NPC, is still refused' do
      game = build(met: %w[handler bystander])
      assert_not game.validate_unlock('door', 'cellar', 'handler', 'npc')
      assert_not game.validate_unlock('door', 'vault', 'bystander', 'npc')
      assert_not game.validate_unlock('door', 'vault', 'nobody', 'npc')
    end

    test 'the unlock persists in player state' do
      game = build(met: %w[handler])
      assert game.validate_unlock('door', 'vault', 'handler', 'npc')
      game.unlock_room!('vault')
      assert_includes game.reload.player_state['unlockedRooms'], 'vault'
    end

    test 'a room npcUnlockRequires that is unmet refuses a met NPC with a mapping' do
      game = build(scenario_data: with_spec('vault', { 'roomUnlocked' => 'cellar' }), met: %w[handler])
      assert_not game.validate_unlock('door', 'vault', 'handler', 'npc')
      assert game.validate_unlock('door', 'annex', 'handler', 'npc'), 'a room with no spec is unaffected'
    end

    test 'a room npcUnlockRequires that is met allows a met NPC' do
      game = build(scenario_data: with_spec('vault', { 'roomUnlocked' => 'cellar' }), met: %w[handler], unlocked: %w[cellar])
      assert game.validate_unlock('door', 'vault', 'handler', 'npc')
    end

    test 'a met spec does not replace the encounter check' do
      game = build(scenario_data: with_spec('vault', { 'roomUnlocked' => 'cellar' }), unlocked: %w[cellar])
      assert_not game.validate_unlock('door', 'vault', 'handler', 'npc')
    end

    test 'a malformed npcUnlockRequires fails closed' do
      game = build(scenario_data: with_spec('vault', { 'bogusKind' => 'x' }), met: %w[handler])
      assert_not game.validate_unlock('door', 'vault', 'handler', 'npc')
    end

    test 'a null npcUnlockRequires fails closed rather than reading as no key' do
      game = build(scenario_data: with_spec('vault', nil), met: %w[handler])
      assert_not game.validate_unlock('door', 'vault', 'handler', 'npc')
    end

    test 'the unlockable path honours the room spec too' do
      refused = build(scenario_data: with_spec('strongroom', { 'roomUnlocked' => 'cellar' }), met: %w[porter])
      assert_not refused.validate_unlock('door', 'strongroom', 'porter', 'npc')

      allowed = build(scenario_data: with_spec('strongroom', { 'roomUnlocked' => 'cellar' }), met: %w[porter], unlocked: %w[cellar])
      assert allowed.validate_unlock('door', 'strongroom', 'porter', 'npc')
    end

    test 'the unlockable path without a spec still needs the NPC met' do
      assert_not build.validate_unlock('door', 'strongroom', 'porter', 'npc')
      assert build(met: %w[porter]).validate_unlock('door', 'strongroom', 'porter', 'npc')
    end
  end
end
