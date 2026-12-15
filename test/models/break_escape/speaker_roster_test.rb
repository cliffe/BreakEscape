require 'test_helper'

module BreakEscape
  # The bootstrap speaker roster: names and header art keys of NPCs in rooms the player has not
  # loaded, so a person-chat "Name: text" prefix resolves. Nothing else of the NPC may travel.
  class SpeakerRosterTest < ActiveSupport::TestCase
    SECRET_MARKERS = %w[SECRET_INK_PATH SECRET_ITEM SECRET_FLAG SECRET_ROOM_NOTE SECRET_LOCATION SECRET_PIN].freeze

    def scenario
      {
        'startRoom' => 'start',
        'rooms' => {
          'start' => { 'type' => 'room_office', 'connections' => { 'north' => 'far' }, 'locked' => false,
                       'npcs' => [{ 'id' => 'near_npc', 'displayName' => 'Near Person', 'npcType' => 'person', 'spriteSheet' => 'near_sheet' }] },
          'far' => {
            'type' => 'room_server', 'connections' => { 'south' => 'start' }, 'locked' => true, 'lockType' => 'key', 'requires' => 'far_key',
            'npcs' => [
              { 'id' => 'unmet_director', 'displayName' => 'Director Unmet', 'npcType' => 'person', 'roomId' => 'far',
                'spriteSheet' => 'director_sheet', 'spriteTalk' => 'assets/characters/director_talk.png',
                'spriteVisemes' => 'assets/characters/director_visemes.png', 'storyPath' => 'scenarios/ink/SECRET_INK_PATH.json',
                'itemsHeld' => [{ 'type' => 'key', 'name' => 'SECRET_ITEM', 'key_id' => 'far_key' }],
                'startingFlag' => 'SECRET_FLAG', 'position' => { 'x' => 3, 'y' => 4 }, 'location' => 'SECRET_LOCATION',
                'behavior' => { 'note' => 'SECRET_ROOM_NOTE' }, 'unlockCode' => 'SECRET_PIN' },
              { 'id' => 'deskadmin', 'displayName' => 'Desk Admin', 'npcType' => 'person', 'accountOnly' => true, 'role' => 'it',
                'creds' => { 'username' => 'deskadmin', 'password' => 'SECRET_PIN', 'admin' => true } },
              { 'id' => 'no_name' }
            ]
          }
        }
      }
    end

    setup do
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: scenario, player_state: { 'currentRoom' => 'start', 'unlockedRooms' => %w[start] })
      @data = @game.filtered_scenario_for_bootstrap
    end

    test 'an unmet NPC in a room that is not loaded is on the roster with id, name and header art keys only' do
      entry = @data['speakerRoster'].find { |e| e['id'] == 'unmet_director' }
      assert_equal %w[id displayName spriteSheet spriteTalk spriteVisemes].sort, entry.keys.sort
      assert_equal 'Director Unmet', entry['displayName']
      assert_equal 'director_sheet', entry['spriteSheet']
      assert_equal 'assets/characters/director_talk.png', entry['spriteTalk']
      assert_equal 'assets/characters/director_visemes.png', entry['spriteVisemes']
      assert_nil @data['rooms']['far']['npcs'], 'the room still carries no NPC objects'
    end

    test 'every roster entry has only the five allowed keys, and the payload carries no other NPC field' do
      allowed = %w[id displayName spriteSheet spriteTalk spriteVisemes]
      @data['speakerRoster'].each { |e| assert_empty e.keys - allowed }
      json = @data.to_json
      SECRET_MARKERS.each { |marker| refute_includes json, marker }
    end

    test 'an account-only NPC and a record with no name are left off the roster' do
      ids = @data['speakerRoster'].map { |e| e['id'] }
      assert_equal %w[near_npc unmet_director], ids
      refute_includes @data.to_json, 'Desk Admin'
    end

    test 'the roster is bootstrap-only: it is not in player_state' do
      refute_includes @game.player_state.to_json, 'speakerRoster'
      refute_includes @game.player_state.to_json, 'Director Unmet'
    end

    test 'a scenario with no NPCs keeps its bootstrap free of the key' do
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                scenario: { 'startRoom' => 'a', 'rooms' => { 'a' => { 'type' => 'room_office', 'connections' => {}, 'locked' => false } } })
      refute game.filtered_scenario_for_bootstrap.key?('speakerRoster')
    end
  end
end
