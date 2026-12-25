# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../support/player_roles_scenario'

# EH1 playerRoles: the validator's checks, the schema's limits and the server-owned name.
class ValidatePlayerRolesTest < ActiveSupport::TestCase
  SCHEMA = File.expand_path('../../scripts/scenario-schema.json', __dir__)

  def scenario
    data = PlayerRolesScenario.data
    yield data if block_given?
    data
  end

  def schema_errors(&block)
    validate_json(scenario(&block), SCHEMA).grep(/playerRoles/)
  end

  test 'the test scenario passes' do
    assert_empty check_player_roles(scenario)
    assert_empty schema_errors
  end

  test 'a mission without the list is not checked or changed' do
    data = { 'startItemsInInventory' => [] }
    assert_empty check_player_roles(data)
    fold_in_player_role_items!(data)
    assert_equal({ 'startItemsInInventory' => [] }, data)
  end

  test 'repeated role id, repeated item id and missing text are errors' do
    issues = check_player_roles(scenario do |d|
      d['playerRoles'][1]['id'] = 'examiner'
      d['playerRoles'][1]['name'] = ''
      d['playerRoles'][1]['summary'] = ' '
      d['playerRoles'][1]['items'][0]['id'] = 'test_phone'
      d['playerRoles'][2]['items'][0]['id'] = 'role_pick'
      d['playerRoles'][2]['items'][1].delete('type')
    end)
    text = issues.join("\n")
    assert_match(/repeats the role id 'examiner'/, text)
    assert_match(/'name'/, text)
    assert_match(/'summary'/, text)
    assert_match(/item id 'test_phone'/, text)
    assert_match(/item id 'role_pick'/, text)
    assert_match(/no 'type'/, text)
  end

  test 'startGlobals must be declared and never player_role' do
    issues = check_player_roles(scenario do |d|
      d['playerRoles'][0]['startGlobals'] = { 'player_role' => 'x', 'nope' => true }
    end)
    assert_match(/sets player_role/, issues.join("\n"))
    assert_match(/'nope'/, issues.join("\n"))
  end

  test 'the schema holds the size limits' do
    {
      'no roles' => ->(d) { d['playerRoles'] = [] },
      'seven roles' => ->(d) { d['playerRoles'] *= 3 },
      'bad id' => ->(d) { d['playerRoles'][0]['id'] = 'Bad Id' },
      'long name' => ->(d) { d['playerRoles'][0]['name'] = 'n' * 41 },
      'long line' => ->(d) { d['playerRoles'][0]['summary'] = 's' * 161 },
      'no items' => ->(d) { d['playerRoles'][0]['items'] = [] },
      'seven items' => ->(d) { d['playerRoles'][0]['items'] = d['playerRoles'][0]['items'] * 4 },
      'unknown key' => ->(d) { d['playerRoles'][0]['extra'] = 1 }
    }.each do |label, change|
      assert_not_empty schema_errors(&change), label
    end
  end

  test 'every role item counts as a start item' do
    data = scenario
    fold_in_player_role_items!(data)
    ids = data['startItemsInInventory'].map { |i| i['id'] }
    assert_includes ids, 'role_pick'
    assert_includes ids, 'role_dropbox'
    assert_includes ids, 'role_copier'
  end

  test 'player_role is server-owned only with playerRoles' do
    assert_includes scenario_server_owned_globals(scenario), 'player_role'
    assert_not_includes scenario_server_owned_globals(scenario.except('playerRoles')), 'player_role'
  end
end
