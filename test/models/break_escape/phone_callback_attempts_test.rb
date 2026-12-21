require 'test_helper'

module BreakEscape
  # A saved callback carries `attempts`, the ids of the cut calls a replay replaces, so a replay after a
  # reload still finds their rows. Player-supplied: an array of at most 8 call ids (letters, digits, _ and -,
  # 32 characters at most); anything else is dropped and the callback stays.
  class PhoneCallbackAttemptsTest < ActiveSupport::TestCase
    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'reception', 'rooms' => {} },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'globalVariables' => {} }
      )
    end

    def saved_callback(attempts)
      rec = { 'knot' => 'ring_call', 'state' => 'missed', 'onMissed' => 'callback' }
      rec['attempts'] = attempts unless attempts == :absent
      @game.send(:merge_phone_state!, { 'dev' => { 'history' => [], 'pendingCall' => { 'live' => rec } } })
      @game.player_state.dig('phoneState', 'dev', 'pendingCall', 'live')
    end

    test 'call ids are saved in order' do
      assert_equal %w[call-ab12-1 call-ab12-2], saved_callback(%w[call-ab12-1 call-ab12-2])['attempts']
      assert_equal ['a' * 32], saved_callback(['a' * 32])['attempts']
    end

    test 'a callback without attempts gains no key' do
      refute saved_callback(:absent).key?('attempts')
    end

    test 'at most eight ids are kept, the latest' do
      ids = (1..20).map { |i| "call-x-#{i}" }
      assert_equal ids.last(8), saved_callback(ids)['attempts']
    end

    test 'bad strings are dropped, good ones kept' do
      bad = ['a' * 33, 'has space', '<script>x</script>', 'dot.dot', "call-1\n", '', 'call-é']
      assert_equal ['call-ok-1'], saved_callback(bad + ['call-ok-1'])['attempts']
    end

    test 'non-array and nested values are dropped, the callback stays' do
      ['call-1', 7, true, nil, { 'k' => 'call-1' }, [[ 'call-1' ]], [{ 'id' => 'call-1' }], [7, nil, true], []].each do |bad|
        rec = saved_callback(bad)
        assert_equal 'ring_call', rec['knot'], "lost the callback for #{bad.inspect}"
        refute rec.key?('attempts'), "kept #{bad.inspect}"
      end
    end

    test 'a callback beside a live offer keeps its attempts' do
      cb = { 'knot' => 'ring_call', 'state' => 'missed', 'onMissed' => 'callback', 'attempts' => %w[call-1 bad! call-2] }
      @game.send(:merge_phone_state!, { 'dev' => { 'history' => [],
        'pendingCall' => { 'live' => { 'knot' => 'other', 'state' => 'ringing' }, 'callback' => cb, 'callbackMore' => [cb] } } })
      slot = @game.player_state.dig('phoneState', 'dev', 'pendingCall')
      assert_equal %w[call-1 call-2], slot['callback']['attempts']
      assert_equal %w[call-1 call-2], slot['callbackMore'][0]['attempts']
    end
  end
end
