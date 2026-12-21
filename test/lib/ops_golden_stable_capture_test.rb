require 'test_helper'
require_relative '../support/ops_golden'

# Capture keeps an existing golden when a fresh render only redrew per-render random values
# and the replayed answers and state still match. A field is a draw only when two fresh
# renders disagree. Replay itself still compares those values.
module BreakEscape
  class OpsGoldenStableCaptureTest < ActiveSupport::TestCase
    DEFAULTS = {}.freeze

    def fixture(roll: 11, pin: '1234', password: 'Abcd1234', room: 'lobby', ok: true)
      {
        'name' => 'demo',
        'clock' => OpsGolden::DEFAULT_CLOCK,
        'description' => 'stable capture',
        'scenario' => {
          'startRoom' => room,
          'globalVariables' => { 'lodge_ask_quayle_menon' => roll, 'lodge_push_quayle_show' => 7 },
          'networks' => { 'office_lan' => { 'wifi' => { 'psk' => password } } },
          'rooms' => {
            'server_room' => {
              'requires' => pin,
              'objects' => [{ 'text' => "Server room keypad: #{pin}" }]
            }
          }
        },
        'playerState' => { 'currentRoom' => room },
        'steps' => [{ 'id' => 'join', 'method' => 'POST', 'path' => 'network/join',
                      'params' => { 'key' => password } }],
        'expected' => {
          'answers' => [{ 'id' => 'join', 'status' => 200, 'body' => { 'ok' => ok, 'lodge_ask_quayle_menon' => roll } }],
          'state' => { 'currentRoom' => room, 'globalVariables' => { 'lodge_ask_quayle_menon' => roll } }
        }
      }
    end

    test 'a random draw is kept stable from the stored golden' do
      stored = fixture
      fresh = fixture(roll: 99, pin: '9876', password: 'Zyxw9876')
      redraw = fixture(roll: 42, pin: '1111', password: 'Qwer1111')
      fresh.delete('expected')
      redraw.delete('expected')
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      assert_equal stored['scenario'], fresh['scenario']
      assert_equal stored['steps'], fresh['steps']
    end

    test 'a deliberate fixed-value edit is picked up' do
      stored = fixture
      fresh = fixture(roll: 99, pin: '5678', password: 'FixedPw1')
      redraw = fixture(roll: 42, pin: '5678', password: 'FixedPw1')
      fresh.delete('expected')
      redraw.delete('expected')
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      assert_equal '5678', fresh['scenario']['rooms']['server_room']['requires']
      assert_equal 'FixedPw1', fresh['scenario']['networks']['office_lan']['wifi']['psk']
      assert_equal 'FixedPw1', fresh['steps'].first['params']['key']
      assert_equal 11, fresh['scenario']['globalVariables']['lodge_ask_quayle_menon']
    end

    test 'reuse leaves a real scenario edit as rendered' do
      stored = fixture
      fresh = fixture(roll: 99, room: 'finance')
      redraw = fixture(roll: 42, room: 'finance')
      fresh.delete('expected')
      redraw.delete('expected')
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      assert_equal 'finance', fresh['scenario']['startRoom']
      assert_equal 11, fresh['scenario']['globalVariables']['lodge_ask_quayle_menon']
    end

    test 'an authored edit keeps its change and every draw still takes the stored value' do
      stored = fixture
      fresh = fixture(roll: 99, pin: '9876', password: 'Zyxw9876', room: 'finance')
      redraw = fixture(roll: 42, pin: '1111', password: 'Qwer1111', room: 'finance')
      fresh.delete('expected')
      redraw.delete('expected')
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      assert_equal 'finance', fresh['scenario']['startRoom']
      assert_equal 'finance', fresh['playerState']['currentRoom']
      assert_equal 11, fresh['scenario']['globalVariables']['lodge_ask_quayle_menon']
      assert_equal '1234', fresh['scenario']['rooms']['server_room']['requires']
      assert_equal 'Server room keypad: 1234', fresh['scenario']['rooms']['server_room']['objects'].first['text']
      assert_equal 'Abcd1234', fresh['scenario']['networks']['office_lan']['wifi']['psk']
      assert_equal 'Abcd1234', fresh['steps'].first['params']['key']
    end

    test 'a string mixing a draw with an authored edit keeps the fresh string' do
      stored = fixture
      fresh = fixture(pin: '9876')
      redraw = fixture(pin: '1111')
      [fresh, redraw].each do |f|
        f.delete('expected')
        f['scenario']['rooms']['server_room']['objects'].first['text'] = "Server room keypad (new): #{f['scenario']['rooms']['server_room']['requires']}"
      end
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      assert_equal 'Server room keypad (new): 9876', fresh['scenario']['rooms']['server_room']['objects'].first['text']
      assert_equal '1234', fresh['scenario']['rooms']['server_room']['requires']
    end

    test 'a string whose only change is the draw takes the stored string' do
      assert_equal 'Keypad: 1234 ok', OpsGolden.reuse_stored_render_values(
        { 'a' => 'Keypad: 9876 ok' }, { 'a' => 'Keypad: 1234 ok' }, { 'a' => 'Keypad: 1111 ok' }
      )['a']
    end

    test 'a draw whose stored value has another class keeps the fresh value' do
      result = OpsGolden.reuse_stored_render_values(
        { 'n' => 5, 'b' => true, 'z' => 3 }, { 'n' => '5', 'b' => false, 'z' => 8 }, { 'n' => 6, 'b' => false, 'z' => 4 }
      )
      assert_equal 5, result['n']
      assert_equal false, result['b']
      assert_equal 8, result['z']
    end

    test 'reuse mutates and returns fresh' do
      fresh = { 'n' => 5 }
      assert_same fresh, OpsGolden.reuse_stored_render_values(fresh, { 'n' => 1 }, { 'n' => 6 })
      assert_equal 1, fresh['n']
    end

    test 'a draw that collides in two renders is found with a third render' do
      stored = fixture
      fresh = fixture(roll: 99, room: 'finance')
      second = fixture(roll: 99, room: 'finance')
      third = fixture(roll: 42, room: 'finance')
      [fresh, second, third].each { |f| f.delete('expected') }
      OpsGolden.reuse_stored_render_values(fresh, stored, second)
      assert_equal 99, fresh['scenario']['globalVariables']['lodge_ask_quayle_menon']
      redraw = OpsGolden.redraw_with_any_disagreement(fresh, second, third)
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      assert_equal 11, fresh['scenario']['globalVariables']['lodge_ask_quayle_menon']
      assert_equal 'finance', fresh['scenario']['startRoom']
    end

    test 'keep_existing_capture? is true when replay fields and the script match' do
      stored = fixture
      fresh = fixture
      assert OpsGolden.keep_existing_capture?(stored, fresh, defaults: DEFAULTS)
    end

    test 'keep_existing_capture? is false when a replayed answer differs' do
      stored = fixture
      fresh = fixture(ok: false)
      fresh['scenario'] = stored['scenario']
      fresh['steps'] = stored['steps']
      assert_not OpsGolden.keep_existing_capture?(stored, fresh, defaults: DEFAULTS)
    end

    test 'replay still fails when a stored render roll differs' do
      diffs = OpsGolden.compare(fixture['expected'], fixture(roll: 99)['expected'], defaults: DEFAULTS)
      assert diffs.any? { |line| line.include?('lodge_ask_quayle_menon') }
    end
  end
end
