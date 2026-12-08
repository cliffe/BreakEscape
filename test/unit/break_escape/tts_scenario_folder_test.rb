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
      TtsService.scenario_folder('test_seating', data, scenarios_dir: @scen, cache_dir: @cache)
    end

    test 'valid swap value is used' do
      assert_equal 'eh_lodge', folder('ttsScenario' => 'eh_lodge')
    end

    test 'absent value keeps the mission name' do
      assert_equal 'test_seating', folder({})
      assert_equal 'test_seating', folder(nil)
    end

    test 'unknown or uncached folder falls back' do
      assert_equal 'test_seating', folder('ttsScenario' => 'nope')
      assert_equal 'test_seating', folder('ttsScenario' => 'only_scen')
    end

    test 'hostile values fall back' do
      ['../x', '/etc', '..', '.', 'eh_lodge/..', '../scenarios/eh_lodge', "eh_lodge\0", '', ['eh_lodge'], 5, { 'a' => 1 }].each do |bad|
        assert_equal 'test_seating', folder('ttsScenario' => bad), bad.inspect
      end
    end
  end
end
