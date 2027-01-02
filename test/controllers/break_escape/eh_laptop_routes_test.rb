# frozen_string_literal: true

require 'test_helper'

# EH laptop route: a guest's PC can be opened from the laptop (open Wi-Fi, scan, check, confirm, technique card) or
# signed in to at its keyboard. Each target row gets the same cases, and each pays out something: a log of clues, a
# code that opens the next lock, or a break-in. Ids and secrets are read from the rendered scenario at runtime; no
# password or code is printed. Add a mission by adding rows to TARGETS and its payload to PAYS.
module BreakEscape
  class EhLaptopRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    # [scenario folder, finding id (pc.service.weakness)]: every hackable PC in the mission (checked below).
    # eh02's rows live in eh02_laptop_routes_test.rb and eh04's in eh04_laptop_routes_test.rb.
    TARGETS = [
      %w[eh03_dead_reckoning satlink_terminal.signin.crew_login],
      %w[eh03_dead_reckoning autopilot_pc.maintenance.maker_login],
      %w[eh03_dead_reckoning galley_tablet.screen.tablet_screen],
      %w[eh03_dead_reckoning joan_laptop.files.old_share]
    ].freeze

    # Staff PCs with a way up to the administrator. They pay a copied record (see the staff records tests), not a log or
    # a code, so they have a case of their own below. A staff PC on a wired network is reached with a drop box in the
    # spare jack, not the Wi-Fi.
    STAFF_TARGETS = [
      %w[eh03_dead_reckoning scanner_pc.screen.scanner_screen],
      %w[eh03_dead_reckoning scanner_pc.console.scanner_maker]
    ].freeze

    # Hackable PCs the laptop can't reach over the open Wi-Fi: they sit behind the ship's corridor patch panel, and
    # eh03_patch_panel_test.rb takes each one through the panel, the technique card and its keyboard.
    WIRED = [
      %w[eh03_dead_reckoning engine_pc.signin.ship_login],
      %w[eh03_dead_reckoning scanner_pc.screen.scanner_screen],
      %w[eh03_dead_reckoning scanner_pc.console.scanner_maker]
    ].freeze

    # What a way in to each PC pays: a clue log read there, a code read there and the lock it opens, or a break-in.
    PAYS = {
      'satlink_terminal' => { log: 'satlink_stills', topic: 'belongings' },
      'autopilot_pc' => { note: 'autopilot_maintenance', opens: 'spares_locker' },
      'galley_tablet' => { note: 'galley_note_float', opens: 'luis_cash_tin' },
      'joan_laptop' => { breakin: 'joan', topic: 'belongings' }
    }.freeze

    Target = Struct.new(:folder, :finding, :data) do
      def pc_id
        finding.split('.')[0]
      end

      def service
        finding.split('.')[1]
      end

      def weakness_id
        finding.split('.')[2]
      end

      def host
        NetworkModel.hosts_on_all(data).find { |h| h[:id] == pc_id }
      end

      def pc_room
        room_of(pc_id)
      end

      def room_of(object_id)
        AccessIdentities.room_objects(data).find { |e| e[:object]['id'] == object_id }[:room]
      end

      def object(object_id)
        AccessIdentities.room_objects(data).find { |e| e[:object]['id'] == object_id }[:object]
      end

      def headless?
        host[:object]['headless'] == true
      end

      def weakness
        service_record['weaknesses'].find { |w| w['id'] == weakness_id }
      end

      def service_record
        host[:services].find { |s| s['name'] == service }
      end

      def pays
        PAYS.fetch(pc_id)
      end

      # The code written in this PC's note: its last run of four digits.
      def code
        object(pc_id)['contents'].find { |c| c['id'] == pays[:note] }['text'].scan(/\d{4}/).last
      end

      def owner_id
        host[:object].dig('access', 'people').first
      end

      def owner
        Game.scenario_room_npcs(data).find { |n| n['id'] == owner_id }
      end

      def access_point
        AccessIdentities.room_objects(data).find do |e|
          e[:object]['wifiAp'] == true && NetworkModel.network_of(e[:object], data['rooms'][e[:room]]) == host[:network]
        end
      end

      # A wired PC's way in: a jack on its network with no port security.
      def spare_jack
        AccessIdentities.room_objects(data).find do |e|
          NetworkModel.jack?(e[:object]) && !e[:object]['portSecurity'] &&
            NetworkModel.network_of(e[:object], data['rooms'][e[:room]]) == host[:network]
        end
      end

      # Where the player stands to reach the PC: the access point, or the spare jack on a wired network.
      def reach_room
        (access_point || spare_jack)[:room]
      end

      def drop_box
        NetworkModel.rogue_device_definitions(data).first[:item]
      end

      def cards
        NetworkModel.technique_items(data).map { |t| t[:item] }
      end

      def fitting?(card)
        NetworkModel.technique_matches?(NetworkModel.techniques(data)[card['technique_card']], service_record, weakness)
      end

      def decoys
        host[:services].flat_map do |svc|
          Array(svc['decoys']).map { |d| [svc['name'], NetworkModel.finding_id(pc_id, svc['name'], d['id'])] }
        end
      end
    end

    def self.data(folder)
      @data ||= {}
      @data[folder] ||= JSON.parse(ScenarioBinding.render(File.read(Engine.root.join("scenarios/#{folder}/scenario.json.erb"))))
                            .freeze
    end

    def self.targets
      TARGETS.map { |folder, finding| Target.new(folder, finding, data(folder)) }
    end

    def self.staff_targets
      STAFF_TARGETS.map { |folder, finding| Target.new(folder, finding, data(folder)) }
    end

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # ---- helpers ------------------------------------------------------------------------------------------------

    def path_to(data, room)
      prev = { data['startRoom'] => nil }
      queue = [data['startRoom']]
      until queue.empty?
        here = queue.shift
        break if here == room

        (data.dig('rooms', here, 'connections') || {}).each_value do |there|
          Array(there).each do |next_room|
            next if prev.key?(next_room)

            prev[next_room] = here
            queue << next_room
          end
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

    # A fresh game standing by the access point, having walked only the way there. The player holds the start items and
    # every technique card: some cards are in one role's kit or found in a room, and the roles test covers who gets which.
    def new_game(target)
      room = target.reach_room
      held = (Array(target.data['startItemsInInventory']) + target.cards).uniq { |item| item['id'] || item }
      held << target.drop_box unless target.access_point || held.any? { |i| i.is_a?(Hash) && i['type'] == 'drop_box' }
      state = { 'currentRoom' => room, 'unlockedRooms' => path_to(target.data, room), 'encounteredNPCs' => [],
                'globalVariables' => {}, 'inventory' => held.map(&:deep_dup) }
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: @player, scenario: target.data,
                                player_state: state)
      # The clue cells are dealt when a mission creates a game, which this helper skips.
      game.deal_topic_clues!(seed: 1, strict: true)
      game.save!
      game
    end

    def walk_to_pc!(target, game)
      game.reload
      game.player_state['unlockedRooms'] |= path_to(target.data, target.pc_room)
      game.player_state['currentRoom'] = target.pc_room
      game.save!
    end

    def set_global!(game, name, value = true)
      game.reload
      game.player_state['globalVariables'][name] = value
      game.save!
    end

    def stand_in!(target, game, room)
      game.reload
      game.player_state['unlockedRooms'] |= path_to(target.data, room)
      game.player_state['currentRoom'] = room
      game.save!
    end

    def suspects(target)
      target.data.dig('social', 'deduction', 'suspects')
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    def open_pc(target, game, foothold)
      get "/break_escape/games/#{game.id}/container/#{target.pc_id}", params: foothold ? { foothold: foothold } : {}
    end

    # Takes what the PC pays, over a remote session (foothold) or at its keyboard (no foothold).
    def take!(target, game, foothold, message)
      what = "#{target.finding} #{message}"
      pays = target.pays
      if pays[:breakin]
        post deduction_breakin_game_url(game), params: { suspect: pays[:breakin], topic: pays[:topic] }, as: :json
        assert_response :success, what
        assert_equal true, response.parsed_body['found'], "#{what}: break-in"
        return
      end

      open_pc(target, game, foothold)
      assert_equal 200, response.status, "#{what}: the PC would not open"
      if pays[:log]
        post log_read_game_url(game), params: { object_id: pays[:log] }, as: :json
        assert_equal 200, response.status, "#{what}: the log would not open"
        cells = suspects(target).map { |s| "tc_#{s}_#{pays[:topic]}_0" }
        assert_empty cells - response.parsed_body['facts'].to_h.keys, "#{what}: clues missing from the log"
        cells.each { |cell| assert_equal 1, earned(game).count(cell), "#{what} #{cell}: earned" }
      else
        assert response.body.include?(target.code), "#{what}: the note does not carry the code"
      end
    end

    # The code read on this PC opens the next lock, standing by it.
    def use_code!(target, game)
      lock = target.pays[:opens]
      return unless lock

      stand_in!(target, game, target.room_of(lock))
      post unlock_game_url(game), params: { targetType: 'object', targetId: lock, method: 'pin', attempt: target.code },
                                  as: :json
      assert_equal true, response.parsed_body['success'], "#{target.finding}: #{lock} stays shut"
    end

    # Join the Wi-Fi (or plant the drop box in the spare jack of a wired network), scan, and check the services.
    # Returns the foothold id.
    def reach_findings!(target, game)
      game.reload
      if target.access_point
        result = game.join_network!(target.access_point[:object]['id'])
        assert_equal :ok, result[:status], "#{target.finding}: join"
        foothold = game.wifi_foothold_id(target.host[:network])
      else
        jack_id = target.spare_jack[:object]['id']
        result = game.plant_device!(jack_id)
        assert_equal :ok, result[:status], "#{target.finding}: plant the drop box"
        foothold = game.foothold_id_for(jack_id)
      end
      game.scan_network!(foothold, target.host[:network])
      game.scan_host!(foothold, target.pc_id)
      ([target.service] + target.decoys.map(&:first)).uniq.each { |s| game.check_service!(foothold, target.pc_id, s) }
      game.save!
      foothold
    end

    def confirm!(game, foothold, finding)
      game.reload
      result = game.confirm_finding!(foothold, finding)
      assert_equal :ok, result[:status], "#{finding}: confirm"
      game.save!
      result
    end

    def use_card(game, foothold, finding, card)
      post network_technique_game_url(game), params: { foothold: foothold, finding_id: finding, item_id: card['id'] },
                                             as: :json
      response.parsed_body
    end

    def fitting_card(target)
      target.cards.find { |c| target.fitting?(c) } || flunk("#{target.finding}: no fitting card")
    end

    # Two different wrong cards on the real finding, both refused.
    def two_wrong_cards!(target, game, foothold)
      wrong = target.cards.reject { |c| target.fitting?(c) }.first(2)
      assert_equal 2, wrong.length, "#{target.finding}: two wrong cards"
      wrong.each do |card|
        assert_match(/\Awrong_/, use_card(game, foothold, target.finding, card)['reason'].to_s, target.finding)
      end
    end

    # The session the way a player gets one from the laptop.
    def open_session!(target, game)
      foothold = reach_findings!(target, game)
      confirm!(game, foothold, target.finding)
      assert_equal true, use_card(game, foothold, target.finding, fitting_card(target))['success'],
                   "#{target.finding}: technique"
      game.reload
      assert_not_nil game.send(:session_access, target.pc_id), "#{target.finding}: no session"
      foothold
    end

    def credentials(target)
      target.owner.fetch('creds').values_at('username', 'password')
    end

    # The dealt password typed at the keyboard.
    def keyboard_sign_in!(target, game)
      walk_to_pc!(target, game)
      username, password = credentials(target)
      post login_game_url(game), params: { pc_id: target.pc_id, username: username, password: password }, as: :json
      assert_equal 200, response.status, "#{target.finding}: keyboard sign-in status"
      assert_equal true, response.parsed_body['success'], "#{target.finding}: keyboard sign-in"
    end

    def each_hash(node, &block)
      case node
      when Hash
        yield node
        node.each_value { |v| each_hash(v, &block) }
      when Array
        node.each { |v| each_hash(v, &block) }
      end
    end

    def assert_no_password(target, what)
      _, password = credentials(target)
      assert_not response.body.include?(password.to_json[1..-2]), "#{target.finding}: password in #{what}"
    end

    # ---- cases ----------------------------------------------------------------------------------------------------

    test 'every hackable PC is a target, with an owner with creds, an access point, a fitting card and a decoy' do
      self.class.targets.group_by(&:folder).each do |folder, targets|
        hackable = NetworkModel.hosts_on_all(self.class.data(folder)).flat_map do |h|
          h[:services].to_a.flat_map do |s|
            Array(s['weaknesses']).map { |w| NetworkModel.finding_id(h[:id], s['name'], w['id']) }
          end
        end
        wired = WIRED.select { |mission, _| mission == folder }.map(&:last)
        listed = (targets + self.class.staff_targets.select { |t| t.folder == folder }).map(&:finding) + wired
        assert_equal listed.uniq.sort, hackable.sort, "#{folder}: hackable PCs and targets differ"
      end
      self.class.targets.each do |target|
        assert target.owner&.dig('creds', 'password').present?, "#{target.finding}: owner creds"
        assert_not_nil target.access_point, "#{target.finding}: access point"
        assert target.cards.any? { |c| target.fitting?(c) }, "#{target.finding}: fitting card"
        assert target.cards.any? { |c| !target.fitting?(c) }, "#{target.finding}: wrong card"
        assert_not_empty target.decoys, "#{target.finding}: decoy"
      end
    end

    test '0 at least five things can be hacked, with at least four techniques' do
      targets = self.class.targets
      used = targets.map { |t| fitting_card(t)['technique_card'] }.uniq
      assert_operator used.length, :>=, 4, 'techniques'

      # The fifth: a keylogger on the mess PC lead catches the sign-in that opens that PC.
      first = targets.first
      # The catch is a row on the person who signs in there: it goes into the capture log under their account.
      bug = first.object('mess_pc_bug')
      pc = first.object('mess_pc')
      assert_equal 'keylogger', bug['requiresItem']
      assert_equal 'mess_pc', bug.dig('affordance', 'busyBlocksFitting', 'of'), 'the lead belongs to another PC'
      user = Game.scenario_room_npcs(first.data).find { |n| n['id'] == pc['owner'] }
      catches = Array(user['eventMappings']).filter_map { |m| m['addCapture'] }.select { |c| c['targetId'] == 'mess_pc_keys' }
      assert_equal user.dig('creds', 'username'), catches.sole['address'], 'the capture is for another account'
      # A sign-in PC takes the account itself; a locked one takes the same password. Compared without printing.
      opens = if pc['lockType'] == 'login'
                Array(pc.dig('access', 'people')).include?(user['id']) && user.dig('creds', 'password').present?
      else
                user.dig('creds', 'password') == pc['requires']
      end
      assert opens, 'the keylogger capture does not open the mess PC'
      fitted = Array(user['captureProof']).select { |p| p['on'] == 'mess_pc_bug' }.map { |p| p['planted'] }
      loggers = []
      each_hash(first.data) { |h| loggers << h['id'] if h['type'] == 'keylogger' && h['id'] }
      assert_not_empty loggers, 'no keylogger in the mission'
      assert_empty loggers.uniq - fitted, 'a keylogger that catches nothing on the mess PC'
      assert_operator targets.map(&:pc_id).uniq.length + 1, :>=, 5, 'things to hack'
    end

    test '0 the laptop has a route to a clue about each suspect' do
      self.class.targets.select { |t| t.pays[:log] }.each do |target|
        assert_equal 5, suspects(target).length
        game = new_game(target)
        take!(target, game, open_session!(target, game), 'with a session')
      end
      assert(self.class.targets.any? { |t| t.pays[:log] }, 'no clue log on any target')
    end

    test '1 session: the laptop session pays with no visit to the PC, and a code read there opens the next lock' do
      unvisited = 0
      self.class.targets.each do |target|
        game = new_game(target)
        foothold = open_session!(target, game)
        take!(target, game, foothold, 'with a session')
        # Some PCs sit in a room the walk to the access point passes through.
        unless path_to(target.data, target.access_point[:room]).include?(target.pc_room)
          unvisited += 1
          assert_not game.reload.send(:player_reached_room?, target.pc_room), "#{target.finding}: the walk entered the room"
        end
        use_code!(target, game)
      end
      assert_operator unvisited, :>, 0, 'no PC is hacked from outside a room the player has not entered'
    end

    test '2 walk-up: the dealt password at the keyboard pays without a session by technique' do
      self.class.targets.reject(&:headless?).each do |target|
        game = new_game(target)
        keyboard_sign_in!(target, game)
        take!(target, game, nil, 'at the keyboard')
        use_code!(target, game)
      end
    end

    test '3 both routes, in either order, then reload and take again: earned once' do
      self.class.targets.reject(&:headless?).each do |target|
        [%i[session keyboard], %i[keyboard session]].each do |order|
          game = new_game(target)
          order.each do |step|
            stand_in!(target, game, target.access_point[:room]) if step == :session
            foothold = step == :session ? open_session!(target, game) : keyboard_sign_in!(target, game) && nil
            take!(target, game, foothold, "after #{step} (#{order.join(' then ')})")
          end
          game = Game.find(game.id)
          get scenario_game_url(game)
          assert_response :success
          keyboard_sign_in!(target, game)
          take!(target, game, nil, "after a reload (#{order.join(' then ')})")
        end
      end
    end

    test '4 no session: the PC, its log and its break-in are refused' do
      self.class.targets.each do |target|
        game = new_game(target)
        pays = target.pays
        open_pc(target, game, nil)
        assert_not_equal 200, response.status, "#{target.finding}: the PC opened"
        assert_not response.body.include?(target.code), "#{target.finding}: code in the refusal" if pays[:note]
        if pays[:log]
          post log_read_game_url(game), params: { object_id: pays[:log] }, as: :json
          assert_not_equal 200, response.status, "#{target.finding}: the log opened"
        end
        if pays[:breakin]
          post deduction_breakin_game_url(game), params: { suspect: pays[:breakin], topic: pays[:topic] }, as: :json
          assert_not_equal true, response.parsed_body['found'], "#{target.finding}: break-in"
        end
        assert_empty earned(game).grep(/_belongings_/), "#{target.finding}: clue earned"
      end
    end

    test '5 the owner creds are not served' do
      self.class.targets.each do |target|
        game = new_game(target)

        get scenario_game_url(game)
        assert_response :success
        assert_no_password(target, 'the bootstrap')
        each_hash(response.parsed_body) do |h|
          assert_not h['id'] == target.owner_id && (h.key?('creds') || h.key?('password')),
                     "#{target.finding}: owner secret in the bootstrap"
        end

        walk_to_pc!(target, game)
        npc_room = target.data['rooms'].find { |_, r| Array(r['npcs']).any? { |n| n['id'] == target.owner_id } }&.first ||
                   target.owner['roomId']
        rooms = [target.pc_room, npc_room].compact.uniq
        game.player_state['unlockedRooms'] |= rooms
        game.save!
        rooms.each do |room|
          get room_game_url(game, room_id: room)
          assert_response :success
          each_hash(response.parsed_body) do |h|
            assert_not h.key?('creds'), "#{target.finding}: creds in the fetch of #{room}"
            assert_not h['id'] == target.owner_id && h.key?('password'), "#{target.finding}: password in #{room}"
          end
        end

        get capture_secrets_game_url(game)
        assert_response :success
        assert_no_password(target, 'capture_secrets')

        # A headless PC has no sign-in screen. An owner who writes the password down leaves it on a note at the
        # keyboard by design, so that PC is asked for its accounts as the laptop's sign-in screen asks.
        next if target.headless?

        writes_down = target.owner.dig('habits', 'writesDown') == true
        remote = writes_down ? { foothold: reach_findings!(target, game) } : {}
        get login_accounts_game_url(game), params: { pc_id: target.pc_id }.merge(remote)
        assert_response :success
        assert_no_password(target, 'login_accounts')
        each_hash(response.parsed_body) do |h|
          h.each { |k, v| assert v.blank?, "#{target.finding}: sticky note served" if k.to_s.match?(/postit/i) }
        end
      end
    end

    test '6 two wrong cards leave it open: the right card still works, and so does the keyboard' do
      self.class.targets.each do |target|
        assert_not target.weakness.key?('fixedIf'), "#{target.finding}: the way in can close"

        game = new_game(target)
        foothold = reach_findings!(target, game)
        confirm!(game, foothold, target.finding)
        two_wrong_cards!(target, game, foothold)
        assert_equal true, use_card(game, foothold, target.finding, fitting_card(target))['success'],
                     "#{target.finding}: the right card after two wrong ones"
        take!(target, game, foothold, 'after two wrong cards')
        next if target.headless?

        keyboard_sign_in!(target, game)
        take!(target, game, nil, 'at the keyboard after two wrong cards')
        use_code!(target, game)
      end
    end

    test '8 a wrong card on the real finding is refused wrong_*, and a card on a decoy is not' do
      self.class.targets.each do |target|
        game = new_game(target)
        foothold = reach_findings!(target, game)
        confirm!(game, foothold, target.finding)
        wrong = target.cards.reject { |c| target.fitting?(c) }
        assert_operator wrong.length, :>=, 2, "#{target.finding}: two wrong cards"

        first = use_card(game, foothold, target.finding, wrong[0])
        assert_equal false, first['success'], target.finding
        assert_match(/\Awrong_/, first['reason'], target.finding)
        # The first reply carries no finding (the browser's event uses the id it sent); the second different
        # wrong card's reply carries the finding row.
        second = use_card(game, foothold, target.finding, wrong[1])
        assert_match(/\Awrong_/, second['reason'], target.finding)
        assert_equal target.finding, second.dig('finding', 'id'), "#{target.finding}: reply finding id"

        target.decoys.each do |_service, decoy|
          unconfirmed = use_card(game, foothold, decoy, wrong[0])
          assert_equal false, unconfirmed['success'], decoy
          assert_not_includes unconfirmed['reason'], 'wrong_', "#{decoy}: unconfirmed"
          confirm!(game, foothold, decoy)
          target.cards.each do |card|
            body = use_card(game, foothold, decoy, card)
            assert_equal false, body['success'], decoy
            assert_not_includes body['reason'], 'wrong_', "#{decoy}: confirmed false"
          end
        end
      end
    end

    test '9 still open when the game is loaded again after two wrong cards' do
      self.class.targets.each do |target|
        game = new_game(target)
        foothold = reach_findings!(target, game)
        confirm!(game, foothold, target.finding)
        two_wrong_cards!(target, game, foothold)

        game = Game.find(game.id)
        get scenario_game_url(game)
        assert_response :success
        assert_equal true, use_card(game, foothold, target.finding, fitting_card(target))['success'],
                     "#{target.finding}: after reload"
      end
    end

    test '10 staff PC: the card and the keyboard both open it, two wrong cards do not close it, no password is served' do
      self.class.staff_targets.each do |target|
        game = new_game(target)
        open_pc(target, game, nil)
        assert_not_equal 200, response.status, "#{target.finding}: opened with no session"

        foothold = reach_findings!(target, game)
        confirm!(game, foothold, target.finding)
        two_wrong_cards!(target, game, foothold)
        assert_equal true, use_card(game, foothold, target.finding, fitting_card(target))['success'], target.finding
        open_pc(target, game, foothold)
        assert_equal 200, response.status, "#{target.finding}: the PC would not open with a session"

        game = new_game(target)
        keyboard_sign_in!(target, game)
        open_pc(target, game, nil)
        assert_equal 200, response.status, "#{target.finding}: the PC would not open at the keyboard"

        game = new_game(target)
        secrets = target.host[:object].dig('access', 'people').map do |id|
          Game.scenario_room_npcs(target.data).find { |n| n['id'] == id }.dig('creds', 'password')
        end
        walk_to_pc!(target, game)
        [scenario_game_url(game), capture_secrets_game_url(game), login_accounts_game_url(game, pc_id: target.pc_id)].each do |url|
          get url
          assert_response :success
          secrets.each { |s| assert_not response.body.include?(s.to_json[1..-2]), "#{target.finding}: a password is served" }
        end
      end
    end

    # eh03: the ship's sign-ins are split, so a password found for one PC opens no other. Only the captain's ship login
    # is shared: the autopilot and the engine PC.
    test '7 ship: each sign-in opens its own PC, and the ship login also opens the engine PC' do
      ship = self.class.targets.select { |t| t.folder == 'eh03_dead_reckoning' }
      skip 'no eh03 targets' if ship.empty?
      assert_equal ship.length, ship.map { |t| credentials(t).last }.uniq.length, 'two PCs share a password'

      ship.reject(&:headless?).permutation(2) do |found, other|
        game = new_game(other)
        walk_to_pc!(other, game)
        [credentials(found), [credentials(other).first, credentials(found).last]].each do |username, password|
          post login_game_url(game), params: { pc_id: other.pc_id, username: username, password: password }, as: :json
          assert_not_equal true, response.parsed_body['success'], "#{found.pc_id}'s sign-in opened #{other.pc_id}"
        end
      end

      tiles = { 'satlink_terminal' => 'Ship crew', 'autopilot_pc' => 'Bridge watch' }
      ship.select { |t| tiles.key?(t.pc_id) }.each do |target|
        game = new_game(target)
        keyboard_sign_in!(target, game)
        get login_accounts_game_url(game), params: { pc_id: target.pc_id }
        assert_response :success
        names = Array(response.parsed_body['loginAccounts']).map { |tile| tile['displayName'] }
        assert_includes names, tiles[target.pc_id], "#{target.pc_id}: its account tile"
      end

      autopilot = ship.find { |t| t.pc_id == 'autopilot_pc' }
      engine = autopilot.object('engine_pc')
      assert_equal 'login', engine['lockType']
      attempts = ship.to_h { |t| [t.pc_id, credentials(t)] }
      game = new_game(autopilot)
      stand_in!(autopilot, game, autopilot.room_of('engine_pc'))
      attempts.sort_by { |pc, _| pc == 'autopilot_pc' ? 1 : 0 }.each do |pc, (username, password)|
        post login_game_url(game), params: { pc_id: 'engine_pc', username: username, password: password }, as: :json
        assert_equal pc == 'autopilot_pc', response.parsed_body['success'] == true, "engine PC with #{pc}'s sign-in"
      end
    end
  end
end
