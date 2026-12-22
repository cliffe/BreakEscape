require 'test_helper'
require_relative '../../scripts/validate_scenario'

# NPC hiddenIf (npc-manager.js registerNPC): an eventMapping-grammar condition, '&&' only. The
# validator refuses a non-string, '||' or parentheses, and warns on a global globalVariables lacks.
class ValidateNpcHiddenIfTest < ActiveSupport::TestCase
  def found(cond, globals = { 'moved' => false })
    sc = { 'globalVariables' => globals,
           'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'n1', 'npcType' => 'person', 'hiddenIf' => cond }] } } }
    check_npc_hidden_if(sc)
  end

  test 'a condition on a declared global is accepted' do
    assert_empty found('globalVars.moved === true')
    assert_empty found('!globalVars.moved && globalVars.moved !== true')
  end

  test 'an undeclared global is a warning' do
    out = found('globalVars.gone')
    assert_equal 1, out.size
    assert_match(/WARNING.*'gone'.*not in globalVariables/, out.first)
  end

  test 'or and parentheses are errors' do
    assert_match(/ERROR.*'\|\|'/, found('globalVars.moved || globalVars.moved').first)
    assert_match(/ERROR.*parentheses/, found('(globalVars.moved)').first)
  end

  test 'a non-string or empty condition is an error' do
    assert_match(/ERROR.*non-empty/, found(true).first)
    assert_match(/ERROR.*non-empty/, found('  ').first)
  end

  test 'an NPC without hiddenIf is not mentioned' do
    sc = { 'globalVariables' => {}, 'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'n1' }] } } }
    assert_empty check_npc_hidden_if(sc)
  end
end
