# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/keyring_login_scenario'

module BreakEscape
  # A desk with a `phoneLine` is reachable without meeting its person when the server can see the
  # player could place the call: the line is a starting phone's contact (scenario file) or a room
  # phone lists it and the server has served that room. The server never reads phoneState.
  class HelpdeskPhoneLineTest < ActiveSupport::TestCase
    KS = KeyringLoginScenario
    LINE = 'quay_line'
    RIGHT_SAM = { 'staff_no' => 'A-1042', 'manager' => 'Dana Pryce' }.freeze
    EVENTS = %w[helpdesk_request account_password_reset account_mfa_reenrolled signin_fail signin_lockout].freeze

    # start_phone: a starting phone listing the line. room_phone: a non-takeable phone in desk_room.
    def build(phone_line: LINE, start_phone: false, room_phone: false, state: {}, line_npc: true, desk_extra: {})
      data = KS.scenario
      data['logSources'] = { 'desk' => { 'title' => 'Desk', 'events' => EVENTS } }
      desk = { 'npc' => 'ria', 'verify' => 'questions', 'questions' => %w[staff_no manager], 'minCorrect' => 2,
               'maxTries' => 3, 'resets' => %w[password mfa],
               'questionLabels' => { 'staff_no' => 'Staff number', 'manager' => 'Line manager' } }
      desk['phoneLine'] = phone_line if phone_line
      data['helpdesks'] = { 'it_desk' => desk.merge(desk_extra) }
      lobby_npcs = data['rooms']['lobby']['npcs']
      lobby_npcs << { 'id' => 'ria', 'displayName' => 'Ria Desk', 'npcType' => 'person', 'position' => { 'x' => 6, 'y' => 2 } }
      lobby_npcs << { 'id' => LINE, 'displayName' => 'Quay line', 'npcType' => 'phone', 'phoneId' => 'quay_phone' } if line_npc
      lobby_npcs.find { |n| n['id'] == 'sam' }['creds'].merge!(
        'resetPassword' => 'Tern-Harbour-41', 'recovery' => { 'staff_no' => 'A-1042', 'manager' => 'Dana Pryce' }
      )
      data['startItemsInInventory'] = [{ 'type' => 'phone', 'name' => 'Phone', 'takeable' => true,
                                         'phoneId' => start_phone ? 'quay_phone' : 'player_phone',
                                         'npcIds' => [start_phone ? LINE : 'sam'] }]
      if room_phone
        data['rooms']['desk_room']['objects'] << { 'id' => 'quay_wall_phone', 'type' => 'phone', 'name' => 'Wall phone',
                                                   'takeable' => false, 'phoneId' => 'quay_phone', 'npcIds' => [LINE] }
      end
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: data,
                         player_state: { 'currentRoom' => 'lobby', 'encounteredNPCs' => %w[sam] }.merge(state))
    end

    def ask(game, desk_id: 'it_desk')
      game.request_helpdesk!(desk_id, 'sokafor', 'password', RIGHT_SAM)
    end

    def assert_unavailable(game, **opts)
      before = game.player_state.deep_dup
      res = ask(game, **opts)
      assert_equal [:unprocessable_entity, { reason: 'unavailable' }], [res[:status], res[:body]]
      assert_equal before, game.player_state, 'a refused request must store nothing'
    end

    test 'a starting phone that lists the line reaches the desk with its person never met' do
      game = build(start_phone: true)
      assert_not_includes game.player_state['encounteredNPCs'], 'ria'
      assert_equal :ok, ask(game)[:status]
    end

    test 'a room phone listing the line reaches the desk once the server has served that room' do
      game = build(room_phone: true, state: { 'unlockedRooms' => %w[desk_room] })
      assert_equal :ok, ask(game)[:status]
    end

    test 'a phone on another phoneId does not reach the line even if its npcIds name it' do
      game = build(start_phone: true)
      game.scenario_data['startItemsInInventory'][0]['phoneId'] = 'player_phone'
      assert_unavailable(game)
    end

    test 'a phone on the line phoneId with no npcIds lists every line on it, as the client does' do
      game = build(start_phone: true)
      game.scenario_data['startItemsInInventory'][0]['npcIds'] = []
      assert_equal :ok, ask(game)[:status]
      other = build(start_phone: true)
      other.scenario_data['startItemsInInventory'][0]['npcIds'] = %w[sam]
      assert_unavailable(other)
    end

    test 'a room phone in a room the server has not served is unavailable, and so is the line with no phone' do
      assert_unavailable(build(room_phone: true))
      assert_unavailable(build)
    end

    test 'a client phoneState claim for the line changes nothing' do
      claim = { LINE => { 'history' => [{ 'type' => 'npc', 'text' => 'hello' }] } }
      assert_unavailable(build(room_phone: true, state: { 'phoneState' => claim }))
      assert_unavailable(build(state: { 'phoneState' => claim }))
    end

    test 'a currentRoom claim alone does not reach the phone room' do
      assert_unavailable(build(room_phone: true, state: { 'currentRoom' => 'desk_room' }))
    end

    test 'a person desk met in person still works with a phoneLine set, and a phoneLine adds no stored key' do
      met = build(state: { 'encounteredNPCs' => %w[sam ria] })
      reached = build(start_phone: true)
      assert_equal :ok, ask(met)[:status]
      assert_equal :ok, ask(reached)[:status]
      assert_equal met.player_state.keys.sort, reached.player_state.keys.sort, 'same keys as an in-person grant'
      assert_not_includes reached.player_state.keys, 'phoneLine'
    end

    test 'a phoneLine naming something not in the scenario is refused even if a phone lists it' do
      game = build(phone_line: 'ghost_line', start_phone: true)
      game.scenario_data['startItemsInInventory'][0]['npcIds'] = %w[ghost_line]
      assert_unavailable(game)
    end

    test 'a phoneLine naming a person NPC, not a phone line, is refused' do
      game = build(phone_line: 'sam')
      game.scenario_data['startItemsInInventory'][0]['npcIds'] = %w[sam]
      assert_unavailable(game)
    end

    test 'a phoneLine that is not a string is ignored: the in-person rule applies' do
      [%w[quay_line], { 'x' => 1 }, 7, ''].each do |bad|
        game = build(phone_line: bad, start_phone: true)
        assert_unavailable(game)
      end
    end

    test 'a desk with no phoneLine keeps the in-person rule even when the line is reachable' do
      assert_unavailable(build(phone_line: nil, start_phone: true))
      assert_unavailable(build(phone_line: nil, room_phone: true, state: { 'unlockedRooms' => %w[desk_room] }))
    end

    test 'a forged desk id is not_found' do
      game = build(start_phone: true)
      res = ask(game, desk_id: 'no_such_desk')
      assert_equal [:not_found, { reason: 'not_found' }], [res[:status], res[:body]]
    end

    test 'a knocked-out or account-only desk person is unavailable even with the line reachable' do
      ko = build(start_phone: true, state: { 'npcHostility' => { 'ria' => { 'ko' => true } } })
      assert_unavailable(ko)
      only = build(start_phone: true)
      only.scenario_data['rooms']['lobby']['npcs'].find { |n| n['id'] == 'ria' }['accountOnly'] = true
      assert_unavailable(only)
    end
  end
end
