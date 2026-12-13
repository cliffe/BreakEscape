# frozen_string_literal: true

require 'test_helper'

# Personal quests (S2 m3): a capture device an NPC holds (room npcs[].itemsHeld) counts as a keylogger or USB
# when it is planted on an object, the same as one lying in a room or in the player's starting items.
module BreakEscape
  class QuestEvidenceItemTypeTest < ActiveSupport::TestCase
    def game_with(held_type)
      scenario = {
        'startRoom' => 'hall',
        'rooms' => { 'hall' => {
          'objects' => [{ 'id' => 'desk', 'type' => 'workstation' }],
          'npcs' => [{ 'id' => 'tech', 'itemsHeld' => [{ 'id' => 'held_dev', 'type' => held_type }] }]
        } }
      }
      game = Game.new(scenario_data: scenario)
      game.player_state = { 'plantedItems' => [{ 'item' => 'held_dev', 'on' => 'desk' }] }
      game
    end

    test 'a keylogger held by an NPC and planted on an object is a capture' do
      assert game_with('keylogger').quest_evidence_met?('capture', 'desk')
      assert game_with('usb').quest_evidence_met?('capture', 'desk')
    end

    test 'an NPC-held item that is not a capture device is not a capture on a bare object id' do
      refute game_with('notes').quest_evidence_met?('capture', 'desk')
      assert game_with('notes').quest_evidence_met?('capture', 'desk:held_dev'), 'a named item is exact'
    end
  end
end
