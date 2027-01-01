# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # scenarios/test_end_choices_case: the small dealt case for trying Play again by hand. Renders the real file and
  # takes it through both Play again routes; each must hand the player a different mystery.
  class EndChoicesCaseScenarioTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @mission = Mission.find_or_create_by!(name: 'test_end_choices_case') do |m|
        m.display_name = 'Test: End choices case'
        m.published = true
        m.difficulty_level = 1
      end
    end

    def signature(game)
      DeductionDeal.mystery_signature(game.reload.scenario_data)
    end

    # A dealt game, its case closed and concluded the way the browser does it.
    def finished_game
      game = Game.create!(mission: @mission, player: @player)
      assert signature(game), 'the case is dealt'
      post deduction_close_game_url(game), params: { verdicts: [] }, as: :json
      assert_response :success
      post deduction_finish_game_url(game), as: :json
      assert_response :success
      assert game.reload.mission_concluded_at, 'closing the case concludes the mission with no other step'
      post conclude_game_url(game)
      assert JSON.parse(response.body)['success'], response.body
      assert_equal 'completed', game.reload.status
      game
    end

    test 'Play again by reset with newCase deals a different mystery' do
      game = finished_game
      get end_choices_game_url(game), as: :json
      assert_equal 'reset', JSON.parse(response.body)['playAgain']
      before = signature(game)

      post reset_game_url(game), params: { newCase: true }, as: :json
      assert JSON.parse(response.body)['success'], response.body

      assert signature(game), 'the new case is dealt'
      refute_equal before, signature(game)
    end

    test 'Play again by new_session deals a different mystery' do
      game = finished_game
      before = signature(game)

      assert_difference -> { Game.count }, 1 do
        post new_session_game_url(game), as: :json
      end
      assert_response :success

      made = Game.order(:id).last
      assert signature(made), 'the new game is dealt'
      refute_equal before, signature(made)
      assert_equal before, signature(game), 'the finished game keeps its own'
    end
  end
end
