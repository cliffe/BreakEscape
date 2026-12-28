# frozen_string_literal: true

require 'test_helper'
require 'json-schema'
require_relative '../../scripts/validate_scenario'

# SK1: lockType "story" is a door-only lock the story opens. The schema accepts it on a room and
# not on an object; the validator errors on a story door without a lockedHint or not locked, and
# on a story lock anywhere but a door.
class ValidateStoryLockTest < ActiveSupport::TestCase
  SCHEMA = JSON.parse(File.read(File.expand_path('../../scripts/scenario-schema.json', __dir__)))

  def scenario(vault = {}, objects = [])
    { 'startRoom' => 'hall',
      'rooms' => { 'hall' => { 'type' => 'room_office', 'connections' => { 'north' => 'vault' }, 'objects' => objects },
                   'vault' => { 'type' => 'room_office', 'connections' => { 'south' => 'hall' }, 'locked' => true,
                                'lockType' => 'story', 'lockedHint' => 'The warden opens this once you have talked.' }
                                .merge(vault) } }
  end

  test 'the schema lists story for rooms and not for objects' do
    assert_includes SCHEMA.dig('definitions', 'room', 'properties', 'lockType', 'enum'), 'story'
    refute_includes SCHEMA.dig('definitions', 'item', 'properties', 'lockType', 'enum'), 'story'
  end

  test 'a story door with a lockedHint is clean' do
    assert_empty check_story_locks(scenario)
  end

  test 'a story door without a lockedHint is an error' do
    [{ 'lockedHint' => nil }, { 'lockedHint' => '  ' }].each do |v|
      issues = check_story_locks(scenario(v))
      assert_equal 1, issues.size, issues.inspect
      assert_match(/ERROR.*vault.*lockedHint/, issues.first)
    end
  end

  test 'a story door that is not locked is an error' do
    issues = check_story_locks(scenario({ 'locked' => false }))
    assert_equal 1, issues.size
    assert_match(/ERROR.*not locked/, issues.first)
  end

  test 'a story lock on an object, nested or not, is an error' do
    objs = [{ 'id' => 'box', 'type' => 'safe', 'locked' => true, 'lockType' => 'story', 'lockedHint' => 'x' },
            { 'id' => 'outer', 'type' => 'safe', 'contents' => [{ 'id' => 'inner', 'locked' => true, 'lockType' => 'story' }] }]
    issues = check_story_locks(scenario({}, objs))
    assert_equal 2, issues.size, issues.inspect
    assert(issues.all? { |i| i.include?('ERROR') && i.include?('doors') })
    assert_match(/box/, issues[0])
    assert_match(/inner/, issues[1])
  end

  test 'a story door an NPC can open needs npcUnlockRequires' do
    [{ 'unlockable' => ['vault'] }, { 'eventMappings' => [{ 'eventPattern' => 'x', 'unlockDoor' => 'vault' }] }].each do |how|
      data = scenario
      data['rooms']['hall']['npcs'] = [{ 'id' => 'warden' }.merge(how)]
      issues = check_story_locks(data)
      assert_equal 1, issues.size, issues.inspect
      assert_match(/ERROR.*vault.*warden.*npcUnlockRequires/, issues.first)
      data['rooms']['vault']['npcUnlockRequires'] = { 'objectUnlocked' => 'log_box' }
      assert_empty check_story_locks(data)
    end
  end

  test 'other lock types are untouched' do
    data = scenario({ 'lockType' => 'key', 'lockedHint' => nil, 'requires' => 'k' },
                    [{ 'id' => 'p', 'type' => 'safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '1' }])
    assert_empty check_story_locks(data)
  end
end
