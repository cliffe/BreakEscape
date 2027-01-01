require 'test_helper'
require_relative '../../support/keyring_login_scenario'
require_relative '../../support/mfa_wrong_code'

module BreakEscape
  # "unlimitedTries" (mission) and "maxAttempts": 0 (one PC) on the server: sign-in lockouts and
  # the five tries a pending sign-in code gets.
  class UnlimitedTriesTest < ActiveSupport::TestCase
    include MfaWrongCode
    KS = KeyringLoginScenario
    NS = NetworkModelScenario

    def build(unlimited: nil, policy: {}, pc: {})
      data = KS.scenario
      data['unlimitedTries'] = unlimited unless unlimited.nil?
      data['logSources'] = { 'mfa' => { 'title' => 'MFA', 'events' => %w[mfa_code_wrong mfa_expired signin_ok] } }
      data['policies']['gate'] = { 'mfa' => 'code', 'remote' => 'allowed' }.merge(policy)
      sam_pc = data['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }
      sam_pc.merge!('policy' => 'gate').merge!(pc)
      data['rooms']['lobby']['objects'] << { 'id' => 'sam_fob', 'type' => 'code_device', 'name' => 'Fob',
                                             'owner' => 'sam', 'takeable' => true }
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: data, player_state: { 'currentRoom' => 'lobby' })
    end

    def sign_in(game, password)
      game.attempt_login!('sam_pc', 'sokafor', password)
    end

    test 'a PC with maxAttempts 0 never locks out, whatever its policy says' do
      game = build(policy: { 'mfa' => 'none', 'maxAttempts' => 2 }, pc: { 'maxAttempts' => 0 })
      8.times { assert_not sign_in(game, 'nope')[:body][:lockedOut] }
      assert sign_in(game, NS::SAM_PASSWORD)[:body][:success]
    end

    test 'a policy limit above 0 still locks out under unlimitedTries' do
      game = build(unlimited: true, policy: { 'mfa' => 'none', 'maxAttempts' => 2 })
      sign_in(game, 'nope')
      assert sign_in(game, 'nope')[:body][:lockedOut]
      assert sign_in(game, NS::SAM_PASSWORD)[:body][:lockedOut]
    end

    test 'unlimitedTries keeps the pending sign-in code past five wrong entries and counts none down' do
      game = build(unlimited: true)
      sign_in(game, NS::SAM_PASSWORD)
      12.times do
        body = game.verify_sign_in_code!('sam_pc', wrong_mfa_code(game, 'sam_fob'))[:body]
        assert body[:mfaIncorrect]
        assert_not body[:expired]
        assert_nil body[:attemptsLeft]
      end
      assert game.verify_sign_in_code!('sam_pc', game.code_device_code('sam_fob'))[:body][:success]
    end

    test 'without the setting the fifth wrong code still ends the pending sign-in' do
      game = build
      sign_in(game, NS::SAM_PASSWORD)
      bodies = Array.new(5) { game.verify_sign_in_code!('sam_pc', wrong_mfa_code(game, 'sam_fob'))[:body] }
      assert_equal 4, bodies.first[:attemptsLeft]
      assert bodies.last[:expired]
    end

    test 'the setting reaches the browser' do
      assert_equal true, build(unlimited: true).filtered_scenario_for_bootstrap['unlimitedTries']
    end
  end
end
