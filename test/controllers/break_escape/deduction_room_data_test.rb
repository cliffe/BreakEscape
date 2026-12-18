require 'test_helper'
require_relative '../../support/deduction_t5'
require_relative '../../support/deduction_case_scenario'

# P10-S1, plan §11.9 "Room data" and T10's room scan, server half: `withhold_case_ties!` over every room
# and container answer in a case, and byte-identical answers for scenarios without `social.deduction`.
module BreakEscape
  class DeductionRoomDataTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # ---------------------------------------------------------------- T5 goldens
    DeductionT5::SCENARIOS.each do |name|
      test "T5 #{name}: every room and container answer is byte-identical to the golden" do
        live = DeductionT5.room_answers(self, name, @player)
        assert_equal DeductionT5.golden(name, 'rooms', live), JSON.pretty_generate(live)
      end
    end

    # ---------------------------------------------------------------- a small case
    def case_game(state = {})
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state)
    end

    def room(game, id)
      get room_game_url(game, room_id: id)
      assert_response :success
      response.parsed_body
    end

    def objects_of(body)
      body.dig('room', 'objects') || body['objects'] || []
    end

    test 'GET /room holds no cell tie, hook or text-form board line on a cell' do
      body = room(case_game, 'lobby')
      assert_empty DeductionCaseScenario.cell_ties(body)
      text = JSON.generate(body)
      assert_not_includes text, 'se_intel_c_a_motive'
      assert_not_includes text, 'se_intel_c_a_said'
      objects = objects_of(body)
      assert_equal ['plain_fact'], objects.find { |o| o['id'] == 'evidence' }['revealsFacts']
      board = objects.find { |o| o['id'] == 'desk' }['commandBoard']
      assert_equal %w[tl_fact tl_plain], board['timeline'].map { |e| e['id'] }
      assert_equal ['idle'], board['statusRows'][0]['states'].map { |st| st['label'] }
      station = objects.find { |o| o['id'] == 'station' }
      assert_equal [{ 'type' => 'set_global', 'key' => 'station_used', 'value' => true },
                    { 'type' => 'grant_facts', 'facts' => ['plain_fact'] }], station['flagRewards']
      npc = (body.dig('room', 'npcs') || body['npcs']).find { |n| n['id'] == 'witness' }
      assert_equal ['item_picked_up:memo'], npc['eventMappings'].map { |m| m['eventPattern'] }
      assert_equal({ 'type' => 'grant_fact', 'route' => 0 }, npc['eventMappings'][0]['onTrigger'][0])
      assert_not npc['itemsHeld'][0].key?('revealsFacts')
    end

    test 'a string facts on a grant_facts flag reward is coerced and withheld, never shipped raw (X3 R2-1)' do
      scenario = DeductionCaseScenario.scenario
      st = scenario['rooms']['lobby']['objects'].find { |o| o['id'] == 'station' }
      st['flagRewards'] = [{ 'type' => 'grant_facts', 'facts' => 'c_b_flag', 'place' => 'the station' }]
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario)
      body = room(game, 'lobby')
      assert_not_includes JSON.generate(body), 'c_b_flag'
      assert_empty DeductionCaseScenario.cell_ties(body)
      station = objects_of(body).find { |o| o['id'] == 'station' }
      assert_equal [], Array(station['flagRewards'])
    end

    # X3 R3-1, R3-3: a string or object `facts` on an onConfirm grant_facts is coerced, numbered and withheld.
    [['a string', 'c_a_means'], ['an object', { 'c_a_means' => true }]].each do |label, facts|
      test "#{label} facts on a confirm_action grant_facts never ships its cell id raw (X3 R3-1)" do
        scenario = DeductionCaseScenario.scenario
        desk = scenario['rooms']['lobby']['objects'].find { |o| o['id'] == 'desk' }
        desk['triggerOnInteract'][2]['onConfirm'] = [{ 'type' => 'grant_facts', 'facts' => facts, 'place' => 'desk' }]
        game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario)
        body = room(game, 'lobby')
        assert_not_includes JSON.generate(body), 'c_a_means'
        assert_empty DeductionCaseScenario.cell_ties(body)
        shipped = objects_of(body).find { |o| o['id'] == 'desk' }['triggerOnInteract'][2]['onConfirm'][0]
        assert_equal [], shipped['facts']
        assert_kind_of Integer, shipped['route']
        # the route claim is granted and the cell earned (X3 R4-3)
        post deduction_fact_game_url(game), params: { via: 'object', id: 'desk', n: shipped['route'] }, as: :json
        assert_response :success
        assert response.parsed_body['granted'], "claim refused: #{response.parsed_body}"
        assert_includes game.reload.player_state.dig('deduction', 'earned'), 'c_a_means'
      end
    end

    test 'an object facts on a grant_facts flag reward is withheld too (X3 R3-3)' do
      scenario = DeductionCaseScenario.scenario
      st = scenario['rooms']['lobby']['objects'].find { |o| o['id'] == 'station' }
      st['flagRewards'] = [{ 'type' => 'grant_facts', 'facts' => { 'c_b_flag' => true } }]
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario)
      assert_not_includes JSON.generate(room(game, 'lobby')), 'c_b_flag'
    end

    test 'an earned cell keeps its revealsFacts id and its board lines' do
      body = room(case_game('deduction' => { 'v' => 1, 'earned' => %w[c_a_item c_a_motive c_a_said] }), 'lobby')
      objects = objects_of(body)
      assert_equal %w[c_a_item plain_fact], objects.find { |o| o['id'] == 'evidence' }['revealsFacts']
      board = objects.find { |o| o['id'] == 'desk' }['commandBoard']
      assert_equal %w[tl_text tl_fact tl_plain], board['timeline'].map { |e| e['id'] }
      assert_equal ['A flagged', 'idle'], board['statusRows'][0]['states'].map { |st| st['label'] }
      # a cell grant still ships in the route form: the grant ties a source to a cell, earned or not
      desk = objects.find { |o| o['id'] == 'desk' }
      assert_equal 0, desk['triggerOnInteract'][0]['route']
    end

    test 'GET /container holds no unearned cell id and the stored scenario keeps it' do
      game = case_game
      get "/break_escape/games/#{game.id}/container/drawer"
      assert_response :success
      memo = response.parsed_body['contents'][0]
      assert_not memo.key?('revealsFacts')
      assert_equal({ 'type' => 'grant_fact', 'route' => 0 }, memo['triggerOnInteract'][0])
      assert_equal ['c_a_item'], game.reload.scenario_data.dig('rooms', 'lobby', 'objects', 2, 'contents', 0, 'revealsFacts')
    end

    test 'item_for_answer and client_inventory withhold an unearned cell id; the stored inventory keeps it' do
      item = { 'id' => 'card', 'type' => 'keycard', 'name' => 'Card', 'revealsFacts' => %w[c_a_said plain_fact] }
      game = case_game('inventory' => [item])
      assert_equal ['plain_fact'], game.item_for_answer(item)['revealsFacts']
      assert_equal ['plain_fact'], game.client_inventory[0]['revealsFacts']
      assert_equal %w[c_a_said plain_fact], game.player_state['inventory'][0]['revealsFacts']
    end

    test 'without a case, item_for_answer and client_inventory are unchanged' do
      item = { 'id' => 'card', 'type' => 'keycard', 'name' => 'Card', 'revealsFacts' => %w[c_a_said plain_fact] }
      scenario = DeductionCaseScenario.scenario
      scenario['social'].delete('deduction')
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: { 'inventory' => [item] },
                                                                                       scenario: scenario)
      assert_equal %w[c_a_said plain_fact], game.item_for_answer(item)['revealsFacts']
      assert_equal %w[c_a_said plain_fact], game.client_inventory[0]['revealsFacts']
      assert_equal 'c_a_motive', objects_of(room(game, 'lobby')).find { |o| o['id'] == 'desk' }['triggerOnInteract'][0]['fact']
    end

    test 'room preview (preload) holds no cell tie and equals the normal payload; the locked office is 403' do
      scenario = DeductionCaseScenario.scenario.merge('roomPreload' => true)
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario)
      get room_game_url(game, room_id: 'lobby'), params: { preview: 1 }, as: :json
      assert_response :success
      body = response.parsed_body
      assert_equal true, body['preview']
      assert_empty DeductionCaseScenario.cell_ties(body)
      text = JSON.generate(body)
      assert_not_includes text, 'se_intel_c_a_motive'
      assert_not_includes text, 'se_intel_c_a_said'
      assert_not_includes text, 'secret twist'
      previewed = body['room']

      get room_game_url(game, room_id: 'lobby'), as: :json
      assert_equal response.parsed_body['room'], previewed

      get room_game_url(game, room_id: 'office'), params: { preview: 1 }, as: :json
      assert_response :forbidden
    end
  end
end
