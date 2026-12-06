require 'test_helper'

# Owner card 6 (6 Dec 2026): POST /games/:id/inventory refuses a body over
# INVENTORY_MAX_BODY_BYTES before parsing, and every request value echoed in an
# answer is cut to 40 characters. A player may hold well over 100 items.
module BreakEscape
  class InventorySizeCapTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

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

    test 'an add with 150 items held is accepted, and its body is far under the cap' do
      held = Array.new(150) { |i| { 'type' => 'notes', 'id' => "held_#{i}", 'name' => "Held #{i}", 'text' => NOTE_TEXT, 'takeable' => true } }
      game = create_game(inventory: held)

      add(game, NOTE)
      assert_response :success, response.body
      assert_equal 151, game.reload.player_state['inventory'].length
      sent = request.content_length.to_i
      # Printed so the cap's headroom can be read from the run.
      puts "\n[inventory cap] add body #{sent} bytes (150 items held), whole-inventory JSON #{held.to_json.bytesize} bytes, cap #{CAP}"
      assert_operator sent, :<, CAP / 20
    end

    test 'a full inventory-sized body (150 items of note text) is still under the cap' do
      held = Array.new(150) { |i| { 'type' => 'notes', 'id' => "held_#{i}", 'name' => "Held #{i}", 'text' => NOTE_TEXT } }
      assert_operator({ action_type: 'add', item: NOTE, held: held }.to_json.bytesize, :<, CAP)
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

    test 'an oversize remove and update_saved_cards are refused too' do
      game = create_game(inventory: [{ 'type' => 'notes', 'id' => 'memo', 'name' => 'Memo' }])
      post inventory_game_url(game), params: { action_type: 'remove', item: { 'id' => 'memo', 'pad' => 'y' * CAP } }, as: :json
      assert_response :payload_too_large
      assert_equal 1, game.reload.player_state['inventory'].length
      post inventory_game_url(game), params: { action_type: 'update_saved_cards', saved_cards: ['z' * CAP] }, as: :json
      assert_response :payload_too_large
    end

    test 'an echoed item type is cut to 40 characters' do
      game = create_game
      add(game, { 'type' => 'q' * 500, 'name' => 'n' * 500 })
      assert_response :unprocessable_entity
      message = JSON.parse(response.body)['message']
      assert_equal "Item not found in scenario: #{'q' * 40}", message
      refute_includes message, 'q' * 41
    end

    test 'an echoed login PC id and transfer choice are cut to 40 characters' do
      game = create_game
      add(game, MEMO_ITEM, source_pc_id: 'p' * 300)
      assert_response :unprocessable_entity
      message = JSON.parse(response.body)['message']
      assert_operator message.length, :<=, 'Not a sign-in PC: '.length + 40
      refute_includes message, 'p' * 41
    end

    test 'the scenario-side echoes go through the same 40 character cut' do
      controller = BreakEscape::GamesController.new
      assert_equal 'a' * 40, controller.send(:echo_cut, 'a' * 100)
      assert_equal '', controller.send(:echo_cut, nil)
      assert_equal 'short', controller.send(:echo_cut, :short)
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
        message = JSON.parse(response.body)['message'].to_s
        assert_operator message.length, :<=, 'Item not found in scenario: '.length + 40
        assert_equal 'application/json', response.media_type
      end
      add(game, 'just a string')
      assert_response :bad_request
      assert_equal [], game.reload.player_state['inventory']
    end

    MEMO_ITEM = { 'type' => 'notes', 'id' => 'memo', 'name' => 'Memo', 'text' => 'Hello', 'takeable' => true }.freeze

    def create_game(inventory: [])
      scenario = {
        'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {},
                                  'objects' => [NOTE.deep_dup, MEMO_ITEM.deep_dup] } }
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
