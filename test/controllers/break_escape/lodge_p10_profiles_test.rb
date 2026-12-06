require 'test_helper'

module BreakEscape
  # LODGE_FIX_PLAN P10 (lodge case): a rightly named cultist stores the profiles the player's own held set met.
  # Quayle holds the wave tattoo and the vestry door log shows Tidemarked only; holding the sigil too shows both.
  class LodgeP10ProfilesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    TATTOO = 'lodge_quayle_have_1'.freeze
    VESTRY = 'lodge_quayle_where'.freeze
    SIGIL = 'lodge_quayle_have_2'.freeze

    def quayle_profiles(earned)
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
        player_state: { 'currentRoom' => 'lodge_foyer', 'unlockedRooms' => %w[lodge_foyer], 'inventory' => [],
                        'deduction' => { 'earned' => earned } }
      )
      post deduction_verdict_game_url(game), params: { suspect: 'ded_l_quayle', value: 'guilty', kind: 'accuse' }, as: :json
      assert_response :success, response.body
      assert_equal 'right_guilty', response.parsed_body['outcome']
      Game.find(game.id).player_state.dig('deduction', 'verdicts', 'ded_l_quayle', 'profiles')
    end

    test 'the tattoo and the vestry log meet Tidemarked only' do
      assert_equal %w[tidemarked], quayle_profiles([TATTOO, VESTRY])
    end

    test 'holding the sigil as well meets Sworn and Tidemarked' do
      assert_equal %w[sworn tidemarked], quayle_profiles([TATTOO, VESTRY, SIGIL]).sort
    end
  end
end
