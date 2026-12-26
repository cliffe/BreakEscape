# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# EH1 9A carriedRecord: the validator's two errors, the schema's shape and the server-owned names.
class ValidateCarriedRecordTest < ActiveSupport::TestCase
  SCHEMA = File.expand_path('../../scripts/scenario-schema.json', __dir__)

  def scenario
    {
      'techniques' => { 'urgency' => { 'name' => 'Urgency', 'worksOn' => { 'class' => 'social' } } },
      'globalVariables' => { 'x_t_urgency' => false, 'x_k_urgency' => 0, 'x_u_wrench' => false, 'x_role' => '' },
      'carriedRecord' => { 'prefix' => 'x', 'techniques' => ['urgency'], 'upgrades' => { 'wrench' => { 'id' => 'w' } }, 'role' => true }
    }
  end

  test 'a good block passes, and its names are server-owned' do
    assert_empty check_carried_record(scenario)
    assert_empty validate_json(scenario, SCHEMA).grep(/carriedRecord/)
    assert_empty %w[x_t_urgency x_k_urgency x_u_wrench x_role] - scenario_server_owned_globals(scenario).to_a
  end

  test 'an unknown technique and an undeclared name are errors' do
    data = scenario
    data['carriedRecord']['techniques'] << 'no_such'
    data['globalVariables'].delete('x_role')
    issues = check_carried_record(data)
    assert(issues.any? { |i| i.include?("'no_such' is not in the techniques registry") })
    assert(issues.any? { |i| i.include?("'x_role', which is not declared") })
    assert(issues.any? { |i| i.include?("'x_t_no_such'") })
  end

  test 'the schema refuses an unknown key' do
    data = scenario
    data['carriedRecord']['extra'] = 1
    assert_not_empty validate_json(data, SCHEMA).grep(/carriedRecord/)
  end

  test 'no block, nothing checked' do
    data = scenario.merge('globalVariables' => {})
    assert_not_empty check_carried_record(data)
    data.delete('carriedRecord')
    assert_empty check_carried_record(data)
  end

  test 'a default of the wrong type is an error' do
    data = scenario
    data['globalVariables'] = { 'x_t_urgency' => 0, 'x_k_urgency' => false, 'x_u_wrench' => '', 'x_role' => false }
    issues = check_carried_record(data)
    { 'x_t_urgency' => 'true or false', 'x_k_urgency' => 'a whole number', 'x_u_wrench' => 'true or false',
      'x_role' => 'text' }.each do |name, wanted|
      assert(issues.any? { |i| i.include?("'#{name}' needs a default of #{wanted}") }, name)
    end
    data['globalVariables'] = scenario['globalVariables'].merge('x_k_urgency' => 1.5)
    assert_equal 1, check_carried_record(data).length
  end

  test 'a carried name another writer uses is an error' do
    {
      'an importGlobals name' => { 'importGlobals' => [{ 'from' => 'm01_a', 'var' => 'v', 'as' => 'x_t_urgency' }] },
      'a heldItemGlobals name' => { 'heldItemGlobals' => { 'x_u_wrench' => { 'id' => 'w' } } },
      "set by a role's startGlobals" => { 'playerRoles' => [{ 'id' => 'r', 'startGlobals' => { 'x_role' => 'r' } }] }
    }.each do |what, extra|
      issues = check_carried_record(scenario.merge(extra))
      assert(issues.any? { |i| i.include?("which is also #{what}") }, what)
    end
    data = scenario.merge('carriedRecord' => { 'prefix' => 'player', 'role' => true },
                          'globalVariables' => { 'player_role' => '' })
    assert(check_carried_record(data).any? { |i| i.include?("'player_role', which is also player_role") })
  end
end
