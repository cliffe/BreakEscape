require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Mistakes-cost-information slice K: with the case key stakes.wrongNameClosesTalk, the server refuses a
# `deduction/fact` claim with `via: npc` from an NPC the player accused and was wrong about, once the player has
# been told the grade (reveal "now", or the case disclosed). Physical routes for the same cell stay open. The
# check reads the server's own verdict record, so a forged POST after a wrong accusation is refused too.
# Without the key nothing closes.
module BreakEscape
  class DeductionWrongNamedTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    CELL = 'c_b_flag'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # ded_b (innocent) is also an NPC with a talk route for CELL; the desk is a physical route to the same cell.
    def scenario(**opts)
      s = DeductionCaseScenario.scenario.deep_dup
      s['social']['intelFacts'][CELL]['deduction']['routes'] = [
        { 'via' => 'npc', 'id' => 'ded_b' }, { 'via' => 'object', 'id' => 'desk', 'place' => 'the desk' }
      ]
      s['social']['intelFacts']['c_a_said']['deduction']['routes'] = [{ 'via' => 'npc', 'id' => 'ded_a' }]
      s['social']['deduction'] = config(**opts)
      s['rooms']['lobby']['npcs'] += [{ 'id' => 'ded_a', 'displayName' => 'A', 'npcType' => 'person' },
                                      { 'id' => 'ded_b', 'displayName' => 'B', 'npcType' => 'person' }]
      s
    end

    def config(reveal: 'now', closes: true, final: false, retry_count: 0)
      {
        'title' => 'Who', 'suspects' => %w[ded_a ded_b],
        'slots' => DeductionCaseScenario::SLOTS.map { |id| { 'id' => id, 'label' => id.capitalize, 'perSuspect' => 'oneOrMore' } },
        'clues' => DeductionCaseScenario.clues,
        'profiles' => [{ 'id' => 'insider', 'label' => 'Insider', 'text' => 'Has a motive.', 'rule' => { 'has' => 'clue_motive' } }],
        'verdicts' => { 'allowed' => %w[accuse report trust ko final], 'when' => final ? 'final' : 'anytime', 'reveal' => reveal },
        'stakes' => { 'retry' => retry_count, 'solvedTask' => 'solve_it', 'onRightGuilty' => [], 'onWrongGuilty' => [],
                      'onMissedGuilty' => [], 'onRightClear' => [] }.merge(closes.nil? ? {} : { 'wrongNameClosesTalk' => closes })
      }
    end

    def new_game(**opts)
      s = scenario(**opts)
      s['objectives'] = [{ 'aimId' => 'aim_case', 'title' => 'Case', 'missionConclusion' => true,
                           'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'manual' }] }]
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player,
                                   state: { 'encounteredNPCs' => %w[ded_a ded_b] }, scenario: s)
    end

    def claim(game, body)
      post deduction_fact_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    def accuse(game, suspect, kind: 'accuse', value: 'guilty')
      post deduction_verdict_game_url(game), params: { suspect: suspect, value: value, kind: kind }, as: :json
      assert_response :success
      response.parsed_body
    end

    # when "final": both calls go in at once through close, and a retry (stakes.retry 1) can be due afterwards
    WRONG_FINAL = { verdicts: [{ suspect: 'ded_a', value: 'clear' }, { suspect: 'ded_b', value: 'guilty' }] }.freeze

    def close_wrong(game)
      post deduction_close_game_url(game), params: WRONG_FINAL, as: :json
      assert_response :success
      response.parsed_body
    end

    def choose_retry(game, choice)
      post deduction_retry_game_url(game), params: { choice: choice }, as: :json
      assert_response :success
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    NPC = { fact: CELL, via: 'npc', id: 'ded_b' }.freeze
    PHYSICAL = { fact: CELL, via: 'object', id: 'desk' }.freeze

    test 'a talk claim is allowed before any wrong naming' do
      game = new_game
      assert claim(game, NPC)['granted']
      assert_includes earned(game), CELL
    end

    test 'a talk claim from a wrongly named NPC is refused, and a forged repeat of it too' do
      game = new_game
      accuse(game, 'ded_b')
      assert_equal 'wrong_guilty', game.reload.player_state.dig('deduction', 'verdicts', 'ded_b', 'outcome')
      2.times do
        assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, NPC))
      end
      assert_empty earned(game)
    end

    test 'a physical route for the same cell is still allowed after a wrong naming' do
      game = new_game
      accuse(game, 'ded_b')
      assert claim(game, PHYSICAL)['granted']
      assert_includes earned(game), CELL
    end

    test 'a cell already earned before the wrong naming stays earned and replays' do
      game = new_game
      assert claim(game, NPC)['granted']
      accuse(game, 'ded_b')
      assert claim(game, NPC)['granted']
    end

    test 'a correct accusation does not close the NPC' do
      game = new_game
      accuse(game, 'ded_a')
      assert_equal 'right_guilty', game.reload.player_state.dig('deduction', 'verdicts', 'ded_a', 'outcome')
      assert claim(game, fact: 'c_a_said', via: 'npc', id: 'ded_a')['granted']
    end

    test 'naming one NPC wrongly leaves the other NPC open' do
      game = new_game
      accuse(game, 'ded_b')
      assert claim(game, fact: 'c_a_said', via: 'npc', id: 'ded_a')['granted']
    end

    test 'a wrong vouch (missed_guilty) leaves the NPC open' do
      game = new_game
      accuse(game, 'ded_a', kind: 'trust', value: 'clear')
      assert_equal 'missed_guilty', game.reload.player_state.dig('deduction', 'verdicts', 'ded_a', 'outcome')
      assert claim(game, fact: 'c_a_said', via: 'npc', id: 'ded_a')['granted']
    end

    %w[report ko].each do |kind|
      test "a wrong guilty call of kind #{kind} closes the NPC" do
        game = new_game
        accuse(game, 'ded_b', kind: kind)
        assert_equal 'wrong_guilty', game.reload.player_state.dig('deduction', 'verdicts', 'ded_b', 'outcome')
        assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, NPC))
      end
    end

    test 'no client path closes the route before a wrong naming' do
      game = new_game
      put sync_state_game_url(game), params: { globalVariables: { 'deduction_outcome_ded_b' => 'wrong_guilty' },
                                               deduction: { verdicts: { 'ded_b' => { outcome: 'wrong_guilty' } } },
                                               currentRoom: 'lobby' }, as: :json
      assert_nil game.reload.player_state.dig('deduction', 'verdicts', 'ded_b')
      assert claim(game, NPC)['granted']
    end

    test 'no client path reopens the route after a wrong naming' do
      game = new_game
      accuse(game, 'ded_b')
      put sync_state_game_url(game), params: { globalVariables: { 'deduction_outcome_ded_b' => 'right_clear',
                                                                  'deduction_closed' => false },
                                               deduction: { verdicts: {}, earned: [CELL] },
                                               currentRoom: 'lobby' }, as: :json
      assert_equal 'wrong_guilty', game.reload.player_state.dig('deduction', 'verdicts', 'ded_b', 'outcome')
      assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, NPC))
      assert_empty earned(game)
    end

    test 'without the case key a wrongly named NPC stays open, in both reveal modes' do
      [{ reveal: 'now', closes: nil }, { reveal: 'now', closes: false }, { reveal: 'end', closes: nil }].each do |opts|
        game = new_game(**opts)
        accuse(game, 'ded_b')
        post deduction_close_game_url(game), params: {}, as: :json if opts[:reveal] == 'end'
        assert_equal 'wrong_guilty', game.reload.player_state.dig('deduction', 'verdicts', 'ded_b', 'outcome')
        assert claim(game, NPC)['granted'], "left open with #{opts}"
      end
    end

    test 'under reveal end the route stays open before disclosure (the hidden grade is no oracle)' do
      game = new_game(reveal: 'end')
      accuse(game, 'ded_b')
      assert_equal 'wrong_guilty', game.reload.player_state.dig('deduction', 'verdicts', 'ded_b', 'outcome')
      assert_nil game.player_state.dig('globalVariables', 'deduction_outcome_ded_b')
      assert claim(game, NPC)['granted']
      assert_includes earned(game), CELL
    end

    test 'under reveal end the route closes once the case is disclosed' do
      game = new_game(reveal: 'end')
      accuse(game, 'ded_b')
      post deduction_close_game_url(game), params: {}, as: :json
      assert_response :success
      assert game.reload.player_state.dig('deduction', 'disclosed')
      assert_equal 'wrong_guilty', game.player_state.dig('globalVariables', 'deduction_outcome_ded_b')
      assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, NPC))
      assert_empty earned(game)
    end

    test 'under reveal end a rightly named NPC stays open after disclosure' do
      game = new_game(reveal: 'end')
      accuse(game, 'ded_a')
      post deduction_close_game_url(game), params: {}, as: :json
      assert claim(game, fact: 'c_a_said', via: 'npc', id: 'ded_a')['granted']
    end

    test 'retry under reveal now: a wrong final call closes the NPC, retry reopens it, a second wrong call closes it again' do
      game = new_game(reveal: 'now', final: true, retry_count: 1)
      close_wrong(game)
      assert_equal 'due', game.reload.player_state.dig('deduction', 'retry')
      assert_equal 'wrong_guilty', game.player_state.dig('deduction', 'verdicts', 'ded_b', 'outcome')
      assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, NPC))

      choose_retry(game, 'retry')
      assert_nil game.reload.player_state.dig('deduction', 'verdicts', 'ded_b')
      assert claim(game, NPC)['granted']
      assert_includes earned(game), CELL

      game = new_game(reveal: 'now', final: true, retry_count: 1)
      close_wrong(game)
      choose_retry(game, 'retry')
      close_wrong(game)
      assert_equal 'used', game.reload.player_state.dig('deduction', 'retry')
      assert_equal 'wrong_guilty', game.player_state.dig('deduction', 'verdicts', 'ded_b', 'outcome')
      assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, NPC))
      assert_empty earned(game)
    end

    test 'retry under reveal end: the NPC stays open while a retry is due, reopens after retry, closes after a second wrong call' do
      game = new_game(reveal: 'end', final: true, retry_count: 1)
      close_wrong(game)
      rec = game.reload.player_state['deduction']
      assert_equal 'due', rec['retry']
      assert_not rec['disclosed']
      assert claim(game, NPC)['granted']
      assert_includes earned(game), CELL

      game = new_game(reveal: 'end', final: true, retry_count: 1)
      close_wrong(game)
      choose_retry(game, 'retry')
      assert_nil game.reload.player_state.dig('deduction', 'verdicts', 'ded_b')
      assert claim(game, NPC)['granted']

      game = new_game(reveal: 'end', final: true, retry_count: 1)
      close_wrong(game)
      choose_retry(game, 'retry')
      close_wrong(game)
      assert game.reload.player_state.dig('deduction', 'disclosed')
      assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, NPC))
      assert_empty earned(game)
    end

    test 'a stakes value that is not a hash does not raise on a talk claim' do
      game = new_game
      scenario = game.scenario_data.deep_dup
      scenario['social']['deduction']['stakes'] = 'oops'
      game.update!(scenario_data: scenario)
      assert claim(game, NPC)['granted']
    end

    test 'a caller the can_play_game hook refuses earns nothing from either route, and the record is untouched' do
      game = new_game
      accuse(game, 'ded_b')
      saved = BreakEscape.configuration.can_play_game
      BreakEscape.configuration.can_play_game = ->(_user, _game) { false }
      begin
        [NPC, PHYSICAL].each do |body|
          post deduction_fact_game_url(game), params: body, as: :json
          assert_response :forbidden
        end
      ensure
        BreakEscape.configuration.can_play_game = saved
      end
      assert_empty earned(game)
    end
  end
end
