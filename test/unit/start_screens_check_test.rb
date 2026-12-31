# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_player_roles'

# EH start screens: the validator checks starting techniques only when startScreens is true.
class StartScreensCheckTest < ActiveSupport::TestCase
  def data(entry = { 'group' => 'hacking', 'sentence' => 'Does a thing.' }, flag: true)
    { 'startScreens' => flag, 'techniques' => { 't1' => entry },
      'startItemsInInventory' => [{ 'type' => 'technique_card', 'technique_card' => 't1' }] }
  end

  def check(hash)
    StartScreensCheck.check(hash, BreakEscape::Engine.root.to_s)
  end

  test 'a complete starting technique passes' do
    assert_empty check(data)
  end

  test 'a mission without the field, or with false, is not checked' do
    assert_empty check(data({}, flag: true).except('startScreens'))
    assert_empty check(data({}, flag: false))
  end

  test 'the flag must be true or false' do
    assert_match(/must be true or false/, check(data(flag: 'true')).join)
  end

  test 'group and sentence are required' do
    issues = check(data({ 'group' => 'magic', 'sentence' => '  ' }))
    assert_equal 2, issues.size
    assert issues.all? { |i| i.include?('ERROR') }
  end

  test "a role's starting card is checked too" do
    hash = data.merge('startItemsInInventory' => [],
                      'playerRoles' => [{ 'id' => 'a', 'items' => [{ 'type' => 'technique_card', 'technique_card' => 't1' }] }],
                      'techniques' => { 't1' => {} })
    assert_equal 2, check(hash).size
  end

  test 'a warning when two roles get ++ in the same group' do
    card = ->(id) { { 'type' => 'technique_card', 'technique_card' => id } }
    social = { 'group' => 'social', 'sentence' => 'Does a thing.' }
    hash = data.merge('techniques' => { 't1' => social, 't2' => social, 't3' => social },
                      'playerRoles' => [{ 'id' => 'a', 'items' => [card.call('t2')] },
                                        { 'id' => 'b', 'items' => [card.call('t1')] }])
    assert_empty check(hash), 'b only repeats the shared kit'
    hash['playerRoles'][1]['items'] = [card.call('t3')]
    issues = check(hash)
    assert_equal 1, issues.size
    assert_match(/WARNING: roles 'a', 'b' .*social group/, issues.first)
  end

  test 'picture and icon names are checked' do
    ok = { 'group' => 'social', 'sentence' => 'Does a thing.' }
    assert_match(/ERROR.*picture/, check(data(ok.merge('picture' => '../x'))).join)
    assert_match(/WARNING.*picture/, check(data(ok.merge('picture' => 'no_such_art'))).join)
    assert_empty check(data(ok.merge('picture' => 'technique_social')))
    hash = data.merge('playerRoles' => [{ 'id' => 'a', 'icon' => 'no_such_art', 'items' => [] }])
    assert_match(/WARNING.*icon/, check(hash).join)
  end
end
