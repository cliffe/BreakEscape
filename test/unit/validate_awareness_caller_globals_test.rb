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
end
