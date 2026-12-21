require 'test_helper'

module BreakEscape
  # A call-recorded thread row carries the knot of the call it came from (callKnot), so a replayed
  # call can replace the earlier attempt's copy after a reload. Player-supplied: a string of knot-name
  # characters, 64 at most; anything else is dropped and the row stays.
  class PhoneMessageCallKnotTest < ActiveSupport::TestCase
    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'reception', 'rooms' => {} },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'globalVariables' => {} }
      )
    end

    def saved_row(call_knot)
      msg = { 'type' => 'npc', 'text' => 'Sixty-one hours.', 'timestamp' => 1 }
      msg = msg.merge('callKnot' => call_knot) unless call_knot == :absent
      @game.send(:merge_phone_state!, { 'dev' => { 'history' => [msg] } })
      @game.player_state.dig('phoneState', 'dev', 'history')[0]
    end

    test 'a knot name is saved' do
      assert_equal 'ring_call', saved_row('ring_call')['callKnot']
      assert_equal 'hub.call_2', saved_row('hub.call_2')['callKnot']
      assert_equal 'a' * 64, saved_row('a' * 64)['callKnot']
    end

    test 'a row without callKnot gains no key' do
      refute saved_row(:absent).key?('callKnot')
    end

    test 'hostile values are dropped, the row stays' do
      ['a' * 65, 'has space', '<script>x</script>', 'with-dash', "ring_call\n", '', 7, true, nil, ['ring_call'], { 'k' => 1 }].each do |bad|
        row = saved_row(bad)
        assert_equal 'Sixty-one hours.', row['text']
        refute row.key?('callKnot'), "kept #{bad.inspect}"
      end
    end

    def saved_attempt(call_attempt)
      msg = { 'type' => 'npc', 'text' => 'Sixty-one hours.', 'timestamp' => 1, 'callKnot' => 'ring_call' }
      msg = msg.merge('callAttempt' => call_attempt) unless call_attempt == :absent
      @game.send(:merge_phone_state!, { 'dev' => { 'history' => [msg] } })
      @game.player_state.dig('phoneState', 'dev', 'history')[0]
    end

    # callAttempt is the ringer's id of the call that wrote the row (call-12): letters, digits, _ and -, 32 at most
    test 'a call id is saved' do
      assert_equal 'call-12', saved_attempt('call-12')['callAttempt']
      assert_equal 'a' * 32, saved_attempt('a' * 32)['callAttempt']
    end

    test 'a row without callAttempt gains no key' do
      refute saved_attempt(:absent).key?('callAttempt')
    end

    test 'hostile callAttempt values are dropped, the row stays' do
      ['a' * 33, 'has space', '<script>x</script>', 'dot.dot', "call-1\n", '', 7, true, nil, ['call-1'], { 'k' => 1 }].each do |bad|
        row = saved_attempt(bad)
        assert_equal 'Sixty-one hours.', row['text']
        assert_equal 'ring_call', row['callKnot']
        refute row.key?('callAttempt'), "kept #{bad.inspect}"
      end
    end
  end
end
