# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../support/player_roles_scenario'

# EH1 playerRoles: the validator's checks, the schema's limits and the server-owned name.
class ValidatePlayerRolesTest < ActiveSupport::TestCase
  SCHEMA = File.expand_path('../../scripts/scenario-schema.json', __dir__)

  def scenario
    data = PlayerRolesScenario.data
    yield data if block_given?
    data
  end

  def schema_errors(&block)
    validate_json(scenario(&block), SCHEMA).grep(/playerRoles/)
  end

  test 'the test scenario passes' do
    assert_empty check_player_roles(scenario)
    assert_empty schema_errors
  end

  test 'a mission without the list is not checked or changed' do
    data = { 'startItemsInInventory' => [] }
    assert_empty check_player_roles(data)
    fold_in_player_role_items!(data)
    assert_equal({ 'startItemsInInventory' => [] }, data)
  end

  test 'repeated role id, repeated item id and missing text are errors' do
    issues = check_player_roles(scenario do |d|
      d['playerRoles'][1]['id'] = 'examiner'
      d['playerRoles'][1]['name'] = ''
      d['playerRoles'][1]['summary'] = ' '
      d['playerRoles'][1]['items'][0]['id'] = 'test_phone'
      d['playerRoles'][2]['items'][0]['id'] = 'role_pick'
      d['playerRoles'][2]['items'][1].delete('type')
    end)
    text = issues.join("\n")
    assert_match(/repeats the role id 'examiner'/, text)
    assert_match(/'name'/, text)
    assert_match(/'summary'/, text)
    assert_match(/item id 'test_phone'/, text)
    assert_match(/item id 'role_pick'/, text)
    assert_match(/no 'type'/, text)
  end

  test 'two roles may list one technique card identically, not differently' do
    card = { 'type' => 'technique_card', 'id' => 'card_twin', 'technique_card' => 'urgency' }
    twice = lambda do |second|
      check_player_roles(scenario do |d|
        d['playerRoles'][0]['items'] << card.dup
        d['playerRoles'][1]['items'] << second
      end).grep(/card_twin/)
    end
    assert_empty twice.call(card.dup)
    assert_equal 1, twice.call(card.merge('technique_card' => 'cover_story')).size
  end

  test 'startGlobals must be declared and never player_role' do
    issues = check_player_roles(scenario do |d|
      d['playerRoles'][0]['startGlobals'] = { 'player_role' => 'x', 'nope' => true }
    end)
    assert_match(/sets player_role/, issues.join("\n"))
    assert_match(/'nope'/, issues.join("\n"))
  end

  test 'the schema holds the size limits' do
    {
      'no roles' => ->(d) { d['playerRoles'] = [] },
      'seven roles' => ->(d) { d['playerRoles'] *= 3 },
      'bad id' => ->(d) { d['playerRoles'][0]['id'] = 'Bad Id' },
      'long name' => ->(d) { d['playerRoles'][0]['name'] = 'n' * 41 },
      'long line' => ->(d) { d['playerRoles'][0]['summary'] = 's' * 161 },
      'no items' => ->(d) { d['playerRoles'][0]['items'] = [] },
      'seven items' => ->(d) { d['playerRoles'][0]['items'] = d['playerRoles'][0]['items'] * 4 },
      'unknown key' => ->(d) { d['playerRoles'][0]['extra'] = 1 }
    }.each do |label, change|
      assert_not_empty schema_errors(&change), label
    end
  end

  test 'every role item counts as a start item' do
    data = scenario
    fold_in_player_role_items!(data)
    ids = data['startItemsInInventory'].map { |i| i['id'] }
    assert_includes ids, 'role_pick'
    assert_includes ids, 'role_dropbox'
    assert_includes ids, 'role_copier'
  end

  test 'player_role is server-owned only with playerRoles' do
    assert_includes scenario_server_owned_globals(scenario), 'player_role'
    assert_not_includes scenario_server_owned_globals(scenario.except('playerRoles')), 'player_role'
  end

  # A task behind the store cupboard door, which only the examiner's lockpick opens.
  def with_task(task = {})
    scenario do |d|
      d['objectives'] = [{ 'aimId' => 'a', 'tasks' => [{ 'taskId' => 'get_in', 'type' => 'enter_room',
                                                         'targetRoom' => 'store_room' }.merge(task)] }]
      yield d if block_given?
    end
  end

  test 'a role that cannot open a required lock is an error naming the role' do
    issues, lines = PlayerRoleReach.check(with_task, nil)
    assert_equal 2, issues.length
    assert_match(/❌ ERROR: role 'technician' cannot complete task 'get_in'.*'store_room'/, issues[0])
    assert_match(/role 'con_artist'/, issues[1])
    assert_match(/'examiner': reaches everything/, lines[0])
    assert_match(/'technician': cannot open or reach: .*store_room/, lines[1])
  end

  test 'items in a locked container and item tasks are checked per role too' do
    data = with_task('type' => 'collect_items', 'targetItems' => ['notes'], 'targetRoom' => nil)
    assert_equal 2, PlayerRoleReach.check(data, nil)[0].length
  end

  test 'no error for an optional task, a tool every role can find or a scripted unlock' do
    assert_empty PlayerRoleReach.check(with_task('optional' => true), nil)[0]
    found = with_task do |d|
      d['rooms']['front_room']['objects'] << { 'type' => 'lockpick', 'id' => 'spare_pick', 'takeable' => true }
    end
    assert_empty PlayerRoleReach.check(found, nil)[0]
    scripted = with_task do |d|
      d['rooms']['front_room']['npcs'][0]['eventMappings'] = [{ 'eventPattern' => 'x', 'unlockDoor' => 'store_room' }]
    end
    assert_empty PlayerRoleReach.check(scripted, nil)[0]
  end

  test 'a mission without the list gets no reach check' do
    assert_equal [[], []], PlayerRoleReach.check(with_task.except('playerRoles'), nil)
  end

  test 'startGlobals names are server-owned and may not be another server-owned name' do
    data = scenario do |d|
      d['globalVariables']['has_badge'] = false
      d['playerRoles'][2]['startGlobals'] = { 'has_badge' => true }
    end
    assert_includes scenario_server_owned_globals(data), 'has_badge'
    assert_empty check_player_roles(data)
    data['importGlobals'] = [{ 'from' => 'm01_x', 'as' => 'has_badge' }]
    assert_includes scenario_server_owned_globals(data.except('playerRoles')), 'has_badge'
    assert_match(/another purpose/, check_player_roles(data).join("\n"))
  end

  test 'no error when any scripted way the validator knows opens the lock' do
    npc = ->(d) { d['rooms']['front_room']['npcs'][0] }
    {
      'unlockable' => ->(d) { npc.call(d)['unlockable'] = ['store_room'] },
      'email record' => lambda do |d|
        d['social'] = { 'characters' => { 'x' => { 'emailRecord' => { 'unlockable' => ['store_room'] } } } }
      end,
      'flag reward' => lambda do |d|
        d['rooms']['front_room']['objects'] << { 'type' => 'flag-station',
                                                 'flagRewards' => [{ 'type' => 'unlock_door', 'target_room' => 'store_room' }] }
      end
    }.each do |label, change|
      assert_empty PlayerRoleReach.check(with_task(&change), nil)[0], label
    end
  end

  test 'an unlock with no readable target warns instead, naming the lock and role' do
    data = with_task do |d|
      d['rooms']['front_room']['objects'] << { 'type' => 'flag-station', 'flagRewards' => [{ 'type' => 'unlock_door' }] }
    end
    issues = PlayerRoleReach.check(data, nil)[0]
    assert_equal 2, issues.length
    assert issues.none? { |i| i.include?('❌') }
    assert_match(/⚠️ WARNING: .*role 'technician'.*Shut to it: .*'store_room'/, issues[0])
  end
end
