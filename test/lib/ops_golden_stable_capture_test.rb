require 'test_helper'
require_relative '../support/ops_golden'

# Capture keeps an existing golden when a fresh render only redrew per-render random values
# and the replayed answers and state still match. Replay itself still compares those values.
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

    test 'reuse copies stored render rolls and generated tokens onto a fresh case' do
      stored = fixture
      fresh = fixture(roll: 99, pin: '9876', password: 'Zyxw9876')
      fresh.delete('expected')
      OpsGolden.reuse_stored_render_values(fresh, stored)
      assert_equal stored['scenario'], fresh['scenario']
      assert_equal stored['steps'], fresh['steps']
    end

    test 'reuse leaves a real scenario edit as rendered' do
      stored = fixture
      fresh = fixture(roll: 99, room: 'finance')
      fresh.delete('expected')
      OpsGolden.reuse_stored_render_values(fresh, stored)
      assert_equal 'finance', fresh['scenario']['startRoom']
      assert_equal 99, fresh['scenario']['globalVariables']['lodge_ask_quayle_menon']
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
