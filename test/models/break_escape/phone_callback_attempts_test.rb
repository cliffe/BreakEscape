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

    test 'an in-flight callback slot keeps live attempts and callbackMore attempts' do
      live = { 'knot' => 'a1', 'state' => 'missed', 'onMissed' => 'callback', 'once' => true,
               'attempts' => %w[call-ab12-1 call-ab12-2] }
      more = { 'knot' => 'b1', 'once' => true, 'attempts' => ['call-ab12-3', '<x>', 7, 'a' * 33] }
      @game.send(:merge_phone_state!, { 'dev' => { 'history' => [], 'pendingCall' => { 'live' => live, 'callbackMore' => [more] } } })
      slot = @game.player_state.dig('phoneState', 'dev', 'pendingCall')
      assert_equal %w[call-ab12-1 call-ab12-2], slot['live']['attempts']
      assert_equal ['call-ab12-3'], slot['callbackMore'][0]['attempts']
    end

    test 'a live callback with a stray dialled-call key drops it' do
      live = { 'knot' => 'a1', 'state' => 'missed', 'onMissed' => 'callback', 'attempts' => ['call-ab12-1'],
               'dialled' => true, 'connecting' => { 'id' => 'x' }, 'direction' => 'outgoing', 'storyDone' => true }
      @game.send(:merge_phone_state!, { 'dev' => { 'history' => [], 'pendingCall' => { 'live' => live } } })
      rec = @game.player_state.dig('phoneState', 'dev', 'pendingCall', 'live')
      assert_equal 'a1', rec['knot']
      assert_equal ['call-ab12-1'], rec['attempts']
      %w[dialled connecting direction storyDone].each { |k| refute rec.key?(k), "kept #{k}" }
    end

    # cutAttempts: [{ knot, attempts }], the ids of calls cut short that an authored Call on that knot replays
    def saved_cuts(cuts)
      @game.send(:merge_phone_state!, { 'dev' => { 'history' => [], 'pendingCall' => { 'forced' => [], 'cutAttempts' => cuts } } })
      @game.player_state.dig('phoneState', 'dev', 'pendingCall')
    end

    test 'a slot holding only cut attempts is kept, with no call record' do
      slot = saved_cuts([{ 'knot' => 'twin_call', 'attempts' => %w[call-ab12-1 call-ab12-2] }])
      assert_equal [{ 'knot' => 'twin_call', 'attempts' => %w[call-ab12-1 call-ab12-2] }], slot['cutAttempts']
      refute slot.key?('live')
      refute slot.key?('forced')
    end

    test 'cut attempts: hostile entries are dropped, extra keys stripped, ids cleaned' do
      cuts = [
        'twin_call', 7, nil, [], { 'knot' => 'no_ids' }, { 'knot' => 'empty', 'attempts' => [] },
        { 'knot' => 'bad ids', 'attempts' => ['call-1'] }, { 'knot' => '<x>', 'attempts' => ['call-1'] },
        { 'knot' => 7, 'attempts' => ['call-1'] }, { 'knot' => 'k1', 'attempts' => 'call-1' },
        { 'knot' => 'k2', 'attempts' => [7, nil, '<x>', 'a' * 33] },
        { 'knot' => 'k3', 'attempts' => ['call-ab12-9', 'has space', { 'id' => 'x' }], 'state' => 'missed', 'live' => { 'knot' => 'x' } }
      ]
      assert_equal [{ 'knot' => 'k3', 'attempts' => ['call-ab12-9'] }], saved_cuts(cuts)['cutAttempts']
    end

    test 'cut attempts: at most four knots, each once, eight ids each, the latest' do
      ids = (1..20).map { |i| "call-x-#{i}" }
      cuts = (1..9).map { |i| { 'knot' => "k#{i}", 'attempts' => ids } }
      cuts.unshift({ 'knot' => 'k1', 'attempts' => ['call-dup-1'] })
      kept = saved_cuts(cuts)['cutAttempts']
      assert_equal %w[k1 k2 k3 k4], kept.map { |r| r['knot'] }
      assert_equal ['call-dup-1'], kept[0]['attempts'], 'the first entry of a knot wins'
      assert_equal ids.last(8), kept[1]['attempts']
    end

    test 'cut attempts that are not an array, or all bad, leave no key and no slot' do
      ['x', 7, { 'knot' => 'k' }, nil, [nil, 'x']].each do |bad|
        slot = saved_cuts(bad)
        refute slot&.key?('cutAttempts'), "kept #{bad.inspect}"
      end
    end
  end
end
