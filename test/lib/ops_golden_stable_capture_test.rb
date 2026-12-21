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

    test 'a string mixing a draw with an authored edit keeps the fresh text and the draw agrees everywhere' do
      stored = fixture
      fresh = fixture(pin: '9876', password: 'Zyxw9876')
      redraw = fixture(pin: '1111', password: 'Qwer1111')
      [fresh, redraw].each do |f|
        f.delete('expected')
        f['scenario']['rooms']['server_room']['objects'].first['text'] = "Server room keypad (new): #{f['scenario']['rooms']['server_room']['requires']}"
      end
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      room = fresh['scenario']['rooms']['server_room']
      assert_equal 'Server room keypad (new): 1234', room['objects'].first['text']
      assert_equal '1234', room['requires']
      assert_equal 'Abcd1234', fresh['steps'].first['params']['key']
    end

    test 'two draws in one string never bring back the stored string' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 'PIN 9876, door code WXYZ' }, { 'a' => 'PIN 1234, code ABCD' }, { 'a' => 'PIN 1111, door code QRST' }
      )
      assert_equal 'PIN 9876, door code WXYZ', result['a']
    end

    test 'a shared suffix does not make a longer drawn string match the stored one' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 'Keypad: 98764 ok' }, { 'a' => 'Keypad: 1234 ok' }, { 'a' => 'Keypad: 11114 ok' }
      )
      assert_equal 'Keypad: 98764 ok', result['a']
    end

    test 'several drawn spans in one string each take the stored span' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 'PIN 9876, code WXYZ' }, { 'a' => 'PIN 1234, code ABCD' }, { 'a' => 'PIN 1111, code QRST' }
      )
      assert_equal 'PIN 1234, code ABCD', result['a']
    end

    test 'a reordered array pairs elements by id, so one entry never gets the other\'s draw' do
      stored = { 'o' => [{ 'id' => 'a', 'pin' => '1234' }, { 'id' => 'b', 'pin' => '2222' }] }
      fresh = { 'o' => [{ 'id' => 'b', 'pin' => '9876' }, { 'id' => 'a', 'pin' => '5555' }] }
      redraw = { 'o' => [{ 'id' => 'b', 'pin' => '1111' }, { 'id' => 'a', 'pin' => '6666' }] }
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      assert_equal [{ 'id' => 'b', 'pin' => '2222' }, { 'id' => 'a', 'pin' => '1234' }], fresh['o']
    end

    test 'a string draw whose shape changed is not hidden by the stored value' do
      result = OpsGolden.reuse_stored_render_values(
        { 'pin' => '987654', 'roll' => 100, 'dice' => 4 },
        { 'pin' => '1234', 'roll' => 11, 'dice' => 3 },
        { 'pin' => '111111', 'roll' => 200, 'dice' => 2 }
      )
      assert_equal '987654', result['pin']
      assert_equal 11, result['roll']
      assert_equal 3, result['dice']
    end

    test 'two fields that drew the same value each take their own stored value' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 84, 'b' => 84 }, { 'a' => 10, 'b' => 20 }, { 'a' => 5, 'b' => 6 }
      )
      assert_equal 10, result['a']
      assert_equal 20, result['b']
    end

    test 'a draw is reused when the two renders share a character inside the token' do
      result = OpsGolden.reuse_stored_render_values({ 'a' => 'PIN 1234' }, { 'a' => 'PIN 7784' }, { 'a' => 'PIN 1294' })
      assert_equal 'PIN 7784', result['a']
    end

    test 'several drawn tokens survive characters the renders share by chance' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 'PIN 9876, code WXYZ' }, { 'a' => 'PIN 1234, code ABCD' }, { 'a' => 'PIN 1171, code WQRZ' }
      )
      assert_equal 'PIN 1234, code ABCD', result['a']
    end

    test 'an authored edit beside a draw, split by a space, keeps the fresh text' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 'PIN 9876 new' }, { 'a' => 'PIN 1234 old' }, { 'a' => 'PIN 1111 new' }
      )
      assert_equal 'PIN 9876 new', result['a']
    end

    test 'two spans with the same fresh text take their own stored values' do
      result = OpsGolden.reuse_stored_render_values({ 'a' => 'AB-AB x1' }, { 'a' => 'XY-ZW x1' }, { 'a' => 'CD-CD x1' })
      assert_equal 'XY-ZW x1', result['a']
    end

    test 'a boolean that differs between renders is not a draw' do
      result = OpsGolden.reuse_stored_render_values({ 'b' => true }, { 'b' => false }, { 'b' => false })
      assert_equal true, result['b']
    end

    test 'authored text between two draws of different widths is not replaced by stored text' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 'id 99 edited 5' }, { 'a' => 'id 77 oldxxx 8' }, { 'a' => 'id 100 edited 6' }
      )
      assert_equal 'id 99 edited 5', result['a']
    end

    test 'two draws of different widths around unchanged text take the stored draws' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 'id 99 edited 5' }, { 'a' => 'id 77 edited 8' }, { 'a' => 'id 100 edited 6' }
      )
      assert_equal 'id 77 edited 8', result['a']
    end

    test 'a single draw that changes width takes the stored draw' do
      result = OpsGolden.reuse_stored_render_values(
        { 'a' => 'roll 9 of 10' }, { 'a' => 'roll 7 of 10' }, { 'a' => 'roll 10 of 10' }
      )
      assert_equal 'roll 7 of 10', result['a']
    end

    test 'a token with a non-ASCII letter is one draw' do
      result = OpsGolden.reuse_stored_render_values({ 'a' => 'PIN ñ1234' }, { 'a' => 'PIN ö7784' }, { 'a' => 'PIN ñ1294' })
      assert_equal 'PIN ö7784', result['a']
    end

    test 'a draw that collides as a string is found with a third render' do
      stored = fixture
      pristine = fixture(password: 'Zyxw9876', room: 'finance')
      second = fixture(password: 'Zyxw9876', room: 'finance')
      third = fixture(password: 'Qwer1111', room: 'finance')
      [pristine, second, third].each { |f| f.delete('expected') }
      fresh = Marshal.load(Marshal.dump(pristine))
      OpsGolden.reuse_stored_render_values(fresh, stored, second)
      assert_equal 'Zyxw9876', fresh['scenario']['networks']['office_lan']['wifi']['psk']
      fresh = pristine
      redraw = OpsGolden.redraw_with_any_disagreement(fresh, second, third)
      OpsGolden.reuse_stored_render_values(fresh, stored, redraw)
      assert_equal 'Abcd1234', fresh['scenario']['networks']['office_lan']['wifi']['psk']
      assert_equal 'Abcd1234', fresh['steps'].first['params']['key']
      assert_equal 'finance', fresh['scenario']['startRoom']
    end

    test 'a string whose only change is the draw takes the stored string' do
      assert_equal 'Keypad: 1234 ok', OpsGolden.reuse_stored_render_values(
        { 'a' => 'Keypad: 9876 ok' }, { 'a' => 'Keypad: 1234 ok' }, { 'a' => 'Keypad: 1111 ok' }
      )['a']
    end

    test 'a draw whose stored value has another class keeps the fresh value, and booleans are not draws' do
      result = OpsGolden.reuse_stored_render_values(
        { 'n' => 5, 'b' => true, 'z' => 3 }, { 'n' => '5', 'b' => false, 'z' => 8 }, { 'n' => 6, 'b' => false, 'z' => 4 }
      )
      assert_equal 5, result['n']
      assert_equal true, result['b']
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
