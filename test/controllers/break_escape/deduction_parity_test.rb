require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/deduction_parity'

# P10-S1, plan §4.10 T10 (server half): the outcome-parity scan over the bootstrap and over each served ink
# file (the set of values tested against `deduction_outcome_<s>` is the same for every suspect, so a line
# written for one suspect's outcome fails it), and the clue word check on the skeleton's keys (DL32(a), (c)).
module BreakEscape
  class DeductionParityTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    DCS = DeductionCaseScenario
    DP = DeductionParity
    SUSPECTS = %w[ded_a ded_b].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def cond(suspect, value)
      "globalVars.deduction_outcome_#{suspect} === '#{value}'"
    end

    # A condition at each place the plan lists, for every suspect, testing the same value; `skew` drops
    # the last suspect's line from the closing cards, the only place that tests `right_guilty` (the DL32(c) mutation).
    def parity_scenario(skew: false)
      data = DCS.scenario
      credits = SUSPECTS.map { |s| { 'text' => "line #{s}", 'condition' => cond(s, 'wrong_guilty') } }
      data['music'] = SUSPECTS.map { |s| { 'track' => 'sad', 'condition' => cond(s, 'right_clear') } }
      data['credits'] = credits
      cards = SUSPECTS.map { |s| { 'text' => "card #{s}", 'condition' => cond(s, 'right_guilty') } }
      cards.pop if skew
      data['closingCards'] = cards
      data['triggers'] << { 'id' => 't_out', 'on' => 'global_variable_changed', 'condition' => SUSPECTS.map { |s| cond(s, 'missed_guilty') }.join(' || '),
                            'actions' => [] }
      data['timers'] << { 'id' => 'tm_out', 'delay' => 5000, 'condition' => SUSPECTS.map { |s| cond(s, 'right_clear') }.join(' || '), 'actions' => [] }
      npc = data['rooms']['lobby']['npcs'][0]
      npc['eventMappings'] += SUSPECTS.map { |s| { 'eventPattern' => 'room_entered:lobby', 'targetKnot' => 'k', 'condition' => cond(s, 'wrong_guilty') } }
      data['rooms']['lobby']['objects'][0]['textVariants'] = SUSPECTS.map { |s| { 'text' => "desk #{s}", 'condition' => cond(s, 'wrong_guilty') } }
      data
    end

    def bootstrap_for(data)
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                          player_state: DCS.player_state)
      get scenario_game_url(game), as: :json
      assert_response :success
      [game, response.parsed_body]
    end

    # What the browser receives for the scan: the bootstrap and the lobby's room answer (the room data
    # carries the NPCs' eventMappings and the objects' textVariants).
    def shipped(game, body)
      get room_game_url(game, room_id: 'lobby')
      assert_response :success
      { 'bootstrap' => body, 'lobby' => response.parsed_body }
    end

    test 'the parity scan reads a condition wherever the bootstrap carries one' do
      game, body = bootstrap_for(parity_scenario)
      found = DP.bootstrap_tests(shipped(game, body))
      places = found.map { |(_s, _v, where)| where.split('.')[0..1].join('.') }.uniq
      %w[bootstrap.music bootstrap.credits bootstrap.closingCards bootstrap.triggers bootstrap.timers].each { |key| assert_includes places, key }
      assert(places.any? { |w| w.start_with?('lobby') })
      assert(found.any? { |(_s, _v, where)| where.include?('eventMappings') })
      assert(found.any? { |(_s, _v, where)| where.include?('textVariants') })
      assert_equal SUSPECTS.sort, found.map(&:first).uniq.sort
    end

    test 'the open-case bootstrap passes the outcome-parity scan when every suspect has the same lines' do
      game, body = bootstrap_for(parity_scenario)
      assert_empty DP.parity_violations(DP.bootstrap_tests(shipped(game, body)), SUSPECTS)
    end

    test 'a line written for one suspect only fails the scan (the DL32(c) mutation)' do
      game, body = bootstrap_for(parity_scenario(skew: true))
      assert_equal ['ded_b'], DP.parity_violations(DP.bootstrap_tests(shipped(game, body)), SUSPECTS)
    end

    test 'a condition testing both values of a truth-neutral pair for one suspect is quiet' do
      neutral = [['ded_a', %w[right_guilty right_clear], 'x'], ['ded_a', %w[wrong_guilty], 'y'], ['ded_b', %w[wrong_guilty], 'z']]
      assert_empty DP.parity_violations(neutral, SUSPECTS)
      assert_equal ['ded_b'], DP.parity_violations([['ded_a', %w[wrong_guilty], 'y'], ['ded_a', %w[right_clear], 'y']], SUSPECTS)
    end

    test 'the scan reads both orders of a test and the string forms of one condition' do
      text = "'wrong_guilty' == globalVars.deduction_outcome_ded_a && globalVars.deduction_outcome_ded_b !== \"right_clear\""
      assert_equal({ 'ded_a' => ['wrong_guilty'], 'ded_b' => ['right_clear'] }, DP.tests_in(text))
    end

    test 'a scenario without a case is not scanned for anything the server withholds: its bootstrap is as authored' do
      data = parity_scenario
      data['social'].delete('deduction')
      plain = shipped(*bootstrap_for(data))
      with_case = shipped(*bootstrap_for(parity_scenario))
      # Paths differ only by the entries the case withholds (a hook on a cell), so the tests compare without them
      assert_equal DP.bootstrap_tests(with_case).map { |t| t[0..1] }.sort, DP.bootstrap_tests(plain).map { |t| t[0..1] }.sort
    end

    # ---------------------------------------------------------------- served ink
    def ink_game(story)
      data = DCS.scenario
      data['rooms']['lobby']['npcs'][0]['storyPath'] = "test/fixtures/files/deduction_parity/#{story}.json"
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                   player_state: DCS.player_state('encounteredNPCs' => ['witness']))
    end

    def served_ink(story)
      game = ink_game(story)
      get ink_game_url(game), params: { npc: 'witness' }
      assert_response :success, response.body
      response.body
    end

    test 'a served ink file with the same outcome test for every suspect passes the scan' do
      found = DP.ink_tests(served_ink('ink_fair'))
      assert_equal %w[ded_a ded_b], found.map(&:first).sort
      assert_empty DP.parity_violations(found, SUSPECTS)
    end

    test 'a served ink file testing an outcome for one suspect only fails the scan' do
      found = DP.ink_tests(served_ink('ink_skewed'))
      assert_equal ['ded_a'], found.map(&:first).uniq
      assert_equal ['ded_b'], DP.parity_violations(found, SUSPECTS)
    end

    # ---------------------------------------------------------------- no skeleton key names its clue
    def clue_leaks(data, skeleton_keys)
      cells = data.dig('social', 'intelFacts').select { |_id, f| f['deduction'].is_a?(Hash) }
      # A fact's deduction names its clue; the slots come from the clue table (§4.1).
      slots = data.dig('social', 'deduction', 'clues').values.map { |c| c['slot'] }.uniq
      skeleton_keys.flat_map do |id|
        clue = cells[id].dig('deduction', 'clue')
        DP.clue_name_words(id, clue, slots, SUSPECTS)
      end
    end

    test 'no skeleton key of the open-case bootstrap names its clue' do
      game, body = bootstrap_for(DCS.scenario)
      keys = body.dig('social', 'deduction', 'skeleton').keys
      assert_equal DeductionRoutes.cell_ids(game.reload.scenario_data), keys
      assert_empty clue_leaks(game.scenario_data, keys)
    end

    test 'the word check fires on a cell id that names its clue and is quiet on a slot id (the plan examples)' do
      assert_equal ['key'], DP.clue_name_words('d_volkov_key', 'brass_key', %w[carry grievance], %w[d_volkov])
      assert_empty DP.clue_name_words('b_okoro_grievance', 'grievance', %w[carry grievance], %w[b_okoro])
      assert_empty DP.clue_name_words('c_a_means', 'clue_means', %w[means motive], SUSPECTS)
    end
  end
end
