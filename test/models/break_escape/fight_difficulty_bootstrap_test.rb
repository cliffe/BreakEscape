require 'test_helper'

module BreakEscape
  # Combat rework slice 1 (review R1 M3): the server decides, over the whole scenario, which fight difficulty the
  # scenario itself calls for and sends one word in the bootstrap (combat.resolvedFightDifficulty). The NPCs are
  # stripped from the bootstrap, so the browser cannot see a hostile in a room it has not loaded.
  class FightDifficultyBootstrapTest < ActiveSupport::TestCase
    HOSTILE_NPC = { 'id' => 'guard', 'behavior' => { 'hostile' => { 'attackDamage' => 30 } } }.freeze
    CALM_NPC = { 'id' => 'clerk', 'behavior' => { 'facePlayer' => true } }.freeze

    def build_game(extra = {}, rooms: nil)
      rooms ||= {
        'hall' => { 'type' => 'room_office', 'locked' => false, 'connections' => { 'north' => 'vault' },
                    'npcs' => [CALM_NPC.dup], 'objects' => [] },
        'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vault_key',
                     'connections' => { 'south' => 'hall' }, 'objects' => [] }
      }
      Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'hall', 'rooms' => rooms }.merge(extra),
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => ['hall'], 'inventory' => [], 'encounteredNPCs' => [] }
      )
    end

    def with_vault_npcs(npcs)
      { 'hall' => { 'type' => 'room_office', 'locked' => false, 'connections' => { 'north' => 'vault' },
                    'npcs' => [CALM_NPC.dup], 'objects' => [] },
        'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vault_key',
                     'connections' => { 'south' => 'hall' }, 'npcs' => npcs, 'objects' => [] } }
    end

    test 'an authored hostile in a room the player has not loaded gives standard' do
      game = build_game(rooms: with_vault_npcs([HOSTILE_NPC.dup]))
      boot = game.filtered_scenario_for_bootstrap
      assert_nil boot['rooms']['vault']['npcs'], 'the bootstrap strips room NPCs, so only the server can tell'
      assert_equal 'standard', boot['combat']['resolvedFightDifficulty']
    end

    test 'a scenario that authors no hostile gives story, and the bootstrap carries no combat key at all' do
      game = build_game
      assert_equal 'story', game.resolved_fight_difficulty
      assert_not game.filtered_scenario_for_bootstrap.key?('combat'), 'story is the client fallback, so nothing is sent (ops goldens)'
      assert_equal 'story', build_game(rooms: with_vault_npcs([CALM_NPC.dup])).resolved_fight_difficulty
    end

    test 'a hostile block marked bystander does not count, and any other value of the key does' do
      with_key = ->(value) { { 'id' => 'boss', 'behavior' => { 'hostile' => { 'leash' => true, 'bystander' => value } } } }
      game = build_game(rooms: with_vault_npcs([with_key.call(true)]))
      assert_equal 'story', game.resolved_fight_difficulty
      assert_not game.filtered_scenario_for_bootstrap.key?('combat')
      assert_equal 'standard', build_game(rooms: with_vault_npcs([with_key.call(false)])).resolved_fight_difficulty
      assert_equal 'standard', build_game(rooms: with_vault_npcs([with_key.call(true), HOSTILE_NPC.dup])).resolved_fight_difficulty
    end

    test 'an explicit combat.fightDifficulty wins over what the NPCs author' do
      hostile_rooms = with_vault_npcs([HOSTILE_NPC.dup])
      assert_equal 'story', build_game({ 'combat' => { 'fightDifficulty' => 'story' } }, rooms: hostile_rooms).resolved_fight_difficulty
      assert_equal 'hard', build_game({ 'combat' => { 'fightDifficulty' => 'hard' } }).resolved_fight_difficulty
      assert_equal 'standard', build_game({ 'combat' => { 'fightDifficulty' => 'standard' } }).resolved_fight_difficulty
    end

    test 'story is left out beside other combat settings, and a non-story answer is still sent' do
      cp = { 'room' => 'hall', 'x' => 5, 'y' => 6 }
      combat = build_game({ 'combat' => { 'respawnCheckpoint' => cp } }).filtered_scenario_for_bootstrap['combat']
      assert_equal({ 'respawnCheckpoint' => cp }, combat)
      assert_equal 'hard', build_game({ 'combat' => { 'fightDifficulty' => 'hard' } }).filtered_scenario_for_bootstrap['combat']['resolvedFightDifficulty']
    end

    test 'an unknown dial value is ignored and the NPCs decide' do
      game = build_game({ 'combat' => { 'fightDifficulty' => 'brutal' } }, rooms: with_vault_npcs([HOSTILE_NPC.dup]))
      assert_equal 'standard', game.resolved_fight_difficulty
    end

    test 'a top-level npcs list counts as well' do
      game = build_game({ 'npcs' => [HOSTILE_NPC.dup] })
      assert_equal 'standard', game.resolved_fight_difficulty
    end

    test 'the other combat settings travel unchanged beside the answer, and nothing about the rooms leaks' do
      cp = { 'room' => 'hall', 'x' => 5, 'y' => 6 }
      game = build_game({ 'combat' => { 'respawnCheckpoint' => cp } }, rooms: with_vault_npcs([HOSTILE_NPC.dup]))
      combat = game.filtered_scenario_for_bootstrap['combat']
      assert_equal cp, combat['respawnCheckpoint']
      assert_includes %w[story standard hard], combat['resolvedFightDifficulty']
      assert_equal %w[resolvedFightDifficulty respawnCheckpoint].sort, combat.keys.sort
      assert_not_includes game.filtered_scenario_for_bootstrap.to_json, 'guard'
    end

    test 'the answer is never written to the stored scenario or the player state' do
      game = build_game({}, rooms: with_vault_npcs([HOSTILE_NPC.dup]))
      game.filtered_scenario_for_bootstrap
      assert_nil game.scenario_data['combat']
      assert_not_includes game.player_state.to_json, 'resolvedFightDifficulty'
    end
  end
end
