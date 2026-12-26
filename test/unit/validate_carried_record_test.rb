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
    assert_empty check_carried_record({ 'globalVariables' => {} })
  end
end
