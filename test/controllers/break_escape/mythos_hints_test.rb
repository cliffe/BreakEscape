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
      colm = { 'id' => 'colm', 'displayName' => 'Colm Byrne', 'npcType' => 'person', 'rfidCard' => { 'card_id' => 'colm_card' },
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
      assert_equal({ 'success' => true, 'cost' => 0, 'bought' => false, 'line' => NOTHING }, quote)
      bought = ask(game, kind, id, buy: true)
      assert_equal({ 'success' => true, 'line' => NOTHING, 'charged' => false }, bought)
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
      refute_match(/canteen/i, text.to_s) if text.to_s.include?('check what you find')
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
      assert_equal 'Looked up this lock: five pins, and a lock pick set opens it. Maggie Lund offers one to anyone ' \
                   "who does them a favour: their phone is on the Canteen's WiFi list.", text
      assert_no_secret(text)
    end

    test 'favour giver not yet met: unnamed, with the room' do
      game = game_for(scenario(givers: [favour_giver]), state: { 'encounteredNPCs' => [] })
      text = line(game, 'door', 'archive')
      assert_equal 'Looked up this lock: five pins, and a lock pick set opens it. Someone in the Canteen would swap ' \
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
      assert_equal 'Looked up this lock: five pins, and a lock pick set opens it. Maggie Lund had one and is out cold ' \
                   'in the Canteen, with what they carried on the floor.', text
    end

    test 'a departed or hidden giver is dropped, and the next route is named' do
      giver_colm = { 'giver' => 'colm', 'item' => 'lockpick', 'how' => 'ask' }
      gone = game_for(scenario(givers: [favour_giver, giver_colm]), state: { 'npcVisibility' => { 'maggie' => false } })
      text = line(gone, 'door', 'archive')
      assert_includes text, "Colm Byrne lends one if asked: their phone is on the Canteen's WiFi list."
      refute_includes text, 'Maggie'
      both_gone = game_for(scenario(givers: [favour_giver, giver_colm]),
                           state: { 'npcVisibility' => { 'maggie' => false, 'colm' => false } })
      assert_nothing(both_gone, 'door', 'archive')
    end

    test 'an account with nobody behind it is never a giver, named or not, and the next route is told' do
      giver_colm = { 'giver' => 'colm', 'item' => 'lockpick', 'how' => 'ask' }
      [%w[maggie colm], []].each do |met|
        data = scenario(givers: [favour_giver('how' => 'ask'), giver_colm])
        data['rooms']['canteen']['npcs'][0]['accountOnly'] = true
        text = line(game_for(data, state: { 'encounteredNPCs' => met }), 'door', 'archive')
        refute_includes text, 'Maggie'
        assert_includes text, 'Colm Byrne' if met.any?

        alone = scenario(givers: [favour_giver('how' => 'ask')])
        alone['rooms']['canteen']['npcs'][0]['accountOnly'] = true
        assert_nothing(game_for(alone, state: { 'encounteredNPCs' => met }), 'door', 'archive')
      end
    end

    test 'what an account with nobody behind it holds is never told' do
      assert_includes line(game_for(scenario(roles: false)), 'door', 'archive'), 'Maggie Lund'
      data = scenario(roles: false)
      data['rooms']['canteen']['npcs'][0]['accountOnly'] = true
      assert_nothing(game_for(data), 'door', 'archive')
    end

    test 'more than one way in: one route is told; something carried is free and names no one' do
      giver_colm = { 'giver' => 'colm', 'item' => 'lockpick', 'how' => 'ask' }
      game = game_for(scenario(givers: [favour_giver, giver_colm]))
      body = ask(game, 'door', 'archive', buy: true)
      refute body.key?('more')
      assert_equal 2, body['line'].scan(/[.!?](\s|\z)/).length
      held = game_for(scenario(givers: [favour_giver]),
                      state: { 'inventory' => [{ 'id' => 'my_pick', 'type' => 'lockpick', 'name' => 'Lock pick set' }] })
      quote = ask(held, 'door', 'archive')
      assert_equal 0, quote['cost']
      assert_equal "Looked up this lock: the pick set you're carrying opens it.", quote['line']
      assert_nil stored(held)['mythosHints']
    end

    test 'a warded door refuses a pick: only its key, kept in a room the player has reached' do
      game = game_for(scenario(givers: [favour_giver]),
                      state: { 'inventory' => [{ 'id' => 'my_pick', 'type' => 'lockpick', 'name' => 'Lock pick set' }] })
      text = line(game, 'door', 'vault')
      assert_equal 'Looked up this lock: too fine to pick, so it needs its key. One is kept in the Canteen.', text
      far = game_for(scenario, state: { 'unlockedRooms' => %w[lobby hall], 'currentRoom' => 'hall' })
      assert_includes line(far, 'door', 'vault'), "One is kept in a room you haven't been into yet."
    end

    test 'a key behind its own door is never the route: the pick set further off is named instead' do
      data = scenario(roles: false)
      data['rooms']['archive']['objects'] = [{ 'id' => 'spare_archive_key', 'type' => 'key', 'name' => 'Archive key', 'key_id' => 'archive_key' }]
      data['rooms']['canteen']['objects'] << { 'id' => 'kept_pick', 'type' => 'lockpick', 'name' => 'Lock pick set' }
      data['rooms']['canteen']['npcs'] = []
      # From the hall the archive is one room away and the canteen two: the key inside would win on distance
      game = game_for(data, state: { 'currentRoom' => 'hall' })
      body = ask(game, 'door', 'archive', buy: true)
      assert_equal 'Looked up this lock: five pins, and a lock pick set opens it. One is kept in the Canteen.', body['line']
      data['rooms']['canteen']['objects'].pop
      assert_nothing(game_for(data, state: { 'currentRoom' => 'hall' }), 'door', 'archive')
    end

    test "an object's own key inside it, at any depth, is never the route; the pick set is" do
      data = scenario(roles: false)
      crate = data['rooms']['lobby']['objects'].find { |o| o['id'] == 'crate' }
      crate['contents'] << { 'id' => 'crate_key_a', 'type' => 'key', 'name' => 'Crate key', 'key_id' => 'crate_key' }
      crate['contents'][0]['contents'] = [{ 'id' => 'crate_key_b', 'type' => 'key', 'name' => 'Crate key', 'key_id' => 'crate_key' }]
      data['rooms']['canteen']['npcs'] = []
      assert_nothing(game_for(data), 'object', 'crate')
      data['rooms']['canteen']['objects'] << { 'id' => 'kept_pick', 'type' => 'lockpick', 'name' => 'Lock pick set' }
      assert_equal 'Looked up this lock: a plain pin tumbler, and a lock pick set opens it. One is kept in the Canteen.',
                   line(game_for(data), 'object', 'crate')
    end

    test "a person in a room the player has never been into: the room is not named, in the kept route's words" do
      unreached = { 'unlockedRooms' => %w[lobby hall] }
      met = game_for(scenario(givers: [favour_giver]), state: unreached)
      assert_equal 'Looked up this lock: five pins, and a lock pick set opens it. Maggie Lund offers one to anyone ' \
                   "who does them a favour: they're in a room you haven't been into yet.", line(met, 'door', 'archive')
      unmet = game_for(scenario(givers: [favour_giver]), state: unreached.merge('encounteredNPCs' => []))
      assert_equal 'Looked up this lock: five pins, and a lock pick set opens it. Someone in a room you haven\'t been ' \
                   'into yet would swap one for a favour.', line(unmet, 'door', 'archive')
      later = game_for(scenario(givers: [favour_giver('openedBy' => 'maggie_asked')]), state: unreached)
      assert_includes line(later, 'door', 'archive'), "Someone in a room you haven't been into yet may help with that later."
      ko = unreached.merge('room_states' => { 'canteen' => { 'npc_states' => { 'maggie' => { 'isKO' => true } } } })
      out = game_for(scenario(givers: [favour_giver]), state: ko)
      assert_includes line(out, 'door', 'archive'),
                      "is out cold in a room you haven't been into yet, with what they carried on the floor."
      cloner = unreached.merge('inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }],
                               'playerRole' => 'thief')
      badge = game_for(scenario, state: cloner)
      assert_equal 'Looked up this reader: your cloner can copy a badge it accepts. Colm Byrne carries one: ' \
                   "they're in a room you haven't been into yet.", line(badge, 'door', 'office')
      holder = game_for(scenario(roles: false), state: unreached.merge('encounteredNPCs' => []))
      assert_includes line(holder, 'door', 'archive'), "Someone in a room you haven't been into yet carries one."
      [met, unmet, later, out, badge, holder].each { |g| refute_includes line(g, 'door', g == badge ? 'office' : 'archive'), 'Canteen' }
    end

    test 'the exception: a phone on a WiFi the player can already see names the room, even unvisited' do
      data = scenario(givers: [favour_giver])
      cover_with_staff_wifi(data)
      seen = staff_wifi_seen
      text = line(game_for(data, state: seen), 'door', 'archive')
      assert_includes text, "Maggie Lund offers one to anyone who does them a favour: their phone is on the Staff WiFi's list."
      refute_includes text, 'Canteen'
      reached = seen.merge('unlockedRooms' => %w[lobby hall canteen])
      assert_includes line(game_for(data, state: reached), 'door', 'archive'), "their phone is on the Canteen's WiFi list."
      assert_includes line(game_for(data, state: { 'unlockedRooms' => %w[lobby hall] }), 'door', 'archive'),
                      "they're in a room you haven't been into yet."
      data['networks']['staff'].delete('name')
      assert_includes line(game_for(data, state: seen), 'door', 'archive'), "they're in a room you haven't been into yet."
    end

    test 'an unnamed or knocked-out person in an unvisited room on a seen WiFi: the network, never the room' do
      data = scenario(givers: [favour_giver])
      cover_with_staff_wifi(data)
      unmet = line(game_for(data, state: staff_wifi_seen.merge('encounteredNPCs' => [])), 'door', 'archive')
      assert_includes unmet, "Someone whose phone is on the Staff WiFi's list would swap one for a favour."
      ko = staff_wifi_seen.merge('room_states' => { 'canteen' => { 'npc_states' => { 'maggie' => { 'isKO' => true } } } })
      out = line(game_for(data, state: ko), 'door', 'archive')
      assert_includes out, "Maggie Lund had one and is out cold, with what they carried on the floor: their phone is on the Staff WiFi's list."
      [unmet, out].each { |text| refute_includes text, 'Canteen' }
    end

    # One network with an access point in the hall (reached) and one in the canteen
    def cover_with_staff_wifi(data)
      data['networks'] = { 'staff' => { 'name' => 'Staff WiFi', 'wifi' => { 'ssid' => 'STAFF' } } }
      data['rooms']['hall']['objects'] = [{ 'id' => 'hall_ap', 'type' => 'wifi_ap', 'name' => 'Access point', 'wifiAp' => true }]
      %w[hall canteen].each { |room| data['rooms'][room]['network'] = 'staff' }
    end

    def staff_wifi_seen
      { 'unlockedRooms' => %w[lobby hall],
        'footholds' => { 'wifi_staff' => { 'network' => 'staff', 'via' => 'wifi', 'source' => 'ap', 'seq' => 1 } } }
    end

    # ------------------------------------------------------------------ behind the door asked about

    def move_npc(data, npc_id, room_id)
      npc = data['rooms']['canteen']['npcs'].find { |n| n['id'] == npc_id }
      data['rooms']['canteen']['npcs'].delete(npc)
      (data['rooms'][room_id]['npcs'] ||= []) << npc
    end

    test 'a holder behind the door is skipped' do
      data = scenario(roles: false)
      move_npc(data, 'maggie', 'archive')
      assert_nothing(game_for(data), 'door', 'archive')
    end

    test 'a giver behind the door is skipped' do
      data = scenario(givers: [favour_giver])
      move_npc(data, 'maggie', 'archive')
      assert_nothing(game_for(data), 'door', 'archive')
    end

    test 'a holder knocked out behind the door is skipped' do
      ko = { 'room_states' => { 'archive' => { 'npc_states' => { 'maggie' => { 'isKO' => true } } } } }
      assert_nothing(game_for(scenario(roles: false), state: ko), 'door', 'archive')
    end

    test 'a badge holder behind the door is not offered for cloning' do
      data = scenario
      move_npc(data, 'colm', 'office')
      cloner = { 'inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }], 'playerRole' => 'thief' }
      assert_nothing(game_for(data, state: cloner), 'door', 'office')
    end

    test 'a pick set in a room only reached through the door is not the route; the key further off is' do
      data = scenario(roles: false)
      data['rooms']['canteen']['npcs'] = []
      data['rooms']['canteen']['connections']['north'] = 'annex'
      data['rooms']['annex'] = { 'type' => 'room_office', 'name' => 'Annex', 'connections' => { 'south' => 'canteen' },
                                 'objects' => [{ 'id' => 'spare_key', 'type' => 'key', 'name' => 'Archive key', 'key_id' => 'archive_key' }] }
      data['rooms']['secret']['objects'] = [{ 'id' => 'kept_pick', 'type' => 'lockpick', 'name' => 'Lock pick set' }]
      state = { 'currentRoom' => 'hall', 'unlockedRooms' => %w[lobby canteen hall annex] }
      assert_equal 'Looked up this lock: five pins, and its key opens it. One is kept in the Annex.',
                   line(game_for(data, state: state), 'door', 'archive')
      # Standing in the room behind the door, only that room's own contents are behind it
      inside = line(game_for(data, state: state.merge('currentRoom' => 'archive')), 'door', 'archive')
      assert_includes inside, 'a lock pick set opens it.'
    end

    # ------------------------------------------------------------------ badge readers

    test 'badge reader: a role with a cloner gets the copy route; a badge holder is unnamed until met' do
      cloner = { 'inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }], 'playerRole' => 'thief' }
      game = game_for(scenario, state: cloner)
      copy = 'Looked up this reader: your cloner can copy a badge it accepts. '
      assert_equal "#{copy}Colm Byrne carries one: their phone is on the Canteen's WiFi list.", line(game, 'door', 'office')
      unmet = game_for(scenario, state: cloner.merge('encounteredNPCs' => []))
      text = line(unmet, 'door', 'office')
      assert_equal 'Looked up this reader: your cloner can copy a badge it accepts. Someone in the Canteen carries one.', text
      without = game_for(scenario)
      assert_nothing(without, 'door', 'office')
    end

    test 'badge reader with the badge held is free' do
      badge = { 'id' => 'colm_badge', 'type' => 'keycard', 'name' => 'Colm badge', 'card_id' => 'colm_card' }
      game = game_for(scenario, state: { 'inventory' => [badge] })
      quote = ask(game, 'door', 'office')
      assert_equal 0, quote['cost']
      assert_equal "Looked up this reader: the badge you're carrying opens it.", quote['line']
    end

    test "a DESFire badge's copy is offered only where the reader takes a UID-only copy" do
      cloner = { 'inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }], 'playerRole' => 'thief' }
      data = scenario
      colm = data['rooms']['canteen']['npcs'].find { |n| n['id'] == 'colm' }
      colm['rfidCard']['rfid_protocol'] = 'MIFARE_DESFire'
      assert_nothing(game_for(data, state: cloner), 'door', 'office')
      data['rooms']['office']['acceptsUIDOnly'] = true
      assert_equal 'Looked up this reader: your cloner can copy a badge it accepts. Colm Byrne carries one: ' \
                   "their phone is on the Canteen's WiFi list.", line(game_for(data, state: cloner), 'door', 'office')
      colm['cloneable'] = false
      assert_nothing(game_for(data, state: cloner), 'door', 'office')
    end

    test 'a holder with a keycard only in itemsHeld is named, with no copy offered' do
      data = scenario(roles: false)
      data['rooms']['canteen']['npcs'].find { |n| n['id'] == 'colm' }.delete('rfidCard')
      cloner = { 'inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }] }
      assert_equal 'Looked up this reader: it needs a badge it accepts. Colm Byrne carries one: their phone is on the ' \
                   "Canteen's WiFi list.", line(game_for(data, state: cloner), 'door', 'office')
    end

    test 'a revoked badge counts for no badge route: not copied, not given, not kept' do
      revoked = { 'globalVariables' => { 'revoked_card_ids' => ['colm_card'] } }
      cloner = revoked.merge('inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }], 'playerRole' => 'thief')
      badge_giver = { 'giver' => 'maggie', 'item' => 'keycard', 'how' => 'ask', 'opens' => ['colm_card'] }
      assert_nothing(game_for(scenario(givers: [badge_giver]), state: cloner), 'door', 'office')
      assert_nothing(game_for(scenario(givers: [badge_giver]), state: revoked), 'door', 'office')
      data = scenario(roles: false)
      data['rooms']['canteen']['npcs'] = []
      data['rooms']['canteen']['objects'] << { 'id' => 'spare_badge', 'type' => 'keycard', 'name' => 'Spare badge', 'card_id' => 'colm_card' }
      assert_includes line(game_for(data), 'door', 'office'), 'One is kept in the Canteen.'
      assert_nothing(game_for(data, state: revoked), 'door', 'office')
    end

    # ------------------------------------------------------------------ keypads

    test 'a keypad with no limit says so, and points at the kind of thing, never which one or where' do
      game = game_for(scenario)
      assert_equal 100, ask(game, 'object', 'safe')['cost']
      text = line(game, 'object', 'safe')
      assert_equal "Looked up this pad: four digits, and it never locks you out. The code is on a note in a room you've already been into: " \
                   'check what you find.', text
      assert_no_secret(text)
    end

    test 'two kinds of source are named, neither by name or room' do
      data = scenario
      data['rooms']['lobby']['objects'].find { |o| o['id'] == 'safe' }['codeFoundIn'] = %w[letter diary]
      assert_includes line(game_for(data), 'object', 'safe'), "The code is on a book or a note in a room you've already been into"
    end

    test 'a keypad whose written copy the player holds: go back over your notes, still charged' do
      letter = { 'id' => 'letter', 'type' => 'notes', 'name' => 'Letter to Maggie',
                 'text' => "Dear Maggie,\nThe safe code is #{CODE} until Friday." }
      game = game_for(scenario, state: { 'inventory' => [letter] })
      quote = ask(game, 'object', 'safe')
      assert_equal({ 'success' => true, 'cost' => 100, 'bought' => false }, quote)
      body = ask(game, 'object', 'safe', buy: true)
      assert_equal true, body['charged']
      assert_equal "Looked up this pad: four digits, and it never locks you out. You've already picked up something with " \
                   'it on: go back over your notes.', body['line']
      assert_no_secret(body['line'])
    end

    test "a pad that limits tries gives the pad's own count, and a pin cracker lifts it" do
      game = game_for(scenario)
      text = line(game, 'object', 'strict_safe')
      assert text.start_with?('Looked up this pad: four digits, and five tries each time you open it. '), text
      refute_includes text, 'locks'
      cracker = { 'id' => 'my_cracker', 'type' => 'pin-cracker', 'name' => 'Cracker' }
      held = game_for(scenario, state: { 'inventory' => [cracker] })
      assert_includes line(held, 'object', 'strict_safe'), 'and it never locks you out.'
    end

    test 'a password prompt says three tries, or that it pauses, and nothing where the settings are unclear' do
      data = scenario
      terminal = data['rooms']['lobby']['objects'].find { |o| o['id'] == 'terminal' }
      terminal.delete('maxAttempts')
      assert line(game_for(data), 'object', 'terminal').start_with?('Looked up this prompt: three tries each time you open it. ')
      terminal['lockoutSeconds'] = 30
      assert line(game_for(data), 'object', 'terminal').start_with?('Looked up this prompt: it pauses after three wrong tries. ')
      terminal['maxAttempts'] = '3'
      assert line(game_for(data), 'object', 'terminal').start_with?('Looked up this prompt: a password prompt. ')
      data['unlimitedTries'] = true
      terminal.delete('maxAttempts')
      terminal.delete('lockoutSeconds')
      assert line(game_for(data), 'object', 'terminal').start_with?('Looked up this prompt: it never locks you out. ')
    end

    test 'a pad or password with no known source is free, and only says Mythos cannot tell' do
      data = scenario
      data['rooms']['lobby']['objects'] << { 'id' => 'bare_terminal', 'type' => 'safe', 'name' => 'Bare terminal', 'locked' => true,
                                             'lockType' => 'password', 'requires' => 'hunter2' }
      game = game_for(data)
      expected = 'Looked up this pad: four digits, and five tries each time you open it. ' \
                 "I can't tell where the code is kept."
      assert_equal({ 'success' => true, 'cost' => 0, 'bought' => false, 'line' => expected },
                   ask(game, 'object', 'blank_safe'))
      assert_equal({ 'success' => true, 'line' => expected, 'charged' => false },
                   ask(game, 'object', 'blank_safe', buy: true))
      assert_equal "Looked up this prompt: three tries each time you open it. I can't tell where the password is kept.",
                   line(game, 'object', 'bare_terminal')
      assert_nil stored(game)['mythosHints']
    end

    test 'a PIN pad with a lockout setting it does not use says nothing about tries' do
      game = game_for(scenario)
      text = line(game, 'object', 'paused_safe')
      assert_equal "Looked up this pad: four digits. The code is on a note in a room you've already been into: check what you find.", text
    end

    test 'a code hint says roughly where: a room not yet entered, someone carrying it, or the easiest of several' do
      unreached = { 'unlockedRooms' => %w[lobby hall] }
      assert_includes line(game_for(scenario, state: unreached), 'object', 'safe'),
                      "The code is on a note in a room you haven't been into yet: check what you find."

      carried = scenario(roles: false)
      note = carried['rooms']['canteen']['objects'].find { |o| o['id'] == 'letter' }
      carried['rooms']['canteen']['objects'].delete(note)
      carried['rooms']['canteen']['npcs'].first['itemsHeld'] << note
      text = line(game_for(carried), 'object', 'safe')
      assert_includes text, 'The code is on a note that someone carries: check what you find.'
      refute_includes text, 'Maggie'

      two = scenario
      two['rooms']['lobby']['objects'].find { |o| o['id'] == 'safe' }['codeFoundIn'] = %w[letter far]
      two['rooms']['archive']['objects'] = [{ 'id' => 'far', 'type' => 'book', 'name' => 'Ledger' }]
      assert_includes line(game_for(two), 'object', 'safe'), "is on a note in a room you've already been into"
    end

    test 'with roles, a note listed on a person is never said to be carried' do
      data = scenario
      note = data['rooms']['canteen']['objects'].find { |o| o['id'] == 'letter' }
      data['rooms']['canteen']['objects'].delete(note)
      data['rooms']['canteen']['npcs'].first['itemsHeld'] << note
      assert_includes line(game_for(data), 'object', 'safe'), 'The code is on a note somewhere: check what you find.'
      note['type'] = 'text_file' # neither the kind nor the place is known: free
      quote = ask(game_for(data), 'object', 'safe')
      assert_equal 0, quote['cost']
      assert_includes quote['line'], "I can't tell where the code is kept."
    end

    test 'a code written only behind its own lock is not pointed at' do
      data = scenario
      safe = data['rooms']['lobby']['objects'].find { |o| o['id'] == 'safe' }
      safe['codeFoundIn'] = ['inside']
      safe['contents'] = [{ 'id' => 'inside', 'type' => 'notes', 'name' => 'Slip' }]
      assert_equal 0, ask(game_for(data), 'object', 'safe')['cost']
    end

    test "a door's code carried by someone behind it is not pointed at; one further off, or in hand, is" do
      data = scenario(roles: false)
      data['rooms']['archive'].merge!('lockType' => 'pin', 'requires' => CODE, 'pinLength' => 4, 'codeFoundIn' => %w[slip])
      data['rooms']['canteen']['npcs'].first['itemsHeld'] << { 'id' => 'slip', 'type' => 'notes', 'name' => 'Slip' }
      assert_includes line(game_for(data), 'door', 'archive'), 'The code is on a note that someone carries'

      ko = { 'room_states' => { 'archive' => { 'npc_states' => { 'maggie' => { 'isKO' => true } } } } }
      assert_equal 0, ask(game_for(data, state: ko), 'door', 'archive')['cost']
      move_npc(data, 'maggie', 'archive')
      assert_equal 0, ask(game_for(data), 'door', 'archive')['cost']

      data['rooms']['archive']['codeFoundIn'] = %w[slip far]
      data['rooms']['canteen']['connections']['north'] = 'annex'
      data['rooms']['annex'] = { 'type' => 'room_office', 'name' => 'Annex', 'connections' => { 'south' => 'canteen' },
                                 'objects' => [{ 'id' => 'far', 'type' => 'book', 'name' => 'Ledger' }] }
      assert_includes line(game_for(data), 'door', 'archive'), "The code is on a book in a room you haven't been into yet"

      held = { 'inventory' => [{ 'id' => 'slip', 'type' => 'notes', 'name' => 'Slip' }] }
      assert_includes line(game_for(data, state: held), 'door', 'archive'), "You've already picked up something with it on"
    end

    test 'a password prompt names the kind of thing, never the password or which one' do
      game = game_for(scenario)
      assert_equal 100, ask(game, 'object', 'terminal')['cost']
      text = line(game, 'object', 'terminal')
      assert_equal "Looked up this prompt: it never locks you out. The password is on a book in a room you've already been into: " \
                   'check what you find.', text
      assert_no_secret(text)
    end

    # ------------------------------------------------------------------ role ranking

    test "role ranking: the role's own kit wins over a giver; another role gets the giver" do
      badge_giver = { 'giver' => 'maggie', 'item' => 'keycard', 'how' => 'ask', 'opens' => ['colm_card'] }
      cloner = { 'inventory' => [{ 'id' => 'my_cloner', 'type' => 'rfid_cloner', 'name' => 'Cloner' }], 'playerRole' => 'thief' }
      thief = game_for(scenario(givers: [badge_giver]), state: cloner)
      assert_equal 'Looked up this reader: your cloner can copy a badge it accepts. Colm Byrne carries one: ' \
                   "their phone is on the Canteen's WiFi list.", line(thief, 'door', 'office')
      scholar = game_for(scenario(givers: [badge_giver]))
      assert_equal 'Looked up this reader: it needs a badge it accepts. Maggie Lund lends one if asked: their phone is ' \
                   "on the Canteen's WiFi list.", line(scholar, 'door', 'office')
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
