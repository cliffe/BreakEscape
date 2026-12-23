# frozen_string_literal: true

require 'test_helper'
require 'json'
require 'tmpdir'
require 'open3'
require 'fileutils'

# combatOpen (a lock whose panel still opens in a fight) is a Boolean on a room or a lockable object;
# on a doors[] entry the game never reads it.
class ValidateCombatOpenTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)
  FIXTURE = File.join(ROOT, 'scenarios/test_lock_fight/scenario.json.erb')

  # The demo is plain JSON (no ERB), so it can be edited and written back.
  def validate
    data = JSON.parse(File.read(FIXTURE))
    yield data if block_given?
    Dir.mktmpdir do |dir|
      FileUtils.cp_r(Dir.glob(File.join(File.dirname(FIXTURE), '{mission.json,ink}')), dir)
      path = File.join(dir, 'scenario.json.erb')
      File.write(path, JSON.generate(data))
      out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, '--skip-ink', '--no-graph', chdir: ROOT)
      out
    end
  end

  test 'a Boolean combatOpen on a room or an object draws nothing' do
    out = validate { |d| d['rooms']['lf_floor']['objects'].find { |o| o['id'] == 'lf_safe' }['combatOpen'] = false }
    refute_match(/combatOpen/, out)
  end

  test 'combatOpen that is not a Boolean is an error on a room and on an object' do
    out = validate do |d|
      d['rooms']['lf_open_room']['combatOpen'] = 'true'
      d['rooms']['lf_floor']['objects'].find { |o| o['id'] == 'lf_safe' }['combatOpen'] = 1
    end
    assert_match(%r{rooms/lf_open_room' has 'combatOpen' that is not true or false}, out)
    assert_match(/objects\[\d+\]' has 'combatOpen' that is not true or false/, out)
  end

  test 'combatOpen on a doors[] entry is flagged' do
    out = validate do |d|
      d['rooms']['lf_floor']['doors'] = [{ 'connectedRoom' => 'lf_open_room', 'direction' => 'east', 'combatOpen' => true }]
    end
    assert_match(/doors\[0\]' has 'combatOpen', which the game never reads on a door entry/, out)
  end
end
