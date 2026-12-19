# frozen_string_literal: true

require 'test_helper'

# Signature tricks slice 7 (eh_lodge): the start kit carries a card copier, so the server records a clone of Siobhan's
# badge, and a copier the client adds itself is refused.
module BreakEscape
  class LodgeSiobhanCloneTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    CARD = 'lodge_secretary_card'

    def build(inventory: nil)
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      player_state = { 'encounteredNPCs' => ['ded_l_secretary'] }
      player_state['inventory'] = inventory if inventory
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: data, player_state: player_state)
    end

    test 'the start kit carries a card copier the server holds as its own' do
      game = build
      assert game.rfid_cloner_held?
    end

    test 'the start cloner records a clone of Siobhan\'s card' do
      game = build
      result = game.record_card_clone!(card_id: CARD, npc_id: 'ded_l_secretary')
      assert_equal :ok, result[:status]
      assert_equal true, result[:body][:recorded]
      assert game.player_state['serverClones'].key?(CARD)
    end

    test 'an NPC the player has not met cannot be cloned' do
      game = build
      game.player_state['encounteredNPCs'] = []
      assert_equal :forbidden, game.record_card_clone!(card_id: CARD, npc_id: 'ded_l_secretary')[:status]
    end

    test 'a client-added cloner is refused' do
      game = build(inventory: [{ 'type' => 'rfid_cloner', 'name' => 'Card copier', 'clientAdded' => true }])
      assert_not game.rfid_cloner_held?
      result = game.record_card_clone!(card_id: CARD, npc_id: 'ded_l_secretary')
      assert_equal :forbidden, result[:status]
      assert_equal 'No card copier', result[:body][:message]
    end
  end
end
