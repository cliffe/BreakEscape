require 'test_helper'
require 'open3'

module BreakEscape
  # SERVER_TRUST_FIX_PLAN.md S10: the Ruby side of the biometric threshold and the sample fields must
  # match the client (public/break_escape/js/systems/biometric-lock.js), or a lift the reader accepts
  # could be refused on the server, or the POST could carry fields the sanitiser drops.
  class BiometricRequiresSampleTest < ActiveSupport::TestCase
    JS_PATH = BreakEscape::Engine.root.join('public/break_escape/js/systems/biometric-lock.js')

    def js
      @js ||= JS_PATH.read
    end

    test 'the default threshold equals DEFAULT_BIOMETRIC_THRESHOLD in biometric-lock.js' do
      m = js.match(/export const DEFAULT_BIOMETRIC_THRESHOLD = ([0-9.]+);/)
      assert m, 'biometric-lock.js defines DEFAULT_BIOMETRIC_THRESHOLD'
      assert_in_delta m[1].to_f, Game::DEFAULT_BIOMETRIC_THRESHOLD, 1e-12
    end

    test 'the epsilon matches the reader (quality + 1e-9 < needed is low quality)' do
      assert_match(/\+ 1e-9 < needed/, js)
      assert_in_delta 1e-9, Game::BIOMETRIC_QUALITY_EPSILON, 1e-15
    end

    # The same inputs run through JS toThreshold (node) and Game.biometric_threshold. Inputs are the
    # shapes a scenario can hold (numbers, numeric strings, junk); `null` in the fixture means "no
    # threshold", which both sides turn into the default 0.4.
    FIXTURE = BreakEscape::Engine.root.join('test/fixtures/files/biometric_thresholds.json')

    test 'biometric_threshold gives the same answer as toThreshold in biometric-lock.js for every fixture input' do
      inputs = JSON.parse(FIXTURE.read)['inputs']
      script = "import(#{JSON.generate("file://#{JS_PATH}")}).then(m => { const i = JSON.parse(process.argv[1]);" \
               'console.log(JSON.stringify(i.map(v => { const t = m.toThreshold(v); return t === null ? m.DEFAULT_BIOMETRIC_THRESHOLD : t; }))); });'
      out, status = Open3.capture2('node', '-e', script, JSON.generate(inputs))
      skip 'node not available' unless status.success?
      js_values = JSON.parse(out)
      inputs.each_with_index do |v, i|
        assert_in_delta js_values[i], Game.biometric_threshold({ 'biometricMatchThreshold' => v }), 1e-12, "input #{v.inspect}"
      end
    end

    test 'biometric_threshold on a missing lock is the default' do
      assert_in_delta 0.4, Game.biometric_threshold({}), 1e-12
      assert_in_delta 0.4, Game.biometric_threshold(nil), 1e-12
    end

    test 'the bootstrap room stub keeps requiresSample and biometricMatchThreshold (review M1)' do
      scenario = { 'startRoom' => 'lobby', 'rooms' => {
        'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'vault' }, 'objects' => [] },
        'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'biometric', 'requires' => 'Ann',
                     'requiresSample' => true, 'biometricMatchThreshold' => 0.6, 'connections' => { 'south' => 'lobby' } }
      } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario_data: scenario, player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
      vault = game.filtered_scenario_for_bootstrap['rooms']['vault']
      assert_equal true, vault['requiresSample']
      assert_in_delta 0.6, vault['biometricMatchThreshold'], 1e-12
    end

    test 'the client trims a sample to exactly the fields the server keeps' do
      m = js.match(/BIOMETRIC_SERVER_SAMPLE_KEYS = Object\.freeze\(\[(.*?)\]\)/m)
      assert m, 'biometric-lock.js defines BIOMETRIC_SERVER_SAMPLE_KEYS'
      keys = m[1].scan(/'([^']+)'/).flatten
      assert_equal Game::BIOMETRIC_SAMPLE_KEYS.sort, keys.sort
    end
  end
end
