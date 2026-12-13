require 'test_helper'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/mail'
require_relative '../../scripts/validate_social/awareness'

# B1: per-key word budgets for the CA shells' feedback copy. WARN only, PINNED shells skipped.
class ValidateAwarenessTextBudgetTest < ActiveSupport::TestCase
  A = ValidateSocial::Awareness
  Ctx = Struct.new(:social, :scenario_dir)

  def words(count)
    Array.new(count) { |i| "w#{i}" }.join(' ')
  end

  def triage_msg(id, truth)
    { 'id' => id, 'truth' => truth }
  end

  def run_check(social, ep: { 'id' => 'e1_x' }, dir: nil)
    A.text_budget_checks(Ctx.new(social, dir), ep)
  end

  def set_with(truth, key_id: 'e1_key')
    {
      'triageSets' => [{ 'id' => 'e1_set', 'outcome' => { 'messageGlobals' => { key_id => 'kit_key_caught' } },
                         'messages' => [triage_msg('e1_key', truth), triage_msg('e1_other', truth)] }]
    }
  end

  test 'a value over budget is a warning naming key, path, count and budget' do
    out = run_check(set_with('reportReply' => words(46)))
    assert_equal 2, out.length, out.inspect
    msg = out.first
    assert_includes msg, 'text budget: reportReply'
    assert_includes msg, 'social.triageSets[0].messages[0].truth.reportReply'
    assert_includes msg, 'is 46 words; budget 45'
  end

  test 'a value at the budget passes' do
    assert_empty run_check(set_with('reportReply' => words(45), 'ifTrusted' => words(40)))
  end

  test 'placeholders and ERB tags count as one word and slot values are skipped' do
    text = "#{words(44)} {n}"
    assert_empty run_check('strings' => { 'teamLine' => "#{words(34)} {n}", 'endCardHabit' => "#{words(19)} <%= x %>" })
    assert_empty run_check('strings' => { 'mondayCard' => 'slot:customer_report_route' })
    assert_equal 45, A.budget_words(text)
  end

  test 'object values are counted one by one' do
    out = run_check(set_with('whyFine' => { 'default' => words(50), 'sender' => words(51) }).merge(
                      'strings' => { 'flipDefenderLineByChoice' => { 'a' => words(60), 'b' => words(61) } }))
    paths = out.map { |o| o[/at (\S+) is/, 1] }
    assert_includes paths, 'social.triageSets[0].messages[0].truth.whyFine.sender'
    assert_includes paths, 'social.strings.flipDefenderLineByChoice.b'
    assert_equal 3, out.length, out.inspect
  end

  test 'the flipDefenderLine budget is 60' do
    assert_empty run_check('strings' => { 'flipDefenderLine' => words(60) })
    assert_equal 1, run_check('strings' => { 'flipDefenderLine' => words(61) }).length
  end

  test 'the key message ifTrusted keeps 40 without a slip beat and takes 30 with one' do
    social = set_with('ifTrusted' => words(35))
    assert_empty run_check(social)
    ep = { 'id' => 'e1_x', 'stepAways' => [{ 'id' => 'b', 'slipGlobal' => 'kit_key_caught' }] }
    out = run_check(social, ep: ep)
    assert_equal 1, out.length, out.inspect
    assert_includes out.first, 'messages[0].truth.ifTrusted is 35 words; budget 30'
  end

  test 'a beat with a non-string slipGlobal does not switch the key rule on' do
    ep = { 'id' => 'e1_x', 'stepAways' => [{ 'id' => 'b', 'slipGlobal' => true }] }
    assert_empty run_check(set_with('ifTrusted' => words(35)), ep: ep)
  end

  test 'PINNED shells are skipped by episode id and by folder' do
    long = { 'strings' => { 'mondayCard' => words(200) } }
    %w[ca_pre_helpdesk_ab ca_post_helpdesk_ab ca_annual_x room_aw_office].each do |name|
      assert_empty run_check(long, ep: { 'id' => name })
      assert_empty run_check(long, dir: "/repo/scenarios/#{name}")
    end
    assert_equal 1, run_check(long, ep: { 'id' => 'e1_x' }, dir: '/repo/scenarios/ca01_invoice_fraud').length
  end

  test 'budget issues are warnings, never errors' do
    out = run_check('strings' => { 'mondayCard' => words(200) })
    assert(out.none? { |o| ValidateSocial.error?(o) }, out.inspect)
  end
end
