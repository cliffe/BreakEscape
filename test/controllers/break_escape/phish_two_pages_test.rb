# frozen_string_literal: true

require 'test_helper'
require 'json'
require 'erb'

module BreakEscape
  # Two landing pages, two people (scenarios/test_phish_two_pages). The server serves a person's
  # sign-in only once the player has built that person's own page well (se/landing_page) and a
  # send carrying that page's kit has landed on them (se/phish_send). Ava also has a keylogger
  # capture with its own target id, served only by its own proof. Secret values are read from the
  # scenario and never put in a failure message.
  class PhishTwoPagesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/test_phish_two_pages/scenario.json.erb', __dir__)

    def self.load_scenario
      JSON.parse(ERB.new(File.read(SCENARIO_PATH)).result)
    end

    SCENARIO = load_scenario.freeze
    NPCS = SCENARIO['rooms']['office']['npcs'].to_h { |n| [n['id'], n] }.freeze
    PAGES = SCENARIO['social']['landingPages'].to_h { |p| [p['id'], p] }.freeze

    AVA_PW = NPCS['ava']['creds']['password']
    BEN_PW = NPCS['ben']['creds']['password']
    AVA_USER = NPCS['ava']['creds']['username']
    BEN_USER = NPCS['ben']['creds']['username']
    AVA_PAGE_ADDR = PAGES['ava_pay_page']['capture']['address']
    BEN_PAGE_ADDR = PAGES['ben_it_page']['capture']['address']

    AVA_GOOD = { 'brand' => 'quill_payroll', 'purpose' => 'p_payslip', 'domainId' => 'd_quill_look',
                 'logo' => 'crisp', 'fields' => %w[email password], 'padlock' => true }.freeze
    AVA_POOR = { 'brand' => 'quill_payroll', 'purpose' => 'p_reset', 'domainId' => 'd_quill_look',
                 'logo' => 'none', 'fields' => %w[email password], 'padlock' => false }.freeze
    BEN_GOOD = { 'brand' => 'harbour_it', 'purpose' => 'p_reset', 'domainId' => 'd_harbour_look',
                 'logo' => 'crisp', 'fields' => %w[email password], 'padlock' => true }.freeze

    def build_game(player_state = {})
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: self.class.load_scenario,
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => ['office'] }.merge(player_state)
      )
    end

    def game_path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    def post_build(page_id, target_id, choices)
      post game_path('se/landing_page'),
           params: { pageId: page_id, targetId: target_id, choices: choices }, as: :json
      assert_response :success
      no_leak!('landing_page')
    end

    def post_send(target_id, kit_id)
      post game_path('se/phish_send'),
           params: { 'targetId' => target_id, 'kitId' => kit_id, 'fromAccount' => 'agency' }, as: :json
      assert_response :success
      no_leak!('phish_send')
      response.parsed_body['landed']
    end

    # A page sign-in is recorded with no host, as the game sends it (a page has none); only the
    # keylogger names one.
    def record_capture(target_id, address, host: nil)
      entry = { targetId: target_id, kind: 'credential', address: address, host: host }.compact
      put game_path('sync_state'), params: { captures: [entry] }, as: :json
      assert_response :success
    end

    def secrets
      get game_path('capture_secrets')
      assert_response :success
      response.parsed_body['secrets'] || {}
    end

    # Point 4: no value in a response before it is earned. Checked without printing the value.
    def no_leak!(where, allowed: [])
      { 'ava' => AVA_PW, 'ben' => BEN_PW }.each do |who, pw|
        next if allowed.include?(who)

        refute response.body.include?(pw), "#{who}'s sign-in appeared in the #{where} response before it was earned"
      end
    end

    def served?(target_id, value)
      secrets[target_id] == value
    end

    # ── Ava and Ben each earn their own sign-in ─────────────────────────────

    test 'a capture with no build and no send serves nothing' do
      build_game
      record_capture('ava_phish', AVA_PAGE_ADDR)
      record_capture('ben_phish', BEN_PAGE_ADDR)
      assert_empty secrets, 'nothing is served before any page or send'
      no_leak!('capture_secrets')
    end

    test "Ava's and Ben's sign-ins are served only after their own page and send" do
      build_game
      post_build('ava_pay_page', 'ava_phish', AVA_GOOD)
      assert_equal true, post_send('ava_phish', 'kit_ava_page'), 'a good page and send lands on Ava'
      record_capture('ava_phish', AVA_PAGE_ADDR)
      assert served?('ava_phish', AVA_PW), "Ava's sign-in is served after her own page and send"
      refute secrets.key?('ben_phish'), 'Ben is not served from Ava\'s evidence'
      no_leak!('capture_secrets', allowed: ['ava'])

      post_build('ben_it_page', 'ben_phish', BEN_GOOD)
      no_leak!('landing_page', allowed: ['ava'])
      assert_equal true, post_send('ben_phish', 'kit_ben_page'), 'a good page and send lands on Ben'
      record_capture('ben_phish', BEN_PAGE_ADDR)
      assert served?('ben_phish', BEN_PW), "Ben's sign-in is served after his own page and send"
    end

    test "a send carrying the other page's link serves nothing" do
      build_game
      post_build('ben_it_page', 'ben_phish', BEN_GOOD)
      post_send('ava_phish', 'kit_ben_page')
      record_capture('ava_phish', AVA_PAGE_ADDR)
      refute secrets.key?('ava_phish'), "Ava's sign-in is not served from a send of Ben's page"
      no_leak!('capture_secrets')
    end

    # PS0's suspected gap: Ben's kit sent to Ava, then a capture claimed for Ava carrying Ben's
    # page address. Both pages' evidence then comes from real server records (Ben's page built
    # well, a landed send to Ava), so the gate may hold and serve Ben's page secret under Ava's id.
    test "a send of Ben's page to Ava, then a capture for Ava with Ben's page address" do
      build_game
      post_build('ben_it_page', 'ben_phish', BEN_GOOD)
      landed = post_send('ava_phish', 'kit_ben_page')
      record_capture('ava_phish', BEN_PAGE_ADDR)
      got = secrets
      served_ben = got['ava_phish'] == BEN_PW
      served_ava = got['ava_phish'] == AVA_PW
      refute served_ava, "Ava's own sign-in is never served from Ben's page"
      refute served_ben, "Ben's page sign-in is served under Ava's target id (landed=#{landed.inspect})"
    end

    test "after Ben's page misses Ava, her own page lands, is served, and is still served after a reload" do
      build_game
      post_build('ben_it_page', 'ben_phish', BEN_GOOD)
      assert_equal false, post_send('ava_phish', 'kit_ben_page'), "Ben's page is an ordinary miss on Ava"
      assert_equal 'page_below_threshold', response.parsed_body['reason'], 'answered like a built-but-weak page'
      assert_nil response.parsed_body['retryable'], 'not retryable'

      post_build('ava_pay_page', 'ava_phish', AVA_GOOD)
      assert_equal true, post_send('ava_phish', 'kit_ava_page'), 'her own page lands on the retry'
      record_capture('ava_phish', AVA_PAGE_ADDR)
      assert served?('ava_phish', AVA_PW), "Ava's sign-in is served from her own page"
      refute secrets.key?('ben_phish'), 'Ben is not served from a send to Ava'

      @game = Game.find(@game.id)
      assert served?('ava_phish', AVA_PW), "Ava's sign-in is still served after a fresh load"
    end

    test "a page rebuilt for somebody else keeps what the first person's landed mail gave" do
      build_game
      post_build('ava_pay_page', 'ava_phish', AVA_GOOD)
      assert_equal true, post_send('ava_phish', 'kit_ava_page')
      record_capture('ava_phish', AVA_PAGE_ADDR)
      assert served?('ava_phish', AVA_PW), "Ava's sign-in is served"

      post_build('ava_pay_page', 'ben_phish', AVA_GOOD)
      assert served?('ava_phish', AVA_PW), "Ava's sign-in is still served after the page is rebuilt for Ben"
      assert_equal true, post_send('ava_phish', 'kit_ava_page'), 'her landed send stays landed'
    end

    test 'an older saved send whose page was built for somebody else is carried forward as a miss' do
      build_game
      post_build('ava_pay_page', 'ava_phish', AVA_GOOD)
      @game.reload.player_state['globalVariables'] = {
        'se_landing_pages' => { 'ava_pay_page' => {
          'pageId' => 'ava_pay_page', 'targetId' => 'ben_phish', 'built' => true, 'choices' => AVA_GOOD,
          'victim' => { 'visited' => true, 'submitted' => true }
        } }
      }
      @game.save!

      get game_path('scenario'), as: :json
      assert_response :success

      state = @game.reload.player_state
      assert_equal true, state['phishEvidenceMigrated'], 'the older save was carried forward'
      assert_equal false, state.dig('sePhishSends', 'ben_phish/kit_ava_page', 'landed'),
                   "Ava's page does not land on Ben"
    end

    test 'a poor page serves nothing and a better one afterwards does' do
      build_game
      post_build('ava_pay_page', 'ava_phish', AVA_POOR)
      assert_equal false, post_send('ava_phish', 'kit_ava_page'), 'a poor page does not land'
      record_capture('ava_phish', AVA_PAGE_ADDR)
      refute secrets.key?('ava_phish'), 'nothing is served from a poor page'
      no_leak!('capture_secrets')

      post_build('ava_pay_page', 'ava_phish', AVA_GOOD)
      assert_equal true, post_send('ava_phish', 'kit_ava_page'), 'the better page lands on a resend'
      record_capture('ava_phish', AVA_PAGE_ADDR)
      assert served?('ava_phish', AVA_PW), "Ava's sign-in is served once the better page lands"
    end

    # ── the keylogger stays on its own proof ─────────────────────────────────

    test 'the keylogger capture is not served by the page evidence' do
      build_game
      post_build('ava_pay_page', 'ava_phish', AVA_GOOD)
      post_send('ava_phish', 'kit_ava_page')
      record_capture('ava_keylog', AVA_USER, host: 'AVA-PC')
      refute secrets.key?('ava_keylog'), 'the keylogger capture needs its own plant, not the page'
    end

    test 'the keylogger capture is served by its own proof alone' do
      build_game('plantedItems' => [{ 'item' => 'tp_keylogger', 'on' => 'tp_ava_keyboard' }])
      record_capture('ava_keylog', AVA_USER, host: 'AVA-PC')
      got = secrets
      assert got['ava_keylog'] == AVA_PW, 'the keylogger capture is served once the logger is planted'
      refute got.key?('ava_phish'), 'the plant does not serve the page capture'
    end

    # ── a fresh load, and the sign-in itself ────────────────────────────────

    test 'a fresh load of the game still serves both sign-ins' do
      build_game
      post_build('ava_pay_page', 'ava_phish', AVA_GOOD)
      post_send('ava_phish', 'kit_ava_page')
      record_capture('ava_phish', AVA_PAGE_ADDR)
      post_build('ben_it_page', 'ben_phish', BEN_GOOD)
      post_send('ben_phish', 'kit_ben_page')
      record_capture('ben_phish', BEN_PAGE_ADDR)

      @game = Game.find(@game.id)
      got = secrets
      assert got['ava_phish'] == AVA_PW, "Ava's sign-in is still served after a fresh load"
      assert got['ben_phish'] == BEN_PW, "Ben's sign-in is still served after a fresh load"
    end

    test 'a page capture address that differs from the account name still signs in' do
      refute_equal AVA_USER, AVA_PAGE_ADDR, 'the page capture address is not the username'
      build_game
      post_build('ava_pay_page', 'ava_phish', AVA_GOOD)
      post_send('ava_phish', 'kit_ava_page')
      record_capture('ava_phish', AVA_PAGE_ADDR)
      served = secrets['ava_phish']
      assert served == AVA_PW, "Ava's sign-in is served"

      post game_path('login'), params: { pc_id: 'tp_signin_pc', username: AVA_USER, password: served }, as: :json
      assert_response :success
      assert_equal true, response.parsed_body['success'], 'the served sign-in opens Ava\'s account'
    end
  end
end
