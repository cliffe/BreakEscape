require 'test_helper'

module BreakEscape
  # window.breakEscapeConfig.replaysCredits: true only for a concluded game whose conclusion aim ends on the
  # credits (bond_visualiser). The resume dialog, title screen, brief and tutorial prompt step aside for
  # that load only (public/break_escape/js/ui/load-gates.js willReplayCredits).
  class ReplaysCreditsConfigTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def game_with(screen_type, concluded:)
      aim = { 'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active', 'missionConclusion' => true, 'tasks' => [] }
      aim['conclusionScreen'] = { 'type' => screen_type } if screen_type
      Game.create!(
        mission: @mission, player: @player,
        mission_concluded_at: (concluded ? Time.current : nil),
        scenario_data: { 'startRoom' => 'reception', 'objectives' => [aim],
                         'rooms' => { 'reception' => { 'type' => 'room_reception', 'connections' => {}, 'locked' => false, 'objects' => [] } } },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'unlockedObjects' => [],
                        'inventory' => [], 'encounteredNPCs' => [], 'globalVariables' => {}, 'health' => 100 }
      )
    end

    def replays_credits_for(game)
      get game_url(game)
      assert_response :success
      response.body[/replaysCredits: (true|false),/, 1]
    end

    test 'concluded game with a credits screen replays credits' do
      assert_equal 'true', replays_credits_for(game_with('bond_visualiser', concluded: true))
    end

    test 'concluded game with another screen type does not' do
      %w[success end_screen].each do |type|
        assert_equal 'false', replays_credits_for(game_with(type, concluded: true)), type
      end
    end

    test 'concluded game with no conclusion screen does not' do
      assert_equal 'false', replays_credits_for(game_with(nil, concluded: true))
    end

    test 'a game that is not concluded does not, even with a credits screen' do
      assert_equal 'false', replays_credits_for(game_with('bond_visualiser', concluded: false))
    end
  end
end
