require 'test_helper'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/mail'
require_relative '../../scripts/validate_social/awareness'

# sheet-marker params.callerGlobals: every target must be a declared string global.
class ValidateAwarenessCallerGlobalsTest < ActiveSupport::TestCase
  A = ValidateSocial::Awareness
  Ctx = Struct.new(:all_globals)

  def run_check(globals, map)
    issues = []
    A.play_caller_globals_checks(Ctx.new(globals), { 'params' => { 'callerGlobals' => map } }, issues)
    issues
  end

  test 'declared string globals pass' do
    assert_empty run_check({ 'v_name' => '', 'v_pay' => '' }, { 'name' => 'v_name', 'payrollNumber' => 'v_pay' })
  end

  test 'an undeclared target is an error' do
    out = run_check({ 'v_name' => '' }, { 'name' => 'v_name', 'startDate' => 'v_start' })
    assert(out.any? { |e| e.include?("callerGlobals.startDate 'v_start' is not a declared global") }, out.inspect)
  end

  test 'a non-string declaration is an error' do
    out = run_check({ 'v_name' => false }, { 'name' => 'v_name' })
    assert(out.any? { |e| e.include?('must be declared as a string') }, out.inspect)
  end

  test 'no callerGlobals is fine' do
    issues = []
    A.play_caller_globals_checks(Ctx.new({}), { 'params' => { 'mode' => 'taker' } }, issues)
    assert_empty issues
  end

  test 'a key that is not name, first or a sheet column is an error' do
    out = run_check({ 'v_name' => '', 'v_pay' => '' }, { 'name' => 'v_name', 'payroll' => 'v_pay' })
    assert(out.any? { |e| e.include?("callerGlobals.payroll is not 'name', 'first' or a sheet column key") }, out.inspect)
  end

  test 'a column key of the default sheet passes, and so does a key of the play sheet' do
    assert_empty run_check({ 'v_pay' => '' }, { 'payrollNumber' => 'v_pay' })
    issues = []
    play = { 'params' => { 'sheet' => { 'columns' => [{ 'key' => 'badge' }] }, 'callerGlobals' => { 'badge' => 'v_b' } } }
    A.play_caller_globals_checks(Ctx.new({ 'v_b' => '' }), play, issues)
    assert_empty issues
    play['params']['callerGlobals'] = { 'payrollNumber' => 'v_b' }
    out = []
    A.play_caller_globals_checks(Ctx.new({ 'v_b' => '' }), play, out)
    assert(out.any? { |e| e.include?('payrollNumber is not') }, out.inspect)
  end

  def token_issues(globals, msg)
    A.global_token_checks(Ctx.new(globals), { 'id' => 's1', 'messages' => [msg.merge('id' => 'm1')] })
  end

  test 'a token naming an undeclared global with no fallback is an error' do
    out = token_issues({}, { 'body' => 'For {global:v_name}, hello' })
    assert(out.any? { |e| e.include?('{global:v_name}') && e.include?('not declared') }, out.inspect)
  end

  test 'a token with a fallback, or naming a declared global, passes' do
    assert_empty token_issues({}, { 'body' => 'For {global:v_name|Priya Nair}' })
    assert_empty token_issues({ 'v_name' => '' }, { 'body' => 'For {global:v_name}' })
  end

  def token_issues_with_scenario(globals, scenario, msg)
    ctx = Struct.new(:all_globals, :json).new(globals, scenario)
    A.global_token_checks(ctx, { 'id' => 's1', 'messages' => [msg.merge('id' => 'm1')] })
  end

  test 'a declared empty global that nothing writes and no fallback is an error' do
    out = token_issues_with_scenario({ 'v_name' => '' }, { 'globalVariables' => { 'v_name' => '' } }, { 'body' => 'For {global:v_name}' })
    assert(out.any? { |e| e.include?('{global:v_name}') && e.include?('no callerGlobals value') }, out.inspect)
  end

  test 'a declared empty global written by a callerGlobals value, or with a fallback, passes' do
    sc = { 'x' => [{ 'params' => { 'callerGlobals' => { 'name' => 'v_name' } } }] }
    assert_empty token_issues_with_scenario({ 'v_name' => '' }, sc, { 'body' => 'For {global:v_name}' })
    assert_empty token_issues_with_scenario({ 'v_name' => '' }, {}, { 'body' => 'For {global:v_name|Priya}' })
  end

  test 'a token in the subject is a warning' do
    out = token_issues({ 'v_name' => '' }, { 'subject' => 'Re {global:v_name|Priya}' })
    assert(out.any? { |e| e.start_with?('⚠️') && e.include?('subject') }, out.inspect)
  end

  test 'a token in a field other than body is a warning' do
    out = token_issues({ 'v_name' => '' }, { 'body' => 'x', 'truth' => { 'ifTrusted' => 'Send to {global:v_name|Priya}' } })
    assert(out.any? { |e| e.start_with?('⚠️') && e.include?('truth.ifTrusted') && e.include?('only filled in body') }, out.inspect)
  end
end
