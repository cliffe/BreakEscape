# frozen_string_literal: true

require 'test_helper'
require 'open3'

# R'lyeh: the camera recorder can be reached from the laptop, the bridge PC only from its keyboard, and the door log
# shows one picked person. Each clue has its intended route and one mistake closes no clue off. Ids, sign-ins and words
# are read from the rendered game at runtime; failure messages name ids only, never a value.
module BreakEscape
  class Eh04LaptopRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = Engine.root.join('scenarios/eh04_rlyeh/scenario.json.erb')
    NPC_MANAGER = Engine.root.join('public/break_escape/js/systems/npc-manager.js')
    RECORDER = 'camera_recorder.admin.maker_login'
    WATCH = 'camera_recorder.admin.watch_login'

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      @fired = []
      @messages = []
    end

    # ---- the rendered game --------------------------------------------------------------------------------------

    # A fresh dealt game standing by the access point, with the start items, every technique card (some are in one role's
    # kit or found in a room; the roles test covers who gets which) and any other items named in `holding`.
    def new_game(holding: [])
      room = access_point[:room]
      held = (Array(@data['startItemsInInventory']) + cards + holding).uniq { |item| item['id'] || item }
      state = { 'currentRoom' => room, 'unlockedRooms' => path_to(room), 'encounteredNPCs' => [], 'globalVariables' => {},
                'inventory' => held.map(&:deep_dup) }
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: @player, scenario: @data.deep_dup,
                                player_state: state)
      game.reload.deal_topic_clues!(seed: 1)
      game.save!
      game
    end

    def path_to(room)
      prev = { @data['startRoom'] => nil }
      queue = [@data['startRoom']]
      until queue.empty?
        here = queue.shift
        (@data.dig('rooms', here, 'connections') || {}).values.flatten.each do |nxt|
          next if prev.key?(nxt)

          prev[nxt] = here
          queue << nxt
        end
      end
      path = []
      at = room
      while at
        path.unshift(at)
        at = prev[at]
      end
      path
    end

    def walk_to!(game, room)
      game.reload
      game.player_state['unlockedRooms'] |= path_to(room)
      game.player_state['currentRoom'] = room
      game.save!
    end

    # [room id, object] for an object anywhere, inside containers too.
    def placed_object(id)
      @data['rooms'].each do |room_id, room|
        queue = Array(room['objects']).dup
        until queue.empty?
          obj = queue.shift
          return [room_id, obj] if obj['id'] == id

          queue.concat(Array(obj['contents']))
        end
      end
      flunk("no object #{id}")
    end

    def room_of(id)
      placed_object(id).first
    end

    def host(pc_id)
      NetworkModel.hosts_on_all(@data).find { |h| h[:id] == pc_id } || flunk("no host #{pc_id}")
    end

    def access_point(pc_id = 'bridge_pc')
      network = host(pc_id)[:network]
      AccessIdentities.room_objects(@data).find do |e|
        e[:object]['wifiAp'] == true && NetworkModel.network_of(e[:object], @data['rooms'][e[:room]]) == network
      end || flunk('no access point')
    end

    def npc(id)
      Game.scenario_room_npcs(@data).find { |n| n['id'] == id } || flunk("no npc #{id}")
    end

    # ---- technique cards and the handler's rows -----------------------------------------------------------------

    def cards
      NetworkModel.technique_items(@data).map { |t| t[:item] }
    end

    def fits?(card, finding)
      pc_id, service_name, weakness_id = finding.split('.')
      svc = host(pc_id)[:services].find { |s| s['name'] == service_name }
      weakness = svc['weaknesses'].find { |w| w['id'] == weakness_id }
      NetworkModel.technique_matches?(NetworkModel.techniques(@data)[card['technique_card']], svc, weakness)
    end

    def card(technique, finding)
      found = cards.find { |c| c['technique_card'] == technique } || flunk("no #{technique} card")
      assert fits?(found, finding), "#{technique} does not fit #{finding}"
      found
    end

    def wrong_cards(finding)
      held = Array(@data['startItemsInInventory']).map { |i| i['id'] }
      wrong = cards.select { |c| held.include?(c['id']) && !fits?(c, finding) }
      assert_operator wrong.length, :>=, 2, "#{finding}: two wrong cards held"
      wrong
    end

    def mappings(finding)
      Game.scenario_room_npcs(@data).flat_map { |n| Array(n['eventMappings']) }
          .select { |m| m['eventPattern'] == "network_technique_refused:#{finding}" }
    end

    # The browser's own condition reader, so the rows are judged as they are in play.
    def condition?(condition, event, globals)
      script = <<~JS
        const [mod, cond, event, globals] = process.argv.slice(1);
        globalThis.window = { gameState: { globalVariables: JSON.parse(globals) } };
        const { safeEvaluateCondition } = await import(mod);
        process.stdout.write('RESULT=' + !!safeEvaluateCondition(cond, JSON.parse(event)));
        process.exit(0);
      JS
      out, _err, status = Open3.capture3('node', '--input-type=module', '-e', script, "file://#{NPC_MANAGER}",
                                         condition, event.to_json, globals.to_json)
      assert status.success?, 'node could not read the condition'
      out[/RESULT=(true|false)\z/, 1] == 'true'
    end

    # What the browser does with a refusal: each row in order, once only, its globals stored for the next row.
    def handler_hears!(game, finding, reason)
      mappings(finding).each_with_index do |row, i|
        key = [game.id, finding, i]
        next if row['onceOnly'] && @fired.include?(key)

        globals = game.reload.player_state['globalVariables']
        next unless condition?(row['condition'], { 'findingId' => finding, 'reason' => reason }, globals)

        @fired << key
        game.player_state['globalVariables'] = globals.merge(row['setGlobal'] || {})
        game.save!
        @messages << row.dig('sendTimedMessage', 'message')
      end
    end

    # ---- the laptop ---------------------------------------------------------------------------------------------

    def reach_findings!(game, pc_id, box: access_point)
      game.reload
      assert_equal :ok, game.join_network!(box[:object]['id'])[:status], 'join'
      network = host(pc_id)[:network]
      foothold = game.wifi_foothold_id(network)
      game.scan_network!(foothold, network)
      game.scan_host!(foothold, pc_id)
      host(pc_id)[:services].each { |s| game.check_service!(foothold, pc_id, s['name']) }
      game.save!
      foothold
    end

    def confirm!(game, foothold, finding)
      game.reload
      assert_equal :ok, game.confirm_finding!(foothold, finding)[:status], "#{finding}: confirm"
      game.save!
    end

    def use_card(game, foothold, finding, card)
      post network_technique_game_url(game), params: { foothold: foothold, finding_id: finding, item_id: card['id'] },
                                             as: :json
      body = response.parsed_body
      handler_hears!(game, finding, body['reason']) if body['reason']
      body
    end

    def assert_wrong(game, foothold, finding, card)
      body = use_card(game, foothold, finding, card)
      assert_equal false, body['success'], "#{finding} with #{card['id']}"
      assert body['reason'].to_s.start_with?('wrong_'), "#{finding} with #{card['id']}: not refused as wrong"
    end

    def assert_session(game, pc_id, message)
      assert_not_nil game.reload.send(:session_access, pc_id), "#{pc_id}: no session #{message}"
    end

    # ---- logs, notes, keyboards ---------------------------------------------------------------------------------

    # Over the laptop the browser names the Wi-Fi foothold; at a keyboard it names no route.
    def read_log(game, object_id, foothold: nil)
      get "/break_escape/games/#{game.id}/log_rows", params: { object_id: object_id, foothold: foothold }.compact
      response.status == 200 ? response.parsed_body['rows'] : nil
    end

    # A file copied off the recorder's desktop, as the browser sends it.
    def take_upload_note(game)
      _, note = placed_object('recorder_upload_note')
      post inventory_game_url(game), params: { action_type: 'add', item: note.slice('type', 'id', 'name'),
                                               source_pc_id: 'camera_recorder', transfer: 'copy' }, as: :json
      response.status == 200 && response.parsed_body['success'] != false
    end

    def holds?(game, item_id)
      game.reload.player_state['inventory'].any? { |i| i['id'] == item_id }
    end

    # What follows the last colon on a note's last line.
    def value_of(text)
      text.to_s.lines.last.to_s.split(':', 2).last.to_s.strip
    end

    # The captain hands over the bridge login note; its value is what the player then types.
    def password_from_captain(game)
      room = @data['rooms'].find { |_, r| Array(r['npcs']).any? { |n| n['id'] == 'captain' } }.first
      walk_to!(game, room)
      game.player_state['encounteredNPCs'] |= ['captain']
      game.save!
      item = npc('captain')['itemsHeld'].find { |i| i['id'] == 'bridge_login_note' }
      post inventory_game_url(game), params: { action_type: 'add', source_npc_id: 'captain',
                                               item: item.slice('type', 'id', 'name') }, as: :json
      assert_equal 200, response.status, 'bridge_login_note: the give was refused'
      held = game.reload.player_state['inventory'].find { |i| i['id'] == 'bridge_login_note' }
      assert held, 'bridge_login_note: not held'
      get scenario_game_url(game)
      words = response.parsed_body['playerInventory'].find { |i| i['id'] == 'bridge_login_note' }.to_h['text']
      assert words.present?, 'bridge_login_note: no words'
      value_of(words)
    end

    def keyboard_sign_in!(game, pc_id, password)
      walk_to!(game, room_of(pc_id))
      username = npc(host(pc_id)[:object].dig('access', 'people').first).dig('creds', 'username')
      post login_game_url(game), params: { pc_id: pc_id, username: username, password: password }, as: :json
      assert_equal true, response.parsed_body['success'], "#{pc_id}: keyboard sign-in"
    end

    def unlock_engine_reader!(game)
      walk_to!(game, room_of('engine_door_log'))
      # The game's own copy holds the login in force.
      pc = AccessIdentities.room_objects(game.reload.scenario_data).map { |e| e[:object] }
                           .find { |o| o['id'] == 'engine_controller' } || flunk('no engine_controller')
      assert Array(pc['contents']).any? { |c| c['id'] == 'engine_door_log' }, 'engine_controller holds no door log'
      post unlock_game_url(game), params: { targetType: 'object', targetId: pc['id'], method: pc['lockType'],
                                            attempt: pc['requires'] }, as: :json
      assert_equal true, response.parsed_body['success'], "#{pc['id']}: unlock"
    end

    # ---- the camera recorder ------------------------------------------------------------------------------------

    test 'the recorder warns on a wrong technique, stays open, and opens by default_logins' do
      game = new_game
      fitting = card('default_logins', RECORDER)
      foothold = reach_findings!(game, 'camera_recorder')
      confirm!(game, foothold, RECORDER)
      assert_nil read_log(game, 'recorder_stills', foothold: foothold), 'the stills were served before any session'
      assert_not take_upload_note(game), 'the upload note was given before any session'

      first, second = wrong_cards(RECORDER)
      assert_wrong(game, foothold, RECORDER, first)
      assert_equal 1, @messages.length, 'the recorder warning'
      assert_wrong(game, foothold, RECORDER, second)
      assert_empty game.reload.player_state['globalVariables'].select { |k, v| k.start_with?('lap_') && v },
                   'a wrong technique on the recorder set a laptop global'

      assert_equal true, use_card(game, foothold, RECORDER, fitting)['success'], 'default_logins after two mistakes'
      assert_session(game, 'camera_recorder', 'after default_logins')
      assert read_log(game, 'recorder_stills', foothold: foothold).present?, 'recorder_stills: no rows with a session'
      assert take_upload_note(game), 'recorder_upload_note: refused with a session'
      assert holds?(game, 'recorder_upload_note'), 'recorder_upload_note: not held'
    end

    # ---- the recorder's second login, and the bridge PC ---------------------------------------------------------

    def with_upload_note(game)
      foothold = reach_findings!(game, 'camera_recorder')
      confirm!(game, foothold, RECORDER)
      assert_equal true, use_card(game, foothold, RECORDER, card('default_logins', RECORDER))['success'], 'recorder'
      assert take_upload_note(game), 'recorder_upload_note: refused'
    end

    test "the recorder's watch login opens by shared_accounts, and the upload note names the account" do
      game = new_game
      fitting = card('shared_accounts', WATCH)
      foothold = reach_findings!(game, 'camera_recorder')
      confirm!(game, foothold, WATCH)

      with_upload_note(game)
      _, note = placed_object('recorder_upload_note')
      assert value_of(note['text']) == npc('solheim').dig('creds', 'username'),
             'recorder_upload_note does not name the bridge PC account'
      assert_equal true, use_card(game, foothold, WATCH, fitting)['success'], 'shared_accounts with the note'
      assert_session(game, 'camera_recorder', 'by shared_accounts')
      assert read_log(game, 'recorder_stills', foothold: foothold).present?, 'recorder_stills: no rows with a session'
    end

    test "two wrong techniques on the recorder's watch login only warn, and the bridge PC's keyboard signs in" do
      assert_empty host('bridge_pc')[:services].to_a.flat_map { |s| Array(s['weaknesses']) },
                   'a technique card can open the bridge PC'
      game = new_game
      with_upload_note(game)
      foothold = reach_findings!(game, 'camera_recorder')
      confirm!(game, foothold, WATCH)
      first, second = wrong_cards(WATCH)

      assert_wrong(game, foothold, WATCH, first)
      globals = game.reload.player_state['globalVariables']
      warned = mappings(WATCH).flat_map { |m| Array(m['setGlobal']&.keys) }.grep(/_warned\z/).uniq
      assert_not_empty warned, 'no row sets a warning'
      assert warned.any? { |k| globals[k] == true }, 'first mistake: no warning'
      assert_equal 1, @messages.length, 'first mistake: one message'

      assert_wrong(game, foothold, WATCH, second)
      assert_empty game.reload.player_state['globalVariables'].select { |k, v| k.end_with?('_shut') && v },
                   'second mistake shut something'
      assert_equal 2, @messages.length, 'second mistake: one more message'
      assert_equal true, use_card(game, foothold, WATCH, card('shared_accounts', WATCH))['success'],
                   'shared_accounts after two mistakes'
      assert_session(game, 'camera_recorder', 'after two mistakes')

      game = Game.find(game.id)
      keyboard_sign_in!(game, 'bridge_pc', password_from_captain(game))
      walk_to!(game, room_of('bridge_pc'))
      assert read_log(game, 'bridge_door_log').present?, 'bridge_door_log: no rows after the keyboard sign-in'
    end

    # ---- Jun's radio tablet --------------------------------------------------------------------------------------

    TABLET = 'ito_tablet.screen.open_screen'

    test "wrong techniques on Jun's tablet only warn and never close it; no_password then opens it" do
      svc = host('ito_tablet')[:services].find { |s| s['name'] == 'screen' }
      assert_nil svc['weaknesses'].find { |w| w['id'] == 'open_screen' }['fixedIf'], 'the tablet has a fixedIf'
      assert mappings(TABLET).none? { |m| Array(m['setGlobal']&.keys).any? { |k| k.end_with?('_shut') } },
             'a tablet row sets a _shut global'
      game = new_game
      fitting = card('no_password', TABLET)
      foothold = reach_findings!(game, 'ito_tablet')
      confirm!(game, foothold, TABLET)
      first, second = wrong_cards(TABLET)
      [first, second, first].each { |c| assert_wrong(game, foothold, TABLET, c) }
      assert_equal 2, @messages.compact.length, 'the tablet warnings'
      assert_empty game.reload.player_state['globalVariables'].select { |k, v| k.end_with?('_shut') && v },
                   'a wrong technique on the tablet shut something'
      assert_equal true, use_card(game, foothold, TABLET, fitting)['success'], 'no_password after three mistakes'
      assert_session(game, 'ito_tablet', 'after no_password')
    end

    # ---- Bell's survey laptop -----------------------------------------------------------------------------------

    SURVEY = 'bell_laptop.remote.old_remote'

    test 'every hackable PC in the mission has a case here' do
      hackable = NetworkModel.hosts_on_all(@data).flat_map do |h|
        h[:services].to_a.flat_map do |s|
          Array(s['weaknesses']).map { |w| NetworkModel.finding_id(h[:id], s['name'], w['id']) }
        end
      end
      assert_equal ([RECORDER, WATCH, TABLET, SURVEY] + LOGGER.keys).sort, hackable.sort
    end

    # ---- the camp's mast logger ---------------------------------------------------------------------------------

    LOGGER = { 'mast_logger.admin.maker_login' => 'default_logins',
               'mast_logger.admin.old_admin' => 'missing_updates' }.freeze

    test 'the mast logger opens from the camp Wi-Fi by either technique, and still does after one mistake' do
      box = access_point('mast_logger')
      LOGGER.each do |finding, technique|
        fitting = card(technique, finding)
        [0, 1].each do |mistakes|
          game = new_game(holding: [fitting])
          walk_to!(game, box[:room])
          foothold = reach_findings!(game, 'mast_logger', box: box)
          confirm!(game, foothold, finding)
          wrong_cards(finding).first(mistakes).each { |c| assert_wrong(game, foothold, finding, c) }
          body = use_card(game, foothold, finding, fitting)
          assert_equal true, body['success'], "#{finding} after #{mistakes} mistakes: #{body['reason']}"
          assert_session(game, 'mast_logger', "#{finding} after #{mistakes} mistakes")
        end
      end
    end

    test 'the survey laptop opens by its fitting technique, and still does after one mistake' do
      fitting = card('missing_updates', SURVEY)
      [0, 1].each do |mistakes|
        game = new_game(holding: [fitting])
        foothold = reach_findings!(game, 'bell_laptop')
        confirm!(game, foothold, SURVEY)
        wrong_cards(SURVEY).first(mistakes).each { |c| assert_wrong(game, foothold, SURVEY, c) }
        body = use_card(game, foothold, SURVEY, fitting)
        assert_equal true, body['success'], "after #{mistakes} mistakes: #{body['reason']}"
        assert_session(game, 'bell_laptop', "after #{mistakes} mistakes")
      end
    end

    test 'two mistakes leave the survey laptop route open, and its keyboard still names the owner and signs in' do
      fitting = card('missing_updates', SURVEY)
      game = new_game(holding: [fitting])
      foothold = reach_findings!(game, 'bell_laptop')
      confirm!(game, foothold, SURVEY)
      wrong_cards(SURVEY).first(2).each { |c| assert_wrong(game, foothold, SURVEY, c) }
      assert_empty game.reload.player_state['globalVariables'].select { |k, v| k.end_with?('_shut') && v },
                   'two mistakes shut something'
      assert_equal 2, @messages.compact.length, 'the survey laptop warnings'
      body = use_card(game, foothold, SURVEY, fitting)
      assert_equal true, body['success'], "the fitting card after two mistakes: #{body['reason']}"
      assert_session(game, 'bell_laptop', 'after two mistakes')

      game = Game.find(game.id)
      walk_to!(game, room_of('bell_laptop'))
      owner = npc(host('bell_laptop')[:object].dig('access', 'people').first)
      assert_empty Array(game.reload.player_state['encounteredNPCs']), 'nobody met yet'
      get login_accounts_game_url(game), params: { pc_id: 'bell_laptop' }
      assert_response :success
      names = Array(response.parsed_body['loginAccounts']).map { |tile| tile['displayName'] }
      assert_includes names, owner['displayName'], 'owner tile'
      assert_not response.body.include?(owner.dig('creds', 'password').to_json[1..-2]), 'password in login_accounts'
      keyboard_sign_in!(game, 'bell_laptop', owner.dig('creds', 'password'))
    end

    # ---- the door log -------------------------------------------------------------------------------------------

    def suspects
      @data.dig('social', 'deduction', 'suspects')
    end

    # Nothing of any door log row but `open`'s (nil: none) is in the raw body.
    def assert_door_sealed(game, open: nil, where: '')
      tc = game.reload.scenario_data.dig('social', 'deduction', 'topicClues')
      reader = tc['readers']['door_log']
      secrets = suspects.to_h do |s|
        clue = tc.dig('dealt', 'tiles', s, 'location', reader['index'])
        entry = tc.dig('clues', clue)
        [s, ["Mon #{reader.dig('rowVars', s, 'time')}", reader['words'][clue] || reader['notSeen'], entry['x'],
             entry['text'], clue, TopicClues.cell_id(s, 'location', reader['index'])].compact]
      end
      shown = open ? secrets[open] : []
      every_word = reader['words'].values.compact + [reader['notSeen']]
      leaked = (suspects - [open]).select { |s| (secrets[s] - shown).any? { |w| response.body.include?(w) } }
      assert leaked.empty?, "#{where}: the door log sends the location of #{leaked.join(', ')}"
      assert (every_word - shown).none? { |w| response.body.include?(w) }, "#{where}: unpicked door words sent"
    end

    def assert_one_row(game, object_id, who, where)
      walk_to!(game, room_of(object_id))
      rows = read_log(game, object_id)
      assert rows, "#{where}: #{object_id} not served"
      assert_door_sealed(game, open: who, where: "#{where} #{object_id}")
      assert_equal suspects, rows.map { |r| r['suspect'] }, "#{where} #{object_id}: one row each"
      assert_equal [who].compact, rows.select { |r| r['opened'] }.map { |r| r['suspect'] }, "#{where} #{object_id}: opened"
      assert rows.reject { |r| r['opened'] }.all? { |r| r['sealed'] == true && !r.key?('note') && !r.key?('at') },
             "#{where} #{object_id}: sealed rows carry more than a name"
    end

    def pick(game, object_id, who)
      walk_to!(game, room_of(object_id))
      post deduction_log_pick_game_url(game), params: { reader: object_id, suspect: who }, as: :json
      assert_equal 200, response.status, "pick at #{object_id}"
      assert_equal true, response.parsed_body['found'], "pick at #{object_id}: nothing found"
    end

    test 'the door log shows one picked person at both terminals, and the pick holds after a reload' do
      [%w[bridge_door_log engine_door_log], %w[engine_door_log bridge_door_log]].each do |here, there|
        game = new_game
        assert_nil read_log(game, here), "#{here} served before its PC was opened"
        keyboard_sign_in!(game, 'bridge_pc', password_from_captain(game))
        unlock_engine_reader!(game)

        assert_one_row(game, here, nil, 'before the pick')
        assert_one_row(game, there, nil, 'before the pick')
        who, other = suspects
        pick(game, here, who)
        assert_door_sealed(game, open: who, where: "pick at #{here}")
        assert_one_row(game, here, who, 'after the pick')
        assert_one_row(game, there, who, 'after the pick')

        game = Game.find(game.id)
        get scenario_game_url(game)
        assert_response :success
        assert_one_row(game, there, who, 'after a reload')
        pick(game, there, other)
        assert_door_sealed(game, open: who, where: "second pick at #{there}")
        assert_one_row(game, here, who, 'after a second pick')
      end
    end
  end
end
