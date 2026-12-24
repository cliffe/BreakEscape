# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/network_model_scenario'

module BreakEscape
  # bl1 bad value: one global the database cannot store used to roll back the whole PUT
  # sync_state with a 500, so the client resent its growing delta for ever and a reload lost everything since the last
  # good save. Through the real route: the bad key is skipped and named in skippedGlobals, every other key and section is
  # saved, the stored value of the bad key stays as it was, and the log names the key but never shows its value.
  class SyncBadGlobalValueTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    SECRET = 'SECRETVALUE'
    STORED = {
      'bad' => 'old', 'good' => 0, 'revoked_card_ids' => ['card_a'], 'deduction_faded_c1' => true,
      'quest_closed' => true, 'imp' => 'imported'
    }.freeze

    # Test-only hooks into the merge, off unless a test turns one on
    module MergeFault
      def scene_record_value(value, stored)
        fault = Thread.current[:bl1_merge_fault]
        raise fault if fault

        super
      end
      private :scene_record_value
    end
    Game.prepend(MergeFault)

    setup do
      build_network_game(
        'globalVariables' => STORED.dup, 'notes' => [],
        'serverQuestClosedByGlobals' => ['quest_closed'], 'importedGlobalNames' => ['imp']
      )
      @log = StringIO.new
      @old_logger = Rails.logger
      Rails.logger = ActiveSupport::Logger.new(@log)
    end

    teardown do
      Rails.logger = @old_logger
      Thread.current[:bl1_merge_fault] = nil
    end

    def put_raw(json)
      put game_path('sync_state'), params: json, headers: { 'CONTENT_TYPE' => 'application/json' }
    end

    # A sync carrying the bad global, a good one and another section
    def sync_with(bad_json, key: 'bad', extra: '')
      put_raw(%({"globalVariables":{"good":1,#{key.to_json}:#{bad_json}},"notes":[{"id":"n1","text":"kept"}]#{extra}}))
    end

    def state
      @game.reload.player_state
    end

    def globals
      state['globalVariables']
    end

    def answer
      response.parsed_body
    end

    def log_text
      @log.string
    end

    def assert_rest_saved
      assert_response :success, response.body
      assert_equal 1, globals['good'], 'the good global is saved'
      assert_equal [{ 'id' => 'n1', 'text' => 'kept' }], state['notes'], 'another section is saved'
      assert_nil answer['notSaved'], 'the section is not refused whole'
    end

    def assert_skipped(name, stored: STORED[name], logged: name)
      assert_rest_saved
      if stored.nil?
        refute globals.key?(name), "#{name.inspect} stays unset"
      else
        assert_equal stored, globals[name], "#{name.inspect} keeps its stored value"
      end
      assert_equal [name], answer['skippedGlobals']
      assert_includes log_text, "Skipped global '#{logged}'"
      refute_includes log_text, SECRET, 'the value never reaches the log'
    end

    # ---- faults that answered 500 before ----------------------------------

    test 'a NUL in a string value' do
      sync_with(%("#{SECRET}\\u0000x"))
      assert_skipped('bad')
    end

    test 'a NUL deep inside a nested value' do
      sync_with(%({"a":[1,{"b":[{"c":"#{SECRET}\\u0000"}]}]}))
      assert_skipped('bad')
    end

    test 'a NUL in a nested object key' do
      sync_with(%({"ok":1,"#{SECRET}\\u0000":2}))
      assert_skipped('bad')
    end

    test 'a NUL in the global name itself: the name is echoed as sent, logged with the NUL replaced' do
      sync_with('1', key: "ba\u0000d")
      assert_rest_saved
      assert_equal ["ba\u0000d"], answer['skippedGlobals']
      assert_includes log_text, "Skipped global 'ba?d'"
      refute_includes log_text, "\u0000"
    end

    test 'an integer past the range Postgres numeric can store' do
      sync_with("#{SECRET.length}#{'9' * 140_000}")
      assert_skipped('bad')
      refute_includes log_text, '9' * 50
    end

    test 'a number too large for a float, which would be saved as null' do
      sync_with('1e400')
      assert_skipped('bad')
      sync_with('-1e400')
      assert_skipped('bad')
    end

    test 'a NUL at the bottom of a deeply nested value' do
      sync_with("#{'[' * 98}\"#{SECRET}\\u0000\"#{']' * 98}")
      assert_skipped('bad')
    end

    test 'the same bad value resent is skipped again, and a good value for the key then saves' do
      2.times do
        sync_with(%("#{SECRET}\\u0000"))
        assert_skipped('bad')
      end
      sync_with('"fixed"')
      assert_rest_saved
      assert_equal 'fixed', globals['bad']
      assert_nil answer['skippedGlobals']
    end

    # ---- keys with their own rule ------------------------------------------

    test 'revoked cards: a NUL in an id is skipped and the revoked list is kept, not shrunk or half-merged' do
      sync_with(%(["card_b","#{SECRET}\\u0000"]), key: 'revoked_card_ids')
      assert_skipped('revoked_card_ids')
      sync_with('"not a list"', key: 'revoked_card_ids')
      assert_rest_saved
      assert_equal ['card_a'], globals['revoked_card_ids'], 'the wrong type is still ignored, silently'
      assert_nil answer['skippedGlobals']
    end

    test 'a fade global held true stays true, whether the client sends a bad value or a plain clear' do
      sync_with(%({"x":"#{SECRET}\\u0000"}), key: 'deduction_faded_c1')
      assert_skipped('deduction_faded_c1')
      sync_with('false', key: 'deduction_faded_c1')
      assert_rest_saved
      assert_equal true, globals['deduction_faded_c1']
      assert_nil answer['skippedGlobals'], 'the existing silent refusal is not reported'
    end

    test 'a fade global not yet held: a bad value is skipped rather than failing the save' do
      sync_with(%({"a":"#{SECRET}\\u0000"}), key: 'deduction_faded_c2')
      assert_skipped('deduction_faded_c2')
    end

    test 'a quest closedBy global held true stays true' do
      sync_with(%("#{SECRET}\\u0000"), key: 'quest_closed')
      assert_skipped('quest_closed')
      sync_with('false', key: 'quest_closed')
      assert_rest_saved
      assert_equal true, globals['quest_closed']
      assert_nil answer['skippedGlobals']
    end

    test 'a scene record with a NUL is skipped; a record of the wrong type is refused silently as before' do
      sync_with(%({"npcId":"#{SECRET}\\u0000","eventPattern":"p","handlerIndex":0,"at":1}), key: '__scene_open')
      assert_skipped('__scene_open')
      sync_with('[1,2]', key: '__scene_open')
      assert_rest_saved
      refute globals.key?('__scene_open')
      assert_nil answer['skippedGlobals']
    end

    test 'a bad value is reported the same for a read-only or server-owned name as for any other name' do
      %w[imp se_captures no_such_global].each do |name|
        sync_with(%("#{SECRET}\\u0000"), key: name)
        assert_skipped(name)
      end
      assert_equal 'imported', globals['imp']
      refute globals.key?('se_captures')
      sync_with('"forged"', key: 'imp')
      assert_rest_saved
      assert_equal 'imported', globals['imp']
      assert_nil answer['skippedGlobals'], 'a good value to a read-only name is refused silently, as before'
    end

    # ---- honest values are untouched --------------------------------------

    test 'honest values that look unusual still save' do
      honest = {
        'big' => 2**70, 'neg' => -(2**64), 'tiny' => 1e-300, 'zero' => 0.0, 'text' => "line\ttab \u0001 \u00e9 \u{1F600}",
        'long' => 'x' * 50_000, 'deep' => JSON.parse("#{'[' * 95}1#{']' * 95}"), 'nested' => { 'a' => { 'b' => [false, true] } }
      }
      put_raw({ globalVariables: honest }.to_json)
      assert_response :success, response.body
      honest.each { |k, v| assert_equal v, globals[k], k }
      assert_nil answer['skippedGlobals']
      refute_includes log_text, 'Skipped global'
    end

    # ---- answered 4xx before the merge, unchanged -------------------------

    test 'inputs the request parser already refuses still answer 400 and change nothing' do
      [
        %({"globalVariables":{"good":1,"bad":"\xFF\xFE"}}).b,
        '{"globalVariables":{"good":1,"bad":"\ud800"}}',
        '{"globalVariables":{"good":1,"bad":NaN}}',
        %({"globalVariables":{"good":1,"bad":#{'[' * 120}1#{']' * 120}}})
      ].each do |json|
        put_raw(json)
        assert_response :bad_request
        assert_equal STORED, globals
      end
    end

    # ---- the stale-but-recent route ---------------------------------------

    test 'a stale-but-recent request merges through the same check' do
      put_raw('{"clientTs":5000,"globalVariables":{"a":1}}')
      put_raw('{"clientTs":5002,"globalVariables":{"b":1}}')
      put_raw(%({"clientTs":5001,"globalVariables":{"good":1,"bad":"#{SECRET}\\u0000"}}))
      assert_response :success, response.body
      assert_equal true, answer['stale']
      assert_equal 1, globals['good'], 'the unclaimed good key is applied'
      assert_equal 'old', globals['bad']
      assert_equal ['bad'], answer['skippedGlobals']
      refute_includes log_text, SECRET
    end

    test 'a fully stale request merges no globals, so a bad value there cannot fail the save' do
      put_raw('{"clientTs":2000,"globalVariables":{"a":1}}')
      put_raw(%({"clientTs":1500,"globalVariables":{"good":1,"bad":"#{SECRET}\\u0000"},"triggeredEvents":{"ev":1}}))
      assert_response :success, response.body
      assert_equal true, answer['stale']
      assert_equal 'old', globals['bad']
      assert_equal 1, state.dig('triggeredEvents', 'ev'), 'the grow-only step still saves'
    end

    # ---- the log -----------------------------------------------------------

    test 'the log strips control characters from a name, cuts it short and names a few keys per sync' do
      long = "evil\nFAKE LOG LINE\e[31m\u202E#{'n' * 200}"
      bad = { long => "#{SECRET}\u0000" }
      7.times { |i| bad["k#{i}"] = "#{SECRET}\u0000" }
      put_raw({ globalVariables: bad.merge('good' => 1) }.to_json)
      assert_response :success, response.body
      assert_equal 1, globals['good']
      assert_equal 8, answer['skippedGlobals'].size
      lines = log_text.lines.grep(/Skipped/)
      assert_equal 6, lines.size, 'five names, then one count'
      assert_includes lines.last, 'Skipped 3 more globals'
      shown = 'evil?FAKE LOG LINE?[31m?'
      assert_includes log_text, "Skipped global '#{shown}#{'n' * (80 - shown.length)}...'"
      refute_includes log_text, "\nFAKE"
      refute_includes log_text, SECRET
    end

    test 'an integer at the numeric limit saves; one digit more is skipped' do
      sync_with('9' * 131_072)
      assert_rest_saved
      assert_equal (10**131_072) - 1, globals['bad']
      assert_nil answer['skippedGlobals']

      sync_with('9' * 131_073)
      assert_equal ['bad'], answer['skippedGlobals']
      assert_equal (10**131_072) - 1, globals['bad'], 'the stored value stays'
    end

    # ---- faults raised by the merge, and database errors ------------------

    test 'an engine fault during the merge is not hidden: 500, nothing saved, so it is reported and resent' do
      Thread.current[:bl1_merge_fault] = NoMethodError.new("undefined method for #{SECRET}")
      sync_with('{"npcId":"debrief","eventPattern":"p","handlerIndex":0,"at":1}', key: '__scene_open')
      assert_response :internal_server_error
      assert_equal STORED, globals, 'nothing of the sync is saved'
      refute_includes log_text, 'Skipped global'
    end

    test 'a database error during the merge still rolls the whole sync back and answers 500' do
      Thread.current[:bl1_merge_fault] = ActiveRecord::StatementInvalid.new('PG::Error lost connection')
      sync_with('{"npcId":"debrief","eventPattern":"p","handlerIndex":0,"at":1}', key: '__scene_open')
      assert_response :internal_server_error
      assert_equal STORED, globals, 'nothing of the sync is saved'
      assert_empty Array(state['notes'])
      refute_includes log_text, 'Skipped global'
    end

    test 'a lock timeout raised by the merge is not swallowed either' do
      Thread.current[:bl1_merge_fault] = ActiveRecord::LockWaitTimeout.new('lock')
      sync_with('{"npcId":"debrief","eventPattern":"p","handlerIndex":0,"at":1}', key: '__scene_open')
      assert_response :internal_server_error
      assert_equal STORED, globals
    end
  end
end
