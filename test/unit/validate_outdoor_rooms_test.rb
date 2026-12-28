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

  # ---- outdoor.surround (systems/outdoor-surround.js) ----
  def surround_room(surround, open = %w[south])
    { 'q' => { 'type' => 'room_reception', 'connections' => {}, 'outdoor' => { 'openSides' => open, 'surround' => surround }, 'objects' => [] } }
  end

  test 'a surround with art-set keys, in range, is clean' do
    out = run_validator(surround_room([{ 'image' => 'test_surround_far', 'x' => -1.5, 'y' => 12, 'parallax' => 0.3 },
                                       { 'image' => 'test_surround_near', 'x' => 0, 'y' => 10 }]))
    assert_no_match(/surround/, out.lines.grep(/ERROR|WARNING/).join)
  end

  test 'a surround on a room with no open side is an error' do
    out = run_validator(surround_room([{ 'image' => 'test_surround_far', 'x' => 0, 'y' => 0 }], []))
    assert_match(/ERROR: Room 'q' has an outdoor.surround but no outdoor.openSides/, out)
  end

  test 'a surround image the engine cannot load is an error' do
    out = run_validator(surround_room([{ 'image' => 'no_such_surround_key', 'x' => 0, 'y' => 0 }]))
    assert_match(/surround\[0\]\.image 'no_such_surround_key' is neither preloaded in core\/game.js nor an image\(\) in an art set/, out)
  end

  test 'surround parallax out of range and a non-number x are errors (validator and schema)' do
    out = run_validator(surround_room([{ 'image' => 'test_surround_far', 'x' => 'left', 'y' => 0, 'parallax' => 0.5 }]))
    assert_match(/surround\[0\]\.x must be a number/, out)
    assert_match(/surround\[0\]\.parallax must be a number from 0 to 0.3, got 0.5/, out)
  end

  test 'a surround art-set image whose PNG is missing is an error; more than 8 layers warns' do
    require_relative '../../scripts/validate_scenario'
    Dir.mktmpdir do |dir|
      FileUtils.mkdir_p(File.join(dir, 'public/break_escape/js/systems'))
      FileUtils.mkdir_p(File.join(dir, 'public/break_escape/assets/art_holding'))
      File.write(File.join(dir, 'public/break_escape/js/systems/art-sets.js'),
                 "files: [ image('here', 'art_holding/here.png'), image('gone', 'art_holding/gone.png') ]\n")
      File.write(File.join(dir, 'public/break_escape/assets/art_holding/here.png'), 'x')
      layers = [{ 'image' => 'gone', 'x' => 0, 'y' => 0 }] + Array.new(8) { { 'image' => 'here', 'x' => 0, 'y' => 0 } }
      issues = check_outdoor_surround('q', { 'surround' => layers }, %w[south], dir, [])
      assert(issues.any? { |i| i.include?("surround[0].image 'gone' points at art_holding/gone.png, which does not exist") }, issues.inspect)
      assert(issues.any? { |i| i.include?('WARNING') && i.include?('9 layers') }, issues.inspect)
      assert_equal(2, issues.size, issues.inspect)
    end
  end

  test 'nine surround layers are a warning, not a schema error' do
    out = run_validator(surround_room(Array.new(9) { { 'image' => 'test_surround_near', 'x' => 0, 'y' => 10 } }))
    assert_match(/WARNING: Room 'q' outdoor.surround has 9 layers/, out)
    assert_equal(1, out.lines.grep(/ERROR|WARNING/).grep(/surround/).size, out)
    assert_no_match(/maxItems|maximum number of items/, out)
  end

  test 'a moving layer that touches the room edge warns; a fixed one, a covering one and a distant one do not' do
    out = run_validator(surround_room([{ 'image' => 'test_surround_near', 'x' => 0, 'y' => 10, 'parallax' => 0.1 },
                                       { 'image' => 'test_surround_near', 'x' => 0, 'y' => 10 },
                                       { 'image' => 'test_surround_far', 'x' => -1.5, 'y' => -1.5, 'parallax' => 0.3 },
                                       { 'image' => 'test_surround_mid', 'x' => 13, 'y' => 12, 'parallax' => 0.15 }]))
    touching = out.lines.grep(/touches the room's edge/)
    assert_equal(1, touching.size, out)
    assert_match(/surround\[0\]/, touching.first)
  end

  test 'a surround image in a set whose triggers never select it is an error' do
    require_relative '../../scripts/validate_scenario'
    Dir.mktmpdir do |dir|
      FileUtils.mkdir_p(File.join(dir, 'public/break_escape/js/systems'))
      FileUtils.mkdir_p(File.join(dir, 'public/break_escape/assets'))
      File.write(File.join(dir, 'public/break_escape/assets/a.png'), 'x')
      File.write(File.join(dir, 'public/break_escape/js/systems/art-sets.js'), <<~JS)
        export const ART_SETS = {
            closed: {
                sprites: [],
                files: [
                    tilemapTiledJSON('room_closed', 'rooms/c.json'),
                    image('stranded', 'a.png'),
                ],
            },
            open: {
                files: [
                    image('loads', 'a.png'),
                ],
            },
        };
      JS
      layers = [{ 'image' => 'stranded', 'x' => 0, 'y' => 0 }, { 'image' => 'loads', 'x' => 0, 'y' => 0 }]
      issues = check_outdoor_surround('q', { 'surround' => layers }, %w[south], dir, [])
      assert_equal(1, issues.size, issues.inspect)
      assert_match(/surround\[0\]\.image 'stranded' is in art set closed, which this scenario never selects/, issues.first)
      assert_empty(check_outdoor_surround('q', { 'surround' => layers }, %w[south], dir, [], room_types: %w[room_closed]))
    end
  end
end
