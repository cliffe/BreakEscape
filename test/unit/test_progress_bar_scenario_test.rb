# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# scenarios/test_progress_bar, rendered as the server renders it, carries the config the engine reads.
class TestProgressBarScenarioTest < ActiveSupport::TestCase
  PATH = File.expand_path('../../scenarios/test_progress_bar/scenario.json.erb', __dir__)

  setup do
    @data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH), {}))
    room = @data.dig('rooms', 'office')
    @npcs = room['npcs'].index_by { |n| n['id'] }
    @objects = room['objects'].index_by { |o| o['id'] }
    @timers = @data['timers'].index_by { |t| t['id'] }
  end

  def sets(object_id)
    @objects.fetch(object_id)['triggerOnInteract'].to_h { |a| [a['key'], a['value']] }
  end

  test 'the bar timer names its NPC, pause, first pause global and results' do
    bar = @timers.fetch('bar_upload')
    assert_equal({ 'npc' => 'bar_npc', 'pauseOnHitMs' => 4000, 'firstPauseGlobal' => 'bar_first_pause',
                   'revealText' => 'payroll_records_2026.zip' }, bar['progressBar'])
    assert_equal 30_000, bar['delayMs']
    assert_equal({ 'bar_full' => true }, bar['setGlobal'])
    assert_empty check_progress_bar(@data)
  end

  test 'the objects start the bar, cancel it and start the clock' do
    assert_equal({ @timers.dig('bar_upload', 'startOnGlobal') => true }, sets('arm_switch'))
    assert_equal({ @timers.dig('bar_upload', 'cancelOnGlobal') => true }, sets('cancel_switch'))
    assert_equal({ @timers.dig('round_clock', 'startOnGlobal') => true }, sets('clock_switch'))
    assert_equal true, @timers.dig('round_clock', 'showCountdown')
  end

  test 'the bar NPC can be fought and the calm one cannot' do
    assert_kind_of Hash, @npcs.dig('bar_npc', 'behavior', 'hostile')
    assert_nil @npcs.dig('bar_npc', 'koImmune')
    assert_equal true, @npcs.dig('bar_colleague', 'koImmune')
    assert_nil @npcs.dig('bar_colleague', 'behavior')
  end

  test 'a full bar starts the countdown, and knocking the NPC out cancels it' do
    countdown = @timers.fetch('wipe_countdown')
    assert_equal @timers.dig('bar_upload', 'setGlobal').keys, [countdown['startOnGlobal']]
    assert_equal @npcs.dig('bar_npc', 'globalVarOnKO'), countdown['cancelOnGlobal']
    assert_equal true, countdown['showCountdown']
  end

  test 'every result of the bar has a line' do
    patterns = @npcs.dig('bar_colleague', 'eventMappings').map { |m| m['eventPattern'] }
    %w[bar_armed bar_first_pause bar_cancelled bar_full wipe_done].each do |name|
      assert_includes patterns, "global_variable_changed:#{name}"
    end
    assert_includes patterns, 'npc_ko:bar_npc'
  end
end
