require 'test_helper'

module BreakEscape
  # The hacking assistant's token count in a mission with roles: the role sets where it starts,
  # the game spends it and adds to it, and a reload keeps what is left. Uses test_mythos only.
  class MythosTokensTest < ActiveSupport::TestCase
    PATH = File.expand_path('../../../scenarios/test_mythos/scenario.json.erb', __dir__)

    def new_game
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: JSON.parse(ScenarioBinding.render(File.read(PATH))))
    end

    def picked(role)
      game = new_game
      assert_equal :ok, game.choose_player_role!(role)[:status]
      game
    end

    # What a reload hands the browser: the copy's defaults with the saved values over them
    def reloaded_tokens(game)
      game.reload
      saved = game.client_visible_globals(game.player_state['globalVariables'])
      game.scenario_data['globalVariables'].merge(saved)['tm_tokens']
    end

    test 'a spent count is saved and a reload neither refills nor empties it' do
      { 'hacker' => 9000, 'analyst' => 3800 }.each do |role, start|
        game = picked(role)
        assert_equal start, reloaded_tokens(game)
        game.merge_global_variables!({ 'tm_tokens' => start - 920 })
        game.save!
        assert_equal start - 920, reloaded_tokens(game)
        game.merge_global_variables!({ 'tm_tokens' => 0 })
        game.save!
        assert_equal 0, reloaded_tokens(game)
        game.destroy
      end
    end

    # The top-up, picked up through the server's own completion
    def take_top_up(game)
      game.player_state['inventory'] = game.scenario_data['rooms'].values
        .flat_map { |room| Array(room['objects']) }.select { |o| o['id'] == 'tm_topup' }
      game.complete_task!('tm_take_topup', { 'currentCount' => 1 })
    end

    test 'the top-up adds to what is left, once' do
      game = picked('analyst')
      game.merge_global_variables!({ 'tm_tokens' => 120 })
      assert take_top_up(game)[:success]
      assert_equal 12_120, reloaded_tokens(game)
      assert take_top_up(game)[:success], 'a re-post is accepted'
      assert_equal 12_120, reloaded_tokens(game), 'and adds nothing'
      body = game.add_server_writes_to_answer!({})
      assert_not body.fetch(:serverGlobals, {}).key?('tm_tokens'), 'the browser adds it itself, so it is not sent back'
    end

    test 'the role itself stays the server\'s to write' do
      game = picked('analyst')
      assert game.server_owned_global_name?('player_role')
      assert_not game.server_owned_global_name?('tm_tokens')
    end
  end
end
