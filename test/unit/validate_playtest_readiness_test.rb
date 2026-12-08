# frozen_string_literal: true

require 'test_helper'
require 'json'
require_relative '../../scripts/validate_scenario'

# mission.json "playtest" (read by Hacktivity): only not_ready, draft or ready, or left out.
# Every mission the owner has ruled on carries one of the three; a junk value is refused.
class ValidatePlaytestReadinessTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  test 'the three levels and a missing field pass' do
    %w[not_ready draft ready].each do |level|
      assert_empty check_playtest_readiness('playtest' => level), level
    end
    assert_empty check_playtest_readiness({})
  end

  test 'any other value is an error' do
    ['Ready', 'READY', 'yes', '', ' ready', nil, true, 1].each do |level|
      issues = check_playtest_readiness('playtest' => level)
      assert_equal 1, issues.size, level.inspect
      assert_match(/'playtest' is .* must be one of not_ready, draft, ready/, issues.first)
    end
  end

  test 'every mission.json that sets a level uses a valid one, and the owner-set levels are in place' do
    levels = Dir[File.join(ROOT, 'scenarios/*/mission.json')].to_h do |path|
      [File.basename(File.dirname(path)), JSON.parse(File.read(path))['playtest']]
    end
    levels.each do |name, level|
      assert_empty check_playtest_readiness(level.nil? ? {} : { 'playtest' => level }), name
    end
    %w[m01_first_contact m02_ransomed_trust sis01_healthcare sis02_energy lab_tesseract_trials
       lab_physical_pentest lab_social_engineering].each { |m| assert_equal 'ready', levels[m], m }
    %w[m03_ghost_in_the_machine m10_full_disclosure sis03_cyber_insurance lab_scanning].each do |m|
      assert_equal 'not_ready', levels[m], m
    end
    levels.select { |name, _| name.start_with?('ca') }.each { |name, level| assert_equal 'draft', level, name }
  end
end
