# frozen_string_literal: true

require 'test_helper'
require 'timeout'
require 'minitest/mock'
require_relative '../../support/player_roles_scenario'

# EH1 "What do you bring?": the pick is made once, by the player, before play, and the server owns
# the kit and player_role.
module BreakEscape
  class PlayerRolesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerRolesScenario.prefer_sprite!(@player)
      @mission = PlayerRolesScenario.mission
    end

    def new_game(player: @player, scenario: nil)
      return Game.create!(mission: @mission, player: player) unless scenario

      Game.create!(mission: @mission, player: player, scenario_data: scenario)
    end

    def pick(game, role_id = 'technician')
      post choose_role_game_url(game), params: { roleId: role_id }, as: :json
      response.parsed_body
    end

    def inventory_ids(game)
      game.reload.player_state['inventory'].map { |i| i['id'] }
    end

    def assert_refused(game, status, reason, role_id = 'technician')
      before = game.reload.attributes.slice('player_state', 'scenario_data')
      body = pick(game, role_id)
      assert_response status
      assert_equal reason, body['reason']
      assert_equal false, body['success']
      assert_equal before, game.reload.attributes.slice('player_state', 'scenario_data'), 'a refusal changes nothing'
    end

    test 'a new game is sent to the role page, and looking at either page is not progress' do
      game = new_game
      2.times do
        get game_url(game)
        assert_redirected_to role_page_game_path(game)
        get role_page_game_url(game)
        assert_response :success
      end
      get scenario_game_url(game)
      assert_response :success
      assert game.reload.role_choice_needed?
      pick(game)
      assert_response :success
    end

    # The strings are those usesLine is tested against (test/js/mythos.test.mjs)
    def people_data(people: true, name: nil)
      data = PlayerRolesScenario.data.deep_dup
      assistant = { 'tokens' => 900, 'tokensGlobal' => 'mythos_tokens', 'people' => people }
      assistant['name'] = name if name
      data['networkView'] = { 'assistant' => assistant }
      data['globalVariables'] = (data['globalVariables'] || {}).merge('mythos_tokens' => 3200)
      data['playerRoles'][0].merge!('assistantUses' => ['machines'], 'startGlobals' => { 'mythos_tokens' => 6400 })
      data['playerRoles'][1].merge!('assistantUses' => ['people'], 'startGlobals' => { 'mythos_tokens' => 6400 })
      data
    end

    test 'where the assistant works on people, each card says what its tokens are for' do
      game = new_game(scenario: people_data)
      assert_equal ['6,400 Mythos tokens, for hacking machines only.',
                    '6,400 Mythos tokens, for social engineering only.',
                    '3,200 Mythos tokens, for machines or people.'],
                   game.player_roles.map { |r| game.role_public_view(r)['assistantLine'] }
      get role_page_game_url(game)
      assert_select '.role-card-tokens', 3
      assert_select '.role-card-tokens', '3,200 Mythos tokens, for machines or people.'
    end

    test 'a role that starts on 0 tokens says 0; an invalid value says the default' do
      data = people_data
      data['playerRoles'][0]['startGlobals'] = { 'mythos_tokens' => 0 }
      data['playerRoles'][1]['startGlobals'] = { 'mythos_tokens' => -5 }
      data['playerRoles'][2]['startGlobals'] = { 'mythos_tokens' => 'many' }
      game = new_game(scenario: data)
      assert_equal ['0 Mythos tokens, for hacking machines only.',
                    '900 Mythos tokens, for social engineering only.',
                    '900 Mythos tokens, for machines or people.'],
                   game.player_roles.map { |r| game.role_public_view(r)['assistantLine'] }
    end

    test 'with people off the card is unchanged' do
      game = new_game(scenario: people_data(people: false))
      game.player_roles.each { |r| assert_not game.role_public_view(r).key?('assistantLine') }
      get role_page_game_url(game)
      assert_select '.role-card-tokens', 0
    end

    test "the page gets only the player's own role, and only what its assistant works on" do
      game = new_game(scenario: people_data)
      get scenario_game_url(game)
      assert_not response.parsed_body.key?('playerRoles'), 'nothing before a pick'
      pick(game)
      get scenario_game_url(game)
      assert_equal [{ 'id' => 'technician', 'assistantUses' => ['machines'], 'startGlobals' => { 'mythos_tokens' => 6400 } }],
                   response.parsed_body['playerRoles']
      assert_equal 'technician', response.parsed_body.dig('globalVariables', 'player_role') ||
                                 game.reload.player_state.dig('globalVariables', 'player_role')
    end

    test 'with people off the page gets no role' do
      game = new_game(scenario: people_data(people: false))
      pick(game)
      get scenario_game_url(game)
      assert_response :success
      assert_not response.parsed_body.key?('playerRoles')
    end

    test "the assistant's name is escaped on the card" do
      get role_page_game_url(new_game(scenario: people_data(name: '<img src=x onerror=1>')))
      assert_select 'img[src=x]', 0
      assert_includes response.body, '&lt;img src=x onerror=1&gt; tokens, for hacking machines only.'
    end

    test 'the role page offers the three cards' do
      get role_page_game_url(new_game)
      assert_select 'input[name=roleId]', 3
      assert_select '.role-pick-cards[data-count="3"]'
      assert_select '#role-pick-message[role=alert]'
      assert_select '#role-pick-confirm'
      assert_select '#role-pick-final', 'You keep this kit for the whole game, even if you start over.'
    end

    test 'the role page takes a fourth card, each with a selected mark in its head' do
      game = new_game
      data = game.scenario_data.deep_dup
      data['playerRoles'] << data['playerRoles'].first.merge('id' => 'fourth', 'name' => 'Fourth')
      game.update!(scenario_data: data)
      get role_page_game_url(game)
      assert_select 'input[name=roleId]', 4
      assert_select '.role-pick-cards[data-count="4"]'
      assert_select '.role-card-head .role-card-tag[aria-hidden=true]', 4
    end

    test 'where Start over can deal a new mystery, both role page notes say so, and a host keeps the old words' do
      game = new_game
      data = game.scenario_data.deep_dup
      ((data['social'] ||= {})['deduction'] ||= {})['roleSets'] = {}
      game.update_column(:scenario_data, data)
      kept = 'You keep this kit for the whole game, even if you start over.'
      get role_page_game_url(game)
      assert_select '#role-pick-final', 'You keep this kit until you start over with a new mystery.'
      Mission.stub(:hacktivity_mode?, true) { get role_page_game_url(game) }
      assert_select '#role-pick-final', kept
      pick(game)
      get role_page_game_url(game)
      assert_select '.role-pick-fixed', 'You can only change your role by starting over with a new mystery.'
    end

    test 'a pick adds the kit to the shared items and sets player_role' do
      game = new_game
      body = pick(game)
      assert_response :success
      assert_equal game_path(game), body['redirect_url']
      assert_equal %w[test_phone role_logger_one role_logger_two role_dropbox], inventory_ids(game)
      assert_equal 'technician', game.player_state.dig('globalVariables', 'player_role')
      assert_equal 'technician', game.player_state['playerRole']
      get game_url(game)
      assert_response :success
      assert_select '.pp-role-readonly', /Technician/
      get role_page_game_url(game)
      assert_select 'form#role-pick-form', 0
      assert_select '.role-pick-fixed', /can't be changed/
      assert_match 'Technician', response.body
    end

    test 'bootstrap sends no playerRoles and no other role item' do
      game = new_game
      pick(game)
      get scenario_game_url(game)
      assert_response :success
      assert_not response.parsed_body.key?('playerRoles')
      assert_not_includes response.body, 'role_copier'
      assert_not_includes response.body, 'role_pick'
    end

    test 'unknown and malformed ids are refused' do
      game = new_game
      ['wizard', '', 'x' * 41, nil, ['technician'], { 'id' => 'technician' }, 3].each do |bad|
        assert_refused game, :unprocessable_entity, 'bad_role', bad
      end
    end

    test 'a second pick is refused' do
      game = new_game
      pick(game)
      assert_refused game, :conflict, 'already_chosen', 'examiner'
      assert_refused game, :conflict, 'already_chosen', 'technician'
    end

    test 'a mission without roles is unchanged and refuses a pick' do
      plain = PlayerRolesScenario.data.except('playerRoles')
      game = new_game(scenario: plain)
      assert_not game.player_state.key?('serverRoleGlobals')
      assert_not game.player_state.key?('roleBaseline')
      assert_not_includes game.client_unwritable_global_names, 'player_role'
      get game_url(game)
      assert_response :success
      get role_page_game_url(game)
      assert_redirected_to game_path(game)
      assert_refused game, :unprocessable_entity, 'no_roles'
      post reset_game_url(game), as: :json
      assert_equal %w[test_phone], inventory_ids(game)
    end

    PROGRESS = {
      'a finished task' => ->(g) { g.update_columns(tasks_completed: 1) },
      'a finished aim' => ->(g) { g.update_columns(objectives_completed: 1) },
      'an unlocked object' => ->(g) { g.player_state['unlockedObjects'] = ['store_note'] },
      'a person met' => ->(g) { g.player_state['encounteredNPCs'] = ['porter'] },
      'an opened room' => ->(g) { g.player_state['unlockedRooms'] = %w[front_room store_room] },
      'a move out of the start room' => ->(g) { g.player_state['currentRoom'] = 'store_room' },
      'a submitted flag' => ->(g) { g.player_state['submitted_flags'] = ['x'] },
      'an objectives record' => ->(g) { g.player_state['objectivesState'] = { 'tasks' => { 'a' => {} } } },
      'a changed setting' => ->(g) { g.player_state['globalVariables']['seen'] = true },
      'a changed inventory' => ->(g) { g.player_state['inventory'] << { 'type' => 'notes', 'id' => 'found' } },
      'a note' => ->(g) { g.player_state['notes'] = [{ 'title' => 'x' }] },
      'a triggered event' => ->(g) { g.player_state['triggeredEvents'] = { 'x' => true } },
      'a shown brief' => ->(g) { g.player_state['scenarioBriefShown'] = true },
      'a room change' => ->(g) { g.player_state['room_states'] = { 'front_room' => { 'x' => 1 } } },
      'a handed item' => ->(g) { g.player_state['npc_given_items'] = { 'porter' => ['x'] } },
      'lost health' => ->(g) { g.player_state['health'] = 80 },
      'a print sample' => ->(g) { g.player_state['biometricSamples'] = [{ 'owner' => 'x' }] },
      'phone state' => ->(g) { g.player_state['phoneState'] = { 'x' => 1 } },
      'mail state' => ->(g) { g.player_state['mailState'] = { 'x' => 1 } }
    }.freeze

    PROGRESS.each do |label, change|
      test "#{label} closes the choice and the game plays on" do
        game = new_game
        change.call(game)
        game.save!
        assert_not game.reload.role_choice_needed?
        assert_refused game, :conflict, 'started'
        get game_url(game)
        assert_response :success
      end
    end

    test 'an empty objectives skeleton is not progress' do
      game = new_game
      game.player_state['objectivesState'] = { 'aims' => {}, 'tasks' => {} }
      game.save!
      assert game.reload.role_choice_needed?
    end

    test "a role's starting settings are server-owned, for every role" do
      data = PlayerRolesScenario.data
      data['globalVariables'].merge!('has_badge' => false, 'seen' => false)
      data['playerRoles'][2]['startGlobals'] = { 'has_badge' => true, 'undeclared' => true }
      game = new_game(scenario: data)
      assert_equal %w[player_role has_badge], game.server_role_global_names
      put sync_state_game_url(game), params: { globalVariables: { 'has_badge' => true } }, as: :json
      assert_nil game.reload.player_state.dig('globalVariables', 'has_badge')
      assert game.role_choice_needed?
      pick(game, 'con_artist')
      assert_equal true, game.reload.player_state.dig('globalVariables', 'has_badge')
      put sync_state_game_url(game), params: { globalVariables: { 'has_badge' => false, 'seen' => true } }, as: :json
      assert_equal true, game.reload.player_state.dig('globalVariables', 'has_badge')
      assert_equal true, game.player_state.dig('globalVariables', 'seen')
    end

    test "an admin opening another player's unpicked game gets the read-only page, and the pick stays" do
      @player.update!(role: 'admin')
      game = new_game(player: break_escape_demo_users(:other_user))
      get game_url(game)
      assert_redirected_to role_page_game_path(game)
      get role_page_game_url(game)
      assert_match 'No role chosen yet', response.body
      assert_not_includes response.body, 'shared kit'
      assert_select '.role-pick-confirm', 0
      assert game.reload.role_choice_needed?
    end

    test 'an older saved game with no baseline is never changed' do
      game = new_game
      game.update_columns(player_state: game.player_state.except('roleBaseline', 'serverRoleGlobals'))
      assert_refused game, :conflict, 'started'
      get game_url(game)
      assert_response :success
      get role_page_game_url(game)
      assert_match 'shared kit', response.body
    end

    test "another player's game is refused" do
      game = new_game(player: break_escape_demo_users(:other_user))
      post choose_role_game_url(game), params: { roleId: 'technician' }, as: :json
      assert_not response.successful?
      assert_nil game.reload.player_state['playerRole']
    end

    test 'an admin cannot choose for a player' do
      @player.update!(role: 'admin')
      game = new_game(player: break_escape_demo_users(:other_user))
      get role_page_game_url(game)
      assert_response :success
      assert_select 'form#role-pick-form', 0
      assert_refused game, :forbidden, 'not_your_game'
    end

    test 'Start over keeps the role and its kit' do
      game = new_game
      pick(game, 'examiner')
      kit = inventory_ids(game)
      assert_equal %w[test_phone role_pick role_prints], kit
      post reset_game_url(game), as: :json
      assert_response :success
      assert_equal kit, inventory_ids(game)
      assert_equal 'examiner', game.player_state['playerRole']
      assert_equal 'examiner', game.player_state.dig('globalVariables', 'player_role')
      assert_not game.role_choice_needed?
      assert_refused game, :conflict, 'already_chosen'
    end

    test 'Start over before a pick still asks' do
      game = new_game
      post reset_game_url(game), as: :json
      assert game.reload.role_choice_needed?
    end

    test 'a new session asks again with the shared kit' do
      game = new_game
      pick(game)
      post new_session_game_url(game), as: :json
      assert_response :success
      fresh = Game.where(player: @player, mission: @mission).order(:id).last
      assert_not_equal game.id, fresh.id
      assert fresh.role_choice_needed?
      assert_equal %w[test_phone], inventory_ids(fresh)
    end

    test 'a sync cannot write player_role, before or after the pick' do
      game = new_game
      put sync_state_game_url(game), params: { globalVariables: { 'player_role' => 'examiner' } }, as: :json
      assert_response :success
      assert_equal '', game.reload.player_state.dig('globalVariables', 'player_role').to_s
      assert game.role_choice_needed?, 'the dropped write is not progress'
      pick(game)
      put sync_state_game_url(game), params: { globalVariables: { 'player_role' => 'examiner' } }, as: :json
      assert_response :success
      assert_equal 'technician', game.reload.player_state.dig('globalVariables', 'player_role')
    end

    test 'hostile role and item names are shown as text' do
      data = PlayerRolesScenario.data
      role = data['playerRoles'].first
      role['id'] = 'x"><script>1</script>'
      role['name'] = '<script>alert(1)</script>'
      role['summary'] = '"><img src=x onerror=alert(2)>'
      role['icon'] = '../../etc/passwd'
      role['items'].first['name'] = '<b onmouseover=alert(3)>pick</b>'
      game = new_game(scenario: data)
      get role_page_game_url(game)
      assert_response :success
      ['<script>alert', '<img src=x', '<b onmouseover', '<script>1', 'etc/passwd'].each do |raw|
        assert_not_includes response.body, raw
      end
      assert_includes response.body, '&lt;script&gt;alert(1)&lt;/script&gt;'
    end
  end

  # Two picks at once: threads need real commits, so this class is not transactional.
  class PlayerRolesRaceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    self.use_transactional_tests = false

    # Holds the first pick inside the game lock until released.
    module Pause
      private

      def apply_player_role!(role)
        gate = Thread.current[:role_pause]
        if gate
          Thread.current[:role_pause] = nil
          gate[:inside].push(true)
          gate[:release].pop
        end
        super
      end
    end

    setup do
      Game.prepend(Pause) unless Game <= Pause
      @player = break_escape_demo_users(:test_user)
      PlayerRolesScenario.prefer_sprite!(@player)
      @game = Game.create!(mission: PlayerRolesScenario.mission, player: @player)
    end

    teardown do
      Game.where(id: @game.id).delete_all
      Mission.where(name: 'test_eh_roles').delete_all
    end

    def pick_in_thread(role_id, gate = nil)
      Thread.new do
        Thread.current[:role_pause] = gate
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post choose_role_game_path(@game), params: { roleId: role_id }, as: :json
          [s.response.status, s.response.parsed_body['reason']]
        end
      end
    end

    test 'two picks at once: one wins, the other waits and is told a role is set' do
      gate = { inside: Queue.new, release: Queue.new }
      first = pick_in_thread('technician', gate)
      assert Timeout.timeout(10) { gate[:inside].pop }
      second = pick_in_thread('examiner')
      sleep 0.7
      assert second.alive?, 'the second pick ran while the first held the game lock'
      gate[:release].push(true)
      assert_equal [200, nil], first.value
      assert_equal [409, 'already_chosen'], second.value
      ids = @game.reload.player_state['inventory'].map { |i| i['id'] }
      assert_equal %w[test_phone role_logger_one role_logger_two role_dropbox], ids
    end
  end
end
