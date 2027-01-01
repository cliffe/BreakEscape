require 'test_helper'

module BreakEscape
  class MissionsControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    test "should get index" do
      get missions_url
      assert_response :success
    end

    test "index should return HTML with mission list" do
      get missions_url
      assert_response :success
      assert_select 'h1', text: /BreakEscape/
      assert_select '.mission-card', minimum: 1
    end

    test "the mission list tells a phone to use its own width" do
      get missions_url
      assert_response :success
      assert_select 'meta[name=viewport][content*="width=device-width"]', 1
    end

    test "index should display published missions" do
      get missions_url
      assert_response :success

      # Should show published mission
      assert_select '.mission-title', text: break_escape_missions(:ceo_exfil).display_name
    end

    test "should show published mission" do
      mission = break_escape_missions(:ceo_exfil)
      get mission_url(mission)
      assert_response :redirect  # Redirects to game
    end

    test "should create game and redirect when showing mission" do
      mission = break_escape_missions(:ceo_exfil)

      assert_difference 'Game.count', 1 do
        get mission_url(mission)
      end

      assert_response :redirect
      assert_match /\/games\/\d+/, @response.location
    end

    test "next mission starts a new game when the existing one is finished, and keeps the old one" do
      mission = break_escape_missions(:ceo_exfil)
      get mission_url(mission)
      old = Game.order(:id).last
      %w[completed abandoned].each do |status|
        # Saved as the game saves it, so a finished run already holds its avatar list: left without one,
        # the next look at the player's avatars fills it in
        Game.where(player: old.player, mission: mission).find_each { |g| g.update!(status: status) }
        before = Game.where(player: old.player, mission: mission).order(:id).map(&:attributes)

        assert_difference 'Game.count', 1, status do
          get mission_url(mission, next: 1)
        end
        assert_redirected_to "/break_escape/games/#{Game.order(:id).last.id}"
        assert_equal before, Game.where(id: before.map { |a| a['id'] }).order(:id).map(&:attributes)
      end
    end

    test "next mission carries on with a game still being played, restarted runs included" do
      mission = break_escape_missions(:ceo_exfil)
      get mission_url(mission)
      old = Game.order(:id).last
      finished = Game.create!(player: old.player, mission: mission)
      finished.update_columns(status: 'completed')

      assert_no_difference 'Game.count' do
        get mission_url(mission, next: 1)
      end
      assert_redirected_to "/break_escape/games/#{old.id}"

      old.update_columns(status: 'completed',
                         player_state: old.player_state.merge(Game::RUN_RESTARTED_KEY => true))
      assert_no_difference 'Game.count' do
        get mission_url(mission, next: 1)
      end
      assert_redirected_to "/break_escape/games/#{old.id}"
    end

    # Two games of one mission, the first row the older by updated_at
    def two_games(mission, older:, newer:)
      get mission_url(mission)
      first = Game.order(:id).last
      second = Game.create!(player: first.player, mission: mission)
      first.update_columns(status: older, updated_at: 2.days.ago)
      second.update_columns(status: newer, updated_at: 1.day.ago)
      [first, second]
    end

    test "the mission list opens the game being played, not an older finished one" do
      mission = break_escape_missions(:ceo_exfil)
      _old, current = two_games(mission, older: 'completed', newer: 'in_progress')

      assert_no_difference 'Game.count' do
        get mission_url(mission)
      end
      assert_redirected_to "/break_escape/games/#{current.id}"
    end

    test "the mission list opens the most recent of two finished games" do
      mission = break_escape_missions(:ceo_exfil)
      _old, latest = two_games(mission, older: 'completed', newer: 'completed')

      assert_no_difference 'Game.count' do
        get mission_url(mission)
      end
      assert_redirected_to "/break_escape/games/#{latest.id}"
    end

    test "the mission list reopens a single finished game" do
      mission = break_escape_missions(:ceo_exfil)
      get mission_url(mission)
      only = Game.order(:id).last
      only.update_columns(status: 'completed')

      assert_no_difference 'Game.count' do
        get mission_url(mission)
      end
      assert_redirected_to "/break_escape/games/#{only.id}"
    end

    test "index lists a lab_games mission under the Lab Games heading" do
      mission = break_escape_missions(:lab_games_fixture)
      get missions_url
      assert_response :success

      heading = css_select('h2.collection-heading').find { |h| h.text.strip == 'Lab Games' }
      assert heading, 'expected a "Lab Games" collection heading'
      assert_select '.mission-title', text: mission.display_name
      assert_equal 'lab_games', mission.collection
    end

    test "collection filter lab_games shows only lab_games missions" do
      get missions_url(collection: 'lab_games')
      assert_response :success
      assert_select '.mission-title', text: break_escape_missions(:lab_games_fixture).display_name
      assert_select '.mission-title', text: break_escape_missions(:ceo_exfil).display_name, count: 0
      assert_select 'h2.collection-heading', text: 'Lab Games'
    end
  end
end
