# frozen_string_literal: true

require 'test_helper'

# EH laptop route: a guest's PC can be opened from the laptop (open Wi-Fi, scan, check, confirm, technique card) or
# signed in to at its keyboard. Each target row gets the same cases. Ids and secrets are read from the rendered
# scenario at runtime; no password is printed. Add a mission by adding rows to TARGETS.
module BreakEscape
  class EhLaptopRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    # [scenario folder, finding id (pc.service.weakness)]
    # eh02's rows live on their own branch; the sets are joined at merge.
    TARGETS = [
      %w[eh03_dead_reckoning satlink_terminal.signin.crew_login],
      %w[eh03_dead_reckoning autopilot_pc.maintenance.maker_login],
      %w[eh04_rlyeh bell_laptop.remote.old_remote]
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

      def shut_global
        "lap_#{pc_id}_shut"
      end

      def host
        NetworkModel.hosts_on_all(data).find { |h| h[:id] == pc_id }
      end

      def pc_room
        AccessIdentities.room_objects(data).find { |e| e[:object]['id'] == pc_id }[:room_id]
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
          e[:object]['wifiAp'] == true && NetworkModel.network_of(e[:object], data['rooms'][e[:room_id]]) == host[:network]
        end
      end

      def cards
        NetworkModel.technique_items(data).map { |t| t[:item] }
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
      TARGETS.map { |folder, finding| Target.new(folder, finding, data(folder)) }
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

    # A fresh game standing by the access point, with the start items, having walked only the way there.
    def new_game(target)
      room = target.access_point[:room_id]
      state = { 'currentRoom' => room, 'unlockedRooms' => path_to(target.data, room), 'encounteredNPCs' => [],
                'globalVariables' => {},
                'inventory' => Array(target.data['startItemsInInventory']).map(&:deep_dup) }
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

    def assert_no_password(target, what)
      _, password = credentials(target)
      assert_not response.body.include?(password.to_json[1..-2]), "#{target.finding}: password in #{what}"
    end

    # ---- cases ----------------------------------------------------------------------------------------------------

    test 'the targets have a cell to claim, an owner with creds, an access point, a fitting card and a decoy' do
      self.class.targets.each do |target|
        assert_not_empty target.rows, "#{target.finding}: no remote route"
        assert target.owner&.dig('creds', 'password').present?, "#{target.finding}: owner creds"
        assert_not_nil target.access_point, "#{target.finding}: access point"
        assert target.cards.any? { |c| target.fitting?(c) }, "#{target.finding}: fitting card"
        assert target.cards.any? { |c| !target.fitting?(c) }, "#{target.finding}: wrong card"
        assert_not_empty target.decoys, "#{target.finding}: decoy"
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

    test '6 shut: the card answers fixed, the keyboard still signs in and the cell is still earned' do
      self.class.targets.each do |target|
        game = new_game(target)
        foothold = reach_findings!(target, game)
        confirm!(game, foothold, target.finding)
        set_global!(game, target.shut_global)
        assert_equal 'fixed', use_card(game, foothold, target.finding, fitting_card(target))['reason'], target.finding

        keyboard_sign_in!(target, game)
        read_evidence!(target, game)
        claim_all(target, game, 'when shut')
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

    test '9 shut stays fixed when the game is loaded again' do
      self.class.targets.each do |target|
        game = new_game(target)
        foothold = reach_findings!(target, game)
        confirm!(game, foothold, target.finding)
        set_global!(game, target.shut_global)
        assert_equal 'fixed', use_card(game, foothold, target.finding, fitting_card(target))['reason'], target.finding

        game = Game.find(game.id)
        get scenario_game_url(game)
        assert_response :success
        assert_equal 'fixed', use_card(game, foothold, target.finding, fitting_card(target))['reason'],
                     "#{target.finding}: after reload"
      end
    end

    # A personal (not shared) target: the walk-up tile names the owner even before the player has met them.
    test '10 walk-up tile: the owner shows at the keyboard in a fresh game with nobody met' do
      self.class.targets.reject { |t| t.host[:object]['sharedTile'] }.each do |target|
        game = new_game(target)
        walk_to_pc!(target, game)
        assert_empty Array(game.reload.player_state['encounteredNPCs']), "#{target.finding}: fresh game"
        get login_accounts_game_url(game), params: { pc_id: target.pc_id }
        assert_response :success
        names = Array(response.parsed_body['loginAccounts']).map { |tile| tile['displayName'] }
        assert_includes names, target.owner['displayName'], "#{target.finding}: owner tile"
        assert_no_password(target, 'login_accounts')
      end
    end

    # eh03: one shared crew account (ship_watch) on two PCs. A session on each from one game, the same dealt password
    # at both keyboards, and a ship PC still on the password lock opens with that password as before.
    test '7 ship: one crew account opens both PCs, and a password-lock ship PC still unlocks' do
      ship = self.class.targets.select { |t| t.folder == 'eh03_dead_reckoning' }
      skip 'no eh03 targets' if ship.empty?
      assert_equal %w[ship_watch], ship.map(&:owner_id).uniq, 'one shared account on every ship target'
      assert_equal true, ship.first.owner['accountOnly'], 'ship_watch is account-only'
      ship.each do |t|
        assert_equal 'ship_watch', t.host[:object]['sharedTile'], "#{t.pc_id}: sharedTile"
      end

      game = new_game(ship.first)
      ship.each do |target|
        open_session!(target, game)
        read_evidence!(target, game)
        claim_all(target, game, 'with the shared session')
      end
      ship.each { |target| assert_earned_once(target, game) }

      game = new_game(ship.first)
      ship.each do |target|
        keyboard_sign_in!(target, game)
        get login_accounts_game_url(game), params: { pc_id: target.pc_id }
        assert_response :success
        names = Array(response.parsed_body['loginAccounts']).map { |tile| tile['displayName'] }
        assert_includes names, 'Ship crew', "#{target.pc_id}: the Ship crew tile"
      end

      data = ship.first.data
      _, password = credentials(ship.first)
      other = AccessIdentities.room_objects(data).find do |e|
        e[:object]['lockType'] == 'password' && e[:object]['requires'] == password
      end || flunk('no ship PC left on the password lock')
      game.reload
      game.player_state['unlockedRooms'] |= path_to(data, other[:room_id])
      game.player_state['currentRoom'] = other[:room_id]
      game.save!
      post unlock_game_url(game), params: { targetType: 'object', targetId: other[:object]['id'], method: 'password',
                                            attempt: password }, as: :json
      assert_equal true, response.parsed_body['success'], "#{other[:object]['id']}: password lock"
    end
  end
end
