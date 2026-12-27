# frozen_string_literal: true

require 'minitest/autorun'
require_relative '../../scripts/validate_scenario'

# tutorial.casebook must be finishable: known clue facts and a laptop with OSINT held from the start.
# No Rails, no database: ruby -Itest test/scripts/casebook_tutorial_validator_test.rb
class CasebookTutorialValidatorTest < Minitest::Test
  LAPTOP = { 'laptopDesktop' => true, 'contents' => [ { 'laptopApp' => { 'kind' => 'osint-browser' } } ] }.freeze

  CASEBOOK = { 'type' => 'case-file', 'minigameData' => { 'mode' => 'deduction' } }.freeze

  def scenario(casebook, facts: { 'a' => { 'deduction' => { 'routes' => [ { 'via' => 'osint' } ] } } }, items: [ CASEBOOK, LAPTOP ])
    { 'tutorial' => { 'casebook' => casebook }, 'social' => { 'intelFacts' => facts }, 'startItemsInInventory' => items }
  end

  def test_a_finishable_tutorial_and_no_tutorial_pass
    assert_empty check_casebook_tutorial(scenario({ 'clueFacts' => [ 'a' ] }))
    assert_empty check_casebook_tutorial({})
    assert_empty check_casebook_tutorial(scenario({ 'enabled' => false }, facts: {}, items: []))
  end

  def test_a_named_clue_with_no_osint_route_is_an_error
    facts = { 'a' => { 'deduction' => { 'routes' => [ { 'via' => 'osint' } ] } },
              'b' => { 'deduction' => { 'routes' => [ { 'via' => 'chat' } ] } } }
    out = check_casebook_tutorial(scenario({ 'clueFacts' => %w[a b] }, facts: facts)).join
    assert_match(/'b' has no deduction route with via 'osint'/, out)
    refute_match(/'a' has no/, out)
  end

  def test_no_casebook_at_the_start_is_an_error
    named = { 'clueFacts' => [ 'a' ] }
    assert_match(/case-file item/, check_casebook_tutorial(scenario(named, items: [ LAPTOP ])).join)
    other = { 'type' => 'case-file', 'minigameData' => { 'mode' => 'notes' } }
    assert_match(/case-file item/, check_casebook_tutorial(scenario(named, items: [ other, LAPTOP ])).join)
  end

  # The page never holds an unearned fact (the server strips them), so it cannot pick the clue itself
  def test_true_or_no_named_clue_is_an_error_saying_what_to_add
    [ true, {}, { 'clueFacts' => [] }, { 'clueFacts' => [ ' ' ] } ].each do |cfg|
      out = check_casebook_tutorial(scenario(cfg)).join
      assert_match(/name the clue to find in tutorial.casebook.clueFacts/, out, cfg.inspect)
    end
  end

  def test_unknown_fact_empty_list_and_missing_laptop_or_app_are_errors
    assert_match(/'typo' is not a social.intelFacts id/, check_casebook_tutorial(scenario({ 'clueFacts' => [ 'typo' ] })).join)
    assert_match(/laptopDesktop/, check_casebook_tutorial(scenario({ 'clueFacts' => [ 'a' ] }, items: [ CASEBOOK ])).join)
    assert_match(/laptopDesktop/, check_casebook_tutorial(scenario(true, items: [])).join)
    assert_match(/laptopDesktop/, check_casebook_tutorial(scenario(true, items: [ { 'laptopDesktop' => true } ])).join)
  end
end
