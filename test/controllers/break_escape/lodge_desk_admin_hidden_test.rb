require 'test_helper'
require 'cgi'

module BreakEscape
  # EH1 front desk: the desk PC has a settings file that holds its administrator's password. Until a
  # player signed in as the desk account reads it, neither that password nor the administrator's name
  # (account name and display name) is in the page, the sign-in picker or any reply. Everything goes
  # through the real routes, and the values are read from the game at run time.
  #
  # A failure names the reply and what was found in it. It never prints a password or a reply.
  class LodgeDeskAdminHiddenTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    PC = 'front_desk_pc'.freeze
    DESK = 'lodge_frontdesk'.freeze
    ADMIN = 'lodge_desk_admin'.freeze
    JACK = 'lodge_hall_jack'.freeze
    NETWORK = 'office_lan'.freeze
    FINDING = "#{PC}.this_machine.desk_conf_password".freeze
    LOG = 'lodge_proxy_log'.freeze

    def build_game(role)
      # The standalone controller's own player, so the game page is served to them as it is in play.
      player = DemoUser.first_or_create!(handle: 'demo_player')
      Game.where(mission: break_escape_missions(:ceo_exfil), player: player).delete_all
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: player, scenario_data: data)
      preference = PlayerPreference.find_or_create_by!(player: player)
      sprite = PlayerPreference::AVAILABLE_SPRITES.find do |name|
        preference.selected_sprite = name
        preference.sprite_valid_for_scenario?(@game.scenario_data)
      end
      preference.update!(selected_sprite: sprite)
      assert_equal :ok, @game.choose_difficulty!('normal')[:status], 'difficulty' if @game.difficulty_choice_needed?
      assert_equal :ok, @game.choose_player_role!(role)[:status], "role #{role}"
      @game.player_state['unlockedRooms'] = room_ids
      @game.player_state['currentRoom'] = 'lodge_foyer'
      @game.save!
    end

    # Every room in the scenario, so a room added later is scanned too.
    def room_ids
      @game.scenario_data['rooms'].keys
    end

    def role_ids
      build_game('technician')
      @game.player_roles.map { |r| r['id'] }
    end

    def path(suffix = nil)
      ["/break_escape/games/#{@game.id}", suffix].compact.join('/')
    end

    def account(npc_id)
      @game.send(:account_npcs).find { |n| n['id'] == npc_id } || flunk("no account #{npc_id}")
    end

    def sign_in(npc_id)
      creds = account(npc_id)['creds']
      post path('login'), params: { pc_id: PC, username: creds['username'], password: creds['password'] }, as: :json
      response.parsed_body['success'] == true
    end

    # { what it is => the string that must not show }
    def secrets
      admin = account(ADMIN)
      { 'password' => admin['creds']['password'], 'account name' => admin['creds']['username'],
        'display name' => admin['displayName'] }
    end

    # Each value as written, HTML-escaped (the page) and JSON-escaped (a reply or an inline script).
    def found_in_reply
      text = response.body.downcase
      secrets.select do |_, value|
        [value, CGI.escapeHTML(value), value.to_json[1..-2]].any? { |form| text.include?(form.downcase) }
      end.keys
    end

    # An empty value would match every reply, and a missing one could not be searched for.
    def assert_secrets_present
      blank = secrets.count { |_, value| !value.is_a?(String) || value.strip.empty? }
      assert_equal 0, blank, "#{blank} of the three searched values missing or empty"
    end

    def refused(reply, status)
      refute_shown(reply)
      assert_equal status, response.status, "#{reply} reply: status"
    end

    CAPTURE_SCREENS = %w[signin password].freeze

    def captured_passwords(screen)
      get path('captured_passwords'), params: { screen: screen, target: PC, hints: 1 }
    end

    def captured_passwords_show_nothing(stage)
      CAPTURE_SCREENS.each do |screen|
        captured_passwords(screen)
        refused("captured passwords (#{screen}, #{stage})", 200)
      end
    end

    def room_objects(list)
      Array(list).flat_map { |obj| [obj] + room_objects(obj['contents']) }
    end

    # The routes that refuse the desk account, or have nothing held yet.
    def refusals_before_the_file(foothold)
      { 'pc' => PC, 'foothold' => foothold }.compact.each do |route, id|
        post path('network/confirm'), params: { route => id, finding_id: FINDING }, as: :json
        refused("confirm by #{route}", 404)
        post path('network/technique'), params: { route => id, finding_id: FINDING, item_id: 'any_card' }, as: :json
        refused("technique by #{route}", 404)
      end
      post path('harvest_credentials'), params: { pc_id: PC }, as: :json
      refused('harvest', 422)
      assert_equal 'not_admin', response.parsed_body['reason'], 'harvest reply: reason'
    end

    def scan_the_desk_pc(foothold)
      # Nothing listens on the desk PC today. If that changes, its services are checked here too.
      post path('network/scan'), params: { foothold: foothold, host_id: PC }, as: :json
      refute_shown 'desk PC scan'
      if response.successful?
        services = Array(response.parsed_body.dig('host', 'services')).filter_map { |s| s['name'] }
        services.each_with_index do |service, i|
          send_to "desk PC service check #{i + 1}", 'network/check', { foothold: foothold, host_id: PC, service: service }
        end
      else
        assert_equal 'not_needed', response.parsed_body['reason'], 'desk PC scan reply: reason'
        post path('network/check'), params: { foothold: foothold, host_id: PC, service: 'smb' }, as: :json
        refused('desk PC service check', 404)
      end
    end

    def other_sign_in_pcs
      objects = @game.scenario_data['rooms'].values.flat_map { |room| Array(room['objects']) }
      pcs = objects.select { |o| BreakEscape::Game.login_pc?(o) }.filter_map { |o| o['id'] } - [PC]
      assert pcs.any?, 'no other sign-in PC'
      served = pcs.each_with_index.count do |pc, i|
        get path('login_accounts'), params: { pc_id: pc }
        refute_shown("sign-in picker #{i + 1}")
        assert_includes [200, 403, 404], response.status, "sign-in picker #{i + 1} reply: status"
        response.successful?
      end
      assert served.positive?, "none of #{pcs.size} sign-in pickers was served"
    end

    def other_replies
      fetch 'writable cards', 'writable_cards'
      fetch 'objectives', 'objectives'
      fetch 'technique deductions', 'technique_deductions'
      fetch 'technique hints', 'technique_hints'

      room = @game.find_login_pc(PC)[:room_id]
      people = Array(@game.scenario_data['rooms'][room]['npcs'])
               .select { |n| n['storyPath'].present? && !n.to_json.include?('ded_l_secretary_line') }
      assert people.any?, 'no one with a story at the desk'
      people.each_with_index { |npc, i| fetch "ink #{i + 1}", 'ink', npc: npc['id'] }

      readers = @game.scenario_data['rooms'].values.flat_map { |r| room_objects(r['objects']) }
                     .select { |o| o['type'] == 'ops_log_terminal' }.filter_map { |o| o['id'] } - [LOG]
      assert readers.any?, 'no other log reader'
      readers.each_with_index do |reader, i|
        get path('log_rows'), params: { object_id: reader }
        refute_shown("log reader #{i + 1}")
        assert_includes [200, 404], response.status, "log reader #{i + 1} reply: status"
      end
    end

    def refute_shown(reply)
      found = found_in_reply
      assert found.empty?, "#{reply} reply: the administrator's #{found.join(' and ')} found"
    end

    def fetch(reply, suffix, **params)
      get path(suffix), params: params.presence
      # Scanned first: an error reply must not carry them either.
      refute_shown(reply)
      assert_response :success, "#{reply} reply: status #{response.status} #{response.location}"
    end

    def send_to(reply, suffix, params)
      post path(suffix), params: params, as: :json
      refute_shown(reply)
      assert_response :success, "#{reply} reply: status #{response.status} #{response.parsed_body.is_a?(Hash) ? response.parsed_body.values_at('reason', 'error').compact.join(' ') : response.location}"
    end

    # The network drop box the chosen role starts with, plugged into the hall socket.
    def plant_drop_box
      send_to 'plant', 'network/plant', { jack_id: JACK }
      foothold = response.parsed_body.dig('foothold', 'id')
      assert foothold, 'plant reply: no foothold'
      send_to 'network scan', 'network/scan', { foothold: foothold, network_id: NETWORK }
      fetch 'network', 'network', foothold: foothold
      assert response.body.include?(PC), 'network reply: the desk PC is not listed'
      foothold
    end

    def drop_box
      Array(@game.player_state['inventory']).find { |i| (i['scenarioData'] || i)['rogueDevice'] }
    end

    # A role that starts without a drop box can be given one in play, so the scenario's own is put
    # in its bag here and its network replies are checked too.
    def hand_over
      return if drop_box

      found = BreakEscape::NetworkModel.rogue_device_definitions(@game.scenario_data).first
      assert found, 'no drop box in the scenario for this role'
      @game.player_state['inventory'] = Array(@game.player_state['inventory']) + [found[:item].deep_dup]
      @game.save!
    end

    def before_the_file(foothold)
      fetch 'page', nil
      fetch 'game', 'scenario'
      room_ids.each { |room| fetch "room #{room}", "room/#{room}" }
      fetch 'sign-in picker', 'login_accounts', pc_id: PC
      assert response.body.include?(account(DESK)['creds']['username']), 'sign-in picker: no desk tile'
      fetch 'remote sign-in picker', 'login_accounts', pc_id: PC, foothold: foothold if foothold
      post path('login'), params: { pc_id: PC, username: account(DESK)['creds']['username'], password: 'wrong' }, as: :json
      refute_shown 'wrong sign-in'
      captured_passwords_show_nothing 'before signing in'
      assert sign_in(DESK), 'sign-in: the desk account could not sign in'
      refute_shown 'sign-in'
      fetch 'desk PC contents', "container/#{PC}"
      fetch 'mail link log', 'log_rows', object_id: LOG
      fetch 'sign-in picker after signing in', 'login_accounts', pc_id: PC
      fetch 'keyring', 'keyring'
      fetch 'network after signing in', 'network', foothold: foothold if foothold
      send_to 'other looks', 'network/look', { pc: PC, via: %w[sudo cron perms] }
      fetch 'game after signing in', 'scenario'
      captured_passwords_show_nothing 'signed in'
      refusals_before_the_file(foothold)
      scan_the_desk_pc(foothold)
      other_sign_in_pcs
      other_replies
      captured_passwords_show_nothing 'after the other routes'
    end

    def read_the_file
      post path('network/look'), params: { pc: PC, via: %w[config] }, as: :json
      assert_response :success, "look reply: status #{response.status}"
    end

    test 'the administrator is nowhere until the settings file is read, then the sign-in works' do
      roles = role_ids
      assert roles.any?, 'the scenario gives no player roles'
      roles.each do |role|
        build_game(role)
        assert_secrets_present
        hand_over
        before_the_file(plant_drop_box)

        read_the_file
        assert_includes response.parsed_body['findings'].map { |f| f['id'] }, FINDING, "#{role}: no finding"
        found = found_in_reply
        assert found.include?('password') && found.include?('account name'),
               "#{role}: look reply gives only #{found.inspect}"
        CAPTURE_SCREENS.each do |screen|
          captured_passwords(screen)
          assert_response :success, "#{role}: captured passwords (#{screen}) status"
          assert found_in_reply.include?('password'), "#{role}: captured passwords (#{screen}) lacks the password"
        end
        # The keyring is meant to name what the player now holds, so the display name search can hit.
        get path('keyring')
        assert_response :success, "#{role}: keyring status"
        assert found_in_reply.include?('display name'), "#{role}: keyring lacks the display name"
        assert sign_in(ADMIN), "#{role}: the administrator could not sign in"
      end
    end

    test 'wrong sign-ins never lock the player out of the desk PC' do
      build_game('technician')
      12.times do
        post path('login'), params: { pc_id: PC, username: account(DESK)['creds']['username'], password: 'wrong' }, as: :json
      end
      assert sign_in(DESK), "right sign-in after 12 wrong ones: status #{response.status}"
    end
  end
end
