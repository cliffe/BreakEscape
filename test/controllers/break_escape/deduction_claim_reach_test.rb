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
      facts = s.dig('social', 'intelFacts')
      facts['c_a_item']['deduction']['routes'] = %w[memo slip flyer pc_file].map { |id| { 'via' => 'object', 'id' => id } } +
                                                 [{ 'via' => 'object', 'id' => 'card', 'room' => 'lobby' }]
      facts['c_b_trig']['deduction']['routes'] << { 'via' => 'trigger', 'id' => 't_memo' }
      s['triggers'] << { 'id' => 't_memo', 'on' => 'item_picked_up', 'where' => { 'itemId' => 'memo' },
                         'actions' => grant.call('c_b_trig') }
      s
    end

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
  end
end
