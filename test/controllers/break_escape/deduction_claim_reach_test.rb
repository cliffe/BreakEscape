# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Review routeheld major P: an object (or trigger) route claim checked only that the route's room was reached. A
# forged POST deduction/fact on an item inside a box the player has never opened earned the cell, and its answer
# told whether that box holds a route item. The claim now also needs the item in hand, or every container it sits in
# open to the player (the route-held notion: route_container_closed? and route_item_held?).
module BreakEscape
  class DeductionClaimReachTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # c_a_item: object routes on the memo (in the locked drawer), a slip (in a locked tin inside the drawer), a loose
    # flyer, a file on a sign-in PC and the witness's card (explicit room). c_b_trig: a trigger on picking up the memo.
    def reach_scenario
      s = DeductionCaseScenario.scenario.deep_dup
      objects = s.dig('rooms', 'lobby', 'objects')
      grant = ->(fact) { [{ 'type' => 'grant_fact', 'fact' => fact }] }
      drawer = objects.find { |o| o['id'] == 'drawer' }
      memo = drawer['contents'].first
      memo['triggerOnInteract'] = grant.call('c_a_item')
      drawer['contents'] << { 'id' => 'tin', 'type' => 'safe', 'name' => 'Tin', 'takeable' => true, 'locked' => true,
                              'lockType' => 'key',
                              'contents' => [{ 'id' => 'slip', 'type' => 'notes', 'name' => 'Slip', 'takeable' => true,
                                               'triggerOnInteract' => grant.call('c_a_item') }] }
      objects << { 'id' => 'flyer', 'type' => 'notes', 'name' => 'Flyer', 'triggerOnInteract' => grant.call('c_a_item') }
      objects << { 'id' => 'lobby_pc', 'type' => 'pc', 'name' => 'PC', 'locked' => true, 'lockType' => 'login',
                   'contents' => [{ 'id' => 'pc_file', 'type' => 'text_file', 'name' => 'File',
                                    'triggerOnInteract' => grant.call('c_a_item') }] }
      s.dig('rooms', 'lobby', 'npcs').first['itemsHeld'] <<
        { 'id' => 'phone', 'type' => 'phone', 'name' => 'Phone', 'locked' => true, 'lockType' => 'pin',
          'contents' => [{ 'id' => 'sms', 'type' => 'notes', 'name' => 'SMS', 'triggerOnInteract' => grant.call('c_a_item') }] }
      facts = s.dig('social', 'intelFacts')
      facts['c_a_item']['deduction']['routes'] = %w[memo slip flyer pc_file].map { |id| { 'via' => 'object', 'id' => id } } +
                                                 %w[card sms].map { |id| { 'via' => 'object', 'id' => id, 'room' => 'lobby' } }
      # c_b_trig: triggers on picking up the memo or the card, on opening the tin, and on a server-owned and a
      # client-written global
      facts['c_b_trig']['deduction']['routes'] += %w[t_memo t_card t_tin_open t_key t_desk_seen].map do |id|
        { 'via' => 'trigger', 'id' => id, 'room' => 'lobby' }
      end
      s['triggers'] += [
        { 'id' => 't_memo', 'on' => 'item_picked_up', 'where' => { 'itemId' => 'memo' } },
        { 'id' => 't_card', 'on' => 'item_picked_up', 'where' => { 'itemId' => 'card' } },
        { 'id' => 't_tin_open', 'on' => 'item_unlocked', 'where' => { 'itemId' => 'tin' } },
        { 'id' => 't_key', 'on' => "global_variable_changed:#{SERVER_GLOBAL}", 'where' => { 'value' => true } },
        { 'id' => 't_desk_seen', 'on' => 'global_variable_changed:desk_seen', 'where' => { 'value' => true } }
      ].map { |t| t.merge('actions' => grant.call('c_b_trig')) }
      s
    end

    # Written only by the server (the onEarn of c_a_motive); the memo below makes it a server-owned name
    SERVER_GLOBAL = 'a_key_sighted'

    def server_owned(extra = {})
      { 'serverDeductionGlobals' => [SERVER_GLOBAL] }.merge(extra)
    end

    def given(*entries)
      { 'npc_given_items' => { 'witness' => entries } }
    end

    CARD = { 'type' => 'keycard', 'id' => 'card', 'name' => 'Card' }.freeze
    PHONE = { 'type' => 'phone', 'id' => 'phone', 'name' => 'Phone' }.freeze

    def reach_game(state = {})
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: reach_scenario, state: state)
    end

    def closed_drawer(extra = {})
      reach_game({ 'unlockedObjects' => [] }.merge(extra))
    end

    def claim(game, body)
      post deduction_fact_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    def assert_refused(body, msg = nil)
      assert_equal({ 'granted' => false, 'facts' => {} }, body, msg)
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    test 'a forged claim on an item inside a box the player never opened is refused and earns nothing' do
      game = closed_drawer
      assert game.player_reached_room?('lobby')
      assert_refused claim(game, via: 'object', id: 'memo', n: 0), 'numbered grant of the memo in the shut drawer'
      assert_refused claim(game, fact: 'c_a_item', via: 'object', id: 'memo'), 'the same cell named directly'
      assert_refused claim(game, via: 'trigger', id: 't_memo', n: 0), 'a trigger on picking the memo up'
      assert_refused claim(game, via: 'object', id: 'slip', n: 0), 'two boxes down'
      assert_empty earned(game)
    end

    test 'the refusal reads the same as a claim on an id no box holds, so it is no probe' do
      game = closed_drawer
      assert_equal claim(game, via: 'object', id: 'no_such_item', n: 0), claim(game, via: 'object', id: 'memo', n: 0)
    end

    test 'an item in an opened box earns its cell, by claim and by trigger' do
      game = reach_game('unlockedObjects' => ['drawer'])
      body = claim(game, via: 'object', id: 'memo', n: 0)
      assert body['granted']
      assert_equal %w[c_a_item], body['facts'].keys
      assert claim(game, via: 'trigger', id: 't_memo', n: 0)['granted']
      assert_equal %w[c_a_item c_b_trig].sort, earned(game).sort
    end

    test 'an item the player holds earns its cell with its box shut, as a plain row or under scenarioData' do
      plain = closed_drawer('inventory' => [{ 'id' => 'memo', 'type' => 'notes', 'name' => 'Memo' }])
      assert claim(plain, via: 'object', id: 'memo', n: 0)['granted']
      wrapped = closed_drawer('inventory' => [{ 'type' => 'notes', 'scenarioData' => { 'id' => 'memo', 'type' => 'notes' } }])
      assert claim(wrapped, via: 'object', id: 'memo', n: 0)['granted']
    end

    test 'a loose item in a reached room earns its cell; nothing changes for the room check' do
      assert claim(closed_drawer, via: 'object', id: 'flyer', n: 0)['granted']
    end

    test 'nested boxes: every box on the way must be open, unless a box on the way is carried' do
      shut_tin = reach_game('unlockedObjects' => ['drawer'])
      assert_refused claim(shut_tin, via: 'object', id: 'slip', n: 0), 'drawer open, tin still locked'

      both_open = reach_game('unlockedObjects' => %w[drawer tin])
      assert claim(both_open, via: 'object', id: 'slip', n: 0)['granted'], 'drawer and tin opened'

      tin_row = { 'id' => 'tin', 'type' => 'safe', 'name' => 'Tin' }
      carried_open = closed_drawer('unlockedObjects' => ['tin'], 'inventory' => [tin_row])
      assert claim(carried_open, via: 'object', id: 'slip', n: 0)['granted'], 'tin carried and opened, drawer shut again'

      carried_shut = closed_drawer('inventory' => [tin_row])
      assert_refused claim(carried_shut, via: 'object', id: 'slip', n: 0), 'tin carried but never opened'
    end

    test 'a file on a sign-in PC with no live session is refused' do
      assert_refused claim(reach_game, via: 'object', id: 'pc_file', n: 0)
    end

    test 'an NPC-held route item earns its cell only once the player holds it' do
      game = reach_game
      assert_refused claim(game, fact: 'c_a_item', via: 'object', id: 'card'), 'still with the witness'
      held = reach_game('inventory' => [{ 'id' => 'card', 'type' => 'keycard', 'name' => 'Card' }])
      assert claim(held, fact: 'c_a_item', via: 'object', id: 'card')['granted']
    end

    # R1 M1: a claim retried after the player handed the given item on still earns its cell
    test 'an NPC-given item earns its cell after it has left the inventory, by object route and by trigger' do
      game = reach_game(given(CARD))
      assert claim(game, fact: 'c_a_item', via: 'object', id: 'card')['granted']
      assert claim(game, via: 'trigger', id: 't_card', n: 0)['granted']
    end

    test 'a trigger on an item still with its NPC is refused' do
      assert_refused claim(reach_game, via: 'trigger', id: 't_card', n: 0)
    end

    # R1 M1: a note read in place inside a container an NPC gave
    test 'an item inside a given NPC container counts once that container is open' do
      assert_refused claim(reach_game, fact: 'c_a_item', via: 'object', id: 'sms'), 'phone still with the witness'
      assert_refused claim(reach_game(given(PHONE)), fact: 'c_a_item', via: 'object', id: 'sms'), 'phone given, still locked'
      open = reach_game(given(PHONE).merge('unlockedObjects' => ['phone']))
      assert claim(open, fact: 'c_a_item', via: 'object', id: 'sms')['granted']
    end

    # R1 minor: an item_unlocked trigger names the box itself, so the box's own lock counts
    test 'an item_unlocked trigger on a box is refused while that box is locked' do
      assert_refused claim(reach_game('unlockedObjects' => ['drawer']), via: 'trigger', id: 't_tin_open', n: 0)
      assert claim(reach_game('unlockedObjects' => %w[drawer tin]), via: 'trigger', id: 't_tin_open', n: 0)['granted']
    end

    # R1 M2: a server-owned global is stored before the browser hears of it, so its trigger's claim can be checked
    test 'a trigger on a server-owned global is refused until the server has stored the value' do
      assert_refused claim(reach_game(server_owned), via: 'trigger', id: 't_key', n: 0)
      wrong = reach_game(server_owned('globalVariables' => { SERVER_GLOBAL => false }))
      assert_refused claim(wrong, via: 'trigger', id: 't_key', n: 0)
      set = reach_game(server_owned('globalVariables' => { SERVER_GLOBAL => true }))
      assert claim(set, via: 'trigger', id: 't_key', n: 0)['granted']
    end

    # R1 M2: a client-written global reaches the server on a later sync, usually after the claim, so it is not checked
    test 'a trigger on a client-written global is not refused for a value the server has not seen yet' do
      assert claim(reach_game, via: 'trigger', id: 't_desk_seen', n: 0)['granted']
    end
  end
end
