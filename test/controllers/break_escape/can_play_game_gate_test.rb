require 'test_helper'

# BreakEscape.configuration.can_play_game at the HTTP boundary: the real routes, filters and Pundit.
# A refusal is the engine's Pundit refusal (HTML redirect with an alert, JSON 403), never a 500, and
# new_session refused changes nothing. Unset or allowing, every route behaves as before.
module BreakEscape
  class CanPlayGameGateTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @saved = BreakEscape.configuration.can_play_game
      @saved_page_path = BreakEscape.configuration.game_page_path
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user) # current_player in standalone
      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @game = Game.create!(mission: @mission, player: @owner, scenario_data: scenario_data,
                           player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
                                           'inventory' => [], 'unlockedObjects' => [] })
      @calls = []
    end

    teardown do
      BreakEscape.configuration.can_play_game = @saved
      BreakEscape.configuration.game_page_path = @saved_page_path
    end

    def scenario_data
      { 'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {},
                                  'objects' => [], 'npcs' => [] } } }
    end

    def hook(answer)
      BreakEscape.configuration.can_play_game = lambda do |user, game|
        @calls << [user, game]
        answer
      end
    end

    def acting_as(player)
      GamesController.define_method(:current_player) { player }
      yield
    ensure
      GamesController.remove_method(:current_player)
    end

    # A representative sample of the JSON game routes, reads and writes, over the main families
    def json_routes
      [
        [:get,  scenario_game_url(@game)],      # the bootstrap
        [:get,  scenario_map_game_url(@game)],
        [:get,  room_game_url(@game, room_id: 'lobby')],
        [:get,  objectives_game_url(@game)],
        [:get,  keyring_game_url(@game)],
        [:get,  vm_panel_game_url(@game)],
        [:put,  sync_state_game_url(@game), { currentRoom: 'lobby' }],
        [:post, unlock_game_url(@game), { targetType: 'door', targetId: 'x', attempt: '1', method: 'pin' }],
        [:post, inventory_game_url(@game), { action_type: 'add', item: { type: 'note', id: 'n1' } }],
        [:post, update_room_game_url(@game), { roomId: 'lobby' }],
        [:post, complete_task_game_url(@game, task_id: 't1')],
        [:post, flags_game_url(@game), { flag: 'flag{x}' }],
        [:post, reset_game_url(@game)],
        [:post, doom_tick_game_url(@game)],
        [:post, deduction_fact_game_url(@game), { via: 'x', id: 'y' }],
        [:post, helpdesk_request_game_url(@game), {}],
        [:post, network_plant_game_url(@game), {}],
        [:post, wear_game_url(@game), {}]
      ]
    end

    def hit(verb, url, params = {})
      public_send(verb, url, params: params, as: :json)
    end

    # ---- hook refuses -----------------------------------------------------------------------

    test 'refusing: the game page redirects with the not-authorised alert' do
      hook(false)
      get game_url(@game)
      assert_response :redirect
      assert_match(/not authorized/i, flash[:alert].to_s)
    end

    test 'refusing: every sampled JSON game route is a 403' do
      hook(false)
      json_routes.each do |verb, url, params|
        hit(verb, url, params || {})
        assert_response :forbidden, "#{verb.upcase} #{url}"
        assert_equal 'Not authorized', JSON.parse(response.body)['error'], "#{verb.upcase} #{url}"
      end
    end

    test 'refusing: sync_state saves nothing' do
      hook(false)
      before = @game.reload.player_state
      put sync_state_game_url(@game), params: { currentRoom: 'lobby', notes: [{ id: 'n' }] }, as: :json
      assert_response :forbidden
      assert_equal before, @game.reload.player_state
    end

    test 'refusing: new_session creates no game and leaves the old one in progress' do
      hook(false)
      assert_no_difference 'Game.count' do
        post new_session_game_url(@game), as: :json
      end
      assert_response :forbidden
      assert_equal 'in_progress', @game.reload.status
    end

    test 'refusing: an admin is refused too unless the hook lets them through' do
      admin = DemoUser.create!(handle: 'cpg_http_admin', role: 'admin')
      hook(false)
      acting_as(admin) { get scenario_game_url(@game), as: :json }
      assert_response :forbidden

      BreakEscape.configuration.can_play_game = ->(user, _game) { user.admin? }
      acting_as(admin) { get scenario_game_url(@game), as: :json }
      assert_response :success
      get scenario_game_url(@game), as: :json # the owner
      assert_response :forbidden
    end

    test 'the hook receives the current player and the game' do
      hook(true)
      get scenario_game_url(@game), as: :json
      assert_response :success
      assert_equal [[@owner, @game]], @calls
    end

    test 'refusing: the picker ignores the game, and its save goes to the plain game path' do
      BreakEscape.configuration.game_page_path = ->(game) { "/host/play/#{game.id}" }
      params = { game_id: @game.id, player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'A' } }

      hook(true)
      patch configuration_url, params: params
      assert_redirected_to "/host/play/#{@game.id}"

      hook(false)
      get configuration_url(game_id: @game.id)
      assert_response :success
      patch configuration_url, params: params
      assert_redirected_to game_path(@game.id)
    end

    # ---- hook allows, or is unset -------------------------------------------------------------

    [[:unset, nil], [:allowing, true]].each do |label, answer|
      test "#{label}: the game page, bootstrap and sync work" do
        answer.nil? ? BreakEscape.configuration.can_play_game = nil : hook(answer)
        get game_url(@game)
        assert_response :success
        get scenario_game_url(@game), as: :json
        assert_response :success
        put sync_state_game_url(@game), params: { currentRoom: 'lobby' }, as: :json
        assert_response :success
      end

      test "#{label}: no sampled JSON route is refused" do
        answer.nil? ? BreakEscape.configuration.can_play_game = nil : hook(answer)
        json_routes.each do |verb, url, params|
          hit(verb, url, params || {})
          assert_not_equal 403, response.status, "#{verb.upcase} #{url}"
          assert_operator response.status, :<, 500, "#{verb.upcase} #{url}"
        end
      end

      test "#{label}: new_session creates a game" do
        answer.nil? ? BreakEscape.configuration.can_play_game = nil : hook(answer)
        assert_difference 'Game.count', 1 do
          post new_session_game_url(@game), as: :json
        end
        assert_response :success
        assert_equal 'abandoned', @game.reload.status
      end
    end
  end
end
