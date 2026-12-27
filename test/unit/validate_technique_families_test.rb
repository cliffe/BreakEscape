require 'test_helper'
require 'json'
require_relative '../../scripts/validate_scenario'
require_relative '../support/network_ops_scenario'

# EH1 knack, validator side: technique families and knackMachines. Only the family rules' messages are
# read; the fixture's other rules belong to other tests.
class ValidateTechniqueFamiliesTest < ActiveSupport::TestCase
  def data
    NetworkOpsScenario.techniques_scenario
  end

  def card(scenario)
    scenario['techniques']['factory_accounts']
  end

  def weakness(scenario)
    scenario['hosts']['print_srv']['services'].first['weaknesses'].first
  end

  def family_issues(scenario)
    check_network_ops(scenario).grep(/famil|knackMachines/i)
  end

  def assert_issue(scenario, level, text)
    out = family_issues(scenario)
    assert(out.any? { |line| line.include?(level) && line.include?(text) }, "expected #{level} #{text.inspect}, got:\n#{out.join("\n")}")
  end

  test 'built-in and declared families raise nothing' do
    s = data
    s['techniqueFamilies'] = { 'house_rule' => 'House rule' }
    s['knackMachines'] = 2
    card(s)['worksOn']['families'] = %w[shared house_rule]
    weakness(s)['family'] = 'house_rule'
    assert_equal [], family_issues(s).grep(/ERROR/)
    refute(family_issues(s).any? { |line| line.include?("'spool_default'") })
  end

  test 'an unknown family is an error on a card, a weakness and a decoy' do
    s = data
    card(s)['worksOn']['families'] = %w[ghost]
    assert_issue(s, 'ERROR', "family 'ghost'")
    s = data
    weakness(s)['family'] = 'ghost'
    assert_issue(s, 'ERROR', "weakness 'spool_default': family 'ghost'")
    s = data
    s['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }['services']
     .find { |svc| svc['name'] == 'web' }['decoys'].first['family'] = 7
    assert_issue(s, 'ERROR', "decoy 'old_banner': family '7'")
  end

  test 'a badly shaped card list, family map or knackMachines is an error' do
    [[], 'shared', %w[shared leftover pairing service_mode common_password]].each do |bad|
      s = data
      card(s)['worksOn']['families'] = bad
      assert_issue(s, 'ERROR', 'worksOn.families must be a list')
    end
    assert_issue(data.merge('techniqueFamilies' => []), 'ERROR', 'must be a map')
    assert_issue(data.merge('techniqueFamilies' => { 'Bad Id<' => 'x' }), 'ERROR', 'must match')
    assert_issue(data.merge('techniqueFamilies' => { 'ok' => 'x' * 41 }), 'ERROR', 'plain name')
    assert_issue(data.merge('techniqueFamilies' => (1..17).to_h { |n| ["f#{n}", 'x'] }), 'ERROR', 'at most 16')
    [0, 9, '2'].each { |bad| assert_issue(data.merge('knackMachines' => bad), 'ERROR', 'whole number from 1 to 8') }
  end

  test 'a family entry may carry a short about, and nothing else' do
    ok = data.merge('techniqueFamilies' => { 'ok' => { 'name' => 'House rule', 'about' => 'a' * 80 } })
    assert_equal [], check_network_ops(ok).grep(/techniqueFamilies/)
    { { 'name' => 'x', 'about' => 'a' * 81 } => '1 to 80', { 'name' => 'x', 'about' => '' } => '1 to 80',
      { 'name' => 'x', 'other' => 1 } => 'only `name` and `about`', { 'about' => 'y' } => 'plain name' }.each do |bad, message|
      assert_issue(data.merge('techniqueFamilies' => { 'ok' => bad }), 'ERROR', message)
    end
  end

  test 'a family with no card to fit it warns, and only in a scenario that uses families' do
    s = data
    s['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }['services']
     .find { |svc| svc['name'] == 'web' }['weaknesses'].find { |w| w['id'] == 'quiet_leak' }['family'] = 'pairing'
    assert_issue(s, 'WARNING', "weakness 'quiet_leak': no technique card fits")
    assert_equal [], family_issues(data)
  end

  # The setting's own messages: the fixture's quiet_leak grants nothing on purpose, which is its own rule.
  def hint_setting_issues(scenario)
    check_network_ops(scenario).grep(/techniqueHints/).grep_v(/grants nothing/)
  end

  test 'techniqueHints takes only ask and show' do
    %w[ask show].each do |value|
      assert_empty hint_setting_issues(data.merge('techniqueHints' => value))
    end
    ['always', '', nil, true].each do |value|
      assert_equal 1, hint_setting_issues(data.merge('techniqueHints' => value)).length, value.inspect
    end
    assert_equal 1, hint_setting_issues({ 'techniqueHints' => 'on' }).length
  end

  test 'a weakness that grants nothing warns, and is an error once techniqueHints is set' do
    nothing = ->(s) { check_network_ops(s).grep(/'quiet_leak': grants nothing/) }
    assert_equal [true], (nothing.call(data).map { |line| line.include?('WARNING') })
    assert_equal [true], (nothing.call(data.merge('techniqueHints' => 'ask')).map { |line| line.include?('ERROR') })
  end

  def silent(scenario)
    check_network_ops(scenario).grep(/no technique card fits it, so with `techniqueHints`/)
  end

  test 'with techniqueHints a weakness or decoy no card fits warns, once' do
    s = data
    web = s['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }['services'].find { |svc| svc['name'] == 'web' }
    web['weaknesses'].find { |w| w['id'] == 'quiet_leak' }['class'] = 'physical'
    web['decoys'].first['class'] = 'physical'
    assert_empty silent(s), 'no setting, no warning'
    %w[ask show].each do |value|
      out = silent(s.merge('techniqueHints' => value))
      assert_equal 1, out.grep(/WARNING.*weakness 'quiet_leak'/).length, out.join("\n")
      assert_equal 1, out.grep(/WARNING.*decoy 'old_banner'/).length, out.join("\n")
    end
    # The family check's warning is not repeated.
    web['weaknesses'].find { |w| w['id'] == 'quiet_leak' }['family'] = 'pairing'
    lines = check_network_ops(s.merge('techniqueHints' => 'ask')).grep(/'quiet_leak': no technique card fits/)
    assert_equal 1, lines.length, lines.join("\n")
  end
end
