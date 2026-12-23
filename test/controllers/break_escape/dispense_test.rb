require 'test_helper'
require 'minitest/mock'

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
              { 'type' => 'desk', 'id' => 'desk', 'name' => 'Desk', 'takeable' => false },
              # Dispensers with another job (the client never offers Take on these): a container,
              # one out of play, one that fires a trigger, one with text but no readable flag
              { 'type' => 'fridge', 'id' => 'evidence_fridge', 'name' => 'Evidence fridge', 'takeable' => false,
                'contents' => [{ 'type' => 'notes', 'id' => 'fridge_note', 'name' => 'Note', 'takeable' => true }] },
              { 'type' => 'fridge', 'id' => 'dead_fridge', 'name' => 'Unplugged fridge', 'takeable' => false, 'active' => false },
              { 'type' => 'coffee_machine', 'id' => 'alarm_coffee', 'name' => 'Coffee machine', 'takeable' => false,
                'triggerOnInteract' => 'coffee_alarm' },
              { 'type' => 'coffee_machine', 'id' => 'texty_coffee', 'name' => 'Coffee machine', 'takeable' => false,
                'text' => 'Out of order' },
              { 'type' => 'water_cooler', 'id' => 'decor_cooler', 'name' => 'Cooler', 'takeable' => false, 'interactable' => false }
            ]
          },
          # room_lw_kitchen.json places water_cooler1 as Tiled object 61
          'kitchen' => {
            'type' => 'room_lw_kitchen', 'connections' => { 'south' => 'office' },
            'objects' => [
              { 'type' => 'notes', 'id' => 'kitchen_fridge', 'name' => 'Fridge and rota', 'sprite' => 'qdc_fridge1',
                'takeable' => false, 'readable' => true, 'text' => 'Rota' },
              { 'type' => 'fridge', 'id' => 'lure_fridge', 'name' => 'Lure fridge', 'takeable' => false, 'lure' => 'nearest' },
              { 'type' => 'fridge', 'id' => 'odd_lure_fridge', 'name' => 'Odd fridge', 'takeable' => false, 'lure' => 'farthest' }
            ]
          },
          # room_lw_front_desk.json places water_cooler1 as Tiled object 92; never reached here
          'lobby' => {
            'type' => 'room_lw_front_desk', 'locked' => true, 'lockType' => 'key', 'requires' => 'lobby_key',
            'connections' => { 'north' => 'office' },
            'objects' => [
              { 'type' => 'coffee_machine', 'id' => 'lobby_coffee', 'name' => 'Lobby coffee', 'takeable' => false }
            ]
          },
          # room_aes_ops.json: undercounter_fridge1 is a tables-layer object 4, desk1 object 6
          'ops' => { 'type' => 'room_aes_ops', 'connections' => { 'south' => 'office' }, 'objects' => [] }
        }
      }
    end

    setup do
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: scenario,
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => %w[office kitchen ops] }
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
      assert_equal %w[dispensed_water water_glass water_glass1], item.values_at('id', 'type', 'sprite')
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

    # ─── m3: the client's role rule, held on the server ──────────────────────────
    test 'a dispenser with another job, or out of play, is refused through a crafted POST' do
      %w[evidence_fridge dead_fridge alarm_coffee texty_coffee decor_cooler].each do |id|
        body = dispense(id)
        assert_response :not_found, id
        assert_equal 'not_a_dispenser', body['reason'], id
      end
      assert_equal [], inventory
      # The readable fridge (readable: true and text only) still offers Take, as the client does
      assert_equal true, dispense('kitchen_fridge')['success']
    end

    test 'a fridge on the tables layer of a map dispenses; a desk on the same layer is refused' do
      body = dispense('ops_undercounter_fridge1_4')
      assert_response :success
      assert_equal true, body['success']
      assert_equal 'fridge', body['kind']
      assert_equal 1, inventory.size
      body = dispense('ops_desk1_6')
      assert_response :not_found
      assert_equal 'not_a_dispenser', body['reason']
      assert_equal 1, inventory.size
    end

    test 'ambientConsumables false refuses map decor through a crafted POST, an authored dispenser still works' do
      @game.update!(scenario_data: @game.scenario_data.merge('ambientConsumables' => false))
      body = dispense('ops_undercounter_fridge1_4')
      assert_response :not_found
      assert_equal 'not_a_dispenser', body['reason']
      assert_equal [], inventory
      assert_equal true, dispense('coffee_station')['success']
    end

    test 'ambientConsumables true still dispenses map decor through the controller' do
      @game.update!(scenario_data: @game.scenario_data.merge('ambientConsumables' => true))
      body = dispense('ops_undercounter_fridge1_4')
      assert_response :success
      assert_equal true, body['success']
      assert_equal 1, inventory.size
    end

    # ─── M1: dispense holds the row lock ─────────────────────────────────────────
    # set_game loads the row; another request then commits before dispense runs. Without
    # the lock, dispense saved its stale copy over that write (or passed the hold check on
    # it). with_game_lock reloads the row under the lock, so both are seen. The commit is
    # made right after Game.find returns, which is where a parallel request lands.
    def with_write_after_load(write)
      original = Game.method(:find)
      fired = false
      finder = lambda do |*args|
        record = original.call(*args)
        unless fired
          fired = true
          other = Game.find_by(id: record.id)
          write.call(other)
          other.save!
        end
        record
      end
      Game.stub(:find, finder) { yield }
      assert fired, 'the parallel write ran'
    end

    test 'a write that commits while dispense is in flight is kept' do
      memo = { 'type' => 'notes', 'id' => 'memo', 'name' => 'Memo', 'takeable' => true }
      with_write_after_load(->(g) { g.player_state['inventory'] = [memo] }) do
        assert_equal true, dispense('coffee_station')['success']
      end
      assert_equal %w[memo dispensed_coffee], inventory.map { |i| i['id'] }
    end

    test 'two parallel dispenses cannot both grant: the second sees the first under the lock' do
      first = Dispensers.item_for('coffee')
      with_write_after_load(->(g) { g.player_state['inventory'] = [first] }) do
        body = dispense('coffee_station')
        assert_equal false, body['success']
        assert_equal true, body['held']
        # The held answer carries the server's item, so a client that missed it can show it
        assert_equal 'dispensed_coffee', body.dig('item', 'id')
      end
      assert_equal ['dispensed_coffee'], inventory.map { |i| i['id'] }
    end

    test 'the held answer repeats only the minted fields of the stored item' do
      minted = dispense('coffee_station')['added'].first
      @game.reload.player_state['inventory'][0]['stray'] = 'kept on the server'
      @game.save!
      body = dispense('coffee_station')
      assert_equal true, body['held']
      assert_equal minted, body['item']
      assert_equal 'kept on the server', inventory.first['stray'], 'the stored copy is not touched'
    end

    test 'dispense goes through Game#with_lock' do
      locked = []
      spy = Module.new do
        define_method(:with_lock) do |*args, &block|
          locked << id
          super(*args, &block)
        end
      end
      record = Game.find(@game.id)
      record.singleton_class.prepend(spy)
      Game.stub(:find, record) { dispense('coffee_station') }
      assert_response :success
      assert_includes locked, @game.id
    end

    # ─── m4: who may dispense ────────────────────────────────────────────────────
    test 'an unauthenticated request is refused and adds nothing' do
      GamesController.define_method(:current_player) { nil }
      post path('dispense'), params: { dispenser_id: 'coffee_station' }, as: :json
      assert_response :forbidden
      assert_equal [], inventory
    ensure
      GamesController.remove_method(:current_player)
    end

    test 'an account manager is treated as GamePolicy says (managing staff are let in on a host without orgs)' do
      manager = break_escape_demo_users(:test_user)
      theirs = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:other_user),
        scenario: scenario,
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => ['office'] }
      )
      manager.update!(role: 'account_manager')
      post "/break_escape/games/#{theirs.id}/dispense", params: { dispenser_id: 'coffee_station' }, as: :json
      assert_response :success
      assert GamePolicy.new(manager, theirs).dispense?, 'the policy and the controller agree'
      assert_equal ['dispensed_coffee'], (theirs.reload.player_state['inventory'] || []).map { |i| i['id'] }

      # Back to a plain user: the same request is refused
      manager.update!(role: 'user')
      post "/break_escape/games/#{theirs.id}/dispense", params: { dispenser_id: 'coffee_station' }, as: :json
      assert_includes [403, 404], response.status
    ensure
      break_escape_demo_users(:test_user).update!(role: 'user')
    end

    # ─── m4: no other route carries a dispensed item into the inventory ──────────
    test 'sync_state cannot write a dispensed item into the inventory' do
      forged = { 'id' => 'dispensed_coffee', 'type' => 'coffee', 'name' => 'Coffee', 'dispensed' => true }
      put path('sync_state'), params: { inventory: [forged], playerState: { inventory: [forged] },
                                        player_state: { inventory: [forged] } }, as: :json
      assert_includes [200, 204], response.status, response.body
      assert_equal [], inventory
    end

    test 'a player_drop of a dispensed item is refused, and a plain room add gets a fresh id' do
      dispense('coffee_station')
      post path('update_room'), params: { roomId: 'office', actionType: 'add_object', sourceType: 'player_drop',
                                          data: { id: 'dispensed_coffee', type: 'coffee', name: 'Coffee', x: 10, y: 10 } }, as: :json
      added = @game.reload.player_state.dig('room_states', 'office', 'objects_added') || []
      assert_not added.any? { |o| o['id'] == 'dispensed_coffee' }, 'not droppable, so not dropped'

      # An unheld id with no source: stored, but under a server id the client cannot choose
      post path('update_room'), params: { roomId: 'office', actionType: 'add_object',
                                          data: { id: 'dispensed_food', type: 'cake1', name: 'Cake', x: 10, y: 10 } }, as: :json
      added = @game.reload.player_state.dig('room_states', 'office', 'objects_added') || []
      assert_not added.any? { |o| o['id'] == 'dispensed_food' }
      # Picking it up by the minted id is the normal inventory add, refused for a dispensed id
      post path('inventory'), params: { action_type: 'add', item: { id: 'dispensed_food', type: 'cake1', name: 'Cake' } }, as: :json
      assert_response :unprocessable_entity
      assert_equal ['dispensed_coffee'], inventory.map { |i| i['id'] }
    end

    # ─── Drop: fridge food is droppable and an NPC magnet; coffee and water are not ─────
    def drop_food(drop_id, room: 'kitchen', x: 40, y: 50)
      post path('update_room'), params: { roomId: room, actionType: 'add_object', sourceType: 'player_drop',
                                          data: { id: drop_id, type: 'cake1', name: 'Cake', x: x, y: y } }, as: :json
    end

    def room_added(room = 'kitchen')
      @game.reload.player_state.dig('room_states', room, 'objects_added') || []
    end

    # Opt-in lure: a fridge object with "lure": "nearest" stamps magnet.lure on its food, and the
    # dropped copy keeps it; a fridge without the field (or with any other value) gives food exactly
    # as before
    test 'a fridge with lure nearest gives food whose magnet carries the lure, and the dropped copy keeps it' do
      Dispensers.rng = StubRng.new(1)
      pizza = dispense('lure_fridge')['added'].first
      assert_equal 'pizza_boxes1', pizza['type']
      assert_equal({ 'tempt' => 60, 'servings' => 2, 'perPerson' => 1, 'lure' => 'nearest' }, pizza.dig('affordance', 'magnet'))
      drop_food('dispensed_food__drop_lure1')
      assert_response :success
      copy = room_added.find { |o| o['id'] == 'dispensed_food__drop_lure1' }
      assert_equal 'nearest', copy.dig('affordance', 'magnet', 'lure')
      assert_equal({ 'tempt' => 60, 'servings' => 2, 'perPerson' => 1 }, Dispensers::DISPENSED_ITEMS['fridge'].last.dig('affordance', 'magnet'), 'the shared table is not mutated')
    end

    test 'a fridge with no lure field, or an unknown lure value, gives the same food as always' do
      Dispensers.rng = StubRng.new(1, 1)
      plain = dispense('kitchen_fridge')['added'].first
      assert_equal({ 'tempt' => 60, 'servings' => 2, 'perPerson' => 1 }, plain.dig('affordance', 'magnet'))
      remove('dispensed_food')
      odd = dispense('odd_lure_fridge')['added'].first
      assert_equal({ 'tempt' => 60, 'servings' => 2, 'perPerson' => 1 }, odd.dig('affordance', 'magnet'))
    end

    test 'fridge food comes droppable with the magnet numbers of the placed cake and pizza' do
      Dispensers.rng = StubRng.new(0, 1)
      cake = dispense('kitchen_fridge')['added'].first
      assert_equal true, cake['droppable']
      assert_equal({ 'tempt' => 45, 'servings' => 2, 'perPerson' => 1 }, cake.dig('affordance', 'magnet'))
      remove('dispensed_food')
      pizza = dispense('kitchen_fridge')['added'].first
      assert_equal true, pizza['droppable']
      assert_equal({ 'tempt' => 60, 'servings' => 2, 'perPerson' => 1 }, pizza.dig('affordance', 'magnet'))
      assert_nil dispense('coffee_station')['added'].first['droppable'], 'coffee stays as it was'
    end

    test 'dropping fridge food puts a not-takeable copy in the room under its own id; removing the held item frees the slot' do
      Dispensers.rng = StubRng.new(0, 1)
      dispense('kitchen_fridge')
      drop_food('dispensed_food__drop_abc12')
      assert_response :success
      copy = room_added.find { |o| o['id'] == 'dispensed_food__drop_abc12' }
      assert copy, 'the dropped copy is stored under the client drop id'
      assert_equal false, copy['takeable']
      assert_equal true, copy['dispensed']
      assert_equal({ 'tempt' => 45, 'servings' => 2, 'perPerson' => 1 }, copy.dig('affordance', 'magnet'))
      assert_includes @game.player_state['droppedItems'], 'dispensed_food__drop_abc12'

      # The server took the held item in the drop itself, so the slot is already free; the
      # client's later remove is a harmless no-op that still answers success
      assert_equal [], inventory, 'the drop alone frees the held item'
      remove('dispensed_food')
      assert_response :success
      assert_equal true, response.parsed_body['success']
      assert_equal [], inventory
      assert_equal 1, room_added.size, 'the remove leaves the dropped copy standing'
      body = dispense('kitchen_fridge')
      assert_equal true, body['success']
      assert_equal 'pizza_boxes1', body['added'].first['type']
    end

    test 'a second drop leaves the first copy standing' do
      dispense('kitchen_fridge')
      drop_food('dispensed_food__drop_one')
      remove('dispensed_food')
      dispense('kitchen_fridge')
      drop_food('dispensed_food__drop_two', x: 90)
      assert_equal %w[dispensed_food__drop_one dispensed_food__drop_two], room_added.map { |o| o['id'] }
    end

    test 'eating (the inventory remove) frees the slot too' do
      dispense('kitchen_fridge')
      assert_equal false, dispense('kitchen_fridge')['success']
      remove('dispensed_food')
      assert_equal true, dispense('kitchen_fridge')['success']
    end

    test 'a drop of food not held is refused, and so is a forged copy id' do
      drop_food('dispensed_food__drop_abc12')
      assert_equal [], room_added, 'nothing held, nothing dropped'

      dispense('kitchen_fridge')
      ['dispensed_food__drop_', 'dispensed_food__drop_UP', 'dispensed_food__drop_a/b', 'dispensed_coffee__drop_x', 'cake__drop_x'].each do |bad|
        drop_food(bad)
        assert_equal [], room_added, bad
      end
    end

    test 'a drop with no inventory remove leaves nothing held, and the same kind cannot be dropped again' do
      dispense('kitchen_fridge')
      drop_food('dispensed_food__drop_a')
      assert_equal [], inventory
      %w[dispensed_food__drop_b dispensed_food__drop_c].each do |id|
        drop_food(id)
        assert_not room_added.any? { |o| o['id'] == id }, "#{id} refused: nothing held"
      end
      assert_equal %w[dispensed_food__drop_a], room_added.map { |o| o['id'] }
      assert_equal %w[dispensed_food__drop_a], @game.player_state['droppedItems']
    end

    test 'a bare held id is not a drop id: the room copy never takes the held item id' do
      dispense('kitchen_fridge')
      drop_food('dispensed_food')
      assert_equal [], room_added
      assert_equal 1, inventory.size, 'a refused drop keeps the held item'
    end

    test 'a drop id already used is refused, never a silent replace' do
      dispense('kitchen_fridge')
      drop_food('dispensed_food__drop_a')
      first = room_added.first
      dispense('kitchen_fridge')
      drop_food('dispensed_food__drop_a', x: 99, y: 99)
      assert_equal [first], room_added
      assert_equal 1, inventory.size, 'a refused drop keeps the held item'
    end

    test 'at most five dropped copies stand in a room: the oldest goes with its droppedItems id and servings' do
      7.times do |n|
        dispense('kitchen_fridge')
        id = "dispensed_food__drop_t#{n}"
        @game.reload.player_state['globalVariables'] ||= {}
        @game.player_state['globalVariables']["#{id}_servings"] = 2
        @game.save!
        drop_food(id, x: 20 + n)
        assert_response :success
      end
      state = @game.reload.player_state
      assert_equal %w[dispensed_food__drop_t2 dispensed_food__drop_t3 dispensed_food__drop_t4 dispensed_food__drop_t5 dispensed_food__drop_t6],
                   room_added.map { |o| o['id'] }
      assert_equal room_added.map { |o| o['id'] }, state['droppedItems']
      assert_nil state['globalVariables']['dispensed_food__drop_t0_servings']
      assert_nil state['globalVariables']['dispensed_food__drop_t1_servings']
      assert_equal 2, state['globalVariables']['dispensed_food__drop_t6_servings']
    end

    test 'removing a dropped copy (a finished magnet) forgets it without an objects_removed entry' do
      dispense('kitchen_fridge')
      drop_food('dispensed_food__drop_a')
      post path('update_room'), params: { roomId: 'kitchen', actionType: 'remove_object', data: { id: 'dispensed_food__drop_a' } }, as: :json
      assert_response :success
      assert_equal [], room_added
      assert_equal [], @game.player_state['droppedItems']
      assert_not_includes @game.player_state.dig('room_states', 'kitchen', 'objects_removed'), 'dispensed_food__drop_a'
    end

    test 'a remove naming a drop id from the wrong room leaves the copy and its servings global alone' do
      dispense('kitchen_fridge')
      @game.reload.player_state['globalVariables'] ||= {}
      @game.player_state['globalVariables']['dispensed_food__drop_a_servings'] = 1
      @game.save!
      drop_food('dispensed_food__drop_a')
      assert_response :success
      post path('update_room'), params: { roomId: 'office', actionType: 'remove_object', data: { id: 'dispensed_food__drop_a' } }, as: :json
      state = @game.reload.player_state
      assert_equal ['dispensed_food__drop_a'], room_added.map { |o| o['id'] }
      assert_equal ['dispensed_food__drop_a'], state['droppedItems']
      assert_equal 1, state['globalVariables']['dispensed_food__drop_a_servings']
    end

    test 'a drop of a held coffee is still refused' do
      dispense('coffee_station')
      post path('update_room'), params: { roomId: 'office', actionType: 'add_object', sourceType: 'player_drop',
                                          data: { id: 'dispensed_coffee__drop_x', type: 'coffee', name: 'Coffee', x: 1, y: 1 } }, as: :json
      assert_equal [], room_added('office')
    end

    test 'a dropped copy cannot be picked up: the inventory add is refused and the slot is not taken twice' do
      dispense('kitchen_fridge')
      drop_food('dispensed_food__drop_abc12')
      remove('dispensed_food')
      post path('inventory'), params: { action_type: 'add', item: { id: 'dispensed_food__drop_abc12', type: 'cake1', name: 'Cake' } }, as: :json
      assert_response :unprocessable_entity
      assert_equal [], inventory
    end

    test 'another player cannot drop food into this game' do
      dispense('kitchen_fridge')
      other = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:other_user),
        scenario: scenario,
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => %w[office kitchen],
                        'inventory' => inventory.map(&:deep_dup) }
      )
      post "/break_escape/games/#{other.id}/update_room", params: { roomId: 'kitchen', actionType: 'add_object', sourceType: 'player_drop',
                                                                    data: { id: 'dispensed_food__drop_x', type: 'cake1', x: 1, y: 1 } }, as: :json
      assert_includes [403, 404], response.status
      assert_nil other.reload.player_state.dig('room_states', 'kitchen', 'objects_added')&.first
    end

    test 'an unauthenticated drop is refused' do
      dispense('kitchen_fridge')
      GamesController.define_method(:current_player) { nil }
      drop_food('dispensed_food__drop_abc12')
      assert_response :forbidden
      assert_equal [], room_added
    ensure
      GamesController.remove_method(:current_player)
    end
  end
end
