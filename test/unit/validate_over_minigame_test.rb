require 'test_helper'
require_relative '../../scripts/validate_scenario'

# eventMapping overMinigame lifts a speech bark over an open minigame. It is a person NPC's bark:
# a phone contact's toast takes taps (it opens the thread), so the validator rejects it there.
class ValidateOverMinigameTest < ActiveSupport::TestCase
  def scenario(npc_type, mapping)
    npc = { 'id' => 'n1', 'eventMappings' => [mapping] }
    npc['npcType'] = npc_type if npc_type
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => [], 'npcs' => [npc] } } }
  end

  def found(npc_type, mapping)
    check_unknown_fields(scenario(npc_type, mapping)).grep(/overMinigame/)
  end

  test 'a person NPC bark with overMinigame is accepted' do
    assert_empty found('person', 'eventPattern' => 'npc_return_warning:n1', 'bark' => 'Back to my bag.', 'overMinigame' => true)
  end

  test 'overMinigame on a phone NPC is an error' do
    out = found('phone', 'eventPattern' => 'npc_return_warning:n1', 'bark' => 'Back to my bag.', 'overMinigame' => true)
    assert_equal 1, out.size
    assert_match(/ERROR.*phone NPC/, out.first)
  end

  test 'overMinigame without a bark is a warning' do
    out = found('person', 'eventPattern' => 'npc_return_warning:n1', 'overMinigame' => true)
    assert_equal 1, out.size
    assert_match(/WARNING.*no bark/, out.first)
  end

  test 'a mapping without overMinigame is not mentioned' do
    assert_empty found('phone', 'eventPattern' => 'npc_return_warning:n1', 'bark' => 'Hi.')
  end
end
