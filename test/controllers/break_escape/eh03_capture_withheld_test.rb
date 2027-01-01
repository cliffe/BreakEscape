require 'test_helper'

# The mess PC keylogger's catch is read in the capture log: what it caught must not reach the browser with the page or any
# room data, only once a keylogger is on the lead, and it must still be there after a reload.
# Failures say where the value was found, never the value, and no response body is printed.
module BreakEscape
  class Eh03CaptureWithheldTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh03_dead_reckoning/scenario.json.erb', __dir__)

    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      )
      rooms = @game.scenario_data['rooms'].keys
      @game.update!(player_state: @game.player_state.merge('currentRoom' => 'mess', 'unlockedRooms' => rooms))
      @caught = npc_entry('beatrix').last.dig('creds', 'password').to_s
      assert @caught.length >= 6, 'the capture has no usable value to look for'
    end

    def add(item)
      post inventory_game_url(@game), params: { action_type: 'add', item: item }, as: :json
      assert_equal 200, response.status, "claiming #{item[:id]} was refused"
    end

    def shown_in(url, value = @caught)
      get url
      follow_redirect! if response.redirect?
      refute request.path.end_with?('/role'), 'landed on the role page, not the game'
      assert_equal 200, response.status, 'a page or data request failed'
      response.body.include?(value)
    end

    def leaking_rooms(value = @caught)
      @game.scenario_data['rooms'].keys.count { |id| shown_in(room_game_url(@game, room_id: id), value) }
    end

    test 'nobody\'s conversation script carries the value' do
      everyone = @game.scenario_data['rooms'].values.flat_map { |room| room['npcs'] || [] } + Array(@game.scenario_data['npcs'])
      npcs = everyone.select { |n| n['storyPath'] }
      assert npcs.size >= 7, 'too few conversations were found to check'
      told = npcs.map { |n| n['id'] }.select { |id| shown_in(ink_game_url(@game, npc: id)) }
      assert_empty told, 'these conversations carry the value'
    end

    # Clue slice 2: the captain's note and card sleeve carry the ship login, which is no longer the mess PC's sign-in.
    test 'the captain\'s note and card show their words only once they are given' do
      held = @game.scenario_data['rooms']['captain_cabin']['npcs'].find { |n| n['id'] == 'captain' }['itemsHeld']
      ship = held.find { |i| i['id'] == 'captain_login' }['text'].split(':', 2).last.strip
      assert ship.length >= 6, 'the captain\'s note has no usable value to look for'
      refute shown_in(scenario_game_url(@game), ship), 'the ship login is in the first scenario data'
      %w[captain_login master_card].each do |id|
        item = held.find { |i| i['id'] == id }
        # Posted as the page posts it, and twice: a player whose first answer was lost asks again.
        2.times do |again|
          post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: 'captain',
                                                    item: { type: item['type'], id: id, name: item['name'] } }, as: :json
          assert_equal 200, response.status, "the captain's #{id} was refused (try #{again + 1})"
          assert response.body.include?(ship), "the give of #{id} brought no words (try #{again + 1})"
        end
      end
      assert_equal 0, leaking_rooms(ship), 'the value is in the room data of this many rooms after the give'
      shown_in(scenario_game_url(@game), ship)
      worded = response.parsed_body['playerInventory'].select { |i| i.to_json.include?(ship) }.map { |i| i['id'] }
      assert_equal %w[captain_login master_card], worded.sort, 'a given item has no words after a reload'
    end

    test 'before a keylogger is on the lead the value is in no page or room, and the capture is refused' do
      refute shown_in(game_url(@game)), 'the value is in the game page'
      refute shown_in(scenario_game_url(@game)), 'the value is in the first scenario data'
      assert_equal 0, leaking_rooms, 'the value is in the room data of this many rooms'
      refute shown_in(capture_secrets_game_url(@game)), 'the capture was served with nothing on the lead'

      # The page claiming a catch is not enough.
      put sync_state_game_url(@game), params: { globalVariables: { 's_mess_pc_captured' => true } }, as: :json
      assert_equal 200, response.status, 'the sync was refused'
      refute shown_in(capture_secrets_game_url(@game)), 'a claimed catch was served with nothing on the lead'
      claim_catch!
      refute shown_in(capture_secrets_game_url(@game)), 'a recorded catch was served with nothing on the lead'
    end

    test 'the capture is readable after a real catch, and again after a reload' do
      keylogger_game!
      refute shown_in(capture_secrets_game_url(@game)), 'the capture was served with the keylogger still in the bag'
      fit_keylogger!
      claim_catch!
      assert shown_in(capture_secrets_game_url(@game)), 'a real catch cannot be read'

      assert_equal 0, leaking_rooms, 'the value is in the room data of this many rooms after the catch'
      refute shown_in(game_url(@game)), 'the value is in the game page after the catch'
      refute shown_in(scenario_game_url(@game)), 'the value is in the scenario data after the catch'
      @game = Game.find(@game.id)
      assert shown_in(capture_secrets_game_url(@game)), 'the capture is gone after a reload'
    end

    PLAYER_KEYLOGGERS = %w[s_role_logger_a s_role_logger_b gift_logger_joan].freeze

    # The Hacker brings a keylogger. A role is chosen on an unstarted game, so this one is made afresh.
    def keylogger_game!
      state = @game.player_state.slice('currentRoom', 'unlockedRooms')
      @game = Game.create!(mission: @game.mission, player: @game.player, scenario_data: @game.scenario_data)
      assert_equal :ok, @game.choose_player_role!('technician')[:status]
      @game.update!(player_state: @game.player_state.merge(state))
    end

    # Posted as the page posts a keylogger fitted to the mess PC's lead.
    def fit_keylogger!
      bag = @game.reload.player_state['inventory'].to_a.map { |i| i['scenarioData'] || i }
      logger = bag.find { |i| PLAYER_KEYLOGGERS.include?(i['id']) }
      assert logger, 'the role brought no keylogger'
      post inventory_game_url(@game), params: { action_type: 'remove', used_on: 'mess_pc_bug',
                                                item: logger.slice('type', 'id', 'name') }, as: :json
      assert_equal 200, response.status, 'the keylogger would not fit'
      fitted = @game.reload.player_state['plantedItems'].to_a.any? { |e| e['item'] == logger['id'] && e['on'] == 'mess_pc_bug' }
      assert fitted, 'the server did not record the keylogger on the lead'
    end

    # Posted as the page posts a catch: Beatrix's addCapture sends it with the next sync.
    def claim_catch!
      put sync_state_game_url(@game), params: { globalVariables: { 's_mess_pc_captured' => true },
                                                captures: [{ targetId: 'mess_pc_keys', kind: 'credential',
                                                             address: 'blund', host: 'Mess PC' }] }, as: :json
      assert_equal 200, response.status, 'the sync was refused'
    end

    GUESTS = %w[dev joan conor luis beatrix].freeze

    def npc_entry(id)
      @game.scenario_data['rooms'].each do |room_id, room|
        found = Array(room['npcs']).find { |n| n['id'] == id }
        return [room_id, found] if found
      end
      flunk("no npc #{id}")
    end

    def stand_by(id)
      state = @game.reload.player_state
      @game.update!(player_state: state.merge('currentRoom' => npc_entry(id).first,
                                              'encounteredNPCs' => state['encounteredNPCs'].to_a | [id]))
    end

    # Posted as the page posts it; the answer is the status only.
    def claim(id, item)
      post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: id,
                                                item: item.slice('type', 'id', 'name') }, as: :json
      response.status
    end

    # Not a thank-you: the key Conor hands over when asked in the captain's name (s_conor.ink, Con Artist), so it has no
    # hand-in rule. Everything else a guest holds must wait for the hand-in.
    ASKED_FOR = { 'conor' => %w[conor_toolbox_key] }.freeze

    # [thank-yous, handed over when asked]
    def split_gifts(id, held)
      asked, owed = held.partition { |i| ASKED_FOR.fetch(id, []).include?(i['id']) }
      assert_equal ASKED_FOR.fetch(id, []), asked.map { |i| i['id'] }, "#{id}: what is handed over when asked"
      assert asked.all? { |i| i['type'] == 'key' && !i.key?('giveRequires') }, "#{id}: asked-for item"
      assert_not_empty owed, "#{id} has no thank-you"
      [owed, asked]
    end

    def assert_in_bag_once(items)
      bag = @game.reload.player_state['inventory'].to_a.map { |i| i['id'] }
      items.each { |item| assert_equal 1, bag.count(item['id']), "#{item['id']} is not in the bag exactly once" }
    end

    # Every hash in a response body that carries this id.
    def served(node, id)
      case node
      when Hash then (node['id'] == id ? [node] : []) + node.values.flat_map { |v| served(v, id) }
      when Array then node.flat_map { |v| served(v, id) }
      else []
      end
    end

    test 'no thank-you tool can be taken before its hand-in, and the page is never told the rule' do
      GUESTS.each do |id|
        stand_by(id)
        room_id, npc = npc_entry(id)
        gifts = npc['itemsHeld'].to_a
        owed, asked = split_gifts(id, gifts)
        get room_game_url(@game, room_id: room_id)
        assert_equal 200, response.status
        gifts.each do |item|
          copies = served(response.parsed_body, item['id'])
          assert_not_empty copies, "#{item['id']} is not in the room data"
          if asked.include?(item)
            assert copies.none? { |c| c.key?('giveRequires') }, "#{item['id']}: the room data gives it a rule"
          else
            assert copies.all? { |c| c['giveRequires'] == true }, "#{item['id']}: the room data carries the rule itself"
          end
        end

        # A client sync cannot set the hand-in.
        put sync_state_game_url(@game), params: { globalVariables: { "pq_#{id}_handed" => true } }, as: :json
        stand_by(id)
        owed.each { |item| refute_equal 200, claim(id, item), "#{item['id']} was given before the hand-in" }
        held = @game.reload.player_state['inventory'].to_a.map { |i| i['id'] }
        assert_empty held & owed.map { |i| i['id'] }, id
        asked.each do |item|
          assert_equal 200, claim(id, item), "#{item['id']} was refused when asked for"
          claim(id, item)
        end
        assert_in_bag_once(asked)

        # As the engine records a hand-in.
        state = @game.player_state.deep_dup
        (state['globalVariables'] ||= {})["pq_#{id}_handed"] = true
        @game.update!(player_state: state)
        owed.each { |item| assert_equal 200, claim(id, item), "#{item['id']} was refused after the hand-in" }
        gifts.each { |item| claim(id, item) }
        assert_in_bag_once(gifts)
      end
    end

    test "the bow copies hold the same gated gifts, and a gift taken indoors can't be taken again out there" do
      GUESTS.each do |id|
        gifts = npc_entry(id).last['itemsHeld'].to_a
        owed, asked = split_gifts(id, gifts)
        stand_by(id)
        asked.each { |item| assert_equal 200, claim(id, item), "#{item['id']} was refused when asked for" }
        copies = ["#{id}_bow", "#{id}_bow_helped", "#{id}_crew"]
        copies << 'beatrix_bow_twist' if id == 'beatrix'
        copies.each do |copy|
          held = npc_entry(copy).last['itemsHeld'].to_a
          assert_equal gifts.map { |i| [i['id'], i['giveRequires']] }, held.map { |i| [i['id'], i['giveRequires']] }, copy
          stand_by(copy)
          owed.each { |item| refute_equal 200, claim(copy, item), "#{item['id']} from #{copy} before the hand-in" }
          asked.each { |item| claim(copy, item) }
        end

        state = @game.reload.player_state.deep_dup
        (state['globalVariables'] ||= {})["pq_#{id}_handed"] = true
        @game.update!(player_state: state)
        stand_by(id)
        owed.each { |item| assert_equal 200, claim(id, item), "#{item['id']} was refused after the hand-in" }
        copies.each do |copy|
          stand_by(copy)
          gifts.each { |item| claim(copy, item) }
        end
        assert_in_bag_once(gifts)
      end
    end

    test 'the key cabinet opens with the key Kit holds, with no quest done' do
      _, kit = npc_entry('kit')
      key = kit['itemsHeld'].find { |i| i['type'] == 'key' }
      refute key.key?('giveRequires'), "Kit's key waits on something"
      cabinet = @game.scenario_data['rooms'].find { |_, r| Array(r['objects']).any? { |o| o['id'] == 'key_cabinet' } }&.first
      assert cabinet, 'no key cabinet'
      refute @game.reload.validate_unlock('object', 'key_cabinet', nil, 'key'), 'the cabinet opened with no key'

      stand_by('kit')
      assert_equal 200, claim('kit', key), "Kit's key was refused"
      @game.update!(player_state: @game.reload.player_state.merge('currentRoom' => cabinet))
      assert @game.validate_unlock('object', 'key_cabinet', nil, 'key'), "Kit's key does not open the cabinet"
      done = @game.player_state['globalVariables'].to_h.select { |k, v| k.end_with?('_handed') && v == true }
      assert_empty done
    end

    # Every role reads a catch in the capture log it starts with, and every player keylogger can make one.
    test 'the catch is read in the capture log, whichever keylogger made it' do
      log = @game.scenario_data['startItemsInInventory'].find { |i| i['id'] == 'ship_capture_log' }
      assert log, 'nobody starts with a capture log'
      assert_equal 'capture_log', log['type']
      assert_equal true, log['takeable']
      assert_equal true, log.dig('holds', 'captures')
      proofs = [npc_entry('beatrix').last['captureProof']].flatten.compact
      on_lead = proofs.select { |p| p['on'] == 'mess_pc_bug' }.map { |p| p['planted'] }
      assert_empty PLAYER_KEYLOGGERS - on_lead, 'these keyloggers can catch nothing'
    end

    # ---- the five break-ins (slice 5) ------------------------------------------------------------------------------
    # Codes and passwords are read from the rendered game and compared here; messages name the field, never the value.

    def deal!
      @game.reload.deal_topic_clues!(seed: 1, strict: true)
      @game.save!
    end

    def scenario_hashes(node = @game.scenario_data, &block)
      case node
      when Hash
        yield node
        node.each_value { |v| scenario_hashes(v, &block) }
      when Array then node.each { |v| scenario_hashes(v, &block) }
      end
    end

    def entry(id)
      scenario_hashes { |h| return h if h['id'] == id }
      flunk("no #{id}")
    end

    def room_of(id)
      BreakEscape::AccessIdentities.room_objects(@game.scenario_data).find { |e| e[:object]['id'] == id }&.fetch(:room) ||
        flunk("#{id} is in no room")
    end

    def stand_in(room)
      @game.update!(player_state: @game.reload.player_state.merge('currentRoom' => room))
    end

    def secrets
      tin = entry('luis_cash_tin')['requires'].to_s
      notes = Array(entry('galley_tablet')['contents']).each_with_index.to_h do |n, i|
        ["galley tablet note #{i + 1} text", n['text'].to_s]
      end
      { 'beatrix_camera_bag code' => entry('beatrix_camera_bag')['requires'].to_s,
        'spares_locker code' => entry('spares_locker')['requires'].to_s,
        'dev_phone PIN' => entry('dev_phone')['requires'].to_s,
        'luis_cash_tin code' => tin,
        'galley tablet password' => npc_entry('luis').last.dig('creds', 'password').to_s,
        'engine laptop password' => npc_entry('engine_laptop').last.dig('creds', 'password').to_s }.merge(notes)
    end

    def strings_in(node, out = [])
      case node
      when Hash then node.each_value { |v| strings_in(v, out) }
      when Array then node.each { |v| strings_in(v, out) }
      else out << node.to_s
      end
      out
    end

    # A code must stand on its own (not inside a longer number). JSON is read as strings, so an escape never hides one.
    def carries?(value)
      texts = response.media_type == 'application/json' ? strings_in(response.parsed_body) : [response.body]
      return texts.any? { |t| t.match?(/(?<![0-9])#{value}(?![0-9])/) } if value.match?(/\A\d+\z/)

      texts.any? { |t| t.include?(value) }
    end

    # The fields among `wanted` found in the page, the scenario data or any room's data.
    def loaded_leaks(wanted)
      urls = [game_url(@game), scenario_game_url(@game)] +
             @game.scenario_data['rooms'].keys.map { |r| room_game_url(@game, room_id: r) }
      urls.flat_map do |url|
        get url
        follow_redirect! if response.redirect?
        assert_equal 200, response.status, 'a page or data request failed'
        assert_not request.path.end_with?('/role'), 'landed on the role page, not the game'
        wanted.select { |_, v| carries?(v) }.keys.map { |field| "#{field} in #{request.path.split("/games/#{@game.id}").last.presence || 'the page'}" }
      end
    end

    def assert_withheld(wanted, stage)
      found = loaded_leaks(wanted)
      assert found.empty?, "#{stage}: #{found.join('; ')}"
    end

    def breakin(suspect, topic)
      post deduction_breakin_game_url(@game), params: { suspect: suspect, topic: topic }, as: :json
      assert_equal 200, response.status, "#{suspect}: break-in status"
      response.parsed_body
    end

    def earned_cells
      Array(@game.reload.player_state.dig('deduction', 'earned'))
    end

    def assert_refused_locked(suspect)
      before = earned_cells
      body = breakin(suspect, 'interests')
      assert_equal [false, 'not_open'], body.values_at('found', 'reason'), "#{suspect}: not refused while locked"
      assert_equal before, earned_cells, "#{suspect}: a refused break-in earned something"
    end

    def assert_one_clue(suspect)
      before = earned_cells
      first = breakin(suspect, 'interests')
      assert_equal true, first['found'], "#{suspect}: nothing found once open (#{first['reason']})"
      cells = first['facts'].keys
      assert_equal 1, cells.size, "#{suspect}: not one clue"
      assert cells.first.start_with?("tc_#{suspect}_interests_"), "#{suspect}: the clue is not the picked one"
      assert_equal before + cells, earned_cells, "#{suspect}: earned"
      again = breakin(suspect, 'belongings')
      assert_equal [true, true], again.values_at('found', 'repeat'), "#{suspect}: second call"
      assert_equal cells, again['facts'].keys, "#{suspect}: the second call gave another clue"
      assert_equal before + cells, earned_cells, "#{suspect}: the second call earned more"
    end

    def unlock(id, method, attempt = nil)
      stand_in(room_of(id))
      post unlock_game_url(@game), params: { targetType: 'object', targetId: id, method: method, attempt: attempt }.compact,
                                   as: :json
      assert_equal true, response.parsed_body['success'], "#{id}: did not open"
    end

    # A session the way the laptop gets one: join the Wi-Fi, scan, check, confirm, then the card that fits.
    def technique_session!(pc_id, service, weakness_id)
      data = @game.scenario_data
      host = BreakEscape::NetworkModel.hosts_on_all(data).find { |h| h[:id] == pc_id } || flunk("#{pc_id}: not a host")
      ap = BreakEscape::AccessIdentities.room_objects(data).find do |e|
        e[:object]['wifiAp'] == true &&
          BreakEscape::NetworkModel.network_of(e[:object], data['rooms'][e[:room]]) == host[:network]
      end || flunk("#{pc_id}: no access point")
      stand_in(ap[:room])
      assert_equal :ok, @game.join_network!(ap[:object]['id'])[:status], "#{pc_id}: join"
      foothold = @game.wifi_foothold_id(host[:network])
      @game.scan_network!(foothold, host[:network])
      @game.scan_host!(foothold, pc_id)
      @game.check_service!(foothold, pc_id, service)
      @game.save!
      finding = "#{pc_id}.#{service}.#{weakness_id}"
      assert_equal :ok, @game.reload.confirm_finding!(foothold, finding)[:status], "#{pc_id}: confirm"
      @game.save!
      svc = host[:services].find { |s| s['name'] == service }
      weakness = svc['weaknesses'].find { |w| w['id'] == weakness_id }
      card = BreakEscape::NetworkModel.technique_items(data).map { |t| t[:item] }.find do |c|
        BreakEscape::NetworkModel.technique_matches?(BreakEscape::NetworkModel.techniques(data)[c['technique_card']], svc,
                                                     weakness)
      end || flunk("#{pc_id}: no fitting card")
      yield foothold, finding, card if block_given?
      post network_technique_game_url(@game), params: { foothold: foothold, finding_id: finding, item_id: card['id'] },
                                              as: :json
      assert_equal true, response.parsed_body['success'], "#{pc_id}: the technique failed"
      foothold
    end

    def open_tablet_at_keyboard!
      stand_in(room_of('galley_tablet'))
      username, password = npc_entry('luis').last['creds'].values_at('username', 'password')
      post login_game_url(@game), params: { pc_id: 'galley_tablet', username: username, password: password }, as: :json
      assert_equal true, response.parsed_body['success'], 'galley tablet: keyboard sign-in'
    end

    def container_of(id)
      get "/break_escape/games/#{@game.id}/container/#{id}"
      assert_equal 200, response.status, "#{id}: would not open"
    end

    test "the four physical break-ins: refused while locked, then one clue, and the same one again" do
      # The examiner's pick opens the toolbox. A role is chosen on an unstarted game, so this one is made afresh.
      state = @game.player_state.slice('currentRoom', 'unlockedRooms')
      @game = Game.create!(mission: @game.mission, player: @game.player, scenario_data: @game.scenario_data)
      assert_equal :ok, @game.choose_player_role!('examiner')[:status]
      @game.update!(player_state: @game.player_state.merge(state))
      deal!
      %w[dev conor beatrix luis].each { |s| assert_refused_locked(s) }

      unlock('dev_phone', 'pin', entry('dev_phone')['requires'])
      assert_one_clue('dev')
      unlock('conor_toolbox', 'lockpick')
      assert_one_clue('conor')
      unlock('beatrix_camera_bag', 'pin', entry('beatrix_camera_bag')['requires'])
      assert_one_clue('beatrix')

      # Luis's tin code is read off the galley tablet, after signing in at its keyboard.
      open_tablet_at_keyboard!
      container_of('galley_tablet')
      tin = entry('luis_cash_tin')['requires'].to_s
      assert carries?(tin), 'the tin code is not on the galley tablet'
      unlock('luis_cash_tin', 'pin', tin)
      assert_one_clue('luis')
    end

    test "Joan's laptop: refused until the laptop session, then one clue, and the same one again" do
      deal!
      assert_refused_locked('joan')
      stand_in(room_of('joan_laptop'))
      get login_accounts_game_url(@game), params: { pc_id: 'joan_laptop' }
      assert_equal 403, response.status, 'the headless laptop shows a sign-in'
      assert_refused_locked('joan')

      # The card it takes is the Hacker's from the start; anyone else picks up the copy on the radio room desk.
      technique_session!('joan_laptop', 'files', 'old_share') do |foothold, finding, card|
        post network_technique_game_url(@game), params: { foothold: foothold, finding_id: finding, item_id: card['id'] },
                                                as: :json
        assert_equal false, response.parsed_body['success'], 'joan_laptop: a card not held worked'
        assert_refused_locked('joan')
        assert_equal 'card_missing_updates_found', card['id']
        stand_in(room_of(card['id']))
        add(card.slice('type', 'id', 'name').symbolize_keys)
      end
      assert_one_clue('joan')
    end

    test 'no break-in code or tablet text reaches the page, a room or a reload before it is earned' do
      all = secrets
      all.each { |field, v| assert v.length >= 4, "#{field} has no usable value" }
      # SB3: the camera bag's year is on Beatrix's photo by her bunk (its codeFoundIn), so it shows in her cabin only.
      bag = all.slice('beatrix_camera_bag code')
      assert_equal ['beatrix_camera_bag code in /room/cabin_beatrix'], loaded_leaks(bag), 'the bag code shows outside her cabin'
      all = all.except('beatrix_camera_bag code')
      assert_withheld(all, 'at the start')

      foothold = technique_session!('autopilot_pc', 'maintenance', 'maker_login')
      container_of('autopilot_pc')
      spares = all['spares_locker code']
      container_of('autopilot_maintenance') unless carries?(spares)
      assert carries?(spares), 'the spares code is not on the autopilot (the comparison has nothing to find)'
      assert foothold.present?
      assert_withheld(all.except('spares_locker code'), 'after the autopilot session')

      open_tablet_at_keyboard!
      container_of('galley_tablet')
      assert carries?(all['luis_cash_tin code']), 'the tin code is not on the galley tablet'
      @game = Game.find(@game.id)
      assert_withheld(all.except('spares_locker code', 'luis_cash_tin code').reject { |f, _| f.start_with?('galley tablet note') },
                      'after the tablet sign-in and a reload')
    end

    # The leak scan skips postitNote, so this is the only check. A note a scenario writes itself and the one derived
    # from a written-down password are both covered.
    test 'no sticky note reaches the page, a room or a reload, and each PC note arrives at the keyboard' do
      written = {}
      scenario_hashes do |h|
        written["postitNote on #{h['id'] || h['name']}"] = h['postitNote'] if h['postitNote'].present?
      end
      pcs = BreakEscape::AccessIdentities.room_objects(@game.scenario_data).map { |e| e[:object] }
                                         .select { |o| BreakEscape::Game.login_pc?(o) }
      derived = pcs.filter_map { |pc| (note = @game.login_postit_for(pc)) && [pc['id'], note] }.to_h
      assert_includes derived.keys, 'galley_tablet'
      wanted = written.dup
      derived.each do |id, note|
        wanted["sticky note of #{id}"] = note
        wanted["sticky note password of #{id}"] = note.split(' / ', 2).last
      end

      assert_withheld(wanted, 'at the start')
      derived.each do |id, note|
        stand_in(room_of(id))
        get login_accounts_game_url(@game), params: { pc_id: id }
        assert_equal 200, response.status, "#{id}: no sign-in screen at the keyboard"
        assert response.parsed_body['postitNote'] == note, "#{id}: the keyboard does not show its note"
      end
      # The same PC reached through the Wi-Fi shows its tiles and no note.
      foothold = technique_session!('galley_tablet', 'screen', 'tablet_screen')
      get login_accounts_game_url(@game), params: { pc_id: 'galley_tablet', foothold: foothold }
      assert_equal 200, response.status, 'galley tablet: no remote sign-in screen'
      wanted.each { |field, v| assert_not carries?(v), "#{field} is on the remote sign-in screen" }
      assert response.parsed_body['postitNote'].blank?, 'the remote sign-in screen has a note'
      @game = Game.find(@game.id)
      assert_withheld(wanted, 'after reading it, on reload')
    end
  end
end
