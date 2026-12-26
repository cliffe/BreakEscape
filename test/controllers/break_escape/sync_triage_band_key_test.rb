# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # A round with every call right but some signs never ticked is saved as "<percent>:85z" (triage-starter.js saveRound).
  # The words on the end card and on a reopened result are read back from that value, so the real route has to store it
  # and hand it back on a reload, in a check and the annual refresher as it already did in ca20's sets.
  class SyncTriageBandKeyTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PREFIXES = {
      'ca_pre_general_v2_ab' => 'triage_pre_',
      'ca_post_general_v2_ab' => 'triage_post_',
      'ca_annual_2027_defend' => 'episode_core_17_annual_2027_defend_defend_',
      'ca20_remote_and_mobile_working' => 'episode_e20_remote_and_mobile_working_defend_'
    }.freeze

    def start_game(name)
      mission = Mission.create!(name: name, display_name: name, description: 'x', published: true, difficulty_level: 1)
      scenario = mission.generate_scenario_data
      Game.create!(mission: mission, player: break_escape_demo_users(:test_user), scenario_data: scenario)
    end

    def sync(game, globals)
      put "/break_escape/games/#{game.id}/sync_state", params: { globalVariables: globals }, as: :json
      assert_response :success
      response.parsed_body
    end

    def saved_globals(game)
      get "/break_escape/games/#{game.id}/scenario", as: :json
      assert_response :success
      response.parsed_body.fetch('savedGlobalVariables')
    end

    PREFIXES.each do |name, prefix|
      test "#{name}: the every-call-right key is stored and comes back on a reload, percent and pass untouched" do
        game = start_game(name)
        round = { "#{prefix}percent" => 96, "#{prefix}pass" => true, "#{prefix}complete" => true }

        # The key as saved before this headline existed, then the new one
        ['96:60', '96:85z'].each do |band|
          body = sync(game, round.merge("#{prefix}band" => band))
          assert_empty body.fetch('skippedGlobals', []), 'the server skipped a value'
          stored = game.reload.player_state['globalVariables']
          assert_equal band, stored["#{prefix}band"]
          assert_equal round, stored.slice(*round.keys)
          assert_equal round.merge("#{prefix}band" => band), saved_globals(game).slice(*round.keys, "#{prefix}band")
        end
      end
    end
  end
end
