require 'test_helper'
require_relative '../../scripts/validate_scenario'

# behavior.hostile.blockChip: a number above 0 and at most 50 (a cap, in HP, on what one blocked hit lets through).
class ValidateBlockChipTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  def issues_for(hostile)
    json = { 'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'boss', 'behavior' => { 'hostile' => hostile } }] } } }
    check_hostile_poise(json).select { |i| i.include?('blockChip') }
  end

  test 'accepts 1, 50 and values between' do
    [1, 2, 3.5, 49, 50].each { |v| assert_empty issues_for('blockChip' => v), "blockChip #{v} should pass" }
  end

  test 'an NPC with no blockChip passes untouched' do
    assert_empty issues_for('attackDamage' => 50)
  end

  test 'rejects 0, negatives, 51 and above, and non-numbers' do
    [0, -1, -0.5, 50.1, 51, 500, '3', nil, true, [3], { 'a' => 1 }].each do |v|
      out = issues_for('blockChip' => v)
      assert_equal 1, out.size, "blockChip #{v.inspect} should be rejected"
      assert_match(/ERROR.*hostile\.blockChip must be a number above 0 and at most 50/, out.first)
    end
  end

  test 'the schema declares the same range and says the cap applies after the difficulty dial' do
    text = File.read(File.join(ROOT, 'scripts/scenario-schema.json'))
    assert_match(/"blockChip": \{"type": "number", "exclusiveMinimum": 0, "maximum": 50,/, text)
    assert_match(/The cap applies after the difficulty dial/, text)
  end
end
