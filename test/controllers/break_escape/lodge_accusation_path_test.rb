require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Pin: eh_lodge opts in to none of the quest and doom additions (questConfirm, bringForward, fromGlobal, graceNpc), so its
# accusation path is accuse, lose or win the fight, settle. The one new write is pq_<s>_lost, cleared by a later settle.
module BreakEscape
  class LodgeAccusationPathTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      @scenario ||= begin
        game = Game.new(scenario_data: JSON.parse(ScenarioBinding.render(File.read(PATH))))
        game.deal_deduction_case!(seed: 1)
        game.scenario_data
      end
    end

    # Every suspect has been met: a knockout only counts for an NPC the player has seen
    def game_for
      met = scenario.dig('social', 'deduction', 'quests').keys
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player,
                                   state: { 'encounteredNPCs' => met }, scenario: scenario.deep_dup)
    end

    def call(game, route, params)
      post public_send("deduction_#{route}_game_url", game), params: params, as: :json
      response.parsed_body
    end

    def pq(game, who)
      globals = game.reload.player_state['globalVariables']
      %w[lost beaten wronged revealed helped].select { |k| globals["pq_#{who}_#{k}"] == true }
    end

    test 'the hand-over warning is the same author text in every deal, and no tide event opt-ins' do
      game = game_for
      assert game.deduction_quests_case?
      qc = game.deduction_public_view(game.deduction_config)['questConfirm']
      assert_equal %w[body cancel confirm heading], qc.keys.sort
      assert_equal ['', 'Hand it over', 'Keep it'], qc.values_at('heading', 'confirm', 'cancel')
      assert_includes qc['body'], '<give>'
      quests = game.deduction_public_view(game.deduction_config)['quests']
      quests.each_value do |q|
        next unless q['item'].present?

        assert_match(/\AGive [A-Z][^<>]* (?:the|her|his) [^<>]+\?\z/, q['handOver'], "#{q['item']}: a natural hand-over question")
      end
      assert_equal qc, game_for.deduction_public_view(game_for.deduction_config)['questConfirm']
      cfg = TideEventModel.config_in(scenario) || {}
      assert_empty cfg.keys & %w[bringForward holdSeconds fromGlobal graceCapSeconds]
      assert(Array(cfg['pool']).none? { |event| event.key?('graceNpc') })
    end

    test 'accuse, lose, then settle a cultist and an innocent' do
      probe = game_for
      cultist, innocent = probe.send(:deduction_suspects).partition { |s| probe.send(:deduction_guilty?, s) }.map(&:first)

      { cultist => %w[beaten revealed], innocent => %w[wronged] }.each do |who, outcome|
        game = game_for
        assert_equal({ 'ok' => true }, call(game, :accuse, suspect: who))
        lost = call(game, :settle, suspect: who, lost: true)
        assert lost['ok'] && lost['lost'], lost.inspect
        assert_equal 'lost', game.reload.player_state.dig('deduction', 'accusations', who, 'state')
        assert_equal %w[lost], pq(game, who)

        game.player_state['npcHostility'] = (game.player_state['npcHostility'] || {}).merge(who => { 'ko' => true })
        game.player_state['deduction']['accusations'][who]['at'] -= 60_000
        game.save!
        assert_equal 'not_searched', call(game, :settle, suspect: who)['reason']
        settled = call(game, :settle, suspect: who, search: true)
        assert settled['ok'] && settled['settled'], settled.inspect
        assert_equal outcome, pq(game, who)
      end
    end
  end
end
