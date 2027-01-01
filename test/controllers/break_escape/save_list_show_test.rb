require 'test_helper'
require 'minitest/mock'

# games#show's resume screen lists the player's other saves for the mission (Game::SaveList): each
# one's number, a line saying what it is and a <time>, nothing else from the game, and never anybody
# else's games or another mission's.
module BreakEscape
  class SaveListShowTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      # The saves below are dated 1 December 2026, and the list adds the year to a date in another year.
      travel_to Time.utc(2026, 12, 20, 12, 0, 0)
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      @pref = PlayerPreference.find_or_create_by!(player: @player) do |p|
        p.selected_sprite = 'female_hacker_hood_v2'
        p.in_game_name = 'TestAgent'
      end
      @pref.update_columns(selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent')
      @made = 0
    end

    def make_game(state: { 'unlockedRooms' => ['reception'] }, played: 0, player: @player, mission: @mission,
                  done: 0, total: 0)
      sd = { 'startRoom' => 'reception',
             'rooms' => { 'reception' => { 'type' => 'room_reception', 'connections' => {}, 'locked' => false,
                                           'objects' => [] } } }
      game = Game.create!(mission: mission, player: player, scenario_data: sd,
                          player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'] })
      @made += 1
      base = Time.utc(2026, 12, 1, 12, 0, 0)
      game.update_columns(player_state: { 'currentRoom' => 'reception', 'inventory' => [] }.merge(state),
                          created_at: base + @made.minutes, updated_at: base + played.minutes,
                          tasks_completed: done, total_tasks: total)
      game
    end

    def started(extra = {})
      { 'unlockedRooms' => %w[reception office] }.merge(extra)
    end

    def list_items
      response.body.scan(%r{<a href="([^"]*)" class="session-overlay-btn session-list-item"[^>]*>(.*?)</a>}m)
    end

    test 'the list: own saves in this mission only, in order, each with its number, line and time' do
      first = make_game(state: started('encounteredNPCs' => ['npc_secret_zz9']), played: 5, done: 4, total: 13)
      make_game(player: break_escape_demo_users(:other_user), state: started, played: 50)
      make_game(mission: break_escape_missions(:secgen_vm_lab), state: started, played: 60)
      fresh = make_game(played: 70)
      open = make_game(state: started('objectivesState' => { 'aim_secret_zz9' => {} }), played: 80, done: 2, total: 13)
      later = make_game(state: started, played: 30, total: 13)

      get game_url(open)
      assert_response :success
      items = list_items
      assert_equal [later, first, fresh].map { |g| "/games/#{g.id}?skip_resume=1" },
                   items.map { |href, _| href[%r{/games/\d+\?skip_resume=1\z}] }
      assert_equal [
        %(<span class="session-list-name" style="display:block; color:#fff;">Session #4</span>) +
          %(<span class="session-list-detail" style="display:block;">No tasks done yet, played ) +
          %(<time datetime="2026-12-01T12:30:00Z">1 Dec, 12:30 UTC</time></span>),
        %(<span class="session-list-name" style="display:block; color:#fff;">Session #1</span>) +
          %(<span class="session-list-detail" style="display:block;">4 of 13 tasks done, played ) +
          %(<time datetime="2026-12-01T12:05:00Z">1 Dec, 12:05 UTC</time></span>),
        %(<span class="session-list-name" style="display:block; color:#fff;">Session #2</span>) +
          %(<span class="session-list-detail" style="display:block;">Not started</span>)
      ], items.map(&:last)

      assert_match(%r{<p id="session-resume-line"[^>]*>Session #3: 2 of 13 tasks done, played <time datetime="2026-12-01T13:20:00Z">1 Dec, 13:20 UTC</time></p>},
                   response.body)
      assert_match(/hasSiblings: true,/, response.body)
      # Nothing else from any save reaches the list: not its state, nor another player's or mission's games
      overlay = response.body[/<div id="session-resume-overlay".*?session-overlay-foot/m]
      assert overlay
      assert_no_match(/secret_zz9/, overlay)
    end

    test 'a player with one save: no list, no step, hasSiblings false' do
      game = make_game(state: started)
      get game_url(game)
      assert_response :success
      assert_empty list_items
      assert_no_match(/id="session-load-confirm"/, response.body)
      assert_match(/hasSiblings: false,/, response.body)
      assert_match(/<p id="session-resume-line"[^>]*>Session #1: Played <time /, response.body)
    end

    # Runs the block with user as the signed-in player.
    def acting_as(user)
      ApplicationController.class_eval do
        alias_method :__orig_current_player, :current_player
        define_method(:current_player) { user }
      end
      yield
    ensure
      ApplicationController.class_eval do
        alias_method :current_player, :__orig_current_player
        remove_method :__orig_current_player
      end
    end

    test "an admin viewing another player's game sees their own saves, not that player's" do
      admin = DemoUser.create!(handle: 'save_list_admin', role: 'admin')
      PlayerPreference.create!(player: admin, selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAdmin')
      open = make_game(state: started, played: 10)
      make_game(state: started, played: 20)
      own = make_game(player: admin, state: started, played: 30)
      acting_as(admin) { get game_url(open) }
      assert_response :success
      assert_equal ["/games/#{own.id}?skip_resume=1"], list_items.map { |href, _| href[%r{/games/\d+\?skip_resume=1\z}] }
      assert_no_match(/id="session-resume-line"/, response.body)
    end

    test 'Hacktivity has no resume screen: only the count is read, no save list' do
      open = make_game(state: started)
      make_game(state: started)
      Mission.stub(:hacktivity_mode?, true) do
        Game.stub(:save_list_for, ->(*, **) { flunk 'the list was read' }) { get game_url(open) }
      end
      assert_response :success
      assert_no_match(/id="session-resume-overlay"/, response.body)
      assert_match(/hasSiblings: true,/, response.body)
    end

    test 'hasSiblings counts saves the list leaves out' do
      open = make_game(state: started, played: 100)
      6.times { |i| make_game(state: started, played: i) }
      make_game(played: 50)
      get game_url(open)
      assert_equal 6, list_items.size
      assert_no_match(/Not started/, response.body)
      assert_match(%r{<p id="session-left-out"[^>]*>1 not started, not shown\.</p>}, response.body)
      assert_match(/hasSiblings: true,/, response.body)
    end
  end
end
