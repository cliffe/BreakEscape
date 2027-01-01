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

  test 'needsTag, a wrong blank type and a bad giver are errors, a onceOnly card capture are errors' do
    issues = check_writable_cards(scenario do |d|
      d['writableCards']['cards'][0]['item']['needsTag'] = 'x'
      d['writableCards']['giver'] = { 'npcId' => 'nobody', 'requires' => 'no_such_global' }
      d['startItemsInInventory'][0]['type'] = 'notes'
      d['rooms']['front_room']['npcs'][0]['eventMappings'][0]['onceOnly'] = true
    end)
    text = issues.join("\n")
    ['needsTag', 'blank_card', 'giver/npcId', 'giver/requires', 'onceOnly'].each { |part| assert_includes text, part }
    assert_empty issues.grep(/WARNING/)
  end

  test 'a needsTag is allowed when a receptacle in a room accepts it' do
    issues = check_writable_cards(scenario do |d|
      d['writableCards']['cards'][0]['item']['needsTag'] = 'x'
      (d['rooms']['front_room']['objects'] ||= []) << { 'type' => 'sideboard', 'id' => 'drum', 'affordance' => { 'accepts' => ['x'] } }
    end)
    assert_empty issues.grep(/needsTag/)
  end

  test 'a blank placed outside the start items and role kits is an error' do
    issues = check_writable_cards(scenario do |d|
      d['rooms']['front_room']['objects'] ||= []
      d['rooms']['front_room']['objects'] << d['startItemsInInventory'].find { |i| i['id'] == 'test_blank' }.dup
    end).join("\n")
    assert_includes issues, 'can never be picked up'

    assert_empty check_writable_cards(scenario do |d|
      blank = d['startItemsInInventory'].find { |i| i['id'] == 'test_blank' }.dup
      d['startItemsInInventory'].reject! { |i| i['id'] == 'test_blank' }
      d['playerRoles'] = [{ 'id' => 'r', 'items' => [blank] }]
    end)
  end

  test 'flawed pages with neither a giver nor a printHost are an error' do
    issues = check_writable_cards(scenario do |d|
      d['writableCards'].delete('giver')
      d['writableCards'].delete('printHost')
    end).join("\n")
    assert_includes issues, 'could not be replaced'
  end

  EXTRA = { 'type' => 'blank_card', 'id' => 'extra_blank_a', 'name' => 'Raffle card', 'takeable' => true,
            'giveRequires' => { 'npcMet' => 'test_bea' } }.freeze

  def with_extras(ids, held = [EXTRA])
    scenario do |d|
      d['rooms']['front_room']['npcs'][0]['itemsHeld'] = held.map(&:deep_dup)
      d['writableCards']['extraBlanks'] = ids
      yield d if block_given?
    end
  end

  test 'extraBlanks: an NPC-held, gated blank passes the checks and the schema' do
    data = with_extras(['extra_blank_a'])
    assert_empty check_writable_cards(data)
    assert_empty validate_json(data, SCHEMA).grep(/writableCards/)
  end

  test 'extraBlanks: an id no item has, one no NPC holds, a repeat, the main blank and no giveRequires are errors' do
    placed = EXTRA.except('giveRequires').merge('id' => 'placed_blank')
    text = check_writable_cards(with_extras(%w[extra_blank_a extra_blank_a nothing_here test_blank placed_blank]) do |d|
      (d['rooms']['front_room']['objects'] ||= []) << placed
    end).join("\n")
    ["repeats 'extra_blank_a'", "'nothing_here', which no item has", "lists the main blank 'test_blank'",
     "'placed_blank', which no NPC holds"].each { |part| assert_includes text, part }

    ungated = check_writable_cards(with_extras(['extra_blank_a'], [EXTRA.except('giveRequires')])).join("\n")
    assert_includes ungated, 'needs a \'giveRequires\''
    assert_includes check_writable_cards(with_extras('extra_blank_a')).join("\n"), 'must be a list'
  end

  test 'the schema refuses unknown keys and a card with no item' do
    errors = validate_json(scenario { |d| d['writableCards']['cards'][0] = { 'member' => 'x', 'name' => 'X', 'pin' => 1 } }, SCHEMA)
    assert errors.grep(/writableCards/).any?
  end

  test 'a page label that gives the answer away is warned about, a neutral one is not' do
    issues = check_writable_cards(scenario do |d|
      d['writableCards']['pageVersions'].first['label'] = 'The good page'
    end)
    assert(issues.any? { |i| i.include?('WARNING') && i.include?('The good page') })
    neutral = check_writable_cards(scenario do |d|
      d['writableCards']['pageVersions'].each_with_index { |v, i| v['label'] = "Page #{i + 1}" }
    end)
    assert_empty neutral
  end
end
