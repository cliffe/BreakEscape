# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# timers[].progressBar rules (check_progress_bar) and its schema entry.
class ValidateProgressBarTest < ActiveSupport::TestCase
  BAR = { 'npc' => 'sender', 'pauseOnHitMs' => 4000, 'firstPauseGlobal' => 'first_pause' }.freeze

  def scenario(bar: BAR, **timer)
    base = { 'id' => 'send', 'startOnGlobal' => 'armed', 'delayMs' => 30_000, 'progressBar' => bar }
    { 'globalVariables' => { 'first_pause' => false, 'armed' => false },
      'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'sender' }] } }, 'timers' => [base.merge(timer.transform_keys(&:to_s))] }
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
    data = scenario
    never_read = check_globals_never_read(data, File.expand_path('../..', __dir__)).grep(/first_pause/)
    assert_equal 1, never_read.size, never_read.inspect
  end

  test 'the schema knows progressBar and its keys' do
    schema = JSON.parse(File.read(File.expand_path('../../scripts/scenario-schema.json', __dir__)))
    bar = schema.dig('properties', 'timers', 'items', 'properties', 'progressBar')
    assert_equal (BAR.keys + ['revealText']).sort, bar['properties'].keys.sort
    assert_equal ['npc'], bar['required']
    assert_equal false, bar['additionalProperties']
    assert_equal 28, bar.dig('properties', 'revealText', 'maxLength')
    assert_equal '^[ -~]+$', bar.dig('properties', 'revealText', 'pattern')
  end

  test 'an undeclared firstPauseGlobal is an error' do
    assert_one 'ERROR', /firstPauseGlobal/, issues(bar: BAR.merge('firstPauseGlobal' => 'first_pasue'))
    assert_empty issues(bar: BAR.except('firstPauseGlobal'))
  end

  test 'firstPauseGlobal is a scenario write for carry-over and for the ink collision check' do
    assert_equal ['/timers[0]/progressBar/firstPauseGlobal'], carry_over_json_writes(scenario)['first_pause'].map(&:first)

    Dir.mktmpdir do |dir|
      File.write(File.join(dir, 'sender.ink'), "VAR first_pause = false\n~ first_pause = true\n")
      data = scenario.merge('rooms' => { 'r' => { 'npcs' => [{ 'id' => 'sender', 'storyPath' => 'sender.json' }] } })
      found = check_ink_global_collisions(data, dir)
      assert_one 'WARNING', /firstPauseGlobal/, found
    end
  end

  test 'revealText must be a non-empty string of at most 28 characters' do
    ['', '   ', 7, nil, ['a'], 'x' * 29].each do |v|
      assert_one 'ERROR', /revealText/, issues(bar: BAR.merge('revealText' => v))
    end
    ['x' * 28, ' ~', '<b>hi</b> & "x"'].each do |v|
      assert_empty issues(bar: BAR.merge('revealText' => v)), v
    end
  end

  test 'revealText outside printable ASCII is an error' do
    ["caf\u00E9", "\u{1F511}", "a\tb", "a\nb", "a\u007F"].each do |v|
      assert_one 'ERROR', /printable ASCII/, issues(bar: BAR.merge('revealText' => v))
    end
  end

  test 'revealText that looks like a VM flag is an error' do
    ['flag{placeholder}', 'send FLAG{x}'].each do |v|
      found = issues(bar: BAR.merge('revealText' => v))
      assert_one 'ERROR', /revealText/, found
      assert_not_includes found.first, v
    end
  end

  test 'revealText equal to a declared flag value is an error that does not print it' do
    value = 'placeholder-value-zz9'
    data = scenario(bar: BAR.merge('revealText' => value.upcase))
    data['rooms']['r']['objects'] = [{ 'id' => 'station', 'flags' => [value] }]
    found = check_progress_bar(data)
    assert_one 'ERROR', /revealText/, found
    assert_not_includes found.first.downcase, value
  end
end
