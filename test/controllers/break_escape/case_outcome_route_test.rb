# frozen_string_literal: true

require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'

module BreakEscape
  # GET /games/:id/case_outcome (ENDING_BRIEF): the end-of-case list names who was in the group, so it leaves the
  # server only for a concluded, scored run. Before that every route is asked, hostile requests included: the game
  # page, sync_state, a refused conclude and the route itself. Then the list and score after the conclusion, with a
  # host-owned score, on reload, for a restarted run and for another player's game.
  #
  # Rule for this file: no dealt value or member is printed or put in a failure message.
  class CaseOutcomeRouteTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SUSPECTS = %w[s1 s2 s3 s4 s5].freeze
    # Words only the list carries: none may appear in any answer before the end.
    LIST_MARKS = ['inOrder', 'In the Order', 'Not in the Order', 'Got away', 'Left alone', '"rows"', 'unpaid'].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      relic = TopicCluesTest.new('relic').relic_data
      ded = relic['social']['deduction']
      tc = ded['topicClues']
      opening = tc['opening']['cell']
      tc['cultists'] = { 'min' => 2, 'max' => 2 }
      ded['quests'] = SUSPECTS.to_h do |s|
        [s, { 'title' => "Errand for #{s}", 'want' => "#{s} wants a thing.", 'unlockFact' => opening,
              'steps' => [{ 'kind' => 'cell', 'id' => opening }] * 2, 'reward' => [], 'onReveal' => [] }]
      end
      ded['accusation'] = { 'minFightMs' => 0 }
      tc['score'] = { 'verdicts' => SUSPECTS.to_h { |s| [s, "v_#{s}"] }, 'allCultists' => 't_all', 'ending' => 't_win' }
      sc = ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
      sc['objectives'] = [
        { 'aimId' => 'aim_verdicts', 'title' => 'Your calls', 'scored' => false,
          'tasks' => SUSPECTS.map { |s| { 'taskId' => "v_#{s}", 'title' => "Call #{s}", 'type' => 'custom' } } },
        { 'aimId' => 'aim_all', 'title' => 'All', 'tasks' => [{ 'taskId' => 't_all', 'title' => 'All', 'type' => 'custom', 'scored' => false }] },
        { 'aimId' => 'aim_win', 'title' => 'Win', 'tasks' => [{ 'taskId' => 't_win', 'title' => 'Win', 'type' => 'custom', 'scored' => false }] },
        { 'aimId' => 'aim_end', 'title' => 'The end', 'scored' => false, 'missionConclusion' => true,
          'concludeRequires' => { 'globals' => ['pq_finale'] },
          'tasks' => [{ 'taskId' => 't_end', 'title' => 'Leave', 'type' => 'custom', 'scored' => false }] }
      ]
      sc
    end

    def make_game(player: @player)
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: player, scenario_data: scenario)
      game.deal_topic_clues!(seed: 9)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] }
      game.player_state['globalVariables'] ||= {}
      game.save!
      game
    end

    def assert_no_list(text, where)
      LIST_MARKS.each { |m| refute_includes text, m, "#{where} carries a list word" }
    end

    def outcome(game, **params)
      get case_outcome_game_url(game), params: params
      assert_response :success
      JSON.parse(response.body)
    end

    def conclude_for_real(game)
      game.reload.player_state['globalVariables']['pq_finale'] = true
      game.save!
      post conclude_game_url(game)
      assert JSON.parse(response.body)['success'], 'the conclude goes through'
    end

    test 'before the end: the route, the game page, sync_state and a refused conclude carry no list' do
      game = make_game
      assert_equal({ 'available' => false }, outcome(game))
      assert_equal({ 'available' => false }, outcome(game, force: 1, concluded: true, suspect: 's1'))

      get game_url(game)
      assert_response :success
      assert_no_list(response.body, 'the game page')

      # Hostile sync: the client claims the end, the finale and a scored record. None of it is the server's conclusion.
      put sync_state_game_url(game), params: { globalVariables: { 'pq_finale' => true, 'mission_concluded' => true },
                                               missionConcludedAt: Time.current.iso8601,
                                               deduction: { 'scored' => true } }, as: :json
      assert_no_list(response.body, 'sync_state')
      assert_equal({ 'available' => false }, outcome(game))

      game.reload.player_state['globalVariables'].delete('pq_finale')
      game.save!
      post conclude_game_url(game), params: { force: true }
      body = JSON.parse(response.body)
      assert_equal false, body['success'], 'refused: the finale global is not set'
      assert_no_list(response.body, 'a refused conclude')
      assert_equal({ 'available' => false }, outcome(game))
      assert_nil game.reload.mission_concluded_at
    end

    test 'after the conclusion: the list and the score; the conclude answer itself still carries no list' do
      game = make_game
      game.reload.player_state['globalVariables']['pq_finale'] = true
      game.save!
      post conclude_game_url(game)
      assert JSON.parse(response.body)['success']
      assert_no_list(response.body, 'the conclude answer')

      body = outcome(game)
      assert_equal true, body['available']
      assert_equal SUSPECTS, body['rows'].map { |r| r['id'] }
      assert(body['rows'].all? { |r| %w[id inOrder mark reason] == r.keys.sort - ['points'] })
      assert_equal %w[aim_all aim_win], body['aims'].map { |a| a['id'] }
      assert(body['aims'].all? { |a| %w[id mark title] == a.keys.sort - %w[points reason] })
      assert_equal body['score'], (body['rows'] + body['aims']).sum { |r| r['points'].to_i }, 'the rows add up to the score'
      assert_equal 2, body['rows'].count { |r| r['inOrder'] }
      assert_kind_of Integer, body['score'], 'standalone: the engine score'
      assert_equal %w[aimsDone aimsTotal tasksDone tasksTotal], body['scoreCounts'].keys.sort

      # Reload: the same answer
      assert_equal body, outcome(game)
      get game_url(game)
      assert_response :success
    end

    test 'a host-owned score: the list without a figure' do
      game = make_game
      conclude_for_real(game)
      was = BreakEscape.configuration.standalone_mode
      BreakEscape.configuration.standalone_mode = false
      begin
        body = outcome(game)
      ensure
        BreakEscape.configuration.standalone_mode = was
      end
      assert_equal true, body['available']
      assert_equal 5, body['rows'].size
      assert_nil body['score']
      assert_nil body['scoreCounts']
      assert_equal 2, body['aims'].size
      assert((body['rows'] + body['aims']).none? { |r| r.key?('points') }, 'no figure on any row')
    end

    test 'a restarted run hides the list; another player cannot read it' do
      game = make_game
      conclude_for_real(game)
      assert_equal true, outcome(game)['available']

      other = break_escape_demo_users(:other_user)
      theirs = make_game(player: other)
      theirs.player_state['globalVariables']['pq_finale'] = true
      assert theirs.conclude_mission![:concluded]
      assert theirs.reload.topic_case_outcome_for_client, 'their list exists'
      get case_outcome_game_url(theirs), as: :json
      assert_response :forbidden
      assert_no_list(response.body, "another player's game")

      game.reload.player_state[Game::RUN_RESTARTED_KEY] = true
      game.save!
      assert_equal({ 'available' => false }, outcome(game))
    end
  end
end
