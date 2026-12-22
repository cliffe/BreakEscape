require 'test_helper'

module BreakEscape
  # Objects keep their map slots after the player takes one (bl1/slot-keep). Room data lists, under slotGaps,
  # the slot-matching fields of each authored object the player's changes took out of the room, and where it
  # stood among the served objects, so rooms.js holds that slot empty. Nothing else about the object ships.
  class SlotGapsTest < ActiveSupport::TestCase
    GAP_KEYS = %w[type sprite position at].freeze

    def scenario
      {
        'startRoom' => 'office',
        'rooms' => {
          'office' => {
            'type' => 'room_office',
            'connections' => {},
            'objects' => [
              { 'type' => 'notes', 'name' => 'Zqfirst memo', 'takeable' => true, 'readable' => true,
                'text' => 'Zqsecret one' },
              { 'type' => 'notes', 'name' => 'Zqsecond memo', 'takeable' => true, 'readable' => true,
                'text' => 'Zqsecret two' },
              { 'type' => 'workstation', 'sprite' => 'pc6', 'name' => 'Zqdesk pc', 'takeable' => true,
                'observations' => 'Zqobs' },
              { 'type' => 'tablet', 'position' => 'as-type:phone', 'name' => 'Zqtablet', 'takeable' => true,
                'locked' => true, 'lockType' => 'pin', 'requires' => '9182' },
              { 'type' => 'pi_device', 'name' => 'Zqpi', 'takeable' => true },
              { 'type' => 'notes', 'name' => 'Zqthird memo', 'takeable' => true, 'readable' => true,
                'text' => 'Zqsecret three' },
              { 'type' => 'altar_stone', 'name' => 'Zqaltar', 'takeable' => true },
              { 'type' => 'key', 'name' => 'Zqkey', 'takeable' => true, 'key_id' => 'k1' }
            ]
          }
        }
      }
    end

    def build(player_state = {}, data = scenario)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: data,
        player_state: { 'unlockedRooms' => ['office'] }.merge(player_state)
      )
    end

    def removed(*ids)
      { 'room_states' => { 'office' => { 'objects_added' => [], 'objects_removed' => ids,
                                         'object_states' => {}, 'npc_states' => {} } } }
    end

    def assert_gap_shape(room)
      room['slotGaps'].each do |gap|
        assert_empty gap.keys - GAP_KEYS, "a gap ships #{gap.keys - GAP_KEYS}"
        assert_kind_of Integer, gap['at']
      end
      refute_match(/Zq/, room['slotGaps'].to_json, 'a gap ships a name, text, observation or secret')
      refute_includes room['slotGaps'].to_json, '9182'
    end

    test 'nothing taken: no slotGaps key' do
      room = build.filtered_room_data('office')
      refute room.key?('slotGaps')
      assert_equal 8, room['objects'].size
    end

    test 'one object taken (objects_removed): its type and its place among the served objects' do
      room = build(removed('office_notes_0')).filtered_room_data('office')
      assert_equal [{ 'type' => 'notes', 'at' => 0 }], room['slotGaps']
      assert_equal 'Zqsecond memo', room['objects'][0]['name']
      assert_gap_shape(room)
    end

    test 'a sprite-named and an as-type object list only the matching sprite or position string' do
      room = build(removed('office_workstation_2', 'office_tablet_3')).filtered_room_data('office')
      assert_equal [{ 'type' => 'workstation', 'sprite' => 'pc6', 'at' => 2 },
                    { 'type' => 'tablet', 'position' => 'as-type:phone', 'at' => 2 }], room['slotGaps']
      assert_gap_shape(room)
    end

    test 'a collected note with no objects_removed record (an old save) still holds its slot' do
      state = { 'notes' => [{ 'title' => 'Zqsecond memo', 'text' => 'Zqsecret two' }] }
      room = build(state).filtered_room_data('office')
      assert_equal [{ 'type' => 'notes', 'at' => 1 }], room['slotGaps']
      assert_gap_shape(room)
    end

    test 'an old save shape (objects_removed only, taken key in the inventory) loads and holds both slots' do
      state = { 'room_states' => { 'office' => { 'objects_removed' => ['office_notes_0'] } },
                'inventory' => [{ 'type' => 'key', 'name' => 'Zqkey', 'id' => 'office_key_7' }] }
      room = build(state).filtered_room_data('office')
      assert_equal [{ 'type' => 'notes', 'at' => 0 }, { 'type' => 'key', 'at' => 6 }], room['slotGaps']
      assert_equal 6, room['objects'].size
      assert_gap_shape(room)
    end

    test 'a planted device holds its slot' do
      state = { 'footholds' => { 'jack_1' => { 'via' => 'jack', 'network' => 'lan',
                                               'device' => { 'type' => 'pi_device', 'id' => 'office_pi_device_4' } } } }
      room = build(state).filtered_room_data('office')
      assert_equal [{ 'type' => 'pi_device', 'at' => 4 }], room['slotGaps']
      assert_gap_shape(room)
    end

    test 'an object matching a start item, never taken here, held no slot and is not listed' do
      data = scenario
      data['startItemsInInventory'] = [{ 'type' => 'key', 'name' => 'Zqkey', 'id' => 'office_key_7' }]
      game = build({ 'inventory' => [{ 'type' => 'key', 'name' => 'Zqkey', 'id' => 'office_key_7' }] }, data)
      refute game.filtered_room_data('office').key?('slotGaps')
    end

    test 'a withheld object is never listed and leaves no gap in the numbers' do
      game = build(removed('office_altar_stone_6', 'office_notes_5'))
      game.define_singleton_method(:deduction_quests_case?) { true }
      game.define_singleton_method(:deduction_finale?) { false }
      game.define_singleton_method(:deduction_accusation_config) do
        { 'altarObjects' => { 'm1' => 'office_altar_stone_6' } }
      end
      room = game.filtered_room_data('office')
      assert_equal [{ 'type' => 'notes', 'at' => 5 }], room['slotGaps']
      refute_includes room['slotGaps'].to_json, 'altar'
    end

    test 'a withheld object still in the room shifts no number: at counts served objects only' do
      game = build(removed('office_key_7'))
      game.define_singleton_method(:deduction_quests_case?) { true }
      game.define_singleton_method(:deduction_finale?) { false }
      game.define_singleton_method(:deduction_accusation_config) do
        { 'altarObjects' => { 'm1' => 'office_altar_stone_6' } }
      end
      room = game.filtered_room_data('office')
      # Served: the six objects before the altar; the key stood after them
      assert_equal 6, room['objects'].size
      assert_equal [{ 'type' => 'key', 'at' => 6 }], room['slotGaps']
    end

    test 'an object dropped back (objects_added, same id) keeps its first slot held and comes last' do
      state = removed('office_notes_0')
      state['room_states']['office']['objects_added'] =
        [{ 'id' => 'office_notes_0', 'type' => 'notes', 'name' => 'Zqfirst memo', 'takeable' => true,
           'position' => { 'px' => 100, 'py' => 100 } }]
      room = build(state).filtered_room_data('office')
      assert_equal [{ 'type' => 'notes', 'at' => 0 }], room['slotGaps']
      assert_equal 'office_notes_0', room['objects'].last['id']
    end

    test 'nothing new is stored in player_state' do
      game = build(removed('office_notes_0'))
      before = game.player_state.deep_dup
      game.filtered_room_data('office')
      assert_equal before, game.player_state
    end
  end
end
