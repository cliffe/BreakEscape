require 'test_helper'

# Declared-grants review R1, M6: an inventory add stored the client's hash as
# sent, and the key and lockpick checks read opens_lock, scenarioData and type
# from it. A forged notepad (or any takeable item) carrying those fields opened
# key locks. The server now stores its own copy of the matched scenario item.
module BreakEscape
  class InventoryCanonicalItemTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    VAULT_KEY = { 'type' => 'key', 'name' => 'Vault key', 'opens_lock' => 'vault_lock',
                  'keyPins' => [30, 40, 50, 60], 'takeable' => true }.freeze
    LOCKPICK = { 'type' => 'lockpick', 'id' => 'lockpick_1', 'name' => 'Lock pick set', 'takeable' => true }.freeze
    MEMO = { 'type' => 'notes', 'id' => 'memo', 'name' => 'Memo', 'text' => 'Hello', 'takeable' => true }.freeze
    BRIEFCASE = {
      'type' => 'briefcase', 'id' => 'briefcase_1', 'name' => 'Briefcase', 'takeable' => true,
      'locked' => true, 'lockType' => 'pin', 'requires' => '4321',
      'contents' => [{ 'type' => 'notes', 'id' => 'inner', 'name' => 'Inner', 'takeable' => true }]
    }.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)
    end

    def door_unlock(game, method, attempt = nil)
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'vault', attempt: attempt, method: method }, as: :json
    end

    def add(game, item)
      post inventory_game_url(game), params: { action_type: 'add', item: item }, as: :json
    end

    # ---- refused: forged fields open nothing ----------------------------------

    test 'a notepad sent with opens_lock does not open the key lock' do
      game = create_game
      add(game, { 'type' => 'notepad', 'name' => 'Notepad', 'opens_lock' => 'vault_lock', 'key_id' => 'vault_lock' })
      assert_response :success, response.body

      stored = game.reload.player_state['inventory'].find { |i| i['type'] == 'notepad' }
      assert_nil stored['opens_lock']
      assert_nil stored['key_id']

      door_unlock(game, 'key')
      assert_response :unprocessable_entity
      refute game.reload.player_state['unlockedRooms'].include?('vault')
    end

    test 'a notepad sent with scenarioData.type lockpick does not pick the lock' do
      game = create_game
      add(game, { 'type' => 'notepad', 'name' => 'Notepad', 'scenarioData' => { 'type' => 'lockpick', 'opens_lock' => 'vault_lock' } })
      assert_response :success, response.body
      assert_nil game.reload.player_state['inventory'].first['scenarioData']

      door_unlock(game, 'lockpick')
      assert_response :unprocessable_entity
      door_unlock(game, 'key')
      assert_response :unprocessable_entity
    end

    test 'a notepad or decor cup whose id is the lock reference does not open it' do
      game = create_game
      add(game, { 'type' => 'notepad', 'id' => 'vault_lock', 'name' => 'Notepad' })
      assert_response :success, response.body
      add(game, { 'type' => 'office-misc-cup', 'id' => 'vault_lock', 'decor' => true, 'opens_lock' => 'vault_lock' })
      assert_response :unprocessable_entity # the stored notepad carries no client id, and no such cup is in the scenario
      assert_equal ['notepad'], game.reload.player_state['inventory'].map { |i| i['type'] }

      door_unlock(game, 'key')
      assert_response :unprocessable_entity
    end

    test 'a real item sent with forged lock fields is stored as the scenario has it' do
      game = create_game
      add(game, MEMO.merge('opens_lock' => 'vault_lock', 'scenarioData' => { 'type' => 'lockpick' }, 'type' => 'notes'))
      assert_response :success, response.body

      stored = game.reload.player_state['inventory'].find { |i| i['id'] == 'memo' }
      assert_equal MEMO.except('takeable').to_a.sort, stored.except('takeable').to_a.sort

      door_unlock(game, 'key')
      assert_response :unprocessable_entity
      door_unlock(game, 'lockpick')
      assert_response :unprocessable_entity
    end

    # Map decor cups are checked against the real room maps (public/break_escape/assets/rooms):
    # the id is "<room id>_<image>_<Tiled object id>", exactly as core/rooms.js builds it, and the
    # server resolves it with HidingSpots.drawn_decor. Each entry: room type, room id, id, image.
    DECOR_CUP = { 'type' => 'office-misc-cup', 'id' => 'hq_break_office-misc-cup_21', 'name' => 'Coffee', 'decor' => true }.freeze
    REAL_CUPS = [
      ['room_hq_break', 'hq_break', 'hq_break_office-misc-cup_21', 'office-misc-cup'],
      ['room_hq_break', 'hq_break', 'hq_break_office-misc-cup2_16', 'office-misc-cup2'],
      ['room_hq_break', 'hq_break', 'hq_break_mugs_tray1_3', 'mugs_tray1'],
      ['room_hce_trading', 'hce_trading', 'hce_trading_coffee_cups1_8', 'coffee_cups1'],
      ['room_hospital_staff', 'hospital_staff', 'hospital_staff_office-misc-cup3_23', 'office-misc-cup3'],
      ['room_lab', 'lab', 'lab_office-misc-cup5_32', 'office-misc-cup5']
    ].freeze

    def decor_game(room_type, room_id, reached: true, extra: {})
      game = create_game(extra: extra)
      game.scenario_data['rooms'][room_id] = { 'type' => room_type, 'locked' => !reached, 'lockType' => 'key',
                                               'requires' => 'x', 'connections' => {}, 'objects' => [] }
      game.player_state['unlockedRooms'] << room_id if reached
      game.save!
      game
    end

    def cup(id, type)
      { 'type' => type, 'id' => id, 'name' => 'Coffee', 'decor' => true }
    end

    test 'ambientConsumables false refuses every real decor cup and leaves the inventory unchanged' do
      # each id and image pair is a real map cup, accepted with the switch on (see the real-map test),
      # so the switch alone is what refuses it here
      REAL_CUPS.each do |room_type, room_id, id, image|
        game = decor_game(room_type, room_id, extra: { 'ambientConsumables' => false })
        add(game, cup(id, image))
        assert_response :unprocessable_entity, id
        refute response.parsed_body['success']
        assert_equal "Item not found in scenario: #{image}", response.parsed_body['message']
        assert_empty game.reload.player_state['inventory'], id
      end
    end

    test 'a decor cup add is allowed when ambientConsumables is absent, true or not boolean false' do
      [{}, { 'ambientConsumables' => true }, { 'ambientConsumables' => nil },
       { 'ambientConsumables' => 'false' }, { 'ambientConsumables' => 0 }].each do |extra|
        game = decor_game('room_hq_break', 'hq_break', extra: extra)
        add(game, DECOR_CUP)
        assert_response :success, "#{extra}: #{response.body}"
        assert_equal ['hq_break_office-misc-cup_21'], game.reload.player_state['inventory'].map { |i| i['id'] }, extra.to_s
      end
    end

    test 'a real decor cup on each real map is accepted in a reached room' do
      REAL_CUPS.each do |room_type, room_id, id, image|
        game = decor_game(room_type, room_id)
        add(game, cup(id, image))
        assert_response :success, "#{id}: #{response.body}"
        assert_equal [id], game.reload.player_state['inventory'].map { |i| i['id'] }, id
      end
    end

    test 'a real decor cup in a room the player has not reached is refused' do
      REAL_CUPS.each do |room_type, room_id, id, image|
        game = decor_game(room_type, room_id, reached: false)
        add(game, cup(id, image))
        assert_response :unprocessable_entity, id
        assert_equal "Item not found in scenario: #{image}", response.parsed_body['message']
        assert_empty game.reload.player_state['inventory'], id
      end
    end

    test 'a decor cup is refused when its id is invented, names no map object, or has the wrong image' do
      [cup('lobby_cup_7', 'office-misc-cup'),
       cup('hq_break_office-misc-cup_99999', 'office-misc-cup'),
       cup('hq_break_office-misc-cup_21', 'mugs_tray1'),
       cup('hq_break_mugs_tray1_3', 'office-misc-cup'),
       cup('hq_break_office-misc-cup_21', 'office-misc-cup').merge('id' => 'hq_break_office-misc-cup_21 '),
       cup('hq_break_fridge_1', 'office-misc-cup')].each do |forged|
        game = decor_game('room_hq_break', 'hq_break')
        add(game, forged)
        assert_response :unprocessable_entity, forged.to_s
        assert_empty game.reload.player_state['inventory'], forged.to_s
      end
    end

    # room_hq_break's tables layer holds objects 1, 4, 14, 19 and 23 (a kitchenette, an espresso machine,
    # desks). The tables layer is never read for cups, so an id naming one is refused whatever cup type
    # is sent, and so is the object's own image as the type.
    test 'a forged id naming a real tables-layer object is refused: the tables layer is not read for cups' do
      [1, 4, 14, 19, 23].each do |tiled_id|
        (GamesController::DECOR_CUP_TYPES + %w[qdc_espresso1 qdc_kitchenette2 desk3 smalldesk1]).each do |type|
          game = decor_game('room_hq_break', 'hq_break')
          add(game, cup("hq_break_#{type}_#{tiled_id}", type))
          assert_response :unprocessable_entity, "#{type} #{tiled_id}"
          assert_empty game.reload.player_state['inventory'], "#{type} #{tiled_id}"
        end
      end
    end

    # R2 m1: the stored cup is built on the server. The client's other fields (lock, key, fingerprint,
    # evidence, scenarioData, any unknown key) are never stored, and a key unlock with it stays refused.
    FORGED_CUP_FIELDS = {
      'opens_lock' => 'vault_lock', 'key_id' => 'vault_lock', 'keyPins' => [30, 40, 50, 60],
      'scenarioData' => { 'type' => 'lockpick', 'opens_lock' => 'vault_lock' }, 'droppable' => true,
      'needsTag' => 'post', 'hasFingerprint' => true, 'fingerprintOwner' => 'Mallory', 'locked' => true,
      'lockType' => 'pin', 'requires' => '1234', 'contents' => [{ 'type' => 'key', 'opens_lock' => 'vault_lock' }],
      'evidence' => { 'id' => 'e1' }, 'text' => 'forged text', 'readable' => true, 'consumable' => true,
      'healAmount' => 9999, 'unknown_extra' => { 'nested' => 1 }, 'owner' => 'someone', 'clientAdded' => true
    }.freeze
    CUP_KEYS = %w[decor id name observations takeable type].freeze

    test 'a real decor cup sent with forged fields is stored with none of them, and opens nothing' do
      game = decor_game('room_hq_break', 'hq_break')
      add(game, DECOR_CUP.merge(FORGED_CUP_FIELDS))
      assert_response :success, response.body

      stored = game.reload.player_state['inventory'].find { |i| i['id'] == 'hq_break_office-misc-cup_21' }
      assert_equal CUP_KEYS, stored.keys.sort
      FORGED_CUP_FIELDS.each_key { |f| refute stored.key?(f), "#{f} was stored" }

      door_unlock(game, 'key')
      assert_response :unprocessable_entity
      door_unlock(game, 'lockpick')
      assert_response :unprocessable_entity
      refute game.reload.player_state['unlockedRooms'].include?('vault')
    end

    test 'a decor cup stores the server name and observations, not the client strings, however long or odd' do
      [{ 'name' => 'x' * 5000, 'observations' => 'y' * 5000 },
       { 'name' => { 'a' => 1 }, 'observations' => ['b'] },
       { 'name' => "Cup\u0000\n<script>", 'observations' => 12 },
       { 'name' => nil, 'observations' => nil }].each do |strings|
        game = decor_game('room_hq_break', 'hq_break')
        add(game, DECOR_CUP.merge(strings))
        assert_response :success, response.body
        stored = game.reload.player_state['inventory'].first
        assert_equal 'Cup of coffee', stored['name']
        assert_equal 'Cup of coffee, still warm. Take it with you; drinking it gives back a little health.', stored['observations']
      end
    end

    test 'a decor cup in a no-combat scenario stores the client wording for it, and each type its own name' do
      game = decor_game('room_hq_break', 'hq_break', extra: { 'disableAttacks' => true })
      add(game, DECOR_CUP)
      assert_equal 'Cup of coffee, still warm. Take it with you and drink it whenever you like.',
                   game.reload.player_state['inventory'].first['observations']
      REAL_CUPS.each do |room_type, room_id, id, image|
        game = decor_game(room_type, room_id)
        add(game, cup(id, image))
        assert_equal GamesController::DECOR_CUP_NAMES.fetch(image), game.reload.player_state['inventory'].first['name'], id
      end
      assert_equal GamesController::DECOR_CUP_TYPES.sort, GamesController::DECOR_CUP_NAMES.keys.sort
    end

    # The body core/rooms.js and inventory.js sent for a real pickup (live proof, game 17946,
    # staff_room_office-misc-cup3_23 in room_hospital_staff): the sprite's scenarioData as the client built it.
    test 'an honest pickup payload is stored with what the client needs on reload' do
      game = decor_game('room_hospital_staff', 'hospital_staff')
      honest = { 'name' => 'Mug of coffee', 'type' => 'office-misc-cup3', 'takeable' => true, 'readable' => false,
                 'observations' => 'Mug of coffee, still warm. Take it with you; drinking it gives back a little health.',
                 'id' => 'hospital_staff_office-misc-cup3_23', 'decor' => true }
      add(game, honest)
      assert_response :success, response.body
      assert_equal [{ 'id' => 'hospital_staff_office-misc-cup3_23', 'type' => 'office-misc-cup3', 'name' => 'Mug of coffee',
                      'decor' => true, 'takeable' => true,
                      'observations' => honest['observations'] }],
                   game.reload.player_state['inventory']
      # a repeat add while held changes nothing, and a remove still takes it out by id
      add(game, honest)
      assert_response :success, response.body
      assert_equal 1, game.reload.player_state['inventory'].length
      post inventory_game_url(game), params: { action_type: 'remove', item: { 'id' => honest['id'] } }, as: :json
      assert_response :success, response.body
      assert_empty game.reload.player_state['inventory']
    end

    test 'a decor cup type is refused for every cup type when the id is invented' do
      GamesController::DECOR_CUP_TYPES.each do |type|
        game = create_game
        add(game, cup('lobby_cup_7', type))
        assert_response :unprocessable_entity, type
        assert_empty game.reload.player_state['inventory'], type
      end
    end

    test 'a decor cup naming an authored object id takes the normal checks, not the decor branch' do
      GamesController::DECOR_CUP_TYPES.each do |type|
        # takeable, in a reached room: found as authored, stored as the server copy, no decor flag
        mug = { 'type' => type, 'id' => 'hq_break_office-misc-cup_21', 'name' => 'Fingerprinted mug', 'takeable' => true }
        game = decor_game('room_hq_break', 'hq_break')
        game.scenario_data['rooms']['lobby']['objects'] << mug
        game.save!
        add(game, cup('hq_break_office-misc-cup_21', type))
        assert_response :success, "#{type}: #{response.body}"
        stored = game.reload.player_state['inventory'].find { |i| i['id'] == mug['id'] }
        assert_equal 'Fingerprinted mug', stored['name'], type
        refute stored.key?('decor'), type

        # not takeable: refused
        game = decor_game('room_hq_break', 'hq_break')
        game.scenario_data['rooms']['lobby']['objects'] << mug.merge('takeable' => false)
        game.save!
        add(game, cup('hq_break_office-misc-cup_21', type))
        assert_response :unprocessable_entity, type
        assert_empty game.reload.player_state['inventory'], type

        # takeable but in an unreached room: refused
        game = decor_game('room_hq_break', 'hq_break')
        game.scenario_data['rooms']['vault']['objects'] << mug
        game.save!
        add(game, cup('hq_break_office-misc-cup_21', type))
        assert_response :unprocessable_entity, type
      end
    end

    test 'an authored cup-type object with an invented id and decor true is refused when not takeable' do
      game = create_game
      game.scenario_data['rooms']['lobby']['objects'] << { 'type' => 'office-misc-cup', 'id' => 'mug', 'name' => 'Mug', 'takeable' => false }
      game.save!
      add(game, cup('mug', 'office-misc-cup'))
      assert_response :unprocessable_entity
      assert_empty game.reload.player_state['inventory']
    end

    test 'ambientConsumables false does not stop an authored item being added' do
      game = create_game(extra: { 'ambientConsumables' => false })
      add(game, MEMO)
      assert_response :success, response.body
    end

    # Feedback plan, section 5: authored behaviour a client could otherwise invent.
    test 'a notepad sent with droppable, needsTag, wearable, holds or storeIn is stored without them, and cannot be dropped' do
      game = create_game
      add(game, { 'type' => 'notepad', 'id' => 'my_notepad', 'name' => 'Notepad', 'droppable' => true,
                  'needsTag' => 'post', 'wearable' => { 'global' => 'x' }, 'holds' => { 'types' => ['usb'] },
                  'storeIn' => 'capture_log' })
      assert_response :success, response.body

      stored = game.reload.player_state['inventory'].find { |i| i['type'] == 'notepad' }
      %w[droppable needsTag wearable holds storeIn].each { |f| refute stored.key?(f), "#{f} was stored" }

      post update_room_game_url(game), params: {
        roomId: 'lobby', actionType: 'add_object', sourceType: 'player_drop',
        data: { id: 'my_notepad', type: 'notepad', name: 'Notepad', x: 10, y: 10 }
      }, as: :json
      added = game.reload.player_state.dig('room_states', 'lobby', 'objects_added') || []
      assert_empty added, 'a forged droppable is not dropped'
    end

    # ---- the Notepad is the server's fixed copy ---------------------------------

    def notepads(game)
      game.reload.player_state['inventory'].select { |i| i.is_a?(Hash) && i['type'] == 'notepad' }
    end

    HOSTILE_NOTEPAD = {
      'type' => 'notepad', 'id' => 'vault_lock', 'name' => '<img src=x onerror=alert(1)>',
      'opens_lock' => 'vault_lock', 'key_id' => 'vault_lock', 'requires' => 'vault_lock',
      'lockType' => 'key', 'locked' => false, 'revealsFacts' => %w[a b], 'flags' => %w[f1],
      'scenarioData' => { 'type' => 'lockpick' }, 'text' => '<script>x</script>',
      'sprite' => 'x' * 100_000, 'takeable' => 'yes', 'readable' => { 'a' => 1 }, 'droppable' => true,
      'extra' => ['x' * 1000]
    }.freeze

    test 'a notepad add with hostile fields stores exactly the fixed definition' do
      game = create_game
      add(game, HOSTILE_NOTEPAD.deep_dup)
      assert_response :success, response.body
      assert_equal [GamesController::NOTEPAD_ITEM], notepads(game)
      assert_equal GamesController::NOTEPAD_ITEM.keys.sort, notepads(game).first.keys.sort
    end

    test 'a bare notepad add stores the fixed definition' do
      game = create_game
      add(game, { 'type' => 'notepad' })
      assert_response :success, response.body
      assert_equal [GamesController::NOTEPAD_ITEM], notepads(game)
    end

    test 'a notepad add with a wrong-typed name or id still stores the fixed definition' do
      game = create_game
      add(game, { 'type' => 'notepad', 'name' => { 'a' => 1 }, 'id' => [1, 2] })
      assert_response :success, response.body
      assert_equal [GamesController::NOTEPAD_ITEM], notepads(game)
    end

    test 'a second notepad add, however named, answers already and changes nothing stored' do
      game = create_game
      add(game, { 'type' => 'notepad', 'name' => 'Notepad' })
      assert_response :success, response.body
      assert_nil response.parsed_body['already']
      before = game.reload
      stored = before.player_state.to_json
      stamp = before.updated_at
      [{ 'type' => 'notepad', 'name' => 'Other', 'id' => 'second' }, { 'type' => 'notepad', 'name' => 'Notepad' }].each do |again|
        add(game, again)
        assert_response :success, response.body
        assert_equal true, response.parsed_body['success']
        assert_equal true, response.parsed_body['already']
      end
      after = game.reload
      assert_equal stored, after.player_state.to_json, 'stored state is byte-for-byte unchanged'
      assert_equal stamp, after.updated_at
      assert_equal [GamesController::NOTEPAD_ITEM], notepads(game)
    end

    test 'an old client-built notepad with its own name and id stays and is not duplicated or rewritten' do
      game = create_game
      old = { 'type' => 'notepad', 'id' => 'np1', 'name' => 'My pad', 'sprite' => 'notes5', 'extra' => 'old' }
      game.player_state['inventory'] << old
      game.save!
      add(game, { 'type' => 'notepad', 'name' => 'Notepad' })
      assert_response :success, response.body
      assert_equal true, response.parsed_body['already']
      assert_equal [old], notepads(game)
    end

    test 'a notepad add naming a source PC, NPC or share is accepted, the source is ignored and nothing else is granted' do
      [{ source_pc_id: 'pc1' }, { source_npc_id: 'npc1' }, { source_resource_id: 'share1' }].each do |source|
        game = create_game
        rest = game.player_state.except('inventory')
        post inventory_game_url(game), params: { action_type: 'add', item: { 'type' => 'notepad', 'id' => 'x' } }.merge(source), as: :json
        assert_response :success, response.body
        assert_equal [GamesController::NOTEPAD_ITEM], game.reload.player_state['inventory'], source.inspect
        assert_equal rest, game.player_state.except('inventory'), 'no gift, copy or other record is written'
      end
    end

    test 'a type that is an array or a hash is not a notepad and stores nothing' do
      game = create_game
      [['notepad'], { 'a' => 'notepad' }, 7, nil].each do |bad|
        add(game, { 'type' => bad, 'name' => 'Notepad' })
        assert_response :unprocessable_entity, bad.inspect
      end
      assert_empty notepads(game)
      assert_empty game.reload.player_state['inventory']
    end

    test 'after the notepad is removed a new add stores exactly one fixed copy' do
      game = create_game
      add(game, { 'type' => 'notepad' })
      game.reload.player_state['inventory'].reject! { |i| i['type'] == 'notepad' }
      game.save!
      assert_empty notepads(game)
      add(game, { 'type' => 'notepad', 'name' => 'Whatever' })
      add(game, { 'type' => 'notepad' })
      assert_equal [GamesController::NOTEPAD_ITEM], notepads(game)
    end

    test 'the stored notepad definition matches the client notepadItemData()' do
      js = File.read(Engine.root.join('public/break_escape/js/systems/inventory.js'))
      body = js[/export function notepadItemData\(\) \{\s*return \{(.*?)\};/m, 1]
      assert body, 'notepadItemData() not found in inventory.js'
      client = body.scan(/^\s*(\w+):\s*('(?:[^'\\]|\\.)*'|true|false)\s*,?\s*$/).to_h do |key, raw|
        [key, raw.start_with?("'") ? raw[1..-2].gsub("\\'", "'") : raw == 'true']
      end
      assert_equal GamesController::NOTEPAD_ITEM.sort.to_h, client.sort.to_h
    end

    test 'one game adding a notepad does not touch another player\'s game' do
      a = create_game
      other = Game.create!(mission: @mission, player: break_escape_demo_users(:other_user),
                           scenario_data: a.scenario_data.deep_dup, player_state: a.player_state.deep_dup)
      add(a, HOSTILE_NOTEPAD.deep_dup)
      assert_equal 1, notepads(a).size
      assert_empty notepads(other)
      # the signed-in player cannot write into the other player's game either
      add(other, { 'type' => 'notepad' })
      assert_response :forbidden
      assert_empty notepads(other)
      assert_equal [GamesController::NOTEPAD_ITEM], notepads(a)
    end

    # Test hook: lets an add pass validation with no server copy, as a later always-allowed
    # type or a changed short-circuit would.
    module SkipCollectibleValidation
      class << self
        attr_accessor :on
      end

      def validate_item_collectible(*args, **kwargs)
        return super unless SkipCollectibleValidation.on
        raise 'secret internal detail' if SkipCollectibleValidation.on == :raise

        @collectible_location = nil
        @collectible_item = nil
        @decor_cup = false
        nil
      end
    end
    GamesController.prepend(SkipCollectibleValidation)

    test 'a non-scenario, non-notepad item is refused and nothing is stored' do
      game = create_game
      add(game, { 'type' => 'widget', 'id' => 'w1', 'name' => 'Widget', 'opens_lock' => 'vault_lock' })
      assert_response :unprocessable_entity
      assert_empty game.reload.player_state['inventory']
    end

    test 'an add that passes validation with no server copy is refused and never stores the client hash' do
      game = create_game
      SkipCollectibleValidation.on = true
      add(game, { 'type' => 'widget', 'id' => 'w1', 'name' => 'Widget', 'opens_lock' => 'vault_lock' })
      assert_response :unprocessable_entity
      assert_equal 'Item not found in scenario', response.parsed_body['message']
      assert_empty game.reload.player_state['inventory']
    ensure
      SkipCollectibleValidation.on = false
    end

    test 'an old row holding a nil or non-Hash inventory entry still takes an add without a 500' do
      game = create_game
      game.player_state['inventory'] = [nil, 'stray', 7]
      game.save!
      add(game, MEMO.deep_dup)
      assert_response :success, response.body
      assert_equal ['memo'], game.reload.player_state['inventory'].grep(Hash).map { |i| i['id'] }
      add(game, { 'type' => 'notepad' })
      assert_response :success, response.body
      assert_equal 1, notepads(game).size
      assert_not game.inventory_includes?('type' => 'notes', 'name' => 'Absent')
    end

    def remove(game, item)
      post inventory_game_url(game), params: { action_type: 'remove', item: item }, as: :json
    end

    test 'a remove on an old row holding nil or non-Hash entries drops the item and does not 500' do
      game = create_game
      game.player_state['inventory'] = [nil, 'stray', 7, MEMO.deep_dup]
      game.save!
      remove(game, { 'id' => 'memo' })
      assert_response :success, response.body
      assert_equal [nil, 'stray', 7], game.reload.player_state['inventory']
    end

    test 'has_key_in_inventory? skips nil and non-Hash entries' do
      game = create_game
      game.player_state['inventory'] = [nil, 'stray', 7]
      game.save!
      assert_not game.has_key_in_inventory?('vault_key')
    end

    test 'a remove with no id removes one entry matched on type and name and leaves the rest' do
      game = create_game
      twin = { 'type' => 'notes', 'name' => 'Memo' }
      game.player_state['inventory'] = [twin.deep_dup, twin.deep_dup, { 'type' => 'notes', 'name' => 'Other' }]
      game.save!
      remove(game, { 'type' => 'notes', 'name' => 'Memo' })
      assert_response :success, response.body
      assert_equal [twin, { 'type' => 'notes', 'name' => 'Other' }], game.reload.player_state['inventory']
    end

    test 'a remove with no id never drops the notepad unless it names the notepad type' do
      game = create_game
      add(game, { 'type' => 'notepad' })
      assert_equal 1, notepads(game).size
      remove(game, { 'name' => 'Notepad' })
      remove(game, {})
      assert_equal 1, notepads(game.reload).size
      remove(game, { 'type' => 'notes', 'name' => 'Notepad' })
      assert_equal 1, notepads(game.reload).size
      remove(game, { 'type' => 'notepad', 'name' => notepads(game).first['name'] })
      assert_response :success, response.body
      assert_empty notepads(game.reload)
    end

    test 'a remove with an id still matches by id only' do
      game = create_game
      add(game, MEMO.deep_dup)
      decoy = { 'type' => 'other', 'name' => 'x' }
      game.reload.player_state['inventory'] << decoy.deep_dup
      game.save!
      remove(game, { 'id' => 'memo', 'type' => 'other', 'name' => 'x' })
      assert_response :success, response.body
      assert_equal [decoy], game.reload.player_state['inventory']
    end

    test 'a remove with no id and no type removes nothing, even from a held entry with neither' do
      game = create_game
      stray = { 'x' => 1 }
      memo = { 'type' => 'notes', 'name' => 'Memo' }
      game.player_state['inventory'] = [stray.deep_dup, memo.deep_dup]
      game.save!
      remove(game, { 'foo' => 'bar' })
      assert_response :success, response.body
      remove(game, { 'name' => 'Memo' })
      assert_response :success, response.body
      assert_equal [stray, memo], game.reload.player_state['inventory']
    end

    test 'a remove with no id and used_on records no plant and removes one entry by type and name' do
      game = create_game
      twin = { 'type' => 'notes', 'name' => 'Memo' }
      game.player_state['inventory'] = [twin.deep_dup, twin.deep_dup]
      game.save!
      post inventory_game_url(game), params: { action_type: 'remove', item: twin, used_on: 'plant_1' }, as: :json
      assert_response :success, response.body
      state = game.reload.player_state
      assert_equal [twin], state['inventory']
      assert_empty Array(state['plantedItems'])
    end

    test 'loggable_item_summary caps and inspects type and name, and says none for a non-item' do
      controller = GamesController.new
      assert_equal 'item=none', controller.send(:loggable_item_summary, 'notepad')
      assert_equal 'item=none', controller.send(:loggable_item_summary, nil)
      hostile = ActionController::Parameters.new('type' => "a\nb#{'z' * 500}", 'name' => 'y' * 500)
      summary = controller.send(:loggable_item_summary, hostile)
      assert_not_includes summary, "\n"
      assert_includes summary, '\\n'
      assert_operator summary.length, :<, 120
    end

    test 'an add with a newline and 3000 characters in type, id and name writes no forged or long log line' do
      game = create_game
      hostile = "A\n\u0085\u202E[BreakEscape] FORGED line #{'z' * 3000}"
      io = StringIO.new
      old_logger = Rails.logger
      Rails.logger = ActiveSupport::Logger.new(io)
      begin
        post inventory_game_url(game), params: { action_type: "add\n[BreakEscape] FORGED action",
                                                 item: { 'type' => hostile, 'id' => hostile, 'name' => hostile } }, as: :json
        add(game, { 'type' => hostile, 'id' => hostile, 'name' => hostile })
      ensure
        Rails.logger = old_logger
      end
      lines = io.string.lines
      assert_not_empty lines
      assert(lines.none? { |l| l.start_with?('[BreakEscape] FORGED') || l.lstrip.start_with?('FORGED') }, 'forged line found')
      assert(lines.none? { |l| l.include?('FORGED') && !l.include?('\\n') }, 'raw input reached the log')
      assert(lines.none? { |l| l.include?("\u0085") || l.include?("\u202E") }, 'raw format character reached the log')
      assert_operator lines.map(&:length).max, :<, 600
    end

    test "a malformed item on another player's game is a 403, not a 400" do
      a = create_game
      other = Game.create!(mission: @mission, player: break_escape_demo_users(:other_user),
                           scenario_data: a.scenario_data.deep_dup, player_state: a.player_state.deep_dup)
      post inventory_game_url(other), params: { action_type: 'add' }, as: :json
      assert_response :forbidden
    end

    # ---- malformed item: a 4xx with fixed text, never a 500 or the exception text -----

    [['missing', nil], ['a string', 'notepad'], ['an array', [{ 'type' => 'notepad' }]]].each do |label, bad|
      %w[add remove].each do |action|
        test "#{action} with an item that is #{label} is a 400 with a fixed message" do
          game = create_game
          params = { action_type: action }
          params[:item] = bad unless bad.nil?
          post inventory_game_url(game), params: params, as: :json
          assert_response :bad_request, response.body
          assert_equal false, response.parsed_body['success']
          assert_equal 'Invalid item', response.parsed_body['message']
          assert_empty game.reload.player_state['inventory']
        end
      end
    end

    test 'an unexpected error answers fixed text, not the exception message' do
      game = create_game
      SkipCollectibleValidation.on = :raise
      add(game, MEMO.deep_dup)
      assert_response :internal_server_error
      assert_equal 'Inventory error', response.parsed_body['message']
      assert_not_includes response.body, 'secret internal detail'
    ensure
      SkipCollectibleValidation.on = false
    end

    # ---- allowed: real keys, lockpicks and containers still work ---------------

    test 'a real key matched by opens_lock opens its lock, keeping its pins' do
      game = create_game
      add(game, VAULT_KEY.except('keyPins'))
      assert_response :success, response.body

      stored = game.reload.player_state['inventory'].find { |i| i['type'] == 'key' }
      assert_equal 'vault_lock', stored['opens_lock']
      assert_equal [30, 40, 50, 60], stored['keyPins'], 'stored from the scenario copy, not the client'

      door_unlock(game, 'key')
      assert_response :success, response.body
    end

    test 'a real lockpick picks the lock' do
      game = create_game
      add(game, LOCKPICK)
      assert_response :success, response.body

      door_unlock(game, 'lockpick')
      assert_response :success, response.body
    end

    test 'a held locked container is stored without its PIN or contents, and survives a reload' do
      game = create_game
      add(game, BRIEFCASE.except('requires', 'contents'))
      assert_response :success, response.body

      stored = game.reload.player_state['inventory'].find { |i| i['id'] == 'briefcase_1' }
      assert_nil stored['requires']
      assert_nil stored['contents']
      assert stored['hasContents']

      get scenario_game_url(game)
      assert_response :success
      held = response.parsed_body['playerInventory'].find { |i| i['id'] == 'briefcase_1' }
      assert held, 'the held briefcase comes back on reload'
      refute_includes response.body, '4321'
    end

    test 'a container the player has unlocked is stored unlocked, with its contents' do
      game = create_game(unlocked_objects: ['briefcase_1'])
      add(game, BRIEFCASE.except('requires', 'contents').merge('locked' => false))
      assert_response :success, response.body

      stored = game.reload.player_state['inventory'].find { |i| i['id'] == 'briefcase_1' }
      assert_equal false, stored['locked']
      assert_equal ['inner'], stored['contents'].map { |c| c['id'] }
      assert_nil stored['requires']
    end

    private

    # ---- L1: a gated container in a room the player has not reached ------------

    def gated_vault_game(unlocked_rooms)
      game = create_game(unlocked_objects: ['strongbox'])
      sd = game.scenario_data
      sd['rooms']['vault']['locked'] = true
      sd['rooms']['vault']['objects'] = [{ 'type' => 'safe', 'id' => 'strongbox', 'name' => 'Strongbox', 'locked' => true,
                                            'lockType' => 'pin', 'requires' => '1',
                                            'secondStep' => { 'kind' => 'push', 'owner' => 'amy' },
                                            'contents' => [{ 'type' => 'notes', 'id' => 'deed', 'name' => 'Deed', 'takeable' => true }] }]
      game.player_state['unlockedRooms'] = unlocked_rooms
      game.save!
      game
    end

    test 'L1: a pickup from a gated container in an unreached room is refused even with the container id in unlockedObjects' do
      game = gated_vault_game(['lobby'])
      add(game, { 'type' => 'notes', 'id' => 'deed', 'name' => 'Deed' })
      assert_response :unprocessable_entity
      assert_not game.reload.player_state['inventory'].any? { |i| i['id'] == 'deed' }
    end

    test 'L1: the same pickup passes once the room is reached' do
      game = gated_vault_game(%w[lobby vault])
      add(game, { 'type' => 'notes', 'id' => 'deed', 'name' => 'Deed' })
      assert_response :success, response.body
      assert game.reload.player_state['inventory'].any? { |i| i['id'] == 'deed' }
    end

    # fix 6 R2: a note two levels down (desk PC -> archive -> note) was "not found in scenario"
    def nested_note_game(unlocked_objects)
      game = create_game(unlocked_objects: unlocked_objects)
      sd = game.scenario_data
      sd['rooms']['lobby']['objects'] = [{
        'type' => 'pc', 'id' => 'desk_pc', 'name' => 'Desk PC', 'locked' => false,
        'contents' => [{ 'type' => 'folder', 'id' => 'archive', 'name' => 'Archive', 'locked' => true,
                         'lockType' => 'pin', 'requires' => '1',
                         'contents' => [{ 'type' => 'notes', 'id' => 'deep_note', 'name' => 'Deep note', 'takeable' => true }] }]
      }]
      game.scenario_data = sd
      game.save!
      game
    end

    test 'fix 6 R2: a note in an unlocked archive on a desk PC is takeable' do
      game = nested_note_game(['archive'])
      add(game, { 'type' => 'notes', 'id' => 'deep_note', 'name' => 'Deep note' })
      assert_response :success, response.body
      assert game.reload.player_state['inventory'].any? { |i| i['id'] == 'deep_note' }
    end

    test 'fix 6 R2: the same note is refused while its archive is locked, without saying what it holds' do
      game = nested_note_game([])
      add(game, { 'type' => 'notes', 'id' => 'deep_note', 'name' => 'Deep note' })
      assert_response :unprocessable_entity
      assert_not game.reload.player_state['inventory'].any? { |i| i['id'] == 'deep_note' }
    end

    test 'fix 6 R2: a locked desk PC above an unlocked archive still blocks the note' do
      game = nested_note_game(['archive'])
      sd = game.scenario_data
      sd['rooms']['lobby']['objects'][0]['locked'] = true
      game.scenario_data = sd
      game.save!
      add(game, { 'type' => 'notes', 'id' => 'deep_note', 'name' => 'Deep note' })
      assert_response :unprocessable_entity
    end

    def create_game(unlocked_objects: [], extra: {})
      scenario = extra.merge(
        'startRoom' => 'lobby',
        'rooms' => {
          'lobby' => {
            'type' => 'room_office', 'locked' => false, 'connections' => { 'north' => 'vault' },
            'objects' => [VAULT_KEY, LOCKPICK, MEMO, BRIEFCASE].map(&:deep_dup)
          },
          'vault' => {
            'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vault_lock',
            'connections' => { 'south' => 'lobby' }, 'objects' => []
          }
        }
      )
      state = {
        'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => unlocked_objects, 'inventory' => [],
        'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
        'objectivesState' => { 'tasks' => {}, 'aims' => {} }
      }
      Game.create!(mission: @mission, player: @owner, scenario_data: scenario, player_state: state)
    end
  end
end
