# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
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
      # MCI J2 (R1 B1): a cell counts as destroyed only when every route of it is closed. c_a_motive: both routes carry
      # the fade global. c_a_means: the desk route does, the witness route stays open. c_b_closed: its one route closes
      # on the fade global or on gate_closed.
      facts = s.dig('social', 'intelFacts')
      fade = ->(c) { "deduction_faded_#{c}" }
      facts['c_a_motive']['deduction']['routes'] = [
        { 'via' => 'object', 'id' => 'desk', 'place' => 'the desk', 'closedBy' => fade.call('c_a_motive') },
        { 'via' => 'npc', 'id' => 'witness', 'closedBy' => [fade.call('c_a_motive')] }
      ]
      facts['c_a_means']['deduction']['routes'] = [
        { 'via' => 'object', 'id' => 'ledger', 'place' => 'the ledger', 'closedBy' => fade.call('c_a_means') },
        { 'via' => 'npc', 'id' => 'witness' }
      ]
      facts['c_b_closed']['deduction']['routes'] = [
        { 'via' => 'object', 'id' => 'gate', 'place' => 'the gate', 'closedBy' => ['gate_closed', fade.call('c_b_closed')] }
      ]
      objects << { 'id' => 'ledger', 'type' => 'notes', 'name' => 'Ledger', 'routeFacts' => %w[c_a_means] }
      objects << { 'id' => 'gate', 'type' => 'notes', 'name' => 'Gate', 'routeFacts' => %w[c_b_closed] }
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
    # MCI J (B): a non-cell fact arrives by state sync, so the sync answer lists the objects it newly completed
    def sync_intel(game, globals)
      put "/break_escape/games/#{game.id}/sync_state", params: { globalVariables: globals }, as: :json
      assert_response :success
      response.parsed_body
    end

    test 'a sync that completes a mixed object lists it, once, and stores nothing' do
      game = route_game(%w[c_a_motive], 'unlockedRooms' => %w[lobby office])
      body = sync_intel(game, 'se_intel_plain_fact' => true)
      assert_equal %w[mixed poster], body['routeHeld'], 'the mixed object (cell already earned) and the plain-fact poster'
      assert_not_includes JSON.generate(game.reload.player_state), 'routeHeld'
      again = sync_intel(game, 'se_intel_plain_fact' => true)
      assert_not again.key?('routeHeld'), 'a repeat sync completes nothing new'
      assert_equal true, lobby_objects(game)['mixed']['routeHeld'], 'and a reload carries the flag'
    end

    test 'a sync lists a completed object only when its room is reached' do
      game = route_game(%w[c_a_motive])
      assert_not game.player_reached_room?('office')
      body = sync_intel(game, 'se_intel_plain_fact' => true)
      assert_not_includes Array(body['routeHeld']), 'vault', 'the vault sits in an unreached room (and only needs the cell)'
      assert_includes body['routeHeld'], 'mixed'
    end

    test 'a sync with no intel global, or one that completes nothing, sends no routeHeld' do
      game = route_game(%w[c_a_motive])
      assert_not sync_intel(game, 'unrelated_flag' => true).key?('routeHeld')
      assert_not sync_intel(game, 'se_intel_other_fact' => true).key?('routeHeld'), 'a fact no route object lists'
    end

    # T4 1a: the held line ("nothing here you don't already have") must not show while a takeable item is still inside
    def lockbox_game(inventory, unlocked: [], contents: nil)
      s = scenario_with_routes
      s.dig('rooms', 'lobby', 'objects') << {
        'id' => 'lockbox', 'type' => 'safe', 'name' => 'Lockbox', 'locked' => true, 'lockType' => 'key', 'routeFacts' => %w[c_a_motive],
        'contents' => contents || [{ 'id' => 'keepsake', 'type' => 'notes', 'name' => 'Keepsake', 'takeable' => true },
                                   { 'id' => 'pinned', 'type' => 'notes', 'name' => 'Pinned note', 'takeable' => false }]
      }
      state = { 'deduction' => { 'v' => 1, 'earned' => %w[c_a_motive] }, 'inventory' => inventory, 'unlockedObjects' => unlocked }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s, state: state)
    end

    test 'a route object holding a takeable item the player has not taken is not flagged held' do
      opened = %w[lockbox]
      assert_not lobby_objects(lockbox_game([], unlocked: opened))['lockbox'].key?('routeHeld'), 'the keepsake is still inside'
      held = [{ 'type' => 'notes', 'id' => 'keepsake', 'name' => 'Keepsake' }]
      assert_equal true, lobby_objects(lockbox_game(held, unlocked: opened))['lockbox']['routeHeld'],
                   'taken: nothing left there; an untakeable note does not count'
      body = claim(route_game_with_lockbox_unheld, via: 'object', id: 'desk', n: 0)
      assert_not_includes body['routeHeld'], 'lockbox', 'a claim does not list it either'
    end

    test 'a locked, unopened container is never flagged held, whether or not something takeable is inside' do
      full = [{ 'id' => 'keepsake', 'type' => 'notes', 'name' => 'Keepsake', 'takeable' => true }]
      bare = [{ 'id' => 'pinned', 'type' => 'notes', 'name' => 'Pinned note', 'takeable' => false }]
      assert_not lobby_objects(lockbox_game([], contents: full))['lockbox'].key?('routeHeld'), 'locked, item inside'
      assert_not lobby_objects(lockbox_game([], contents: bare))['lockbox'].key?('routeHeld'), 'locked, nothing to take'
      assert_not lobby_objects(lockbox_game([], unlocked: %w[lockbox], contents: full))['lockbox'].key?('routeHeld'),
                 'opened, item still inside'
      assert_equal true, lobby_objects(lockbox_game([], unlocked: %w[lockbox], contents: bare))['lockbox']['routeHeld'],
                   'opened, nothing to take'
    end

    # A claim answer must not name what is inside a box the player has not opened, held or faded
    test 'a claim or sync answer does not list a route item inside an unopened container' do
      shut = { 'unlockedObjects' => [] }
      body = claim(route_game([], shut.deep_dup), via: 'object', id: 'desk', n: 0)
      assert_equal %w[desk], body['routeHeld'], 'the memo in the unopened drawer is not named'
      faded = sync_intel(route_game([], shut.deep_dup), 'deduction_faded_c_a_motive' => true)['routeFaded']
      assert_includes faded, 'desk'
      assert_not_includes faded, 'memo'
    end

    test 'an opened box with a shut box inside is never flagged held, whatever the inner one holds' do
      full = [{ 'id' => 'keepsake', 'type' => 'notes', 'name' => 'Keepsake', 'takeable' => true }]
      [full, []].each do |inside|
        inner = [{ 'id' => 'tin', 'type' => 'safe', 'name' => 'Tin', 'locked' => true, 'lockType' => 'key', 'contents' => inside }]
        shut = lobby_objects(lockbox_game([], unlocked: %w[lockbox], contents: inner))['lockbox']
        assert_not shut.key?('routeHeld'), "inner box shut, #{inside.length} inside"
      end
      inner = [{ 'id' => 'tin', 'type' => 'safe', 'name' => 'Tin', 'locked' => true, 'lockType' => 'key', 'contents' => full }]
      opened = %w[lockbox tin]
      assert_not lobby_objects(lockbox_game([], unlocked: opened, contents: inner))['lockbox'].key?('routeHeld')
      held = [{ 'type' => 'notes', 'id' => 'keepsake', 'name' => 'Keepsake' }]
      assert_equal true, lobby_objects(lockbox_game(held, unlocked: opened, contents: inner))['lockbox']['routeHeld']
    end

    test 'an untaken item with no id still stops the held line' do
      loose = [{ 'type' => 'notes', 'name' => 'Loose page', 'takeable' => true }]
      opened = %w[lockbox]
      assert_not lobby_objects(lockbox_game([], unlocked: opened, contents: loose))['lockbox'].key?('routeHeld')
      held = [{ 'type' => 'notes', 'name' => 'Loose page' }]
      assert_equal true, lobby_objects(lockbox_game(held, unlocked: opened, contents: loose))['lockbox']['routeHeld']
    end

    test 'a sign-in PC with no session is never flagged held and its files are not named' do
      s = scenario_with_routes
      s.dig('rooms', 'lobby', 'objects') << {
        'id' => 'terminal', 'type' => 'pc', 'name' => 'Terminal', 'lockType' => 'login', 'routeFacts' => %w[c_a_motive],
        'contents' => [{ 'id' => 'logfile', 'type' => 'text_file', 'name' => 'Log', 'routeFacts' => %w[c_a_motive] }]
      }
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s, state: {})
      body = claim(game, via: 'object', id: 'desk', n: 0)
      assert_not_includes body['routeHeld'], 'terminal'
      assert_not_includes body['routeHeld'], 'logfile'
      assert_not lobby_objects(game)['terminal'].key?('routeHeld')
    end

    test 'a sign-in PC with a live session has its desktop files named and flagged' do
      s = scenario_with_routes
      s.dig('rooms', 'lobby', 'objects') << {
        'id' => 'terminal', 'type' => 'pc', 'name' => 'Terminal', 'lockType' => 'login',
        'contents' => [{ 'id' => 'logfile', 'type' => 'text_file', 'name' => 'Log', 'routeFacts' => %w[c_a_motive] }]
      }
      state = { 'sessions' => { 'terminal' => { 'id' => 'witness', 'via' => 'claim' } } }
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s, state: state)
      assert_includes claim(game, via: 'object', id: 'desk', n: 0)['routeHeld'], 'logfile'
    end

    test 'a box behind a closed second step is not flagged held until the step is open' do
      s = scenario_with_routes
      s.dig('rooms', 'lobby', 'objects') << {
        'id' => 'gated', 'type' => 'safe', 'name' => 'Gated', 'routeFacts' => %w[c_a_motive], 'contents' => [],
        'secondStep' => { 'kind' => BreakEscape::LockStepModel::LOCK_KINDS.first }
      }
      build = lambda do |unlocked|
        state = { 'deduction' => { 'v' => 1, 'earned' => %w[c_a_motive] }, 'unlockedObjects' => unlocked }
        DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s.deep_dup, state: state)
      end
      assert_not lobby_objects(build.call([]))['gated'].key?('routeHeld')
      assert_equal true, lobby_objects(build.call(%w[gated]))['gated']['routeHeld']
    end

    def route_game_with_lockbox_unheld
      s = scenario_with_routes
      s.dig('rooms', 'lobby', 'objects') << { 'id' => 'lockbox', 'type' => 'safe', 'name' => 'Lockbox', 'routeFacts' => %w[c_a_motive],
                                              'contents' => [{ 'id' => 'keepsake', 'type' => 'notes', 'name' => 'Keepsake', 'takeable' => true }] }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s, state: {})
    end

    test 'a route object ships a bare routeObject marker so a terminal can show its text' do
      objs = lobby_objects(route_game)
      assert_equal true, objs['desk']['routeObject']
      assert_not objs['desk'].key?('routeFacts')
    end

    # MCI J2 (J R1 m4): an object whose every missing cell a tamper destroyed ships routeFaded, so it can say so
    FADED = { 'globalVariables' => { 'deduction_faded_c_a_motive' => true } }.freeze

    test 'routeFaded is set only when every fact the player still lacks is a destroyed cell' do
      objs = lobby_objects(route_game([], FADED.deep_dup))
      assert_equal true, objs['desk']['routeFaded'], 'its one cell was destroyed'
      assert_not objs['desk'].key?('routeHeld')
      assert_not objs['evidence'].key?('routeFaded'), 'c_a_item is still open'
      assert_not objs['mixed'].key?('routeFaded'), 'a non-cell fact is still open'
      assert_not objs['drawer'].key?('routeFaded'), 'an object that keeps its text is never flagged'
      assert_not lobby_objects(route_game)['desk'].key?('routeFaded'), 'nothing destroyed'
      assert_not_includes response.body, 'routeFacts'
    end

    test 'a destroyed cell that was earned anyway reads as held, not faded' do
      objs = lobby_objects(route_game(%w[c_a_motive], FADED.deep_dup))
      assert_equal true, objs['desk']['routeHeld']
      assert_not objs['desk'].key?('routeFaded')
    end

    test 'an object with one destroyed cell and the other earned is faded' do
      objs = lobby_objects(route_game(%w[c_a_item], FADED.deep_dup))
      assert_equal true, objs['evidence']['routeFaded']
    end

    test 'a sync that carries a destroyed-cell global lists the objects it just faded, once' do
      game = route_game([], 'unlockedRooms' => %w[lobby office])
      body = sync_intel(game, 'deduction_faded_c_a_motive' => true)
      assert_equal %w[desk memo vault], body['routeFaded'].sort, 'desk, the memo item and the vault only need that cell; the drawer keeps its text'
      assert_not_includes body['routeFaded'], 'drawer'
      assert_not_includes JSON.generate(game.reload.player_state['deduction'] || {}), 'routeFaded'
      again = sync_intel(game, 'deduction_faded_c_a_motive' => true)
      assert_not again.key?('routeFaded'), 'a repeat fades nothing new'
      assert_equal true, lobby_objects(game)['desk']['routeFaded'], 'and a reload carries the flag'
    end

    # J2 R1 B1: a fade closes only the routes that carry it, so a cell with another open route is not destroyed
    test 'a faded cell with a second open route does not flag the objects that list it' do
      objs = lobby_objects(route_game([], 'globalVariables' => { 'deduction_faded_c_a_means' => true }))
      assert_not objs['ledger'].key?('routeFaded'), 'the witness route to c_a_means is still open'
      assert_equal true, objs['ledger']['routeObject']
      body = sync_intel(route_game, 'deduction_faded_c_a_means' => true)
      assert_not body.key?('routeFaded'), 'and a sync that fades it lists nothing'
    end

    test 'a cell whose every route the fade closes flags its object, but not when another global closes a route too' do
      only_fade = lobby_objects(route_game([], 'globalVariables' => { 'deduction_faded_c_b_closed' => true }))
      assert_equal true, only_fade['gate']['routeFaded']
      both = lobby_objects(route_game([], 'globalVariables' => { 'deduction_faded_c_b_closed' => true, 'gate_closed' => true }))
      assert_not both['gate'].key?('routeFaded'), 'the gate is shut for another reason: the normal preview, no "destroyed"'
      assert_not lobby_objects(route_game([], 'globalVariables' => { 'gate_closed' => true }))['gate'].key?('routeFaded')
    end

    test 'a cell with no routes is never destroyed by a fade' do
      objs = lobby_objects(route_game([], 'globalVariables' => { 'deduction_faded_c_a_item' => true }))
      assert_not objs['evidence'].key?('routeFaded')
    end

    # J2 R1 m5: the unreached-room exclusion, as for routeHeld
    test 'a sync does not list a faded route object in a room the player has not reached' do
      game = route_game
      assert_not game.player_reached_room?('office')
      body = sync_intel(game, 'deduction_faded_c_a_motive' => true)
      assert_not_includes body['routeFaded'], 'vault'
      assert_includes body['routeFaded'], 'desk'
    end

    # J2 R1 M1: a fade global the server holds is sticky against a client write
    test 'a true fade global is set by a sync and never cleared by one' do
      game = route_game
      sync_intel(game, 'deduction_faded_c_a_means' => true)
      assert_equal true, game.reload.player_state['globalVariables']['deduction_faded_c_a_means']
      sync_intel(game, 'deduction_faded_c_a_means' => false)
      assert_equal true, game.reload.player_state['globalVariables']['deduction_faded_c_a_means'], 'false does not clear it'
      sync_intel(game, 'deduction_faded_c_a_means' => nil)
      assert_equal true, game.reload.player_state['globalVariables']['deduction_faded_c_a_means'], 'nor does a delete'
      sync_intel(game, 'ded_faded:c_a_means' => true)
      sync_intel(game, 'ded_faded:c_a_means' => false)
      assert_equal true, game.reload.player_state['globalVariables']['ded_faded:c_a_means']
      sync_intel(game, 'deduction_faded_c_a_said' => false)
      assert_not_equal true, game.reload.player_state['globalVariables']['deduction_faded_c_a_said'], 'an unset fade is not forced on'
    end

    test 'a sync with no destroyed-cell global sends no routeFaded' do
      game = route_game
      assert_not sync_intel(game, 'unrelated_flag' => true).key?('routeFaded')
      assert_not sync_intel(game, 'deduction_faded_c_a_motive' => false).key?('routeFaded')
    end

    # J3 (R2 m3): the sticky rule is per key, so a mixed sync still merges everything else
    test 'a sync mixing a fade global, an intel global and an ordinary one merges all three, and a later false fade is the only key dropped' do
      game = route_game
      sync_intel(game, 'deduction_faded_c_a_means' => true, 'se_intel_plain_fact' => true, 'ordinary_flag' => 'one')
      vars = game.reload.player_state['globalVariables']
      assert_equal true, vars['deduction_faded_c_a_means']
      assert_equal true, vars['se_intel_plain_fact']
      assert_equal 'one', vars['ordinary_flag']
      sync_intel(game, 'deduction_faded_c_a_means' => false, 'se_intel_other_fact' => true, 'ordinary_flag' => 'two')
      vars = game.reload.player_state['globalVariables']
      assert_equal true, vars['deduction_faded_c_a_means'], 'the false fade write is ignored'
      assert_equal true, vars['se_intel_other_fact'], 'the intel global in the same sync still merges'
      assert_equal 'two', vars['ordinary_flag'], 'and so does the ordinary one'
      assert_equal true, vars['se_intel_plain_fact'], 'earlier keys stay'
    end

    # J3 (R2 m3, J2 plan section 13): a forged fade is self-harm only. A player can fade their own route and nobody else's.
    test 'a fade written by a client changes only that game' do
      mine = route_game
      other = route_game
      sync_intel(mine, 'deduction_faded_c_a_means' => true)
      assert_not_equal true, other.reload.player_state.dig('globalVariables', 'deduction_faded_c_a_means')
    end

    # J3 R1 (m3): a walk nested in another puts the outer memo back instead of clearing it
    test 'a nested route walk restores the outer memo' do
      game = route_game([], FADED.deep_dup)
      outer = nil
      game.send(:with_route_walk, %w[a]) do
        outer = game.instance_variable_get(:@route_walk)
        game.send(:with_route_walk, %w[b]) { assert_equal %w[b], game.instance_variable_get(:@route_walk)[:cell_ids] }
        assert_same outer, game.instance_variable_get(:@route_walk)
      end
      assert_nil game.instance_variable_get(:@route_walk)
    end

    # J3 (R2 m2): the room payload walk reuses one cell list and fact map, and the answer is the same as a per-fact rebuild
    test 'the room payload walk builds the intel fact map once and flags the same objects' do
      game = route_game([], FADED.deep_dup)
      calls = 0
      real = BreakEscape::DeductionRoutes.method(:intel_facts)
      counted = ->(scenario) { calls += 1; real.call(scenario) }
      BreakEscape::DeductionRoutes.stub(:intel_facts, counted) do
        game.withhold_case_ties!(game.scenario_data.dig('rooms', 'lobby').deep_dup)
      end
      assert_operator calls, :<=, 2, "a fixed number of fact-map builds, however many route objects it flags (not one per fact)"
      objs = lobby_objects(game)
      assert_equal true, objs['desk']['routeFaded']
      assert_not objs['evidence'].key?('routeFaded')
      assert_not objs['drawer'].key?('routeFaded')
    end
  end
end
