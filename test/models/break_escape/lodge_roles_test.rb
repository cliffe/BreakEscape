require 'test_helper'

module BreakEscape
  # EH1 lodge slice 4: the four roles and their kits, the kit a game with no role plays with,
  # and the laptop everyone carries. Drives the real eh_lodge scenario. Prints ids only.
  class LodgeRolesTest < ActiveSupport::TestCase
    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    SHARED = %w[card_authority card_default card_forum lodge_attack_laptop lodge_casebook].freeze
    KITS = {
      'examiner' => %w[lockpick fingerprint_kit pin-cracker],
      # Two keyloggers (usb), a drop box and the pocket access point
      'technician' => %w[usb usb drop_box technique_card technique_card rogue_ap],
      'con_artist' => %w[rfid_cloner blank_card blank_card technique_card technique_card],
      'private_eye' => %w[revolver fingerprint_kit]
    }.freeze
    # Which groups each role's page badges: a group is badged when the role brings a technique of it beyond the shared ones.
    BADGES = {
      'examiner' => [],
      'technician' => %w[hacking],
      'con_artist' => %w[social],
      'private_eye' => []
    }.freeze

    def new_game
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: data)
    end

    def held(game)
      game.reload.player_state['inventory']
    end

    def types(items)
      items.map { |i| i['type'] }
    end

    test 'a game with no role has the shared items only: phone, casebook, laptop, field note and two technique cards' do
      items = held(new_game)
      assert_equal SHARED, items.map { |i| i['id'] }.compact.sort
      assert_includes types(items), 'phone'
      assert_equal 6, items.size
    end

    test 'each role adds its own kit to the shared items' do
      shared = held(new_game).size
      KITS.each do |role, kit|
        game = new_game
        assert_equal :ok, game.choose_player_role!(role)[:status], role
        items = held(game)
        assert_equal shared + kit.size, items.size, role
        assert_equal kit.sort, types(items.last(kit.size)).sort, role
        assert_equal role, game.player_state.dig('globalVariables', 'player_role')
      end
    end

    test 'the badges the server works out: hacking for The Hacker, social for The Con Artist, none for the others' do
      game = new_game
      roles = game.player_roles.to_h { |role| [role['id'], role] }
      assert_equal BADGES.keys.sort, roles.keys.sort
      BADGES.each do |id, groups|
        boost = game.role_technique_view(roles.fetch(id))['boost']
        assert_equal %w[hacking social], boost.keys.map(&:to_s).sort, id
        assert_equal groups, boost.select { |_, on| on }.keys.map(&:to_s), id
      end
    end

    test 'the con artist starts with two blanks of one id' do
      game = new_game
      game.choose_player_role!('con_artist')
      assert_equal 2, held(game).count { |i| i['id'] == 'lodge_blank_card' }
      assert_equal 2, game.writable_cards_view.dig(:body, :blankHeld)
    end

    test 'the card window is told the blank item name the scenario gives' do
      game = new_game
      id = game.writable_blank_id
      rename = lambda do |node|
        case node
        when Hash
          node['name'] = 'QR code scam' if node['id'] == id && node['type'] == 'blank_card'
          node.each_value { |v| rename.call(v) }
        when Array then node.each { |v| rename.call(v) }
        end
      end
      rename.call(game.scenario_data)
      assert_equal 'QR code scam', game.writable_cards_view.dig(:body, :blankName)
    end

    test 'the laptop has its apps in order and holds catches' do
      laptop = held(new_game).find { |i| i['id'] == 'lodge_attack_laptop' }
      assert_equal true, laptop.dig('holds', 'captures')
      assert_equal %w[networks notebook capture-log osint-browser cracker blank-card mail],
                   laptop['contents'].map { |app| app.dig('laptopApp', 'kind') }
    end

    test 'both desk docks and the three shared-PC leads take either keylogger of the technician and the one Kwame gives' do
      objects = new_game.scenario_data['rooms'].values.flat_map { |room| room['objects'] || [] }
      docks = objects.select { |o| Array(o['requiresItem']).include?('lodge_keylogger_a') }
      assert_equal %w[lodge_av_dock lodge_bar_pc_lead lodge_catalogue_pc_lead lodge_portal_pc_lead lodge_siobhan_dock], docks.map { |d| d['id'] }.sort
      docks.each do |dock|
        assert_includes dock['requiresItem'], 'lodge_kwame_keylogger', dock['id']
      end
    end
  end
end
