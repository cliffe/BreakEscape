require 'test_helper'

module BreakEscape
  # LODGE_FIX_PLAN P10 (lodge case): a rightly named cultist stores the profiles the player's own held set met.
  # S7 reduced the lodge to one profile (cultist: any two of four marks), so this checks it with two marks held and with one.
  class LodgeP10ProfilesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    WHERE = 'lodge_quayle_w'.freeze # fixture A gives Quayle the vestry reader (W) and a Codex leaf in the bag (B)
    BAG = 'lodge_quayle_b'.freeze

    def quayle_profiles(earned)
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      # S7 made the lodge a quests case, which refuses verdicts; P10 lives in the verdict path, so build the pre-S7 verdict case
      data['social']['deduction'].delete('quests')
      data['social']['deduction']['verdicts']['allowed'] = %w[accuse report act ko trust]
      game = Game.new(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: data,
        player_state: { 'currentRoom' => 'lodge_foyer', 'unlockedRooms' => %w[lodge_foyer], 'inventory' => [],
                        'deduction' => { 'earned' => earned } }
      )
      game.deal_deduction_case!(seed: 1, fixture: 'A') # fixture A: Quayle (and Oduya) guilty, so the deal is not random
      game.prepare_scenario_data!
      game.save!
      post deduction_verdict_game_url(game), params: { suspect: 'ded_l_quayle', value: 'guilty', kind: 'accuse' }, as: :json
      assert_response :success, response.body
      assert_equal 'right_guilty', response.parsed_body['outcome']
      Game.find(game.id).player_state.dig('deduction', 'verdicts', 'ded_l_quayle', 'profiles')
    end

    test 'holding both marks meets the cultist profile' do
      assert_equal %w[cultist], quayle_profiles([WHERE, BAG])
    end

    test 'holding one mark meets no profile' do
      assert_equal [], quayle_profiles([WHERE])
    end
  end
end
