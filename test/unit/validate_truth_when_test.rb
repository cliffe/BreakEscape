# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/mail'
require_relative '../../scripts/validate_social/triage'
require_relative '../../scripts/validate_social/awareness'

# m-10 and m-14 copy conditions: per-message `truthWhen`, `strings.defendIntro[]` and
# `concernForm.strings.launchText[]` carry a global condition the engine reads with the action-condition
# grammar, so the validator applies the same check to each, and warns on an unknown truth patch key.
class ValidateTruthWhenTest < ActiveSupport::TestCase
  T = ValidateSocial::Triage
  A = ValidateSocial::Awareness
  Ctx = Struct.new(:all_globals)

  def ctx
    Ctx.new('seen' => false, 'kit_x' => false)
  end

  def msgs
    [{ 'id' => 'm_a' }, { 'id' => 'm-b' }, { 'id' => 'm_c' }]
  end

  def check(entries, id = 'm_c')
    m = { 'id' => id, 'truthWhen' => entries }
    T.truth_when_checks(ctx, m, "set.messages[#{id}]", msgs)
  end

  def errs(list)
    list.grep(/❌/)
  end

  def warns(list)
    list.grep(/⚠️/)
  end

  test 'a well formed truthWhen passes' do
    out = check([{ 'condition' => 'globalVars.seen === true && globalVars.kit_x !== true', 'truth' => { 'isPhish' => true, 'ifTrusted' => 'x' } },
                 { 'condition' => "globalVars.sort_m_a === 'delete'", 'truth' => { 'reportReply' => 'y' } }])
    assert_empty out
  end

  test 'a malformed condition is an error' do
    out = errs(check([{ 'condition' => 'globalVars.seen == true', 'truth' => { 'isPhish' => true } }]))
    assert(out.any? { |e| e.include?('truthWhen[0].condition') && e.include?('cannot read') }, out.inspect)
  end

  test 'a condition that is not a string, and an empty one, are errors' do
    assert(errs(check([{ 'condition' => 3, 'truth' => {} }])).any? { |e| e.include?('is not a string') })
    assert(errs(check([{ 'condition' => '', 'truth' => {} }])).any? { |e| e.include?('is empty') })
    assert(errs(check([{ 'truth' => {} }])).any? { |e| e.include?('is not a string') })
  end

  test 'an unknown truth patch key is a warning and a known one is not' do
    out = check([{ 'condition' => 'globalVars.seen', 'truth' => { 'isPhsh' => true, 'ifTrusted' => 'x', '_note' => 'ok' } }])
    assert_equal 1, warns(out).size, out.inspect
    assert_includes warns(out).first, 'isPhsh'
    assert_empty errs(out)
  end

  test 'a patch that is not an object is an error' do
    assert(errs(check([{ 'condition' => 'globalVars.seen', 'truth' => 'x' }])).any? { |e| e.include?('truth must be an object') })
    assert(errs(T.truth_when_checks(ctx, { 'id' => 'm_c', 'truthWhen' => 'nope' }, 'w', msgs)).any? { |e| e.include?('must be an array') })
  end

  test 'sort_ on a hyphenated message id is an error' do
    out = errs(check([{ 'condition' => "globalVars.sort_m-b === 'delete'", 'truth' => { 'isPhish' => true } }]))
    assert(out.any? { |e| e.include?("sort_m-b") }, out.inspect)
  end

  test 'a sort_ name that is no message id of the set is a warning' do
    out = check([{ 'condition' => "globalVars.sort_nothing === 'delete'", 'truth' => { 'isPhish' => true } }])
    assert(warns(out).any? { |w| w.include?('sort_nothing') }, out.inspect)
  end

  test 'an undeclared global is a warning' do
    out = check([{ 'condition' => 'globalVars.nope', 'truth' => { 'isPhish' => true } }])
    assert(warns(out).any? { |w| w.include?('globalVars.nope') }, out.inspect)
  end

  test 'defendIntro and launchText arrays get the condition check' do
    list = [{ 'condition' => 'globalVars.seen &&', 'text' => 'a' }, { 'text' => 'b' }]
    out = errs(A.copy_array_checks(ctx, 'strings.defendIntro', list))
    assert(out.any? { |e| e.include?('strings.defendIntro[0].condition') && e.include?('empty term') }, out.inspect)
    out = errs(A.concern_form_config_checks({ 'strings' => { 'launchText' => [{ 'condition' => 'seen', 'text' => 'a' }] } }, ctx))
    assert(out.any? { |e| e.include?('concernForm.strings.launchText[0].condition') }, out.inspect)
  end

  test 'a copy array with empty text, or only conditioned entries, is reported' do
    assert(errs(A.copy_array_checks(ctx, 'strings.defendIntro', [{ 'text' => ' ' }])).any? { |e| e.include?('text is empty') })
    assert(warns(A.copy_array_checks(ctx, 'strings.defendIntro', [{ 'condition' => 'globalVars.seen', 'text' => 'a' }])).any? { |w| w.include?('none holds') })
    assert_empty A.copy_array_checks(ctx, 'strings.defendIntro', [{ 'condition' => 'globalVars.seen', 'text' => 'a' }, { 'text' => 'b' }])
  end

  test "'||' in these conditions is not flagged by the '&&'-only warning" do
    sc = { 'social' => { 'triageSets' => [{ 'messages' => [{ 'truthWhen' => [{ 'condition' => 'globalVars.a || globalVars.b', 'truth' => {} }] }] }],
                         'awarenessEpisode' => { 'strings' => { 'defendIntro' => [{ 'condition' => 'globalVars.a || globalVars.b', 'text' => 'x' }] } } } }
    assert_empty check_or_in_global_conditions(sc)
  end
end
