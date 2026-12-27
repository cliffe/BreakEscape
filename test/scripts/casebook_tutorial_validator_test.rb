# frozen_string_literal: true

require 'minitest/autorun'
require_relative '../../scripts/validate_scenario'

# tutorial.casebook must be finishable: known clue facts and a laptop with OSINT held from the start.
# No Rails, no database: ruby -Itest test/scripts/casebook_tutorial_validator_test.rb
class CasebookTutorialValidatorTest < Minitest::Test
  LAPTOP = { 'laptopDesktop' => true, 'contents' => [ { 'laptopApp' => { 'kind' => 'osint-browser' } } ] }.freeze

  def scenario(casebook, facts: { 'a' => { 'deduction' => { 'routes' => [ { 'via' => 'osint' } ] } } }, items: [ LAPTOP ])
    { 'tutorial' => { 'casebook' => casebook }, 'social' => { 'intelFacts' => facts }, 'startItemsInInventory' => items }
  end

  def test_a_finishable_tutorial_and_no_tutorial_pass
    assert_empty check_casebook_tutorial(scenario(true))
    assert_empty check_casebook_tutorial(scenario({ 'clueFacts' => [ 'a' ] }))
    assert_empty check_casebook_tutorial({})
    assert_empty check_casebook_tutorial(scenario({ 'enabled' => false }, facts: {}, items: []))
  end

  def test_unknown_fact_empty_list_and_missing_laptop_or_app_are_errors
    assert_match(/'typo' is not a social.intelFacts id/, check_casebook_tutorial(scenario({ 'clueFacts' => [ 'typo' ] })).join)
    assert_match(/no clue to find/, check_casebook_tutorial(scenario(true, facts: { 'a' => {} })).join)
    assert_match(/laptopDesktop/, check_casebook_tutorial(scenario(true, items: [])).join)
    assert_match(/laptopDesktop/, check_casebook_tutorial(scenario(true, items: [ { 'laptopDesktop' => true } ])).join)
  end
end
