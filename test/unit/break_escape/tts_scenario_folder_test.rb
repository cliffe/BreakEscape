require 'test_helper'
require 'tmpdir'
require 'fileutils'

module BreakEscape
  # A swapped test game (tools/playtest/swap-scenario-game.rb) finds its clips under the
  # swapped scenario's folder; the stored value is untrusted.
  class TtsScenarioFolderTest < ActiveSupport::TestCase
    setup do
      @root = Dir.mktmpdir
      @scen = Pathname.new(File.join(@root, 'scenarios'))
      @cache = Pathname.new(File.join(@root, 'tts_cache'))
      %w[eh_lodge only_scen].each { |d| FileUtils.mkdir_p(@scen.join(d)) }
      FileUtils.mkdir_p(@cache.join('eh_lodge'))
      FileUtils.mkdir_p(File.join(@root, 'x'))
    end

    teardown { FileUtils.remove_entry(@root) }

    def folder(data)
      TtsService.scenario_folder('test_seating', data, scenarios_dir: @scen)
    end

    test 'valid swap value is used' do
      assert_equal 'eh_lodge', folder('ttsScenario' => 'eh_lodge')
    end

    test 'absent value keeps the mission name' do
      assert_equal 'test_seating', folder({})
      assert_equal 'test_seating', folder(nil)
    end

    test 'unknown folder falls back' do
      assert_equal 'test_seating', folder('ttsScenario' => 'nope')
    end

    test 'a scenario with no cache folder yet still counts as swapped' do
      assert_equal 'only_scen', folder('ttsScenario' => 'only_scen')
    end

    test 'no host mission means no swap' do
      assert_nil TtsService.scenario_folder(nil, { 'ttsScenario' => 'eh_lodge' }, scenarios_dir: @scen)
    end

    test 'Game.strip_tts_scenario! removes the key' do
      assert_equal({ 'a' => 1 }, Game.strip_tts_scenario!({ 'a' => 1, 'ttsScenario' => 'eh_lodge' }))
    end

    test 'hostile values fall back' do
      ['../x', '/etc', '..', '.', 'eh_lodge/..', '../scenarios/eh_lodge', "eh_lodge\0", '', ['eh_lodge'], 5, { 'a' => 1 }].each do |bad|
        assert_equal 'test_seating', folder('ttsScenario' => bad), bad.inspect
      end
    end
  end
end
