require 'test_helper'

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

    test 'biometric_threshold follows resolveBiometricThreshold: 0..1, a percent, capped, else the default' do
      t = ->(v) { Game.biometric_threshold({ 'biometricMatchThreshold' => v }) }
      assert_in_delta 0.5, t.call(0.5), 1e-12
      assert_in_delta 0.85, t.call(85), 1e-12
      assert_in_delta 1.0, t.call(1), 1e-12
      assert_in_delta 1.0, t.call(250), 1e-12
      assert_in_delta 0.0, t.call(0), 1e-12
      assert_in_delta 0.6, t.call('0.6'), 1e-12
      [nil, '', -1, 'abc'].each { |v| assert_in_delta 0.4, t.call(v), 1e-12, v.inspect }
      assert_in_delta 0.4, Game.biometric_threshold({}), 1e-12
      assert_in_delta 0.4, Game.biometric_threshold(nil), 1e-12
    end

    test 'the client trims a sample to exactly the fields the server keeps' do
      m = js.match(/BIOMETRIC_SERVER_SAMPLE_KEYS = Object\.freeze\(\[(.*?)\]\)/m)
      assert m, 'biometric-lock.js defines BIOMETRIC_SERVER_SAMPLE_KEYS'
      keys = m[1].scan(/'([^']+)'/).flatten
      assert_equal Game::BIOMETRIC_SAMPLE_KEYS.sort, keys.sort
    end
  end
end
