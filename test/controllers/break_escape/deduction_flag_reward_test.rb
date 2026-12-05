require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# EQ13 (deduction plan §4.1, §5.14, §4.10 invariant 6): a flag station's `grant_facts` reward. In a case the
# server earns its cells when it accepts the flag (earn_cells!: fade check, onEarn) and the answer carries
# their entries; a client claim of the same cell through the station is refused; a game without a case
# answers `unknown` and awards nothing, as before.
module BreakEscape
  class DeductionFlagRewardTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FLAG_ONE = 'flag{eq13_one}'.freeze
    FLAG_TWO = 'flag{eq13_two}'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario(with_case: true)
      data = DeductionCaseScenario.scenario
      data['formatVersion'] = BreakEscape::FormatUpgrade.current
      data['flags'] = { 'eq_vm' => { 'flag_1' => FLAG_ONE, 'flag_2' => FLAG_TWO } }
      station = data.dig('rooms', 'lobby', 'objects').find { |o| o['id'] == 'station' }
      station['acceptsVms'] = ['eq_vm']
      station['flags'] = ['eq_vm:flag_1', 'eq_vm:flag_2']
      station['flagRewards'] = [
        { 'type' => 'grant_facts', 'facts' => %w[c_b_flag c_a_motive plain_fact], 'place' => 'the server logs' },
        { 'type' => 'set_global', 'key' => 'station_used', 'value' => true }
      ]
      data['social'] = data['social'].except('deduction') unless with_case
      data
    end

    def game(state = {}, with_case: true)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: scenario(with_case: with_case))
    end

    def submit(game, flag)
      post flags_game_url(game), params: { flag: flag, stationId: 'station' }, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def earned_cells(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    test 'in a case a grant_facts flag reward earns its cells and plain facts, runs onEarn, and answers the entries' do
      g = game
      assert_empty earned_cells(g)
      body = submit(g, FLAG_ONE)
      reward = body['rewards'].find { |r| r['type'] == 'grant_facts' }
      assert_equal %w[c_b_flag c_a_motive plain_fact], reward['facts']
      assert_equal 'ded_b', reward.dig('entries', 'c_b_flag', 'deduction', 'suspect')
      assert_equal 'Not a cell.', reward.dig('entries', 'plain_fact', 'text')
      assert_equal 'the server logs', reward['place']
      assert_equal %w[c_a_motive c_b_flag], earned_cells(g).sort
      assert_equal ['plain_fact'], g.player_state['earnedFacts']
      assert_equal true, g.player_state.dig('globalVariables', 'a_key_sighted') # onEarn.c_a_motive
      assert_includes g.player_state.dig('deduction', 'ran'), 'g:c_a_motive'
    end

    test 'a faded cell is not earned by the flag reward and its id is not in the answer' do
      g = game({ 'globalVariables' => { 'deduction_faded_c_b_flag' => true } })
      reward = submit(g, FLAG_ONE)['rewards'].find { |r| r['type'] == 'grant_facts' }
      assert_equal %w[c_a_motive plain_fact], reward['facts']
      assert_not reward['entries'].key?('c_b_flag')
      assert_equal ['c_a_motive'], earned_cells(g)
    end

    test 'the station is not a client route: claiming its cell before or instead of the flag is refused' do
      g = game
      post deduction_fact_game_url(g), params: { fact: 'c_b_flag', via: 'object', id: 'station' }, as: :json
      assert_response :success
      assert_equal({ 'granted' => false, 'facts' => {} }, response.parsed_body)
      assert_empty earned_cells(g)
    end

    # EQ13 R1 minor 3: the client never applied the answer (lost, or a reload before it landed); the
    # bootstrap's case view lists the earned cell and carries its entry, so the runtime can make it held.
    test 'a cell a flag reward earned is in the bootstrap earned list with its entry though the client never applied it' do
      g = game
      submit(g, FLAG_ONE)
      assert_nil g.reload.player_state.dig('globalVariables', 'se_intel_c_b_flag')
      get scenario_game_url(g)
      assert_response :success
      body = response.parsed_body
      assert_equal %w[c_a_motive c_b_flag], body.dig('deductionCase', 'earned').sort
      assert_equal 'ded_b', body.dig('social', 'intelFacts', 'c_b_flag', 'deduction', 'suspect')
      # T10: only earned cells are listed; an unearned one is neither listed nor shipped
      assert_not_includes body.dig('deductionCase', 'earned'), 'c_a_means'
      assert_not body.dig('social', 'intelFacts').key?('c_a_means')
    end

    test 'a second submission of the same flag earns nothing again and runs onEarn once' do
      g = game
      submit(g, FLAG_ONE)
      post flags_game_url(g), params: { flag: FLAG_ONE, stationId: 'station' }, as: :json
      assert_not response.parsed_body['success'], response.body
      assert_nil Array(response.parsed_body['rewards']).find { |r| r['type'] == 'grant_facts' }
      assert_equal %w[c_a_motive c_b_flag], earned_cells(g).sort
      assert_equal 1, g.player_state.dig('deduction', 'ran').count('g:c_a_motive')
    end

    test 'after disclosure the flag still earns its cells, records the onEarn token and runs nothing' do
      g = game({ 'deduction' => { 'v' => 1, 'earned' => [], 'closed' => true, 'disclosed' => true, 'verdicts' => {} } })
      reward = submit(g, FLAG_ONE)['rewards'].find { |r| r['type'] == 'grant_facts' }
      assert_equal %w[c_b_flag c_a_motive plain_fact], reward['facts']
      assert_equal %w[c_a_motive c_b_flag], earned_cells(g).sort
      assert_includes g.player_state.dig('deduction', 'ran'), 'g:c_a_motive'
      assert_nil g.player_state.dig('globalVariables', 'a_key_sighted')
    end

    test 'a cell already earned another way rides on the answer with its entry and is not earned twice' do
      g = game({ 'deduction' => { 'v' => 1, 'earned' => ['c_a_motive'], 'ran' => ['g:c_a_motive'] } })
      reward = submit(g, FLAG_ONE)['rewards'].find { |r| r['type'] == 'grant_facts' }
      assert_includes reward['facts'], 'c_a_motive'
      assert_equal 'ded_a', reward.dig('entries', 'c_a_motive', 'deduction', 'suspect')
      assert_equal %w[c_a_motive c_b_flag], earned_cells(g)
      assert_equal 1, g.player_state.dig('deduction', 'ran').count('g:c_a_motive')
      assert_nil g.player_state.dig('globalVariables', 'a_key_sighted'), 'onEarn does not run again'
    end

    test 'without a case the same reward answers unknown and awards nothing, as before (invariant 6)' do
      g = game(with_case: false)
      body = submit(g, FLAG_ONE)
      unknown = body['rewards'].find { |r| r['type'] == 'unknown' }
      assert_equal 'grant_facts', unknown.dig('data', 'type')
      assert_nil body['rewards'].find { |r| r['type'] == 'grant_facts' }
      g.reload
      assert_nil g.player_state['deduction']
      assert_empty Array(g.player_state['earnedFacts'])
      assert_not_includes g.earned_fact_ids, 'plain_fact'
    end
  end
end
