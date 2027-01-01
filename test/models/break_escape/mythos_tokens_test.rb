require 'test_helper'

module BreakEscape
  # The hacking assistant's token count in a mission with roles: the role sets where it starts,
  # the game spends it, a picked-up item adds to it, and a reload keeps what is left. Uses test_mythos only.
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
      { 'hacker' => 6000, 'analyst' => 3200 }.each do |role, start|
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

    # The mission has no token item of its own, so this stands for one the server has just
    # accepted into the inventory: the add answer credits it through this method
    TOP_UP = { 'id' => 'tm_topup', 'type' => 'text_file', 'takeable' => true,
               'onPickup' => { 'addGlobal' => { 'tm_tokens' => 1400 } } }.freeze

    test 'the top-up adds to what is left, once' do
      game = picked('analyst')
      game.merge_global_variables!({ 'tm_tokens' => 120 })
      game.save!
      credit = { addedGlobals: { 'tm_tokens' => 1400 }, creditId: 'tm_topup' }
      assert_equal credit, game.credit_item_add_globals!(TOP_UP.deep_dup)
      assert_equal 1520, reloaded_tokens(game)
      again = game.credit_item_add_globals!(TOP_UP.deep_dup)
      assert_equal 'tm_topup', again[:creditId], 'a re-take answers with the same credit, which the page applies once'
      assert_equal 1520, reloaded_tokens(game), 'and adds nothing'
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
