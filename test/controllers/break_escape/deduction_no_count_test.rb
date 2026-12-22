require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# A case that is not a quests case, with knock-out verdicts and clues that author no count (the dealt lodge's shape,
# taken from the shared "No counts" conformance case). An unfound clue is unknown, so a call made on a guess is never
# stored as decided. Cultists: n_a and n_d (two marks each). Innocents: n_b and n_c.
module BreakEscape
  class DeductionNoCountTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    CONFORMANCE = Engine.root.join('test/js/fixtures/social_deduction/conformance.json')

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def no_count_scenario
      kase = JSON.parse(File.read(CONFORMANCE)).find { |c| c['name'].start_with?('No counts') }
      config = kase['deduction'].merge('verdicts' => { 'allowed' => %w[accuse act ko], 'when' => 'anytime', 'reveal' => 'end' })
      assert(config['clues'].values.none? { |c| c.key?('count') })
      { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'type' => 'room_office', 'objects' => [], 'npcs' => [] } },
        'social' => { 'intelFacts' => kase['intelFacts'], 'deduction' => config } }
    end

    def game_holding(*cells)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: no_count_scenario,
                                                                              state: { 'deduction' => { 'v' => 1, 'earned' => cells } })
    end

    def call(game, route, body = {})
      post public_send("deduction_#{route}_game_url", game), params: body, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def knock_out(game, suspect)
      assert call(game, :verdict, suspect: suspect, value: 'guilty', kind: 'ko')['recorded']
    end

    # Closes the case; returns the stored verdicts, having checked the reveal carries the same debrief data
    def close(game)
      reveal = call(game, :close).fetch('reveal')
      stored = game.reload.player_state.dig('deduction', 'verdicts')
      stored.each do |s, v|
        assert_equal v.slice('outcome', 'decided', 'deciders', 'settling'), reveal.dig('suspects', s).slice('outcome', 'decided', 'deciders', 'settling'), s
      end
      stored
    end

    test 'an innocent knocked out on a guess is not decided and has no deciders' do
      game = game_holding('n_a_w')
      knock_out(game, 'n_b')
      v = close(game)['n_b']
      assert_equal ['wrong_guilty', false, []], v.values_at('outcome', 'decided', 'deciders')
      assert_not_empty v['settling']
    end

    test 'a right early knock-out on one mark is right and not decided' do
      game = game_holding('n_a_w')
      knock_out(game, 'n_a')
      v = close(game)['n_a']
      assert_equal ['right_guilty', false, []], v.values_at('outcome', 'decided', 'deciders')
      assert_equal ['n_a_o'], v['settling']
    end

    test 'a cultist left unnamed at close on one mark each is not decided' do
      stored = close(game_holding('n_a_w', 'n_d_w'))
      { 'n_a' => 'n_a_o', 'n_d' => 'n_d_o' }.each do |s, missing|
        assert_equal ['none', 'missed_guilty', false, []], stored[s].values_at('kind', 'outcome', 'decided', 'deciders'), s
        assert_equal [missing], stored[s]['settling'], s
      end
      assert(stored.values.none? { |v| v['decided'] })
    end

    test 'control: a cultist left unnamed with both marks held is decided by those marks' do
      v = close(game_holding('n_d_w', 'n_d_o'))['n_d']
      assert_equal ['missed_guilty', true], v.values_at('outcome', 'decided')
      assert_equal %w[n_d_o n_d_w], v['deciders'].sort
      assert_equal [], v['settling']
    end

    test 'control: an innocent knocked out with three clean tiles held is decided by those tiles' do
      game = game_holding('n_c_w', 'n_c_o', 'n_c_b')
      knock_out(game, 'n_c')
      v = close(game)['n_c']
      assert_equal ['wrong_guilty', true], v.values_at('outcome', 'decided')
      assert_equal %w[n_c_b n_c_o n_c_w], v['deciders'].sort
    end
  end
end
