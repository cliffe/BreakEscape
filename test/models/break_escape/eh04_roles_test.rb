require 'test_helper'

module BreakEscape
  # R'lyeh kits: the four roles and their kits, the shot block and the reactions to a shot, the warded incident locker,
  # the finds, Kit's engine room card, the bridge PC keylogger spot, the hold on fights and the handler's verdict texts.
  # Drives the real eh04_rlyeh scenario. Failures print ids only, never a code or a card id.
  class Eh04RolesTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh04_rlyeh', __dir__)
    SCENARIO_PATH = File.join(DIR, 'scenario.json.erb')
    SUSPECTS = %w[solheim brooks bell ito karimi].freeze
    TOOLS = %w[lockpick fingerprint_kit keylogger revolver rfid_cloner].freeze
    # witness => the crewmate whose shooting they speak up about, from the same room
    WITNESSES = { 'ito' => 'solheim', 'solheim' => 'ito', 'bell' => 'brooks', 'brooks' => 'bell' }.freeze
    ROLES = {
      'examiner' => ['The Forensic Examiner', %w[lockpick fingerprint_kit pin-cracker]],
      'technician' => ['The Hacker', %w[keylogger keylogger technique_card capture_log rogue_ap]],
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

    def data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    def new_game
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: data.deep_dup)
    end

    def game_as(role)
      game = new_game
      assert_equal :ok, game.choose_player_role!(role)[:status], role
      game.reload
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

    def room_of(npc_id)
      data['rooms'].find { |_, room| (room['npcs'] || []).any? { |n| n['id'] == npc_id } }&.first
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

    def maps_on(pattern)
      handler_maps.select { |m| m['eventPattern'] == pattern }
    end

    def trigger(id)
      data['triggers'].find { |t| t['id'] == id } || flunk("no trigger #{id}")
    end

    def kit_card_id
      npc('kit').dig('creds', 'card', 'card_id').to_s
    end

    test 'four roles with the lodge ids and names, each kit its own items and its role global' do
      roles = data['playerRoles'].to_a
      assert_equal ROLES.keys, roles.map { |r| r['id'] }
      roles.each do |role|
        name, kit = ROLES.fetch(role['id'])
        assert_equal name, role['name']
        assert_equal kit.sort, role['items'].map { |i| i['type'] }.sort, role['id']
        expected = { "r_role_#{role['id']}" => true }
        expected['r_has_copier'] = true if role['id'] == 'con_artist'
        # The Hacker (machines) and The Con Artist (people) start with more Mythos tokens, a number and not a flag.
        tokens = role['startGlobals'].to_h.slice('mythos_tokens')
        assert_equal(%w[technician con_artist].include?(role['id']) ? [6400] : [], tokens.values, role['id'])
        assert_equal expected, role['startGlobals'].except('mythos_tokens'), role['id']
        expected.each_key { |g| assert_equal false, data['globalVariables'][g], g }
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

    test 'only the Con Artist carries Authority impersonation,and no copy lies anywhere to be found' do
      holders = data['playerRoles'].select do |role|
        role['items'].any? { |i| i['technique_card'] == 'borrowed_authority' }
      end
      assert_equal %w[con_artist], holders.map { |r| r['id'] }
      assert_not(data['startItemsInInventory'].any? { |i| i['technique_card'] == 'borrowed_authority' })
      assert_empty(placed.select { |item, _| item['technique_card'] == 'borrowed_authority' }.map { |item, _| item['id'] })
    end

    test 'every role can find Remote exploit:the Hacker starts with it, the rest find it loose on the bridge' do
      found = placed.select { |item, _| item['id'] == 'card_missing_updates_found' }
      assert_equal [['missing_updates', nil]], found.map { |item, where| [item['technique_card'], where] }
      assert_equal 'technique_card', found.first.first['type']
      assert(data.dig('rooms', 'bridge', 'objects').any? { |o| o['id'] == 'card_missing_updates_found' }, 'not on the bridge')
    end

    # The Con Artist's "captain wants me on the bridge computer" con hands Ingrid's login over before her favour is done.
    test "Ingrid's login is refused to the other roles before her favour, and given to the Con Artist" do
      gate = object('solheim_watch_login')['giveRequires']
      assert_equal false, data['globalVariables']['pq_solheim_handed']
      ROLES.each_key do |role|
        met = ServerEvidence.met?(game_as(role), gate)
        assert_equal role == 'con_artist', met, role
      end
      assert_ink(/^\* \{r_role_con_artist and [^}]*not pq_finale\} \[[^\]]+#kind:trick\] -> con_login$/, ink('r_solheim'))
      # FB4: the login is no longer her thank-you, so the con leaves the favour's gift in place.
      con = ink('r_solheim')[/=== con_login ===\n.*?\n(?====)/m].to_s
      assert_ink(/\A=== con_login ===\n[^\n]*#give_item:notes:solheim_watch_login\n/, con)
      assert_not con.include?('solheim_gift_taken'), 'the con takes the favour gift'
    end

    test 'choosing a role adds exactly its kit to the shared items' do
      shared = new_game.reload.player_state['inventory'].to_a.size
      ROLES.each do |role, (_name, kit)|
        game = game_as(role)
        items = game.player_state['inventory']
        assert_equal shared + kit.size, items.size, role
        assert_equal kit.sort, items.last(kit.size).map { |i| i['type'] }.sort, role
        assert_equal true, game.player_state.dig('globalVariables', "r_role_#{role}"), role
      end
    end

    test 'six rounds, and a shot accuses only the person it hits' do
      shot = data.dig('social', 'deduction', 'shot').to_h
      assert_equal 6, shot['rounds']
      assert_equal 'target', shot['accuses']
      assert_equal 6, data['globalVariables'][shot['roundsGlobal']]
      assert_equal false, data['globalVariables'][shot['warnGlobal']]
    end

    test 'picks are refused at the incident locker, and open the other key locks' do
      assert_equal false, object('incident_locker')['pickable']
      pick = data['playerRoles'].to_a.find { |r| r['id'] == 'examiner' }&.dig('items')&.find { |i| i['type'] == 'lockpick' }
      assert pick, 'the examiner has no pick set'
      assert_not_includes pick['puzzle_graph_unlocks'].to_a, 'incident_locker'

      game = game_as('examiner')
      assert_not game.validate_unlock('object', 'incident_locker', nil, 'lockpick'), 'the pick opened incident_locker'
      assert_equal 'not_pickable', game.warded_lockpick_refusal('object', 'incident_locker', 'lockpick')&.dig(:reason)
      assert game.validate_unlock('object', 'spares_drawer', nil, 'lockpick'), 'the pick is refused at spares_drawer'
      %w[brooks_satchel karimi_sea_chest].each do |id|
        assert_includes pick['puzzle_graph_unlocks'].to_a, id
        assert game.validate_unlock('object', id, nil, 'lockpick'), "the pick is refused at #{id}"
      end
    end

    test 'the chart locker can be dusted' do
      assert_equal 'pin', object('chart_locker')['lockType']
      assert_equal true, object('chart_locker')['dustable']
    end

    # FL6: the keylogger is no longer a find; Jun gives it as his thank-you, and the spares drawer holds a slice of cake.
    # The prints kit is no longer a find either: Marcus gives his as a thank-you.
    test 'each tool a role brings can also be found, one per type, and a suspect holds one only as a thank-you' do
      finds = { 'r_found_copier' => %w[rfid_cloner captain_safe], 'r_found_revolver' => %w[revolver distress_locker] }
      found = placed.to_h { |item, where| [item['id'], [item['type'], where]] }
      actual = placed.select { |item, _| item['id'].to_s.start_with?('r_found_') && TOOLS.include?(item['type']) }
                     .to_h { |item, where| [item['id'], [item['type'], where]] }
      assert_equal finds, actual
      finds.each_key { |id| assert_equal true, object(id)['onePerType'], id }
      assert_equal %w[cake1 spares_drawer], found['r_found_cake']
      assert_equal [%w[ito_keylogger ito]],
                   placed.select { |item, _| item['type'] == 'keylogger' }.map { |item, where| [item['id'], where] }
      assert_equal [%w[r_found_revolver distress_locker]],
                   placed.select { |item, _| item['type'] == 'revolver' }.map { |item, where| [item['id'], where] }
      assert_equal({ 'r_has_copier' => true }, object('r_found_copier').dig('onPickup', 'setVariable'))
      SUSPECTS.each do |id|
        held = npc(id)['itemsHeld'].to_a.select { |i| TOOLS.include?(i['type']) }
        held.each { |i| assert_equal({ 'serverGlobal' => "pq_#{id}_handed" }, i['giveRequires'], "#{id}: #{i['id']}") }
      end
    end

    # Marcus, Jun and Hamid also hold an ungated note or key, so only one item has to be the thank-you.
    test 'each of the five holds a thank-you refused until their own hand-in' do
      SUSPECTS.each do |id|
        # Ingrid's login also goes to the Con Artist's con, so her gate is anyOf her hand-in or the con's card.
        own = { 'serverGlobal' => "pq_#{id}_handed" }
        gated = npc(id)['itemsHeld'].to_a.select do |i|
          i['giveRequires'] == own || Array(i['giveRequires'].is_a?(Hash) && i['giveRequires']['anyOf']).include?(own)
        end
        assert_not_empty gated, id
        assert_equal false, data['globalVariables']["pq_#{id}_handed"], id
      end
    end

    test 'the keylogger spot is on no login object, and the capture shows once Ingrid signs in' do
      spot = object('bridge_pc_bug')
      assert_equal 'keylogger', spot['requiresItem']
      assert_equal true, spot['consumesItem']
      assert_includes spot['requiresItemCondition'], 'r_bridge_pc_bugged'
      sets = spot['triggerOnInteract'].select { |a| a['type'] == 'set_global' }
      assert_equal [%w[r_bridge_pc_bugged true]], sets.map { |a| [a['key'], a['value'].to_s] }
      placed.each do |item, _|
        next unless Array(item['requiresItem']).include?('keylogger')

        assert_not_includes %w[login password], item['lockType'].to_s, item['id']
      end
      catches = npc('solheim')['eventMappings'].select { |m| m.dig('addCapture', 'targetId') == 'bridge_pc' }
      assert_equal ['global_variable_changed:r_bridge_pc_captured'], catches.map { |m| m['eventPattern'] }
      %w[r_bridge_pc_bugged r_bridge_pc_captured].each { |g| assert_equal false, data['globalVariables'][g], g }

      solheim = ink('r_solheim')
      choice = solheim[/^\* \{([^}]*)\} \[[^\]]+\] -> check_log$/, 1].to_s.split(' and ')
      ['r_bridge_pc_bugged', 'not r_bridge_pc_captured', 'not solheim_done()'].each { |term| assert_includes choice, term }
      assert_ink(/=== check_log ===\n#set_global:r_bridge_pc_captured:true\n/, solheim)
    end

    test "the engine room takes Kit's card, and no other lock does" do
      assert_not_empty kit_card_id
      assert_equal false, npc('kit')['staff']
      uses = []
      walk = lambda do |node, where|
        case node
        when Hash
          where = node['id'] || where
          uses << where if Array(node['requires']).include?(kit_card_id)
          node.each { |key, value| walk.call(value, node.equal?(data['rooms']) ? key : where) }
        when Array
          node.each { |value| walk.call(value, where) }
        end
      end
      data['rooms'].each { |id, room| walk.call(room, id) }
      walk.call(data.except('rooms'), 'top')
      assert_equal ['engine_room'], uses
      assert_equal 'rfid', data.dig('rooms', 'engine_room', 'lockType')
      assert_empty(placed.select { |item, _| item['card_id'] == kit_card_id }.map { |item, _| item['id'] })
    end

    test "the con artist's copy of Kit's card opens the engine room and marks the card copied" do
      # Compared without printing: card ids are a secret.
      tagged = ink('r_kit')[/^#clone_keycard:(\S+)$/, 1].to_s
      assert(tagged == kit_card_id, 'the ink copies a different card from the one Kit wears')

      game = game_as('con_artist')
      game.player_state['encounteredNPCs'] = ['kit']
      game.save!
      assert_not game.validate_unlock('door', 'engine_room', nil, 'rfid'), 'open before any copy'
      result = game.record_card_clone!(card_id: tagged, npc_id: 'kit')
      assert_equal :ok, result[:status]
      assert_equal true, result[:body][:recorded]
      assert game.validate_unlock('door', 'engine_room', nil, 'rfid'), 'the copy is refused'

      saved = maps_on('card_cloned')
      assert_equal [{ 'kit_card_copied' => true }], saved.map { |m| m['setGlobal'] }
      assert(saved.first['condition'].include?(kit_card_id), "card_cloned does not name Kit's card")
      assert_equal false, data['globalVariables']['kit_card_copied']
      copy_knot = ink('r_kit')[/=== copy_card ===.*\z/m].to_s
      assert_no_match(/set_global:kit_card_copied|~ kit_card_copied/, copy_knot)
    end

    test "Kit's picks wait for the captain and are not offered to the examiner" do
      kit = ink('r_kit')
      found = kit.scan(/^([*+]) \{([^}]*)\} \[Can I borrow your picks\?(?: #[^\]]*)?\]/)
      choices = found.map { |marker, c| [marker, c.split(' and ')] }
      assert_equal 2, choices.size
      choices.each { |_, terms| assert_includes terms, 'not r_role_examiner' }
      # The loan itself is once-only; the refusal before the captain has spoken can be asked again.
      assert_equal ['*'], choices.select { |_, terms| terms.include?('cap_rules_told') }.map(&:first)
      assert_equal ['+'], choices.select { |_, terms| terms.include?('not cap_rules_told') }.map(&:first)
    end

    test 'every suspect is held calm until the opening call is answered, and again from the last bell' do
      SUSPECTS.each do |id|
        assert_equal 'r_fight_hold', npc(id).dig('behavior', 'hostile', 'wakeHoldGlobal'), id
      end
      assert_equal true, data['globalVariables']['r_fight_hold']
      assert_equal false, data['globalVariables']['r_call_answered']
      close = trigger('t_r_hold_on_close')
      assert_equal 'conversation_closed:handler', close['on']
      here_close = trigger('t_r_hold_on_here_close')
      assert_equal 'conversation_closed:handler_here', here_close['on']
      [close, here_close].each do |t|
        assert_equal false, t['once']
        assert_includes t['condition'], 'r_call_answered'
        assert_equal [{ 'type' => 'set_global', 'key' => 'r_fight_hold', 'value' => false }], t['actions']
      end
      assert_equal close['condition'], here_close['condition']
      lifts = maps_on('game_loaded').select { |m| m['setGlobal'].to_h.key?('r_fight_hold') }
      assert_equal [%w[r_call_answered], %w[cap_rules_told]],
                   lifts.map { |m| m['condition'].scan(/r_call_answered|cap_rules_told/) }
      lifts.each do |m|
        assert_not m['onceOnly']
        assert_equal({ 'r_fight_hold' => false }, m['setGlobal'])
        assert_includes m['condition'], 'pq_last_bell !== true'
      end
      bell = trigger('t_pq_last_bell')
      assert_equal({ 'type' => 'set_global', 'key' => 'r_fight_hold', 'value' => true }, bell['actions'].first)
      assert_ink(/=== opening ===\n(?:\s*\/\/[^\n]*\n)*~ r_call_answered = true/, ink('r_handler_here'))
    end

    test 'the opening is the Handler in person: a hidden contact on the bridge that opens by itself until the briefing is done' do
      here = npc('handler_here')
      assert_equal 'person', here['npcType']
      assert_equal true, here.dig('behavior', 'initiallyHidden')
      assert_equal true, here['nonCombatant']
      assert_equal npc('handler')['voice'], here['voice']
      # The background is the opening's first picture, so a reload part-way through keeps one behind the chat.
      picture = ink('r_handler_here')[/^Background\[(assets\/[^\]]+)\]:/, 1].to_s
      assert_equal({ 'delay' => 1500, 'waitForEvent' => 'game_loaded', 'targetKnot' => 'opening', 'skipIfGlobal' => 'r_briefing_done',
                     'background' => picture },
                   here['timedConversation'])
      assert File.file?(File.expand_path("../../../public/break_escape/#{picture}", __dir__)), picture
      assert_nil npc('handler')['timedConversation']
      assert_equal false, data['globalVariables']['r_briefing_done']
      assert_includes data['rooms']['bridge']['npcs'].map { |n| n['id'] }, 'handler_here'
    end

    # Trigger actions have no unlock_task, so the alarm's complete_task on the muster is what opens the next step.
    test 'completing the muster task unlocks going below' do
      muster = data['objectives'].flat_map { |aim| aim['tasks'] }.find { |t| t['taskId'] == 'r_call_muster' }
      assert_equal({ 'unlockTask' => 'r_go_below' }, muster&.dig('onComplete'))
    end

    test 'the run deck is a story door with nothing to type, and its hint says the next step' do
      door = data['rooms']['run_deck']
      assert_equal 'story', door['lockType']
      assert_not door.key?('requires'), 'a story door has no code'
      assert_equal 'run_deck', data.dig('social', 'deduction', 'accusation', 'finaleRoom'), 'the stamp opens it'
      assert_includes door['lockedHint'], 'sound the muster alarm on the bridge'
      assert_includes door['lockedHint'], 'Ask the Handler', 'for a closing screen shut before the stamp'
    end

    test 'the opening ends on the casebook: the close mapping is the only chat or minigame on that close' do
      closed = 'conversation_closed:handler_here'
      assert_equal false, data['globalVariables']['r_key_shown']
      assert_equal 'on_resume', data['show_scenario_brief']

      maps = npcs.flat_map { |n| n['eventMappings'].to_a.map { |m| [n['id'], m] } }
                 .select { |_, m| m['eventPattern'] == closed }
      # The handler's phone also notes that the meter has been shown: a global only, no chat, text or minigame.
      silent = { 'eventPattern' => closed, 'onceOnly' => true, 'setGlobal' => { 's_door_shown' => true } }
      shown, maps = maps.partition { |_, m| m == silent }
      assert_equal ['handler'], shown.map(&:first)
      assert_equal ['handler_here'], maps.map(&:first)
      map = maps.first.last
      assert_equal true, map['onceOnly']
      assert_equal 'globalVars.r_briefing_done === true && !globalVars.r_key_shown', map['condition']
      assert_equal({ 'r_key_shown' => true }, map['setGlobal'])
      assert_equal({ 'type' => 'case-file', 'minigameData' => { 'mode' => 'deduction', 'openKey' => true } },
                   map['openMinigame'])

      assert_empty npcs.select { |n| n.dig('timedConversation', 'waitForEvent') == closed }
      actions = data['triggers'].select { |t| t['on'] == closed }.flat_map { |t| t['actions'] }
      assert_equal ['set_global'], actions.map { |a| a['type'] }.uniq

      src = ink('r_handler_here')
      last_line = src[/^handler_here: [^\n]*casebook[^\n]*$/]
      assert last_line, 'no casebook line'
      assert_equal ['#show_item:casebook'], last_line.scan(/#\S+/), 'the last spoken line only shows the casebook'
      assert_ink(/casebook\. #show_item:casebook\n# set_global:r_briefing_done:true # exit_conversation\n-> DONE/, src)
      assert_not src.include?('trigger_minigame:case-file'), 'the casebook tag is back'
    end

    test 'a shot at Hamid gets a text, and each other suspect has a crewmate in the room who speaks up' do
      karimi = maps_on('npc_shot:karimi')
      assert_equal 1, karimi.size
      assert karimi.first.dig('sendTimedMessage', 'message').present?, 'no text for npc_shot:karimi'
      assert_equal true, karimi.first['onceOnly']

      shot_at = npcs.flat_map { |n| (n['eventMappings'] || []).map { |m| m['eventPattern'] } }
                    .grep(/\Anpc_shot:/).map { |p| p.delete_prefix('npc_shot:') }
      assert_equal SUSPECTS.sort, shot_at.sort
      WITNESSES.each do |witness, target|
        bark = npc(witness)['eventMappings'].to_a.find { |m| m['eventPattern'] == "npc_shot:#{target}" }
        assert bark, witness
        assert bark['bark'].present?, witness
        assert_equal true, bark['onceOnly'], witness
        assert_equal true, bark['barkInRoomOnly'], witness
        assert_equal room_of(target), room_of(witness), witness
      end
    end

    test 'a crew member who has been knocked out says nothing when another is shot' do
      WITNESSES.each do |witness, target|
        flag = "r_down_#{witness}"
        assert_equal false, data['globalVariables'][flag], flag
        bark = npc(witness)['eventMappings'].to_a.find { |m| m['eventPattern'] == "npc_shot:#{target}" }
        assert_equal "globalVars.#{flag} !== true", bark&.dig('condition'), witness
        down = maps_on("npc_ko:#{witness}")
        assert_equal [[true, { flag => true }]], down.map { |m| [m['onceOnly'], m['setGlobal']] }, witness
      end
      # New handler rows go last: saved onceOnly rows are keyed by their place in the list. CR3C added three rows
      # (the camera recorder's warning, then two which were the bridge PC's and are now the recorder's Shared accounts
      # ones, in the same places) after the knock-out rows; CR6A added Jun's tablet's two after those, then the threat meter's rows, then the run deck message.
      meter = %w[doom_shown] * 4 +
              %w[doom_threshold:ajar doom_threshold:opening doom_threshold:gaping].flat_map { |p| [p, p] } +
              %w[conversation_closed:handler_here global_variable_changed:pq_finale] +
              # RY37's closing rows, then RY39's knock-out task rows (one per suspect and one for none).
              %w[cthulhu_lost game_loaded global_variable_changed:r_cast_off game_loaded] +
              %w[global_variable_changed:pq_finale] * 6 +
              # RY40: the knock-out task's rows for the other flag, then the Door line's twin.
              %w[global_variable_changed:pq_finale] * 5 + %w[doom_shown]
      # Appended after those since: the two needs_hold rows, then the rogue access point's twelve log rows. None is
      # onceOnly, so no saved row depends on their places.
      later = %w[global_variable_changed:pq_last_bell global_variable_changed:s_door_full] +
              %w[global_variable_changed:pq_last_bell global_variable_changed:s_door_full
                 global_variable_changed:pq_finale global_variable_changed:r_ap_room] +
              %w[global_variable_changed:r_ap_room global_variable_changed:r_ap_clone_crew
                 global_variable_changed:r_ap_portal_signin game_loaded].flat_map { |p| [p, p] }
      # Then one row per keepsake, on its pick-up, appended last (these may be onceOnly: nothing follows them).
      relics = %w[bell village helmet concertina amphora bottle_ship lighthouse chart].map { |r| "item_picked_up:relic_#{r}" }
      later += relics
      # CAMP_FIX 4: the open-deck line that points ashore, appended last (onceOnly).
      later += %w[room_entered:open_deck]
      relics += %w[room_entered:open_deck]
      assert_equal meter + later, handler_maps.last(meter.size + later.size).map { |m| m['eventPattern'] }
      assert handler_maps.last(later.size).first(later.size - relics.size).none? { |m| m['onceOnly'] },
             'a later row is onceOnly'
      older = handler_maps[0...-(meter.size + later.size)]
      cr3c = %w[network_technique_refused:camera_recorder.admin.maker_login] +
             %w[network_technique_refused:camera_recorder.admin.watch_login] * 2 +
             %w[network_technique_refused:ito_tablet.screen.open_screen] * 2
      assert_equal cr3c, older.last(cr3c.size).map { |m| m['eventPattern'] }
      assert_equal WITNESSES.keys.map { |id| "npc_ko:#{id}" }.sort,
                   older[0...-cr3c.size].last(WITNESSES.size).map { |m| m['eventPattern'] }.sort
    end

    test 'the handler texts the verdict on every knock-out, the later-wrong row before the first-wrong row' do
      assert_equal false, data['globalVariables']['r_handler_first_wrong']
      SUSPECTS.each do |id|
        beaten = maps_on("global_variable_changed:pq_#{id}_beaten")
        assert_equal 1, beaten.size, id
        assert beaten.first.dig('sendTimedMessage', 'message').present?, id

        wronged = maps_on("global_variable_changed:pq_#{id}_wronged")
        assert_equal 2, wronged.size, id
        later, first = wronged
        assert_includes later['condition'], 'r_handler_first_wrong === true', id
        assert_nil later['setGlobal']&.keys, id
        assert_includes first['condition'], 'r_handler_first_wrong !== true', id
        assert_equal({ 'r_handler_first_wrong' => true }, first['setGlobal'], id)
        texts = [beaten.first, later, first].map { |m| m.dig('sendTimedMessage', 'message') }
        assert_equal 3, texts.compact.uniq.size, id
        [beaten.first, later, first].each { |m| assert_equal true, m['onceOnly'], id }
      end
    end
  end
end
