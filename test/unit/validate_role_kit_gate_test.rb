# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# check_npc_give_requires against the start kit: an item everybody starts with makes the gate pointless (ERROR);
# one that only some roles start with is still earned by the rest (WARNING).
class ValidateRoleKitGateTest < ActiveSupport::TestCase
  BOX = { 'type' => 'phone', 'id' => 'kit_box', 'name' => 'Test box' }.freeze
  FLASK = { 'type' => 'notes', 'id' => 'flask', 'name' => 'Flask' }.freeze

  def issues(shared: [], roles: nil)
    data = {
      'globalVariables' => { 'box_earned' => false },
      'startItemsInInventory' => shared.map(&:dup),
      'rooms' => { 'hall' => { 'npcs' => [{
        'id' => 'giver', 'itemsHeld' => [BOX.merge('takeable' => true, 'giveRequires' => { 'serverGlobal' => 'box_earned' })]
      }] } }
    }
    data['playerRoles'] = roles.map { |id, items| { 'id' => id, 'items' => items.map(&:dup) } } if roles
    fold_in_player_role_items!(data)
    check_npc_give_requires(data).grep(/starts? with the same item|same id|same lock/)
  end

  def assert_level(level, list)
    assert_equal 1, list.size, list.inspect
    assert_includes list.first, level
  end

  test 'an item in the shared start kit is an error, with no roles at all' do
    assert_level 'ERROR: rooms/hall', issues(shared: [BOX])
  end

  test 'an item in one role only is a warning that names the role' do
    list = issues(roles: { 'hacker' => [BOX], 'examiner' => [FLASK], 'eye' => [] })
    assert_level 'WARNING', list
    assert_includes list.first, 'hacker'
    assert_not_includes list.first, 'examiner'
  end

  test 'an item in every role is an error' do
    assert_level 'ERROR', issues(roles: { 'hacker' => [BOX], 'examiner' => [FLASK, BOX] })
  end

  test 'a shared item that one role repeats is still an error' do
    list = issues(shared: [BOX], roles: { 'hacker' => [BOX], 'examiner' => [] })
    assert(list.any? { |i| i.include?('ERROR') && i.include?('startItemsInInventory') }, list.inspect)
  end

  test 'no roles and nothing in the start kit says nothing' do
    assert_empty issues
    assert_empty issues(shared: [FLASK], roles: { 'hacker' => [FLASK], 'examiner' => [] })
  end
end
