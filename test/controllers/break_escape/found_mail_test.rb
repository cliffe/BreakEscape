require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# A found account's mailbox is earned: its seeded messages are not in the bootstrap until the server's
# own copy of the account's unlockedBy global is true (GET /found_mail serves them), and a mail claim
# (deduction/fact via mail) citing a message in an unreached mailbox is refused.
module BreakEscape
  class FoundMailTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    GATE = 'acct_jed_pc'.freeze
    SEEDS = [
      { 'id' => 'welcome', 'mailbox' => 'guest', 'subject' => 'Your new laptop', 'body' => 'Hello',
        'highlights' => [{ 'id' => 'h_a', 'text' => 'Hello', 'grants' => 'c_a_means' }] },
      { 'id' => 'jed_in1', 'mailbox' => 'jed', 'subject' => 'Payslip', 'body' => 'Hi Jed',
        '_note' => 'SENTINEL-MAIL-NOTE', 'highlights' => [{ 'id' => 'h_n', 'text' => 'Hi', '_why' => 'SENTINEL-HL-NOTE' }] },
      { 'id' => 'jed_sent1', 'mailbox' => 'jed', 'folder' => 'sent', 'subject' => 'Ledger handover',
        'body' => 'Handing over', 'highlights' => [{ 'id' => 'h_j', 'text' => 'Handing', 'grants' => 'c_b_office' }] }
    ].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      s = DeductionCaseScenario.scenario.deep_dup
      s['globalVariables'] = { GATE => false }
      facts = s['social']['intelFacts']
      facts['c_a_means']['deduction']['routes'] = [{ 'via' => 'mail' }]
      facts['c_b_office']['deduction']['routes'] = [{ 'via' => 'mail' }]
      s['social']['mailClient'] = {
        'accounts' => [
          { 'id' => 'guest', 'address' => 'guest@x.example', 'kind' => 'given', 'mailbox' => 'guest' },
          { 'id' => 'jed_pc', 'address' => 'j@x.example', 'kind' => 'found', 'unlockedBy' => GATE, 'mailbox' => 'jed' }
        ],
        'mailboxes' => [{ 'id' => 'guest' }, { 'id' => 'jed', 'owner' => 'baker' }],
        'seededMessages' => SEEDS.deep_dup
      }
      s
    end

    def mail_game(globals = {})
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario,
                                   state: { 'globalVariables' => globals })
    end

    def bootstrap_ids(game)
      get scenario_game_url(game)
      assert_response :success
      response.parsed_body.dig('social', 'mailClient', 'seededMessages').map { |m| m['id'] }
    end

    def claim(game, body)
      post deduction_fact_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    test 'bootstrap leaves out the mailbox of a found account until the account is found' do
      game = mail_game
      assert_equal %w[welcome], bootstrap_ids(game)
      assert_not_includes response.body, 'Ledger handover'
      assert_not_includes response.body, 'Handing over'
    end

    test 'bootstrap carries the found mailbox once the server holds the unlock global' do
      assert_equal %w[welcome jed_in1 jed_sent1], bootstrap_ids(mail_game(GATE => true))
    end

    test 'found_mail serves nothing before the account is found and the messages after' do
      game = mail_game
      get found_mail_game_url(game)
      assert_response :success
      assert_equal [], response.parsed_body['messages']
      game.player_state['globalVariables'][GATE] = true
      game.save!
      get found_mail_game_url(game)
      assert_equal %w[jed_in1 jed_sent1], response.parsed_body['messages'].map { |m| m['id'] }
    end

    test 'found_mail carries no author notes and no lock answers, as the bootstrap copy does not' do
      game = mail_game(GATE => true)
      get found_mail_game_url(game)
      assert_response :success
      assert_equal %w[jed_in1 jed_sent1], response.parsed_body['messages'].map { |m| m['id'] }
      assert_not_includes response.body, 'SENTINEL'
      assert_not_includes response.body, '_note'
      get scenario_game_url(game)
      assert_not_includes response.body, 'SENTINEL'
    end

    test 'a created account (lab freemail shape) never gates its mailbox: its seed stays in the bootstrap' do
      s = scenario
      s['globalVariables']['acct_freemail'] = false
      mail = s['social']['mailClient']
      mail['accounts'] << { 'id' => 'freemail', 'kind' => 'created', 'unlockedBy' => 'acct_freemail', 'mailbox' => 'fm' }
      mail['mailboxes'] << { 'id' => 'fm' }
      mail['seededMessages'] << { 'id' => 'freemail_welcome', 'mailbox' => 'fm', 'subject' => 'Welcome', 'body' => 'Hi' }
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
      assert_equal %w[welcome freemail_welcome], bootstrap_ids(game)
      assert_not_includes game.found_mail_gates.keys, 'fm'
      assert_includes game.found_mail_gates.keys, 'jed'
    end

    test 'found_mail ignores a forged mailbox parameter and never serves an ungated mailbox' do
      game = mail_game
      get found_mail_game_url(game), params: { mailbox: 'jed', account: 'jed_pc', GATE => true }
      assert_response :success
      assert_equal [], response.parsed_body['messages']
    end

    test 'a forged mailState entry for the found mailbox does not unlock it' do
      game = mail_game
      game.player_state['mailState'] = { 'mailboxes' => { 'jed' => { 'messages' => [{ 'id' => 'x' }] } } }
      game.save!
      get found_mail_game_url(game)
      assert_equal [], response.parsed_body['messages']
      assert_equal %w[welcome], bootstrap_ids(game)
    end

    test 'a mail claim citing a message in an unreached mailbox is refused' do
      game = mail_game
      [{ fact: 'c_b_office', via: 'mail' },
       { fact: 'c_b_office', via: 'mail', id: 'jed' },     # a forged mailbox id changes nothing
       { fact: 'c_b_office', via: 'mail', id: 'jed_pc' }].each do |b|
        assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, b), b.inspect)
      end
      assert_empty Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    test 'a mail claim in a given mailbox, and one in a found mailbox once found, is granted' do
      game = mail_game
      assert claim(game, fact: 'c_a_means', via: 'mail')['granted']
      assert_not claim(game, fact: 'c_b_office', via: 'mail')['granted']
      game.player_state['globalVariables'][GATE] = true
      game.save!
      assert claim(game, fact: 'c_b_office', via: 'mail')['granted']
    end

    test 'another player cannot read a found mailbox of this game' do
      other = break_escape_demo_users(:other_user)
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), other, scenario: scenario,
                                          state: { 'globalVariables' => { GATE => true } })
      get found_mail_game_url(game)
      assert_response :redirect
      assert_not_includes response.body, 'Ledger handover'
    end

    test 'a scenario without a gated account is served as before' do
      s = scenario
      s['social']['mailClient']['accounts'].last.delete('unlockedBy')
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
      assert_equal %w[welcome jed_in1 jed_sent1], bootstrap_ids(game)
      get found_mail_game_url(game)
      assert_equal [], response.parsed_body['messages']
    end
  end
end
