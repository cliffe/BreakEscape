require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Mistakes-cost-information slice K: the server refuses a `deduction/fact` claim with `via: npc` from an NPC
# the player accused and was wrong about. Physical routes for the same cell stay open. The check reads the
# server's own verdict record, so a forged POST after a wrong accusation is refused too.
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
    def scenario
      s = DeductionCaseScenario.scenario.deep_dup
      s['social']['intelFacts'][CELL]['deduction']['routes'] = [
        { 'via' => 'npc', 'id' => 'ded_b' }, { 'via' => 'object', 'id' => 'desk', 'place' => 'the desk' }
      ]
      s['social']['intelFacts']['c_a_said']['deduction']['routes'] = [{ 'via' => 'npc', 'id' => 'ded_a' }]
      s['social']['deduction'] = config
      s['rooms']['lobby']['npcs'] += [{ 'id' => 'ded_a', 'displayName' => 'A', 'npcType' => 'person' },
                                      { 'id' => 'ded_b', 'displayName' => 'B', 'npcType' => 'person' }]
      s
    end

    def config
      {
        'title' => 'Who', 'suspects' => %w[ded_a ded_b],
        'slots' => DeductionCaseScenario::SLOTS.map { |id| { 'id' => id, 'label' => id.capitalize, 'perSuspect' => 'oneOrMore' } },
        'clues' => DeductionCaseScenario.clues,
        'profiles' => [{ 'id' => 'insider', 'label' => 'Insider', 'text' => 'Has a motive.', 'rule' => { 'has' => 'clue_motive' } }],
        'verdicts' => { 'allowed' => %w[accuse report trust ko final], 'when' => 'anytime', 'reveal' => 'end' },
        'stakes' => { 'retry' => 0, 'solvedTask' => 'solve_it', 'onRightGuilty' => [], 'onWrongGuilty' => [],
                      'onMissedGuilty' => [], 'onRightClear' => [] }
      }
    end

    def new_game
      s = scenario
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

    def accuse(game, suspect)
      post deduction_verdict_game_url(game), params: { suspect: suspect, value: 'guilty', kind: 'accuse' }, as: :json
      assert_response :success
      response.parsed_body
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

    test 'a client-side flag cannot close or reopen the route' do
      game = new_game
      put sync_state_game_url(game), params: { globalVariables: { 'deduction_outcome_ded_b' => 'wrong_guilty' },
                                               currentRoom: 'lobby' }, as: :json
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
