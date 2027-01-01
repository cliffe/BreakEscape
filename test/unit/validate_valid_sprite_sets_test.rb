require 'test_helper'
require_relative '../../scripts/validate_scenario'

# validSprites named sets: "@spy_starters" is known (PlayerPreference::STARTER_SETS); any other @ name is an error.
class ValidateValidSpriteSetsTest < ActiveSupport::TestCase
  def check(list)
    check_valid_sprite_sets({ 'validSprites' => list }, BreakEscape::Engine.root.to_s)
  end

  test 'the spy set, plain keys and wildcards pass' do
    assert_empty check(['@spy_starters', 'daniel_seo', 'female_*'])
    assert_empty check_valid_sprite_sets({}, BreakEscape::Engine.root.to_s)
  end

  test 'an unknown set is an error naming the known ones' do
    issues = check(['@lth_starters'])
    assert_equal 1, issues.size
    assert_match(/'@lth_starters'.*@spy_starters/, issues.first)
  end

  test 'a missing model file is reported, not passed' do
    issues = check_valid_sprite_sets({ 'validSprites' => ['@spy_starter'] }, '/nonexistent')
    assert_equal 1, issues.size
    assert_match(/cannot be checked.*player_preference\.rb is missing/, issues.first)
    assert_empty check_valid_sprite_sets({ 'validSprites' => ['female_*'] }, '/nonexistent')
  end
end
