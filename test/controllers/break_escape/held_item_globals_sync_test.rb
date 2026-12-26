# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # EH1 heldItemGlobals through a real sync_state request, which loads the row without scenario_data.
  class HeldItemGlobalsSyncTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO = {
      'startRoom' => 'a',
      'rooms' => { 'a' => { 'type' => 'room_reception' } },
      'startItemsInInventory' => [{ 'type' => 'lockpick', 'id' => 'picks', 'name' => 'Picks' }],
      'globalVariables' => { 'held_picks' => false, 'held_card' => false, 'met_gwen' => false }
    }.freeze
    RULES = { 'held_picks' => { 'type' => 'lockpick' }, 'held_card' => { 'id' => 'card_a' } }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood'
        pref.in_game_name = 'Tester'
      end
    end

    def new_game(extra = {})
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player,
                   scenario_data: SCENARIO.deep_dup.merge(extra))
    end

    def sync(game, globals)
      put "/break_escape/games/#{game.id}/sync_state", params: { globalVariables: globals }, as: :json
      assert_response :success
      game.reload.player_state['globalVariables']
    end

    test 'a sync saves ordinary globals and refuses held flags' do
      stored = sync(new_game('heldItemGlobals' => RULES.deep_dup),
                    'met_gwen' => true, 'held_card' => true, 'held_picks' => false)
      assert_equal true, stored['met_gwen']
      assert_not stored['held_card']
      assert_equal true, stored['held_picks']
    end

    test 'a sync still saves in a scenario without held flags' do
      assert_equal true, sync(new_game, 'met_gwen' => true)['met_gwen']
    end
  end
end
