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
      begin
        out, err, status = Open3.capture3('node', '-e', script, JSON.generate(inputs))
      rescue Errno::ENOENT
        skip 'node not available'
      end
      assert status.success?, "node failed to run toThreshold (the JS and Ruby thresholds may have drifted): #{err}"
      js_values = JSON.parse(out)
      inputs.each_with_index do |v, i|
        assert_in_delta js_values[i], Game.biometric_threshold({ 'biometricMatchThreshold' => v }), 1e-12, "input #{v.inspect}"
      end
    end

    test 'biometric_threshold on a missing lock is the default' do
      assert_in_delta 0.4, Game.biometric_threshold({}), 1e-12
      assert_in_delta 0.4, Game.biometric_threshold(nil), 1e-12
    end

    test 'the bootstrap room stub keeps requiresSample and, only then, biometricMatchThreshold (review M1, R2 MINOR 1)' do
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

    test 'a biometric door that is not opted in keeps no threshold in the bootstrap (client default 0.4, as on main)' do
      scenario = { 'startRoom' => 'lobby', 'rooms' => {
        'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'vestry', 'east' => 'cellar' }, 'objects' => [] },
        'vestry' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'biometric', 'requires' => 'Ann',
                      'biometricMatchThreshold' => 0.7, 'connections' => { 'south' => 'lobby' } },
        'cellar' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'biometric', 'requires' => 'Ann',
                      'requiresSample' => false, 'biometricMatchThreshold' => 0.5, 'connections' => { 'west' => 'lobby' } }
      } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario_data: scenario, player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
      rooms = game.filtered_scenario_for_bootstrap['rooms']
      assert_not rooms['vestry'].key?('biometricMatchThreshold')
      assert_not rooms['cellar'].key?('biometricMatchThreshold')
      assert_not rooms['vestry'].key?('requiresSample')
    end

    # R2 MINOR 2: numbers in a synced sample are finite floats or integers within 2**53
    test 'the sample sanitiser drops a huge integer and non-finite floats and keeps ordinary numbers' do
      scenario = { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'type' => 'room_office', 'objects' => [
        { 'type' => 'notes', 'id' => 'n', 'hasFingerprint' => true, 'fingerprintOwner' => 'Ann' }
      ] } } }
      game = Game.new(scenario_data: scenario, player_state: {})
      huge = Integer('9' * 20_000)
      game.merge_biometric_samples!([{ 'owner' => 'Ann', 'quality' => 0.7, 'id' => huge, 'rating' => huge,
                                       'ownerName' => Float::NAN, 'surface' => Float::INFINITY,
                                       'sourceRoomId' => -Float::INFINITY, 'pattern' => 2**53 + 1,
                                       'ownerId' => 12, 'collectedAt' => 12, 'sourceObjectId' => 0.25 }])
      kept = game.player_state['biometricSamples'].first
      %w[id rating ownerName surface sourceRoomId pattern].each { |k| assert_not kept.key?(k), "#{k} should be dropped" }
      assert_equal 12, kept['ownerId']
      assert_not kept.key?('collectedAt'), 'collectedAt is kept only as a string'
      assert_in_delta 0.25, kept['sourceObjectId'], 1e-12
      assert_operator JSON.generate(kept).length, :<, 500
    end

    test 'quality counts only as a finite number or numeric string; others drop the sample (R3 MINOR 1)' do
      scenario = { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'type' => 'room_office', 'objects' => [
        { 'type' => 'notes', 'id' => 'n', 'hasFingerprint' => true, 'fingerprintOwner' => 'Ann' }
      ] } } }
      [true, false, [1], { 'a' => 1 }, 'high', 'NaN', Float::NAN, 10**5000].each do |bad|
        game = Game.new(scenario_data: scenario, player_state: {})
        game.merge_biometric_samples!([{ 'owner' => 'Ann', 'quality' => bad }])
        assert_empty Array(game.player_state['biometricSamples']), "quality #{bad.inspect[0, 20]} should drop the sample"
      end
      game = Game.new(scenario_data: scenario, player_state: {})
      game.merge_biometric_samples!([{ 'owner' => 'Ann', 'quality' => '0.7' }])
      assert_in_delta 0.7, game.player_state['biometricSamples'].first['quality']
    end

    test 'a hand-edited non-numeric stored quality counts as 0.0 and does not raise in biometric_sample_passes?' do
      scenario = { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'type' => 'room_office', 'objects' => [
        { 'type' => 'notes', 'id' => 'n', 'hasFingerprint' => true, 'fingerprintOwner' => 'Ann' }
      ] } } }
      lock = { 'requiresSample' => true, 'requires' => ['Ann'], 'biometricMatchThreshold' => 0.0 }
      [true, [1], { 'a' => 1 }, 'high', nil].each do |bad|
        game = Game.new(scenario_data: scenario, player_state: { 'biometricSamples' => [{ 'owner' => 'Ann', 'quality' => bad }] })
        assert_nothing_raised { game.biometric_sample_passes?(lock) }
      end
      game = Game.new(scenario_data: scenario, player_state: { 'biometricSamples' => [{ 'owner' => 'Ann', 'quality' => 'high' }] })
      assert_not game.biometric_sample_passes?(lock.merge('biometricMatchThreshold' => 0.1))
    end

    test 'a stored non-string collectedAt does not raise when merged with a string (R3 MINOR 1)' do
      scenario = { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'type' => 'room_office', 'objects' => [
        { 'type' => 'notes', 'id' => 'n', 'hasFingerprint' => true, 'fingerprintOwner' => 'Ann' }
      ] } } }
      game = Game.new(scenario_data: scenario, player_state: { 'biometricSamples' => [
        { 'owner' => 'Ann', 'quality' => 0.2, 'collectedAt' => true }
      ] })
      game.merge_biometric_samples!([{ 'owner' => 'Ann', 'quality' => 0.6, 'collectedAt' => '2026-01-01' }])
      assert_equal '2026-01-01', game.player_state['biometricSamples'].first['collectedAt']
    end

    test 'the client trims a sample to exactly the fields the server keeps' do
      m = js.match(/BIOMETRIC_SERVER_SAMPLE_KEYS = Object\.freeze\(\[(.*?)\]\)/m)
      assert m, 'biometric-lock.js defines BIOMETRIC_SERVER_SAMPLE_KEYS'
      keys = m[1].scan(/'([^']+)'/).flatten
      assert_equal Game::BIOMETRIC_SAMPLE_KEYS.sort, keys.sort
    end
  end
end
