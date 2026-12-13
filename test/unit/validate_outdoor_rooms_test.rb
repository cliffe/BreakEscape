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

  test 'an open side that the neighbour does not open is an error' do
    rooms = pair
    rooms['b']['outdoor'] = { 'openSides' => [] }
    out = run_validator(rooms)
    assert_match(/ERROR: Room 'a' opens its east side towards 'b', which does not open its west side/, out)
  end

  test 'a door on a one-sided open side is the same error (finding 1)' do
    rooms = pair
    rooms['b'].delete('outdoor')
    assert_match(/ERROR.*which does not open its west side/, run_validator(rooms))
  end

  test 'a list connection on an open side is an error' do
    rooms = pair
    rooms['a']['connections'] = { 'east' => %w[b b2] }
    assert_match(/ERROR: Room 'a' opens its east side but that connection is a list/, run_validator(rooms))
  end

  test 'a doors[] gate on an open join is an error, whichever room holds it (finding 3)' do
    gate = [{ 'connectedRoom' => 'b', 'direction' => 'east' }]
    out = run_validator(pair({ 'doors' => gate }))
    assert_match(/ERROR: Room 'a' has a doors\[\] entry for its open join with 'b'/, out)
    out = run_validator(pair({}, { 'doors' => [{ 'connectedRoom' => 'a', 'direction' => 'west' }] }))
    assert_match(/ERROR: Room 'b' has a doors\[\] entry for its open join with 'a'/, out)
  end

  test 'a locked room at the other end of a join is an error too' do
    rooms = pair({ 'locked' => true, 'lockType' => 'pin', 'requires' => '1234' })
    assert_match(/open join cannot be locked/, run_validator(rooms))
  end

  test 'a backdrop key that core/game.js does not preload is an error (finding 7)' do
    rooms = pair
    rooms['a']['outdoor'] = { 'openSides' => %w[east north], 'backdrop' => 'not_a_real_backdrop_key' }
    rooms['a']['connections'] = { 'east' => 'b' }
    assert_match(/outdoor\.backdrop 'not_a_real_backdrop_key' is not preloaded in core\/game.js/, run_validator(rooms))
  end

  test 'the void-edge warning fires on a bare edge and stays quiet near scenery (finding 7)' do
    rooms = pair
    rooms['a']['outdoor'] = { 'openSides' => %w[east south] }
    assert_match(/opens its south side with no connection there and no collision rectangle within 3 tiles/, run_validator(rooms))
    rooms['a']['outdoor'] = { 'openSides' => ['east'] }
    assert_no_match(/opens its east side with no connection/, run_validator(rooms))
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
