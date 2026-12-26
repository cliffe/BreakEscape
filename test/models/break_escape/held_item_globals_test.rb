require 'test_helper'

module BreakEscape
  # EH1 heldItemGlobals: flags the server writes from its own copy of the inventory.
  class HeldItemGlobalsTest < ActiveSupport::TestCase
    SCENARIO = {
      'startRoom' => 'a',
      'rooms' => { 'a' => { 'type' => 'room_reception' } },
      'startItemsInInventory' => [{ 'type' => 'lockpick', 'id' => 'picks', 'name' => 'Picks' }],
      'heldItemGlobals' => {
        'held_picks' => { 'type' => 'lockpick' },
        'held_card' => { 'id' => %w[card_a card_b] },
        'undeclared_flag' => { 'type' => 'lockpick' }
      },
      'globalVariables' => { 'held_picks' => false, 'held_card' => false }
    }.freeze

    def new_game
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: SCENARIO.deep_dup)
    end

    def global(game, name)
      game.reload.player_state['globalVariables'][name]
    end

    test 'a start item sets its flag, and an undeclared name is ignored' do
      game = new_game
      assert_equal true, global(game, 'held_picks')
      assert_equal false, global(game, 'held_card')
      assert_not game.player_state['globalVariables'].key?('undeclared_flag')
      assert_not_includes game.held_item_global_names, 'undeclared_flag'
    end

    test 'true on add, false on remove' do
      game = new_game
      game.add_inventory_item!({ 'type' => 'technique_card', 'id' => 'card_b', 'name' => 'Card' })
      assert_equal true, global(game, 'held_card')
      game.remove_inventory_item!('card_b')
      assert_equal false, global(game, 'held_card')
      assert_equal true, global(game, 'held_picks')
    end

    test 'a removal reports the changed flag' do
      game = new_game
      game.add_inventory_item!({ 'type' => 'technique_card', 'id' => 'card_a', 'name' => 'Card' })
      game = Game.find(game.id)
      game.remove_inventory_item!('card_a')
      answer = {}
      game.add_server_writes_to_answer!(answer)
      assert_equal({ 'held_card' => false }, answer[:serverGlobals])
    end

    test 'a browser write is refused' do
      game = new_game
      game.merge_global_variables!({ 'held_card' => true, 'held_picks' => false })
      assert_equal false, game.player_state['globalVariables']['held_card']
      assert_equal true, game.player_state['globalVariables']['held_picks']
    end
  end
end
