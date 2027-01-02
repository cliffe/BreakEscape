require 'test_helper'
require Rails.root.join('../../scripts/validate_social').to_s

# ValidateSocial::Lab.mapping_checks: an eventPattern's global must be declared, and a trailing `*`
# (as npc-events.js emit takes it) needs at least one declared global with the prefix.
class ValidateSocialPatternTest < ActiveSupport::TestCase
  def issues(pattern)
    json = {
      'globalVariables' => { 'door_open' => false },
      'npcs' => [{ 'eventMappings' => [{ 'eventPattern' => "global_variable_changed:#{pattern}" }] }]
    }
    ValidateSocial::Lab.mapping_checks(ValidateSocial::Context.new(json: json))
  end

  test 'a declared name passes' do
    assert_empty issues('door_open')
  end

  test 'a prefix with a declared match passes' do
    assert_empty issues('door_*')
  end

  test 'a prefix with no declared match is an error' do
    found = issues('window_*')
    assert_equal 1, found.size
    assert ValidateSocial.error?(found.first)
    assert_includes found.first, "names global 'window_*'"
  end
end
