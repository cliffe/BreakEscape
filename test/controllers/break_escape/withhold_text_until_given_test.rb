require 'test_helper'
require_relative '../../../scripts/validate_scenario'

module BreakEscape
  # withholdTextUntilGiven (scenarios/test_withhold_note): a held note whose text no payload carries before the
  # give. The give is accepted as for an ungated entry, its answer brings the text, and the note in the bag keeps
  # it after a reload. It is not evidence of anything: giveRequires, when present too, still decides the give.
  class WithholdTextUntilGivenTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO = File.expand_path('../../../scenarios/test_withhold_note/scenario.json.erb', __dir__)
    TEXT = "NADIA'S NOTE (test)\n\nWITHHOLD-OK: this text arrives with the give.".freeze
    MARK = 'WITHHOLD-OK'.freeze
    NOTE_ID = 'nadia_code_note'.freeze

    def data
      JSON.parse(ScenarioBinding.render(File.read(SCENARIO)))
    end

    def build(scenario = data, **state)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: scenario,
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => %w[office], 'encounteredNPCs' => %w[nadia] }.merge(state)
      )
    end

    def held_entry(scenario = data)
      scenario.dig('rooms', 'office', 'npcs', 0, 'itemsHeld', 0)
    end

    # What the client sends for a give: its own copy, which has no text before the give
    def give(item = held_entry.except('text', 'withholdTextUntilGiven').merge('textWithheld' => true), source: 'nadia')
      params = { action_type: 'add', item: item }
      params[:source_npc_id] = source if source
      post inventory_game_url(@game), params: params, as: :json
      response
    end

    def room_body
      get room_game_url(@game, room_id: 'office'), as: :json
      assert_response :success
      response
    end

    def bootstrap_body
      get scenario_game_url(@game), as: :json
      assert_response :success
      response
    end

    def stored_note
      item = Array(@game.reload.player_state['inventory']).find { |i| i['id'] == NOTE_ID }
      item && (item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item)
    end

    test 'the demo scenario declares the key on Nadia\'s note and the template text is the one this test checks' do
      entry = held_entry
      assert_equal true, entry['withholdTextUntilGiven']
      assert_equal TEXT, entry['text']
      refute entry.key?('giveRequires')
    end

    test 'before the give no payload carries the text, and the client copy says it was withheld' do
      build
      body = room_body
      refute_includes body.body, MARK
      refute_includes body.body, 'withholdTextUntilGiven'
      held = body.parsed_body['room']['npcs'].find { |n| n['id'] == 'nadia' }['itemsHeld'].find { |i| i['id'] == NOTE_ID }
      assert held, 'the note is still listed on the NPC'
      assert_equal true, held['textWithheld']
      refute held.key?('text')
      refute held.key?('giveRequires'), 'an ungated entry gains no gate'
      assert_equal "Nadia's note", held['name']

      refute_includes bootstrap_body.body, MARK
    end

    test 'a headless record withholds the text in the bootstrap the same way' do
      scenario = data
      entry = held_entry(scenario)
      scenario['rooms']['office']['npcs'] = []
      scenario['social'] = { 'characters' => { 'nadia' => { 'displayName' => 'Nadia', 'channels' => { 'email' => 'nadia_mail' },
                                                             'emailRecord' => { 'storyPath' => 'scenarios/x/nadia_mail.ink',
                                                                                'itemsHeld' => [entry] } } } }
      build(scenario, 'encounteredNPCs' => [])
      body = bootstrap_body
      refute_includes body.body, MARK
      held = body.parsed_body.dig('social', 'characters', 'nadia', 'emailRecord', 'itemsHeld', 0)
      assert_equal true, held['textWithheld']
      refute held.key?('withholdTextUntilGiven')
    end

    test 'a KO of the holder does not put the text back on the NPC copy' do
      build
      put sync_state_game_url(@game), params: { npcHostility: { 'nadia' => { hostile: true, ko: true } } }, as: :json
      refute_includes room_body.body, MARK
    end

    test 'a KO drop of the held note keeps its text, on the stored object and in the room payload' do
      build
      post update_room_game_url(@game),
           params: { roomId: 'office', actionType: 'add_object', data: held_entry.except('text', 'withholdTextUntilGiven'),
                     sourceNpcId: 'nadia', sourceType: 'npc_defeated' }, as: :json
      assert_response :success
      stored = @game.reload.player_state.dig('room_states', 'office', 'objects_added').find { |o| o['id'] == NOTE_ID }
      assert stored, 'the drop is stored'
      refute stored.key?('withholdTextUntilGiven')
      dropped = room_body.parsed_body.dig('room', 'objects').find { |o| o['id'] == NOTE_ID }
      assert dropped, 'the dropped note is in the room'
      assert_equal TEXT, dropped['text']
    end

    test 'the give is accepted first time and its answer brings the text' do
      build
      assert_equal 200, give.status, response.body
      assert_equal TEXT, response.parsed_body.dig('released', 'text')
      assert_equal TEXT, stored_note['text']
      refute stored_note.key?('textWithheld')
      refute stored_note.key?('withholdTextUntilGiven')
    end

    test 'after a reload the note in the bag still has its text' do
      build
      assert_equal 200, give.status, response.body
      inventory = bootstrap_body.parsed_body['playerInventory']
      note = Array(inventory).find { |i| i['id'] == NOTE_ID || i.dig('scenarioData', 'id') == NOTE_ID }
      assert note, 'the note is in the restored inventory'
      assert_equal TEXT, note['text'] || note.dig('scenarioData', 'text')
    end

    test 'a hostile client cannot store its own text for the note' do
      build
      forged = held_entry.merge('text' => 'FORGED TEXT', 'withholdTextUntilGiven' => false)
      assert_equal 200, give(forged).status, response.body
      assert_equal TEXT, stored_note['text']
      refute_includes @game.reload.player_state.to_json, 'FORGED TEXT'
      refute_includes response.body, 'FORGED TEXT'
    end

    test 'with giveRequires too, the gate still decides the give, and the text comes only with an accepted one' do
      scenario = data
      held_entry(scenario)['giveRequires'] = { 'npcKo' => 'nadia' }
      build(scenario)
      assert_equal 422, give.status
      refute_includes response.body, MARK
      assert_nil stored_note
      refute_includes room_body.body, MARK
    end

    test 'the validator accepts the demo and refuses the key where no give can release it' do
      assert_equal [], check_withhold_text_until_given(data)

      no_text = data
      # observations and the other gated keys count as text too, so all of them go
      BreakEscape::ServerEvidence::GATED_TEXT_KEYS.each { |k| held_entry(no_text).delete(k) }
      assert(check_withhold_text_until_given(no_text).any? { |s| s.start_with?('❌') && s.include?('no text to withhold') })

      on_object = data
      on_object['rooms']['office']['objects'][0]['withholdTextUntilGiven'] = true
      assert(check_withhold_text_until_given(on_object).any? { |s| s.start_with?('❌') && s.include?('room object') })

      nested = data
      held_entry(nested).merge!('type' => 'briefcase', 'locked' => false,
                                'contents' => [{ 'type' => 'notes', 'id' => 'inner', 'name' => 'Inner', 'text' => 'x', 'withholdTextUntilGiven' => true }])
      assert(check_withhold_text_until_given(nested).any? { |s| s.start_with?('❌') && s.include?('nested contents') })
    end

    # Wiring in the real eh_lodge scenario: the key-safe note is withheld until the secretary line gives it, and
    # carries no giveRequires (no server record of the call exists to gate on). Booleans only in any message.
    test 'the real eh_lodge key-safe note is withheld until given and has no giveRequires' do
      lodge = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))))
      held = lodge['rooms'].values.flat_map { |r| r['npcs'] || [] }.flat_map { |n| Array(n['itemsHeld']) }
                           .find { |i| i.is_a?(Hash) && i['id'] == 'lodge_key_safe_code' }
      assert held, 'lodge_key_safe_code is held by a room NPC'
      assert_equal true, held['withholdTextUntilGiven']
      refute held.key?('giveRequires')
      assert held['text'].is_a?(String) && !held['text'].empty?, 'the note has text'
    end
  end
end
