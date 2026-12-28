# frozen_string_literal: true

require 'minitest/autorun'
require 'json'
require 'open3'
require 'tmpdir'
require 'fileutils'
require_relative '../../scripts/validate_scenario'

# Horizontal stacking (R4 plan, section 4), offline half. Sheets 11, 16 and 21 tiles wide are placed as one
# tile narrower and share their last wall column with the room to their east. The validator's Ruby geometry
# (geom_*), predict_door_sides.py and check_door_alignment.py must put rooms and doors exactly where the
# engine (core/rooms.js, systems/doors.js) does. test/fixtures/hstack_geometry/js_placement.json holds the
# engine's answer, captured by test/js/support/hstack-geometry-capture.mjs from the real modules; refresh it
# with `node test/js/support/hstack-geometry-capture.mjs --write` if the engine's placement changes on purpose.
# No Rails, no database: run with `ruby -Itest test/scripts/geometry_stacking_test.rb` or `bin/rails test`.
class GeometryStackingTest < Minitest::Test
  ROOT = File.expand_path('../..', __dir__)
  FIXTURE = JSON.parse(File.read(File.join(ROOT, 'test/fixtures/hstack_geometry/js_placement.json')))

  def dims_for(scenario)
    type_map = geom_type_to_tilemap(ROOT)
    cache = {}
    scenario['rooms'].transform_values { |r| geom_room_dimensions(r['type'], type_map, ROOT, cache) }
  end

  def ruby_positions(scenario)
    geom_layout_positions(scenario['rooms'], scenario['startRoom'], dims_for(scenario))
  end

  def python_run
    @python_run ||= begin
      out, status = Open3.capture2e({ 'PYTHONDONTWRITEBYTECODE' => '1' }, 'python3',
                                    File.join(ROOT, 'test/scripts/hstack_mirror_run.py'), chdir: ROOT)
      assert status.success?, "hstack_mirror_run.py failed:\n#{out.lines.last(20).join}"
      JSON.parse(out.lines.last)
    end
  end

  def test_dimensions_carry_the_stacking_width
    d = dims_for(FIXTURE['test_hstack_rooms']['scenario'])
    assert_equal [352, 320], [d['lit_a'][:width_px], d['lit_a'][:stack_w_px]]
    assert_equal [320, 320], [d['plain_d'][:width_px], d['plain_d'][:stack_w_px]]
    assert_equal [672, 640], [d['wide_n'][:width_px], d['wide_n'][:stack_w_px]]
  end

  def test_ruby_placement_equals_the_engine
    FIXTURE.each do |name, f|
      assert_equal f['positions'], ruby_positions(f['scenario']).transform_values { |p| p.map(&:to_i) }, "Ruby geom placement, #{name}"
    end
  end

  def test_predict_door_sides_placement_equals_the_engine
    FIXTURE.each do |name, f|
      assert_equal f['positions'], python_run[name]['predict'], "predict_door_sides.py placement, #{name}"
    end
  end

  def test_check_door_alignment_placement_and_doors_equal_the_engine
    FIXTURE.each do |name, f|
      run = python_run[name]
      # check_door_alignment.py models single connections only: an array connection's rooms are left unplaced
      expected = name == 'multi_south_under_21' ? f['positions'].slice('top') : f['positions']
      assert_equal expected, run['align'], "check_door_alignment.py placement, #{name}"
      run['doors'].each do |room, doors|
        doors.each do |dir, to, x, y|
          engine = f['doors'][room].find { |d, t, *_| d == dir && t == to }
          assert engine, "#{name}: engine has no #{dir} door #{room} -> #{to}"
          assert_equal engine, [dir, to, x, y], "#{name}: door #{room} #{dir} -> #{to}"
        end
      end
      assert_empty run['align_bad'], "#{name}: check_door_alignment.py reports misaligned doors"
    end
  end

  # A doors[] `tile` pins a north or south door; one outside the wall both rooms share strands the player.
  def test_a_pinned_door_must_stand_inside_both_rooms
    type = FIXTURE['test_hstack_rooms']['scenario']['rooms']['plain_d']['type']
    bad_for = lambda do |tile|
      rooms = { 'low' => { 'type' => type, 'connections' => { 'north' => 'high' },
                           'doors' => [{ 'connectedRoom' => 'high', 'direction' => 'north', 'tile' => tile }] },
                'high' => { 'type' => type, 'connections' => { 'south' => 'low' } } }
      Dir.mktmpdir do |dir|
        path = File.join(dir, 'scenario.json.erb')
        File.write(path, JSON.generate('startRoom' => 'low', 'rooms' => rooms))
        out, = Open3.capture2e({ 'PYTHONDONTWRITEBYTECODE' => '1' }, 'python3',
                               File.join(ROOT, 'scripts/check_door_alignment.py'), '--json', path)
        JSON.parse(out.lines.last)['bad']
      end
    end
    [1, 5, 8].each { |t| assert_empty bad_for.call(t), "tile #{t} is inside the wall" }
    [0, 9, 40, -3].each { |t| assert_match(/not inside the wall/, bad_for.call(t).first&.fetch('detail'), "tile #{t}") }
  end

  def test_hstack_scenario_models_every_single_door_pair
    doors = python_run['test_hstack_rooms']['doors']
    assert_equal %w[east west], doors['mix_c'].map(&:first).sort
    assert_equal [['west', 'plain_d', 1296, 80]], doors['solo_e'].map { |d| d.first(4) }
  end

  def test_a_stacked_pair_is_not_an_overlap
    out = check_room_geometry(FIXTURE['test_hstack_rooms']['scenario'], ROOT)
    assert_empty out.grep(/overlap/), out.join("\n")
  end

  def test_an_ordinary_overlap_is_still_reported
    room = ->(type, conns) { { 'type' => type, 'connections' => conns } }
    sc = { 'startRoom' => 'a', 'rooms' => {
      'a' => room.('room_hstack_w10', { 'east' => 'b', 'south' => 'c' }),
      'b' => room.('room_hstack_w11', { 'west' => 'a', 'south' => 'e' }),
      'c' => room.('room_hstack_w10', { 'north' => 'a' }),
      'e' => room.('room_hstack_w10', { 'north' => 'b', 'west' => 'f' }),
      'f' => room.('room_hstack_w10', { 'east' => 'e' })
    } }
    out = check_room_geometry(sc, ROOT)
    assert_equal 1, out.grep(/overlap/).size, out.join("\n")
    assert_match(/'c' and 'f'/, out.first)
  end

  # A scratch repo root with one game.js line and tilemaps of the given tile widths, for the width rule.
  def with_widths(widths)
    Dir.mktmpdir do |root|
      FileUtils.mkdir_p(File.join(root, 'public/break_escape/js/core'))
      FileUtils.mkdir_p(File.join(root, 'public/break_escape/assets/rooms'))
      lines = widths.keys.map { |t| "this.load.tilemapTiledJSON('#{t}', 'rooms/#{t}.json');" }
      File.write(File.join(root, 'public/break_escape/js/core/game.js'), lines.join("\n"))
      widths.each { |t, w| File.write(File.join(root, "public/break_escape/assets/rooms/#{t}.json"), JSON.generate('width' => w, 'height' => 10)) }
      yield root
    end
  end

  def test_width_rule_accepts_multiples_of_five_and_one_more
    widths = { 't10' => 10, 't11' => 11, 't16' => 16, 't21' => 21, 't15' => 15 }
    with_widths(widths) do |root|
      rooms = widths.keys.to_h { |t| [t, { 'type' => t, 'connections' => {} }] }
      assert_empty check_room_widths({ 'rooms' => rooms }, root)
    end
  end

  def test_width_rule_errors_on_any_other_width
    widths = { 't12' => 12, 't9' => 9, 't10' => 10 }
    with_widths(widths) do |root|
      rooms = widths.keys.to_h { |t| [t, { 'type' => t, 'connections' => {} }] }
      out = check_room_widths({ 'rooms' => rooms }, root)
      assert_equal ["❌ ERROR: room t12 is 12 tiles wide: use a multiple of 5, or one more (11, 16, 21) for a shared east wall",
                    "❌ ERROR: room t9 is 9 tiles wide: use a multiple of 5, or one more (11, 16, 21) for a shared east wall"], out
    end
  end

  def test_shared_column_info_names_each_east_pair_once
    out = check_room_widths(FIXTURE['test_hstack_rooms']['scenario'], ROOT)
    assert_equal 3, out.size
    assert(out.all? { |l| l.start_with?('ℹ️ INFO: rooms ') && l.include?("last wall column") })
    assert_includes out.first, 'rooms lit_a and dark_b share lit_a'
    refute(out.any? { |l| l.include?('plain_d and solo_e') }, 'a 10 wide west room shares nothing')
  end

  def test_validator_end_to_end_on_the_test_scenario
    out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'),
                           File.join(ROOT, 'scenarios/test_hstack_rooms/scenario.json.erb'), '--skip-ink', '--no-graph', chdir: ROOT)
    assert_empty out.lines.grep(/ERROR/), out.lines.grep(/ERROR/).join
    assert_match(/Room layout geometry OK/, out)
    assert_match(/Door alignment OK/, out)
    assert_equal 3, out.lines.grep(/share .* last wall column/).size
  end
end
