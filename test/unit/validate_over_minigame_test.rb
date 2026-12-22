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

  test 'overMinigame beside sendTimedMessage with no bark says to move it inside the text' do
    mapping = { 'eventPattern' => 'room_entered:r', 'sendTimedMessage' => { 'message' => 'x' }, 'overMinigame' => true }
    { 'phone' => /ERROR/, 'person' => /WARNING/ }.each do |npc_type, level|
      out = found(npc_type, mapping)
      assert_equal 1, out.size
      assert_match level, out.first
      assert_match(/inside sendTimedMessage/, out.first)
    end
  end

  def text_issues(text)
    npc = { 'id' => 'n1', 'npcType' => 'phone', 'timedMessages' => [text],
            'eventMappings' => [{ 'eventPattern' => 'room_entered:r', 'sendTimedMessage' => text }] }
    timed_text_delivery_issues({ 'rooms' => { 'r' => { 'npcs' => [npc] } } }).grep(/overMinigame/)
  end

  test 'an urgent timed text with overMinigame is accepted' do
    assert_empty text_issues('message' => 'x', 'urgent' => true, 'overMinigame' => true)
    assert_empty text_issues('message' => 'x', 'deliverWhileTalking' => true, 'overMinigame' => true)
  end

  test 'a timed text with overMinigame and no urgent is a warning' do
    out = text_issues('message' => 'x', 'overMinigame' => true)
    assert_equal 2, out.size
    out.each { |w| assert_match(/WARNING.*without urgent/, w) }
  end

  test 'a timed text with overMinigame and waitUntilIdle is a warning' do
    out = text_issues('message' => 'x', 'urgent' => true, 'overMinigame' => true, 'waitUntilIdle' => true)
    assert_equal 2, out.size
    out.each { |w| assert_match(/WARNING.*waitUntilIdle/, w) }
  end
end
