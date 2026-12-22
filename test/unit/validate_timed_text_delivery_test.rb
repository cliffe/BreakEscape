require 'test_helper'
require_relative '../../scripts/validate_scenario'

# Timed texts: urgent (or its alias deliverWhileTalking) with waitUntilIdle still waits while the player
# is busy, and maxWaitMs is only read with waitUntilIdle on a sendTimedMessage.
class ValidateTimedTextDeliveryTest < ActiveSupport::TestCase
  def found(mapping_text: nil, message: nil)
    npc = { 'id' => 'ops', 'npcType' => 'phone' }
    npc['eventMappings'] = [{ 'eventPattern' => 'room_entered:r', 'sendTimedMessage' => mapping_text }] if mapping_text
    npc['timedMessages'] = [message] if message
    timed_text_delivery_issues({ 'rooms' => { 'r' => { 'npcs' => [npc] } } })
  end

  test 'urgent with waitUntilIdle warns on either kind of text' do
    text = { 'message' => 'x', 'urgent' => true, 'waitUntilIdle' => true }
    assert_match(/WARNING.*ops.eventMappings\[0\].*urgent and waitUntilIdle/, found(mapping_text: text).join)
    assert_match(/WARNING.*ops.timedMessages\[0\].*urgent and waitUntilIdle/, found(message: text).join)
  end

  test 'the deliverWhileTalking alias warns too' do
    assert_match(/deliverWhileTalking and waitUntilIdle/, found(mapping_text: { 'deliverWhileTalking' => true, 'waitUntilIdle' => true }).join)
  end

  test 'maxWaitMs without waitUntilIdle warns' do
    assert_match(/maxWaitMs without waitUntilIdle/, found(mapping_text: { 'maxWaitMs' => 5000 }).join)
  end

  test 'maxWaitMs in a timedMessages entry warns even with waitUntilIdle' do
    out = found(message: { 'maxWaitMs' => 5000, 'waitUntilIdle' => true })
    assert_equal 1, out.size
    assert_match(/do not pass on/, out.first)
  end

  test 'sound settings are silent' do
    assert_empty found(mapping_text: { 'waitUntilIdle' => true, 'maxWaitMs' => 5000 })
    assert_empty found(mapping_text: { 'urgent' => true }, message: { 'urgent' => true })
    assert_empty found(mapping_text: { 'waitUntilIdle' => true })
  end
end
