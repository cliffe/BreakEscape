# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/access_model_scenario'

module BreakEscape
  # Ops S5bc unit 17 (S5c): the sign-in picker's account tiles. An account-only account (no person
  # behind it) has no tile on any PC; a kind that does not admit it at a PC hides its tile there.
  class LoginTilesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def npc(data, id)
      data['rooms'].values.flat_map { |r| Array(r['npcs']) }.find { |n| n['id'] == id }
    end

    def build(data)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
        player_state: { 'currentRoom' => 'finance', 'unlockedRooms' => %w[lobby finance] }
      )
    end

    def usernames(pc_id)
      get login_accounts_game_url(@game), params: { pc_id: pc_id }
      assert_response :success
      response.parsed_body['loginAccounts'].map { |t| t['username'] }
    end

    test 'an unmarked scenario lists the same tiles as before' do
      build(AccessModelScenario.routes_scenario)
      assert_equal %w[jbrooks DWhite], usernames('jake_pc')
      assert_equal %w[DWhite], usernames('it_pc')
    end

    test 'an account-only account has no tile on any PC, and the others stay' do
      data = AccessModelScenario.routes_scenario
      npc(data, 'jake')['accountOnly'] = true
      build(data)
      assert_equal %w[DWhite], usernames('jake_pc')
      assert_equal %w[DWhite], usernames('it_pc')
    end

    test 'only accountOnly true hides a tile' do
      data = AccessModelScenario.routes_scenario
      npc(data, 'jake')['accountOnly'] = 'true'
      build(data)
      assert_equal %w[jbrooks DWhite], usernames('jake_pc')
    end

    test 'a kind that refuses a PC hides the tile there only' do
      data = AccessModelScenario.routes_scenario
      npc(data, 'jake')['creds'].merge!('accountKind' => 'local', 'localTo' => %w[profile_pc])
      build(data)
      assert_equal %w[DWhite], usernames('jake_pc')
    end

    test 'the tile keys are unchanged' do
      build(AccessModelScenario.routes_scenario)
      get login_accounts_game_url(@game), params: { pc_id: 'jake_pc' }
      response.parsed_body['loginAccounts'].each { |t| assert_equal %w[avatar displayName portrait username], t.keys.sort }
    end

    # ---- T1: the opt-in shared tile (`sharedTile` on the sign-in PC) -------------------------

    CREW_PASSWORD = 'crew-pass-t1-4471'

    # An account-only shared account (staff, so jake_pc admits it by role and it_pc does not),
    # with a profile only it is admitted to, for the ops log's name rule.
    def crew_scenario(shared_on: nil, shared_id: 'crew_acct', people: false)
      data = AccessModelScenario.routes_scenario
      data['rooms']['finance']['npcs'] << {
        'id' => 'crew_acct', 'displayName' => 'Deck crew', 'npcType' => 'person', 'staff' => true, 'accountOnly' => true,
        'creds' => { 'username' => 'deckcrew', 'password' => CREW_PASSWORD }
      }
      data['accountProfiles']['crew_files'] = { 'for' => { 'people' => ['crew_acct'] }, 'contents' => [] }
      jake_pc = data['rooms']['finance']['objects'].find { |o| o['id'] == 'jake_pc' }
      jake_pc['access'] = { 'roles' => ['staff'], 'people' => ['crew_acct'] } if people
      data['rooms']['finance']['objects'].find { |o| o['id'] == shared_on }['sharedTile'] = shared_id if shared_on
      data
    end

    def tiles(pc_id)
      get login_accounts_game_url(@game), params: { pc_id: pc_id }
      assert_response :success
      response.parsed_body['loginAccounts']
    end

    test 'sharedTile gives one tile with exactly username and displayName, and no other account data' do
      build(crew_scenario(shared_on: 'jake_pc'))
      list = tiles('jake_pc')
      assert_equal %w[jbrooks DWhite deckcrew], list.map { |t| t['username'] }
      assert_equal({ 'username' => 'deckcrew', 'displayName' => 'Deck crew' }, list.last)
      assert_not_includes response.body, CREW_PASSWORD
      assert_not_includes response.body, 'crew_acct'
      assert_not_includes response.body, 'sharedTile'
    end

    test 'the room answer never carries sharedTile or the account id, and its tile matches' do
      build(crew_scenario(shared_on: 'jake_pc'))
      get room_game_url(@game, room_id: 'finance'), as: :json
      assert_response :success
      assert_not_includes response.body, 'sharedTile'
      assert_not_includes response.body, 'crew_acct'
      assert_not_includes response.body, CREW_PASSWORD
      pc = response.parsed_body.dig('room', 'objects').find { |o| o['id'] == 'jake_pc' }
      assert_equal({ 'username' => 'deckcrew', 'displayName' => 'Deck crew' }, pc['loginAccounts'].last)
    end

    test 'an account-only account in access.people with no sharedTile gets no tile' do
      build(crew_scenario(people: true))
      assert_equal %w[jbrooks DWhite], tiles('jake_pc').map { |t| t['username'] }
    end

    test "sharedTile naming a person's account, an unknown id or an account the PC refuses adds nothing" do
      build(crew_scenario(shared_on: 'jake_pc', shared_id: 'jake'))
      assert_equal %w[jbrooks DWhite], tiles('jake_pc').map { |t| t['username'] }
      build(crew_scenario(shared_on: 'jake_pc', shared_id: 'nobody_here'))
      assert_equal %w[jbrooks DWhite], tiles('jake_pc').map { |t| t['username'] }
      build(crew_scenario(shared_on: 'it_pc'))
      assert_equal %w[DWhite], tiles('it_pc').map { |t| t['username'] }
    end

    test 'a shared account with a missing, blank or non-string displayName shows its username, never its id' do
      [nil, '', '   ', 7, ['Deck'], { 'n' => 'Deck' }].each do |bad|
        data = crew_scenario(shared_on: 'jake_pc')
        npc = data['rooms']['finance']['npcs'].find { |n| n['id'] == 'crew_acct' }
        bad.nil? ? npc.delete('displayName') : npc['displayName'] = bad
        build(data)
        assert_equal({ 'username' => 'deckcrew', 'displayName' => 'deckcrew' }, tiles('jake_pc').last, bad.inspect)
        assert_not_includes response.body, 'crew_acct'
      end
    end

    test 'a sharedTile that is not a non-empty string adds nothing' do
      [['crew_acct'], { 'id' => 'crew_acct' }, 7, ''].each do |bad|
        build(crew_scenario(shared_on: 'jake_pc', shared_id: bad))
        assert_equal %w[jbrooks DWhite], tiles('jake_pc').map { |t| t['username'] }, bad.inspect
      end
    end

    test 'loginPicker false hides the shared tile; known shows it, as nobody can be met' do
      data = crew_scenario(shared_on: 'jake_pc')
      data['rooms']['finance']['objects'].find { |o| o['id'] == 'jake_pc' }['loginPicker'] = false
      build(data)
      assert_equal [], tiles('jake_pc')
      data = crew_scenario(shared_on: 'jake_pc')
      data['rooms']['finance']['objects'].find { |o| o['id'] == 'jake_pc' }['loginPicker'] = 'known'
      build(data)
      assert_equal %w[deckcrew], tiles('jake_pc').map { |t| t['username'] }
    end

    test 'the ops log names a shared account only at the PC whose sharedTile shows it' do
      at = ->(pc) { { 'kind' => 'pc', 'id' => pc } }
      build(crew_scenario(shared_on: 'jake_pc'))
      assert_equal 'Deck crew', OpsLogEvents.profile_shown_name(@game, 'crew_files', at.call('jake_pc'))
      assert_equal 'crew_files', OpsLogEvents.profile_shown_name(@game, 'crew_files', at.call('profile_pc'))
      assert_equal 'crew_files', OpsLogEvents.profile_shown_name(@game, 'crew_files', nil)
      build(crew_scenario)
      assert_equal 'crew_files', OpsLogEvents.profile_shown_name(@game, 'crew_files', at.call('jake_pc'))
      data = crew_scenario(shared_on: 'jake_pc')
      data['rooms']['finance']['objects'].find { |o| o['id'] == 'jake_pc' }['loginPicker'] = false
      build(data)
      assert_equal 'crew_files', OpsLogEvents.profile_shown_name(@game, 'crew_files', at.call('jake_pc'))
    end
  end
end
