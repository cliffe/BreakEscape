# frozen_string_literal: true

require 'test_helper'

# Innsmouth: the hotel Wi-Fi has a box in the lobby (the start room) as well as the one on the landing. Joined at the
# lobby box, the player's laptop can look round the bookings laptop through the real routes, and joining at the
# second box changes nothing. Ids and secrets are read from the rendered scenario at runtime; no password is printed.
module BreakEscape
  class Eh02LobbyWifiTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FOLDER = 'eh02_low_season'
    LOBBY_AP = 'lobby_ap'
    LANDING_AP = 'hotel_ap'
    PC = 'booking_pc'
    VIAS = %w[sudo cron perms config].freeze

    def self.data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(Engine.root.join("scenarios/#{FOLDER}/scenario.json.erb"))))
                    .freeze
    end

    def data
      self.class.data
    end

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # ---- helpers ------------------------------------------------------------------------------------------------

    def entry(id)
      AccessIdentities.room_objects(data).find { |e| e[:object]['id'] == id } || flunk("no object #{id}")
    end

    def network
      NetworkModel.network_of(entry(LOBBY_AP)[:object], data['rooms'][entry(LOBBY_AP)[:room]])
    end

    def foothold
      "wifi_#{network}"
    end

    def path_to(room)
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
      flunk("#{room}: not reachable from the start") unless prev.key?(room)
      path = []
      at = room
      while at
        path.unshift(at)
        at = prev[at]
      end
      path
    end

    # The card that fits the bookings laptop's local weakness (it lies in the back office; the test holds it).
    def card
      NetworkModel.technique_items(data).map { |t| t[:item] }.find { |c| c['technique_card'] == 'local_misconfig' } ||
        flunk('no local misconfiguration card')
    end

    # A fresh game as it starts: in the start room, nothing else unlocked.
    def new_game
      held = (Array(data['startItemsInInventory']) + [card]).uniq { |item| item['id'] || item }
      state = { 'currentRoom' => data['startRoom'], 'unlockedRooms' => [data['startRoom']], 'encounteredNPCs' => [],
                'globalVariables' => {}, 'inventory' => held.map(&:deep_dup) }
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: @player, scenario: data, player_state: state)
    end

    def walk_to!(game, room)
      game.reload
      game.player_state['unlockedRooms'] |= path_to(room)
      game.player_state['currentRoom'] = room
      game.save!
    end

    def join(game, ap_id)
      post network_join_game_url(game), params: { ap_id: ap_id }, as: :json
      assert_equal 200, response.status, "#{ap_id}: join status"
      response.parsed_body
    end

    def frontdesk_creds
      npc = Game.scenario_room_npcs(data).find { |n| n['id'] == 'v_frontdesk' } || flunk('no v_frontdesk')
      npc.fetch('creds').values_at('username', 'password')
    end

    def sign_in_at_keyboard!(game)
      walk_to!(game, entry(PC)[:room])
      username, password = frontdesk_creds
      post login_game_url(game), params: { pc_id: PC, username: username, password: password }, as: :json
      assert_equal 200, response.status, 'keyboard sign-in status'
      assert_equal true, response.parsed_body['success'], 'keyboard sign-in'
    end

    # Sweep the hotel network from the foothold and find the bookings laptop on it.
    def sweep!(game)
      post network_scan_game_url(game), params: { foothold: foothold, network_id: network }, as: :json
      assert_response :success
      ids = Array(response.parsed_body.dig('network', 'hosts')).map { |h| h['id'] }
      assert_includes ids, PC, 'the sweep from the Wi-Fi lists the bookings laptop'
    end

    # Look round from the session, then the card on the finding the look turned up gives admin.
    def look_and_escalate!(game)
      post network_look_game_url(game), params: { pc: PC, via: VIAS }, as: :json
      assert_response :success
      findings = Array(response.parsed_body['findings']).map { |f| f['id'] }
      finding = findings.find { |id| id.start_with?("#{PC}.") && id.end_with?('.backup_job') } ||
                flunk("the look found nothing to use (#{findings.length} rows)")

      post network_confirm_game_url(game), params: { pc: PC, finding_id: finding }, as: :json
      assert_response :success
      post network_technique_game_url(game), params: { pc: PC, finding_id: finding, item_id: card['id'] }, as: :json
      assert_equal 'admin', response.parsed_body.dig('session', 'access'), 'the card on the look finding'
    end

    # ---- cases ----------------------------------------------------------------------------------------------------

    test 'the lobby box is in the start room, in the open, on the same network as the landing box' do
      assert_equal data['startRoom'], entry(LOBBY_AP)[:room], 'lobby box in the start room'
      assert_equal [data['startRoom']], path_to(entry(LOBBY_AP)[:room])
      ap = entry(LOBBY_AP)[:object]
      assert_equal true, ap['wifiAp']
      assert_not ap['locked'], 'lobby box locked'
      assert_not ap.key?('revealOnGlobal'), 'lobby box hidden'
      landing = entry(LANDING_AP)
      assert_equal network, NetworkModel.network_of(landing[:object], data['rooms'][landing[:room]])
      assert_equal ap['ssid'], landing[:object]['ssid'], 'one network name'
      assert_includes NetworkModel.hosts_on_all(data).select { |h| h[:network] == network }.map { |h| h[:id] }, PC
    end

    test 'a fresh game joins at the lobby box with no walk' do
      game = new_game
      body = join(game, LOBBY_AP)
      assert_equal true, body['success']
      assert_not body['already']
      assert_equal foothold, body.dig('foothold', 'id')
      assert_includes game.reload.player_state['gainedFootholds'], LOBBY_AP
    end

    test 'joined in the lobby, signed in at the keyboard: the laptop looks round the bookings laptop' do
      game = new_game
      join(game, LOBBY_AP)
      sign_in_at_keyboard!(game)
      sweep!(game)
      look_and_escalate!(game)
    end

    test 'joined in the lobby, the open remote screen gives a session and a look without entering the office' do
      game = new_game
      join(game, LOBBY_AP)
      sweep!(game)
      post network_scan_game_url(game), params: { foothold: foothold, host_id: PC }, as: :json
      assert_response :success
      post network_check_game_url(game), params: { foothold: foothold, host_id: PC, service: 'screen' }, as: :json
      assert_response :success
      finding = "#{PC}.screen.booking_screen"
      post network_confirm_game_url(game), params: { foothold: foothold, finding_id: finding }, as: :json
      assert_response :success
      screen_card = NetworkModel.technique_items(data).map { |t| t[:item] }.find do |c|
        svc = NetworkModel.hosts_on_all(data).find { |h| h[:id] == PC }[:services].find { |s| s['name'] == 'screen' }
        NetworkModel.technique_matches?(NetworkModel.techniques(data)[c['technique_card']], svc, svc['weaknesses'].first)
      end || flunk('no card fits the open screen')
      game.reload
      game.player_state['inventory'] = Array(game.player_state['inventory']) + [screen_card.deep_dup]
      game.save!
      post network_technique_game_url(game), params: { foothold: foothold, finding_id: finding, item_id: screen_card['id'] },
                                             as: :json
      assert_equal true, response.parsed_body['success'], 'the open screen'
      look_and_escalate!(game)
      assert_not game.reload.player_state['unlockedRooms'].include?(entry(PC)[:room]), 'the office was entered'
    end

    test 'joining at the second box changes nothing, in either order, and survives a reload' do
      [[LOBBY_AP, LANDING_AP], [LANDING_AP, LOBBY_AP]].each do |first, second|
        game = new_game
        walk_to!(game, entry(first)[:room])
        assert_equal foothold, join(game, first).dig('foothold', 'id'), "#{first}: foothold"
        before = game.reload.player_state['footholds'].deep_dup
        inventory = game.player_state['inventory'].length

        walk_to!(game, entry(second)[:room])
        body = join(game, second)
        assert_equal true, body['already'], "#{second} after #{first}"
        assert_equal foothold, body.dig('foothold', 'id')
        game.reload
        assert_equal before, game.player_state['footholds'], "#{second} after #{first}: footholds"
        assert_equal inventory, game.player_state['inventory'].length, "#{second} after #{first}: a second link item"
        assert_equal [first, second].sort, (game.player_state['gainedFootholds'] & [first, second]).sort

        game = Game.find(game.id)
        get scenario_game_url(game)
        assert_response :success
        assert game.reload.player_state['footholds'].key?(foothold), 'foothold after reload'
        assert_equal true, join(game, second)['already'], 'join after reload'
      end
    end
  end
end
