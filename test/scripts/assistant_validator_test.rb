# frozen_string_literal: true

require 'minitest/autorun'
require 'active_support/concern'
require_relative '../../scripts/validate_scenario'
require_relative '../../app/models/break_escape/network_access'

# networkView.assistant and networkHost. No Rails, no database: ruby -Itest test/scripts/assistant_validator_test.rb
class AssistantValidatorTest < Minitest::Test
  def scenario(assistant: nil, objects: [], globals: {})
    { 'networkView' => assistant.nil? ? {} : { 'assistant' => assistant }, 'globalVariables' => globals,
      'hosts' => { 'cam1' => { 'network' => 'lan' } }, 'rooms' => { 'r' => { 'objects' => objects } } }
  end

  def test_a_declared_number_global_and_known_hosts_pass
    objects = [ { 'networkHost' => 'cam1' }, { 'id' => 'pc1', 'lockType' => 'login' }, { 'networkHost' => 'pc1' } ]
    assert_empty check_assistant(scenario(assistant: { 'tokensGlobal' => 't' }, globals: { 't' => 900 }, objects: objects))
    assert_empty check_assistant(scenario)
    assert_empty check_assistant(scenario(assistant: false))
  end

  def test_no_tokens_global_is_a_warning
    [ true, {}, { 'name' => 'Helper' } ].each do |setting|
      out = check_assistant(scenario(assistant: setting))
      assert_equal 1, out.size, setting.inspect
      assert_match(/WARNING.*reload/, out.first)
    end
  end

  def test_an_undeclared_or_non_number_global_is_an_error
    set = { 'tokensGlobal' => 't' }
    assert_match(/ERROR.*not declared/, check_assistant(scenario(assistant: set)).join)
    [ '900', true, -1, 1.5, nil ].each do |value|
      assert_match(/ERROR.*whole number/, check_assistant(scenario(assistant: set, globals: { 't' => value })).join, value.inspect)
    end
  end

  def test_tokens_that_disagree_with_the_global_are_a_warning
    out = check_assistant(scenario(assistant: { 'tokensGlobal' => 't', 'tokens' => 5 }, globals: { 't' => 900 }))
    assert_match(/WARNING.*wins/, out.join)
  end

  def test_a_server_owned_tokens_global_is_an_error
    json = scenario(assistant: { 'tokensGlobal' => 't' }, globals: { 't' => 900 })
    json['heldItemGlobals'] = { 't' => {} }
    assert_match(/ERROR.*only the server may write/, check_assistant(json).join)
  end

  def test_a_role_starting_the_tokens_is_fine
    json = scenario(assistant: { 'tokensGlobal' => 't' }, globals: { 't' => 900 })
    json['playerRoles'] = [ { 'id' => 'a', 'startGlobals' => { 't' => 5000 } } ]
    assert_empty check_assistant(json)
  end

  def test_hail_mary_without_an_assistant_is_a_warning
    json = scenario
    json['networkView'] = { 'hailMary' => true }
    assert_match(/WARNING.*not available/, check_assistant(json).join)
  end

  def test_network_host_must_name_a_host
    [ 'nope', '', 7, nil ].each do |value|
      out = check_assistant(scenario(objects: [ { 'networkHost' => value } ]))
      assert_match(/ERROR.*names no host/, out.join, value.inspect)
    end
  end

  # Mythos hints (networkView.assistant.hintGivers): an NPC giver, playerRoles ids, a favours key, declared globals
  def hint_json(givers)
    json = scenario(assistant: { 'tokensGlobal' => 't', 'hintGivers' => givers }, globals: { 't' => 900, 'fought' => false })
    json['rooms']['r']['npcs'] = [ { 'id' => 'maggie', 'npcType' => 'person' } ]
    json['playerRoles'] = [ { 'id' => 'scholar' } ]
    json['social'] = { 'deduction' => { 'favours' => { 'maggie' => {} } } }
    json
  end

  def test_hint_givers_that_name_real_things_pass
    giver = { 'giver' => 'maggie', 'item' => 'lockpick', 'how' => 'favour', 'roles' => [ 'scholar' ],
              'closedBy' => 'fought', 'favour' => 'maggie' }
    assert_empty check_assistant(hint_json([ giver ]))
  end

  def test_hint_givers_with_unknown_names_are_errors_and_undeclared_globals_warnings
    giver = { 'giver' => 'nobody', 'item' => 'key', 'roles' => [ 'ghost' ], 'favour' => 'nope', 'openedBy' => [ 'later' ] }
    out = check_assistant(hint_json([ giver ])).join("\n")
    assert_match(/ERROR.*giver "nobody" is no NPC/, out)
    assert_match(/ERROR.*"ghost", which is no playerRoles id/, out)
    assert_match(/ERROR.*favour "nope"/, out)
    assert_match(/WARNING.*openedBy global "later"/, out)
    assert_match(/WARNING.*no opens list/, out)
  end

  # Mythos reads mail (mythosReads on a sign-in PC names the mailbox it reads)
  def reads_json(objects, people: true)
    json = scenario(assistant: { 'tokensGlobal' => 't', 'people' => people }, globals: { 't' => 900 }, objects: objects)
    json['social'] = { 'mailClient' => { 'accounts' => [{ 'id' => 'bea_work', 'mailbox' => 'bea' }, { 'id' => 'cal' }] } }
    json
  end

  def test_mythos_reads_on_a_sign_in_pc_naming_a_mailbox_passes
    pcs = [{ 'id' => 'a', 'lockType' => 'login', 'mythosReads' => 'bea' },
           { 'id' => 'b', 'lockType' => 'login', 'mythosReads' => 'cal' }]
    assert_empty check_assistant(reads_json(pcs))
  end

  def test_mythos_reads_off_a_sign_in_pc_is_an_error
    out = check_assistant(reads_json([{ 'id' => 'a', 'mythosReads' => 'bea' }]))
    assert_equal 1, out.size
    assert_match(/ERROR.*not a sign-in PC/, out.first)
  end

  def test_mythos_reads_naming_no_mailbox_is_an_error
    [ 'bea_work', 'nope', '', 7, nil ].each do |value|
      out = check_assistant(reads_json([{ 'id' => 'a', 'lockType' => 'login', 'mythosReads' => value }]))
      assert_equal 1, out.size, value.inspect
      assert_match(/ERROR.*names no mailbox/, out.first, value.inspect)
    end
  end

  def test_mythos_reads_without_people_is_a_warning
    out = check_assistant(reads_json([{ 'id' => 'a', 'lockType' => 'login', 'mythosReads' => 'bea' }], people: false))
    assert_equal 1, out.size
    assert_match(/WARNING.*does nothing without/, out.first)
  end

  # A mail device with no accountIds: the page shows every account, Mythos reads none.
  def mail_devices
    listed = { 'id' => 'ok', 'type' => 'mail_terminal', 'minigameData' => { 'accountIds' => ['cal'] } }
    bare = { 'id' => 'bare', 'type' => 'mail_terminal' }
    empty_app = { 'id' => 'app', 'laptopApp' => { 'kind' => 'mail' }, 'minigameData' => { 'accountIds' => [] } }
    inner = { 'id' => 'inner', 'type' => 'mail_terminal', 'minigameData' => {} }
    [listed, bare, empty_app, { 'id' => 'pc', 'lockType' => 'login', 'contents' => [inner] }]
  end

  def test_a_mail_device_without_account_ids_is_a_warning_with_people_on
    out = check_assistant(reads_json(mail_devices))
    assert_equal 3, out.size
    out.each { |line| assert_match(/WARNING.*mail device with no minigameData.accountIds/, line) }
    %w[objects[1] objects[2] objects[3]/contents[0]].each { |at| assert(out.any? { |l| l.include?(at) }, at) }
  end

  def test_a_mail_device_without_account_ids_is_not_looked_at_with_people_off
    assert_empty check_assistant(reads_json(mail_devices, people: false))
  end

  # Held laptops: start items and npcs[].itemsHeld, where the server looks too
  def held_mail_laptop(ids = nil)
    app = { 'id' => 'app', 'laptopApp' => { 'kind' => 'mail' } }
    app['minigameData'] = { 'accountIds' => ids } if ids
    { 'id' => 'lap', 'laptopDesktop' => true, 'contents' => [app] }
  end

  def held_json(ids = nil, people: true)
    reads_json([], people: people).merge('startItemsInInventory' => [held_mail_laptop(ids)],
                                         'npcs' => [{ 'id' => 'n', 'itemsHeld' => [held_mail_laptop(ids)] }])
  end

  def test_a_held_mail_app_without_account_ids_is_a_warning
    out = check_assistant(held_json)
    assert_equal 2, out.size
    %w[startItemsInInventory[0]/contents[0] npcs[0]/itemsHeld[0]/contents[0]].each do |at|
      assert(out.any? { |l| l.include?(at) && l.include?('no minigameData.accountIds') }, at)
    end
  end

  def test_a_mail_app_held_by_an_npc_in_a_room_is_a_warning
    json = reads_json([])
    json['rooms'].values.first['npcs'] = [{ 'id' => 'n', 'itemsHeld' => [held_mail_laptop] }]
    out = check_assistant(json)
    assert_equal 1, out.size
    assert_includes out.first, 'npcs[0]/itemsHeld[0]/contents[0]'
  end

  def test_a_held_mail_app_with_account_ids_or_people_off_is_quiet
    assert_empty check_assistant(held_json(['cal']))
    assert_empty check_assistant(held_json(people: false))
  end

  # The cast reads it from the room payload, so the server must not strip it
  def test_network_host_is_not_withheld_from_the_browser
    refute_includes BreakEscape::NetworkAccess::WITHHELD_OBJECT_FIELDS, 'networkHost'
  end
end
