require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# accusation.searchBody (KO2 item 3, commit 3b6f024b2a): a mission that ends by its missionConclusion aim, not by go
# below, still settles every downed unsearched member before the ending counts anything. Three ways in: the credits'
# POST conclude (Game#conclude_mission!), the aim's last task (complete_task -> check_mission_conclusion), and go
# below (deduction_body_search_test 'go below settles every unsearched KO'). test_pq_quests fixture A: ded_pq_vale is
# the cultist, ded_pq_ross innocent; an end aim is added to the dealt scenario.
module BreakEscape
  class DeductionBodySearchEndTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    VALE = 'ded_pq_vale'.freeze
    ROSS = 'ded_pq_ross'.freeze
    NKEM = 'ded_pq_nkem'.freeze
    HANDLER = 'ded_pq_handler'.freeze
    OLD = 10_000
    VALE_CELLS = %w[pq_vale_w pq_vale_o pq_vale_b pq_vale_m].freeze
    ROSS_CELLS = %w[pq_ross_w pq_ross_o pq_ross_b pq_ross_m].freeze
    END_AIM = { 'aimId' => 'ko3_end', 'title' => 'End', 'status' => 'active', 'order' => 99,
                'missionConclusion' => true, 'concludeRequires' => {},
                'tasks' => [{ 'taskId' => 'ko3_end_task', 'title' => 'End', 'type' => 'manual', 'status' => 'active' }] }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    GATED = 'ko4_gate'.freeze

    def game_for(search:, gate: false)
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      game = Game.new(scenario_data: data)
      game.deal_deduction_case!(seed: nil, fixture: 'A')
      s = game.scenario_data
      s['social']['deduction']['accusation']['searchBody'] = true if search
      aim = END_AIM.deep_dup
      aim['concludeRequires'] = { 'globals' => [GATED] } if gate
      s['objectives'] = Array(s['objectives']).reject { |a| a.is_a?(Hash) && a['missionConclusion'] } + [aim]
      state = { 'encounteredNPCs' => [VALE, ROSS, NKEM, HANDLER], 'inventory' => [] }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: s)
    end

    def accuse_and_ko(game, who)
      post deduction_accuse_game_url(game), params: { suspect: who }, as: :json
      game.reload.player_state['npcHostility'] = (game.player_state['npcHostility'] || {}).merge(who => { 'ko' => true })
      game.player_state['deduction']['accusations'][who]['at'] -= OLD
      game.save!
    end

    def acc(game, who)
      game.reload.player_state.dig('deduction', 'accusations', who)
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    def doom(game)
      Game.new(scenario_data: game.scenario_data, player_state: game.reload.player_state).doom_level
    end

    ENDINGS = {
      conclude: ->(t, game) { t.post t.conclude_game_url(game), as: :json },
      last_task: ->(t, game) { t.post t.complete_task_game_url(game, task_id: 'ko3_end_task'), as: :json }
    }.freeze

    ENDINGS.each do |way, finish|
      test "the #{way} ending settles an unsearched cultist and innocent first; only the cultist gives cells" do
        game = game_for(search: true)
        accuse_and_ko(game, VALE)
        accuse_and_ko(game, ROSS)
        finish.call(self, game)
        assert_response :success
        assert_equal 'completed', game.reload.status, response.body
        assert_equal %w[settled beaten], acc(game, VALE).values_at('state', 'result')
        assert_equal %w[settled wronged], acc(game, ROSS).values_at('state', 'result')
        assert_equal VALE_CELLS.sort, (earned(game) & VALE_CELLS).sort
        assert_equal [], earned(game) & ROSS_CELLS
        assert_equal 23 - 12 + 25, doom(game)
      end

      test "the #{way} ending leaves the records alone with the option off" do
        game = game_for(search: false)
        accuse_and_ko(game, VALE)
        accuse_and_ko(game, ROSS)
        finish.call(self, game)
        assert_response :success
        assert_equal 'completed', game.reload.status, response.body
        assert_equal 'open', acc(game, VALE)['state']
        assert_equal 'open', acc(game, ROSS)['state']
        assert_equal 23, doom(game)
      end
    end

    # KO4 item 2: the settle waits for the ending's own gate. A refused /conclude, or a last task whose aim cannot
    # conclude yet, settles nobody; once the gate is met the ending settles first and then counts.
    ENDINGS.each do |way, finish|
      test "a #{way} ending held by its gate settles nobody; the body stays open" do
        game = game_for(search: true, gate: true)
        accuse_and_ko(game, VALE)
        accuse_and_ko(game, ROSS)
        finish.call(self, game)
        assert_response :success
        assert_not_equal 'completed', game.reload.status
        assert_nil game.mission_concluded_at
        assert_equal 'open', acc(game, VALE)['state']
        assert_equal 'open', acc(game, ROSS)['state']
        assert_equal [], earned(game) & (VALE_CELLS + ROSS_CELLS)
        assert_equal 23, doom(game)
      end
    end

    test 'a conclude refused by its gate settles nobody; met later, the same ending settles first' do
      game = game_for(search: true, gate: true)
      accuse_and_ko(game, VALE)
      post conclude_game_url(game), as: :json
      assert_response :success
      assert_equal false, response.parsed_body['success']
      assert_equal ["global:#{GATED}"], response.parsed_body['missing']
      assert_equal 'open', acc(game, VALE)['state']
      game.reload.player_state['globalVariables'] = (game.player_state['globalVariables'] || {}).merge(GATED => true)
      game.save!
      post conclude_game_url(game), as: :json
      assert_equal true, response.parsed_body['success'], response.body
      assert_equal %w[settled beaten], acc(game, VALE).values_at('state', 'result')
      assert_equal VALE_CELLS.sort, (earned(game) & VALE_CELLS).sort
    end

    test 'a second end call after the settle applies nothing more' do
      game = game_for(search: true)
      accuse_and_ko(game, VALE)
      post conclude_game_url(game), as: :json
      before = game.reload.player_state.slice('deduction', 'doom', 'globalVariables').to_json
      post conclude_game_url(game), as: :json
      assert_response :success
      assert_equal before, game.reload.player_state.slice('deduction', 'doom', 'globalVariables').to_json
    end
  end
end
