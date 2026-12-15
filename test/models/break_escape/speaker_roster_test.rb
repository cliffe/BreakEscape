require 'test_helper'

module BreakEscape
  # Game#speaker_roster_entries (the speakers a host's ink names, sent with its ink response) and the
  # client/server parity of speaker names. The ink response is tested in
  # test/controllers/break_escape/ink_speaker_roster_test.rb.
  class SpeakerRosterTest < ActiveSupport::TestCase
    SECRET_MARKERS = %w[SECRET_INK_PATH SECRET_ITEM SECRET_FLAG SECRET_ROOM_NOTE SECRET_LOCATION SECRET_PIN].freeze
    ALLOWED = %w[id displayName spriteSheet spriteTalk spriteVisemes voiced].freeze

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
                'voice' => { 'name' => 'Kore', 'style' => 'SECRET_VOICE_STYLE', 'language' => 'en-GB' },
                'itemsHeld' => [{ 'type' => 'key', 'name' => 'SECRET_ITEM', 'key_id' => 'far_key' }],
                'startingFlag' => 'SECRET_FLAG', 'position' => { 'x' => 3, 'y' => 4 }, 'location' => 'SECRET_LOCATION',
                'behavior' => { 'note' => 'SECRET_ROOM_NOTE' }, 'unlockCode' => 'SECRET_PIN' },
              { 'id' => 'mute_clerk', 'displayName' => 'Mute Clerk', 'npcType' => 'person' },
              { 'id' => 'deskadmin', 'displayName' => 'Desk Admin', 'npcType' => 'person', 'accountOnly' => true, 'role' => 'it',
                'creds' => { 'username' => 'deskadmin', 'password' => 'SECRET_PIN', 'admin' => true } },
              { 'id' => 'blank_name', 'displayName' => '  ' },
              { 'id' => 'no_name' }
            ]
          }
        }
      }
    end

    setup do
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: scenario, player_state: { 'currentRoom' => 'start', 'unlockedRooms' => %w[start] })
    end

    test 'the bootstrap has no speaker roster at all' do
      data = @game.filtered_scenario_for_bootstrap
      refute data.key?('speakerRoster')
      refute_includes data.to_json, 'Director Unmet'
    end

    test 'only the ids asked for come back, with id, name, header art keys and voiced only' do
      entries = @game.speaker_roster_entries(%w[unmet_director mute_clerk], 'near_npc')
      assert_equal %w[unmet_director mute_clerk], entries.map { |e| e['id'] }
      director = entries.first
      assert_equal %w[id displayName spriteSheet spriteTalk spriteVisemes voiced].sort, director.keys.sort
      assert_equal true, director['voiced']
      assert_equal %w[id displayName], entries.last.keys, 'no voice, no art: no voiced key either'
      json = entries.to_json
      SECRET_MARKERS.each { |marker| refute_includes json, marker }
      refute_includes json, 'SECRET_VOICE_STYLE'
      refute_includes json, 'Near Person', 'an NPC nobody asked for is never added'
    end

    test 'an account-only NPC, a blank name, a missing name, the host and an unknown id are left out' do
      entries = @game.speaker_roster_entries(%w[deskadmin blank_name no_name near_npc ghost], 'near_npc')
      assert_empty entries
      assert_empty @game.speaker_roster_entries([], 'near_npc')
      assert_empty @game.speaker_roster_entries(nil)
    end

    test 'the roster is not in player_state' do
      refute_includes @game.player_state.to_json, 'speakerRoster'
      refute_includes @game.player_state.to_json, 'Director Unmet'
    end

    test 'a scenario with no NPCs keeps its bootstrap free of the key' do
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                scenario: { 'startRoom' => 'a', 'rooms' => { 'a' => { 'type' => 'room_office', 'connections' => {}, 'locked' => false } } })
      refute game.filtered_scenario_for_bootstrap.key?('speakerRoster')
    end

    # ---- parity: the client resolves a speaker name the way the server voices it ----------

    # NPCManager.resolveSpeakerId, as person-chat calls it (first match by id or displayName,
    # characters in the order given).
    def client_resolve(characters, name)
      wanted = name.downcase.strip
      characters.each do |c|
        return c['id'] if c['id'].downcase == wanted
        return c['id'] if c['displayName'] && c['displayName'].downcase == wanted
      end
      nil
    end

    test 'm10: every speaker name in a host story resolves to the same id on the client side roster as on the server' do
      name = 'm10_full_disclosure'
      data = TtsLineExtractor.render_scenario(name)
      extractor = TtsLineExtractor.new(name, data, tts_service: nil)
      game = Game.new(scenario_data: data)
      checked = 0
      extractor.hosts.each do |host|
        path = extractor.send(:resolve_ink_path, host['storyPath'])
        next unless path

        ids = extractor.named_speaker_ids(host['storyPath'], host['id'])
        roster = game.speaker_roster_entries(ids, host['id'])
        walker = InkLineWalker.from_file(path, variables: {}, dynamic: extractor.send(:dynamic_variables))
        walker.lines.map(&:prefix).compact.uniq.each do |prefix|
          next if prefix.match?(/\ANarrator/i)

          server = extractor.send(:speaker_id_for, prefix, host['id'])&.first
          next if server.nil? || %w[player npc].include?(server) || server == host['id']

          client = client_resolve(roster, prefix)
          assert_equal server, client, "#{host['id']}: '#{prefix}' resolves to #{client.inspect} from the roster, #{server} on the server"
          checked += 1
        end
      end
      assert_operator checked, :>, 20
    end

    test 'Agent HaX: a prefix naming the display name resolves to the id the voice lookup uses' do
      data = TtsLineExtractor.render_scenario('m10_full_disclosure')
      extractor = TtsLineExtractor.new('m10_full_disclosure', data, tts_service: nil)
      game = Game.new(scenario_data: data)
      server = extractor.send(:speaker_id_for, 'Agent HaX', 'tesseract').first
      roster = game.speaker_roster_entries(%w[agent_0x99 hax_post], 'tesseract')
      assert_equal server, client_resolve(roster, 'Agent HaX'), 'the roster follows scenario order, as the voice lookup does'
    end
  end
end
