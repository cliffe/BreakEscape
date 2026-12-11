# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# MCI slice J (M1): the browser never learns which intel facts a route object offers. The server strips
# `routeFacts` (and `routeKeepsText`) from every payload, sends `routeHeld: true` on an object whose facts are
# all held, and lists the objects a grant just made held in that answer only (nothing stored, nothing re-sent).
module BreakEscape
  class DeductionRouteHeldTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario_with_routes
      s = DeductionCaseScenario.scenario.deep_dup
      objects = s.dig('rooms', 'lobby', 'objects')
      objects.find { |o| o['id'] == 'desk' }['routeFacts'] = %w[c_a_motive]
      objects.find { |o| o['id'] == 'evidence' }['routeFacts'] = %w[c_a_motive c_a_item]
      drawer = objects.find { |o| o['id'] == 'drawer' }
      objects << { 'id' => 'poster', 'type' => 'notes', 'name' => 'Poster', 'routeFacts' => %w[plain_fact] }
      objects << { 'id' => 'mixed', 'type' => 'notes', 'name' => 'Mixed', 'routeFacts' => %w[c_a_motive plain_fact] }
      s.dig('rooms', 'office', 'objects') << { 'id' => 'vault', 'type' => 'notes', 'name' => 'Vault', 'routeFacts' => %w[c_a_motive] }
      drawer['routeFacts'] = %w[c_a_motive]
      drawer['routeKeepsText'] = true
      drawer['contents'].first['routeFacts'] = %w[c_a_motive]
      s
    end

    def route_game(earned = [], extra = {})
      state = earned.empty? ? {} : { 'deduction' => { 'v' => 1, 'earned' => earned } }
      state = state.merge(extra)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario_with_routes, state: state)
    end

    def lobby_objects(game)
      get room_game_url(game, room_id: 'lobby')
      assert_response :success
      body = response.parsed_body
      (body.dig('room', 'objects') || body['objects']).index_by { |o| o['id'] }
    end

    def claim(game, body)
      post deduction_fact_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    test 'the bootstrap, the room answer and the container answer carry no routeFacts or routeKeepsText' do
      game = route_game(%w[c_a_motive c_a_item])
      get scenario_game_url(game)
      assert_response :success
      assert_no_match(/routeFacts|routeKeepsText/, response.body)
      get room_game_url(game, room_id: 'lobby')
      assert_no_match(/routeFacts|routeKeepsText/, response.body)
      get "/break_escape/games/#{game.id}/container/drawer"
      assert_no_match(/routeFacts|routeKeepsText/, response.body)
    end

    test 'routeHeld is true only when every listed fact is held' do
      none = lobby_objects(route_game)
      assert_not none['desk'].key?('routeHeld')
      assert_not none['evidence'].key?('routeHeld')

      one = lobby_objects(route_game(%w[c_a_motive]))
      assert_equal true, one['desk']['routeHeld'], 'its one fact is held'
      assert_not one['evidence'].key?('routeHeld'), 'only one of its two facts is held'

      other = lobby_objects(route_game(%w[c_a_item]))
      assert_not other['desk'].key?('routeHeld')
      assert_not other['evidence'].key?('routeHeld')

      both = lobby_objects(route_game(%w[c_a_motive c_a_item]))
      assert_equal true, both['evidence']['routeHeld']
    end

    test 'an object marked routeKeepsText is never flagged held, whatever the player holds' do
      objs = lobby_objects(route_game(%w[c_a_motive c_a_item]))
      assert_not objs['drawer'].key?('routeHeld')
    end

    test 'a claim answer lists the objects that just became held, once, and stores nothing' do
      game = route_game
      body = claim(game, via: 'object', id: 'desk', n: 0)
      assert body['granted']
      assert_equal %w[desk memo], body['routeHeld'], 'desk and the memo item are held; evidence needs c_a_item too; the drawer keeps its text'
      assert_not_includes JSON.generate(game.reload.player_state), 'routeHeld'
      again = claim(game, via: 'object', id: 'desk', n: 0)
      assert again['granted']
      assert_not again.key?('routeHeld'), 'a repeat makes nothing newly held'
      assert_equal true, lobby_objects(game)['desk']['routeHeld'], 'and a reload carries the flag'
    end

    # m1: the claim answer lists only objects in rooms the player has reached; the rest pick the flag up when their room loads
    test 'a claim answer does not list a route object in a room the player has not reached' do
      game = route_game
      assert_not game.player_reached_room?('office')
      body = claim(game, via: 'object', id: 'desk', n: 0)
      assert_not_includes body['routeHeld'], 'vault', 'the office is locked and unvisited'
      reached = route_game([], 'unlockedRooms' => %w[lobby office])
      assert_includes claim(reached, via: 'object', id: 'desk', n: 0)['routeHeld'], 'vault', 'the same object once its room is reached'
    end

    # m2: an object whose facts are not cells is held through its se_intel_ global or the earnedFacts list
    test 'a non-cell fact holds an object through its se_intel_ global or earnedFacts, and not otherwise' do
      assert_not lobby_objects(route_game)['poster'].key?('routeHeld')
      assert_equal true, lobby_objects(route_game([], 'globalVariables' => { 'se_intel_plain_fact' => true }))['poster']['routeHeld']
      assert_equal true, lobby_objects(route_game([], 'earnedFacts' => %w[plain_fact]))['poster']['routeHeld']
      assert_not lobby_objects(route_game([], 'globalVariables' => { 'se_intel_plain_fact' => false }))['poster'].key?('routeHeld')
      assert_not lobby_objects(route_game([], 'earnedFacts' => %w[open_fact]))['poster'].key?('routeHeld'), 'a different fact does not hold it'
    end

    test 'an object mixing a cell and a non-cell fact needs both, and a claim lists it once both are held' do
      assert_not lobby_objects(route_game(%w[c_a_motive]))['mixed'].key?('routeHeld'), 'the cell alone is not enough'
      assert_not lobby_objects(route_game([], 'earnedFacts' => %w[plain_fact]))['mixed'].key?('routeHeld'), 'the non-cell fact alone is not enough'
      assert_not_includes claim(route_game, via: 'object', id: 'desk', n: 0)['routeHeld'], 'mixed'
      body = claim(route_game([], 'earnedFacts' => %w[plain_fact]), via: 'object', id: 'desk', n: 0)
      assert_includes body['routeHeld'], 'mixed'
    end

    test 'a claim that holds nothing new for any route object sends no routeHeld' do
      game = route_game
      body = claim(game, fact: 'c_a_said', via: 'npc', id: 'witness')
      assert_not body.key?('routeHeld')
    end
  end
end
