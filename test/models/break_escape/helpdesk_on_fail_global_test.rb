# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/keyring_login_scenario'
require_relative '../../support/helpdesk_answer_shapes'

module BreakEscape
  # A desk's optional `onFailGlobal`: the server sets it true when a wrong answer uses up the desk's
  # tries; a client sync cannot clear it, and the burned desk refuses every later request.
  class HelpdeskOnFailGlobalTest < ActiveSupport::TestCase
    include HelpdeskAnswerShapes

    KS = KeyringLoginScenario
    T0 = Time.zone.at(1_800_000_000)
    BURN = 'it_desk_burned'
    EVENTS = %w[helpdesk_request account_password_reset account_mfa_reenrolled signin_fail signin_lockout].freeze
    RIGHT_SAM = { 'staff_no' => 'A-1042', 'manager' => 'Dana Pryce' }.freeze
    WRONG = { 'staff_no' => 'nope', 'manager' => 'nobody' }.freeze

    def build(with_field: true)
      data = KS.scenario
      data['logSources'] = { 'desk' => { 'title' => 'Desk', 'events' => EVENTS } }
      desk = { 'npc' => 'ria', 'verify' => 'questions', 'questions' => %w[staff_no manager], 'minCorrect' => 2,
               'maxTries' => 2, 'resets' => %w[password],
               'questionLabels' => { 'staff_no' => 'Staff number', 'manager' => 'Line manager' } }
      desk['onFailGlobal'] = BURN if with_field
      data['helpdesks'] = { 'it_desk' => desk }
      data['globalVariables'] = (data['globalVariables'] || {}).merge(BURN => false)
      npcs = data['rooms']['lobby']['npcs']
      npcs << { 'id' => 'ria', 'displayName' => 'Ria Desk', 'npcType' => 'person', 'position' => { 'x' => 6, 'y' => 2 } }
      npcs.find { |n| n['id'] == 'sam' }['creds'].merge!('resetPassword' => 'Tern-Harbour-41', 'recovery' => RIGHT_SAM.dup)
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: data,
                         player_state: { 'currentRoom' => 'lobby', 'encounteredNPCs' => %w[ria sam lena] })
    end

    setup do
      travel_to T0
      @game = build
    end

    teardown { travel_back }

    def ask(answers, game: @game)
      game.request_helpdesk!('it_desk', 'sokafor', 'password', answers, nil)
    end

    def burned?(game = @game)
      game.player_state.dig('globalVariables', BURN) == true
    end

    test 'the last wrong answer sets the global, tells the browser and records the write' do
      first = ask(WRONG)
      assert_equal 1, first[:body][:triesLeft]
      assert_not burned?
      assert_nil first[:body][:globals]

      last = ask(WRONG)
      assert_equal 0, last[:body][:triesLeft]
      assert burned?
      assert_equal({ BURN => true }, last[:body][:globals])
      assert_includes @game.server_write_record[:globals], BURN
    end

    test 'a success and a wrong answer short of the limit do not set it' do
      ask(WRONG)
      res = ask(RIGHT_SAM)
      assert_equal :ok, res[:status]
      assert_not burned?
    end

    test 'an unavailable or unknown-desk answer never uses a try or burns; only wrong answers do' do
      tries = -> { @game.send(:helpdesk_tries_view).values.sum { |e| e['n'].to_i } }
      3.times do
        # a reset this desk does not offer, and a desk that does not exist: refused before any try is judged
        assert_equal 'unavailable', @game.request_helpdesk!('it_desk', 'sokafor', 'email', WRONG, nil)[:body][:reason]
        assert_equal 'not_found', @game.request_helpdesk!('no_such_desk', 'sokafor', 'password', WRONG, nil)[:body][:reason]
      end
      assert_equal 0, tries.call
      assert_not burned?

      # a desk already burned answers unavailable and its count stays where it was
      2.times { ask(WRONG) }
      assert burned?
      before = tries.call
      3.times { assert_equal 'unavailable', ask(WRONG)[:body][:reason] }
      assert_equal before, tries.call
    end

    test 'a desk with no onFailGlobal is unchanged when its tries run out' do
      game = build(with_field: false)
      2.times { ask(WRONG, game: game) }
      last = ask(WRONG, game: game)
      assert_equal :unprocessable_entity, last[:status]
      assert_equal 'blocked', last[:body][:reason]
      assert_not burned?(game)
      assert_empty game.send(:server_helpdesk_burn_global_names)
    end

    test 'the desk keeps refusing after the burn, even with right answers and after the stop lapses' do
      2.times { ask(WRONG) }
      assert burned?
      assert_equal [:unprocessable_entity, { reason: 'unavailable' }], ask(RIGHT_SAM).values_at(:status, :body)
      travel_to T0 + (HelpdeskModel::DESK_STOP_SECONDS * 3)
      assert_equal [:unprocessable_entity, { reason: 'unavailable' }], ask(RIGHT_SAM).values_at(:status, :body)
      assert_not @game.account_reset?('sam', 'password')
    end

    test 'the field is a server-owned global' do
      assert @game.server_owned_global_name?(BURN)
    end

    # --- hostile input ---------------------------------------------------------------------

    test 'a client sync cannot clear, delete or pre-set the global' do
      @game.merge_global_variables!(BURN => true) # a forged burn is ignored too
      assert_not burned?

      2.times { ask(WRONG) }
      assert burned?
      @game.merge_global_variables!(BURN => false)
      assert burned?
      @game.merge_global_variables!(BURN => nil)
      assert burned?
    end

    test 'replaying a request after a client tries to clear the burn is still refused' do
      2.times { ask(WRONG) }
      @game.merge_global_variables!(BURN => false)
      res = ask(RIGHT_SAM)
      assert_equal 'unavailable', res[:body][:reason]
      assert_not @game.account_reset?('sam', 'password')
    end
  end
end
