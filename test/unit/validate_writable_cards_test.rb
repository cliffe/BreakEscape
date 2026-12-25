# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../support/blank_cards_scenario'

# EH1 writableCards: the validator's checks and the schema's shape.
class ValidateWritableCardsTest < ActiveSupport::TestCase
  SCHEMA = File.expand_path('../../scripts/scenario-schema.json', __dir__)

  def scenario
    data = BlankCardsScenario.data
    yield data if block_given?
    data
  end

  test 'the test scenario passes, and a mission without the block is not touched' do
    assert_empty check_writable_cards(scenario)
    assert_empty validate_json(scenario, SCHEMA).grep(/writableCards/)

    data = { 'startItemsInInventory' => [] }
    assert_empty check_writable_cards(data)
    fold_in_writable_cards!(data)
    assert_equal({ 'startItemsInInventory' => [] }, data)
  end

  test 'bad references, repeats, placed cards and versions are errors' do
    issues = check_writable_cards(scenario do |d|
      config = d['writableCards']
      config['blankItem'] = 'nothing'
      config['printHost'] = 'nowhere'
      config['cards'][1]['member'] = 'test_ada'
      config['cards'][1]['item']['droppable'] = false
      d['startItemsInInventory'] << config['cards'][0]['item'].dup
      config['pageVersions'].each { |v| v.delete('flaw') }
    end).join("\n")
    ['blankItem', 'printHost', 'repeats the member', 'droppable', 'placed elsewhere', 'exactly one'].each do |text|
      assert_includes issues, text
    end
  end

  test 'needsTag, a wrong blank type and a bad giver are errors, a onceOnly card capture a warning' do
    issues = check_writable_cards(scenario do |d|
      d['writableCards']['cards'][0]['item']['needsTag'] = 'x'
      d['writableCards']['giver'] = { 'npcId' => 'nobody', 'requires' => 'no_such_global' }
      d['startItemsInInventory'][0]['type'] = 'notes'
      d['rooms']['front_room']['npcs'][0]['eventMappings'][0]['onceOnly'] = true
    end)
    text = issues.join("\n")
    ['needsTag', 'blank_card', 'giver/npcId', 'giver/requires', 'onceOnly'].each { |part| assert_includes text, part }
    assert_equal 1, issues.count { |i| i.include?('WARNING') }
  end

  test 'the schema refuses unknown keys and a card with no item' do
    errors = validate_json(scenario { |d| d['writableCards']['cards'][0] = { 'member' => 'x', 'name' => 'X', 'pin' => 1 } }, SCHEMA)
    assert errors.grep(/writableCards/).any?
  end
end
