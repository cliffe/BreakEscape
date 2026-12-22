# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# timers[].progressBar rules (check_progress_bar) and its schema entry.
class ValidateProgressBarTest < ActiveSupport::TestCase
  BAR = { 'npc' => 'sender', 'pauseOnHitMs' => 4000, 'firstPauseGlobal' => 'first_pause' }.freeze

  def scenario(bar: BAR, **timer)
    base = { 'id' => 'send', 'startOnGlobal' => 'armed', 'delayMs' => 30_000, 'progressBar' => bar }
    { 'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'sender' }] } }, 'timers' => [base.merge(timer.transform_keys(&:to_s))] }
  end

  def issues(...)
    check_progress_bar(scenario(...))
  end

  def assert_one(level, pattern, list)
    assert_equal 1, list.size, list.inspect
    assert_includes list.first, level
    assert_match pattern, list.first
  end

  test 'a well formed bar, and a scenario without bars, raise nothing' do
    assert_empty issues
    assert_empty check_progress_bar('timers' => [{ 'id' => 'plain', 'delayMs' => 5 }])
    assert_empty check_progress_bar({})
  end

  test 'an unknown or missing npc id is an error' do
    assert_one 'ERROR', /progressBar\/npc/, issues(bar: BAR.merge('npc' => 'sendr'))
    assert_one 'ERROR', /progressBar\/npc/, issues(bar: BAR.except('npc'))
    assert_one 'ERROR', /must be an object/, issues(bar: true)
  end

  test 'a missing or non-positive delayMs is an error' do
    [nil, 0, -1, '30000'].each { |v| assert_one 'ERROR', /delayMs/, issues(delayMs: v) }
  end

  test 'a negative or non-number pauseOnHitMs is an error, none at all a warning' do
    [-1, '4000'].each { |v| assert_one 'ERROR', /pauseOnHitMs/, issues(bar: BAR.merge('pauseOnHitMs' => v)) }
    assert_one 'WARNING', /never pauses/, issues(bar: BAR.merge('pauseOnHitMs' => 0))
    assert_one 'WARNING', /never pauses/, issues(bar: BAR.except('pauseOnHitMs'))
  end

  test 'no startOnGlobal is a warning' do
    assert_one 'WARNING', /startOnGlobal/, issues(startOnGlobal: nil)
  end

  test 'clock and idle keys beside a bar are a warning' do
    assert_one 'WARNING', /showCountdown, waitUntilIdle/, issues(showCountdown: true, waitUntilIdle: true)
    assert_empty issues(showCountdown: false)
  end

  test 'firstPauseGlobal counts as something that sets its global' do
    data = scenario.merge('globalVariables' => { 'first_pause' => false, 'armed' => false })
    never_read = check_globals_never_read(data, File.expand_path('../..', __dir__)).grep(/first_pause/)
    assert_equal 1, never_read.size, never_read.inspect
  end

  test 'the schema knows progressBar and its keys' do
    schema = JSON.parse(File.read(File.expand_path('../../scripts/scenario-schema.json', __dir__)))
    bar = schema.dig('properties', 'timers', 'items', 'properties', 'progressBar')
    assert_equal BAR.keys.sort, bar['properties'].keys.sort
    assert_equal ['npc'], bar['required']
    assert_equal false, bar['additionalProperties']
  end
end
