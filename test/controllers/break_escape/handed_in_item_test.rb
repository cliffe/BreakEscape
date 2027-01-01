require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# An item handed in for a favour or a quest never comes back: not in its container, not into the bag, not in a
# person's hands after a reload. Derived from the case record (Game#handed_in_item_ids).
module BreakEscape
  class HandedInItemTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    ITEM = ->(id) { { 'id' => id, 'type' => 'notes', 'name' => "the #{id}", 'takeable' => true } }

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # The drawer also holds the mug and a spare; the witness holds an item with the mug's id
    def favour_scenario(deduction: true)
      s = DeductionCaseScenario.scenario
      drawer = s['rooms']['lobby']['objects'].find { |o| o['id'] == 'drawer' }
      drawer['contents'] += [ITEM.call('mug'), ITEM.call('spare')]
      s['rooms']['lobby']['npcs'].first['itemsHeld'] << ITEM.call('mug')
      s['social'].delete('deduction') unless deduction
      s
    end

    def game_for(scenario: favour_scenario, **state)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario,
                                   state: { 'encounteredNPCs' => %w[ded_a ded_b witness] }.merge(state.transform_keys(&:to_s)))
    end

    def offered(**extra)
      game_for(**{ deduction: { 'v' => 1, 'earned' => ['c_b_office'] } }.merge(extra))
    end

    def listed(game, container = 'drawer')
      get "#{game_url(game)}/container/#{container}"
      assert_response :success, response.body
      response.parsed_body['contents'].map { |i| i['id'] }
    end

    def inventory(game, action, id)
      post inventory_game_url(game), params: { action_type: action, item: { type: 'notes', id: id, name: "the #{id}" } },
                                     as: :json
      response.parsed_body
    end

    def favour(game)
      post deduction_favour_game_url(game), params: { suspect: 'ded_b' }, as: :json
      response.parsed_body
    end

    def hand_in_mug(game)
      assert inventory(game, 'add', 'mug')['success']
      favour(game)
      assert_response :success, response.body
      inventory(game, 'remove', 'mug') # the browser runs the remove_item effect
    end

    def held(game)
      Array(game.reload.player_state['inventory']).map { |i| i['id'] }
    end

    test 'a favour item handed in is listed no more and cannot be taken again' do
      game = offered
      assert_includes listed(game), 'mug'
      hand_in_mug(game)
      assert_equal %w[memo spare], listed(game)
      reply = inventory(game, 'add', 'mug')
      assert_response :unprocessable_entity
      assert_equal 'Item not found in scenario: notes', reply['message']
      assert_not_includes held(game), 'mug'
    end

    test 'an item not handed in is listed again once it leaves the bag' do
      game = offered
      hand_in_mug(game)
      assert inventory(game, 'add', 'spare')['success']
      assert_not_includes listed(game), 'spare'
      inventory(game, 'remove', 'spare')
      assert_includes listed(game), 'spare'
      assert inventory(game, 'add', 'spare')['success']
    end

    test 'a refused favour hides nothing' do
      not_offered = game_for
      assert inventory(not_offered, 'add', 'mug')['success']
      assert_equal 'not offered', favour(not_offered)['error']
      inventory(not_offered, 'remove', 'mug')
      assert_includes listed(not_offered), 'mug'

      not_held = offered
      assert_equal 'item not held', favour(not_held)['error']
      assert_includes listed(not_held), 'mug'
      assert inventory(not_held, 'add', 'mug')['success']
    end

    test 'a handed-in item is not back in a person\'s hands after a reload, standing or knocked out' do
      game = offered
      held_by_witness = -> { game.reload.filtered_room_data('lobby')['npcs'].first }
      assert_includes held_by_witness.call['itemsHeld'].map { |i| i['id'] }, 'mug'
      hand_in_mug(game)
      assert_equal ['card'], held_by_witness.call['itemsHeld'].map { |i| i['id'] }

      game.player_state['globalVariables']['npc_ko_witness'] = true
      game.player_state['npcStates'] = { 'witness' => { 'isKO' => true } }
      game.save!
      npc = held_by_witness.call
      assert_not_includes Array(npc['itemsHeld']).map { |i| i['id'] }, 'mug'
      assert_not_includes Array(npc['koDropPending']).map { |i| i.is_a?(Hash) ? i['id'] : i }, 'mug'
    end

    test 'a mission without deduction lists and takes as before' do
      game = game_for(scenario: favour_scenario(deduction: false))
      assert_empty game.handed_in_item_ids
      assert inventory(game, 'add', 'mug')['success']
      inventory(game, 'remove', 'mug')
      assert_includes listed(game), 'mug'
      assert inventory(game, 'add', 'mug')['success']
    end

    # ── quests ──────────────────────────────────────────────────────

    QUEST_PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    MEMBERS = %w[ded_pq_vale ded_pq_ross].freeze # dealt as fixture A: the first is guilty, the second is not

    def quest_game
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(QUEST_PATH)))
      dealt = Game.new(scenario_data: data)
      dealt.deal_deduction_case!(seed: nil, fixture: 'A')
      s = dealt.scenario_data
      MEMBERS.each do |m|
        s['social']['deduction']['quests'][m].merge!('item' => "gift_#{m}", 'steps' => [{ 'kind' => 'talked', 'id' => 'gift_talk' }] * 2)
        s['social']['deduction']['quests'][m].delete('unlockFact')
      end
      s['rooms'][s['startRoom']]['objects'] << { 'id' => 'gift_box', 'type' => 'safe', 'name' => 'Box', 'locked' => false,
                                                'contents' => MEMBERS.map { |m| ITEM.call("gift_#{m}") } + [ITEM.call('spare')] }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s,
                                   state: { 'encounteredNPCs' => MEMBERS, 'unlockedRooms' => [s['startRoom']],
                                            'currentRoom' => s['startRoom'], 'unlockedObjects' => ['gift_box'], 'globalVariables' => { 'gift_talk' => true } })
    end

    test 'a quest item handed in never comes back, and the listing reads the same for either role' do
      MEMBERS.each do |m|
        game = quest_game
        assert inventory(game, 'add', "gift_#{m}")['success'], response.body
        post deduction_quest_game_url(game), params: { suspect: m }, as: :json
        assert_response :success, response.body
        inventory(game, 'remove', "gift_#{m}")
        assert_equal MEMBERS.map { |x| "gift_#{x}" } - ["gift_#{m}"] + ['spare'], listed(game, 'gift_box'), m
        inventory(game, 'add', "gift_#{m}")
        assert_response :unprocessable_entity
      end
    end
  end
end
