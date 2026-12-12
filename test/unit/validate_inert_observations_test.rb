require 'test_helper'
require_relative '../../scripts/validate_scenario'

# The "Missing recommended field: .../observations" warning is skipped for inert decor, using the
# engine's own rule (isInertScenarioObject) and the server's `referenced` idea.
class ValidateInertObservationsTest < ActiveSupport::TestCase
  def scenario(objects, extra = {})
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => objects } } }.merge(extra)
  end

  def obs_warnings(data)
    check_recommended_fields(data).grep(/objects\[\d+\]\/observations/)
  end

  setup do
    skip 'no node available' unless dialogue_lint_node.first
  end

  test 'plain decor with no observation gets no warning' do
    data = scenario([{ 'type' => 'chair', 'name' => 'Chair', 'id' => 'c1', 'takeable' => false }])
    assert_empty obs_warnings(data)
  end

  test 'an object with an action keeps the warning' do
    data = scenario([{ 'type' => 'chair', 'name' => 'Chair', 'id' => 'c1', 'locked' => true, 'requires' => '1234' }])
    assert_equal 1, obs_warnings(data).size
  end

  test 'an object named elsewhere in the scenario is not inert and keeps the warning' do
    data = scenario([{ 'type' => 'chair', 'name' => 'Chair', 'id' => 'c1' }],
                    'globalVariables' => { 'x' => 'c1' })
    assert_equal 1, obs_warnings(data).size
  end

  test 'a type the engine handles by itself keeps the warning' do
    data = scenario([{ 'type' => 'phone', 'name' => 'Phone', 'id' => 'p1' }])
    assert_equal 1, obs_warnings(data).size
  end

  test 'with node unavailable the warning stays' do
    data = scenario([{ 'type' => 'chair', 'name' => 'Chair', 'id' => 'c1' }])
    assert_empty inert_scenario_object_paths(data, node_finder: -> { [nil, 'none'] })
  end
end
