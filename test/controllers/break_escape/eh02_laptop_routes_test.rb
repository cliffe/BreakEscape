# frozen_string_literal: true

require 'test_helper'

# EH laptop route: a guest's PC can be opened from the laptop (open Wi-Fi, scan, check, confirm, technique card) or
# signed in to at its keyboard. Each target row gets the same cases. Ids and secrets are read from the rendered
# scenario at runtime; no password is printed. Add a mission by adding rows to TARGETS.
module BreakEscape
  class Eh02LaptopRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    # [scenario folder, finding id (pc.service.weakness)]. A service given as * is looked up by the weakness id.
    TARGETS = [
      %w[eh02_low_season grace_laptop.screen.screen_open],
      %w[eh02_low_season samira_mail.remote_support.support_login],
      %w[eh02_low_season rhys_camera.*.cam_login],
      %w[eh02_low_season colin_finder.*.finder_screen]
    ].freeze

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

      def warned_global
        "lap_#{pc_id}_warned"
      end

      def real_weakness
        svc = host[:services].find { |s| s['name'] == service }
        svc['weaknesses'].find { |w| w['id'] == weakness_id }
      end

      def host
        NetworkModel.hosts_on_all(data).find { |h| h[:id] == pc_id }
      end

      def pc_room
        AccessIdentities.room_objects(data).find { |e| e[:object]['id'] == pc_id }[:room]
      end

      def owner_id
        host[:object].dig('access', 'people').first
      end

      def owner
        Game.scenario_room_npcs(data).find { |n| n['id'] == owner_id }
      end

      # The deduction cells read on this PC that a network session may claim.
      def rows
        DeductionRoutes.intel_facts(data).flat_map do |cell, entry|
          routes = entry.is_a?(Hash) && entry['deduction'].is_a?(Hash) ? Array(entry['deduction']['routes']) : []
          routes.select { |r| r.is_a?(Hash) && r['remotePc'] == pc_id }.map { |r| { cell: cell, route: r } }
        end
      end

      def access_point
        AccessIdentities.room_objects(data).find do |e|
          e[:object]['wifiAp'] == true && NetworkModel.network_of(e[:object], data['rooms'][e[:room]]) == host[:network]
        end
      end

      def cards
        NetworkModel.technique_items(data).map { |t| t[:item] }
      end

      # Cards lying in the hotel, which any role can pick up (role kits are not listed by technique_items).
      def found_cards
        NetworkModel.technique_items(data).select { |t| %w[room container].include?(t[:home]) }.map { |t| t[:item] }
      end

      def fitting?(card)
        svc = host[:services].find { |s| s['name'] == service }
        weakness = svc['weaknesses'].find { |w| w['id'] == weakness_id }
        NetworkModel.technique_matches?(NetworkModel.techniques(data)[card['technique_card']], svc, weakness)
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
      TARGETS.map do |folder, finding|
        pc, service, weakness = finding.split('.')
        if service == '*'
          host = NetworkModel.hosts_on_all(data(folder)).find { |h| h[:id] == pc }
          found = host && host[:services].find { |s| Array(s['weaknesses']).any? { |w| w['id'] == weakness } }
          service = found ? found['name'] : raise("#{folder}: no service on #{pc} has #{weakness}")
        end
        Target.new(folder, [pc, service, weakness].join('.'), data(folder))
      end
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
      room = target.access_point[:room]
      held = (Array(target.data['startItemsInInventory']) + target.cards).uniq { |item| item['id'] || item }
      state = { 'currentRoom' => room, 'unlockedRooms' => path_to(target.data, room), 'encounteredNPCs' => [],
                'globalVariables' => {}, 'inventory' => held.map(&:deep_dup) }
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: @player, scenario: target.data,
                         player_state: state)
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

    # The flags the route triggers wait on, as the browser's sync stores them.
    def read_evidence!(target, game)
      triggers = DeductionRoutes.list(target.data['triggers'])
      target.rows.each do |row|
        trigger = triggers.find { |t| t['id'] == row[:route]['id'] }
        global = trigger && trigger['on'].to_s[/\Aglobal_variable_changed:(.+)\z/, 1]
        next unless global

        value = trigger.dig('where', 'value')
        set_global!(game, global, value.nil? ? true : value)
      end
    end

    def claim(game, row)
      post deduction_fact_game_url(game), params: { fact: row[:cell], via: row[:route]['via'], id: row[:route]['id'] },
                                          as: :json
      assert_response :success
      response.parsed_body['granted'] == true
    end

    def claim_all(target, game, message)
      target.rows.each { |row| assert claim(game, row), "#{target.finding} #{row[:cell]}: refused #{message}" }
    end

    def assert_earned_once(target, game)
      game.reload
      earned = Array(game.player_state.dig('deduction', 'earned'))
      target.rows.each { |row| assert_equal 1, earned.count(row[:cell]), "#{target.finding} #{row[:cell]}: earned" }
    end

    # Join the Wi-Fi, scan, and check the services. Returns the foothold id.
    def reach_findings!(target, game)
      game.reload
      result = game.join_network!(target.access_point[:object]['id'])
      assert_equal :ok, result[:status], "#{target.finding}: join"
      foothold = game.wifi_foothold_id(target.host[:network])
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

    # The session the way a player gets one from the laptop.
    def open_session!(target, game)
      foothold = reach_findings!(target, game)
      confirm!(game, foothold, target.finding)
      assert_equal true, use_card(game, foothold, target.finding, fitting_card(target))['success'],
                   "#{target.finding}: technique"
      game.reload
      assert_not_nil game.send(:session_access, target.pc_id), "#{target.finding}: no session"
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

    # Two different wrong techniques on the real weakness, then what the Handler's first row stores.
    def two_wrong_cards!(target, game, foothold)
      wrong = target.cards.reject { |c| target.fitting?(c) }
      wrong.first(2).each do |card|
        assert_match(/\Awrong_/, use_card(game, foothold, target.finding, card)['reason'].to_s, target.finding)
      end
      set_global!(game, target.warned_global)
    end

    def assert_no_password(target, what)
      _, password = credentials(target)
      assert_not response.body.include?(password.to_json[1..-2]), "#{target.finding}: password in #{what}"
    end

    # ---- cases ----------------------------------------------------------------------------------------------------

    # Innsmouth's cells are dealt per game, so no target lists a cell of its own: the claims below are for any that do.
    test 'the targets have an owner with creds, an access point, a fitting card and a decoy' do
      self.class.targets.each do |target|
        assert target.owner&.dig('creds', 'password').present?, "#{target.finding}: owner creds"
        assert_not_nil target.access_point, "#{target.finding}: access point"
        assert target.cards.any? { |c| target.fitting?(c) }, "#{target.finding}: fitting card"
        assert target.cards.any? { |c| !target.fitting?(c) }, "#{target.finding}: wrong card"
        assert_not_empty target.decoys, "#{target.finding}: decoy"
        # A card that is not a start item must lie where any role can walk to it and take it.
        target.found_cards.each do |card|
          holder = AccessIdentities.room_objects(target.data).find do |e|
            e[:object]['id'] == card['id'] || Array(e[:object]['contents']).any? { |c| c['id'] == card['id'] }
          end
          assert_not holder[:object]['locked'], "#{card['id']}: locked away"
          path_to(target.data, holder[:room]).each do |room|
            assert_not target.data.dig('rooms', room, 'locked'), "#{card['id']}: #{room} is locked"
          end
        end
      end
    end

    test '0 a session on a break-in PC lets the player search it from where they stand' do
      self.class.targets.select { |t| %w[rhys_camera colin_finder].include?(t.pc_id) }.each do |target|
        game = new_game(target)
        game.reload.deal_topic_clues!(seed: 1) # create_access_game stores the scenario undealt
        game.save!
        open_session!(target, game)
        post deduction_breakin_game_url(game), params: { suspect: target.owner_id, topic: 'belongings' }, as: :json
        assert_response :success
        assert_equal true, response.parsed_body['found'], "#{target.finding}: search"
        assert_not game.reload.send(:player_reached_room?, target.pc_room), "#{target.finding}: the walk entered the room"
      end
    end

    test '1 session read: the laptop session earns the cell with no room visit' do
      self.class.targets.each do |target|
        game = new_game(target)
        open_session!(target, game)
        read_evidence!(target, game)
        assert_not game.reload.send(:player_reached_room?, target.pc_room), "#{target.finding}: the walk entered the room"
        claim_all(target, game, 'with a session')
        assert_earned_once(target, game)
      end
    end

    test '2 walk-up: the dealt password at the keyboard earns the cell without a session by technique' do
      self.class.targets.each do |target|
        game = new_game(target)
        keyboard_sign_in!(target, game)
        read_evidence!(target, game)
        claim_all(target, game, 'at the keyboard')
        assert_earned_once(target, game)
      end
    end

    test '3 both routes, in either order, then reload and claim again: earned once' do
      self.class.targets.each do |target|
        [%i[session keyboard], %i[keyboard session]].each do |order|
          game = new_game(target)
          order.each do |step|
            step == :session ? open_session!(target, game) : keyboard_sign_in!(target, game)
            read_evidence!(target, game)
            claim_all(target, game, "after #{step} (#{order.join(' then ')})")
          end
          game = Game.find(game.id)
          get scenario_game_url(game)
          assert_response :success
          target.rows.each { |row| claim(game, row) }
          assert_earned_once(target, game)
        end
      end
    end

    test '4 no session and no room: refused' do
      self.class.targets.each do |target|
        game = new_game(target)
        read_evidence!(target, game)
        assert_not game.reload.send(:player_reached_room?, target.pc_room), "#{target.finding}: the walk entered the room"
        target.rows.each { |row| assert_not claim(game, row), "#{target.finding} #{row[:cell]}: granted" }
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

        get login_accounts_game_url(game), params: { pc_id: target.pc_id }
        assert_response :success
        assert_no_password(target, 'login_accounts')
        each_hash(response.parsed_body) do |h|
          h.each { |k, v| assert v.blank?, "#{target.finding}: sticky note served" if k.to_s.match?(/postit/i) }
        end
      end
    end

    test '6 two wrong cards: the right one still works, the keyboard signs in and the cell is still earned' do
      self.class.targets.each do |target|
        assert_not target.real_weakness.key?('fixedIf'), "#{target.finding}: something can close it"
        game = new_game(target)
        foothold = reach_findings!(target, game)
        confirm!(game, foothold, target.finding)
        two_wrong_cards!(target, game, foothold)
        assert_equal true, use_card(game, foothold, target.finding, fitting_card(target))['success'], target.finding

        keyboard_sign_in!(target, game)
        read_evidence!(target, game)
        claim_all(target, game, 'after two wrong cards')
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

    test '9 the weakness is still open after two wrong cards and a reload' do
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
  end
end
