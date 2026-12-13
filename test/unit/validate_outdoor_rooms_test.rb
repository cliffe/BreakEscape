require 'test_helper'
require 'open3'
require 'tmpdir'
require 'json'

# Outdoor rooms: the schema accepts the outdoor block, and the validator checks open joins and backdrops.
class ValidateOutdoorRoomsTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  def run_validator(rooms)
    scenario = JSON.parse(File.read(File.join(ROOT, 'scenarios/test_outdoor_open_rooms/scenario.json.erb')))
    scenario['rooms'] = rooms
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json')
      File.write(path, JSON.generate(scenario))
      out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, '--skip-ink', '--no-graph', chdir: ROOT)
      return out
    end
  end

  def pair(a_extra = {}, b_extra = {})
    {
      'a' => { 'type' => 'room_reception', 'connections' => { 'east' => 'b' }, 'outdoor' => { 'openSides' => ['east'] }, 'objects' => [] }.merge(a_extra),
      'b' => { 'type' => 'room_reception', 'connections' => { 'west' => 'a' }, 'outdoor' => { 'openSides' => ['west'] }, 'objects' => [] }.merge(b_extra)
    }
  end

  test 'a matched open join is clean' do
    out = run_validator(pair)
    assert_no_match(/outdoor|open its/, out.lines.grep(/ERROR|WARNING/).join)
  end

  test 'an open side that the neighbour does not open warns' do
    rooms = pair
    rooms['b']['outdoor'] = { 'openSides' => [] }
    assert_match(/does not open its west side/, run_validator(rooms))
  end

  test 'an open join to a locked room is an error' do
    rooms = pair({}, { 'locked' => true, 'lockType' => 'key', 'requires' => 'k' })
    assert_match(/open join cannot be locked/, run_validator(rooms))
  end

  test 'a backdrop needs an open north side with no north connection' do
    rooms = pair
    rooms['a']['outdoor']['backdrop'] = 'outdoor_test_backdrop'
    assert_match(/outdoor\.backdrop, which needs an open north side/, run_validator(rooms))
  end

  test 'an unknown side is rejected' do
    rooms = pair
    rooms['a']['outdoor']['openSides'] = ['up']
    assert_match(/ERROR/, run_validator(rooms))
  end
end
