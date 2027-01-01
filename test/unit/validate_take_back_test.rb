require 'test_helper'
require_relative '../../scripts/validate_take_back'

# Keylogger take-back validator (scripts/validate_take_back.rb). All values are made up.
class ValidateTakeBackTest < ActiveSupport::TestCase
  def scenario(take_back: { 'clearGlobal' => 'logger_planted' }, proof: { 'planted' => 'kit_logger', 'on' => 'lead' })
    lead = { 'id' => 'lead', 'type' => 'keyboard1', 'requiresItem' => 'kit_logger', 'consumesItem' => true,
             'triggerOnInteract' => [{ 'type' => 'set_global', 'key' => 'logger_planted', 'value' => true }],
             'takeBack' => take_back }
    npc = { 'id' => 'rowan', 'eventMappings' => [{ 'eventPattern' => 'x', 'addCapture' => { 'targetId' => 't', 'proof' => proof } }] }
    { 'globalVariables' => { 'logger_planted' => false },
      'rooms' => { 'office' => { 'objects' => [lead], 'npcs' => [npc] } } }
  end

  def lead(s)
    s['rooms']['office']['objects'][0]
  end

  test 'a well formed setting is clean, in both forms' do
    assert_empty check_take_back(scenario)
    assert_empty check_take_back(scenario(take_back: true))
  end

  test 'a bad form, a missing consumesItem and an undeclared global are errors' do
    assert_match(/takeBack is true or/, check_take_back(scenario(take_back: 'yes')).join)
    s = scenario
    lead(s).delete('consumesItem')
    assert_match(/needs requiresItem, consumesItem: true/, check_take_back(s).join)
    s = scenario
    s['globalVariables'] = {}
    assert_match(/not in globalVariables/, check_take_back(s).join)
    assert_match(/clearGlobal names a global/, check_take_back(scenario(take_back: { 'clearGlobal' => '' })).join)
  end

  test 'warnings: a global the fit never sets, a true default, a proof with no on' do
    s = scenario
    lead(s)['triggerOnInteract'] = []
    assert_match(/never sets "logger_planted" true/, check_take_back(s).grep(/WARNING/).join)
    s = scenario
    s['globalVariables']['logger_planted'] = true
    assert_match(/should default to false/, check_take_back(s).join)
    assert_match(/has no `on`/, check_take_back(scenario(proof: { 'planted' => 'kit_logger' })).join)
  end

  test 'a clearGlobal the server owns is an error' do
    s = scenario
    s['heldItemGlobals'] = { 'logger_planted' => { 'anyOf' => ['kit_logger'] } }
    assert_match(/ERROR.*"logger_planted" is server-owned/, check_take_back(s).join)
  end

  test 'a scenario without takeBack is untouched' do
    s = scenario
    lead(s).delete('takeBack')
    assert_empty check_take_back(s)
  end
end
