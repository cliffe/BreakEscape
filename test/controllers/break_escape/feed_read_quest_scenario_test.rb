require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# scenarios/test_feed_read_quest: Ross's quest step 1 is a feed_fact step on Mara Quill's post. The post is served
# through the real POST feed_post route, and the read arrives the way the OSINT browser's tracker sends it:
# PUT sync_state with the se_feed_read_ global. The browser half is the scenario's PLAYTEST.md.
module BreakEscape
  class FeedReadQuestScenarioTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_feed_read_quest/scenario.json.erb')
    ROSS = 'ded_pq_ross'.freeze
    POSTER = 'pq_poster'.freeze
    FACT = 'pq_post_fact'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      dealt = Game.new(scenario_data: data)
      dealt.deal_deduction_case!(seed: nil, fixture: 'A')
      state = { 'encounteredNPCs' => [ROSS, POSTER, 'ded_pq_vale', 'ded_pq_nkem'], 'inventory' => [] }
      @game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: dealt.scenario_data)
    end

    def fresh
      Game.find(@game.id)
    end

    def serve_post
      post feed_post_game_url(@game), params: { npc_id: POSTER }, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def sync_globals(globals)
      put sync_state_game_url(@game), params: { globalVariables: globals }, as: :json
      assert_response :success, response.body
    end

    test 'the scenario has the poster, her fact and a feed_fact step 1 for Ross' do
      step = fresh.deduction_quests.dig(ROSS, 'steps', 0)
      assert_equal 'feed_fact', step['kind']
      assert_equal "se_intel_#{FACT}", step['id']
      assert fresh.scenario_data.dig('social', 'intelFacts', FACT)
    end

    test 'a served post is not a read, and the read ticks the step' do
      served = serve_post
      refute_nil served['post'], served.to_s
      assert_equal FACT, served['post']['fact']
      assert_includes fresh.send(:served_feed_fact_ids), FACT
      assert_not_includes fresh.earned_fact_ids, FACT
      assert_equal false, fresh.deduction_quest_steps(ROSS).first

      sync_globals("se_feed_read_#{FACT}" => true)
      assert_includes fresh.earned_fact_ids, FACT
      assert_equal true, fresh.deduction_quest_steps(ROSS).first
    end

    test 'a read of a post the server never served earns nothing and does not tick the step' do
      sync_globals("se_feed_read_#{FACT}" => true)
      assert_empty fresh.send(:served_feed_fact_ids)
      assert_not_includes fresh.earned_fact_ids, FACT
      assert_equal false, fresh.deduction_quest_steps(ROSS).first
    end

    test "the step's `or` evidence ticks it without the post, and the browser is never told what it is" do
      alt = fresh.deduction_quests.dig(ROSS, 'steps', 0, 'or')
      assert_equal({ 'kind' => 'log_read', 'id' => 'pq_door_log' }, alt)
      game = fresh
      game.player_state['logsRead'] = ['pq_door_log']
      game.save!
      assert_not_includes fresh.earned_fact_ids, FACT
      assert_equal true, fresh.deduction_quest_steps(ROSS).first

      get scenario_game_url(@game)
      assert_response :success
      deduction = response.parsed_body.dig('social', 'deduction')
      assert deduction, 'the served scenario has its deduction block'
      ross = deduction.dig('quests', ROSS).to_h
      assert_not_includes ross.to_json, 'log_read'
      assert_not_includes ross.to_json, '"or"'
    end

    test 'a read for a fact that is not in the scenario earns nothing' do
      serve_post
      sync_globals('se_feed_read_no_such_fact' => true)
      assert_not_includes fresh.earned_fact_ids, 'no_such_fact'
      assert_not_includes fresh.send(:served_feed_fact_ids), 'no_such_fact'
      assert_not_includes fresh.earned_fact_ids, FACT
      assert_equal false, fresh.deduction_quest_steps(ROSS).first
    end
  end
end
