require 'test_helper'

module BreakEscape
  # The dispenser rules (lib/break_escape/dispensers.rb): which objects and decor are coffee,
  # water or fridge dispensers, the decor check against the map file, the item each gives (a
  # fridge's random pick), the hold check, and parity with the client's list in dispensers.js.
  class DispensersTest < ActiveSupport::TestCase
    JS_PATH = File.expand_path('../../../public/break_escape/js/systems/dispensers.js', __dir__)

    # A stub random source: rand(n) answers the next value in turn.
    class StubRng
      def initialize(*values)
        @values = values
      end

      def rand(_n)
        @values.shift
      end
    end

    def scenario
      {
        'rooms' => {
          'kitchen' => {
            'type' => 'room_lw_kitchen',
            'objects' => [
              { 'id' => 'fridge_obj', 'type' => 'notes', 'sprite' => 'qdc_fridge1', 'readable' => true },
              { 'id' => 'urn', 'type' => 'appliance', 'officeType' => 'kettle' },
              { 'id' => 'mug', 'type' => 'coffee_machine', 'takeable' => true },
              { 'id' => 'locked_fridge', 'type' => 'fridge', 'locked' => true },
              { 'id' => 'not_one', 'type' => 'coffee_station', 'dispenses' => false },
              { 'id' => 'tap', 'type' => 'sink', 'dispenses' => 'water' },
              { 'id' => 'desk', 'type' => 'desk' }
            ]
          },
          'lobby' => { 'type' => 'room_lw_front_desk', 'objects' => [] }
        }
      }
    end

    teardown { Dispensers.rng = nil }

    test 'kind_for_name strips trailing digits and knows each kind' do
      assert_equal 'coffee', Dispensers.kind_for_name('coffee_station1')
      assert_equal 'coffee', Dispensers.kind_for_name('kettle')
      assert_equal 'water', Dispensers.kind_for_name('water_cooler1')
      assert_equal 'fridge', Dispensers.kind_for_name('qdc_fridge1')
      assert_nil Dispensers.kind_for_name('office-misc-cup2')
      assert_nil Dispensers.kind_for_name('')
      assert_nil Dispensers.kind_for_name(nil)
      assert_nil Dispensers.kind_for_name('123')
    end

    test 'resolve: scenario objects by sprite, officeType and dispenses; takeable, locked and opted-out ones are not' do
      assert_equal({ kind: 'fridge', room_id: 'kitchen' }, Dispensers.resolve(scenario, 'fridge_obj'))
      assert_equal({ kind: 'coffee', room_id: 'kitchen' }, Dispensers.resolve(scenario, 'urn'))
      assert_equal({ kind: 'water', room_id: 'kitchen' }, Dispensers.resolve(scenario, 'tap'))
      %w[mug locked_fridge not_one desk nope].each { |id| assert_nil Dispensers.resolve(scenario, id), id }
    end

    test 'resolve: decor ids are checked against the real map file' do
      # room_lw_kitchen.json places water_cooler1 as Tiled object 61, room_lw_front_desk.json as 92
      assert_equal({ kind: 'water', room_id: 'kitchen' }, Dispensers.resolve(scenario, 'kitchen_water_cooler1_61'))
      assert_equal({ kind: 'water', room_id: 'lobby' }, Dispensers.resolve(scenario, 'lobby_water_cooler1_92'))
      # Wrong Tiled id, another room's id, a non-dispenser image, a room not in the scenario
      assert_nil Dispensers.resolve(scenario, 'kitchen_water_cooler1_62')
      assert_nil Dispensers.resolve(scenario, 'kitchen_water_cooler1_92')
      assert_nil Dispensers.resolve(scenario, 'lobby_water_cooler1_61')
      assert_nil Dispensers.resolve(scenario, 'cellar_water_cooler1_61')
      assert_nil Dispensers.resolve(scenario, 'kitchen_desk1_61')
    end

    test 'resolve: the m02 staff-room fridge, drawn from the real map file, is accepted' do
      # undercounter_fridge1 (Tiled object 5) in room_hospital_staff.json must resolve wherever
      # the map keeps it, alongside the boiler and cooler
      sc = { 'rooms' => { 'staff_room' => { 'type' => 'room_hospital_staff', 'objects' => [] } } }
      assert_equal({ kind: 'fridge', room_id: 'staff_room' },
                   Dispensers.resolve(sc, 'staff_room_undercounter_fridge1_5'))
      assert_equal 'coffee', Dispensers.resolve(sc, 'staff_room_hot_water_boiler1_7')[:kind]
      assert_equal 'water', Dispensers.resolve(sc, 'staff_room_water_cooler1_21')[:kind]
    end

    test 'resolve: hostile ids are refused before any lookup' do
      loader = ->(_type) { flunk 'the map must not be read' }
      ['', 'a' * 161, '../etc/passwd', 'kitchen_water cooler1_61', "kitchen\n_x_1", 12, nil, ['x'], { 'id' => 'x' }].each do |id|
        assert_nil Dispensers.resolve(scenario, id, map_loader: loader), id.inspect
      end
      assert_nil Dispensers.resolve(nil, 'fridge_obj')
      assert_nil Dispensers.resolve({ 'rooms' => [] }, 'fridge_obj')
    end

    test 'load_map refuses room types that are not plain names' do
      assert_nil Dispensers.load_map('../../../config/database')
      assert_nil Dispensers.load_map('no_such_room_type')
      assert Dispensers.load_map('room_lw_kitchen').is_a?(Hash)
    end

    test 'item_for builds a fresh server item; a fridge picks cake or pizza from the rng' do
      coffee = Dispensers.item_for('coffee')
      assert_equal 'dispensed_coffee', coffee['id']
      assert_equal 'coffee', coffee['type']
      assert_equal true, coffee['dispensed']
      assert_equal true, coffee['consumable']
      assert_equal 'coffee', coffee['dispensedFrom']
      coffee['name'] = 'changed'
      assert_equal 'Coffee', Dispensers.item_for('coffee')['name'], 'the table is not mutated'

      water = Dispensers.item_for('water')
      assert_equal %w[dispensed_water water_glass water_glass1], water.values_at('id', 'type', 'sprite')

      rng = StubRng.new(0, 1)
      assert_equal 'cake1', Dispensers.item_for('fridge', rng: rng)['type']
      assert_equal 'pizza_boxes1', Dispensers.item_for('fridge', rng: rng)['type']

      Dispensers.rng = StubRng.new(1)
      assert_equal 'pizza_boxes1', Dispensers.item_for('fridge')['type']
      assert_nil Dispensers.item_for('beer')
    end

    test 'item_for with lure nearest stamps the magnet block of the food; without it, or with another value or kind, the item is unchanged' do
      plain = Dispensers.item_for('fridge', rng: StubRng.new(1))
      assert_equal({ 'tempt' => 60, 'servings' => 2, 'perPerson' => 1 }, plain.dig('affordance', 'magnet'))
      assert_equal plain, Dispensers.item_for('fridge', rng: StubRng.new(1), lure: nil)
      assert_equal plain, Dispensers.item_for('fridge', rng: StubRng.new(1), lure: 'farthest')

      lured = Dispensers.item_for('fridge', rng: StubRng.new(1), lure: 'nearest')
      assert_equal({ 'tempt' => 60, 'servings' => 2, 'perPerson' => 1, 'lure' => 'nearest' }, lured.dig('affordance', 'magnet'))
      assert_equal plain.except('affordance'), lured.except('affordance'), 'only the magnet block differs'
      assert_equal 'nearest', Dispensers.item_for('fridge', rng: StubRng.new(0), lure: 'nearest').dig('affordance', 'magnet', 'lure'), 'cake too'
      assert_nil Dispensers.item_for('fridge', rng: StubRng.new(1)).dig('affordance', 'magnet', 'lure'), 'the shared table is not mutated'
      assert_equal Dispensers.item_for('coffee'), Dispensers.item_for('coffee', lure: 'nearest'), 'a drink has no magnet to lure with'
    end

    test 'HELD_ANSWER_KEYS holds every field item_for mints and every field dispensers.js reads off an item' do
      Dispensers::DISPENSED_ITEMS.each do |kind, choices|
        [nil, 'nearest'].product((0...choices.length).to_a).each do |lure, pick|
          keys = Dispensers.item_for(kind, rng: StubRng.new(pick), lure: lure).keys
          assert_empty keys - Dispensers::HELD_ANSWER_KEYS, "#{kind} #{pick} #{lure}"
        end
      end
      js = File.read(File.expand_path('../../../public/break_escape/js/systems/dispensers.js', __dir__))
      reads = js.scan(/\bitem\??\.(\w+)/).flatten.uniq
      assert_includes reads, 'dispensedFrom', 'the scan finds the reads'
      assert_empty reads - Dispensers::HELD_ANSWER_KEYS
    end

    test 'lure_for reads only a scenario object field, and only a known value' do
      scen = { 'rooms' => { 'kitchen' => { 'type' => 'room_lw_kitchen', 'objects' => [
        { 'id' => 'lured', 'type' => 'fridge', 'lure' => 'nearest' },
        { 'id' => 'odd', 'type' => 'fridge', 'lure' => 'farthest' },
        { 'id' => 'plain', 'type' => 'fridge' }
      ] } } }
      assert_equal 'nearest', Dispensers.lure_for(scen, 'lured')
      assert_nil Dispensers.lure_for(scen, 'odd')
      assert_nil Dispensers.lure_for(scen, 'plain')
      assert_nil Dispensers.lure_for(scen, 'missing')
      assert_nil Dispensers.lure_for(scen, 'bad id!')
      assert_nil Dispensers.lure_for(nil, 'lured')
    end

    test 'a seeded rng gives both fridge items over a few picks' do
      Dispensers.rng = Random.new(1234)
      types = Array.new(20) { Dispensers.item_for('fridge')['type'] }.uniq.sort
      assert_equal %w[cake1 pizza_boxes1], types
    end

    test 'held? matches only the kind\'s minted id' do
      inv = [{ 'id' => 'dispensed_food', 'type' => 'cake1' }, { 'id' => 'coffee_1', 'type' => 'coffee' }, 'junk', nil]
      assert Dispensers.held?(inv, 'fridge')
      assert_not Dispensers.held?(inv, 'coffee')
      assert_not Dispensers.held?(nil, 'water')
      assert Dispensers.dispensed_id?('dispensed_water')
      assert_not Dispensers.dispensed_id?('coffee_1')
    end

    # The client half (dispensers.js) mirrors the kind list, the officeType map and the minted ids.
    test 'dispensers.js lists the same kinds, officeTypes and ids' do
      js = File.read(JS_PATH)
      kinds_block = js[/export const DISPENSER_KINDS = \{(.*?)\n\};/m, 1]
      assert kinds_block, 'DISPENSER_KINDS block'
      js_kinds = kinds_block.scan(/(\w+): \[([^\]]*)\]/).to_h { |k, list| [k, list.scan(/'([^']+)'/).flatten] }
      assert_equal Dispensers::DISPENSER_KINDS, js_kinds

      office = js[/export const OFFICE_TYPE_KINDS = \{([^}]*)\}/, 1]
      assert_equal Dispensers::OFFICE_TYPE_KINDS, office.scan(/(\w+): '(\w+)'/).to_h

      ids = js[/export const DISPENSED_IDS = \{([^}]*)\}/, 1].scan(/(\w+): '(\w+)'/).to_h
      expected = Dispensers::DISPENSED_ITEMS.transform_values { |items| items.map { |i| i['id'] }.uniq }
      assert_equal expected, ids.transform_values { |id| [id] }
    end

    # The client's role rule (dispensers.js offers): no other job, or readable: true as the only one.
    test 'resolve: objects with another job or out of play are not dispensers; a readable-only fridge is' do
      objects = [
        { 'id' => 'box', 'type' => 'fridge', 'contents' => [{ 'id' => 'x' }] },
        { 'id' => 'empty_box', 'type' => 'fridge', 'contents' => [] },
        { 'id' => 'trap', 'type' => 'coffee_machine', 'triggerOnInteract' => 'alarm' },
        { 'id' => 'gate', 'type' => 'coffee_machine', 'interactionGate' => { 'global' => 'g' } },
        { 'id' => 'texty', 'type' => 'coffee_machine', 'text' => 'Out of order' },
        { 'id' => 'readable_yes', 'type' => 'fridge', 'readable' => 'yes' },
        { 'id' => 'readable_text', 'type' => 'fridge', 'readable' => true, 'text' => 'Rota' },
        { 'id' => 'readable_box', 'type' => 'fridge', 'readable' => true, 'contents' => [{ 'id' => 'x' }] },
        { 'id' => 'off', 'type' => 'fridge', 'active' => false },
        { 'id' => 'hidden', 'type' => 'fridge', 'visible' => false },
        { 'id' => 'inert', 'type' => 'water_cooler', 'interactable' => false },
        { 'id' => 'on', 'type' => 'fridge', 'active' => true, 'visible' => true, 'interactable' => true }
      ]
      sc = { 'rooms' => { 'r' => { 'type' => 'room_office', 'objects' => objects } } }
      offered = objects.map { |o| o['id'] }.select { |id| Dispensers.resolve(sc, id) }
      assert_equal %w[empty_box readable_text on], offered
    end

    # A fake map: tile 1 is a qdc_fridge1, tile 2 a water_cooler1.
    def fake_map(layers)
      {
        'tilesets' => [{ 'firstgid' => 1, 'name' => 'objects',
                         'tiles' => [{ 'id' => 0, 'image' => 'objects/qdc_fridge1.png' },
                                     { 'id' => 1, 'image' => 'objects/water_cooler1.png' }] }],
        'layers' => layers.map { |name, objs| { 'name' => name, 'type' => 'objectgroup', 'objects' => objs } }
      }
    end

    test 'resolve: decor in a conditional layer is never drawn as decor, so its id is refused' do
      # (a fridge on the tables layer is drawn, so it is a dispenser: see the next test)
      map = fake_map('items' => [{ 'id' => 5, 'gid' => 2 }],
                     'conditional_items' => [{ 'id' => 7, 'gid' => 1 }],
                     'conditional_table_items' => [{ 'id' => 8, 'gid' => 2 }],
                     'tables' => [{ 'id' => 9, 'gid' => 1 }])
      sc = { 'rooms' => { 'k' => { 'type' => 'fake', 'objects' => [] } } }
      loader = ->(_type) { map }
      assert_equal({ kind: 'water', room_id: 'k' }, Dispensers.resolve(sc, 'k_water_cooler1_5', map_loader: loader))
      %w[k_qdc_fridge1_7 k_water_cooler1_8].each do |id|
        assert_nil Dispensers.resolve(sc, id, map_loader: loader), id
      end
    end

    test 'resolve: a fridge on the tables layer is a dispenser, but not plant decor' do
      map = fake_map('tables' => [{ 'id' => 9, 'gid' => 1 }])
      sc = { 'rooms' => { 'k' => { 'type' => 'fake', 'objects' => [] } } }
      assert_equal({ kind: 'fridge', room_id: 'k' }, Dispensers.resolve(sc, 'k_qdc_fridge1_9', map_loader: ->(_t) { map }))
      assert_empty HidingSpots.drawn_decor(map, 'k', sc)
    end

    # Real maps whose fridge or espresso machine sits on the tables layer (a table object, so a
    # stacked microwave or kettle draws above it): the server must see it. Six objects: the four
    # staff-room maps, m02's hospital staff room (test_needs_sims) and m08's HQ break room.
    TABLES_DISPENSERS = {
      'room_aes_ops' => [4, 'undercounter_fridge1', 'fridge'],
      'room_ca20_cafe' => [2, 'undercounter_fridge1', 'fridge'],
      'room_qdc_break' => [2, 'undercounter_fridge1', 'fridge'],
      'room_uni_staff' => [14, 'undercounter_fridge1', 'fridge'],
      'room_hospital_staff' => [5, 'undercounter_fridge1', 'fridge'],
      'room_hq_break' => [4, 'qdc_espresso1', 'coffee']
    }.freeze

    TABLES_DISPENSERS.each do |room_type, (tiled_id, image, kind)|
      test "resolve: the real #{room_type} map's tables-layer #{image} is a dispenser" do
        sc = { 'rooms' => { 'r' => { 'type' => room_type, 'objects' => [] } } }
        spot = HidingSpots.drawn_decor(Dispensers.load_map(room_type), 'r', sc, with_tables: true).find { |d| d[:tiled_id] == tiled_id }
        assert spot, 'object is on the tables layer and has an image'
        assert_equal image, spot[:image]
        assert_equal({ kind: kind, room_id: 'r' }, Dispensers.resolve(sc, spot[:id]))
      end
    end

    test 'resolve: a non-dispenser on the tables layer is refused, fake map and real map' do
      sc = { 'rooms' => { 'k' => { 'type' => 'fake', 'objects' => [] } } }
      fake = fake_map('tables' => [{ 'id' => 9, 'gid' => 3 }]).tap do |m|
        m['tilesets'][0]['tiles'] << { 'id' => 2, 'image' => 'tables/desk1.png' }
      end
      assert_nil Dispensers.resolve(sc, 'k_desk1_9', map_loader: ->(_t) { fake })
      # A fridge name joined to the desk's Tiled id does not match the server-derived image
      assert_nil Dispensers.resolve(sc, 'k_qdc_fridge1_9', map_loader: ->(_t) { fake })

      # room_aes_ops: desk1 is tables object 6, the sink counter object 3, the fridge object 4
      real = { 'rooms' => { 'r' => { 'type' => 'room_aes_ops', 'objects' => [] } } }
      %w[r_desk1_6 r_kitchen_counter_sink1_3].each { |id| assert_nil Dispensers.resolve(real, id), id }
      assert_nil Dispensers.resolve(real, 'r_undercounter_fridge1_6'), 'fridge name on a desk id'
      assert_nil Dispensers.resolve(real, 'r_undercounter_fridge1_3'), 'fridge name on the sink counter id'
      assert_nil Dispensers.resolve(real, 'x_undercounter_fridge1_4'), 'wrong room prefix'
      assert_nil Dispensers.resolve(real, 'r_undercounter_fridge1_999'), 'unknown id'
      assert_equal({ kind: 'fridge', room_id: 'r' }, Dispensers.resolve(real, 'r_undercounter_fridge1_4'))
    end

    test 'resolve: ambientConsumables false refuses decor but not a scenario object dispenser' do
      map = fake_map('items' => [{ 'id' => 5, 'gid' => 2 }], 'tables' => [{ 'id' => 9, 'gid' => 1 }])
      loader = ->(_t) { map }
      rooms = { 'k' => { 'type' => 'fake', 'objects' => [{ 'id' => 'my_cooler', 'type' => 'water_cooler', 'takeable' => false, 'position' => { 'x' => 1, 'y' => 1 } }] } }
      decor = %w[k_water_cooler1_5 k_qdc_fridge1_9]
      [{}, { 'ambientConsumables' => true }, { 'ambientConsumables' => nil },
       { 'ambientConsumables' => 'false' }, { 'ambientConsumables' => 0 }].each do |extra|
        sc = { 'rooms' => rooms }.merge(extra)
        decor.each { |id| assert Dispensers.resolve(sc, id, map_loader: loader), "#{id} #{extra}" }
      end
      off = { 'rooms' => rooms, 'ambientConsumables' => false }
      decor.each { |id| assert_nil Dispensers.resolve(off, id, map_loader: loader), id }
      assert_equal({ kind: 'water', room_id: 'k' }, Dispensers.resolve(off, 'my_cooler', map_loader: loader))
    end

    test 'ambient_consumables_off? is true only for boolean false' do
      assert Dispensers.ambient_consumables_off?({ 'ambientConsumables' => false })
      [{}, { 'ambientConsumables' => true }, { 'ambientConsumables' => nil },
       { 'ambientConsumables' => 'false' }, { 'ambientConsumables' => 0 }, nil].each do |sc|
        refute Dispensers.ambient_consumables_off?(sc), sc.inspect
      end
    end

    test 'resolve: the Tiled twin a scenario object takes over is not decor (HidingSpots.drawn_decor)' do
      map = fake_map('items' => [{ 'id' => 5, 'gid' => 1 }, { 'id' => 6, 'gid' => 1 }])
      loader = ->(_type) { map }
      # A locked scenario fridge with no position takes over the first Tiled fridge (5);
      # the second is drawn as decor and is a dispenser
      sc = { 'rooms' => { 'k' => { 'type' => 'fake', 'objects' => [
        { 'id' => 'safe_fridge', 'type' => 'qdc_fridge', 'locked' => true, 'lockType' => 'key' }
      ] } } }
      assert_nil Dispensers.resolve(sc, 'safe_fridge', map_loader: loader)
      assert_nil Dispensers.resolve(sc, 'k_qdc_fridge1_5', map_loader: loader)
      assert_equal({ kind: 'fridge', room_id: 'k' }, Dispensers.resolve(sc, 'k_qdc_fridge1_6', map_loader: loader))
      # A start-inventory type is never drawn
      start = sc.merge('startItemsInInventory' => [{ 'type' => 'water_cooler' }])
      start['rooms'] = { 'k' => { 'type' => 'fake', 'objects' => [] } }
      both = fake_map('items' => [{ 'id' => 5, 'gid' => 2 }])
      assert_nil Dispensers.resolve(start, 'k_water_cooler1_5', map_loader: ->(_t) { both })
    end

    # Decor cups (decor_spot, decor_cup_room): a fake map whose tile 1 is a cup, 2 a fridge, 3 a coffee_cups1.
    CUP_TYPES = %w[office-misc-cup coffee_cups1].freeze

    def cup_map(layers)
      {
        'tilesets' => [{ 'firstgid' => 1, 'name' => 'objects',
                         'tiles' => [{ 'id' => 0, 'image' => 'objects/office-misc-cup.png' },
                                     { 'id' => 1, 'image' => 'objects/qdc_fridge1.png' },
                                     { 'id' => 2, 'image' => 'objects/coffee_cups1.png' }] }],
        'layers' => layers.map { |name, objs| { 'name' => name, 'type' => 'objectgroup', 'objects' => objs } }
      }
    end

    def cup_scenario(rooms)
      { 'rooms' => rooms.transform_values { |type| { 'type' => type, 'objects' => [] } } }
    end

    test 'decor_cup_room: a cup on the items or table_items layer names its room; the tables layer is not read' do
      map = cup_map('items' => [{ 'id' => 5, 'gid' => 1 }], 'table_items' => [{ 'id' => 6, 'gid' => 3 }],
                    'tables' => [{ 'id' => 9, 'gid' => 1 }])
      sc = cup_scenario('k' => 'fake')
      loader = ->(_t) { map }
      assert_equal 'k', Dispensers.decor_cup_room(sc, 'k_office-misc-cup_5', 'office-misc-cup', CUP_TYPES, map_loader: loader)
      assert_equal 'k', Dispensers.decor_cup_room(sc, 'k_coffee_cups1_6', 'coffee_cups1', CUP_TYPES, map_loader: loader)
      # tables layer id, wrong image for the id, a type that is not a cup type, a fridge image
      assert_nil Dispensers.decor_cup_room(sc, 'k_office-misc-cup_9', 'office-misc-cup', CUP_TYPES, map_loader: loader)
      assert_nil Dispensers.decor_cup_room(sc, 'k_office-misc-cup_5', 'coffee_cups1', CUP_TYPES, map_loader: loader)
      assert_nil Dispensers.decor_cup_room(sc, 'k_office-misc-cup_5', 'qdc_fridge1', CUP_TYPES, map_loader: loader)
    end

    test 'decor_cup_room: a non-String id, a nil or malformed scenario and the switch off all answer nil without a map read' do
      loader = ->(_t) { flunk 'the map must not be read' }
      sc = cup_scenario('k' => 'fake')
      [12, nil, ['k_office-misc-cup_5'], { 'id' => 'x' }, ''].each do |id|
        assert_nil Dispensers.decor_cup_room(sc, id, 'office-misc-cup', CUP_TYPES, map_loader: loader), id.inspect
      end
      assert_nil Dispensers.decor_cup_room(nil, 'k_office-misc-cup_5', 'office-misc-cup', CUP_TYPES, map_loader: loader)
      assert_nil Dispensers.decor_cup_room({ 'rooms' => [] }, 'k_office-misc-cup_5', 'office-misc-cup', CUP_TYPES, map_loader: loader)
      assert_nil Dispensers.decor_cup_room(sc.merge('ambientConsumables' => false), 'k_office-misc-cup_5', 'office-misc-cup',
                                           CUP_TYPES, map_loader: loader)
    end

    test 'decor_spot: a room whose id prefixes another resolves the id to the room that draws it' do
      lab_map = cup_map('items' => [{ 'id' => 5, 'gid' => 1 }])
      annex_map = cup_map('items' => [{ 'id' => 5, 'gid' => 3 }])
      sc = cup_scenario('lab' => 'room_lab', 'lab_annex' => 'room_annex')
      loader = ->(type) { type == 'room_lab' ? lab_map : annex_map }
      assert_equal({ room_id: 'lab', image: 'office-misc-cup' }, Dispensers.decor_spot(sc, 'lab_office-misc-cup_5', loader))
      assert_equal({ room_id: 'lab_annex', image: 'coffee_cups1' }, Dispensers.decor_spot(sc, 'lab_annex_coffee_cups1_5', loader))
      # the annex id must not be read as "lab" + "annex_coffee_cups1_5", nor the lab id as the annex's
      assert_nil Dispensers.decor_spot(sc, 'lab_annex_office-misc-cup_5', loader)
      assert_nil Dispensers.decor_spot(sc, 'lab_coffee_cups1_5', loader)
    end

    test 'decor_spot: a cup on a map whose room type is not in the scenario, or a missing map, cannot be named' do
      map = cup_map('items' => [{ 'id' => 5, 'gid' => 1 }])
      sc = cup_scenario('k' => 'room_other')
      assert_nil Dispensers.decor_spot(sc, 'k_office-misc-cup_5', ->(type) { type == 'room_cup_only' ? map : nil })
      assert_nil Dispensers.decor_spot(sc, 'other_office-misc-cup_5', ->(_t) { map })
    end

    GAME_JS_PATH = File.expand_path('../../../public/break_escape/js/core/game.js', __dir__)
    ART_SETS_JS_PATH = File.expand_path('../../../public/break_escape/js/systems/art-sets.js', __dir__)

    # m01 touch play (24 Dec): a cup on the IT room's desk was refused as "Item not found in
    # scenario". The client loads room type room_it from rooms/room_IT.json; the server read
    # room_it.json, which is not there on a case-sensitive disk, so no decor in that room existed.
    test 'load_map reads every room type the client loads, by the file the client loads it from' do
      pairs = File.read(GAME_JS_PATH).scan(%r{tilemapTiledJSON\('([^']+)',\s*'rooms/([^']+)\.json'\)})
      assert pairs.any? { |key, file| key == 'room_it' && file == 'room_IT' }, 'game.js loads room_it from room_IT.json'
      # Redrawn rooms load through art-sets.js. Its comments hold an example line, so they are dropped.
      code = File.readlines(ART_SETS_JS_PATH).reject { |l| l.match?(%r{\A\s*(\*|/\*|//)}) }.join
      art = code.scan(%r{tilemapTiledJSON\('([^']+)',\s*'rooms/([^']+)\.json'\)})
      assert art.any?, 'art-sets.js loads room maps'
      (pairs + art).each do |key, _file|
        assert_not_nil Dispensers.load_map(key), "no server map for client room type #{key}"
      end
    end

    test 'decor_cup_room: a cup the client draws in a room of type room_it names its room' do
      raw = JSON.parse(File.read(File.join(Dispensers::MAPS_DIR, 'room_IT.json')))
      sc = cup_scenario('it_room' => 'room_it')
      cup = HidingSpots.drawn_decor(raw, 'it_room', sc).find { |d| DECOR_CUP_IMAGES.include?(d[:image]) }
      assert cup, 'room_IT.json holds a decor cup'
      assert_equal 'it_room', Dispensers.decor_cup_room(sc, cup[:id], cup[:image], DECOR_CUP_IMAGES)
    end

    DECOR_CUP_IMAGES = %w[office-misc-cup office-misc-cup2 office-misc-cup3 office-misc-cup4
                          office-misc-cup5 coffee_cups1 mugs_tray1].freeze

    test 'dispensers.js holds the same role and out-of-play fields' do
      js = File.read(JS_PATH)
      list = ->(name) { js[/export const #{name} = \[([^\]]*)\]/m, 1].scan(/'([^']+)'/).flatten }
      assert_equal Dispensers::ROLE_FIELDS, list.call('ROLE_FIELDS')
      assert_equal Dispensers::READ_ROLE_FIELDS, list.call('READ_ROLE_FIELDS')
      assert_equal Dispensers::OUT_OF_PLAY_FIELDS, list.call('OUT_OF_PLAY_FIELDS')
    end
  end
end
