require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Live run 1 (L7_LIVE_RUN.md): POST deduction/finish answered 500 with "undefined method `value' for {}:Hash"
# raised by restore_transaction_record_state, which hid the error that rolled the transaction back. The
# restore failure is simulated here (the live cause was not reproduced); the rule under test is that the
# locked routes and sync_state surface the REAL error and log it, whatever the rollback does.
module BreakEscape
  class RollbackUnmaskTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    # Fails the attribute restore the way live run 1 did, and raises a late error after the route's saves.
    module BreakRollback
      def restore_transaction_record_state(*)
        raise NoMethodError, "undefined method `value' for {}:Hash" if Thread.current[:break_rollback]

        super
      end

      def deduction_finish_body(*)
        raise 'late finish fault' if Thread.current[:break_rollback]

        super
      end

      def apply_credential_end_globals!(*)
        if Thread.current[:break_rollback_sync]
          player_state['touched'] = 1
          save!(validate: false)
          raise 'late sync fault'
        end

        super
      end
    end

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      Game.prepend(BreakRollback) unless Game < BreakRollback
    end

    def case_game
      s = DeductionCaseScenario.scenario.deep_dup
      s['social']['deduction'] = {
        'title' => 'Who', 'suspects' => %w[ded_a ded_b],
        'slots' => [{ 'id' => 'motive', 'label' => 'Motive', 'perSuspect' => 'oneOrMore' }],
        'clues' => { 'clue_motive' => { 'slot' => 'motive', 'label' => 'Motive', 'count' => 1 } },
        'profiles' => [{ 'id' => 'insider', 'label' => 'Insider', 'text' => 'Has a motive.', 'rule' => { 'has' => 'clue_motive' } }],
        'verdicts' => { 'allowed' => %w[accuse report trust ko final], 'when' => 'final', 'reveal' => 'end' },
        'stakes' => { 'retry' => 0, 'onClose' => [{ 'type' => 'set_global', 'key' => 'closed_x', 'value' => true }] }
      }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: {}, scenario: s)
    end
    teardown { Thread.current[:break_rollback] = Thread.current[:break_rollback_sync] = nil }

    def log_lines
      io = StringIO.new
      old = Rails.logger
      Rails.logger = ActiveSupport::Logger.new(io)
      yield
      io.string
    ensure
      Rails.logger = old
    end

    def exception_name
      response.body.scan(%r{<h1>\s*(.*?)\s*</h1>}m).flatten.first.to_s.strip.lines.first.to_s.strip
    end

    def exception_text
      response.body.gsub(/<[^>]+>/, ' ').squeeze(" \n")
    end

    test 'finish: a rollback that cannot restore the record does not hide the real error' do
      game = case_game
      post deduction_close_game_url(game), params: { verdicts: [{ suspect: 'ded_a', value: 'guilty' }, { suspect: 'ded_b', value: 'clear' }] }, as: :json
      assert_equal 200, response.status
      Thread.current[:break_rollback] = true
      log = log_lines { post deduction_finish_game_url(game), params: {}, as: :json }
      assert_equal 500, response.status
      assert_equal 'RuntimeError', exception_name
      assert_includes exception_text, 'late finish fault'
      assert_not_includes exception_text, "undefined method `value'"
      assert_includes log, 'masked RuntimeError: late finish fault'
      assert_includes log, "undefined method `value' for {}:Hash"
    end

    test 'sync_state: the same unmasking' do
      game = case_game
      Thread.current[:break_rollback] = true
      Thread.current[:break_rollback_sync] = true
      log = log_lines { put sync_state_game_path(game), params: { globalVariables: { 'k' => 1 }, notes: [] }, as: :json }
      assert_equal 500, response.status
      assert_includes exception_text, 'late sync fault'
      assert_includes log, 'masked RuntimeError: late sync fault'
    end
  end
end
