require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# P10-S1, plan §11.9 "Cells" and "Route claims": deduction/fact's light checks and its repeat answer,
# route claims by grant number, and every server earn point going through earn_cells! with its fade check.
module BreakEscape
  class DeductionFactTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def case_game(state = {})
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state)
    end

    def claim(game, body)
      post deduction_fact_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    # ---------------------------------------------------------------- claims with a fact
    test 'a declared npc route with the NPC met grants and answers the entry' do
      game = case_game('encounteredNPCs' => ['witness'])
      body = claim(game, fact: 'c_a_said', via: 'npc', id: 'witness')
      assert body['granted']
      assert_equal 'ded_a', body.dig('facts', 'c_a_said', 'deduction', 'suspect')
      assert_equal ['c_a_said'], earned(game)
      assert_not_includes Array(game.player_state['earnedFacts']), 'c_a_said'
    end

    test 'a declared object route in a reached room grants' do
      game = case_game
      assert claim(game, fact: 'c_a_motive', via: 'object', id: 'desk')['granted']
    end

    test 'an undeclared route, an unmet NPC, an unreached room, a non-cell fact and the favour are refused' do
      game = case_game
      [{ fact: 'c_a_said', via: 'object', id: 'desk' },     # undeclared
       { fact: 'c_a_said', via: 'npc', id: 'witness' },     # NPC not met
       { fact: 'c_b_office', via: 'object', id: 'cabinet' }, # office not reached
       { fact: 'plain_fact', via: 'npc', id: 'witness' },   # not a cell
       { fact: 'c_b_office', via: 'favour', id: 'ded_b' },  # favour route
       { fact: 'nope', via: 'npc', id: 'witness' }].each do |b|
        body = claim(game, b)
        assert_equal({ 'granted' => false, 'facts' => {} }, body, b.inspect)
      end
      assert_empty earned(game)
    end

    test 'a route whose closedBy global is true is refused; a faded cell on a route without closedBy still grants' do
      game = case_game('encounteredNPCs' => ['witness'], 'globalVariables' => { 'gate_closed' => true })
      assert_not claim(game, fact: 'c_b_closed', via: 'npc', id: 'witness')['granted']

      game = case_game('encounteredNPCs' => ['witness'], 'globalVariables' => { 'deduction_faded_c_a_said' => true })
      assert claim(game, fact: 'c_a_said', via: 'npc', id: 'witness')['granted']
    end

    test 'a repeat returns the stored entry and earns nothing twice' do
      game = case_game('encounteredNPCs' => ['witness'])
      first = claim(game, fact: 'c_a_said', via: 'npc', id: 'witness')
      game.reload.update_columns(player_state: game.player_state.merge('encounteredNPCs' => []))
      again = claim(game, fact: 'c_a_said', via: 'npc', id: 'witness')
      assert_equal first['facts'], again['facts']
      assert again['granted']
      assert_equal ['c_a_said'], earned(game)
    end

    test 'a timer claim is accepted with no room check' do
      game = case_game
      assert claim(game, fact: 'c_b_timer', via: 'timer', id: 'tm1')['granted']
    end

    # ---------------------------------------------------------------- route claims
    test 'route claims earn only grant n of the source; out of range or no grants is refused' do
      game = case_game
      body = claim(game, via: 'object', id: 'desk', n: 0)
      assert_equal ['c_a_motive'], body['facts'].keys
      assert_equal ['c_a_motive'], earned(game)
      body = claim(game, via: 'object', id: 'desk', n: 1)
      assert_equal ['c_a_means'], body['facts'].keys
      assert_equal %w[c_a_motive c_a_means], earned(game)
      assert_not claim(game, via: 'object', id: 'desk', n: 2)['granted']
      assert_not claim(game, via: 'object', id: 'evidence', n: 0)['granted']
      assert_not claim(game, via: 'object', id: 'cabinet', n: 0)['granted'] # office not reached
      assert claim(game, via: 'trigger', id: 't_desk', n: 0)['granted']
      assert claim(game, via: 'timer', id: 'tm1', n: 0)['granted']
    end

    test 'the rewrite and the claim number the grants the same way (both through cell_grants)' do
      game = case_game
      grants = DeductionRoutes.cell_grants(game.scenario_data, 'object', 'desk')
      assert_equal [[0, ['c_a_motive']], [1, ['c_a_means']]], grants.map { |g| [g['n'], g['facts']] }
      get room_game_url(game, room_id: 'lobby')
      desk = response.parsed_body.dig('room', 'objects')&.find { |o| o['id'] == 'desk' } ||
             response.parsed_body['objects']&.find { |o| o['id'] == 'desk' }
      actions = desk['triggerOnInteract']
      assert_equal 0, actions[0]['route']
      assert_equal 'globalVars.first_ok === true', actions[0]['condition']
      inner = actions[2]['onConfirm'][0]
      assert_equal 1, inner['route']
      assert_equal ['plain_fact'], inner['facts']
      assert_equal 'desk', inner['place']
      # the stored scenario is untouched by the rewrite
      assert_equal 'c_a_motive', game.reload.scenario_data.dig('rooms', 'lobby', 'objects', 0, 'triggerOnInteract', 0, 'fact')
    end

    # ---------------------------------------------------------------- server earn points
    test 'a revealsFacts pickup earns its cell through earn_cells!, outside earnedFacts, and not once faded' do
      game = case_game
      item = game.scenario_data.dig('rooms', 'lobby', 'objects', 1).deep_dup
      game.add_inventory_item!(item, fact_source: true)
      assert_equal ['c_a_item'], earned(game)
      assert_equal ['plain_fact'], game.player_state['earnedFacts']
      assert_includes game.earned_fact_ids, 'c_a_item'
      assert_equal %w[c_a_item plain_fact], game.earned_fact_entries(%w[c_a_item plain_fact]).keys.sort

      faded = case_game('globalVariables' => { 'deduction_faded_c_a_item' => true })
      faded.add_inventory_item!(item.deep_dup, fact_source: true)
      assert_empty earned(faded)
      assert_not_includes faded.earned_fact_ids, 'c_a_item'
    end

    test 'a declared grant (fact_source: false) earns nothing' do
      game = case_game
      game.add_inventory_item!(game.scenario_data.dig('rooms', 'lobby', 'objects', 1).deep_dup, fact_source: false)
      assert_empty earned(game)
    end

    test 'a flagRewards grant_fact (stamp_earned_facts!) earns the cell, and not once faded' do
      game = case_game
      assert_equal ['c_b_flag'], game.stamp_earned_facts!(['c_b_flag'])
      game.save!
      assert_equal ['c_b_flag'], earned(game)
      assert_empty Array(game.player_state['earnedFacts'])

      faded = case_game('globalVariables' => { 'deduction_faded_c_b_flag' => true })
      assert_empty faded.stamp_earned_facts!(['c_b_flag'])
      assert_empty Array(faded.player_state.dig('deduction', 'earned'))
    end

    test 'earned cells stay outside EARNED_FACTS_CAP' do
      full = Array.new(EarnedFacts::EARNED_FACTS_CAP) { |i| "f#{i}" }
      game = case_game('earnedFacts' => full)
      game.stamp_earned_facts!(['c_b_flag'])
      assert_equal ['c_b_flag'], game.player_state.dig('deduction', 'earned')
      assert_equal EarnedFacts::EARNED_FACTS_CAP, game.player_state['earnedFacts'].length
    end

    # A case game whose witness has served one post (`p1`) carrying a cell as its fact
    def feed_cell_game(globals = {}, topic = false)
      scenario = DeductionCaseScenario.scenario.deep_dup
      scenario['social']['deduction']['topicClues'] = {} if topic
      witness = scenario['rooms']['lobby']['npcs'].find { |n| n['id'] == 'witness' }
      witness['feed'] = { 'site' => 'friendface', 'person' => 'W',
                          'posts' => [{ 'id' => 'p1', 'text' => 'hi', 'fact' => 'c_a_said' }] }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario,
                                   state: { 'feedRevealed' => { 'witness' => { 'shown' => ['p1'] } },
                                            'globalVariables' => globals })
    end

    def witness_npc(game)
      AccessWork.room_npc(game.scenario_data, 'witness')
    end

    test 'a served feed post whose fact is a cell is earned on the read, not the serve' do
      game = feed_cell_game
      assert_equal ['c_a_said'], game.served_feed_cells
      assert_empty game.earn_read_feed_cells!
      assert_empty Array(game.player_state.dig('deduction', 'earned'))
      assert_equal 'c_a_said', game.send(:feed_answer, witness_npc(game), 'p1', 0).dig('fact', 'id'),
                   'the entry ships before the read, so the player can read it'

      %w[se_feed_read_c_a_said se_intel_c_a_said].each do |read|
        game = feed_cell_game(read => true)
        assert_equal ['c_a_said'], game.earn_read_feed_cells!, read
        assert_equal ['c_a_said'], game.player_state.dig('deduction', 'earned')
        assert_empty game.earn_read_feed_cells!, 'nothing twice'
      end
    end

    test 'reading a feed later turns a told clue into research, in a topicClues case only (R4 minor 5)' do
      [true, false].each do |topic|
        game = feed_cell_game({ 'se_feed_read_c_a_said' => true }, topic)
        game.earn_cells!(['c_a_said'], origin: { 'how' => 'talk', 'from' => 'witness', 'channel' => 'person' })
        assert_equal (topic ? ['c_a_said'] : []), game.earn_read_feed_cells!
        assert_equal (topic ? 'osint' : 'talk'), game.deduction_origin('c_a_said')['how']
        assert_empty game.earn_read_feed_cells!, 'nothing twice'
      end
    end

    test 'a feed cell faded before the read ships no fact entry and is never earned' do
      game = feed_cell_game('deduction_faded_c_a_said' => true, 'se_feed_read_c_a_said' => true)
      assert_empty game.earn_read_feed_cells!
      assert_empty Array(game.player_state.dig('deduction', 'earned'))
      answer = game.send(:feed_answer, witness_npc(game), 'p1', 0)
      assert_nil answer['fact']
      assert_equal 'hi', answer.dig('post', 'text')
    end

    test 'a feed cell read whose sync never earned it is earned by the next deduction request' do
      game = feed_cell_game('se_feed_read_c_a_said' => true)
      assert_empty earned(game)
      # A route that judges the case (a fact claim judges nothing and does not run the catch-up)
      post deduction_favour_game_url(game), params: { suspect: 'ded_a' }, as: :json
      assert_includes earned(game), 'c_a_said'
    end

    test 'a feed cell read whose sync never earned it is earned by the bootstrap' do
      game = feed_cell_game('se_feed_read_c_a_said' => true)
      get scenario_game_url(game), as: :json
      assert_response :success, response.body
      assert_includes earned(game), 'c_a_said'
    end

    test 'in a case a served post whose cell is not in earned does not count on read' do
      game = case_game
      game.define_singleton_method(:served_feed_fact_ids) { %w[c_a_said plain_fact] }
      assert_not_includes game.earned_fact_ids, 'plain_fact', 'served but not read: nothing yet'
      game.player_state['globalVariables'] = (game.player_state['globalVariables'] || {}).merge(
        'se_feed_read_plain_fact' => true, 'se_feed_read_c_a_said' => true
      )
      assert_includes game.earned_fact_ids, 'plain_fact'
      assert_not_includes game.earned_fact_ids, 'c_a_said', 'a reader never earns a cell: deduction.earned is written at the earn points'
    end

    test 'a retried add of a held evidence item answers the same facts from the stored copy' do
      game = case_game
      item = game.scenario_data.dig('rooms', 'lobby', 'objects', 1).deep_dup
      game.add_inventory_item!(item, fact_source: true)
      post inventory_game_url(game), params: { action_type: 'add', item: { id: 'evidence', type: 'notes', name: 'Evidence' } },
                                     as: :json
      assert_response :success
      assert response.parsed_body['already']
      assert_equal %w[c_a_item plain_fact], response.parsed_body['facts'].keys.sort
    end
  end
end
