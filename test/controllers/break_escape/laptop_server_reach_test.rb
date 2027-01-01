# frozen_string_literal: true

require 'test_helper'
require 'json'
require_relative '../../support/network_ops_scenario'

module BreakEscape
  # EH1 laptop plan: the page maker, rogue access point and people search run from apps inside a
  # held laptopDesktop laptop. Their server routes check authored data, not where the item sits,
  # so a player carrying the laptop must get the same answers. Uses scenarios/test_eh_laptop
  # (plain JSON despite the extension).
  class LaptopServerReachTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests

    FOOTHOLD = 'jack_office_port'
    TRUE_WEB = 'records_box.admin_page.shipped_login'
    DECOY = 'records_box.admin_page.starter_hint'
    FOLDER = 'records_box.files.open_folder'

    SCENARIO = JSON.parse(
      File.read(File.expand_path('../../../scenarios/test_eh_laptop/scenario.json.erb', __dir__))
    ).freeze

    APPS = %w[app_networks app_catches app_pages app_people app_rogue].freeze

    setup do
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: SCENARIO
      )
    end

    def game_path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    def sync(globals)
      put game_path('sync_state'), params: { globalVariables: globals }, as: :json
      assert_response :success, response.body
    end

    def saved_globals
      @game.reload.player_state['globalVariables'] || {}
    end

    test 'the held start laptop keeps its apps in the inventory the client is sent' do
      get game_path('scenario'), as: :json
      assert_response :success, response.body

      laptop = response.parsed_body['playerInventory'].find { |i| (i['id'] || i.dig('scenarioData', 'id')) == 'eh_laptop' }
      assert laptop, 'the laptop is held'
      data = laptop['scenarioData'] || laptop
      assert_equal true, data['laptopDesktop']
      assert_equal APPS, Array(data['contents']).map { |c| c['id'] }
    end

    # The client asks GET /container only for an item marked `locked: false`; a laptop with no
    # `locked` key opens from the contents it was sent with the inventory (the test above).
    test 'the laptop has no locked key, so it opens from the held contents' do
      laptop = @game.reload.player_state['inventory'].find { |i| (i['id'] || i.dig('scenarioData', 'id')) == 'eh_laptop' }
      assert_not (laptop['scenarioData'] || laptop).key?('locked')
    end

    test 'page maker: a build from the laptop app is recorded' do
      choices = { 'brand' => 'ledgerwell', 'purpose' => 'payslip', 'domainId' => 'd_word', 'logo' => 'crisp',
                  'wording' => 'w_formal', 'fields' => %w[email password], 'padlock' => true }
      post game_path('se/landing_page'),
           params: { pageId: 'payroll_login', targetId: 'lord', choices: choices }, as: :json
      assert_response :success, response.body
      assert_equal true, response.parsed_body['success']
      assert_equal true, @game.reload.player_state.dig('seLandingPages', 'payroll_login', 'built')
    end

    test 'rogue access point: the globals the console writes are saved' do
      sync('ap_ready' => true, 'ap_twin_staff' => true, 'ap_portal_account' => true)
      assert_equal [true, true, true], saved_globals.values_at('ap_ready', 'ap_twin_staff', 'ap_portal_account')
    end

    test 'people search: a noted fact and the browser state are saved' do
      sync('se_intel_dana_town' => true, 'se_osint_state' => { 'visited' => ['friendface'] })
      assert_equal true, saved_globals['se_intel_dana_town']
      assert_equal({ 'visited' => ['friendface'] }, saved_globals['se_osint_state'])
    end

    test 'catches: the capture from the desk note is recorded for the laptop to show' do
      sync('se_captures' => { 'ned' => { 'targetId' => 'ned', 'kind' => 'credential', 'at' => 1 } })
      assert_equal 'n.okafor', response.parsed_body.dig('captures', 'ned', 'address'), response.body
    end

    def rows
      network_view(FOOTHOLD)['footholds'].first['hosts']
                                          .flat_map { |h| h['findings'].to_a }.to_h { |r| [r['id'], r] }
    end

    def reach_records_box
      plant('office_port', 'kit_pocket_ap')
      assert_response :success, response.body
      ops_scan(FOOTHOLD, network_id: 'office_lan')
      ops_scan(FOOTHOLD, host_id: 'records_box')
      %w[admin_page files].each do |service|
        ops_check(FOOTHOLD, host_id: 'records_box', service: service)
        assert_response :success, response.body
      end
    end

    test 'practice machine: with the switch on, the decoy is marked by the same rule as the true findings' do
      reach_records_box
      assert_equal [], rows.values.flat_map(&:keys) & %w[fits missing]
      post game_path('technique_hints'), params: { on: true }, as: :json
      assert_response :success, response.body

      found = rows
      # Untested, and no card here names a product, so nothing is marked
      assert_equal [], found[TRUE_WEB]['fits']
      assert_equal found[TRUE_WEB]['fits'], found[DECOY]['fits']
      assert_equal found[TRUE_WEB].keys, found[DECOY].keys
      assert_equal 'unconfirmed', found[DECOY]['status']
      assert_equal [[], true], found[FOLDER].values_at('fits', 'missing')

      post game_path('inventory'), params: { action_type: 'add',
                                             item: { type: 'technique_card', id: 'card_reviewing_settings',
                                                     name: 'Technique: Reviewing settings' } }, as: :json
      assert_response :success, response.body
      assert_equal [], rows[FOLDER]['fits'], 'still untested'
      refute rows[FOLDER].key?('missing'), 'a held card fits now'
    end

    test 'practice machine: each real weakness opens with its card' do
      reach_records_box
      post game_path('inventory'), params: { action_type: 'add',
                                             item: { type: 'technique_card', id: 'card_reviewing_settings',
                                                     name: 'Technique: Reviewing settings' } }, as: :json
      { TRUE_WEB => 'card_factory_accounts', FOLDER => 'card_reviewing_settings' }.each do |finding, card|
        ops_confirm(FOOTHOLD, finding)
        assert_response :success, response.body
        body = ops_technique(FOOTHOLD, finding, card)
        assert_response :success, "#{finding}: #{response.body}"
        assert_equal true, body['success']
      end
    end
  end
end
