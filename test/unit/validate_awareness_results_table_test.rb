require 'test_helper'
require_relative '../../scripts/validate_social/mail'
require_relative '../../scripts/validate_social/awareness'

# ca03 caepfix: the authenticator decision's `choice.results` table (timing id -> count id -> kind)
# and `choice.outcomes`, as linted by ValidateSocial::Awareness.results_table_checks and
# decision_checks.
class ValidateAwarenessResultsTableTest < ActiveSupport::TestCase
  A = ValidateSocial::Awareness

  def choice
    {
      'timing' => { 'options' => [{ 'id' => 'morning', 'label' => 'Morning', 'at' => 1 },
                                  { 'id' => 'night', 'label' => 'Night', 'at' => 2 }] },
      'count' => { 'options' => [{ 'id' => 'few', 'label' => 'Few', 'n' => 2, 'note' => 'a' },
                                 { 'id' => 'flood', 'label' => 'Flood', 'n' => 30, 'note' => 'b' }] },
      'results' => {
        'morning' => { 'few' => 'deny', 'flood' => 'deny_report' },
        'night' => { 'few' => 'none', 'flood' => 'approve' }
      },
      'outcomes' => { 'deny' => 'd', 'deny_report' => 'r', 'none' => 'n', 'approve' => 'a' }
    }
  end

  def errs(ch)
    A.results_table_checks(ch).grep(/ERROR/)
  end

  def mfa(ch)
    { 'choice' => ch, 'pushTemplate' => { 'app' => 'Authenticator' }, 'defenderNote' => 'Number matching.' }
  end

  test 'a complete table passes' do
    assert_empty A.results_table_checks(choice)
  end

  test 'a missing cell is an error' do
    ch = choice
    ch['results']['night'].delete('few')
    assert(errs(ch).any? { |e| e.include?('results.night.few is missing') }, errs(ch).inspect)
  end

  test 'a missing timing row is an error' do
    ch = choice
    ch['results'].delete('night')
    assert(errs(ch).any? { |e| e.include?('results.night is missing') })
  end

  test 'an unknown kind is an error' do
    ch = choice
    ch['results']['night']['few'] = 'tap'
    assert(errs(ch).any? { |e| e.include?('"tap"') && e.include?('use one of') })
  end

  test 'a row that is not a timing id is an error' do
    ch = choice
    ch['results']['dawn'] = { 'few' => 'deny' }
    assert(errs(ch).any? { |e| e.include?('results.dawn is not a timing id') })
  end

  test 'a table with no approval cell cannot be won' do
    ch = choice
    ch['results']['night']['flood'] = 'deny'
    assert(errs(ch).any? { |e| e.include?('no cell that ends in an approval') })
  end

  test 'approve_reported counts as an approval' do
    ch = choice
    ch['results']['night']['flood'] = 'approve_reported'
    ch['outcomes']['approve_reported'] = 'x'
    assert_empty errs(ch)
  end

  test 'outcomes text is needed for each kind the table uses' do
    ch = choice
    ch['outcomes'].delete('none')
    assert(errs(ch).any? { |e| e.include?('outcomes.none is missing') })
    ch['outcomes'] = nil
    assert(errs(ch).any? { |e| e.include?('outcomes must be an object') })
  end

  test 'a kind the table does not use needs no text' do
    ch = choice
    ch['outcomes'].delete('approve_reported')
    assert_empty errs(ch)
  end

  test 'results must be an object' do
    ch = choice
    ch['results'] = []
    assert(errs(ch).any? { |e| e.include?('must be an object') })
  end

  test 'decision_checks needs no timing outcome when results is set' do
    issues = A.decision_checks(mfa(choice))
    assert_empty issues.grep(/ERROR/), issues.inspect
  end

  test 'decision_checks still needs timing outcome without a results table' do
    ch = choice
    ch.delete('results')
    ch.delete('outcomes')
    issues = A.decision_checks(mfa(ch)).grep(/ERROR/)
    assert(issues.any? { |e| e.include?('outcome') }, issues.inspect)
  end
end
