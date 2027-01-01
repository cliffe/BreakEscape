# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Mythos hints on locked doors and objects (tmp/handover/hack1/MYTHOS_HINTS.md, step 1): POST
# /games/:id/mythos/hint, the server resolver (MythosHints). Real routes, on a fixture built here.
module BreakEscape
  class MythosHintsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    NOTHING = MythosHints::NOTHING
    CODE = '4721'

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
    end

    # lobby (start) - hall - archive (key door, 5 pins) - secret (locked, only beside the archive)
    #                   |- vault (warded key door)  |- office (badge door)
    # lobby - canteen (WiFi): Maggie (a lock pick set), Colm (the office badge), the written PIN
    def scenario(givers: nil, roles: true, assistant: true)
      maggie = { 'id' => 'maggie', 'displayName' => 'Maggie Lund', 'npcType' => 'person',
                 'itemsHeld' => [{ 'id' => 'maggie_pick', 'type' => 'lockpick', 'name' => 'Lock pick set' }] }
      colm = { 'id' => 'colm', 'displayName' => 'Colm Byrne', 'npcType' => 'person',
               'itemsHeld' => [{ 'id' => 'colm_badge', 'type' => 'keycard', 'name' => 'Colm badge', 'card_id' => 'colm_card' }] }
      data = {
        'startRoom' => 'lobby',
        'scenario_brief' => 'Find the insider.',
        'globalVariables' => { 'mythos_tokens' => 3200, 'maggie_fought' => false, 'maggie_asked' => false },
        'rooms' => {
          'lobby' => {
            'type' => 'room_office', 'connections' => { 'north' => 'hall', 'east' => 'canteen' },
            'objects' => [
              { 'id' => 'safe', 'type' => 'safe', 'name' => 'Wall safe', 'locked' => true, 'lockType' => 'pin',
                'requires' => CODE, 'pinLength' => 4, 'maxAttempts' => 0, 'codeFoundIn' => ['letter'] },
              { 'id' => 'strict_safe', 'type' => 'safe', 'name' => 'Strict safe', 'locked' => true, 'lockType' => 'pin',
                'requires' => '9090', 'pinLength' => 4, 'codeFoundIn' => ['letter2'] },
              { 'id' => 'blank_safe', 'type' => 'safe', 'name' => 'Blank safe', 'locked' => true, 'lockType' => 'pin',
                'requires' => '1111', 'pinLength' => 4 },
              { 'id' => 'paused_safe', 'type' => 'safe', 'name' => 'Paused safe', 'locked' => true, 'lockType' => 'pin',
                'requires' => '2222', 'pinLength' => 4, 'maxAttempts' => 0, 'lockoutSeconds' => 30, 'codeFoundIn' => ['letter'] },
              { 'id' => 'terminal', 'type' => 'safe', 'name' => 'Locked terminal', 'locked' => true, 'lockType' => 'password',
                'requires' => 'swordfish', 'maxAttempts' => 0, 'codeFoundIn' => ['diary'] },
              { 'id' => 'quiet_box', 'type' => 'safe', 'name' => 'Quiet box', 'locked' => true, 'lockType' => 'key',
                'requires' => 'archive_key', 'mythosHint' => false },
              { 'id' => 'crate', 'type' => 'safe', 'name' => 'Crate', 'locked' => true, 'lockType' => 'key',
                'requires' => 'crate_key',
                'contents' => [{ 'id' => 'inner_box', 'type' => 'safe', 'name' => 'Inner box', 'locked' => true,
                                 'lockType' => 'key', 'requires' => 'archive_key' }] }
            ]
          },
          'canteen' => {
            'type' => 'room_office', 'name' => 'Canteen', 'connections' => { 'west' => 'lobby' },
            'objects' => [
              { 'id' => 'ap', 'type' => 'wifi_ap', 'name' => 'Access point', 'wifiAp' => true },
              { 'id' => 'letter', 'type' => 'notes', 'name' => 'Letter to Maggie', 'takeable' => true,
                'text' => "Dear Maggie,\nThe safe code is #{CODE} until Friday." },
              { 'id' => 'letter2', 'type' => 'notes', 'name' => 'Memo', 'takeable' => true, 'text' => 'Strict: 9090 now.' },
              { 'id' => 'diary', 'type' => 'book', 'name' => 'Pocket diary', 'takeable' => true, 'text' => 'Login: swordfish' },
              { 'id' => 'cupboard', 'type' => 'cabinet', 'name' => 'Cupboard', 'locked' => false,
                'contents' => [{ 'id' => 'vault_key', 'type' => 'key', 'name' => 'Vault key', 'key_id' => 'vault_key' }] }
            ],
            'npcs' => [maggie, colm]
          },
          'hall' => { 'type' => 'room_office', 'name' => 'Hall',
                      'connections' => { 'south' => 'lobby', 'north' => 'archive', 'west' => 'vault', 'east' => 'office' } },
          'archive' => { 'type' => 'room_office', 'name' => 'Archive', 'connections' => { 'south' => 'hall', 'north' => 'secret' },
                         'locked' => true, 'lockType' => 'key', 'requires' => 'archive_key', 'keyPins' => [30, 40, 50, 35, 45] },
          'vault' => { 'type' => 'room_office', 'name' => 'Vault', 'connections' => { 'east' => 'hall' },
                       'locked' => true, 'lockType' => 'key', 'requires' => 'vault_key', 'pickable' => false },
          'office' => { 'type' => 'room_office', 'name' => 'Office', 'connections' => { 'west' => 'hall' },
                        'locked' => true, 'lockType' => 'rfid', 'requires' => ['colm_card'] },
          'secret' => { 'type' => 'room_office', 'name' => 'Secret', 'connections' => { 'south' => 'archive' },
                        'locked' => true, 'lockType' => 'key', 'requires' => 'archive_key' }
        },
        'social' => { 'intelFacts' => DeductionCaseScenario.intel_facts, 'deduction' => deduction }
      }
      if assistant
        setting = { 'tokensGlobal' => 'mythos_tokens', 'people' => true }
        setting['hintGivers'] = givers if givers
        data['networkView'] = { 'assistant' => setting }
      end
      if roles
        data['playerRoles'] = [
          { 'id' => 'scholar', 'name' => 'Scholar', 'summary' => 'Reads.', 'items' => [] },
          { 'id' => 'thief', 'name' => 'Thief', 'summary' => 'Takes.', 'items' => [{ 'type' => 'rfid_cloner', 'name' => 'Cloner' }] }
        ]
      end
      data
    end

    # The fixture's case, with its two suspects standing for Maggie and Colm. `guilty` picks who is guilty.
    def deduction(guilty: 'maggie')
      d = DeductionCaseScenario.deduction
      a, b = guilty == 'maggie' ? %w[maggie colm] : %w[colm maggie]
      d['suspects'] = [{ 'id' => 'ded_a', 'npc' => a }, { 'id' => 'ded_b', 'npc' => b }]
      d['favours'] = { 'ded_b' => { 'room' => 'canteen', 'reward' => [], 'onBackfire' => [] } }
      d
    end

    def favour_giver(extra = {})
      { 'giver' => 'maggie', 'item' => 'lockpick', 'how' => 'favour', 'roles' => ['scholar'], 'closedBy' => 'maggie_fought' }.merge(extra)
    end

    def game_for(data = scenario, state: {})
      base = { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby canteen hall], 'unlockedObjects' => [],
               'playerRole' => 'scholar', 'encounteredNPCs' => %w[maggie colm] }
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                   player_state: DeductionCaseScenario.player_state(base.merge(state)))
    end

    def ask(game, kind, id, buy: false)
      post mythos_hint_game_url(game), params: { kind: kind, id: id, buy: buy }, as: :json
      response.parsed_body
    end

    def line(game, kind, id)
      body = ask(game, kind, id, buy: true)
      assert_response :success
      body['line']
    end

    def assert_nothing(game, kind, id)
      quote = ask(game, kind, id)
      assert_response :success
      assert_equal({ 'success' => true, 'cost' => 0, 'bought' => false, 'line' => NOTHING, 'more' => false }, quote)
      bought = ask(game, kind, id, buy: true)
      assert_equal({ 'success' => true, 'line' => NOTHING, 'charged' => false, 'more' => false }, bought)
    end

    def stored(game)
      Game.find(game.id).player_state
    end

    # Every answer any test here gets: none may hold a code or a written source's name or room.
    def assert_no_secret(text)
      refute_includes text.to_s, CODE
      refute_includes text.to_s, '9090'
      refute_includes text.to_s, 'swordfish'
      refute_match(/letter to maggie|memo|pocket diary/i, text.to_s)
      refute_match(/canteen/i, text.to_s) if text.to_s.include?('write these down')
    end

    # ------------------------------------------------------------------ route, gate and charge

    test 'a mission without networkView.assistant answers 404 with no body, like an unknown route' do
      game = game_for(scenario(assistant: false))
      post mythos_hint_game_url(game), params: { kind: 'door', id: 'archive' }, as: :json
      assert_response :not_found
      assert_empty response.body
      assert_nil stored(game)['mythosHints']
    end

    test 'a paid line quotes 100 with no line, buys once, and later asks are free' do
      game = game_for(scenario(givers: [favour_giver]))
      quote = ask(game, 'door', 'archive')
      assert_equal({ 'success' => true, 'cost' => 100, 'bought' => false }, quote)
      first = ask(game, 'door', 'archive', buy: true)
      assert_equal true, first['charged']
      assert_equal ['door:archive'], stored(game)['mythosHints']
      again = ask(game, 'door', 'archive', buy: true)
      assert_equal false, again['charged']
      assert_equal first['line'], again['line']
      requote = ask(game, 'door', 'archive')
      assert_equal 0, requote['cost']
      assert_equal true, requote['bought']
      assert_equal first['line'], requote['line']
      assert_equal ['door:archive'], stored(game)['mythosHints']
    end

    test 'a page sync can neither add nor clear mythosHints' do
      game = game_for(scenario(givers: [favour_giver]))
      put sync_state_game_url(game), params: { mythosHints: ['door:vault'], globalVariables: { 'x_seen' => true } }, as: :json
      assert_nil stored(game)['mythosHints']
      ask(game, 'door', 'archive', buy: true)
      put sync_state_game_url(game), params: { mythosHints: [], globalVariables: { 'x_seen' => false } }, as: :json
      assert_equal ['door:archive'], stored(game)['mythosHints']
    end

    # ------------------------------------------------------------------ key locks

    test 'favour giver met, right role, offer open: named with the WiFi room' do
      game = game_for(scenario(givers: [favour_giver]))
      text = line(game, 'door', 'archive')
      assert_equal 'Looked up this lock: five pins, no frills. A lock pick set opens it. Maggie Lund offers one to anyone ' \
                   "who does them a favour, and their phone's on the WiFi in the Canteen.", text
      assert_no_secret(text)
    end

    test 'favour giver not yet met: unnamed, with the room' do
      game = game_for(scenario(givers: [favour_giver]), state: { 'encounteredNPCs' => [] })
      text = line(game, 'door', 'archive')
      assert_equal 'Looked up this lock: five pins, no frills. A lock pick set opens it. Someone in the Canteen would swap ' \
                   'one for a favour.', text
      refute_includes text, 'Maggie'
    end

    test 'role dependence: another role is not offered it, and without the setting the giver is never read' do
      thief = game_for(scenario(givers: [favour_giver]), state: { 'playerRole' => 'thief' })
      assert_nothing(thief, 'door', 'archive')
      none = game_for(scenario)
      assert_nothing(none, 'door', 'archive')
    end

    test 'an offer that opens later is told in general terms, with no name' do
      game = game_for(scenario(givers: [favour_giver('openedBy' => 'maggie_asked')]))
      text = line(game, 'door', 'archive')
      assert_includes text, 'Someone in the Canteen may help with that later.'
      refute_includes text, 'Maggie'
      game.player_state['globalVariables']['maggie_asked'] = true
      game.save!
      assert_includes line(game, 'door', 'archive'), 'Maggie Lund offers one'
    end

    test 'favour done or closed by its global: the route is gone' do
      giver = favour_giver('favour' => 'ded_b')
      done = game_for(scenario(givers: [giver]), state: { 'deduction' => { 'v' => 1, 'earned' => [], 'favours' => ['ded_b'] } })
      assert_nothing(done, 'door', 'archive')
      closed = game_for(scenario(givers: [favour_giver]), state: { 'globalVariables' => { 'maggie_fought' => true } })
      assert_nothing(closed, 'door', 'archive')
    end

    test 'a knocked-out holder: what they carried is on the floor; the favour itself is gone' do
      ko = { 'room_states' => { 'canteen' => { 'npc_states' => { 'maggie' => { 'isKO' => true } } } } }
      game = game_for(scenario(givers: [favour_giver]), state: ko)
      text = line(game, 'door', 'archive')
      assert_equal "Looked up this lock: five pins, no frills. A lock pick set opens it. Maggie Lund had one. They're " \
                   "out cold in the Canteen, and what they carried is on the floor.", text
    end

    test 'a departed or hidden giver is dropped, and the next route is named' do
      giver_colm = { 'giver' => 'colm', 'item' => 'lockpick', 'how' => 'ask' }
      gone = game_for(scenario(givers: [favour_giver, giver_colm]), state: { 'npcVisibility' => { 'maggie' => false } })
      text = line(gone, 'door', 'archive')
      assert_includes text, "Colm Byrne lends one if asked, and their phone's on the WiFi in the Canteen."
      refute_includes text, 'Maggie'
      both_gone = game_for(scenario(givers: [favour_giver, giver_colm]),
                           state: { 'npcVisibility' => { 'maggie' => false, 'colm' => false } })
      assert_nothing(both_gone, 'door', 'archive')
    end

    test 'more than one way in says so; something carried is free and names no one' do
      giver_colm = { 'giver' => 'colm', 'item' => 'lockpick', 'how' => 'ask' }
      game = game_for(scenario(givers: [favour_giver, giver_colm]))
      body = ask(game, 'door', 'archive', buy: true)
      assert_equal true, body['more']
      assert body['line'].end_with?("There's more than one way in.")
      held = game_for(scenario(givers: [favour_giver]),
                      state: { 'inventory' => [{ 'id' => 'my_pick', 'type' => 'lockpick', 'name' => 'Lock pick set' }] })
      quote = ask(held, 'door', 'archive')
      assert_equal 0, quote['cost']
      assert_equal "Looked up this lock. The pick set you're carrying opens it. Nothing spent.", quote['line']
      assert_nil stored(held)['mythosHints']
    end

    test 'a warded door refuses a pick: only its key, kept in a room the player has reached' do
      game = game_for(scenario(givers: [favour_giver]),
                      state: { 'inventory' => [{ 'id' => 'my_pick', 'type' => 'lockpick', 'name' => 'Lock pick set' }] })
      text = line(game, 'door', 'vault')
      assert_equal 'Looked up this lock: warded, too fine to pick. Its key opens it. One is kept in the Canteen.', text
      far = game_for(scenario, state: { 'unlockedRooms' => %w[lobby hall], 'currentRoom' => 'hall' })
      assert_includes line(far, 'door', 'vault'), "One is kept in a room you haven't been into yet."
    end

    # ------------------------------------------------------------------ badge readers

    test 'badge reader: a role with a cloner gets the copy route; a badge holder is unnamed until met' do
      cloner = { 'inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }], 'playerRole' => 'thief' }
      game = game_for(scenario, state: cloner)
      assert_equal "Badge reader. Your cloner can copy Colm Byrne's badge, and their phone's on the WiFi in the Canteen.",
                   line(game, 'door', 'office')
      unmet = game_for(scenario, state: cloner.merge('encounteredNPCs' => []))
      text = line(unmet, 'door', 'office')
      assert_equal 'Badge reader. Your cloner can copy a badge someone in the Canteen carries.', text
      without = game_for(scenario)
      assert_nothing(without, 'door', 'office')
    end

    test 'badge reader with the badge held is free' do
      badge = { 'id' => 'colm_badge', 'type' => 'keycard', 'name' => 'Colm badge', 'card_id' => 'colm_card' }
      game = game_for(scenario, state: { 'inventory' => [badge] })
      quote = ask(game, 'door', 'office')
      assert_equal 0, quote['cost']
      assert_equal "Looked up this reader. The badge you're carrying opens it. Nothing spent.", quote['line']
    end

    # ------------------------------------------------------------------ keypads

    test 'a keypad with no lockout points at the kind of thing, never which one or where' do
      game = game_for(scenario)
      assert_equal 100, ask(game, 'object', 'safe')['cost']
      text = line(game, 'object', 'safe')
      assert_equal 'Four-digit pad, no lockout. People write these down: check notes and letters.', text
      assert_no_secret(text)
    end

    test 'a keypad whose written copy the player holds: go back over your notes, still charged' do
      letter = { 'id' => 'letter', 'type' => 'notes', 'name' => 'Letter to Maggie',
                 'text' => "Dear Maggie,\nThe safe code is #{CODE} until Friday." }
      game = game_for(scenario, state: { 'inventory' => [letter] })
      quote = ask(game, 'object', 'safe')
      assert_equal({ 'success' => true, 'cost' => 100, 'bought' => false }, quote)
      body = ask(game, 'object', 'safe', buy: true)
      assert_equal true, body['charged']
      assert_equal "Four-digit pad, no lockout. You've already picked up something with this on it. Go back over your notes.",
                   body['line']
      assert_no_secret(body['line'])
    end

    test 'a pad that limits tries never says no lockout; a pad with no written copy is nothing useful' do
      game = game_for(scenario)
      text = line(game, 'object', 'strict_safe')
      assert_equal 'Four-digit pad. People write these down: check notes and letters.', text
      refute_includes text, 'lockout'
      assert_nothing(game, 'object', 'blank_safe')
    end

    test 'a pad that pauses after wrong tries never says no lockout, even with unlimited tries' do
      game = game_for(scenario)
      text = line(game, 'object', 'paused_safe')
      assert_equal 'Four-digit pad. People write these down: check notes and letters.', text
    end

    test 'a password prompt names the kind of thing, never the password or which one' do
      game = game_for(scenario)
      assert_equal 100, ask(game, 'object', 'terminal')['cost']
      text = line(game, 'object', 'terminal')
      assert_equal 'Password prompt, no lockout. People write these down: check books and diaries.', text
      assert_no_secret(text)
    end

    # ------------------------------------------------------------------ role ranking

    test "role ranking: the role's own kit wins over a giver; another role gets the giver" do
      badge_giver = { 'giver' => 'maggie', 'item' => 'keycard', 'how' => 'ask', 'opens' => ['colm_card'] }
      cloner = { 'inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }], 'playerRole' => 'thief' }
      thief = game_for(scenario(givers: [badge_giver]), state: cloner)
      assert_equal "Badge reader. Your cloner can copy Colm Byrne's badge, and their phone's on the WiFi in the Canteen. " \
                   "There's more than one way in.", line(thief, 'door', 'office')
      scholar = game_for(scenario(givers: [badge_giver]))
      assert_equal "Badge reader. A badge on its list opens it. Maggie Lund lends one if asked, and their phone's on the " \
                   'WiFi in the Canteen.', line(scholar, 'door', 'office')
    end

    # ------------------------------------------------------------------ hidden, absent, silenced

    test 'not shown yet, not there, already open and mythosHint false all get the same free answer' do
      game = game_for(scenario(givers: [favour_giver]))
      assert_nothing(game, 'door', 'secret') # beside the unopened archive only
      assert_nothing(game, 'object', 'inner_box') # inside the shut crate
      assert_nothing(game, 'object', 'no_such_thing')
      assert_nothing(game, 'door', 'no_such_room')
      assert_nothing(game, 'object', 'quiet_box')
      assert_nothing(game, 'shelf', 'archive')
      opened = game_for(scenario(givers: [favour_giver]), state: { 'unlockedRooms' => %w[lobby canteen hall archive] })
      assert_nothing(opened, 'door', 'archive')
      assert_nil stored(game)['mythosHints']
    end

    # ------------------------------------------------------------------ guilt

    test 'swapping the guilty person changes no line' do
      giver_colm = { 'giver' => 'colm', 'item' => 'lockpick', 'how' => 'ask' }
      cloner = { 'inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }] }
      lines = %w[maggie colm].map do |guilty|
        data = scenario(givers: [favour_giver, giver_colm])
        data['social']['deduction'] = deduction(guilty: guilty)
        game = game_for(data, state: cloner)
        [%w[door archive], %w[door vault], %w[door office], %w[object safe], %w[object strict_safe]].map do |kind, id|
          [ask(game, kind, id), ask(game, kind, id, buy: true)]
        end
      end
      assert_equal lines[0], lines[1]
    end
  end
end
