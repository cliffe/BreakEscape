require 'test_helper'
require 'minitest/mock'
require_relative '../support/ops_unchanged_cases'

# A capture limited to core_<scenario> names builds those cases alone and never lists the
# scenarios folder (OpsUnchangedCases.cases_for).
class OpsUnchangedOneCaseTest < ActiveSupport::TestCase
  SCENARIO = 'test_access_networks'.freeze

  # Runs the block with every way of building the full set raising.
  def without_the_full_set
    refuse = ->(*) { raise 'the one-scenario path listed the scenarios folder' }
    OpsUnchangedCases.stub(:core_network_scenario_names, refuse) do
      OpsUnchangedCases.stub(:all, refuse) { yield }
    end
  end

  test 'a core_ name builds that case only, without listing the scenarios' do
    cases = without_the_full_set { OpsUnchangedCases.cases_for(["core_#{SCENARIO}"]) }

    assert_equal ["core_#{SCENARIO}"], cases.keys
    assert_equal OpsUnchangedCases.core_network_case(SCENARIO)['steps'], cases.values.first['steps']
  end

  test 'no names, or any name that is not core_, still builds the full set' do
    OpsUnchangedCases.stub(:all, { 'full' => 1 }) do
      assert_equal({ 'full' => 1 }, OpsUnchangedCases.cases_for([]))
      assert_equal({ 'full' => 1 }, OpsUnchangedCases.cases_for(["core_#{SCENARIO}", 'log_unlock_refusals']))
    end
  end

  test 'an unknown scenario, a path and a scenario without networks fail with a clear message' do
    without_the_full_set do
      error = assert_raises(ArgumentError) { OpsUnchangedCases.cases_for(%w[core_no_such_scenario]) }
      assert_includes error.message, 'no scenarios/no_such_scenario'
      assert_raises(ArgumentError) { OpsUnchangedCases.cases_for(%w[core_../secrets]) }
      OpsUnchangedCases.stub(:core_render, { 'rooms' => {} }) do
        error = assert_raises(ArgumentError) { OpsUnchangedCases.cases_for(["core_#{SCENARIO}"]) }
        assert_includes error.message, 'has no top-level networks map'
      end
    end
  end
end
