require 'test_helper'

# The host's alias route for the game page (Hacktivity: /hacktivities/:event_id/play/mission/:id).
# A game outside the route's event is a 404 for every caller, as an unknown game id is, and that
# answer comes before authorisation (5de5503c1a had set_game authorise first, so a wrong event
# redirected instead; Hacktivity mission_page_alias_test.rb "an unknown game or event is a 404").
# Inside the event, and on the engine's own route, every role's access is what GamePolicy#show?
# and the host's can_play_game hook give: owner, admin and account manager in; another player,
# no player and a refusing hook redirected.
module BreakEscape
  class HostEvent404Test < ActionDispatch::IntegrationTest
    EVENT_ID = 7
    Slot = Struct.new(:event_id)

    setup do
      @saved_hook = BreakEscape.configuration.can_play_game
      BreakEscape.configuration.can_play_game = nil
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)
      @other   = break_escape_demo_users(:other_user)
      @admin   = DemoUser.create!(handle: 'host_event_admin', role: 'admin')
      @manager = DemoUser.create!(handle: 'host_event_manager', role: 'account_manager')
      [@owner, @other, @admin, @manager].each do |user|
        PlayerPreference.find_or_create_by!(player: user) do |pref|
          pref.selected_sprite = 'female_hacker_hood_v2'
          pref.in_game_name    = 'TestAgent'
        end
      end
      @game = Game.create!(mission: @mission, player: @owner, scenario_data: scenario_data,
                           player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
                                           'inventory' => [], 'unlockedObjects' => [] })
      # The dummy app has no GameSlot: stand one in for this game, as a host's association would.
      @slotted_ids = [@game.id]
      slotted = @slotted_ids
      Game.define_method(:game_slot) { slotted.include?(id) ? Slot.new(EVENT_ID) : nil }
    end

    teardown do
      Game.remove_method(:game_slot) if Game.instance_methods(false).include?(:game_slot)
      BreakEscape.configuration.can_play_game = @saved_hook
    end

    def scenario_data
      { 'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {},
                                  'objects' => [], 'npcs' => [] } } }
    end

    def acting_as(player)
      GamesController.define_method(:current_player) { player }
      yield
    ensure
      GamesController.remove_method(:current_player)
    end

    def alias_path(event, game_id = @game.id)
      "/hacktivities/#{event}/play/mission/#{game_id}"
    end

    def roles
      { owner: @owner, admin: @admin, account_manager: @manager, other_player: @other, no_player: nil }
    end

    ALLOWED = %i[owner admin account_manager].freeze

    def assert_access(role, label)
      if ALLOWED.include?(role)
        assert_response :success, label
      else
        assert_response :redirect, label
        assert_match(/not authorized/i, flash[:alert].to_s, label)
      end
    end

    # ---- a wrong event: 404 for every role, before authorisation ----------------------------

    test 'a wrong event id is a 404 for every role' do
      roles.each do |role, user|
        acting_as(user) do
          # 'break-escape' fails the route's constraint (as on Hacktivity), so routing answers the 404
          ['0', '8', '8-other-event', "#{EVENT_ID}0", 'break-escape'].each do |event|
            get alias_path(event)
            assert_response :not_found, "#{role} at event #{event}"
          end
        end
      end
    end

    # Intended, not a parsing gap: the leading digits are compared as text, and the host never
    # builds a leading zero (HACKTIVITY_INTEGRATION.md, can_play_game replies before the hook).
    test 'a leading zero is a different event: 07 is a 404 for every role, owner included' do
      roles.each do |role, user|
        acting_as(user) do
          get alias_path("0#{EVENT_ID}")
          assert_response :not_found, role.to_s
          get alias_path("0#{EVENT_ID}-break-escape")
          assert_response :not_found, "#{role} (slug)"
        end
      end
    end

    # The event check comes before the format upgrade: a wrong event never reaches it. A game stored
    # by newer code is refused with 409 by the upgrade, so a 404 shows the upgrade did not run.
    test 'a wrong event skips the format upgrade (404, not the 409 format refusal)' do
      newer = scenario_data.merge('formatVersion' => BreakEscape::FormatUpgrade.current + 1)
      @game.update_column(:scenario_data, newer)
      acting_as(@owner) do
        get alias_path(0)
        assert_response :not_found
        get alias_path(EVENT_ID)
        assert_response :conflict, 'the right event reaches the format refusal'
      end
    end

    test 'a wrong event leaves an older stored format untouched' do
      skip 'no format steps' if BreakEscape::FormatUpgrade.current.zero?
      older = scenario_data.merge('formatVersion' => BreakEscape::FormatUpgrade.current - 1)
      @game.update_column(:scenario_data, older)
      stamp = @game.reload.updated_at
      roles.each_value do |user|
        acting_as(user) { get alias_path(0) }
      end
      @game.reload
      assert_equal BreakEscape::FormatUpgrade.current - 1, @game.scenario_data['formatVersion']
      assert_equal stamp, @game.updated_at
    end

    test 'a wrong event is a 404 even when the host hook refuses' do
      calls = 0
      BreakEscape.configuration.can_play_game = ->(_user, _game) { calls += 1; false }
      roles.each do |role, user|
        acting_as(user) do
          get alias_path(0)
          assert_response :not_found, role.to_s
        end
      end
      assert_equal 0, calls, 'the hook is not asked about a game outside the route event'
    end

    test 'a game with no slot is a 404 under the alias route for every role' do
      @slotted_ids.clear
      roles.each do |role, user|
        acting_as(user) do
          get alias_path(EVENT_ID)
          assert_response :not_found, role.to_s
        end
      end
    end

    test 'an unknown game id under the alias route is a 404' do
      acting_as(@owner) do
        get alias_path(EVENT_ID, 0)
        assert_response :not_found
      end
    end

    # ---- the right event: access unchanged, per role ----------------------------------------

    test 'the right event: owner, admin and account manager in; another player and no player redirected' do
      roles.each do |role, user|
        acting_as(user) do
          get alias_path(EVENT_ID)
          assert_access(role, "#{role} at event #{EVENT_ID}")
        end
      end
    end

    test 'the right event with a slug after the id is the same event' do
      roles.each do |role, user|
        acting_as(user) do
          get alias_path("#{EVENT_ID}-break-escape")
          assert_access(role, "#{role} at event #{EVENT_ID}-break-escape")
        end
      end
    end

    test 'the right event and a refusing host hook: every role redirected, as on the engine route' do
      BreakEscape.configuration.can_play_game = ->(_user, _game) { false }
      roles.each do |role, user|
        acting_as(user) do
          get alias_path(EVENT_ID)
          assert_response :redirect, role.to_s
          assert_match(/not authorized/i, flash[:alert].to_s, role.to_s)
        end
      end
    end

    # ---- the engine's own route: unchanged (no event segment, no event check) ---------------

    test "the engine's own game route: access per role as before" do
      roles.each do |role, user|
        acting_as(user) do
          get BreakEscape::Engine.routes.url_helpers.game_path(@game)
          assert_access(role, "#{role} on the engine route")
        end
      end
    end

    test "the engine's own route ignores an event_id query string" do
      acting_as(@owner) do
        get BreakEscape::Engine.routes.url_helpers.game_path(@game, event_id: 0)
        assert_response :success
      end
      acting_as(@other) do
        get BreakEscape::Engine.routes.url_helpers.game_path(@game, event_id: 0)
        assert_response :redirect
      end
    end

    test 'a JSON game route under set_game is not given the event check' do
      acting_as(@other) do
        get BreakEscape::Engine.routes.url_helpers.scenario_game_path(@game), as: :json
        assert_response :forbidden
      end
      acting_as(@owner) do
        get BreakEscape::Engine.routes.url_helpers.scenario_game_path(@game), as: :json
        assert_response :success
      end
    end
  end
end
