# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # Innsmouth's two sign-in pages (eh02_low_season, modelled on phish_two_pages_test.rb). Samira's
  # webmail page and Grace's lab portal page each serve that person's sign-in only once the player
  # has built it well (se/landing_page) and a send carrying its link has landed on its own person
  # (se/phish_send). The caught sign-in then opens that person's machine and not the other one.
  # Colin refuses every mail. Sign-in values are read from the rendered scenario and never put in
  # a failure message.
  class Eh02MailPagesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh02_low_season/scenario.json.erb', __dir__)

    SAMIRA_GOOD = { 'brand' => 'quayside', 'purpose' => 'p_coach', 'domainId' => 'd_qs_look', 'wording' => 'w_own',
                    'logo' => 'crisp', 'fields' => %w[email password], 'padlock' => true }.freeze
    SAMIRA_POOR = { 'brand' => 'quayside', 'purpose' => 'p_parcel', 'domainId' => 'd_qs_typo', 'wording' => 'w_slips',
                    'logo' => 'none', 'fields' => %w[email password], 'padlock' => false }.freeze
    GRACE_GOOD = { 'brand' => 'esg_portal', 'purpose' => 'p_booking', 'domainId' => 'd_esg_close', 'wording' => 'w_own',
                   'logo' => 'crisp', 'fields' => %w[email password], 'padlock' => true }.freeze

    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      )
      rooms = @game.scenario_data['rooms'].keys
      @game.update!(player_state: @game.player_state.merge('currentRoom' => 'lounge', 'unlockedRooms' => rooms))
      @pw = { 'samira' => npc_entry('v_samira').dig('creds', 'password').to_s,
              'grace' => npc_entry('v_grace').dig('creds', 'password').to_s }
      @user = { 'samira' => npc_entry('v_samira').dig('creds', 'username'),
                'grace' => npc_entry('v_grace').dig('creds', 'username') }
      @pw.each_value { |v| assert v.length >= 4, 'a sign-in has no usable value to look for' }
      pages = @game.scenario_data.dig('social', 'landingPages').to_h { |p| [p['id'], p] }
      @page_addr = { 'samira' => pages['samira_tour_login'].dig('capture', 'address'),
                     'grace' => pages['grace_results_login'].dig('capture', 'address') }
    end

    def npc_entry(id)
      @game.scenario_data['rooms'].each_value do |room|
        found = Array(room['npcs']).find { |n| n['id'] == id }
        return found if found
      end
      flunk("no npc #{id}")
    end

    def game_path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    def post_build(page_id, target_id, choices)
      post game_path('se/landing_page'), params: { pageId: page_id, targetId: target_id, choices: choices }, as: :json
      assert_response :success
      no_leak!('landing_page')
    end

    def post_send(target_id, kit_id)
      params = { 'targetId' => target_id, 'fromAccount' => 'agency' }
      params['kitId'] = kit_id if kit_id
      post game_path('se/phish_send'), params: params, as: :json
      assert_response :success
      no_leak!('phish_send')
      response.parsed_body['landed']
    end

    # A page sign-in is recorded with no host, as the game sends it.
    def record_capture(target_id, address)
      put game_path('sync_state'), params: { captures: [{ targetId: target_id, kind: 'credential', address: address }] }, as: :json
      assert_response :success
    end

    def secrets
      get game_path('capture_secrets')
      assert_response :success
      response.parsed_body['secrets'] || {}
    end

    def no_leak!(where, allowed: [])
      @pw.each do |who, pw|
        next if allowed.include?(who)

        refute response.body.include?(pw), "#{who}'s sign-in appeared in the #{where} response before it was earned"
      end
    end

    def signs_in?(pc_id, who, password)
      post game_path('login'), params: { pc_id: pc_id, username: @user[who], password: password }, as: :json
      response.parsed_body.is_a?(Hash) && response.parsed_body['success'] == true
    end

    test 'nothing is served before any page or send' do
      record_capture('samira_mail_phish', @page_addr['samira'])
      record_capture('grace_laptop_phish', @page_addr['grace'])
      assert_empty secrets.slice('samira_mail_phish', 'grace_laptop_phish'), 'a claimed catch was served with no page or send'
      no_leak!('capture_secrets')
    end

    test "Samira's page and mail: one catch, which opens the guest PC and not Grace's laptop" do
      post_build('samira_tour_login', 'samira_mail_phish', SAMIRA_GOOD)
      assert_equal true, post_send('samira_mail_phish', 'kit_samira_page'), 'a good page and send lands on Samira'
      record_capture('samira_mail_phish', @page_addr['samira'])
      got = secrets
      served = got['samira_mail_phish']
      assert served == @pw['samira'], "Samira's sign-in is served after her own page and send"
      refute got.key?('grace_laptop_phish'), "Grace is not served from Samira's evidence"
      no_leak!('capture_secrets', allowed: ['samira'])

      assert signs_in?('samira_mail', 'samira', served), "the catch signs in on Samira's guest PC"
      refute signs_in?('grace_laptop', 'samira', served), "the catch does not open Grace's laptop"
    end

    test "Grace's page and mail: one catch, which opens her laptop and not the guest PC" do
      post_build('grace_results_login', 'grace_laptop_phish', GRACE_GOOD)
      assert_equal true, post_send('grace_laptop_phish', 'kit_grace_page'), 'a good page and send lands on Grace'
      record_capture('grace_laptop_phish', @page_addr['grace'])
      got = secrets
      served = got['grace_laptop_phish']
      assert served == @pw['grace'], "Grace's sign-in is served after her own page and send"
      refute got.key?('samira_mail_phish'), "Samira is not served from Grace's evidence"
      no_leak!('capture_secrets', allowed: ['grace'])

      assert signs_in?('grace_laptop', 'grace', served), "the catch signs in on Grace's laptop"
      refute signs_in?('samira_mail', 'grace', served), "the catch does not open Samira's guest PC"
    end

    test 'a poor page does not land or serve, and a better one afterwards does' do
      post_build('samira_tour_login', 'samira_mail_phish', SAMIRA_POOR)
      assert_equal false, post_send('samira_mail_phish', 'kit_samira_page'), 'a poor page does not land'
      record_capture('samira_mail_phish', @page_addr['samira'])
      refute secrets.key?('samira_mail_phish'), 'nothing is served from a poor page'
      no_leak!('capture_secrets')

      post_build('samira_tour_login', 'samira_mail_phish', SAMIRA_GOOD)
      assert_equal true, post_send('samira_mail_phish', 'kit_samira_page'), 'the better page lands on a resend'
    end

    test "Samira's page sent to Grace does not land or serve anything" do
      post_build('samira_tour_login', 'samira_mail_phish', SAMIRA_GOOD)
      refute_equal true, post_send('grace_laptop_phish', 'kit_samira_page'), "Samira's page does not land on Grace"
      record_capture('grace_laptop_phish', @page_addr['grace'])
      record_capture('grace_laptop_phish', @page_addr['samira'])
      got = secrets
      refute got.key?('grace_laptop_phish'), "nothing is served for Grace from Samira's page"
      no_leak!('capture_secrets')
    end

    test 'Colin refuses every mail' do
      post_build('samira_tour_login', 'samira_mail_phish', SAMIRA_GOOD)
      post_build('grace_results_login', 'grace_laptop_phish', GRACE_GOOD)
      # Colin's target has no link, so the server may refuse the send outright (422 invalid): that is a refusal too.
      [nil, 'kit_samira_page', 'kit_grace_page'].each do |kit|
        params = { 'targetId' => 'colin_mail', 'fromAccount' => 'agency' }
        params['kitId'] = kit if kit
        post game_path('se/phish_send'), params: params, as: :json
        assert_includes [200, 422], response.status, "a mail to Colin failed oddly (kit #{kit.inspect})"
        no_leak!('phish_send')
        refute_equal true, response.parsed_body['landed'], "a mail to Colin landed (kit #{kit.inspect})"
      end
      refute secrets.key?('colin_mail'), 'nothing is served for Colin'
    end

    test 'both catches are still served after a fresh load' do
      post_build('samira_tour_login', 'samira_mail_phish', SAMIRA_GOOD)
      post_send('samira_mail_phish', 'kit_samira_page')
      record_capture('samira_mail_phish', @page_addr['samira'])
      post_build('grace_results_login', 'grace_laptop_phish', GRACE_GOOD)
      post_send('grace_laptop_phish', 'kit_grace_page')
      record_capture('grace_laptop_phish', @page_addr['grace'])

      @game = Game.find(@game.id)
      got = secrets
      assert got['samira_mail_phish'] == @pw['samira'], "Samira's sign-in is still served after a fresh load"
      assert got['grace_laptop_phish'] == @pw['grace'], "Grace's sign-in is still served after a fresh load"
    end
  end
end
