# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_admin_reach'
require_relative '../support/cached_accounts_fixture'

# What every admin session opens: one fixture per fact and per warning. The base fixture has one
# administrator (dana, a named person who signs in) and a hot desk remembering jake, sam and dana.
class ValidateAdminReachTest < ActiveSupport::TestCase
  PC = 'profile_pc'

  setup { @data = CachedAccountsFixture.scenario }

  def facts(id = PC)
    ValidateAdminReach.analyse(@data).find { |f| f[:pc]['id'] == id }
  end

  def pc(id = PC)
    BreakEscape::CredentialModel.sign_in_pc(@data, id)
  end

  def npcs
    @data['rooms']['finance']['npcs']
  end

  def warnings
    ValidateAdminReach.warnings(@data)
  end

  def step_up(account)
    npcs << { 'id' => 'svc', 'displayName' => 'Service', 'npcType' => 'person', 'accountOnly' => true,
              'position' => { 'x' => 1, 'y' => 1 }, 'creds' => { 'username' => 'svc', 'password' => 'Svc-1' } }
    npcs.each { |n| n['creds']&.delete('admin') }
    @data['networks'] = { 'office' => { 'name' => 'Office' } }
    pc['network'] = 'office'
    pc['services'] = [{ 'name' => 'agent', 'weaknesses' => [{
      'id' => 'up', 'grants' => { 'session' => { 'account' => account, 'access' => 'admin' } }
    }] }]
  end

  def deduction(suspects)
    @data['social'] = { 'deduction' => { 'suspects' => suspects }, 'intelFacts' => {} }
  end

  test 'a scenario with no route to admin prints nothing' do
    npcs.each { |n| n['creds']&.delete('admin') }

    assert_empty ValidateAdminReach.report_lines(@data)
    assert_empty warnings
  end

  test 'fact 1: owner, cached accounts including after a borrow, and the profiles opened' do
    assert_nil facts[:owner]
    assert_equal %w[jake sam dana], facts[:cached].map { |c| c[:npc]['id'] }
    assert_includes facts[:present_profiles], 'sam_files'
    assert_includes facts[:own_profiles].keys, 'dana'
    assert_includes ValidateAdminReach.report_lines(@data).join("\n"), 'sam (after a borrow)'
  end

  test 'fact 1: the profiles match the engine for an owner' do
    pc['owner'] = 'jake'
    pc.delete('cachedAccounts')
    game = BreakEscape::Game.new(scenario_data: @data, player_state: {})
    engine = game.send(:admin_profiles_at, pc).map(&:first)

    assert_not_empty engine
    assert_equal engine.sort, facts[:present_profiles].sort
  end

  test 'fact 2: cached hashes, with their records' do
    assert_equal [%w[jake hot_jake], %w[sam hot_sam], %w[dana hot_dana]], facts[:hashes]
  end

  test 'fact 3: a credential whose found-in item sits in an opened profile' do
    @data['credentials']['found'] = { 'kind' => 'password', 'account' => 'jake', 'foundIn' => 'sam_note',
                                      'proof' => { 'held' => 'sam_note' } }
    found = facts[:credentials].find { |c| c[:id] == 'found' }

    assert_equal ['profile sam_files'], found[:places]
    assert_empty found[:other_suspects]
  end

  test 'fact 4: shares on reachable networks that the admin access list opens' do
    pc['network'] = 'office'
    @data['networks'] = { 'office' => {}, 'servers' => {}, 'far' => {} }
    @data['networkLinks'] = [%w[office servers]]
    share = ->(net, acl) { { 'kind' => 'file_share', 'network' => net, 'access' => acl, 'contents' => [{ 'type' => 'text_file', 'name' => 'x' }] }.compact }
    @data['resources'] = { 'mine' => share.call('servers', { 'people' => ['dana'] }),
                           'theirs' => share.call('servers', { 'people' => ['sam'] }),
                           'open_near' => share.call('office', nil), 'open_far' => share.call('servers', nil),
                           'unlinked' => share.call('far', { 'people' => ['dana'] }) }

    assert_equal %w[mine open_near], facts[:shares].keys
  end

  test 'fact 5 and warning: a step-up as a named person' do
    step_up('jake')

    assert_includes ValidateAdminReach.report_lines(@data).join("\n"), 'NAMED PERSON'
    assert(warnings.any? { |w| w.include?('a named person') })
  end

  test 'fact 5: a step-up to a separate administrator account does not warn' do
    step_up('svc')

    assert_includes ValidateAdminReach.report_lines(@data).join("\n"), 'separate administrator account'
    assert(warnings.none? { |w| w.include?('a named person') })
  end

  test 'fact 6 and warning: suspects and clue items opened at one PC' do
    deduction(%w[jake sam nobody])
    @data['accountProfiles']['sam_files']['contents'][0]['revealsFacts'] = ['f1']
    @data['rooms']['finance']['objects'] << { 'id' => 'memo', 'type' => 'notes', 'revealsFacts' => ['f2'] }

    assert_equal({ open: %w[jake sam], total: 3, clues_open: 1, clues_total: 2 }, facts[:suspects])
    assert(warnings.any? { |w| w.include?("opens 2 suspects' accounts") })
  end

  test "warning: a reachable credential that works on another suspect's machine" do
    deduction(%w[jake])
    pc.delete('cachedAccounts')
    pc['owner'] = 'dana'
    pc('jake_pc')['owner'] = 'jake'
    @data['accountProfiles']['dana_notes'] = {
      'for' => { 'people' => ['dana'] },
      'contents' => [{ 'id' => 'slip', 'type' => 'text_file', 'name' => 'Slip' }]
    }
    @data['credentials'] = { 'jake_pw' => { 'kind' => 'password', 'account' => 'jake', 'foundIn' => 'slip',
                                            'proof' => { 'held' => 'slip' } } }

    assert_includes BreakEscape::CredentialModel.pcs_accepting(@data, 'jake_pw').map { |p| p['id'] }, 'jake_pc'
    assert(warnings.any? { |w| w.include?("works on a machine of another suspect (jake)") })
  end

  test 'staff machines: nothing with no list' do
    deduction(%w[jake])

    assert_empty ValidateAdminReach.staff_errors(@data, nil)
    assert_empty ValidateAdminReach.staff_errors(@data, [])
  end

  test 'staff machines: a suspect who owns, is cached, can sign in or is granted is an error' do
    step_up('jake')
    deduction(%w[jake])
    pc['owner'] = 'jake'
    errors = ValidateAdminReach.staff_errors(@data, [PC]).join("\n")

    ['owns', 'is cached on', 'can sign in to', 'is granted a session at'].each { |r| assert_includes errors, r }
  end

  test 'staff machines: a suspect kept out is no error, and an unknown PC is' do
    deduction(%w[jake])
    pc.delete('cachedAccounts')
    pc['access'] = { 'people' => ['dana'] }

    assert_empty ValidateAdminReach.staff_errors(@data, [PC])
    assert_equal 1, ValidateAdminReach.staff_errors(@data, ['no_such_pc']).length
  end
end
