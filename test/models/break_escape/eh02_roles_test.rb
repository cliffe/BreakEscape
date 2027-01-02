require 'test_helper'

module BreakEscape
  # Innsmouth kits (KITS_PLAN_V3 section 6, items 1-6): the four roles and their kits, the shot block and the one
  # revolver, the tool rewards, the relics, the clue posts, the locks only the master key opens, the keylogger spot, and the hold on fights around the
  # opening call. Drives the real eh02_low_season scenario. Prints ids only, never a code.
  class Eh02RolesTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh02_low_season', __dir__)
    SCENARIO_PATH = File.join(DIR, 'scenario.json.erb')
    SUSPECTS = %w[v_samira v_rhys v_grace v_colin v_lorna].freeze
    GUEST_ROOMS = %w[room_15 room_16 room_17 room_18].freeze
    # Guest => [reward item id, type] they hand over after their relic is brought to them: the gift first, then what a
    # role that can't use it gets (Samira's capture log comes with her box).
    REWARDS = {
      'v_samira' => [%w[kit_rogue_ap rogue_ap], %w[v_reward_capture_log capture_log], %w[v_reward_cake cake1]],
      'v_rhys' => [%w[v_reward_mythos mythos_token1]],
      'v_grace' => [%w[v_reward_prints fingerprint_kit], %w[v_reward_first_aid first_aid_kit]],
      'v_colin' => [%w[v_reward_pick lockpick], %w[drink_can_flask drink_can_flask]],
      'v_lorna' => [%w[v_reward_pin_cracker pin-cracker], %w[v_reward_supper supper_plate1]]
    }.freeze
    # Guest => [ink function that gates the gift, the tool type]: a role whose kit already has that tool gets the stand-in.
    GATED_GIFTS = { 'v_colin' => %w[has_picks lockpick], 'v_grace' => %w[has_kit fingerprint_kit] }.freeze
    RELICS = %w[relic_bell relic_village relic_helmet relic_concertina relic_amphora relic_bottle_ship
                relic_lighthouse relic_chart].freeze
    ROLES = {
      'examiner' => ['The Forensic Examiner', %w[lockpick fingerprint_kit pin-cracker]],
      'technician' => ['The Hacker', %w[keylogger keylogger technique_card capture_log rogue_ap]],
      'con_artist' => ['The Con Artist', %w[lockpick technique_card]],
      'private_eye' => ['The Private Eye', %w[revolver fingerprint_kit]]
    }.freeze
    ICONS = { 'examiner' => 'role_forensic', 'technician' => 'role_hacker', 'con_artist' => 'role_con_artist',
              'private_eye' => 'role_private_eye' }.freeze
    # Technique cards: the shared start cards, and each role's own.
    SHARED_CARDS = %w[favour no_password].freeze
    ROLE_CARDS = { 'examiner' => [], 'technician' => %w[default_logins], 'con_artist' => %w[borrowed_authority],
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
      npcs.find { |n| n['id'] == id }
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
      placed.map(&:first).find { |o| o['id'] == id }
    end

    def handler_maps
      npc('v_handler')['eventMappings']
    end

    def trigger(id)
      data['triggers'].find { |t| t['id'] == id }
    end

    test 'four roles with the lodge ids and names, each kit its own items and its role global' do
      roles = data['playerRoles']
      assert_equal ROLES.keys, roles.map { |r| r['id'] }
      roles.each do |role|
        name, kit = ROLES.fetch(role['id'])
        assert_equal name, role['name']
        assert_equal kit.sort, role['items'].map { |i| i['type'] }.sort, role['id']
        expected = { "v_role_#{role['id']}" => true }
        # The Hacker alone starts with more Mythos tokens
        expected['mythos_tokens'] = 6400 if role['id'] == 'technician'
        assert_equal expected, role['startGlobals'], role['id']
        expected.each_key { |g| assert data['globalVariables'].key?(g), g }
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

    test 'every role can find Default account sign-in: the Hacker starts with it, the rest find it in the old gear cupboard' do
      found = placed.select { |item, _| item['id'] == 'card_default_logins_found' }
      assert_equal [%w[default_logins gear_cupboard]], found.map { |item, where| [item['technique_card'], where] }
      assert_equal 'technique_card', found.first.first['type']
      # Lost property is in the start room, so the card there would give the Hacker's head start to everyone.
      lost = placed.select { |_, where| where == 'lost_property' }.map { |item, _| item['type'] }
      assert_not_includes lost, 'technique_card'
    end

    test 'choosing a role adds exactly its kit to the shared items' do
      shared = new_game.reload.player_state['inventory'].size
      ROLES.each do |role, (_name, kit)|
        game = new_game
        assert_equal :ok, game.choose_player_role!(role)[:status], role
        items = game.reload.player_state['inventory']
        assert_equal shared + kit.size, items.size, role
        assert_equal kit.sort, items.last(kit.size).map { |i| i['type'] }.sort, role
        assert_equal true, game.player_state.dig('globalVariables', "v_role_#{role}"), role
      end
    end

    test 'six rounds, and the one revolver in the world is in lost property' do
      shot = data.dig('social', 'deduction', 'shot')
      assert_equal 6, shot['rounds']
      assert_equal 'target', shot['accuses']
      assert_equal 6, data['globalVariables'][shot['roundsGlobal']]
      assert_equal false, data['globalVariables'][shot['warnGlobal']]
      guns = placed.select { |item, _| item['type'] == 'revolver' }
      assert_equal [%w[v_found_revolver lost_property]], guns.map { |item, where| [item['id'], where] }
    end

    test 'each tool reward is held by its own giver, behind that giver being handed the relic, and nowhere else' do
      REWARDS.each do |giver, gifts|
        gifts.each do |id, type|
          found = placed.select { |item, _| item['id'] == id }
          assert_equal [giver], found.map(&:last), id
          item = found.first.first
          assert_equal type, item['type'], id
          assert_equal({ 'serverGlobal' => "pq_#{giver}_handed" }, item['giveRequires'], id)
        end
      end
      # Apart from the rewards, a suspect holds no tool at all: no keylogger, no spare.
      tools = %w[lockpick fingerprint_kit keylogger revolver rfid_cloner pin-cracker]
      SUSPECTS.each do |id|
        held = (npc(id)['itemsHeld'] || []).reject { |i| REWARDS.fetch(id).map(&:first).include?(i['id']) }
        assert_equal [], held.select { |i| tools.include?(i['type']) }.map { |i| i['type'] }, id
        assert_not ink(id).include?('#give_item:keylogger'), "#{id}: the ink gives a keylogger"
      end
      # The one keylogger anyone in the hotel holds is the housekeeper's favour.
      loggers = npcs.flat_map { |n| (n['itemsHeld'] || []).select { |i| i['type'] == 'keylogger' }.map { |i| [i['id'], n['id']] } }
      assert_equal [%w[v_hk_logger v_housekeeper]], loggers
      assert_ink(/#give_item:keylogger:v_hk_logger/, ink('v_housekeeper'))
      # Colin's picks and Grace's print kit go only to a role whose kit lacks that tool.
      GATED_GIFTS.each do |giver, (fn, type)|
        src = ink(giver)
        owners = ROLES.select { |_, (_, kit)| kit.include?(type) }.keys.map { |r| "v_role_#{r}" }
        gate = src[/=== function #{fn}\(\) ===\n~ return ([^\n]+)/, 1].to_s.split(' or ')
        assert_equal owners.sort, gate.sort, giver
        (tool, _), (spare, spare_type) = REWARDS.fetch(giver)
        assert_ink(/\{#{fn}\(\):\n\s+[^\n]*#give_item:#{spare_type}:#{spare}\b[^\n]*\n- else:\n\s+[^\n]*#give_item:#{type}:#{tool}\b[^\n]*\n\}/, src)
        assert_equal 2, src.scan(/#give_item:/).size, "#{giver}: the gift line and its stand-in only"
      end
    end

    test 'picking up a guest\'s note opens that guest\'s story mark on the server, and nobody else\'s' do
      marks = data.dig('social', 'deduction', 'topicClues', 'storyMarks')
      assert_equal SUSPECTS.sort, marks.keys.sort
      marks.each do |guest, fact|
        notes = placed.map(&:first).select { |item| Array(item['revealsFacts']).include?(fact) }
        assert_equal 1, notes.size, "#{guest}: one note opens the mark"
        assert_equal true, notes.first['takeable'], "#{guest}: the note can be picked up"
        game = new_game
        game.add_inventory_item!(notes.first.deep_dup, fact_source: true)
        open = SUSPECTS.select { |id| game.reload.player_state.dig('globalVariables', "tc_mark_#{id}") }
        assert_equal [guest], open
      end
    end

    # Rooms walkable from the start with nothing in hand.
    def open_rooms
      shut = ->(thing) { thing['locked'] || thing['lockType'] || thing['requires'] }
      seen = [data['startRoom']]
      seen.each do |here|
        (data.dig('rooms', here, 'connections') || {}).values.flatten.each do |there|
          seen << there unless seen.include?(there) || shut.call(data['rooms'][there])
        end
      end
      seen
    end

    test 'eight relics, none a note, and at least four can be taken from the start' do
      relics = placed.select { |item, _| RELICS.include?(item['id']) }
      assert_equal RELICS.sort, relics.map { |item, _| item['id'] }.sort
      relics.each { |item, _| assert_not_equal 'notes', item['type'], item['id'] }
      from_start = open_rooms.flat_map { |room| data['rooms'][room]['objects'] || [] }
                             .reject { |o| o['locked'] || o['lockType'] || o['requires'] }
                             .flat_map { |o| [o, *o['contents']] }
                             .map { |o| o['id'] } & RELICS
      assert_operator from_start.size, :>=, 4, "open from the start: #{from_start.join(' ')}"
    end

    test 'every case pack post has a line for each interests clue, and every guest can be opened for talk' do
      topics = data.dig('social', 'deduction', 'topicClues')
      interests = topics['relics'].keys
      assert_equal 8, interests.size
      interests.each { |id| assert topics['clues'].key?(id), id }
      posts = topics['postTexts']
      # Plus Grace's Harbour Life post, which carries her case-pack cell for Mythos's hearsay (eh02_hearsay_post_test).
      assert_equal (SUSPECTS.map { |id| "v_cp_#{id.delete_prefix('v_')}" } + ['hl_g5']).sort, posts.keys.sort
      posts.each do |post, entry|
        assert_equal interests.sort, entry['texts'].keys.sort, post
        # Length only: a failure must not print a line.
        entry['texts'].each { |clue, text| assert_not text.to_s.strip.empty?, "#{post} #{clue}" }
      end
      SUSPECTS.each { |id| assert_not_empty Array(topics.dig('openers', id)), "#{id}: no opener" }
    end

    test 'the guest rooms take only the master key, and the other locks stay as they were' do
      GUEST_ROOMS.each do |id|
        room = data['rooms'][id]
        assert_equal false, room['pickable'], id
        assert_equal 'master_key', room['requires'], id
      end
      assert_not data['rooms']['staff_room'].key?('pickable')
      assert_equal true, object('rhys_phone')['dustable']
    end

    test 'the housekeeper holds the master key and can never be knocked out' do
      hk = npc('v_housekeeper')
      assert_equal true, hk['nonCombatant']
      assert_nil hk.dig('behavior', 'hostile')
      key = hk['itemsHeld'].find { |i| i['id'] == 'master_key' }
      assert_equal 'master_key', key['opens_lock']
      # Compared without printing: pins are a secret.
      assert(GUEST_ROOMS.all? { |id| data['rooms'][id]['keyPins'] == key['keyPins'] }, 'master key pins differ from a guest door')
      assert(data['rooms']['staff_room']['keyPins'] == key['keyPins'], 'master key pins differ from the staff room')
    end

    # Only a declared global syncs into an ink. An undeclared pq_<s>_wants leaves the guest saying "nothing comes to mind"
    # after the request is stored, and the hand-in choice never shows. The same goes for tc_mark_<s>: the server writes it,
    # but the page syncs only the names in the scenario's own list, so the story-mark choice would stay locked.
    test 'every errand or story-mark value a guest ink reads is a declared global' do
      SUSPECTS.each do |id|
        names = ink(id).scan(/^VAR ((?:pq|tc)_\w+)/).flatten
        assert_includes names, "pq_#{id}_wants"
        assert_includes names, "tc_mark_#{id}"
        missing = names.reject { |g| data['globalVariables'].key?(g) }
        assert_empty missing, "#{id}: read by the ink, not declared"
      end
    end

    test 'the master key can be had when Lorna is out before the player ever talks to her' do
      lorna = ink('v_lorna')
      hk = ink('v_housekeeper')
      # Lorna's start knot skips the bolt line once she is beaten, wronged or revealed.
      gone = ->(src, fn) { src[/=== function #{fn}\(\) ===\n~ return ([^\n]+)/, 1].split(' or ').sort }
      assert_equal gone.call(lorna, 'lorna_done'), gone.call(hk, 'lorna_gone')
      assert_ink(/^\{ lorna_met or lorna_done\(\): -> hub \}/, lorna)
      # The housekeeper reads the same globals, which are synced, so her choice shows on any order of play.
      gone.call(hk, 'lorna_gone').each do |g|
        assert_ink(/^VAR #{g} = false/, hk)
        assert data['globalVariables'].key?(g), g
      end
      assert data['globalVariables'].key?('v_lorna_bolt_told')
      # key_ask is a stitch of hub, so a reopened chat comes back through hub.
      key_ask = hk[/^= key_ask\n(.*?)\n=== /m, 1]
      assert_ink(/^\+ \{not v_lorna_bolt_told and lorna_gone\(\)\} \[[^\]]+\]\n\s+-> key_lend/, key_ask)
      assert_ink(/^\+ \{v_lorna_bolt_told\} \[[^\]]+\]\n\s+-> key_lend/, key_ask)
      assert_ink(/^\+ \{v_role_con_artist and not v_lorna_bolt_told and not lorna_gone\(\)\}/, key_ask)
      assert_ink(/=== key_lend ===\n[^\n]+\n-> key_give/, hk)
      assert_ink(/=== key_give ===\n(?:[^=\n][^\n]*\n)*#give_item:key:master_key/, hk)
      # The key ask itself is never gated: every player can reach key_ask from the hub.
      assert_ink(/^\+ \{not hk_key_lent\} \[[^\]]+\] -> key_ask/, hk)
    end

    test 'the keylogger spot plants on the lead beside the guest PC, and the capture shows once Samira signs in' do
      spot = object('samira_mail_bug')
      assert_equal 'keylogger', spot['requiresItem']
      assert_equal true, spot['consumesItem']
      assert_includes spot['requiresItemCondition'], 'v_samira_mail_bugged'
      sets = spot['triggerOnInteract'].select { |a| a['type'] == 'set_global' }
      assert_equal [%w[v_samira_mail_bugged true]], sets.map { |a| [a['key'], a['value'].to_s] }
      assert_equal 'login', object('samira_mail')['lockType']
      assert_nil object('samira_mail_bug')['lockType']
      catches = npc('v_samira')['eventMappings'].select { |m| m.dig('addCapture', 'targetId') == 'samira_mail' }
      assert_equal ['global_variable_changed:v_samira_mail_captured'], catches.map { |m| m['eventPattern'] }
      samira = ink('v_samira')
      assert_ink(/\{v_samira_mail_bugged and not v_samira_mail_captured[^}]*\} \[[^\]]+\]\n\s+-> check_mail/, samira)
      assert_ink(/=== check_mail ===\n~ v_samira_mail_captured = true/, samira)
      placed.each do |item, _|
        next unless item['requiresItem'].to_s == 'keylogger' || Array(item['requiresItem']).include?('keylogger')

        assert_not_equal 'login', item['lockType'], item['id']
      end
      placed.each do |item, _|
        assert_not_includes item['requiresItemCondition'].to_s, '_owner_away', item['id']
      end
    end

    test 'every suspect is held calm until the opening is heard, and again from the last bell' do
      SUSPECTS.each do |id|
        assert_equal 'v_fight_hold', npc(id).dig('behavior', 'hostile', 'wakeHoldGlobal'), id
      end
      assert_equal true, data['globalVariables']['v_fight_hold']
      close = trigger('t_v_hold_on_close')
      assert_equal 'conversation_closed:v_handler_here', close['on']
      assert_equal false, close['once']
      assert_includes close['condition'], 'v_call_answered'
      assert_equal [{ 'type' => 'set_global', 'key' => 'v_fight_hold', 'value' => false }], close['actions']
      # The handler's own game_loaded rows (the rogue AP's reload twins) never touch the hold
      assert_empty(handler_maps.select { |m| m['eventPattern'] == 'game_loaded' && m['setGlobal'].to_h.key?('v_fight_hold') })
      loads = npc('v_handler_here')['eventMappings'].select { |m| m['eventPattern'] == 'game_loaded' }
      assert_equal 2, loads.size
      assert_equal [%w[v_call_answered], %w[v_briefing_done]], loads.map { |m| m['condition'].scan(/v_call_answered|v_briefing_done/) }
      loads.each do |m|
        assert_not m['onceOnly']
        assert_equal({ 'v_fight_hold' => false }, m['setGlobal'])
      end
      assert_empty data['triggers'].select { |t| t['on'] == 'game_loaded' }
      bell = trigger('t_pq_last_bell')
      assert_equal({ 'type' => 'set_global', 'key' => 'v_fight_hold', 'value' => true }, bell['actions'].first)
      assert_ink(/=== opening ===\n(?:\s*\/\/[^\n]*\n)*~ v_call_answered = true/, ink('v_handler_here'))
      assert_not ink('v_handler').include?('=== opening_call ===')
    end

    test 'the opening is a hidden in-person Handler that opens by itself once and is never a suspect' do
      here = npc('v_handler_here')
      phone = npc('v_handler')
      assert_equal 'person', here['npcType']
      assert_equal true, here.dig('behavior', 'initiallyHidden')
      assert_equal true, here['nonCombatant']
      assert_equal phone['displayName'], here['displayName']
      assert_equal phone['voice'], here['voice']
      assert_equal phone['avatar'], here['avatar']
      timed = here['timedConversation']
      assert_equal 'game_loaded', timed['waitForEvent']
      assert_equal 'opening', timed['targetKnot']
      assert_equal 'v_briefing_done', timed['skipIfGlobal']
      assert_nil timed['setGlobalOnStart']
      # A reload part-way resumes past the Background tags, so the picture behind the chat comes from here.
      assert_equal 'assets/backgrounds/rooms/eh_lodge_foyer.png', timed['background']
      assert BreakEscape::Engine.root.join('public/break_escape', timed['background']).file?
      assert_nil phone['timedConversation']
      assert_not_includes SUSPECTS, here['id']
      src = ink('v_handler_here')
      # The last spoken line carries no tag; a tag-only line after it sets the "seen" global, then exits.
      assert_ink(/\nHandler: [^\n#]*\n# set_global:v_briefing_done:true # exit_conversation\n-> DONE\n/, src)
      assert_not src.include?('trigger_minigame'), 'a casebook tag reopens the chat when the board closes'
      assert_not src.include?('~ v_briefing_done'), 'the ink sets the seen global only once the last line is reached'
      assert_not src.include?('journal')
      assert_equal 'conversation_closed:v_handler_here', trigger('t_v_nar_lobby')['on']
    end

    test 'the opening ends on the casebook with its key showing, and nothing else opens on that close' do
      assert_equal 'on_resume', data['show_scenario_brief']
      assert_equal false, data['globalVariables']['v_briefing_done']
      assert_equal false, data['globalVariables']['v_key_shown']
      on_close = 'conversation_closed:v_handler_here'
      board = npc('v_handler_here')['eventMappings'].find { |m| m['eventPattern'] == on_close }
      assert board, 'the opening contact maps its own close'
      assert_equal true, board['onceOnly']
      # A close part-way (X or Esc, after the first line) ends the opening too: it sets v_briefing_done, so the
      # storm bar and its texts start, and the casebook opens with the key.
      assert_equal 'globalVars.v_call_answered === true && !globalVars.v_key_shown', board['condition']
      assert_equal({ 'v_briefing_done' => true, 'v_key_shown' => true }, board['setGlobal'])
      assert_equal({ 'type' => 'case-file', 'minigameData' => { 'mode' => 'deduction', 'openKey' => true } },
                   board['openMinigame'])
      opens = %w[conversationMode ring openMinigame targetKnot endingCheck sendTimedMessage bark actions]
      openers = npcs.flat_map { |n| (n['eventMappings'] || []).map { |m| [n['id'], m] } }
                    .select { |_id, m| m['eventPattern'] == on_close && opens.any? { |k| m.key?(k) } }
      assert_equal [['v_handler_here', board]], openers, 'only the casebook mapping may open anything on the close'
      data['triggers'].select { |t| t['on'] == on_close }.each do |t|
        assert_equal %w[set_global], t['actions'].map { |a| a['type'] }.uniq, t['id']
      end
    end

    test 'the PIN pads a hint points at say where to look, never the code' do
      # The two known room numbers are fine ("Rhys is in 16"); with those taken out, no digit at all may remain.
      # Failure messages name the object only, never the hint or the code.
      %w[rhys_phone grace_chest].each do |id|
        hint = object(id)['lockedHint']
        assert hint.is_a?(String) && !hint.empty?, id
        assert hint.gsub(/\b1[67]\b/, '') !~ /\d/, id
        assert !hint.include?(object(id)['requires'].to_s), id
      end
    end

    test 'going below is its own task, unlocked by going to bed, and out of the score' do
      tasks = data['objectives'].flat_map { |aim| aim['tasks'] }.to_h { |t| [t['taskId'], t] }
      assert_equal 'v_go_below', tasks.dig('v_go_to_bed', 'onComplete', 'unlockTask')
      assert_equal 'locked', tasks.dig('v_go_below', 'status')
      assert_equal false, tasks.dig('v_go_below', 'scored')
      completes = ->(id) { trigger(id)['actions'].select { |a| a['type'] == 'complete_task' }.map { |a| a['taskId'] } }
      assert_equal %w[v_go_to_bed], completes.call('t_pq_last_bell')
      %w[t_v_bed_done t_v_promenade].each { |id| assert_includes completes.call(id), 'v_go_below', id }
    end

    test 'the guest doors refuse a pick in their own words, and the revolver is one per player' do
      GUEST_ROOMS.each do |id|
        assert data['rooms'][id]['wardedMessage'].to_s.match?(/picks won't work/i), id
        hint = data['rooms'][id]['lockedHint']
        assert hint.is_a?(String) && !hint.empty?, id
      end
      assert_equal true, object('v_found_revolver')['onePerType']
    end

    test 'a role that brought a tool is not handed a second one as a reward' do
      %w[v_reward_pick v_reward_prints].each { |id| assert_equal true, object(id)['onePerType'], id }
    end

    test 'the revolver warning comes early: on picking one up, or after the Private Eye opening' do
      pickup = handler_maps.find { |m| m['eventPattern'] == 'item_picked_up:revolver' }
      assert_includes pickup['condition'], 'v_found_revolver'
      assert_equal({ 'v_gun_warned' => true }, pickup['setGlobal'])
      call = trigger('t_v_pe_gun_warn')
      assert_equal 'conversation_closed:v_handler_here', call['on']
      assert_includes call['condition'], 'v_role_private_eye'
      assert_includes call['condition'], 'v_call_answered'
      assert_equal [{ 'type' => 'set_global', 'key' => 'v_gun_warned', 'value' => true }], call['actions']
    end

    test 'a shot at any suspect gets a reaction: a bark from another guest, or the handler for Lorna' do
      shot_at = npcs.flat_map { |n| (n['eventMappings'] || []).map { |m| m['eventPattern'] } }
                    .grep(/\Anpc_shot:/).map { |p| p.delete_prefix('npc_shot:') }
      assert_equal SUSPECTS.sort, shot_at.sort
    end

    test 'a guest already knocked out says nothing when another is shot' do
      barks = SUSPECTS.flat_map do |id|
        (npc(id)['eventMappings'] || []).select { |m| m['eventPattern'].start_with?('npc_shot:') }.map { |m| [id, m] }
      end
      assert_equal 4, barks.size
      barks.each do |id, m|
        flag = "v_down_#{id.delete_prefix('v_')}"
        assert_equal false, data['globalVariables'][flag], flag
        assert_equal "globalVars.#{flag} !== true", m['condition'], id
        row = handler_maps.find { |h| h['eventPattern'] == "npc_ko:#{id}" }
        assert_equal true, row['onceOnly'], id
        assert_equal({ flag => true }, row['setGlobal'], id)
      end
      # The storm's texts come after these rows (new mappings go last: check_mapping_index_drift), so find them by pattern.
      # v_lorna has no line about a shooting: her flag is for the storm remark (the next test).
      ko_rows = handler_maps.map { |m| m['eventPattern'] }.grep(/\Anpc_ko:/)
      assert_equal (barks.map { |id, _| "npc_ko:#{id}" } + ['npc_ko:v_lorna']).sort, ko_rows.sort
    end

    # The engine lets an applyOnShow bark through even from someone knocked out, so the row itself must check.
    test 'a remark that sets its flag when shown is never made by someone knocked out' do
      npcs = data['rooms'].values.flat_map { |r| Array(r['npcs']) }
      rows = npcs.flat_map { |n| Array(n['eventMappings']).select { |m| m['bark'] && m['applyOnShow'] }.map { |m| [n, m] } }
      speakers = rows.reject { |n, _| n['nonCombatant'] }
      assert_equal %w[v_colin v_lorna v_samira], speakers.map { |n, _| n['id'] }.uniq.sort
      handler = npcs.find { |n| n['id'] == 'v_handler' }['eventMappings']
      speakers.each do |n, m|
        flag = "v_down_#{n['id'].delete_prefix('v_')}"
        assert_includes m['condition'], "globalVars.#{flag} !== true", "#{n['id']} can speak while down"
        assert_equal false, data['globalVariables'][flag], "#{flag} is not declared"
        assert(handler.any? { |h| h['eventPattern'] == "npc_ko:#{n['id']}" && h.dig('setGlobal', flag) == true },
               "nothing sets #{flag}")
      end
    end
  end
end
