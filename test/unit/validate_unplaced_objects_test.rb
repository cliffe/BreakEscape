require 'test_helper'
require 'open3'
require 'tmpdir'
require 'json'

# A room object with neither a free map slot nor a "position" lands at random: the validator warns.
# room_hce_ceo has one notes slot, one safe slot and no phone slot.
class ValidateUnplacedObjectsTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  def unplaced(objects, room_extra = {})
    scenario = JSON.parse(File.read(File.join(ROOT, 'scenarios/test_outdoor_open_rooms/scenario.json.erb')))
    scenario['rooms'] = { 'a' => { 'type' => 'room_hce_ceo', 'connections' => {}, 'objects' => objects }.merge(room_extra) }
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json')
      File.write(path, JSON.generate(scenario))
      out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, '--skip-ink', '--no-graph', chdir: ROOT)
      return out.lines.grep(/has no map slot/).map { |line| line[%r{rooms/a '([^']+)'}, 1] }
    end
  end

  def obj(name, type = 'notes', extra = {})
    { 'type' => type, 'name' => name }.merge(extra)
  end

  test 'only objects with no free slot and no position are named' do
    found = unplaced([
      obj('takes the slot'),
      obj('left over'),
      obj('set place', 'notes', 'position' => { 'x' => 4, 'y' => 4 }),
      obj('sprite slot', 'notes', 'sprite' => 'safe'),
      obj('no such slot', 'phone', 'position' => 'as-type:phone'),
      obj('jack', 'phone', 'panelOf' => 'x'),
      obj('console', 'phone', 'hiddenWith' => 'x'),
      obj('box', 'safe', 'position' => { 'x' => 2, 'y' => 4 }, 'contents' => [obj('inside', 'phone')])
    ], 'npcs' => [{ 'id' => 'n', 'itemsHeld' => [obj('held', 'phone')] }])

    assert_equal ['left over', 'no such slot'], found
  end

  test 'table items are not warned about but do use up slots' do
    found = unplaced([
      { 'type' => 'table', 'tableItems' => [obj('on table'), obj('also on table')] },
      obj('after the table')
    ])

    assert_equal ['after the table'], found
  end
end
