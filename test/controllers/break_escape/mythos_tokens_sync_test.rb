require 'test_helper'

module BreakEscape
  # Spent assistant tokens through the real save request (sync_state), in a mission where the role
  # sets the starting count. Uses test_mythos only.
  class MythosTokensSyncTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = File.expand_path('../../../scenarios/test_mythos/scenario.json.erb', __dir__)

    setup do
      @owner = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @owner,
                           scenario_data: JSON.parse(ScenarioBinding.render(File.read(PATH))))
      assert_equal :ok, @game.choose_player_role!('hacker')[:status]
    end

    test 'a spent count sent by the browser survives a reload' do
      [ 8080, 0 ].each do |left|
        put sync_state_game_url(@game), params: { globalVariables: { 'tm_tokens' => left } }, as: :json
        assert_response :success
        @game.reload
        assert_equal left, @game.player_state['globalVariables']['tm_tokens']
        assert_equal left, @game.client_visible_globals(@game.player_state['globalVariables'])['tm_tokens']
      end
    end
  end
end
