require 'test_helper'

module BreakEscape
  # GET /games/:id/ink carries a `speakerRoster` for a host whose story names speakers whose rooms
  # may not be loaded: only those speakers, id/name/header art keys/voiced, nothing else. The
  # bootstrap has none, so nothing names an NPC before the player opens a chat that voices them.
  class InkSpeakerRosterTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    ENTRY_KEYS = %w[id displayName spriteSheet spriteTalk spriteVisemes voiced].freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
    end

    # A real scenario, rendered like the batch renders it, played through the swapped-folder game.
    def real_game(name)
      data = TtsLineExtractor.render_scenario(name).merge('ttsScenario' => name)
      start = data['startRoom']
      create_access_game(mission: @mission, player: @player, scenario: data,
                         player_state: { 'currentRoom' => start, 'unlockedRooms' => [start] })
    end

    def ink_roster(game, npc_id)
      get ink_game_url(game), params: { npc: npc_id }
      assert_response :success
      JSON.parse(response.body)['speakerRoster']
    end

    test 'm10: the Tesseract response carries Netherton and the other speakers his ink names, nothing else' do
      game = real_game('m10_full_disclosure')
      roster = ink_roster(game, 'tesseract')
      assert_kind_of Array, roster
      ids = roster.map { |e| e['id'] }
      assert_includes ids, 'director_netherton'
      refute_includes ids, 'tesseract', 'the host is never in its own roster'
      roster.each do |entry|
        assert_empty entry.keys - ENTRY_KEYS
        assert_kind_of String, entry['displayName']
      end
      netherton = roster.find { |e| e['id'] == 'director_netherton' }
      assert_equal 'Director Magnus Netherton', netherton['displayName']
      assert_equal true, netherton['voiced']
      refute_includes roster.to_json, 'storyPath'
      refute_includes roster.to_json, 'itemsHeld'
    end

    test 'm10: the bootstrap carries no speaker roster, and names none of the speakers a host would send' do
      game = real_game('m10_full_disclosure')
      data = game.filtered_scenario_for_bootstrap
      refute data.key?('speakerRoster')
      refute_includes data.to_json, 'speakerRoster'
    end

    test 'sis01: a host whose ink does not voice the hidden dr_sharma never sends her' do
      game = real_game('sis01_healthcare')
      records = NpcRecords.scenario_npc_records(game.scenario_data)
      sharma = records.find { |n| n['id'] == 'dr_sharma' }
      assert sharma, 'sis01 has a hidden dr_sharma'
      assert sharma.dig('behavior', 'initiallyHidden')
      hosts = records.select { |n| n['storyPath'].present? && n['id'] != 'dr_sharma' }
      assert_operator hosts.size, :>, 3
      hosts.each do |host|
        story = File.read(Engine.root.join(host['storyPath']))
        next if story.include?(sharma['displayName']) || story.include?('dr_sharma')

        get ink_game_url(game), params: { npc: host['id'] }
        next unless response.successful?

        body = response.body
        refute_includes body, '"dr_sharma"', "#{host['id']} response names dr_sharma"
        refute_includes body, sharma['displayName'], "#{host['id']} response names her"
      end
    end

    test 'a hidden NPC no opened host names never appears; a named one does; account-only is left out' do
      story = 'scenarios/m10_full_disclosure/ink/m10_tesseract.json'
      voice = { 'name' => 'Kore', 'style' => 'x', 'language' => 'en-GB' }
      scenario = {
        'startRoom' => 'lobby', 'ttsScenario' => 'm10_full_disclosure',
        'rooms' => {
          'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'far' }, 'locked' => false,
                       'npcs' => [{ 'id' => 'tesseract', 'displayName' => 'Dr Adrian Tesseract', 'npcType' => 'person',
                                    'storyPath' => story, 'voice' => voice }] },
          'far' => { 'type' => 'room_server', 'connections' => { 'south' => 'lobby' }, 'locked' => true,
                     'lockType' => 'key', 'requires' => 'far_key',
                     'npcs' => [
                       { 'id' => 'director_netherton', 'displayName' => 'Director Magnus Netherton', 'npcType' => 'person',
                         'spriteSheet' => 'netherton', 'voice' => voice, 'storyPath' => 'scenarios/x.json',
                         'behavior' => { 'initiallyHidden' => true } },
                       { 'id' => 'torres_seen', 'displayName' => 'Man in glasses', 'npcType' => 'person',
                         'spriteSheet' => 'david_torres', 'behavior' => { 'initiallyHidden' => true } },
                       { 'id' => 'agent_0x5e_acct', 'displayName' => "Agent 0x5E 'Lantern'", 'npcType' => 'person',
                         'accountOnly' => true, 'role' => 'it', 'creds' => { 'username' => 'x', 'admin' => true } }
                     ] }
        }
      }
      game = create_access_game(mission: @mission, player: @player, scenario: scenario,
                                player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby] })
      roster = ink_roster(game, 'tesseract')
      ids = roster.map { |e| e['id'] }
      assert_equal ['director_netherton'], ids
      refute_includes response.body, 'torres_seen'
      refute_includes response.body, 'Man in glasses'
      refute_includes response.body, 'agent_0x5e_acct'
      refute game.filtered_scenario_for_bootstrap.to_json.include?('Man in glasses')
    end

    test 'a host that names nobody else gets no speakerRoster key' do
      game = real_game('sis01_healthcare')
      host = NpcRecords.scenario_npc_records(game.scenario_data).find { |n| n['id'] == 'sarah_mitchell' }
      get ink_game_url(game), params: { npc: host['id'] }
      assert_response :success
      assert_nil JSON.parse(response.body)['speakerRoster']
    end

    test 'the roster is not in player_state or a state sync body' do
      game = real_game('m10_full_disclosure')
      ink_roster(game, 'tesseract')
      refute_includes game.reload.player_state.to_json, 'speakerRoster'
      refute_includes game.player_state.to_json, 'Director Magnus Netherton'
    end

    test 'tts for a roster speaker is accepted under that id, and an id from no scenario NPC is refused' do
      game = real_game('m10_full_disclosure')
      extractor = TtsLineExtractor.cached('m10_full_disclosure', game.scenario_data)
      line = extractor.entries.find { |e| e.npc_id == 'director_netherton' && e.source == 'tesseract' }
      assert line, 'Tesseract voices a Netherton line'
      saved = ENV.delete('GEMINI_API_KEY')
      begin
        post tts_game_url(game), params: { npc_id: 'director_netherton', text: line.text }
        assert_includes [200, 503], response.status, 'the speaker id is accepted (clip served, or no key to generate)'
        post tts_game_url(game), params: { npc_id: 'dr_sharma', text: line.text }
        assert_response :not_found
      ensure
        ENV['GEMINI_API_KEY'] = saved if saved
      end
    end
  end
end
