require 'test_helper'

module BreakEscape
  # POST dispense (DispenserUse): a coffee, a glass of water, or a cake or pizza from a fridge.
  # Every state is reached through the real requests a player can send. The server resolves the
  # id, checks the room has been reached, keeps one item of each kind and builds the item; the
  # client names nothing but the dispenser.
  class DispenseTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    # A stub random source for the fridge: rand(n) answers the next value in turn.
    class StubRng
      def initialize(*values)
        @values = values
      end

      def rand(_n)
        @values.shift || 0
      end
    end

    def scenario
      {
        'scenario_brief' => 'Dispenser fixture',
        'startRoom' => 'office',
        'rooms' => {
          'office' => {
            'type' => 'room_office',
            'connections' => { 'north' => 'kitchen', 'south' => 'lobby' },
            'objects' => [
              { 'type' => 'coffee_station', 'id' => 'coffee_station', 'name' => 'Coffee station',
                'sprite' => 'coffee_station1', 'takeable' => false },
              { 'type' => 'notes', 'id' => 'memo', 'name' => 'Memo', 'takeable' => true },
              { 'type' => 'desk', 'id' => 'desk', 'name' => 'Desk', 'takeable' => false }
            ]
          },
          # room_lw_kitchen.json places water_cooler1 as Tiled object 61
          'kitchen' => {
            'type' => 'room_lw_kitchen', 'connections' => { 'south' => 'office' },
            'objects' => [
              { 'type' => 'notes', 'id' => 'kitchen_fridge', 'name' => 'Fridge and rota', 'sprite' => 'qdc_fridge1',
                'takeable' => false, 'readable' => true, 'text' => 'Rota' }
            ]
          },
          # room_lw_front_desk.json places water_cooler1 as Tiled object 92; never reached here
          'lobby' => {
            'type' => 'room_lw_front_desk', 'locked' => true, 'lockType' => 'key', 'requires' => 'lobby_key',
            'connections' => { 'north' => 'office' },
            'objects' => [
              { 'type' => 'coffee_machine', 'id' => 'lobby_coffee', 'name' => 'Lobby coffee', 'takeable' => false }
            ]
          }
        }
      }
    end

    setup do
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: scenario,
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => %w[office kitchen] }
      )
    end

    teardown { Dispensers.rng = nil }

    def path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    def dispense(id)
      post path('dispense'), params: { dispenser_id: id }, as: :json
      response.parsed_body
    end

    def inventory
      @game.reload.player_state['inventory'] || []
    end

    def remove(id)
      post path('inventory'), params: { action_type: 'remove', item: { id: id } }, as: :json
      assert_response :success, response.body
    end

    test 'the coffee station gives a server-built coffee, as an inventory delta' do
      body = dispense('coffee_station')
      assert_response :success
      assert_equal true, body['success']
      assert_equal 'coffee', body['kind']
      assert_equal [], body['removed']
      item = body['added'].first
      assert_equal %w[dispensed_coffee coffee Coffee office-misc-cup2], item.values_at('id', 'type', 'name', 'sprite')
      assert_equal true, item['dispensed']
      assert_equal true, item['consumable']
      assert_equal [item], inventory
    end

    test 'one held per kind: a second coffee is refused with a notice, other kinds still come' do
      dispense('coffee_station')
      body = dispense('coffee_station')
      assert_response :success
      assert_equal false, body['success']
      assert_equal true, body['held']
      assert_equal 'You already have a coffee.', body['message']
      assert_nil body['added']
      assert_equal 1, inventory.count { |i| i['id'] == 'dispensed_coffee' }

      assert_equal true, dispense('kitchen_water_cooler1_61')['success']
      assert_equal %w[dispensed_coffee dispensed_water], inventory.map { |i| i['id'] }
    end

    test 'once drunk (removed from the inventory) the coffee can be taken again' do
      dispense('coffee_station')
      remove('dispensed_coffee')
      assert_equal [], inventory
      assert_equal true, dispense('coffee_station')['success']
      assert_equal 1, inventory.size
    end

    test 'the water cooler in the kitchen map gives a glass of water' do
      body = dispense('kitchen_water_cooler1_61')
      assert_response :success
      item = body['added'].first
      assert_equal %w[dispensed_water water_glass office-misc-cup4], item.values_at('id', 'type', 'sprite')
    end

    test 'the fridge picks on the server: cake, then pizza after the cake is eaten' do
      Dispensers.rng = StubRng.new(0, 1)
      body = dispense('kitchen_fridge')
      assert_response :success
      assert_equal 'fridge', body['kind']
      assert_equal %w[dispensed_food cake1 Cake], body['added'].first.values_at('id', 'type', 'name')

      held = dispense('kitchen_fridge')
      assert_equal true, held['held']
      assert_equal 'You already have something from the fridge.', held['message']

      remove('dispensed_food')
      body = dispense('kitchen_fridge')
      assert_equal %w[dispensed_food pizza_boxes1 Pizza], body['added'].first.values_at('id', 'type', 'name')
      assert_equal ['pizza_boxes1'], inventory.map { |i| i['type'] }
    end

    test 'a room the player has not reached is refused: scenario object and decor' do
      ['lobby_coffee', 'lobby_water_cooler1_92'].each do |id|
        body = dispense(id)
        assert_response :forbidden
        assert_equal 'out_of_reach', body['reason'], id
      end
      assert_equal [], inventory
    end

    test 'forged and hostile ids are refused and add nothing' do
      # Not dispensers: a takeable note, a desk, an unknown id, another room's decor id,
      # a decor id naming the wrong Tiled object, a non-dispenser decor image
      %w[memo desk no_such_thing office_water_cooler1_61 kitchen_water_cooler1_92 kitchen_water_cooler1_62
         kitchen_kettle1_61 dispensed_coffee].each do |id|
        dispense(id)
        assert_response :not_found, id
      end
      # Not well formed: missing, empty, too long, path-like, not a string
      [nil, '', 'a' * 161, '../../config/database', 'kitchen water'].each do |id|
        dispense(id)
        assert_response :bad_request, id.inspect
      end
      post path('dispense'), params: { dispenser_id: { 'id' => 'coffee_station' } }, as: :json
      assert_response :bad_request
      post path('dispense'), params: { dispenser_id: ['coffee_station'] }, as: :json
      assert_response :bad_request
      assert_equal [], inventory
    end

    test 'client-named fields never reach the item' do
      post path('dispense'), params: { dispenser_id: 'coffee_station', item: { id: 'master_key', type: 'key', opens_lock: 'lobby_key' },
                                       kind: 'fridge', type: 'key' }, as: :json
      assert_response :success
      assert_equal [%w[dispensed_coffee coffee]], inventory.map { |i| i.values_at('id', 'type') }
      assert_not @game.reload.has_key_in_inventory?('lobby_key')
    end

    test 'a client cannot add a dispensed item through the normal inventory path' do
      [
        { type: 'coffee', id: 'dispensed_coffee', name: 'Coffee' },
        { type: 'office-misc-cup2', id: 'dispensed_coffee', name: 'Coffee', decor: true },
        { type: 'cake1', id: 'dispensed_food', name: 'Cake' },
        { type: 'water_glass', id: 'dispensed_water', name: 'Glass of water' }
      ].each do |item|
        post path('inventory'), params: { action_type: 'add', item: item }, as: :json
        assert_response :unprocessable_entity, item.inspect
      end
      assert_equal [], inventory
      # Holding none, the dispenser still gives one (the refusal did not count as held)
      assert_equal true, dispense('coffee_station')['success']
    end

    test 'a dispensed item never counts as a key, whatever id a lock names' do
      dispense('coffee_station')
      assert_not @game.reload.has_key_in_inventory?('dispensed_coffee')
    end

    test 'another player cannot dispense into this game' do
      other = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:other_user),
        scenario: scenario,
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => ['office'] }
      )
      post "/break_escape/games/#{other.id}/dispense", params: { dispenser_id: 'coffee_station' }, as: :json
      assert_includes [403, 404], response.status
      assert_equal [], other.reload.player_state['inventory'] || []
    end
  end
end
