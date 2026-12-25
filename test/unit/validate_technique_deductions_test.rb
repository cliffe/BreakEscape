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
    fold_in_technique_deduction_items!(data)
    assert_equal ['card_shared_accounts'], data['startItemsInInventory'].map { |i| i['id'] }
    fold_in_technique_deduction_items!(data)
    assert_equal 1, data['startItemsInInventory'].size
  end

  test 'what it refuses' do
    assert_match(/three options/, issues { |_, d| d['options'].pop })
    assert_match(/not one of its option ids/, issues { |_, d| d['answer'] = 'nope' })
    assert_match(/repeats an option id/, issues { |_, d| d['options'][1]['id'] = 'late' })
    assert_match(/technique_card/, issues { |_, d| d['item']['type'] = 'notes' })
    assert_match(/does not declare/, issues { |_, d| d['item']['technique_card'] = 'nope' })
    assert_match(/droppable/, issues { |_, d| d['item']['droppable'] = true })
    assert_match(/unknown kind/, issues { |_, d| d['evidence'][0]['kind'] = 'guessed' })
    assert_match(/does not declare/, issues { |_, d| d['evidence'][0]['id'] = 'nope' })
    assert_match(/does not declare/, issues { |_, d| d['evidence'][1]['id'] = 'nope' })
    assert_match(/trackLogReads/, issues { |s, _| s['social'] = {} })
    assert_match(/at least one piece/, issues { |_, d| d['evidence'] = [] })
    assert_match(/repeats the id/, issues { |s, d| s['techniqueDeductions'] << d.deep_dup })
  end
end
