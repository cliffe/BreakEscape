require 'test_helper'

# Round-2 pick 6: production sits behind nginx, whose client_max_body_size is its 1 MB default
# (owner, 2026-12-07). The inventory body cap is sized against that: under 1 MB, so the game is the
# stricter layer, and high enough for a player holding over 100 items (owner constraint).
module BreakEscape
  class InventoryBodyNginxTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    NGINX_DEFAULT_BODY_BYTES = 1024 * 1024
    CAP = GamesController::INVENTORY_MAX_BODY_BYTES
    TEXT = ('Meeting notes: the server room code was changed after the audit, ask facilities. ' * 28).freeze # about 2.3 KB

    def items(count)
      Array.new(count) { |i| { 'type' => 'notes', 'id' => "held_#{i}", 'name' => "Held #{i}", 'text' => TEXT, 'takeable' => true } }
    end

    test 'the cap is under the nginx default, so the game answers first' do
      assert_operator CAP, :<, NGINX_DEFAULT_BODY_BYTES
    end

    test 'the cap clears a whole 150-item inventory of typical items and the widest fixed body' do
      assert_operator items(150).to_json.bytesize, :<, CAP
      assert_operator items(150).to_json.bytesize * 1.25, :<, CAP, 'with margin'
      assert_operator Game::MAX_SAVED_CARDS_BYTES * 2, :<=, CAP
    end

    test 'size gate: a real post with a 150-item body (no client sends one) passes it, and one over the cap is refused' do
      mission = break_escape_missions(:ceo_exfil)
      owner = break_escape_demo_users(:test_user)
      game = create_access_game(mission: mission, player: owner,
                                scenario: { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => [], 'npcs' => [] } } },
                                player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
      post inventory_game_url(game), params: { action_type: 'add', item: { 'type' => 'nope' }, held: items(150) }, as: :json
      assert_not_equal 413, response.status
      post inventory_game_url(game), params: { action_type: 'add', item: { 'type' => 'nope' }, held: 'x' * (CAP + 1) }, as: :json
      assert_response :payload_too_large
    end
  end
end
