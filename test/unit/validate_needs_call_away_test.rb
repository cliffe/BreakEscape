# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_npc_needs'

# ValidateNpcNeeds: people who can be called away (needs.called_away)
class ValidateNeedsCallAwayTest < ActiveSupport::TestCase
  # A desk in the office, the place to be called to one door east, and a far room behind that.
  def scenario
    {
      'startRoom' => 'office',
      'rooms' => {
        'office' => {
          'connections' => { 'east' => 'store' },
          'objects' => [{ 'id' => 'pc', 'type' => 'pc', 'owner' => 'dan', 'lockType' => 'login' }],
          'npcs' => [{
            'id' => 'dan', 'displayName' => 'Dan', 'needsHome' => 'pc',
            'habits' => { 'locksScreen' => 'never' },
            'awayTiming' => { 'warnLeadSeconds' => 10 },
            'needsKnownRooms' => { 'store' => ['called_away'] },
            'needs' => { 'called_away' => { 'decayPerMin' => 0.01, 'urgentAt' => 50, 'initial' => 100, 'jitterPct' => 0 } },
            'eventMappings' => [{ 'eventPattern' => 'call_away_busy:dan' }, { 'eventPattern' => 'call_away_silent:dan' }]
          }]
        },
        'store' => {
          'connections' => { 'west' => 'office', 'east' => 'shed' },
          'objects' => [{ 'id' => 'rack', 'type' => 'servers',
                          'affordance' => { 'satisfies' => 'called_away', 'restores' => 100, 'useSeconds' => 60 } }]
        },
        'shed' => { 'connections' => { 'west' => 'store' }, 'objects' => [] }
      }
    }
  end

  def dan(json)
    json.dig('rooms', 'office', 'npcs', 0)
  end

  def desk_pc(json)
    json.dig('rooms', 'office', 'objects', 0)
  end

  def rack(json)
    json.dig('rooms', 'store', 'objects', 0)
  end


  # Errors and warnings only; the T1/P report is information
  def check(**kw)
    json = scenario
    yield json if block_given?
    ValidateNpcNeeds.check(json, **kw).reject { |i| i.start_with?('ℹ️') }
  end

  def assert_one(out, level, text)
    hits = out.select { |i| i.include?(text) }
    assert_equal 1, hits.size, out.join("\n")
    assert_includes hits.first, level
  end

  test 'a well set up person passes' do
    assert_empty check
  end

  test 'no needsHome' do
    assert_one check { |j| dan(j).delete('needsHome') }, 'ERROR', 'no needsHome'
  end

  test 'wrong need numbers' do
    { 'decayPerMin' => 1, 'urgentAt' => 40, 'initial' => 90, 'jitterPct' => 10 }.each do |k, v|
      assert_one check { |j| dan(j)['needs']['called_away'][k] = v }, 'WARNING', 'wander off'
    end
  end

  test 'absent initial and jitterPct are fine' do
    assert_empty check { |j| dan(j)['needs']['called_away'].except!('initial', 'jitterPct') }
  end

  test 'nowhere to go' do
    assert_one check { |j| rack(j).delete('affordance') }, 'ERROR', 'no object whose affordance.satisfies'
    assert_one check { |j| rack(j).merge!('private' => true, 'owner' => 'eve') }, 'ERROR', 'impossible under its room leash'
  end

  test 'only their own desk' do
    out = check do |j|
      desk_pc(j)['affordance'] = rack(j).delete('affordance')
      dan(j).delete('needsKnownRooms')
    end
    assert_one out, 'ERROR', 'their own needsHome'
  end

  test 'source more than one door away' do
    out = check do |j|
      j['rooms']['shed']['objects'] << j['rooms']['store']['objects'].pop
      dan(j).delete('needsKnownRooms')
    end
    assert_one out, 'ERROR', 'or one door from it'
  end

  test 'a listed room too far away is reported once' do
    out = check do |j|
      j['rooms']['shed']['objects'] << j['rooms']['store']['objects'].pop
      dan(j)['needsKnownRooms'] = { 'shed' => ['called_away'] }
    end
    assert_equal 1, out.grep(/ERROR/).size, out.join("\n")
  end

  test 'source next door but not a known room' do
    assert_one check { |j| dan(j).delete('needsKnownRooms') }, 'ERROR', 'not in needsKnownRooms'
  end

  test 'source in the home room needs no known room' do
    out = check do |j|
      j['rooms']['office']['objects'] << j['rooms']['store']['objects'].pop
      dan(j).delete('needsKnownRooms')
    end
    assert_empty out
  end

  test 'stay outside 60 to 90 seconds' do
    [59, 91].each do |sec|
      assert_one check { |j| rack(j)['affordance']['useSeconds'] = sec }, 'WARNING', '60 to 90'
    end
    assert_empty check { |j| rack(j)['affordance']['useSeconds'] = 90 }
  end

  test 'screen habit that varies' do
    [
      ->(j) { dan(j)['habits'] = { 'locksScreen' => 'sometimes' } },
      ->(j) { dan(j)['habits'] = { 'screen' => { 'lockIfAwayOverSeconds' => 30 } } },
      ->(j) { desk_pc(j)['lockChance'] = 0.5 }
    ].each do |change|
      assert_one check { |j| change.call(j) }, 'ERROR', 'differs from game to game'
    end
    assert_one check(screen_habits: { 'dan' => { 'lockChance' => 0.5 } }), 'ERROR', 'differs from game to game'
  end

  test 'a fixed screen habit passes' do
    assert_empty check { |j| dan(j)['habits'] = { 'locksScreen' => 'always' } }
    assert_empty check { |j| dan(j).delete('habits') }
  end

  test 'auto lock over a never locks person' do
    out = check do |j|
      j['policies'] = { 'strict' => { 'autoLockMin' => 0 } }
      desk_pc(j)['policy'] = 'strict'
    end
    assert_one out, 'WARNING', 'autoLockMin 0'
  end

  test 'magnet that holds as long as the call away stay' do
    magnet = { 'id' => 'cake', 'type' => 'cake', 'droppable' => true,
               'affordance' => { 'useSeconds' => 60, 'magnet' => {} } }
    add = lambda do |j, m|
      j['startItemsInInventory'] = [m]
      j['globalVariables'] = { 'cake_servings' => 1 }
    end
    assert_one check { |j| add.call(j, magnet) }, 'WARNING', 'not less than'
    short = magnet.merge('affordance' => { 'useSeconds' => 20, 'magnet' => {} })
    assert_empty check { |j| add.call(j, short) }.grep(/not less than/)
  end

  test 'no return warning' do
    assert_one check { |j| dan(j).delete('awayTiming') }, 'WARNING', 'warnLeadSeconds'
  end

  test 'nothing mapped for busy' do
    assert_one check { |j| dan(j)['eventMappings'].shift }, 'ERROR', 'call_away_busy:dan'
  end

  test 'nothing mapped for silent' do
    assert_one check { |j| dan(j)['eventMappings'].pop }, 'WARNING', 'call_away_silent:dan'
  end

  test 'nothing new without called_away' do
    out = check do |j|
      dan(j)['needs'] = { 'caffeine' => { 'decayPerMin' => 1, 'urgentAt' => 50 } }
      dan(j).except!('needsKnownRooms', 'awayTiming', 'eventMappings')
      rack(j)['affordance'] = { 'satisfies' => 'caffeine', 'useSeconds' => 5 }
    end
    assert_empty out.grep(/call|screen habit|warnLead/)
  end
end
