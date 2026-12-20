require 'test_helper'
require_relative '../../support/network_model_scenario'

# Owner card 6 (6 Dec 2026): POST /games/:id/inventory refuses a body over
# INVENTORY_MAX_BODY_BYTES before parsing, and every request value echoed in an
# answer is cut to 40 characters. A player may hold well over 100 items.
module BreakEscape
  class InventorySizeCapTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    NOTE_TEXT = ('Meeting notes: the server room code was changed after the audit, ask facilities. ' * 8).freeze
    NOTE = { 'type' => 'notes', 'id' => 'memo', 'name' => 'Memo', 'text' => NOTE_TEXT, 'readable' => true,
             'observations' => NOTE_TEXT, 'takeable' => true }.freeze
    CAP = BreakEscape::GamesController::INVENTORY_MAX_BODY_BYTES

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)
    end

    def add(game, item, extra = {})
      post inventory_game_url(game), params: { action_type: 'add', item: item }.merge(extra), as: :json
    end

    test 'the 151st add succeeds with 150 items held' do
      held = Array.new(150) { |i| { 'type' => 'notes', 'id' => "held_#{i}", 'name' => "Held #{i}", 'text' => NOTE_TEXT, 'takeable' => true } }
      game = create_game(inventory: held)

      add(game, NOTE)
      assert_response :success, response.body
      assert_equal 151, game.reload.player_state['inventory'].length
    end

    test 'an oversize body is refused with 413 and nothing is written' do
      game = create_game
      before = game.reload.player_state.deep_dup
      add(game, NOTE.merge('text' => 'x' * (CAP + 10)))
      assert_response :payload_too_large
      body = JSON.parse(response.body)
      assert_equal false, body['success']
      assert_equal 'Request too large', body['message']
      assert_equal before, game.reload.player_state
    end

    test 'a body just under the cap is parsed and judged on its content' do
      game = create_game
      add(game, NOTE.merge('text' => 'x' * (CAP - 2048)))
      assert_response :success, response.body
    end

    test 'a body of exactly the cap is judged on its content and one byte more is refused' do
      game = create_game
      base = { action_type: 'add', item: NOTE.merge('text' => '') }
      pad = CAP - base.to_json.bytesize
      post inventory_game_url(game), params: { action_type: 'add', item: NOTE.merge('text' => 'x' * pad) }, as: :json
      assert_equal CAP, request.content_length.to_i
      assert_response :success, response.body
      post inventory_game_url(game), params: { action_type: 'add', item: NOTE.merge('text' => 'x' * (pad + 1)) }, as: :json
      assert_equal CAP + 1, request.content_length.to_i
      assert_response :payload_too_large
    end

    test 'an oversize remove and update_saved_cards are refused too' do
      game = create_game(inventory: [{ 'type' => 'notes', 'id' => 'memo', 'name' => 'Memo' }])
      post inventory_game_url(game), params: { action_type: 'remove', item: { 'id' => 'memo', 'pad' => 'y' * CAP } }, as: :json
      assert_response :payload_too_large
      assert_equal 1, game.reload.player_state['inventory'].length
      post inventory_game_url(game), params: { action_type: 'update_saved_cards', saved_cards: ['z' * CAP] }, as: :json
      assert_response :payload_too_large
    end

    def answer_message
      JSON.parse(response.body)['message']
    end

    # 80 characters in, 39 of them and an ellipsis out: 40 in all.
    def cut(prefix, char = 'a')
      "#{prefix}#{char * 39}\u2026"
    end

    test 'an echoed item type is cut to 40 characters with an ellipsis' do
      game = create_game
      add(game, { 'type' => 'q' * 500, 'name' => 'n' * 500 })
      assert_response :unprocessable_entity
      assert_equal cut('Item not found in scenario: ', 'q'), answer_message
    end

    test 'a 40 character value is echoed whole and a 41 character one is cut' do
      controller = BreakEscape::GamesController.new
      assert_equal 'a' * 40, controller.send(:echo_cut, 'a' * 40)
      assert_equal "#{'a' * 39}\u2026", controller.send(:echo_cut, 'a' * 41)
      assert_equal '', controller.send(:echo_cut, nil)
      assert_equal 'short', controller.send(:echo_cut, :short)
    end

    test 'a 100,000 character type on the share path returns a short message' do
      game = create_game
      add(game, { 'type' => 'Q' * 100_000 }, source_resource_id: 'nope')
      assert_response :unprocessable_entity
      assert_equal cut('Item not found in scenario: ', 'Q'), answer_message
    end

    test 'a login PC id sent with a transfer choice is refused with the exact cut message' do
      game = create_game
      add(game, MEMO_ITEM, source_pc_id: 'p' * 300, transfer: 'x' * 300)
      assert_response :unprocessable_entity
      assert_equal cut('Not a sign-in PC: ', 'p'), answer_message
    end

    # Each echoing message of validate_item_collectible, reached through the route.
    test 'the room, container and NPC refusals cut what they echo' do
      vault = { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => '1', 'connections' => {},
                'objects' => [{ 'id' => 'vault_note', 'type' => 'notes', 'name' => 'Vault note', 'takeable' => true, 'text' => 'x' }] }
            game = create_game(rooms: { ('r' * 80) => vault }, extra_objects: [
                           { 'id' => 'plain', 'type' => 'notes', 'name' => 'n' * 80, 'takeable' => false },
                           { 'id' => 'c' * 80, 'type' => 'safe', 'name' => 'Safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
                             'contents' => [{ 'id' => 'inner', 'type' => 'notes', 'name' => 'Inner', 'takeable' => true, 'text' => 'x' }] }
                         ],
                         npcs: [{ 'id' => 'z' * 80, 'displayName' => 'Zed', 'npcType' => 'person', 'position' => { 'x' => 2, 'y' => 2 },
                                  'itemsHeld' => [{ 'type' => 'notes', 'id' => 'held_note', 'name' => 'Held note', 'takeable' => true, 'text' => 'x',
                                                   # a closed gate: the unmet NPC is not repaired (Gap B) and the refusal stands
                                                   'giveRequires' => { 'holding' => 'never_held' } }] }])
      # An NPC route room counts as reached (no invented-id answer) but is not in unlockedRooms.
      game.update!(player_state: game.player_state.merge('npcRouteRooms' => ['r' * 80]))
      add(game, { 'type' => 'notes', 'id' => 'plain', 'name' => 'n' * 80 })
      assert_equal cut('Item is not takeable: ', 'n'), answer_message
      add(game, { 'type' => 'notes', 'id' => 'inner', 'name' => 'Inner' })
      # fix 9: an item in a locked container is refused as an invented id (the id echoed is the type)
      assert_equal 'Item not found in scenario: notes', answer_message
      add(game, { 'type' => 'notes', 'id' => 'held_note', 'name' => 'Held note' })
      assert_equal cut('NPC not encountered: ', 'z'), answer_message
      add(game, { 'type' => 'notes', 'id' => 'vault_note', 'name' => 'Vault note' })
      assert_equal cut('Room not unlocked: ', 'r'), answer_message
    end

    # The sign-in PC refusals of validate_login_item_collectible and the share refusals of
    # resource_item_for_add, through the network fixture.
    test 'the sign-in PC and share refusals cut what they echo' do
      data = NetworkModelScenario.scenario
      data['rooms']['desk_room']['objects'] << {
        'id' => 'd' * 80, 'type' => 'pc', 'name' => 'Long PC', 'host' => 'HB-LONG-01', 'network' => 'office_lan',
        'locked' => true, 'lockType' => 'login', 'access' => { 'roles' => ['staff'] }, 'owner' => 'sam',
        'contents' => [
          { 'id' => 'long_plain', 'type' => 'text_file', 'name' => 'n' * 80, 'takeable' => false, 'text' => 'x' },
          { 'id' => 'long_ok', 'type' => 'text_file', 'name' => 'ok.txt', 'takeable' => true, 'text' => 'x' },
          { 'id' => 'b' * 80, 'type' => 'safe', 'name' => 'Box', 'locked' => true, 'lockType' => 'pin', 'requires' => '1',
            'contents' => [{ 'id' => 'long_in', 'type' => 'text_file', 'name' => 'in.txt', 'takeable' => true, 'text' => 'x' }] }
        ]
      }
      data['accountProfiles'] = (data['accountProfiles'] || {}).merge(
        'finance_only' => { 'for' => { 'roles' => ['finance'] },
                            'contents' => [{ 'id' => 'fin_note', 'type' => 'u' * 80, 'name' => 'Fin note', 'takeable' => true, 'text' => 'x' }] }
      )
      data['resources']['scanned_inbox']['contents'] << { 'id' => 'share_plain', 'type' => 'text_file', 'name' => 'm' * 80,
                                                          'takeable' => false, 'text' => 'x' }
      data['resources']['scanned_inbox']['contents'] << { 'id' => 'e' * 80, 'type' => 'safe', 'name' => 'Share safe', 'locked' => true,
                                                          'lockType' => 'pin', 'requires' => '1',
                                                          'contents' => [{ 'id' => 'share_in', 'type' => 'text_file', 'name' => 'in.txt',
                                                                           'takeable' => true, 'text' => 'x' }] }
      @game = create_access_game(
        mission: @mission, player: @owner, scenario: data,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => NetworkRequests::OPEN_ROOMS.dup, 'encounteredNPCs' => %w[sam lena ian] }
      )
      long_pc = 'd' * 80
      net_add = lambda do |type, id, name, **opts|
        post "/break_escape/games/#{@game.id}/inventory",
             params: { action_type: 'add', item: { type: type, id: id, name: name } }.merge(opts), as: :json
      end

      net_add.call('text_file', 'long_ok', 'ok.txt', source_pc_id: long_pc)
      assert_equal cut('Not signed in: ', 'd'), answer_message

      post "/break_escape/games/#{@game.id}/login", params: { pc_id: long_pc, username: 'sokafor', password: NetworkModelScenario::SAM_PASSWORD }, as: :json
      assert_response :success, response.body

      net_add.call('t' * 500, 'no_such_id', 'nothing', source_pc_id: long_pc)
      assert_equal cut('Item not found on this PC: ', 't'), answer_message
      net_add.call('text_file', 'long_plain', 'n' * 80, source_pc_id: long_pc)
      assert_equal cut('Item is not takeable: ', 'n'), answer_message
      net_add.call('text_file', 'long_in', 'in.txt', source_pc_id: long_pc)
      # fix 10: an item in a closed folder, and another account's item, answer as an invented id
      assert_equal 'Item not found on this PC: text_file', answer_message
      # fix 10: status and body match an invented id on the same path, for an item in a closed
      # folder and for a profile item of another account
      net_add.call('text_file', 'no_such_item', 'nothing', source_pc_id: long_pc)
      invented_pc = [response.status, response.body]
      net_add.call('text_file', 'long_in', 'in.txt', source_pc_id: long_pc)
      assert_equal invented_pc, [response.status, response.body], 'closed folder item'
      net_add.call('text_file', 'fin_note', 'Fin note', source_pc_id: long_pc)
      assert_equal invented_pc, [response.status, response.body], 'other account item, type as the client sends it'
      net_add.call('u' * 80, 'fin_note', 'Fin note', source_pc_id: long_pc)
      assert_equal cut('Item not found on this PC: ', 'u'), answer_message
      assert_equal invented_pc.first, response.status, 'other account item'
      net_add.call('text_file', 'long_ok', 'ok.txt', source_pc_id: long_pc, transfer: 'x' * 300)
      assert_equal cut('Invalid transfer: ', 'x'), answer_message

      net_add.call('text_file', 'inbox_letter', NetworkModelScenario::INBOX_LETTER_NAME, source_resource_id: 'scanned_inbox')
      assert_response :success, response.body
      net_add.call('t' * 500, 'x', 'x', source_resource_id: 'scanned_inbox')
      assert_equal cut('Item not found in scenario: ', 't'), answer_message
      net_add.call('text_file', 'share_plain', 'm' * 80, source_resource_id: 'scanned_inbox')
      assert_equal cut('Item is not takeable: ', 'm'), answer_message
      net_add.call('text_file', 'share_in', 'in.txt', source_resource_id: 'scanned_inbox')
      assert_equal 'Item not found in scenario: text_file', answer_message
      closed_share = [response.status, response.body]
      net_add.call('text_file', 'no_such_item', 'nothing', source_resource_id: 'scanned_inbox')
      assert_equal [response.status, response.body], closed_share, 'closed share folder item matches an invented id'
      net_add.call('text_file', 'inbox_letter', NetworkModelScenario::INBOX_LETTER_NAME, source_resource_id: 'scanned_inbox', transfer: 'x' * 300)
      assert_equal cut('Invalid transfer: ', 'x'), answer_message
    end

    # GET /container echoes the id it was asked for; a 300 character id comes back cut.
    test 'GET container cuts the id it echoes in not-found and not-unlocked answers' do
      game = create_game(extra_objects: [
                           { 'id' => 'c' * 80, 'type' => 'safe', 'name' => 'Safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
                             'contents' => [{ 'id' => 'inner', 'type' => 'notes', 'name' => 'Inner', 'takeable' => true, 'text' => 'x' }] }
                           ])
      get "/break_escape/games/#{game.id}/container/#{'k' * 300}", as: :json
      assert_response :not_found
      assert_equal cut('Container not found: ', 'k'), JSON.parse(response.body)['error']
      get "/break_escape/games/#{game.id}/container/#{'c' * 80}", as: :json
      assert_response :forbidden
      assert_equal cut('Container not unlocked: ', 'c'), JSON.parse(response.body)['error']
    end

    test 'hostile input is refused or truncated and nothing is stored' do
      game = create_game
      hostile = [
        { 'type' => '<script>alert(1)</script>' * 20, 'name' => "x\u0000y" * 50 },
        { 'type' => ['a' * 100], 'name' => { 'k' => 'v' } },
        { 'type' => "line1\r\nSet-Cookie: a=b" + ('z' * 200) },
        { 'type' => '😀' * 200 },
        { 'type' => "'; DROP TABLE games;--" + ('s' * 200) }
      ]
      hostile.each do |item|
        add(game, item)
        assert_includes [400, 422], response.status, "#{item.inspect[0, 60]} gave #{response.status}"
        message = answer_message.to_s
        assert_operator message.length, :<=, 'Item not found in scenario: '.length + 40
        assert_equal 'application/json', response.media_type
      end
      add(game, 'just a string')
      assert_response :bad_request
      assert_equal [], game.reload.player_state['inventory']
    end

    test 'harvest_credentials answers an unknown PC id with the id cut like every other echo' do
      game = create_game
      post harvest_credentials_game_url(game), params: { pc_id: 'q' * 40 }, as: :json
      assert_response :not_found
      assert_equal "Container not found: #{'q' * 40}", JSON.parse(response.body)['error']
    end

    MEMO_ITEM = { 'type' => 'notes', 'id' => 'memo', 'name' => 'Memo', 'text' => 'Hello', 'takeable' => true }.freeze

    def create_game(inventory: [], extra_objects: [], npcs: [], rooms: {})
      scenario = {
        'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {},
                                  'objects' => [NOTE.deep_dup, MEMO_ITEM.deep_dup] + extra_objects, 'npcs' => npcs } }.merge(rooms)
      }
      state = {
        'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => inventory,
        'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
        'objectivesState' => { 'tasks' => {}, 'aims' => {} }
      }
      Game.create!(mission: @mission, player: @owner, scenario_data: scenario, player_state: state)
    end
  end
end
