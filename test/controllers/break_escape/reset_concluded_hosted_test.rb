require 'test_helper'

# Round-2 pick 10: POST /reset of a concluded game that a host owns is refused (the host's own
# Restart says "Completed missions cannot be restarted."), so a hand-made request cannot zero the
# score and drop the game off the leaderboard. Standalone games and unfinished hosted games still
# reset. Access per role is unchanged: the policy still decides who may reach the action.
module BreakEscape
  class ResetConcludedHostedTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    STAMP = Time.utc(2026, 3, 1, 12, 0, 0)

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)
      @other   = break_escape_demo_users(:other_user)
      @saved_standalone = BreakEscape.configuration.standalone_mode
    end

    teardown do
      BreakEscape.configuration.standalone_mode = @saved_standalone
      @owner.update!(role: 'user')
      @other.update!(role: 'user')
    end

    def game_for(player, concluded:)
      game = create_access_game(mission: @mission, player: player,
                                scenario: { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => [], 'npcs' => [] } } },
                                player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'marker' => 'kept' })
      game.update_columns(mission_concluded_at: STAMP, status: 'completed', completed_at: STAMP) if concluded
      game
    end

    def acting_as(player)
      GamesController.define_method(:current_player) { player }
      yield
    ensure
      GamesController.remove_method(:current_player)
    end

    def hosted!
      BreakEscape.configuration.standalone_mode = false
    end

    def assert_refused(game)
      assert_response :unprocessable_entity
      body = JSON.parse(response.body)
      assert_equal false, body['success']
      assert_equal 'concluded', body['reason']
      assert_equal 'kept', game.reload.player_state['marker'], 'a refused reset changes nothing'
      assert_equal STAMP.to_i, game.mission_concluded_at.to_i
      assert_equal 'completed', game.status
    end

    test 'hosted concluded game: the owner is refused and nothing changes' do
      game = game_for(@owner, concluded: true)
      hosted!
      acting_as(@owner) { post reset_game_url(game) }
      assert_refused(game)
    end

    test 'hosted concluded game: an admin is refused too' do
      game = game_for(@other, concluded: true)
      @owner.update!(role: 'admin')
      hosted!
      acting_as(@owner) { post reset_game_url(game) }
      assert_refused(game)
    end

    test 'hosted concluded game: a managing account manager (no org on the demo users, so org matching is not tested here) is refused too' do
      game = game_for(@other, concluded: true)
      @owner.update!(role: 'account_manager')
      hosted!
      acting_as(@owner) { post reset_game_url(game) }
      assert_refused(game)
    end

    test 'hosted concluded game: a different player is still turned away by the policy, not by the new rule' do
      game = game_for(@other, concluded: true)
      hosted!
      acting_as(@owner) { post reset_game_url(game) }
      assert_response :redirect
      assert_equal 'kept', game.reload.player_state['marker']
    end

    test 'hosted concluded game: a signed-out request is turned away by the policy, never answered with the concluded 422' do
      game = game_for(@owner, concluded: true)
      hosted!
      acting_as(nil) { post reset_game_url(game) }
      assert_not_equal 422, response.status
      assert_not_equal 200, response.status
      assert_equal 'kept', game.reload.player_state['marker']
    end

    test 'hosted concluded game: an account manager of another organisation is turned away by the policy' do
      game = game_for(@other, concluded: true)
      @owner.update!(role: 'account_manager')
      @other.define_singleton_method(:org_id) { 1 }
      @owner.define_singleton_method(:org_id) { 7 }
      hosted!
      acting_as(@owner) { post reset_game_url(game) }
      assert_response :redirect
      assert_equal 'kept', game.reload.player_state['marker']
    end

    test 'standalone game: host_owns_score? through a slot refuses a concluded reset' do
      game = game_for(@owner, concluded: true)
      assert BreakEscape.standalone_mode?
      Game.class_eval do
        alias_method :host_owns_score_orig?, :host_owns_score?
        define_method(:host_owns_score?) { true }
      end
      begin
        post reset_game_url(game)
      ensure
        Game.class_eval do
          alias_method :host_owns_score?, :host_owns_score_orig?
          remove_method :host_owns_score_orig?
        end
      end
      assert_refused(game)
    end

    test 'status completed with no mission_concluded_at (a host Finish) is refused when hosted' do
      game = game_for(@owner, concluded: false)
      game.update_columns(status: 'completed', completed_at: STAMP)
      hosted!
      acting_as(@owner) { post reset_game_url(game) }
      assert_response :unprocessable_entity
      assert_equal 'kept', game.reload.player_state['marker']
    end

    test 'hosted game still in play: the owner, an admin and a manager can reset it' do
      hosted!
      { owner: 'user', admin: 'admin', manager: 'account_manager' }.each do |who, role|
        game = game_for(who == :owner ? @owner : @other, concluded: false)
        @owner.update!(role: role)
        acting_as(@owner) { post reset_game_url(game) }
        assert_response :success, who.to_s
        assert_nil game.reload.player_state['marker'], "#{who} reset took effect"
      end
    end

    test 'standalone concluded game still resets (Start over)' do
      game = game_for(@owner, concluded: true)
      assert BreakEscape.standalone_mode?
      post reset_game_url(game)
      assert_response :success
      assert_nil game.reload.player_state['marker']
    end
  end
end
