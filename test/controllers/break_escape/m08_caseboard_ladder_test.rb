require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# m08 case board, slice 3: the server side of the wrong-call ladder and the close, on the real m08 scenario.
# The ink reads deduction_wrong_calls (warning at 1, the Director takes over at 2); the Director-named route
# records Nightshade as the report and closes (trigger t_m08_named_by_director); an unreported suspect is
# cleared at the close (the knockout safety net).
module BreakEscape
  class M08CaseboardLadderTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/m08_the_mole/scenario.json.erb')
    VECTOR = 'agent_vector'.freeze
    PHANTOM = 'agent_phantom'.freeze
    NIGHTSHADE = 'agent_nightshade'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def game
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: data)
    end

    def call(game, route, params = {})
      post public_send("deduction_#{route}_game_url", game), params: params, as: :json
      response.parsed_body
    end

    def report(game, suspect)
      call(game, :verdict, suspect: suspect, value: 'guilty', kind: 'report')
    end

    def globals(game)
      game.reload.player_state['globalVariables']
    end

    test 'wrong names count one each: 1 warns, 2 closes the check in ink; the right name is not a wrong call' do
      g = game
      assert_equal true, report(g, VECTOR)['recorded']
      assert_equal 1, globals(g)['deduction_wrong_calls']
      assert_equal 'wrong_guilty', globals(g)['deduction_outcome_agent_vector']
      report(g, PHANTOM)
      assert_equal 2, globals(g)['deduction_wrong_calls']
      assert_not_equal true, globals(g)['deduction_closed'], 'two wrong names do not close the board; the ink or the trigger does'
      body = report(g, NIGHTSHADE)
      assert_equal 'right_guilty', globals(g)['deduction_outcome_agent_nightshade']
      assert_equal 2, globals(g)['deduction_wrong_calls'], body.to_s
    end

    test 'the same name reported twice is a replay: the count does not move' do
      g = game
      report(g, VECTOR)
      again = report(g, VECTOR)
      assert_equal({ 'agent_vector' => 'wrong_guilty' }, again.dig('case', 'outcomes'), 'a repeat replays the stored verdict')
      assert_equal 1, globals(g)['deduction_wrong_calls']
    end

    test 'Director-named record: the report on Nightshade then the close leaves no wrong call and a closed board' do
      g = game
      report(g, NIGHTSHADE)
      call(g, :close)
      assert_equal true, globals(g)['deduction_closed']
      assert_equal 0, globals(g)['deduction_wrong_calls']
      assert_equal 'right_guilty', globals(g)['deduction_outcome_agent_nightshade']
      assert_equal 'right_clear', globals(g)['deduction_outcome_agent_vector']
      assert_equal 'right_clear', globals(g)['deduction_outcome_agent_phantom']
    end

    test 'two wrong names then the Director-named close: both wrong calls stand, Nightshade is recorded right' do
      g = game
      report(g, VECTOR)
      report(g, PHANTOM)
      report(g, NIGHTSHADE)
      call(g, :close)
      assert_equal true, globals(g)['deduction_closed']
      assert_equal 2, globals(g)['deduction_wrong_calls']
      assert_equal 'right_guilty', globals(g)['deduction_outcome_agent_nightshade']
    end

    test 'the debrief backstop: a close with nobody reported clears all three, and a second close changes nothing' do
      g = game
      call(g, :close)
      assert_equal true, globals(g)['deduction_closed']
      first = globals(g).slice('deduction_outcome_agent_vector', 'deduction_outcome_agent_phantom', 'deduction_outcome_agent_nightshade', 'deduction_wrong_calls')
      call(g, :close)
      assert_equal first, globals(g).slice(*first.keys)
      puts "KO_SAFETY_NET #{first.inspect}" if ENV['M08_SHOW']
    end
  end
end
