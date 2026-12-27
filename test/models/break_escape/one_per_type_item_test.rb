# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # onePerType: a tool held under another id still counts; items without the flag match by id as before.
  class OnePerTypeItemTest < ActiveSupport::TestCase
    def game
      Game.new(player_state: { 'inventory' => [{ 'type' => 'lockpick', 'id' => 'start_pick', 'name' => 'Lock picks' }] })
    end

    test 'a flagged item of a held type counts as held' do
      assert game.inventory_includes?({ 'type' => 'lockpick', 'id' => 'other_pick', 'onePerType' => true })
      assert_not game.inventory_includes?({ 'type' => 'fingerprint_kit', 'id' => 'kit', 'onePerType' => true })
    end

    test 'an item without the flag still matches by id' do
      assert_not game.inventory_includes?({ 'type' => 'lockpick', 'id' => 'other_pick' })
    end
  end
end
