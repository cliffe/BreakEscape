require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# P10-S2, plan §11.9 "Server-written globals" and "The sync row" at model level (the request-level
# verdict, close, retry, favour and onEarn tests are in deduction_routes_test.rb).
module BreakEscape
  class DeductionCaseTest < ActiveSupport::TestCase
    def case_scenario
      s = DeductionCaseScenario.scenario.deep_dup
      d = s['social']['deduction']
      d['suspects'] = %w[ded_a ded_b]
      d['stakes']['onWrongGuilty'] = [{ 'type' => 'set_global', 'key' => 'c_pull_out', 'value' => true },
                                      { 'type' => 'complete_task', 'taskId' => 'case_task' }]
      s
    end

    def create(scenario)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:test_user), scenario: scenario)
    end

    test 'the memo lists every server-written global, and the completed-only set the case tasks' do
      game = create(case_scenario)
      names = game.player_state['serverDeductionGlobals']
      %w[deduction_closed deduction_solved deduction_verdict_ded_a deduction_outcome_ded_b deduction_favour_ded_a
         win c_pull_out closed_x a_key_sighted].each { |n| assert_includes names, n }
      assert_equal %w[case_task solve_it], game.player_state['serverCompletedOnly']
      assert game.server_owned_global_name?('deduction_wrong_calls')
      assert game.gate_splits?('playerMayPassIf' => 'deduction_wrong_calls')
    end

    test 'the sync row: memo absent and scenario_data unloaded reads [] and writes nothing' do
      game = create(case_scenario)
      game.player_state.delete('serverDeductionGlobals')
      game.save!
      narrow = Game.select(:id, :player_state).find(game.id)
      assert_equal [], narrow.server_deduction_global_names
      assert_not narrow.player_state.key?('serverDeductionGlobals')
      narrow.player_state['deduction'] = { 'missionFailed' => true }
      narrow.player_state['globalVariables'] = { 'mission_failed' => 'lost' }
      narrow.merge_global_variables!('mission_failed' => '', 'other' => 1)
      assert_equal({ 'mission_failed' => 'lost', 'other' => 1 }, narrow.player_state['globalVariables'])
    end

    test 'a game without a case gains nothing on the sync row' do
      s = DeductionCaseScenario.scenario.deep_dup
      s['social'].delete('deduction')
      game = create(s)
      narrow = Game.select(:id, :player_state).find(game.id)
      narrow.merge_global_variables!('mission_failed' => 'x', 'deduction_closed' => true)
      assert_equal({ 'mission_failed' => 'x', 'deduction_closed' => true }, narrow.player_state['globalVariables'])
      assert_not narrow.player_state.key?('serverDeductionGlobals')
      assert_not narrow.player_state.key?('deduction')
    end
  end
end
