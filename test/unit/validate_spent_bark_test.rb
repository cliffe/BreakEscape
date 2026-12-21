require 'test_helper'
require_relative '../../scripts/validate_scenario'

# spentBark is the line a spent one-shot NPC (restartOnRetalk: false) says when re-talked to.
# The client ignores it on any other NPC, and voiced lines print no variables.
class ValidateSpentBarkTest < ActiveSupport::TestCase
  def scenario(extra)
    npc = { 'id' => 'n1', 'npcType' => 'person' }.merge(extra)
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => [], 'npcs' => [npc] } } }
  end

  def found(extra)
    check_spent_bark(scenario(extra))
  end

  test 'a spentBark on a one-shot NPC is accepted' do
    assert_empty found('restartOnRetalk' => false, 'spentBark' => 'Not now.')
  end

  test 'an NPC with no spentBark is not mentioned' do
    assert_empty found({})
    assert_empty found('restartOnRetalk' => false)
  end

  test 'spentBark without restartOnRetalk false is a warning' do
    [{}, { 'restartOnRetalk' => true }].each do |opts|
      out = found(opts.merge('spentBark' => 'Not now.'))
      assert_equal 1, out.size
      assert_match(/WARNING.*n1.*spentBark is ignored unless restartOnRetalk is false/, out.first)
    end
  end

  test 'spentBark containing a variable brace is a warning' do
    out = found('restartOnRetalk' => false, 'spentBark' => 'Not now, {player_name}.')
    assert_equal 1, out.size
    assert_match(/WARNING.*n1.*spentBark.*\{/, out.first)
  end

  test 'a valid spentBarks list on a one-shot NPC is accepted' do
    assert_empty found('restartOnRetalk' => false, 'spentBark' => 'Not now.',
                       'spentBarks' => [{ 'condition' => "globalVars.lost === true", 'text' => 'Take it.' }])
  end

  test 'spentBarks conditions the evaluator cannot read are errors naming the NPC and entry' do
    ["globalVars.a === true || globalVars.b", "(globalVars.a)"].each do |cond|
      out = found('restartOnRetalk' => false, 'spentBarks' => [
        { 'condition' => 'globalVars.ok', 'text' => 'Fine.' }, { 'condition' => cond, 'text' => 'Take it.' }
      ])
      assert_equal 1, out.size, cond
      assert_match(/ERROR.*n1.*spentBarks\[1\].*condition.*safeEvaluateCondition/, out.first)
    end
  end

  test 'a misspelt operand is not flagged, as for eventMappings (the check only reads || and parentheses)' do
    assert_empty found('restartOnRetalk' => false,
                       'spentBarks' => [{ 'condition' => 'globalvars.x', 'text' => 'Take it.' }])
  end

  test 'a valid && condition with a negation passes clean' do
    assert_empty found('restartOnRetalk' => false, 'spentBarks' => [
      { 'condition' => 'globalVars.a === true && !globalVars.b', 'text' => 'Take it.' }
    ])
  end

  test 'spentBarks without restartOnRetalk false is a warning' do
    out = found('spentBarks' => [{ 'condition' => 'c', 'text' => 'Take it.' }])
    assert_equal 1, out.size
    assert_match(/WARNING.*n1.*spentBarks is ignored unless restartOnRetalk is false/, out.first)
  end

  test 'spentBarks that is not an array is a warning' do
    out = found('restartOnRetalk' => false, 'spentBarks' => 'Take it.')
    assert_equal 1, out.size
    assert_match(/WARNING.*n1.*spentBarks is not an array/, out.first)
  end

  test 'spentBarks entries with a missing or blank condition or text are warnings' do
    out = found('restartOnRetalk' => false, 'spentBarks' => [
      { 'text' => 'No condition.' }, { 'condition' => ' ', 'text' => 'Blank.' },
      { 'condition' => 'c' }, { 'condition' => 'c', 'text' => '  ' }, 'oops'
    ])
    assert_equal 5, out.size
    assert_match(/spentBarks\[0\].*condition/, out[0])
    assert_match(/spentBarks\[1\].*condition/, out[1])
    assert_match(/spentBarks\[2\].*text/, out[2])
    assert_match(/spentBarks\[3\].*text/, out[3])
    assert_match(/spentBarks\[4\].*not an object/, out[4])
  end

  test 'spentBarks text containing a variable brace is a warning' do
    out = found('restartOnRetalk' => false, 'spentBarks' => [{ 'condition' => 'c', 'text' => 'Hi {name}.' }])
    assert_equal 1, out.size
    assert_match(/WARNING.*spentBarks\[0\] text.*\{/, out.first)
  end
end
