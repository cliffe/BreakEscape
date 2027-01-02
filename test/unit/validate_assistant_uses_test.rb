# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# Mythos at a person (MYTHOS_PEOPLE.md 6.2): playerRoles[].assistantUses, networkView.assistant.people
# and a feed profile's npc.
class ValidateAssistantUsesTest < ActiveSupport::TestCase
  SCHEMA = File.expand_path('../../scripts/scenario-schema.json', __dir__)

  def mission(people: true, uses: { 'hacker' => ['machines'], 'con' => ['people'] }, starts: 6400)
    roles = uses.map do |id, list|
      role = { 'id' => id, 'name' => id, 'summary' => 'A role.', 'items' => [{ 'type' => 'notes', 'name' => 'Pad' }],
               'startGlobals' => { 'mythos_tokens' => starts } }
      role['assistantUses'] = list if list
      role
    end
    assistant = { 'tokensGlobal' => 'mythos_tokens' }
    assistant['people'] = true if people
    { 'networkView' => { 'assistant' => assistant }, 'globalVariables' => { 'mythos_tokens' => 3200 },
      'playerRoles' => roles }
  end

  test 'roles with uses in a mission that has people on pass' do
    assert_empty check_assistant_uses(mission)
  end

  test 'a people-only role without people on is an error; machines-only there only warns' do
    issues = check_assistant_uses(mission(people: false))
    assert_equal 1, issues.count { |i| i.start_with?('❌') }
    assert_match(/playerRoles\[1\]\/assistantUses' is people only/, issues.join("\n"))
    assert(issues.any? { |i| i.start_with?('⚠️') && i.include?('playerRoles[0]/assistantUses') })
  end

  test 'a role that sets an undeclared tokens global is one error, not two' do
    data = mission
    data['globalVariables'] = {}
    issues = check_assistant_uses(data)
    assert_equal 2, issues.length
    assert(issues.all? { |i| i.include?("tokens global 'mythos_tokens'") })
    assert(check_player_roles(data).none? { |i| i.include?('mythos_tokens') })
  end

  test 'a raised count with no assistantUses warns; the default count does not' do
    issues = check_assistant_uses(mission(uses: { 'con' => nil }))
    assert_equal 1, issues.length
    assert_match(/⚠️ WARNING: .*6400 tokens \(default 3200\) with no assistantUses/, issues[0])
    assert_empty check_assistant_uses(mission(uses: { 'other' => nil }, starts: 3200))
  end

  test 'assistant set to true and no assistant at all are read safely' do
    data = mission
    data['networkView']['assistant'] = true
    assert_match(/people only/, check_assistant_uses(data).join("\n"))
    data.delete('networkView')
    assert(check_assistant_uses(data).all? { |i| i.include?('has no networkView.assistant') })
    assert_empty check_assistant_uses({ 'networkView' => 'odd', 'playerRoles' => [] })
  end

  test 'the schema takes machines and people only, and people as a boolean' do
    data = mission
    assert_empty validate_json(data, SCHEMA).grep(/assistantUses|people/)
    data['playerRoles'][0]['assistantUses'] = ['robots']
    data['networkView']['assistant']['people'] = 'yes'
    errors = validate_json(data, SCHEMA)
    assert(errors.any? { |e| e.include?('assistantUses') })
    assert(errors.any? { |e| e.include?('people') })
  end

  test 'a feed profile npc must be a room NPC, once' do
    data = { 'rooms' => { 'hall' => { 'npcs' => [{ 'id' => 'ruth' }] } },
             'social' => { 'osint' => { 'sites' => [{ 'id' => 'ff', 'url' => 'ff.example', 'profiles' => [
               { 'person' => 'ruth_p', 'npc' => 'ruth' }, { 'person' => 'ruth_q', 'npc' => 'ruth' },
               { 'person' => 'x', 'npc' => 'nobody<b>' }
             ] }] } } }
    issues = check_profile_npcs(data)
    assert_equal 2, issues.length
    assert_match(/⚠️ WARNING: .*profiles\[1\]\/npc' names 'ruth'/, issues[0])
    assert_match(/❌ ERROR: .*profiles\[2\]\/npc' names "nobody<b>"/, issues[1])
    assert_empty check_profile_npcs({ 'social' => 'odd' })
  end
end
