require 'test_helper'

# Smoke: a game made from test_quest_doom the way the app makes one (so it deals its own case and bells) bootstraps,
# takes all three hand-ins on start-inventory items, brings a bell forward and charges it after its warning.
module BreakEscape
  class QuestDoomScenarioSmokeTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    MEMBERS = %w[ded_pq_vale ded_pq_ross ded_pq_nkem].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def globals(game)
      Game.find(game.id).player_state['globalVariables']
    end

    def tick_until(game, from, seconds)
      seconds.step(seconds + 210, 30) do |s|
        travel_to(from + s) { post doom_tick_game_url(game), params: {}, as: :json }
        assert_includes [200, 204], response.status
      end
    end

    test 'deal, bootstrap, three hand-ins, a bell brought forward and charged' do
      mission = Mission.find_or_create_by!(name: 'test_quest_doom') { |m| m.display_name = 'Quest doom smoke' }
      game = Game.create!(player: @player, mission: mission)

      get scenario_game_url(game), as: :json
      assert_response :success

      game.reload
      MEMBERS.each { |m| assert_equal [true, true], game.deduction_quest_steps(m), m }
      game.player_state['encounteredNPCs'] = MEMBERS
      game.save!
      MEMBERS.each do |m|
        post deduction_quest_game_url(game), params: { suspect: m }, as: :json
        assert_response :ok, "#{m}: #{response.body}"
      end
      assert_equal 1, MEMBERS.count { |m| globals(game)["pq_#{m}_helped"] == true }, 'one of the three is a cultist'

      post doom_add_game_url(game), params: { source: 'surge', n: 1 }, as: :json
      assert_response :success

      start = Time.current
      tick_until(game, start, 0)
      bell = Game.find(game.id).player_state.dig('tideEvents', 'dealt', 'm1')
      assert_equal true, globals(game)['qd_came_early']
      assert_equal true, globals(game)["qd_#{bell}_due"]
      assert_not_equal true, globals(game)["qd_#{bell}_cost"], 'no charge before a warning'

      put sync_state_game_url(game), params: { globalVariables: { "qd_#{bell}_warned" => true } }, as: :json
      assert_response :success
      tick_until(game, start, 240)
      assert_equal true, globals(game)["qd_#{bell}_cost"]
    end
  end
end
