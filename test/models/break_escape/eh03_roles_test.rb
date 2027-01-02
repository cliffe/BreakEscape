require 'test_helper'

module BreakEscape
  # Ship kits: the four roles and their kits, the shot block and the one revolver, the finds, the key cabinet no pick
  # opens, Kit's engine card, the mess PC keylogger spot, and the hold on fights around the opening call. Drives the
  # real eh03_dead_reckoning scenario. Failures print ids only, never a code.
  class Eh03RolesTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh03_dead_reckoning', __dir__)
    SCENARIO_PATH = File.join(DIR, 'scenario.json.erb')
    SUSPECTS = %w[dev joan conor luis beatrix].freeze
    TOOLS = %w[lockpick fingerprint_kit keylogger revolver rfid_cloner].freeze
    ROLES = {
      'examiner' => ['The Forensic Examiner', %w[lockpick fingerprint_kit pin-cracker]],
      'technician' => ['The Hacker', %w[drop_box keylogger keylogger rogue_ap technique_card]],
      'con_artist' => ['The Con Artist', %w[rfid_cloner technique_card]],
      'private_eye' => ['The Private Eye', %w[revolver fingerprint_kit]]
    }.freeze
    ICONS = { 'examiner' => 'role_forensic', 'technician' => 'role_hacker', 'con_artist' => 'role_con_artist',
              'private_eye' => 'role_private_eye' }.freeze
    # Technique cards: the shared start cards, and each role's own.
    SHARED_CARDS = %w[default_logins favour no_password shared_accounts].freeze
    ROLE_CARDS = { 'examiner' => [], 'technician' => %w[missing_updates], 'con_artist' => %w[borrowed_authority],
                   'private_eye' => [] }.freeze
    # The role card's "++" per group, worked out by the server from the kits.
    BOOSTS = {
      'examiner' => { 'hacking' => false, 'social' => false },
      'technician' => { 'hacking' => true, 'social' => false },
      'con_artist' => { 'hacking' => false, 'social' => true },
      'private_eye' => { 'hacking' => false, 'social' => false }
    }.freeze
    # Handed to a Con Artist who asks in the captain's name: held ungated, the ink offers it to that role only.
    # Conor's foredeck records share his ink, so they hold the same key.
    CON_GIFTS = { 'conor' => %w[conor_toolbox_key key], 'kit' => %w[kit_spares_note notes] }.freeze

    def data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    def new_game
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH))))
    end

    def ink(name)
      File.read(File.join(DIR, 'ink', "#{name}.ink"))
    end

    # A failure names the pattern only; it never dumps the ink.
    def assert_ink(pattern, src)
      assert src.to_s.match?(pattern), "ink does not match #{pattern.source}"
    end

    def npcs
      data['rooms'].values.flat_map { |room| room['npcs'] || [] }
    end

    def npc(id)
      npcs.find { |n| n['id'] == id } || flunk("no npc #{id}")
    end

    # Every object in the rooms, with container contents and NPC-held items, tagged with where it sits.
    def placed
      out = []
      walk = lambda do |item, where|
        out << [item, where]
        (item['contents'] || []).each { |c| walk.call(c, item['id']) }
      end
      data['rooms'].each_value { |room| (room['objects'] || []).each { |o| walk.call(o, nil) } }
      npcs.each { |n| (n['itemsHeld'] || []).each { |i| out << [i, n['id']] } }
      out
    end

    def object(id)
      placed.map(&:first).find { |o| o['id'] == id } || flunk("no object #{id}")
    end

    def handler_maps
      npc('handler')['eventMappings']
    end

    def trigger(id)
      data['triggers'].find { |t| t['id'] == id } || flunk("no trigger #{id}")
    end

    def kit_card_id
      npc('kit').dig('creds', 'card', 'card_id').to_s
    end

    test 'four roles with the lodge ids and names, each kit its own items and its role global' do
      roles = data['playerRoles']
      assert_equal ROLES.keys, roles.map { |r| r['id'] }
      roles.each do |role|
        name, kit = ROLES.fetch(role['id'])
        assert_equal name, role['name']
        assert_equal kit.sort, role['items'].map { |i| i['type'] }.sort, role['id']
        flags = { "s_role_#{role['id']}" => true }
        flags['s_has_copier'] = true if role['id'] == 'con_artist'
        # The Hacker (machines only) and the Con Artist (people only) start with more Mythos tokens than the other roles.
        tokens = %w[technician con_artist].include?(role['id']) ? { 'mythos_tokens' => 6400 } : {}
        assert_equal flags.merge(tokens), role['startGlobals'], role['id']
        flags.each_key { |g| assert_equal false, data['globalVariables'][g], g }
        assert_equal 3200, data['globalVariables']['mythos_tokens']
      end
    end

    test 'start screens on, each role has its icon, its cards, and only the Forensic Examiner has the PIN cracker' do
      assert_equal true, data['startScreens']
      shared = data['startItemsInInventory'].select { |i| i['type'] == 'technique_card' }.map { |i| i['technique_card'] }
      assert_equal SHARED_CARDS, shared.sort
      data['playerRoles'].each do |role|
        assert_equal ICONS.fetch(role['id']), role['icon'], role['id']
        cards = role['items'].select { |i| i['type'] == 'technique_card' }.map { |i| i['technique_card'] }
        assert_equal ROLE_CARDS.fetch(role['id']).sort, cards.sort, role['id']
        crackers = role['items'].count { |i| i['type'] == 'pin-cracker' }
        assert_equal(role['id'] == 'examiner' ? 1 : 0, crackers, role['id'])
      end
      # Every starting technique has a group and a sentence of at most 160 characters (length only, never printed).
      (shared + ROLE_CARDS.values.flatten).uniq.each do |id|
        tech = data['techniques'].fetch(id)
        assert_includes %w[hacking social], tech['group'], id
        assert_operator tech['sentence'].to_s.length, :<=, 160, id
        assert_not tech['sentence'].to_s.strip.empty?, id
      end
    end

    test 'only the Hacker gets hacking ++ and only the Con Artist social ++' do
      game = new_game
      data['playerRoles'].each do |role|
        assert_equal BOOSTS.fetch(role['id']), game.role_technique_view(role)['boost'], role['id']
      end
    end

    test 'only the Con Artist starts with Authority impersonation, and nobody finds a copy' do
      holders = data['playerRoles'].select { |r| r['items'].any? { |i| i['technique_card'] == 'borrowed_authority' } }
      assert_equal %w[con_artist], holders.map { |r| r['id'] }
      found = placed.select { |item, _| item['technique_card'] == 'borrowed_authority' }
      assert_empty found.map { |item, _| item['id'] }
    end

    # PLAY1: the missing-attack hint sends the player to the radio room, so both cards a finding can ask for lie there.
    test 'the missing-attack hint names the room that holds both findable technique cards' do
      ids = data.dig('rooms', 'radio_room', 'objects').map { |o| o['id'] }
      assert_includes ids, 'card_local_misconfig'
      assert_includes ids, 'card_missing_updates_found'
      assert_includes data.dig('networkView', 'learnHint'), 'radio room'
    end

    test 'every role can find Remote exploit:the Hacker starts with it, the rest find it on the Radio Room desk' do
      found = placed.select { |item, _| item['id'] == 'card_missing_updates_found' }
      assert_equal 1, found.size
      card = found.first.first
      assert_nil found.first.last, 'the spare card lies loose, not inside anything'
      assert_equal %w[technique_card missing_updates true], [card['type'], card['technique_card'], card['takeable'].to_s]
      assert(data.dig('rooms', 'radio_room', 'objects').any? { |o| o['id'] == 'card_missing_updates_found' }, 'not in the Radio Room')
      own = data['playerRoles'].find { |r| r['id'] == 'technician' }['items'].find { |i| i['id'] == 'card_missing_updates' }
      assert_equal own.slice('name', 'sprite', 'observations'), card.slice('name', 'sprite', 'observations')
    end

    test "Conor holds his toolbox key and Kit the spares note, ungated, for the Con Artist's ask" do
      CON_GIFTS.each do |giver, (id, type)|
        # The toolbox key also hangs on the hook board, with the same id (any role can take that copy).
        found = placed.select { |item, _| item['id'] == id }.reject { |_, holder| holder == 'hook_board' }
        # Conor also has three stand-ins on the foredeck (at the bow, helped innocent by the door, other innocent by the
        # door). They share his ink, so they carry what he carries. Nobody else may hold either gift.
        figures = giver == 'conor' ? %w[conor_bow conor_bow_helped conor_crew] : []
        assert_equal [giver, *figures].sort, found.map(&:last).sort, id
        found.each do |item, _|
          assert_equal type, item['type'], id
          assert_nil item['giveRequires'], id
        end
        # A stand-in is no second source: it cannot be knocked out, and only shows on the foredeck, which opens after the
        # finale, when the ask below is gone.
        figures.each do |figure_id|
          figure = data.dig('rooms', 'foredeck', 'npcs').find { |n| n['id'] == figure_id } || flunk("no figure #{figure_id}")
          assert_equal true, figure['nonCombatant'], figure_id
          assert_equal true, figure.dig('behavior', 'initiallyHidden'), figure_id
          shows = figure['eventMappings'].select { |m| m['setVisible'] }
          assert_equal %w[room_entered:foredeck], shows.map { |m| m['eventPattern'] }.uniq, figure_id
        end
      end
      assert_equal({ 'name' => 'pq_finale', 'equals' => true },
                   data.dig('rooms', 'foredeck', 'npcUnlockRequires', 'serverGlobal'))
      assert_equal 'conor_toolbox_key', object('conor_toolbox_key')['opens_lock']
      # Compared without printing: pins and codes are secrets.
      assert(object('conor_toolbox_key')['keyPins'] == object('conor_toolbox')['keyPins'], 'the key does not fit the toolbox')
      note = object('kit_spares_note')
      assert_equal true, note['withholdTextUntilGiven']
      assert(note['text'].to_s.include?(object('spares_locker')['requires'].to_s), 'the note does not carry the locker code')
      { 's_conor' => 'conor_toolbox_key', 's_kit' => 'kit_spares_note' }.each do |file, give|
        src = ink(file)
        assert_ink(/^VAR s_role_con_artist = false$/, src)
        assert_ink(/^\* \{s_role_con_artist and [^}]*not pq_finale[^}]*\} \[Captain Owusu [^\]]+#kind:trick\]\n(?:[ \t]+[^\n]*\n)*?[ \t]+#give_item:\w+:#{give}$/,
                   src)
        assert_equal 1, src.scan(/#give_item:\w+:#{give}\b/).size, "#{file} gives #{give} in more than the gated ask"
      end
      assert_ink(/^\* \{s_role_con_artist and[^}]*not conor_fought\(\)/, ink('s_conor'))
    end

    test 'choosing a role adds exactly its kit to the shared items' do
      shared = new_game.reload.player_state['inventory'].to_a.size
      ROLES.each do |role, (_name, kit)|
        game = new_game
        assert_equal :ok, game.choose_player_role!(role)[:status], role
        items = game.reload.player_state['inventory']
        assert_equal shared + kit.size, items.size, role
        assert_equal kit.sort, items.last(kit.size).map { |i| i['type'] }.sort, role
        assert_equal true, game.player_state.dig('globalVariables', "s_role_#{role}"), role
      end
    end

    test 'six rounds, a shot accuses only its target, and the one revolver in the world is in the key cabinet' do
      shot = data.dig('social', 'deduction', 'shot')
      assert_equal 6, shot['rounds']
      assert_equal 'target', shot['accuses']
      assert_equal 6, data['globalVariables'][shot['roundsGlobal']]
      assert_equal false, data['globalVariables'][shot['warnGlobal']]
      guns = placed.select { |item, _| item['type'] == 'revolver' }
      assert_equal [%w[s_found_revolver key_cabinet]], guns.map { |item, where| [item['id'], where] }
    end

    test 'the cabinet holds the copier, Conor and Joan give the other tools, and a suspect holds one only as a thank-you' do
      finds = placed.to_h { |item, where| [item['id'], [item['type'], where]] }
      assert_equal %w[rfid_cloner key_cabinet], finds['s_found_copier']
      assert_equal({ 's_has_copier' => true }, object('s_found_copier').dig('onPickup', 'setVariable'))
      loose = placed.select { |_, where| %w[key_cabinet conor_toolbox].include?(where) }
      assert_empty loose.select { |item, _| %w[fingerprint_kit keylogger].include?(item['type']) }.map { |item, _| item['id'] }
      data['playerRoles'].each do |role|
        own = role['items'].map { |i| i['type'] }
        { 'fingerprint_kit' => 'conor', 'keylogger' => 'joan' }.each do |tool, giver|
          next if own.include?(tool)

          assert(npc(giver)['itemsHeld'].to_a.any? { |i| i['type'] == tool }, "#{role['id']} cannot get a #{tool}")
        end
      end
      SUSPECTS.each do |id|
        held = npc(id)['itemsHeld'].to_a.select { |i| TOOLS.include?(i['type']) }
        held.each { |i| assert_equal({ 'serverGlobal' => "pq_#{id}_handed" }, i['giveRequires'], "#{id}: #{i['id']}") }
      end
    end

    test 'each of the five guests holds a thank-you tool, every one refused until their own hand-in' do
      SUSPECTS.each do |id|
        held = npc(id)['itemsHeld'].to_a.reject { |i| i['id'] == CON_GIFTS.dig(id, 0) }
        assert_not_empty held, id
        held.each { |i| assert_equal({ 'serverGlobal' => "pq_#{id}_handed" }, i['giveRequires'], "#{id}: #{i['id']}") }
        assert_equal false, data['globalVariables']["pq_#{id}_handed"], id
      end
    end

    # Which of a guest's tools the ink gives to which role is the ink's job; this checks there is one to give.
    test 'every guest has something to give that the role does not start with' do
      only_doubles = data['playerRoles'].flat_map do |role|
        own = role['items'].map { |i| i['type'] }
        SUSPECTS.select { |id| npc(id)['itemsHeld'].to_a.all? { |i| own.include?(i['type']) } }
                .map { |id| [role['id'], id] }
      end
      # Joan's stand-in covers the technician, who starts with two keyloggers.
      assert_equal [], only_doubles
    end

    # Clue slice 2: roleSets (and requiredLocks) are gone. The footlockers and the log drawer lose their locks in a
    # later slice (CLUE_DECISIONS_eh03 1 and 19e), so they are not named here; whatever the pick lists must be pickable.
    test 'no pick opens the key cabinet, and the pick reaches the toolbox' do
      assert_nil data.dig('social', 'deduction', 'roleSets')
      assert_equal false, object('key_cabinet')['pickable']
      pick = data['playerRoles'].find { |r| r['id'] == 'examiner' }['items'].find { |i| i['type'] == 'lockpick' }
      opens = Array(pick['puzzle_graph_unlocks'])
      assert_includes opens, 'conor_toolbox'
      opens.each { |id| assert_not_equal false, object(id)['pickable'], id }
      assert_not_includes opens, 'key_cabinet'
      assert_equal true, object('dev_phone')['dustable']
    end

    # Clue slice 2 (decision 19d): the sat-link, the autopilot and the mess PC each have their own sign-in. Compared
    # without printing: sign-ins are secrets.
    test 'neither the sat-link nor the mess PC accepts the ship login' do
      ship = npc('bridge_watch').dig('creds', 'password').to_s
      assert_not_empty ship
      assert_equal 'bridge_watch', object('autopilot_pc').dig('access', 'people')&.first
      assert_equal 'ship_watch', object('satlink_terminal').dig('access', 'people')&.first
      assert(npc('ship_watch').dig('creds', 'password').to_s != ship, 'the sat-link account takes the ship login')
      # A sign-in PC: only Beatrix's account gets in, so she can leave her screen open.
      assert_equal 'login', object('mess_pc')['lockType']
      assert_equal ['beatrix'], object('mess_pc').dig('access', 'people')
      assert_not_empty npc('beatrix').dig('creds', 'password').to_s
      assert(npc('beatrix').dig('creds', 'password').to_s != ship, 'the mess PC takes the ship login')
      # The engine PC is a sign-in for the bridge watch account, which is the ship login.
      assert_equal 'login', object('engine_pc')['lockType']
      assert_equal 'bridge_watch', object('engine_pc').dig('access', 'people')&.first
    end

    test 'the captain cannot be fought, and her first line tells the game the player has met her' do
      assert_equal true, npc('captain')['nonCombatant']
      assert_nil npc('captain').dig('behavior', 'hostile')
      assert_equal false, data['globalVariables']['cap_range_told']
      start = ink('s_captain')[/=== start ===\n(.*?)\n=== /m, 1]
      assert_ink(/\A\{ cap_range_told: -> hub \}\n#set_global:cap_range_told:true\n~ cap_range_told = true\nCaptain: /, start)
    end

    test 'the engine room takes the master card or the card Kit wears (no item)' do
      kit = npc('kit')
      assert_not_empty kit_card_id
      assert_equal false, kit['staff']
      assert_empty((kit['itemsHeld'] || []).select { |i| i['type'] == 'keycard' }.map { |i| i['id'] })
      room = data['rooms']['engine_control']
      assert_equal 'rfid', room['lockType']
      assert_equal 2, Array(room['requires']).size
      # Compared without printing: card ids are a secret.
      assert(room['requires'].include?(kit_card_id), "engine_control does not take Kit's card")
      master = npc('captain')['itemsHeld'].find { |i| i['id'] == 'master_card' }['card_id']
      assert(room['requires'].sort == [master, kit_card_id].sort, 'engine_control takes some other card')
    end

    test "the con artist's copy of Kit's card opens engine control, and nothing opens it without one" do
      tagged = ink('s_kit')[/^#clone_keycard:(\S+)$/, 1].to_s
      assert(tagged == kit_card_id, "the ink copies a different card from the one Kit wears")

      game = new_game
      assert_equal :ok, game.choose_player_role!('con_artist')[:status]
      game.player_state['encounteredNPCs'] = ['kit']
      game.save!
      assert_not game.validate_unlock('door', 'engine_control', nil, 'rfid'), 'open before any copy'

      result = game.record_card_clone!(card_id: tagged, npc_id: 'kit')
      assert_equal :ok, result[:status]
      assert_equal true, result[:body][:recorded]
      assert game.validate_unlock('door', 'engine_control', nil, 'rfid'), 'the copy is refused'

      other = new_game
      assert_equal :ok, other.choose_player_role!('examiner')[:status]
      other.player_state['encounteredNPCs'] = ['kit']
      other.save!
      assert_equal :forbidden, other.record_card_clone!(card_id: tagged, npc_id: 'kit')[:status]
      assert_not other.validate_unlock('door', 'engine_control', nil, 'rfid'), 'open with no copier'
    end

    test 'the keylogger spot plants on the mess PC lead, and the capture shows once Beatrix signs in' do
      spot = object('mess_pc_bug')
      assert_equal 'keylogger', spot['requiresItem']
      assert_equal true, spot['consumesItem']
      assert_includes spot['requiresItemCondition'], 's_mess_pc_bugged'
      sets = spot['triggerOnInteract'].select { |a| a['type'] == 'set_global' }
      assert_equal [%w[s_mess_pc_bugged true]], sets.map { |a| [a['key'], a['value'].to_s] }
      assert_nil spot['lockType']
      # The catch is a real capture: one row on the signal, once, naming the PC's capture target and carrying no secret.
      rows = data['rooms'].values.flat_map { |r| Array(r['npcs']) }.flat_map { |n| Array(n['eventMappings']) }
                          .select { |m| m['addCapture'] }
      row = rows.find { |m| m['eventPattern'] == 'global_variable_changed:s_mess_pc_captured' }
      assert row, 'no capture row on the mess PC signal'
      assert_equal 'mess_pc_keys', row['addCapture']['targetId']
      assert_equal true, row['onceOnly']
      assert_empty row['addCapture'].keys & %w[secret password], 'the row ships the secret'
      assert_ink(/\{s_mess_pc_bugged and not s_mess_pc_captured and not beatrix_done\(\) and not beatrix_fought\(\)\} \[[^\]]+\] -> check_posts/,
                 ink('s_beatrix'))
      # The keylogger can be taken back off the lead, so the login is caught only while it is still on it.
      assert_equal({ 'clearGlobal' => 's_mess_pc_bugged' }, spot['takeBack'])
      assert_ink(/=== check_posts ===\n\{ s_mess_pc_bugged:\n[ \t]+~ s_mess_pc_captured = true\n\}\nBeatrix Lund: /, ink('s_beatrix'))
      assert_equal 1, ink('s_beatrix').scan('~ s_mess_pc_captured = true').size, 'the capture is set somewhere else too'
      placed.each do |item, _|
        next unless Array(item['requiresItem']).include?('keylogger')

        assert_not_equal 'login', item['lockType'], item['id']
      end
    end

    test 'every suspect is held calm until the opening call is answered, and again from the last bell' do
      SUSPECTS.each do |id|
        assert_equal 's_fight_hold', npc(id).dig('behavior', 'hostile', 'wakeHoldGlobal'), id
      end
      assert_equal true, data['globalVariables']['s_fight_hold']
      assert_equal false, data['globalVariables']['s_call_answered']
      close = trigger('t_s_hold_on_close')
      assert_equal 'conversation_closed:handler', close['on']
      assert_equal false, close['once']
      assert_includes close['condition'], 's_call_answered'
      assert_equal [{ 'type' => 'set_global', 'key' => 's_fight_hold', 'value' => false }], close['actions']
      # The foredeck call's reload rings (CS19A) are game_loaded rows too; they open a call and never touch the hold.
      reloads = handler_maps.select { |m| m['eventPattern'] == 'game_loaded' && !m.key?('conversationMode') }
      loads, others = reloads.partition { |m| m['setGlobal']&.key?('s_fight_hold') }
      # The only other reload rows restart the rogue AP's two timed Log lines (Conor, Dev) and settle the foredeck lights
      # after a reload part-way through, and restart the night log's wait for each person knocked out (sign-off).
      # None of them may reach the hold by any key.
      # PLAYB 1 and 2 add the waking line after a lost fight and the clearing of a held log prompt (set_global actions).
      crew = %w[dev joan conor luis beatrix]
      waits = crew.map { |s| ["s_ko_waited_#{s}"] }
      woke = [%w[s_lost_told]] * 3 + crew.flat_map { |s| [["s_lost_fav_told_#{s}"]] * 2 }
      held = crew.map { |s| ['s_log_held', "s_ko_scene_#{s}"] }
      # PLAY1: the reload twins of the "favour off" notice after a fight the player won (two per person).
      ko_told = crew.flat_map { |s| [["s_ko_fav_told_#{s}"]] * 2 }
      keys = ->(m) { m['setGlobal'].to_h.keys + Array(m['actions']).select { |a| a['type'] == 'set_global' }.map { |a| a['key'] } }
      assert_equal [%w[s_ap_conor_left], %w[s_ap_miss_dev], %w[s_fore_dark], *waits, *woke, *held, *ko_told],
                   others.map(&keys)
      others.each { |m| assert_not m.to_json.include?('s_fight_hold'), m['setGlobal'].to_h.keys.join(' ') }
      assert_equal 2, loads.size
      assert_equal [%w[s_call_answered], %w[s_briefing_done]],
                   loads.map { |m| m['condition'].scan(/s_call_answered|s_briefing_done/) }
      loads.each do |m|
        assert_not m['onceOnly']
        assert_equal({ 's_fight_hold' => false }, m['setGlobal'])
      end
      assert_empty data['triggers'].select { |t| t['on'] == 'game_loaded' }.map { |t| t['id'] }
      bell = trigger('t_pq_last_bell')
      assert_equal({ 'type' => 'set_global', 'key' => 's_fight_hold', 'value' => true }, bell['actions'].first)
      # OB3: the opening is the in-person chat on the quay (handler_quay); its close lifts the hold however it closes.
      quay = trigger('t_s_hold_on_quay_close')
      assert_equal 'conversation_closed:handler_quay', quay['on']
      assert_equal false, quay['once']
      assert_includes quay['condition'], 's_call_answered'
      assert_equal close['actions'], quay['actions']
      assert_nil npc('handler')['timedConversation']
      assert_equal true, npc('handler_quay').dig('behavior', 'initiallyHidden')
      assert_equal 'opening', npc('handler_quay').dig('timedConversation', 'targetKnot')
      assert_equal 's_briefing_done', npc('handler_quay').dig('timedConversation', 'skipIfGlobal')
      assert_ink(/=== opening ===\n(?:\s*\/\/[^\n]*\n)*~ s_call_answered = true/, ink('s_handler_quay'))
    end

    # README_scenario_design.md, "Ending an opening chat on the casebook": a casebook tag on the last line reopened the
    # chat when the board closed. Tags on their own line set the done global and exit; the contact's close opens the board.
    test 'the opening on the quay ends on the casebook through its close mapping, not a tag' do
      assert_equal 'on_resume', data['show_scenario_brief']
      assert_equal false, data['globalVariables']['s_briefing_done']
      assert_equal false, data['globalVariables']['s_key_shown']
      assert_equal 's_briefing_done', npc('handler_quay').dig('timedConversation', 'skipIfGlobal')
      on_close = ->(m) { m['eventPattern'] == 'conversation_closed:handler_quay' }
      opens = %w[conversationMode targetKnot openMinigame background]
      shows = npcs.flat_map { |n| (n['eventMappings'] || []).select(&on_close).map { |m| [n['id'], m] } }
                  .select { |_, m| opens.any? { |k| m.key?(k) } }
      assert_equal 1, shows.size, 'only one conversation or minigame on the close of the opening'
      who, board = shows.first
      assert_equal 'handler_quay', who
      assert_equal true, board['onceOnly']
      assert_equal 'globalVars.s_briefing_done === true && !globalVars.s_key_shown', board['condition']
      assert_equal({ 's_key_shown' => true }, board['setGlobal'])
      assert_equal({ 'type' => 'case-file', 'minigameData' => { 'mode' => 'deduction', 'openKey' => true } }, board['openMinigame'])
      # A text on the same close only follows an early close (no casebook then).
      npcs.flat_map { |n| (n['eventMappings'] || []).select(&on_close) }.select { |m| m['sendTimedMessage'] }.each do |m|
        assert_includes m['condition'], 's_briefing_done !== true'
      end
      data['triggers'].select { |t| t['on'] == 'conversation_closed:handler_quay' }.each do |t|
        assert_equal %w[set_global], t['actions'].map { |a| a['type'] }.uniq, t['id']
      end
      src = ink('s_handler_quay')
      assert_not src.include?('trigger_minigame'), 'no casebook tag in the opening'
      # The last spoken line carries only the casebook picture flash; the closing tags follow on their own line.
      assert_ink(/^Narrator\[none\]: [^#\n]+#show_item:casebook\n# set_global:s_briefing_done:true # exit_conversation\n-> DONE\s*\z/, src)
      assert_not src.match?(/^~ s_briefing_done = true/), 'the done global is set by the closing tag line only'
    end

    # A reload part-way through the opening takes the picture behind the chat from the timedConversation.
    test 'the opening on the quay keeps its picture after a reload' do
      picture = npc('handler_quay').dig('timedConversation', 'background')
      assert_equal 'assets/backgrounds/rooms/eh_lodge_quay.png', picture
      assert File.file?(File.expand_path("../../../public/break_escape/#{picture}", __dir__)), picture
    end

    test 'a knocked-out passenger or cook says nothing when the other is shot' do
      { 'luis' => 'beatrix', 'beatrix' => 'luis' }.each do |target, witness|
        flag = "s_down_#{witness}"
        assert_equal false, data['globalVariables'][flag]
        bark = npc(witness)['eventMappings'].find { |m| m['eventPattern'] == "npc_shot:#{target}" }
        assert_equal "globalVars.#{flag} !== true", bark['condition']
        down = handler_maps.find { |m| m['eventPattern'] == "npc_ko:#{witness}" && m['setGlobal'] == { flag => true } }
        assert down, flag
      end
    end

    test 'an unscored go-below task opens at the signing and closes by the foredeck' do
      tasks = data['objectives'].flat_map { |a| a['tasks'] }.to_h { |t| [t['taskId'], t] }
      assert_equal({ 'unlockTask' => 's_go_below' }, tasks['s_sign_off']['onComplete'])
      assert_equal 'locked', tasks['s_go_below']['status']
      assert_equal false, tasks['s_go_below']['scored']
      signed = trigger('t_s_signed')
      assert_equal 'global_variable_changed:pq_last_bell', signed['on']
      assert_includes signed['actions'].map { |a| a['taskId'] }, 's_sign_off'
      %w[t_s_night_done t_s_foredeck].each do |id|
        done = trigger(id)['actions'].select { |a| a['type'] == 'complete_task' }.map { |a| a['taskId'] }
        assert_includes done, 's_go_below', id
      end
    end

    test 'found tools a role may already hold are one per type, and the cabinet says what opens it' do
      %w[s_found_copier s_found_revolver].each do |id|
        assert_equal true, object(id)['onePerType'], id
      end
      warded = object('key_cabinet')['wardedMessage']
      assert_match(/\AToo fine to pick\./, warded)
      assert_match(/Kit/, warded, 'the warded line names who keeps the key')
    end

    test 'the old footlocker flag is neither declared nor read anywhere' do
      assert_not data.to_json.include?('s_seen_footlocker')
      Dir[File.join(DIR, 'ink', '*.ink')].each { |f| assert_not File.read(f).include?('s_seen_footlocker'), File.basename(f) }
    end

    test "Kit's card counts as copied only once the copy is saved" do
      saved = handler_maps.select { |m| m['eventPattern'] == 'card_cloned' }
      assert_equal [{ 'kit_card_copied' => true }], saved.map { |m| m['setGlobal'] }
      condition = saved.first['condition']
      assert(condition.include?("data.cardId === '#{kit_card_id}'"), "card_cloned does not name Kit's card")
      assert_includes condition, 'globalVars.kit_card_copied !== true'
      assert_equal false, data['globalVariables']['kit_card_copied']
      knot = ink('s_kit')[/=== copy_card ===.*\z/m].to_s
      assert_no_match(/set_global:kit_card_copied|~ kit_card_copied/, knot)
    end

    test 'a shot at any suspect gets a reaction: the handler, or a bark from another passenger or crew' do
      shot_at = npcs.flat_map { |n| (n['eventMappings'] || []).map { |m| m['eventPattern'] } }
                    .grep(/\Anpc_shot:/).map { |p| p.delete_prefix('npc_shot:') }
      assert_equal SUSPECTS.sort, shot_at.sort
      { 'luis' => 'beatrix', 'beatrix' => 'luis' }.each do |target, witness|
        bark = (npc(witness)['eventMappings'] || []).find { |m| m['eventPattern'] == "npc_shot:#{target}" }
        assert bark, witness
        assert_equal true, bark['onceOnly'], witness
        assert_equal true, bark['barkInRoomOnly'], witness
      end
    end

    # Live events reach every log that lists them. The post orders are filtered to an object nobody
    # can swipe, so a card swipe stays out of them while their dealt rows are still served.
    test 'a card swipe lands in the door log and not in the post orders' do
      game = new_game
      game.deal_topic_clues!(seed: 1, strict: true) # the post orders' rows are written by the deal
      game.save!
      door_logs = game.scenario_data['logSources'].keys.select do |id|
        id != 'crew_orders' && Array(game.scenario_data['logSources'][id]['events']).include?('badge_swipe')
      end
      assert door_logs.any?, 'no other log lists badge_swipe'
      orders_before = game.log_rows_for_client('crew_orders')[:rows]
      assert orders_before.any?, 'the post orders serve no authored rows'
      counts = door_logs.to_h { |id| [id, game.log_rows_for_client(id)[:rows].size] }

      game.write_log_row!('badge_swipe', as: { npc: 'kit' }, where: { 'kind' => 'door', 'id' => game.scenario_data['rooms'].keys.first },
                                         result: 'ok')

      assert_equal orders_before, game.log_rows_for_client('crew_orders')[:rows]
      assert door_logs.any? { |id| game.log_rows_for_client(id)[:rows].size > counts[id] }, 'no door log gained a row'
    end

    # The page syncs only declared globals into a talk, so an undeclared one never reaches the ink.
    test 'every suspect has the quest and clue-talk globals declared' do
      missing = SUSPECTS.flat_map { |s| ["pq_#{s}_wants", "tc_open_#{s}", "tc_mark_#{s}"] } - data['globalVariables'].keys
      assert_empty missing, "not declared: #{missing.join(', ')}"
    end
  end
end
