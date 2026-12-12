# frozen_string_literal: true

require 'test_helper'
require 'json'
require 'tmpdir'
require 'open3'
require 'fileutils'

# DOOR1: a door on a room-map side whose collision rectangles leave a gap narrower than the player's
# body (18 px wide, 10 px tall) is a warning. room_aes_dock and room_pnw_ops south were stuck doorways
# in live runs (3 Dec); room_aes_security and room_se_engagement are clear.
class ValidateDoorLanesTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)
  FIXTURE = File.join(ROOT, 'scenarios/test_receptacle_drop/scenario.json.erb')
  LANES = File.join(ROOT, 'scripts/check_door_lanes.py')

  # Two rooms: the start room (type `first`) with a south door into a room of type `second`.
  def scenario(first, second = 'room_aes_security', side = 'south')
    data = JSON.parse(File.read(FIXTURE))
    opposite = { 'south' => 'north', 'north' => 'south', 'east' => 'west', 'west' => 'east' }[side]
    room = data['rooms']['tr_room']
    room['type'] = first
    room['connections'] = { side => 'tr_b' }
    data['rooms']['tr_b'] = { 'type' => second, 'connections' => { opposite => 'tr_room' }, 'objects' => [] }
    data
  end

  def with_file(data)
    Dir.mktmpdir do |dir|
      FileUtils.cp(File.join(File.dirname(FIXTURE), 'mission.json'), File.join(dir, 'mission.json'))
      path = File.join(dir, 'scenario.json.erb')
      File.write(path, JSON.generate(data))
      yield path
    end
  end

  # The scripts render the ERB through their own `ruby -r`, which must not inherit this process's bundle.
  def unbundled(&block)
    Bundler.with_unbundled_env(&block)
  end

  def lanes(data)
    with_file(data) do |path|
      out, = unbundled { Open3.capture2e('python3', LANES, '--json', path) }
      JSON.parse(out.lines.reject { |l| l.strip.empty? }.last)
    end
  end

  def validate(data)
    with_file(data) do |path|
      # Keep the bundle here: on CI json-schema lives only in vendor/bundle (validate_fight_difficulty_test does the same).
      out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, '--skip-ink', '--no-graph', chdir: ROOT)
      out
    end
  end

  test 'the two known stuck south doorways are flagged, with their free gap' do
    dock = lanes(scenario('room_aes_dock'))['blocked']
    assert_equal [['tr_room', 'south', 10]], dock.map { |b| [b['room'], b['side'], b['free'].round] }
    ops = lanes(scenario('room_pnw_ops'))['blocked']
    assert_equal [['tr_room', 'south', 4]], ops.map { |b| [b['room'], b['side'], b['free'].round] }
  end

  test 'known-good maps are not flagged' do
    %w[room_aes_security room_se_engagement].each do |type|
      res = lanes(scenario(type))
      assert_empty res['blocked'], type
      assert_equal 2, res['ok'].length, type
    end
  end

  test 'the validator warns DOOR1 for a blocked door and not for a clear one' do
    out = validate(scenario('room_aes_dock'))
    assert_match(/WARNING: DOOR1: Room 'tr_room' \(room_aes_dock\) has a door on its south side to 'tr_b'/, out)
    assert_no_match(/DOOR1/, validate(scenario('room_se_engagement')))
  end

  test 'a side the scenario does not use is not checked' do
    # room_aes_dock is blocked on the south only; a north door from it is a different lane
    assert_empty lanes(scenario('room_aes_dock', 'room_aes_security', 'north'))['blocked']
  end
end
