require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# P10-S3, plan §11.9 "Finish": the debrief's Finish (deduction/finish) through the real routes, on a
# schema-shaped case (scenario-schema.json social.deduction: onClose and escalation under stakes,
# suspects as strings). ded_a is guilty (holds the motive clue), ded_b is clear.
module BreakEscape
  class DeductionFinishTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def sg(key, value = true, extra = {})
      { 'type' => 'set_global', 'key' => key, 'value' => value }.merge(extra)
    end

    def ct(task, extra = {})
      { 'type' => 'complete_task', 'taskId' => task }.merge(extra)
    end

    def note(message, extra = {})
      { 'type' => 'show_notification', 'message' => message }.merge(extra)
    end

    def case_config(verdict_when: 'anytime')
      {
        'title' => 'Who', 'suspects' => %w[ded_a ded_b],
        'slots' => [{ 'id' => 'motive', 'label' => 'Motive', 'perSuspect' => 'oneOrMore' }],
        'clues' => { 'clue_motive' => { 'slot' => 'motive', 'label' => 'Motive', 'count' => 1 } },
        'profiles' => [{ 'id' => 'insider', 'label' => 'Insider', 'text' => 'Has a motive.', 'rule' => { 'has' => 'clue_motive' } }],
        'verdicts' => { 'allowed' => %w[accuse report trust ko final], 'when' => verdict_when, 'reveal' => 'end' },
        'stakes' => {
          'retry' => 0, 'solvedTask' => 'solve_it',
          'onRightGuilty' => [ct('right_task', 'at' => 'verdict'), sg('right_a'), note('Right', 'at' => 'verdict'), note('Right later')],
          'onWrongGuilty' => [sg('wrong_now', true, 'at' => 'verdict'), sg('wrong_later'), note('Wrong later')],
          'onMissedGuilty' => [],
          'onRightClear' => [note('Clear now', 'at' => 'verdict'), sg('b_cleared')],
          'escalation' => [{ 'wrongCount' => 1, 'actions' => [sg('esc_v', true, 'at' => 'verdict'), sg('esc_c')] }],
          'onClose' => [ct('wrap_up'), ct('close_task'), sg('case_filed'), sg('closed_x'), note('Closed')]
        },
        'debrief' => { 'heading' => 'Debrief', 'closingLine' => 'The end.', 'notes' => [] }
      }
    end

    # aim_case holds the solved task and the case's own tasks; aim_end is the conclusion, gated on
    # `case_filed` (set by onClose) unless `gate` says otherwise.
    def scenario(gate: %w[case_filed], config: case_config, objectives: nil)
      s = DeductionCaseScenario.scenario.deep_dup
      s['social']['deduction'] = config
      s['objectives'] = objectives || [
        { 'aimId' => 'aim_case', 'title' => 'Case',
          'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'custom' },
                      { 'taskId' => 'right_task', 'title' => 'Right', 'type' => 'custom', 'optional' => true },
                      { 'taskId' => 'close_task', 'title' => 'Close', 'type' => 'custom' }] },
        { 'aimId' => 'aim_end', 'title' => 'End', 'missionConclusion' => true,
          'concludeRequires' => { 'globals' => gate },
          'tasks' => [{ 'taskId' => 'wrap_up', 'title' => 'Wrap up', 'type' => 'custom' }] }
      ]
      s
    end

    def game_for(s)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
    end

    def ded(game, route, body = {})
      post public_send("deduction_#{route}_game_url", game), params: body, as: :json
      response.parsed_body
    end

    def finish(game)
      ded(game, 'finish', endingConfirmed: true)
    end

    def record(game)
      game.reload.player_state['deduction']
    end

    def task_status(game, id)
      game.reload.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    # A won case: ded_a accused before close, ded_b left unnamed at close.
    def won(game)
      assert ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'accuse')['recorded']
      ded(game, 'close')
    end

    # A lost case: ded_b accused before close (wrong, escalation step reached), ded_a left unnamed (missed).
    def lost(game)
      assert ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')['recorded']
      ded(game, 'close')
    end

    test 'Finish answers 404 without a case and refuses before disclosure' do
      plain = scenario
      plain['social'].delete('deduction')
      game = game_for(plain)
      assert_equal({ 'error' => 'no case' }, finish(game))
      assert_response :not_found
      assert_nil game.reload.player_state['deduction']

      open_case = game_for(scenario)
      body = finish(open_case)
      assert_response :unprocessable_entity
      assert_equal 'not disclosed', body['error']
      assert_equal false, body.dig('case', 'finished')
      assert_nil record(open_case)&.dig('ran')
    end

    test 'a won case: collection by token, task order with the conclusion aim last, serverMissionConcluded' do
      game = game_for(scenario)
      close = won(game)
      assert_equal true, close['finishEnds']
      # Before close: the verdict-timed half of ded_a's list ran (its task too)
      assert_equal 'completed', task_status(game, 'right_task')
      assert_equal %w[v:ded_a], record(game)['ran']

      body = finish(game)
      assert_response :success
      assert_equal true, body['settled']
      assert_equal true, body.dig('case', 'finished')
      # Steps in order: collected lists, then tasks (solved, collected, onClose's), the conclusion aim's last, then onClose
      assert_equal %w[v:ded_a c:ded_a c:ded_b t:solve_it t:right_task t:close_task t:wrap_up close], record(game)['ran']
      # ded_a judged before close collects its close-timed actions only; ded_b judged at close collects every one
      assert_equal [{ 'token' => 'c:ded_a', 'actions' => [note('Right later')] },
                    { 'token' => 'c:ded_b', 'actions' => [note('Clear now')] },
                    { 'token' => 'close', 'actions' => [note('Closed')] }], body['effects']
      assert_equal 'wrap_up', body['serverMissionConcluded']
      assert_equal %w[solve_it close_task wrap_up], body['serverCompletedTasks']
      assert_equal({ 'right_a' => true, 'b_cleared' => true, 'case_filed' => true, 'closed_x' => true }, body['serverGlobals'])
      assert_nil body['skippedTasks']
      game.reload
      assert game.mission_concluded_at.present?
      %w[solve_it close_task wrap_up].each { |t| assert_equal 'completed', task_status(game, t), t }
    end

    test 'the browser cannot complete or skip the solved task or a case task itself' do
      game = game_for(scenario)
      %w[solve_it wrap_up].each do |task|
        post complete_task_game_url(game, task_id: task), as: :json
        assert_equal false, response.parsed_body['success'], task
        post skip_task_game_url(game, task_id: task), as: :json
        assert_equal false, response.parsed_body['success'], task
      end
      assert_nil task_status(game, 'solve_it')
    end

    test 'stakes.solvedTaskLost "verdict" skips the solved task at the wrong call; without the key only Finish does' do
      cfg = case_config
      cfg['verdicts']['reveal'] = 'now'
      cfg['stakes']['solvedTaskLost'] = 'verdict'
      game = game_for(scenario(config: cfg))
      right = ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'accuse')
      assert right['recorded']
      assert_nil right['skippedTasks']
      assert_not_equal 'skipped', task_status(game, 'solve_it')
      wrong = ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')
      assert_equal 'wrong_guilty', wrong['outcome']
      assert_equal %w[solve_it], wrong['skippedTasks']
      assert_equal 'skipped', task_status(game, 'solve_it')
      ded(game, 'close')
      body = finish(game)
      assert_response :success
      assert_equal 'skipped', task_status(game, 'solve_it')

      off = case_config
      off['verdicts']['reveal'] = 'now'
      other = game_for(scenario(config: off))
      wrong = ded(other, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')
      assert_equal 'wrong_guilty', wrong['outcome']
      assert_nil wrong['skippedTasks']
      assert_not_equal 'skipped', task_status(other, 'solve_it')
    end

    test 'a lost case: the solved task is skipped, Finish settles, and the escalation close half runs' do
      config = case_config
      # A verdict-timed task saves mid-verdict; the wrong count and the escalation step must still land
      config['stakes']['onWrongGuilty'] << ct('wrong_task', 'at' => 'verdict')
      s = scenario(config: config)
      s['objectives'][0]['tasks'] << { 'taskId' => 'wrong_task', 'title' => 'Wrong', 'type' => 'custom', 'optional' => true }
      game = game_for(s)
      lost(game)
      assert_equal 'completed', task_status(game, 'wrong_task')
      assert_equal 1, record(game)['wrongCount']
      assert_equal true, game.reload.player_state.dig('globalVariables', 'esc_v')
      assert_nil game.player_state.dig('globalVariables', 'esc_c')

      body = finish(game)
      assert_equal true, body['settled']
      assert_equal %w[solve_it], body['skippedTasks']
      assert_equal 'skipped', task_status(game, 'solve_it')
      assert_equal %w[v:ded_b e:0:v c:ded_a c:ded_b e:0:c t:solve_it t:wrong_task t:close_task t:wrap_up close], record(game)['ran']
      assert_equal true, body.dig('serverGlobals', 'esc_c')
      assert_equal true, body.dig('serverGlobals', 'wrong_later')
      assert_not body['serverGlobals'].key?('wrong_now') # its verdict-timed write is not run again
      assert_equal [{ 'token' => 'c:ded_b', 'actions' => [note('Wrong later')] },
                    { 'token' => 'close', 'actions' => [note('Closed')] }], body['effects']
      assert_equal 'wrap_up', body['serverMissionConcluded']
    end

    test 'unsettled: a refused task stops Finish, and a second Finish skips every recorded token' do
      config = case_config
      config['stakes']['onClose'].unshift(ct('office_task'))
      s = scenario(config: config)
      s['objectives'][0]['tasks'] << { 'taskId' => 'office_task', 'title' => 'Office', 'type' => 'unlock_room', 'targetRoom' => 'office' }
      game = game_for(s)
      won(game)

      first = finish(game)
      assert_equal false, first['settled']
      assert_equal false, first.dig('case', 'finished')
      assert_equal %w[v:ded_a c:ded_a c:ded_b t:solve_it t:right_task], record(game)['ran']
      assert_equal %w[c:ded_a c:ded_b], first['effects'].map { |e| e['token'] }
      g = game.player_state['globalVariables']
      assert_nil g['closed_x']
      assert_nil game.mission_concluded_at

      game.unlock_room!('office')
      game.save!
      second = finish(game)
      assert_equal true, second['settled']
      assert_equal %w[v:ded_a c:ded_a c:ded_b t:solve_it t:right_task t:office_task t:close_task t:wrap_up close], record(game)['ran']
      assert_equal %w[close], second['effects'].map { |e| e['token'] }
      assert_equal %w[office_task close_task wrap_up], second['serverCompletedTasks']
      assert_equal 'wrap_up', second['serverMissionConcluded']
    end

    test 'a conclusion gate unmet at the first Finish and met at the second re-posts the conclusion task' do
      game = game_for(scenario(gate: %w[ink_gate]))
      won(game)

      first = finish(game)
      assert_equal false, first['settled']
      assert_nil first['serverMissionConcluded']
      assert_equal 'completed', task_status(game, 'wrap_up')
      assert_not_includes record(game)['ran'], 't:wrap_up'
      assert_not_includes record(game)['ran'], 'close'

      put sync_state_game_url(game), params: { globalVariables: { 'ink_gate' => true } }, as: :json
      assert_response :success
      assert_nil game.reload.mission_concluded_at

      second = finish(game)
      assert_equal true, second['settled']
      assert_equal 'wrap_up', second['serverMissionConcluded']
      assert_includes record(game)['ran'], 't:wrap_up'
      assert game.mission_concluded_at.present?
    end

    test 'a gate met by a sync after every token is recorded concludes only through Finish\'s own recheck' do
      config = case_config
      config['stakes']['onClose'] = [sg('closed_x')]
      objectives = [{ 'aimId' => 'aim_end', 'title' => 'End', 'missionConclusion' => true,
                      'concludeRequires' => { 'globals' => %w[ink_gate] },
                      'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'custom' }] }]
      game = game_for(scenario(config: config, objectives: objectives))
      lost(game)

      first = finish(game)
      assert_equal false, first['settled']
      assert_equal %w[solve_it], first['skippedTasks']
      assert_includes record(game)['ran'], 't:solve_it'

      put sync_state_game_url(game), params: { globalVariables: { 'ink_gate' => true } }, as: :json
      assert_response :success
      assert_nil game.reload.mission_concluded_at # a sync never rechecks a pending conclusion

      second = finish(game)
      assert_equal true, second['settled']
      assert_equal 'solve_it', second['serverMissionConcluded']
      assert_nil second['serverCompletedTasks'] # no task step ran
      assert_equal true, second.dig('serverGlobals', 'closed_x')
      assert game.reload.mission_concluded_at.present?
    end

    test 'a lost answer replays: settled, the unmarked effects, the globals and the conclusion, nothing run twice' do
      game = game_for(scenario)
      won(game)
      first = finish(game)
      done = game.reload.tasks_completed
      ran = record(game)['ran']

      again = finish(game)
      assert_response :success
      assert_equal true, again['settled']
      assert_equal first['effects'], again['effects']
      assert_equal 'wrap_up', again['serverMissionConcluded']
      assert_equal first['serverGlobals'], again['serverGlobals']
      assert_equal done, game.reload.tasks_completed
      assert_equal ran, record(game)['ran']

      put sync_state_game_url(game), params: { globalVariables: { 'ded_ran:close' => true } }, as: :json
      assert_equal %w[c:ded_a c:ded_b], finish(game)['effects'].map { |e| e['token'] }
      assert_equal(%w[v:ded_a c:ded_a c:ded_b], record(game)['effects'].map { |e| e['token'] })
    end

    # R2-3: a conclusion aim ends the mission only when every one of its tasks is settled by Finish or
    # already done. One of two tasks, with the other open and no credits, leaves the mission going.
    test 'finishEnds: a conclusion aim with another open task and no credits does not end the mission' do
      objectives = [
        { 'aimId' => 'aim_case', 'title' => 'Case',
          'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'custom' },
                      { 'taskId' => 'close_task', 'title' => 'Close', 'type' => 'custom' }] },
        { 'aimId' => 'aim_end', 'title' => 'End', 'missionConclusion' => true,
          'tasks' => [{ 'taskId' => 'wrap_up', 'title' => 'Wrap up', 'type' => 'custom' },
                      { 'taskId' => 'still_open', 'title' => 'Still open', 'type' => 'custom' }] }
      ]
      game = game_for(scenario(gate: [], objectives: objectives))
      assert_equal false, won(game)['finishEnds']

      # The same aim with its second task already complete: Finish does end it
      ready = game_for(scenario(gate: [], objectives: objectives))
      state = ready.player_state
      state['objectivesState'] = { 'tasks' => { 'still_open' => { 'status' => 'completed' } } }
      ready.update!(player_state: state)
      assert_equal true, won(ready)['finishEnds']
    end

    # PM-3: like check_aim_completion (game.rb), an optional open task does not hold the aim open while a
    # required task remains.
    test 'finishEnds: an open optional task in the conclusion aim does not stop Finish ending it' do
      objectives = [
        { 'aimId' => 'aim_case', 'title' => 'Case',
          'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'custom' },
                      { 'taskId' => 'close_task', 'title' => 'Close', 'type' => 'custom' }] },
        { 'aimId' => 'aim_end', 'title' => 'End', 'missionConclusion' => true,
          'tasks' => [{ 'taskId' => 'wrap_up', 'title' => 'Wrap up', 'type' => 'custom' },
                      { 'taskId' => 'bonus', 'title' => 'Bonus', 'type' => 'custom', 'optional' => true }] }
      ]
      assert_equal true, won(game_for(scenario(gate: [], objectives: objectives)))['finishEnds']
    end

    test 'a credits ending: the onClose global comes back in serverGlobals; finishEnds reads the music trigger only' do
      config = case_config
      config['stakes']['onClose'] = [sg('case_credits'), sg('case_line')]
      objectives = [{ 'aimId' => 'aim_case', 'title' => 'Case',
                      'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'custom' },
                                  { 'taskId' => 'right_task', 'title' => 'Right', 'type' => 'custom' }] }]
      s = scenario(config: config, objectives: objectives)
      s['music'] = { 'events' => [{ 'trigger' => 'global_variable_changed:case_credits', 'condition' => 'value === true',
                                    'credits' => [{ 'text' => 'CASE CLOSED', 'style' => 'title' }] }] }
      game = game_for(s)
      assert_equal true, won(game)['finishEnds']
      body = finish(game)
      assert_equal true, body['settled']
      assert_equal true, body.dig('serverGlobals', 'case_credits')
      assert_nil body['serverMissionConcluded']

      # A credits line whose condition names the global does not make it the ending's key
      s['music']['events'][0]['trigger'] = 'global_variable_changed:something_else'
      s['music']['events'][0]['credits'] << { 'text' => 'x', 'condition' => 'globalVars.case_credits' }
      assert_equal false, won(game_for(s))['finishEnds']
    end

    # Restart after conclusion (slice 1b): Finish follows the run, not the host's column.
    test 'a Finish that concludes leaves the restart key false' do
      game = game_for(scenario)
      won(game)
      assert_equal 'wrap_up', finish(game)['serverMissionConcluded']
      assert_equal false, game.reload.player_state[Game::RUN_RESTARTED_KEY]
    end

    test 'a restarted run: a Finish that concludes reports it, the column stays, the key ends false' do
      game = game_for(scenario)
      won(game)
      finish(game)
      first_at = game.reload.mission_concluded_at
      game.reset_player_state!
      assert_equal true, game.reload.player_state[Game::RUN_RESTARTED_KEY]

      won(game)
      body = finish(game)
      assert_equal 'wrap_up', body['serverMissionConcluded']
      game.reload
      assert_equal false, game.player_state[Game::RUN_RESTARTED_KEY]
      assert_equal first_at, game.mission_concluded_at
    end

    test 'a repeated Finish reports serverMissionConcluded on a concluded run and not on a restarted one' do
      game = game_for(scenario)
      won(game)
      assert_equal 'wrap_up', finish(game)['serverMissionConcluded']
      assert_equal 'wrap_up', finish(game)['serverMissionConcluded'], 'concluded run: re-sent'

      game.reload
      game.player_state[Game::RUN_RESTARTED_KEY] = true
      game.save!
      assert_nil finish(game)['serverMissionConcluded'], 'restarted run: not reported'
    end

    test 'backstop: Finish on an old reset row stamps true first, and a Finish that cannot conclude leaves it' do
      game = game_for(scenario(gate: %w[ink_gate]))
      won(game)
      game.update_columns(mission_concluded_at: 1.hour.ago, status: 'completed', completed_at: 1.hour.ago)
      game = Game.find(game.id)
      assert_not game.player_state.key?(Game::RUN_RESTARTED_KEY)
      assert_not game.run_concluded?, 'fixture reads in play: every entry is later than the column'

      first = finish(game)
      assert_nil first['serverMissionConcluded']
      assert_equal true, game.reload.player_state[Game::RUN_RESTARTED_KEY]
    end

    # A case whose conclusion aim holds only the solved task (a lost case skips it), gated on ink_gate:
    # the second Finish has no task step left and concludes through its own recheck.
    def solved_only_scenario
      config = case_config
      config['stakes']['onClose'] = [sg('closed_x')]
      objectives = [{ 'aimId' => 'aim_end', 'title' => 'End', 'missionConclusion' => true,
                      'concludeRequires' => { 'globals' => %w[ink_gate] },
                      'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'custom' }] }]
      scenario(config: config, objectives: objectives)
    end

    def host_record_set!(game, key_value)
      state = game.reload.player_state.dup
      if key_value.nil?
        state.delete(Game::RUN_RESTARTED_KEY)
        # an old row reset after its conclusion: the aim the first run completed is gone from the state
        state['objectivesState'] = state['objectivesState'].merge('aims' => {})
      else
        state[Game::RUN_RESTARTED_KEY] = key_value
      end
      game.update_columns(player_state: state, mission_concluded_at: 1.hour.ago, status: 'completed',
                          completed_at: 1.hour.ago)
      Game.find(game.id)
    end

    test 'a restarted run: a Finish that settles the conclusion task with the gate unmet does not close the case' do
      game = game_for(scenario(gate: %w[ink_gate]))
      won(game)
      host_record_set!(game, true)

      body = finish(game)
      assert_equal false, body['settled']
      assert_nil body['serverMissionConcluded']
      assert_not_includes record(game)['ran'], 'close'
      assert_not record(game)['finished']
    end

    test 'a restarted run: a Finish with no task step left still reports the conclusion' do
      game = game_for(solved_only_scenario)
      lost(game)
      assert_equal false, finish(game)['settled']
      host_record_set!(game, true)
      put sync_state_game_url(game), params: { globalVariables: { 'ink_gate' => true } }, as: :json
      assert_response :success

      second = finish(game)
      assert_nil second['serverCompletedTasks'], 'no task step ran'
      assert_equal 'solve_it', second['serverMissionConcluded']
      assert_equal false, game.reload.player_state[Game::RUN_RESTARTED_KEY]
    end

    test 'backstop: finish_deduction_case! adopts an old reset row when no task step runs' do
      game = game_for(solved_only_scenario)
      lost(game)
      assert_equal false, finish(game)['settled'] # every token recorded; the conclusion gate is unmet
      host_record_set!(game, nil)
      assert_not game.reload.player_state.key?(Game::RUN_RESTARTED_KEY)
      assert_not game.run_concluded?, 'fixture reads in play'

      second = finish(game)
      assert_nil second['serverCompletedTasks'], 'no task step ran'
      assert_equal true, game.reload.player_state[Game::RUN_RESTARTED_KEY]
    end
  end
end
