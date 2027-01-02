require 'test_helper'

module BreakEscape
  # Where a reload (resumeSpawn) or a knock-out respawn (combat.respawnCheckpoint) puts the player in eh03. The validator
  # checks the room bounds; it cannot see the sea, because the foredeck's water is drawn inside the room. So this test
  # keeps the foredeck point on the deck plate, near the door and clear of the people who stand there.
  class Eh03SpawnPointsTest < ActiveSupport::TestCase
    PATH = BreakEscape::Engine.root.join('scenarios/eh03_dead_reckoning/scenario.json.erb')
    ROOMS_DIR = BreakEscape::Engine.root.join('public/break_escape/assets/rooms')
    TWIST_SPOT = [17.0, 6.0].freeze

    setup do
      @data = JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    # The outer hull row at tile x (same formula as v_fore_hull in the mission file).
    def hull(x)
      x = 35 - x if x > 17.5
      x <= 2.5 ? 13 - 1.56 * x : 9.1 - 0.533 * (x - 2.5)
    end

    def lists
      { 'resumeSpawn' => Array(@data['resumeSpawn']), 'respawnCheckpoint' => Array(@data.dig('combat', 'respawnCheckpoint')) }
    end

    def size_of(room)
      path = ROOMS_DIR.join("#{@data['rooms'][room]['type']}.json")
      assert File.exist?(path), "no tilemap for room #{room}"
      map = JSON.parse(File.read(path))
      [map['width'], map['height']]
    end

    def dist(a, b)
      Math.hypot(a[0] - b[0], a[1] - b[1])
    end

    test 'every spawn point lies inside its room, below the wall rows' do
      lists.each do |name, entries|
        refute_empty entries, "#{name} is empty"
        entries.each do |e|
          assert @data['rooms'].key?(e['room']), "#{name}: no room #{e['room']}"
          w, h = size_of(e['room'])
          assert e['x'] >= 0 && e['x'] < w, "#{name}: x #{e['x']} outside #{e['room']} (#{w} wide)"
          assert e['y'] >= 2 && e['y'] < h, "#{name}: y #{e['y']} outside #{e['room']} (#{h} high)"
        end
      end
    end

    test 'the foredeck point is on the deck, not in the sea' do
      lists.each do |name, entries|
        entries.select { |e| e['room'] == 'foredeck' }.each do |e|
          assert e['y'] > hull(e['x']) + 1.0, "#{name}: (#{e['x']}, #{e['y']}) is at or past the hull"
        end
      end
    end

    test 'both lists hold the same foredeck point' do
      points = lists.transform_values { |entries| entries.select { |e| e['room'] == 'foredeck' }.map { |e| [e['x'], e['y']] } }
      refute_empty points['resumeSpawn'], 'no foredeck reload point'
      assert_equal points['resumeSpawn'], points['respawnCheckpoint']
    end

    test 'the foredeck point is clear of the people at the door and the twist spot' do
      spot = lists['resumeSpawn'].find { |e| e['room'] == 'foredeck' }
      point = [spot['x'], spot['y']]
      npcs = Array(@data.dig('rooms', 'foredeck', 'npcs'))
      refute_empty npcs
      npcs.each do |n|
        pos = n['position'] || next
        assert dist(point, [pos['x'], pos['y']]) > 1.0, "#{n['id']} stands within a tile of the foredeck point"
      end
      assert dist(point, TWIST_SPOT) > 1.0, 'the foredeck point is on the twist spot'
    end
  end
end
