require 'test_helper'
require 'minitest/mock'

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

    # Routes that take a game id, read from the engine's own route table so a new game route is
    # covered the day it is added. A route that cannot be driven here goes in UNDRIVEN with the
    # reason; none does today.
    UNDRIVEN = {}.freeze
    # Played last: they abandon or rewind the game the other routes use
    LAST = %w[reset new_session conclude_mission].freeze

    def game_id_routes
      prefix = game_path(@game).delete_suffix("/games/#{@game.id}")
      routes = Engine.routes.routes.filter_map do |route|
        spec = route.path.spec.to_s
        next unless route.defaults[:controller] == 'break_escape/games' && spec.include?('/games/:id')

        action = route.defaults[:action]
        next if UNDRIVEN.key?(action)

        path = spec.sub('(.:format)', '').sub(':id', @game.id.to_s).gsub(/[:*]\w+/, 'x')
        verb = route.verb.to_s.split('|').first.presence || 'GET'
        [verb.downcase.to_sym, prefix + path, action]
      end
      routes.sort_by { |(_, _, action)| LAST.index(action) || -1 }
    end

    # The engine's Pundit refusal (a JSON 403 with this body), told apart from an action's own 403
    # (mfa_phone answers 403 "no such phone" to an allowed caller without a held phone)
    def pundit_refusal?
      response.status == 403 && (JSON.parse(response.body)['error'] rescue nil) == 'Not authorized'
    end

    def walk_game_id_routes(json: true)
      game_id_routes.each do |verb, path, action|
        @game.reload
        if action == 'show' && !json
          public_send(verb, path)
        else
          public_send(verb, path, params: {}, as: :json)
        end
        yield verb, path, action
      end
    end

    # A hook of the kind a host writes: it reads the game's mission, status and player, and its
    # slot. The dummy app has no game_slot_id column, so the slot is read through the association
    # when the host defines it and through the attribute otherwise (which raises on a row that
    # did not load the column, as on the old narrow sync row).
    def reading_hook(errors)
      BreakEscape.configuration.can_play_game = lambda do |_user, game|
        game.respond_to?(:game_slot) ? game.game_slot : game.mission_id
        game.mission.name.present? && game.status.present? && game.player.present?
      rescue StandardError => e
        errors << e.class.name
        raise
      end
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

    test 'refusing: every route that takes a game id refuses (403 or redirect), never 2xx or 5xx' do
      hook(false)
      routes = game_id_routes
      assert_operator routes.size, :>=, 60, 'the route walk found too few game routes'
      walk_game_id_routes(json: false) do |verb, path, action|
        label = "#{verb.upcase} #{path} (#{action})"
        if action == 'show'
          assert_response :redirect, label
        else
          assert pundit_refusal?, "#{label}: #{response.status} #{response.body.to_s[0, 120]}"
        end
      end
      assert_equal 'in_progress', @game.reload.status
    end

    test 'refusing: a refused caller causes no format-upgrade write' do
      upgrades = 0
      real_find = Game.method(:find)
      counting_find = lambda do |*args|
        real_find.call(*args).tap { |g| g.define_singleton_method(:ensure_current_format!) { upgrades += 1 } }
      end
      Game.stub(:find, counting_find) do
        hook(false)
        get scenario_game_url(@game), as: :json
        assert_response :forbidden
        assert_equal 0, upgrades, 'the format upgrade ran for a refused caller'

        hook(true)
        get scenario_game_url(@game), as: :json
        assert_response :success
        assert_equal 1, upgrades, 'the format upgrade still runs for an allowed caller'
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

    # ---- a hook that reads the game (R1 B1) ------------------------------------------------

    # sync_state and doom_tick load a narrow row; a hook that reads the game's keys must still be
    # able to (it once raised MissingAttributeError there and refused every sync)
    test 'a hook reading mission, status, player and slot allows sync_state, doom_tick and the rest' do
      errors = []
      reading_hook(errors)
      put sync_state_game_url(@game), params: { currentRoom: 'lobby' }, as: :json
      assert_response :success
      post doom_tick_game_url(@game), as: :json # 404: this game has no doom bar, but it got past the policy
      assert_includes [200, 204, 404], response.status
      refute pundit_refusal?
      json_routes.each do |verb, url, params|
        hit(verb, url, params || {})
        assert_not_equal 403, response.status, "#{verb.upcase} #{url}"
      end
      walk_game_id_routes do |verb, path, action|
        refute pundit_refusal?, "#{verb.upcase} #{path} (#{action})"
      end
      assert_empty errors
    end

    # The R1 probe, kept: a hook reading mission_id on the bootstrap, sync and doom tick
    test 'probe: a hook reading mission_id answers the bootstrap, sync and doom tick' do
      errors = []
      full_rows = []
      BreakEscape.configuration.can_play_game = lambda do |_u, g|
        full_rows << g.has_attribute?(:scenario_data)
        g.mission_id.present?
      rescue StandardError => e
        errors << e.class.name
        raise
      end
      get scenario_game_url(@game), as: :json
      assert_response :success
      put sync_state_game_url(@game), params: { currentRoom: 'lobby' }, as: :json
      assert_response :success
      post doom_tick_game_url(@game), as: :json # 404: this game has no doom bar, but it got past the policy
      assert_includes [200, 204, 404], response.status
      refute pundit_refusal?
      assert_empty errors
      # Answered on the narrow row itself, not on the full-row retry
      assert_equal [true, false, false], full_rows
    end

    test 'a hook reading a column outside the narrow sync row is asked again with the full game' do
      seen = []
      BreakEscape.configuration.can_play_game = lambda do |_u, g|
        seen << g.scenario_data['startRoom']
        true
      end
      warnings = []
      Rails.logger.stub(:warn, ->(msg = nil, &blk) { warnings << (msg || blk&.call).to_s }) do
        3.times do
          put sync_state_game_url(@game), params: { currentRoom: 'lobby' }, as: :json
          assert_response :success
        end
      end
      assert_equal %w[lobby lobby lobby], seen
      narrow = warnings.grep(/can_play_game read scenario_data/)
      assert_operator narrow.size, :<=, 1, 'the narrow-row warning is logged at most once per hook and column'
    end

    # The host's real path: break_escape_games.game_slot_id and a game.game_slot read on the narrow
    # row. The dummy schema has no such column, so the test adds one inside its own transaction
    # (Postgres DDL is transactional) and drops it again before the rollback; game_slot is a
    # temporary reader that loads the slot row (a mission row stands in for it) through that column.
    test 'a hook reading game.game_slot through a real game_slot_id column works on the narrow row' do
      conn = Game.connection
      slot_row = break_escape_missions(:ceo_exfil)
      conn.execute('ALTER TABLE break_escape_games ADD COLUMN game_slot_id bigint')
      Game.reset_column_information
      Game.where(id: @game.id).update_all(game_slot_id: slot_row.id)
      Game.define_method(:game_slot) { Mission.find_by(id: game_slot_id) }

      read = []
      BreakEscape.configuration.can_play_game = lambda do |_u, g|
        read << [g.has_attribute?(:scenario_data), g.has_attribute?(:game_slot_id), g.game_slot&.id]
        g.game_slot.present?
      end
      put sync_state_game_url(@game), params: { currentRoom: 'lobby' }, as: :json
      assert_response :success
      post doom_tick_game_url(@game), as: :json
      refute pundit_refusal?
      # Both narrow rows (no scenario_data) carried game_slot_id, read without the full-row retry
      assert_equal [[false, true, slot_row.id], [false, true, slot_row.id]], read
    ensure
      Game.remove_method(:game_slot) if Game.method_defined?(:game_slot, false)
      conn&.execute('ALTER TABLE break_escape_games DROP COLUMN IF EXISTS game_slot_id')
      Game.reset_column_information
    end

    test 'the narrow sync row carries game_slot_id when the host has the column' do
      Game.stub(:column_names, Game.column_names + ['game_slot_id']) do
        assert_includes GamesController.new.send(:sync_state_columns), :game_slot_id
      end
      plain = GamesController.new
      refute_includes plain.send(:sync_state_columns), :game_slot_id
      %i[mission_id status player_type player_id].each { |c| assert_includes plain.send(:sync_state_columns), c }
    end

    test 'a hook that raises refuses and is logged at error level' do
      BreakEscape.configuration.can_play_game = ->(_u, _g) { raise 'host down' }
      logged = []
      Rails.logger.stub(:error, ->(msg = nil, &blk) { logged << (msg || blk&.call).to_s }) do
        put sync_state_game_url(@game), params: { currentRoom: 'lobby' }, as: :json
      end
      assert_response :forbidden
      assert(logged.any? { |m| m.match?(/can_play_game hook failed.*host down/) }, logged.inspect)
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

      test "#{label}: no route that takes a game id is refused" do
        answer.nil? ? BreakEscape.configuration.can_play_game = nil : hook(answer)
        # verify_authorized for this walk: an action that answers without authorising raises,
        # so a new route that forgets authorize fails here even though set_game's gate hides it
        GamesController.after_action :verify_authorized
        walk_game_id_routes do |verb, path, action|
          label = "#{verb.upcase} #{path} (#{action})"
          refute pundit_refusal?, label
          assert_operator response.status, :<, 500, "#{label}: #{response.body.to_s[0, 200]}"
        end
      ensure
        GamesController.skip_after_action :verify_authorized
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
