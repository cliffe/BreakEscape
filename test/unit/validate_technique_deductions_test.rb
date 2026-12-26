# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../support/deduce_scenario'

# EH1 techniqueDeductions: the validator's checks and the schema's shape.
class ValidateTechniqueDeductionsTest < ActiveSupport::TestCase
  SCHEMA = File.expand_path('../../scripts/scenario-schema.json', __dir__)

  def scenario
    data = DeduceScenario.data
    yield data, data['techniqueDeductions'].first if block_given?
    data
  end

  def issues(&block)
    check_technique_deductions(scenario(&block)).join("\n")
  end

  test 'the test scenario passes, and a mission without the block is not touched' do
    assert_empty check_technique_deductions(scenario)
    assert_empty validate_json(scenario, SCHEMA).grep(/techniqueDeductions/)
    assert_empty check_technique_deductions('rooms' => {})
  end

  test 'the kinds are the ones the server reads' do
    assert_equal BreakEscape::QuestEvidence::EVIDENCE_KINDS, TECHNIQUE_EVIDENCE_KINDS
    schema = JSON.parse(File.read(SCHEMA))
    assert_equal TECHNIQUE_EVIDENCE_KINDS,
                 schema.dig('properties', 'techniqueDeductions', 'items', 'properties', 'evidence', 'items',
                            'properties', 'kind', 'enum')
  end

  test 'the card only a deduction gives is folded in once, and not when placed elsewhere' do
    data = scenario
    before = Array(data['startItemsInInventory']).map { |i| i['id'] }
    assert_not_includes before, 'card_shared_accounts'
    fold_in_technique_deduction_items!(data)
    after = data['startItemsInInventory'].map { |i| i['id'] }
    assert_equal ['card_shared_accounts'], after - before
    fold_in_technique_deduction_items!(data)
    assert_equal before.size + 1, data['startItemsInInventory'].size
  end

  test 'what it refuses' do
    assert_match(/three options/, issues { |_, d| d['options'].pop })
    assert_match(/not one of its option ids/, issues { |_, d| d['answer'] = 'nope' })
    assert_match(/repeats an option id/, issues { |_, d| d['options'][1]['id'] = 'late' })
    assert_match(/technique_card/, issues { |_, d| d['item']['type'] = 'notes' })
    assert_match(/does not declare/, issues { |_, d| d['item']['technique_card'] = 'nope' })
    assert_match(/droppable/, issues { |_, d| d['item']['droppable'] = true })
    assert_match(/unknown kind/, issues { |_, d| d['evidence'][0]['kind'] = 'guessed' })
    assert_match(/no player can hold/, issues { |_, d| d['evidence'][0]['id'] = 'nope' })
    assert_match(/does not declare/, issues { |_, d| d['evidence'][1]['id'] = 'nope' })
    assert_match(/trackLogReads/, issues { |s, _| s['social'] = {} })
    assert_match(/at least one piece/, issues { |_, d| d['evidence'] = [] })
    assert_match(/repeats the id/, issues { |s, d| s['techniqueDeductions'] << d.deep_dup })
  end

  test 'replies: a string under 240 characters, and the right option should have one' do
    assert_match(/no 'reply' on the right option/, issues { |_, d| d['options'][1].delete('reply') })
    assert_no_match(/reply/, issues { |_, d| d['options'][0].delete('reply') })
    [7, '', 'a' * 240].each do |bad|
      data = scenario { |_, d| d['options'][0]['reply'] = bad }
      assert_not_empty validate_json(data, SCHEMA).grep(/reply/), bad.inspect[0, 20]
    end
    assert_empty validate_json(scenario { |_, d| d['options'][0]['reply'] = 'a' * 239 }, SCHEMA).grep(/reply/)
  end

  def evidence(kind, id)
    issues { |_, d| d['evidence'] = [{ 'kind' => kind, 'id' => id }] }
  end

  test 'evidence that could never be met is refused, kind by kind' do
    assert_match(/no player can hold/, evidence('held', 'front_room'))
    assert_match(/no player can hold/, evidence('held', 'signin_terminal'))
    assert_match(/locked: true/, evidence('unlocked', 'staff_rota'))
    assert_match(/not a sign-in PC/, evidence('signed_in', 'signin_terminal'))
    assert_match(/not an account holder/, evidence('cracked', 's1'))
    assert_match(/helpdesk can reset/, evidence('helpdesk_reset', 'front_room'))
    assert_match(/imported global/, issues do |s, d|
      s['importGlobals'] = [{ 'from' => 'm06_follow_the_money', 'var' => 'assets_seized' }]
      d['evidence'] = [{ 'kind' => 'talked', 'id' => 'm06_assets_seized' }]
    end)
  end

  test 'evidence that can be met passes' do
    data = scenario do |s, d|
      s['rooms']['front_room']['locked'] = true
      s['rooms']['front_room']['objects'] << { 'type' => 'pc', 'id' => 'desk_pc', 'lockType' => 'login' }
      s['rooms']['front_room']['npcs'] = [{ 'id' => 'ann', 'creds' => { 'username' => 'ann' } }]
      s['helpdesks'] = { 'desk' => {} }
      d['evidence'] = [%w[held staff_rota], %w[unlocked front_room], %w[signed_in desk_pc], %w[cracked ann],
                       %w[helpdesk_reset ann]].map { |kind, id| { 'kind' => kind, 'id' => id } }
    end
    assert_empty check_technique_deductions(data)
  end

  test 'a talked-only question warns, and a second home, a shared card or a repeated label are errors' do
    text = issues do |s, d|
      s['globalVariables'] = { 'told' => false }
      d['evidence'] = [{ 'kind' => 'talked', 'id' => 'told' }]
    end
    assert_match(/WARNING.*talked evidence alone/, text)
    assert_match(/question would be bypassed/, issues { |s, d| s['rooms']['front_room']['objects'] << d['item'].dup })
    refute_match(/question would be bypassed/, issues do |s, d|
      s['playerRoles'] = [{ 'id' => 'r', 'items' => [d['item'].dup] }]
      fold_in_player_role_items!(s)
    end)
    assert_match(/card id 'card_shared_accounts' of another/, issues do |s, d|
      s['techniqueDeductions'] << d.deep_dup.merge('id' => 'two')
    end)
    assert_match(/repeats an option label/, issues { |_, d| d['options'][1]['label'] = d['options'][0]['label'].upcase })
  end
end
