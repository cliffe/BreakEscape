# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # Check on a genuine message in a Cyber Aware check scores 80 through truth.verdictPoints in the scenario file.
  # A game keeps the copy of the scenario it was created with, so one started before that change must still be
  # served its own marks after the file has moved on, and a new game gets the new ones.
  class StartedGameKeepsCheckMarksTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    NAME = 'ca_pre_finance_ab'

    def messages(scenario)
      scenario.dig('social', 'triageSets', 0, 'messages')
    end

    def check_points(scenario)
      messages(scenario).map { |m| m.dig('truth', 'verdictPoints', 'verify') }.compact
    end

    def served(game)
      get "/break_escape/games/#{game.id}/scenario", as: :json
      assert_response :success
      response.parsed_body
    end

    test 'a game started before the change is served its old marks, a new one the new marks' do
      mission = Mission.create!(name: NAME, display_name: NAME, description: 'x', published: true, difficulty_level: 1)
      player = break_escape_demo_users(:test_user)
      old = mission.generate_scenario_data.deep_dup
      messages(old).each { |m| m['truth'].delete('verdictPoints') }

      started = Game.create!(mission: mission, player: player, scenario_data: old)
      assert_empty check_points(served(started)), 'the started game was given the new marks'

      fresh = Game.create!(mission: mission, player: player)
      points = check_points(served(fresh))
      assert_operator points.size, :>=, 3
      assert_equal [40], points.uniq
      assert_empty check_points(served(started)), 'a later game changed the started one'
    end
  end
end
