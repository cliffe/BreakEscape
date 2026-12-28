# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'

# topicClues.score (end-of-case verdict and ending ticks) and topicClues.earlyCatch, through the real paths: accuse,
# settle, errand hand-in, go below, then the conclusion task (check_mission_conclusion) or the credits' conclude.
# The case is the relic set with two cultists among s1..s5; objectives as the validator (TC25) wants them: five scored
# verdict tasks in an unscored aim, two scored aims each holding one unscored task, an unscored missionConclusion aim.
#
# Rule for this file: no dealt value or guilty member is printed or put in a failure message.
module BreakEscape
  class TopicCaseScoreTest < ActiveSupport::TestCase
    include ::MissionRenderStub
    render_stub :topic_case_score_render

    SUSPECTS = %w[s1 s2 s3 s4 s5].freeze
    VERDICTS = SUSPECTS.to_h { |s| [s, "v_#{s}"] }.freeze
    SCORE_IDS = (VERDICTS.values + %w[t_all t_win]).freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      @mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      Thread.current[:topic_case_score_render] = scenario
    end

    def scenario(score: true, cultists: 2)
      relic = TopicCluesTest.new('relic').relic_data
      ded = relic['social']['deduction']
      tc = ded['topicClues']
      opening = tc['opening']['cell']
      tc['cultists'] = { 'min' => cultists, 'max' => cultists }
      ded['quests'] = SUSPECTS.to_h do |s|
        [s, { 'title' => "Errand for #{s}", 'want' => "#{s} wants a thing.", 'unlockFact' => opening,
              'steps' => [{ 'kind' => 'cell', 'id' => opening }] * 2, 'reward' => [], 'onReveal' => [] }]
      end
      ded['accusation'] = { 'minFightMs' => 0,
                            'grades' => [{ 'id' => 'clean', 'max' => 0 }, { 'id' => 'rough', 'max' => 9 }] }
      if score
        tc['score'] = { 'verdicts' => VERDICTS.dup, 'allCultists' => 't_all', 'ending' => 't_win' }
        tc['earlyCatch'] = { 'doomSource' => 'caught' }
      end
      sc = ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
      sc['doom'] = { 'label' => 'The Tide', 'max' => 100, 'start' => 50, 'style' => 'tide',
                     'sources' => { 'caught' => { 'amount' => -10, 'reason' => 'Stopped early', 'repeat' => 3 },
                                    'flood' => { 'amount' => 100, 'reason' => 'The sea comes in' } },
                     'thresholds' => [] }
      sc['globalVariables'] = { 'doom_level' => 50 }
      sc['objectives'] = [
        { 'aimId' => 'aim_verdicts', 'title' => 'Your calls', 'scored' => false,
          'tasks' => SUSPECTS.map { |s| { 'taskId' => VERDICTS[s], 'title' => "Your call on #{s}", 'type' => 'custom' } } },
        { 'aimId' => 'aim_all', 'title' => 'Every cultist', 'tasks' => [{ 'taskId' => 't_all', 'title' => 'All', 'type' => 'custom', 'scored' => false }] },
        { 'aimId' => 'aim_win', 'title' => 'The night', 'tasks' => [{ 'taskId' => 't_win', 'title' => 'Win', 'type' => 'custom', 'scored' => false }] },
        { 'aimId' => 'aim_side', 'title' => 'Side', 'scored' => false,
          'tasks' => [{ 'taskId' => 't_side', 'title' => 'Side', 'type' => 'custom', 'scored' => false,
                        'skipsOnComplete' => %w[v_s2 t_all t_win] }] },
        { 'aimId' => 'aim_end', 'title' => 'The end', 'scored' => false, 'missionConclusion' => true,
          'tasks' => [{ 'taskId' => 't_end', 'title' => 'Leave', 'type' => 'custom', 'scored' => false }] }
      ]
      sc
    end

    # A dealt game with a KO record the test drives (the browser's KO sync, stubbed as topic_fix_a2_test.rb does).
    def create_game(seed = 9)
      game = DeductionDeal.stub(:new_seed, seed) { Game.create!(mission: @mission, player: @player) }
      down = []
      game.define_singleton_method(:npc_defeated?) { |id| down.include?(id) }
      game.define_singleton_method(:test_down) { down }
      game
    end

    def cultists(game)
      SUSPECTS.select { |s| game.send(:deduction_guilty?, s) }
    end

    def innocents(game)
      SUSPECTS - cultists(game)
    end

    # Accuse and win the fight: the member goes down and the settle runs. Returns the settle answer.
    def beat(game, suspect)
      res = game.do_deduction_accuse!('suspect' => suspect)
      assert_equal({ ok: true }, res[:body], 'the accusation opens')
      game.test_down << suspect
      game.do_deduction_settle!('suspect' => suspect)
    end

    def go_below(game)
      game.player_state['globalVariables']['pq_seal'] = true
      res = game.do_deduction_go_below!
      assert_equal true, res[:body][:finale], 'the finale is stamped'
      res
    end

    def finish(game)
      res = game.complete_task!('t_end', {}, trusted: false)
      assert res[:success], 'the conclusion task completes'
      assert res[:missionConcluded], 'and concludes the mission'
      res
    end

    def ticked(game)
      SCORE_IDS.select { |id| game.player_state.dig('objectivesState', 'tasks', id, 'status') == 'completed' }
    end

    def score(game)
      game.raw_task_score.round
    end

    test 'the fixture: five scored tasks and two scored aims, so 100 is reachable' do
      game = create_game
      assert_equal 5, game.total_tasks
      assert_equal 2, game.total_aims
      assert_equal 2, cultists(game).size
    end

    test 'perfect: every cultist beaten, no innocent down, good ending: 100, and nothing ticks before the end' do
      game = create_game
      answers = cultists(game).map { |s| beat(game, s) }
      answers.each { |a| assert(Array(a[:body][:completedTasks]).none? { |id| SCORE_IDS.include?(id) }) }
      below = go_below(game)
      refute(Array(below[:body][:completedTasks]).any? { |id| SCORE_IDS.include?(id) }, 'go below ticks none of them')
      assert_empty ticked(game), 'nothing ticked before the conclusion'
      assert_equal 0, score(game)
      tasks = game.objectives_state_for_client['tasks'] || {}
      assert(SCORE_IDS.none? { |id| tasks.dig(id, 'status') == 'completed' }, 'the objectives view shows none done')
      finish(game)
      assert_equal SCORE_IDS.sort, ticked(game).sort
      assert_equal 100, score(game)
      assert_equal 100, game.reload.score
    end

    test 'one mistake (an innocent knocked out): 71; two: 57' do
      [[1, 71], [2, 57]].each do |n, total|
        game = create_game
        cultists(game).each { |s| beat(game, s) }
        innocents(game).first(n).each { |s| beat(game, s) }
        go_below(game)
        finish(game)
        assert_equal 5 - n, (ticked(game) & VERDICTS.values).size, "#{n} wrong: verdicts"
        refute_includes ticked(game), 't_all', "#{n} wrong: not every cultist with no innocent down"
        assert_includes ticked(game), 't_win', "#{n} wrong: still the good ending"
        assert_equal total, score(game), "#{n} wrong"
      end
    end

    test 'nothing done: 15 at most (no cultist stopped, so no verdict pays)' do
      game = create_game
      go_below(game)
      finish(game)
      assert_empty ticked(game) & VERDICTS.values
      assert_operator score(game), :<=, 15
    end

    test 'every errand handed in: 15 at most' do
      game = create_game
      SUSPECTS.each { |s| assert_equal :ok, game.do_deduction_quest!('suspect' => s)[:status], 'the hand-in is taken' }
      go_below(game)
      finish(game)
      assert_empty ticked(game) & VERDICTS.values
      assert_operator score(game), :<=, 15
    end

    test 'an errand for a cultist makes that call wrong for good; an errand for an innocent changes nothing' do
      game = create_game
      helped, other = cultists(game)
      assert_equal :ok, game.do_deduction_quest!('suspect' => helped)[:status]
      assert_equal :ok, game.do_deduction_quest!('suspect' => innocents(game).first)[:status]
      # The helped cultist is revealed by the hand-in, so the later accusation is refused; the call stays wrong.
      refute_equal({ ok: true }, game.do_deduction_accuse!('suspect' => helped)[:body])
      beat(game, other)
      go_below(game)
      finish(game)
      refute_includes ticked(game), VERDICTS[helped]
      assert_includes ticked(game), VERDICTS[innocents(game).first], 'the helped innocent is still called right'
      refute_includes ticked(game), 't_all'
      assert_equal 71, score(game)
    end

    test 'an errand then a right call on an innocent pays: the innocent left standing after the hand-in' do
      game = create_game
      inn = innocents(game).first
      assert_equal :ok, game.do_deduction_quest!('suspect' => inn)[:status]
      cultists(game).each { |s| beat(game, s) }
      go_below(game)
      finish(game)
      assert_includes ticked(game), VERDICTS[inn]
      assert_equal 100, score(game), 'a favour for an innocent costs nothing'
    end

    test 'lost ending (fed, or no finale at the end): no aim ticks and at most three verdicts, 42' do
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      finish(game) # concluded without going below: lost
      assert_equal 3, ticked(game).size
      assert_empty ticked(game) & %w[t_all t_win]
      assert_equal %w[v_s1 v_s2 v_s3], ticked(game).sort, 'every call right: the first three in suspect order'
      assert_equal 42, score(game)

      fed = create_game
      fed.do_deduction_quest!('suspect' => cultists(fed)[0])
      fed.do_deduction_quest!('suspect' => cultists(fed)[1])
      go_below(fed)
      assert_equal true, fed.send(:deduction_record)['finale']['fed'], 'every cultist on the altar feeds it'
      finish(fed)
      assert_empty ticked(fed)
      assert_equal 0, score(fed)
    end

    test 'one cultist: perfect is 100; missing them is 15; handing in their errand is 0' do
      Thread.current[:topic_case_score_render] = scenario(cultists: 1)
      perfect = create_game
      assert_equal 1, cultists(perfect).size
      beat(perfect, cultists(perfect).first)
      go_below(perfect)
      finish(perfect)
      assert_equal 100, score(perfect)

      missed = create_game
      go_below(missed)
      finish(missed)
      assert_empty ticked(missed) & VERDICTS.values, 'nobody stopped, so no verdict pays'
      assert_equal 15, score(missed)

      helped = create_game
      assert_equal :ok, helped.do_deduction_quest!('suspect' => cultists(helped).first)[:status]
      go_below(helped)
      finish(helped)
      assert_equal 0, score(helped)
    end

    test 'wonGrades: a grade outside the list is a lost ending' do
      sc = scenario
      sc['social']['deduction']['topicClues']['score']['wonGrades'] = ['clean']
      Thread.current[:topic_case_score_render] = sc
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      beat(game, innocents(game).first)
      go_below(game)
      finish(game)
      assert_empty ticked(game) & %w[t_all t_win], 'one mistake grades rough, not clean'
      assert_equal 3, ticked(game).size
      assert_equal 42, score(game)
    end

    test 'the threat full: go below by the tide, scored by the fed rule' do
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      game.apply_doom_source!('flood', server: true)
      assert game.send(:deduction_tide_full?), 'the tide is full'
      res = game.do_deduction_go_below!
      assert_equal 'tide', res[:body][:trigger]
      finish(game)
      assert_equal 100, score(game), 'every cultist stopped before the tide filled: the night is not fed'
    end

    test 'the credits conclude scores once; a repeated conclusion and a re-post tick nothing more' do
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      beat(game, innocents(game).first)
      go_below(game)
      assert game.conclude_mission![:concluded]
      assert_equal 71, score(game)
      before = [game.tasks_completed, game.objectives_completed, ticked(game).sort]
      again = game.conclude_mission!
      assert again[:already]
      game.complete_task!('t_end', {}, trusted: false)
      game.send(:deduction_record)['scored'] = false # even a cleared mark: the tasks are completed, never twice
      game.score_topic_case!
      assert_equal before, [game.tasks_completed, game.objectives_completed, ticked(game).sort]
      assert_equal 71, score(game)
    end

    test 'the client cannot complete or skip a score task, one at a time or through a skip list' do
      game = create_game
      SCORE_IDS.each do |id|
        assert_equal 'Task is server-completed only', game.complete_task!(id, {}, trusted: false)[:error], id
        assert_equal 'Task is server-completed only', game.skip_task!(id)[:error], id
      end
      res = game.complete_task!('t_side', {}, trusted: false)
      assert res[:success]
      assert_empty Array(res[:skippedTasks]) & SCORE_IDS, 'skipsOnComplete never skips them'
      SCORE_IDS.each { |id| assert_nil game.player_state.dig('objectivesState', 'tasks', id, 'status'), id }
      assert_equal 0, game.tasks_completed
    end

    test 'the browser never gets the score or earlyCatch blocks' do
      game = create_game
      text = JSON.generate(game.filtered_scenario_for_bootstrap)
      refute_includes text, '"earlyCatch"'
      refute_includes text, 'allCultists'
      refute_includes JSON.generate(game.deduction_public_view(game.deduction_config)), 'allCultists'
    end

    # --- the early catch ------------------------------------------------------------------------------------------

    # The cultist who holds the pendant, and its cell (line1 is "has pendant": the one cell proves them).
    def pendant(game)
      dealt = TopicClues.dealt(game.scenario_data)
      s = SUSPECTS.find { |x| dealt['tiles'][x]['belongings'].include?('pendant') }
      [s, TopicClues.cell_id(s, 'belongings', dealt['tiles'][s]['belongings'].index('pendant'))]
    end

    def earn(game, cell, how, from)
      game.send(:earn_cells!, [cell], fade_check: false, origin: { 'how' => how, 'from' => from })
      game.save!
    end

    def level(game)
      game.doom_level
    end

    test 'early catch: a found clue that proves the member, held at the accusation, drops the threat once' do
      game = create_game
      s, cell = pendant(game)
      earn(game, cell, 'breakin', s)
      before = level(game)
      res = beat(game, s)
      assert_equal 'Proved and stopped: the tide falls back.', res[:body][:earlyCatch]
      assert_equal before - 10, level(game)
      assert_equal [s], game.deduction_client_case['earlyCaught']
      again = game.do_deduction_settle!('suspect' => s)
      assert_equal res[:body][:earlyCatch], again[:body][:earlyCatch], 'a repeat settle answers the same'
      assert_equal before - 10, level(game), 'and drops nothing more'
      assert_equal 'not_available', game.do_deduction_accuse!('suspect' => s)[:body][:reason], 'no second stop'
      assert_equal before - 10, level(game)
    end

    test 'the browser cannot send a question, break-in or early-catch threat change itself' do
      data = { 'doom' => { 'max' => 100, 'sources' => {} },
               'social' => { 'deduction' => { 'topicClues' => { 'askCost' => { 'doomSource' => 'asked' },
                                                                'breakInCost' => { 'doomSource' => 'broke_in' },
                                                                'earlyCatch' => { 'doomSource' => 'caught' } } } } }
      assert_equal %w[asked broke_in caught], Game.doom_server_only_sources_in(data)
      config = { 'start' => 50, 'max' => 100, 'thresholds' => [], 'serverOnly' => %w[caught],
                 'sources' => { 'caught' => [-10, 3, 'Stopped early'] } }
      state = { 'added' => 0, 'applied' => {}, 'crossed' => [], 'recent' => [] }
      res = DoomModel.apply_source(config, state, 'caught', 1)
      assert_equal 'server', res[:reason]
      assert_empty state['applied']
    end

    test 'early catch: a member beaten without proof is marked, a proved one and an innocent are not' do
      game = create_game
      s, cell = pendant(game)
      unproved = beat(game, s)
      assert_equal true, unproved[:body][:noProof]
      assert_equal true, game.do_deduction_settle!('suspect' => s)[:body][:noProof], 'a repeat settle answers the same'

      game = create_game
      s, cell = pendant(game)
      earn(game, cell, 'breakin', s)
      assert_nil beat(game, s)[:body][:noProof]
      assert_nil beat(game, innocents(game).first)[:body][:noProof]
    end

    test 'early catch: hearsay, talk and mail never prove' do
      %w[heard talk mail].each do |how|
        game = create_game
        s, cell = pendant(game)
        earn(game, cell, how, 's2')
        before = level(game)
        res = beat(game, s)
        assert_nil res[:body][:earlyCatch], how
        assert_equal before, level(game), how
        assert_nil game.deduction_client_case['earlyCaught'], how
      end
    end

    test 'early catch: proof found after the accusation opened does not count' do
      game = create_game
      s, cell = pendant(game)
      game.do_deduction_accuse!('suspect' => s)
      earn(game, cell, 'breakin', s)
      game.test_down << s
      res = game.do_deduction_settle!('suspect' => s)
      assert_nil res[:body][:earlyCatch]
    end

    test 'early catch: a lost fight then a won one drops the threat once' do
      game = create_game
      s, cell = pendant(game)
      earn(game, cell, 'breakin', s)
      before = level(game)
      game.do_deduction_accuse!('suspect' => s)
      lost = game.do_deduction_settle!('suspect' => s, 'lost' => true)
      assert_equal true, lost[:body][:lost]
      assert_nil lost[:body][:earlyCatch]
      res = beat(game, s)
      assert_equal 'Proved and stopped: the tide falls back.', res[:body][:earlyCatch]
      assert_equal before - 10, level(game)
    end

    test 'early catch: an innocent knocked out never drops the threat, whatever is held' do
      game = create_game
      inn = innocents(game).first
      dealt = TopicClues.dealt(game.scenario_data)
      dealt['tiles'][inn].each do |topic, list|
        list.each_index { |i| earn(game, TopicClues.cell_id(inn, topic, i), 'breakin', inn) }
      end
      before = level(game)
      res = beat(game, inn)
      assert_nil res[:body][:earlyCatch]
      assert_equal before, level(game)
    end

    test 'early catch: the accuse answer and the case view change the same way with or without proof' do
      changes = [true, false].map do |proof|
        game = create_game
        s, cell = pendant(game)
        earn(game, cell, proof ? 'breakin' : 'heard', s)
        view = game.deduction_client_case
        body = game.do_deduction_accuse!('suspect' => s)[:body]
        after = game.reload.deduction_client_case
        [body, after.reject { |k, v| view[k] == v }]
      end
      assert_equal changes[0], changes[1]
    end

    test 'no score block: the conclusion ticks nothing and the client may complete the tasks as before' do
      Thread.current[:topic_case_score_render] = scenario(score: false)
      game = create_game
      assert game.complete_task!('v_s1', {}, trusted: false)[:success]
      cultists(game).each { |s| beat(game, s) }
      go_below(game)
      finish(game)
      assert_equal ['v_s1'], ticked(game)
    end

    # --- the end-of-case list (ENDING_BRIEF) ---------------------------------------------------------------------------

    def outcome(game)
      game.topic_case_outcome_for_client
    end

    def row(game, suspect)
      outcome(game).find { |r| r['id'] == suspect }
    end

    # The list's "right" rows are exactly the verdict tasks the finish ticked: it can never disagree with the score.
    def assert_list_agrees(game)
      rows = outcome(game)
      assert_equal SUSPECTS, rows.map { |r| r['id'] }, 'one row per suspect, in suspect order'
      assert_equal (ticked(game) & VERDICTS.values).sort, rows.select { |r| r['mark'] == 'right' }.map { |r| VERDICTS[r['id']] }.sort
      rows.each { |r| assert_equal cultists(game).include?(r['id']), r['inOrder'] }
      rows.each { |r| refute_match(/guilty/i, r['reason']) }
    end

    test 'list: nil before the end (every call made, finale stamped), then every row right on a perfect game' do
      game = create_game
      assert_nil outcome(game), 'a fresh game'
      cultists(game).each { |s| beat(game, s) }
      assert_nil outcome(game), 'every member beaten'
      go_below(game)
      assert_nil outcome(game), 'the finale stamped, not yet concluded'
      finish(game)
      assert_list_agrees(game)
      assert(outcome(game).all? { |r| r['mark'] == 'right' })
      cultists(game).each { |s| assert_equal 'In the Order. Stopped.', row(game, s)['reason'] }
      innocents(game).each { |s| assert_equal 'Not in the Order. Left alone.', row(game, s)['reason'] }
    end

    test 'list: a knocked-out innocent is wrong, and says so' do
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      inn = innocents(game).first
      beat(game, inn)
      go_below(game)
      finish(game)
      assert_list_agrees(game)
      assert_equal({ 'id' => inn, 'inOrder' => false, 'mark' => 'wrong', 'reason' => 'Not in the Order. You knocked them out.' },
                   row(game, inn))
    end

    test 'list: an errand for a member does not count; an errand for an innocent is named and still right' do
      game = create_game
      helped, other = cultists(game)
      inn = innocents(game).first
      game.do_deduction_quest!('suspect' => helped)
      game.do_deduction_quest!('suspect' => inn)
      beat(game, other)
      go_below(game)
      finish(game)
      assert_list_agrees(game)
      assert_equal 'missed', row(game, helped)['mark']
      assert_equal "In the Order. You ran their errand, so this one doesn't count.", row(game, helped)['reason']
      assert_equal 'right', row(game, inn)['mark']
      assert_equal 'Not in the Order. You ran their errand.', row(game, inn)['reason']
    end

    test 'list: a stop on proof says so' do
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      go_below(game)
      finish(game)
      game.send(:deduction_record)['earlyCatches'] = [cultists(game).first]
      assert_equal 'In the Order. Stopped, on proof.', row(game, cultists(game).first)['reason']
      assert_equal 'In the Order. Stopped.', row(game, cultists(game).last)['reason']
    end

    test 'list: nobody stopped: members got away, right calls on innocents earn no points and say why' do
      game = create_game
      go_below(game)
      finish(game)
      assert_list_agrees(game)
      cultists(game).each { |s| assert_equal %w[missed In\ the\ Order.\ Got\ away.], row(game, s).values_at('mark', 'reason') }
      innocents(game).each do |s|
        assert_equal 'unpaid', row(game, s)['mark']
        assert_equal 'Not in the Order. Left alone. Nobody in the Order was stopped.', row(game, s)['reason']
      end
    end

    test 'list: a lost ending pays three calls; the other right calls show as unpaid with the reason' do
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      finish(game) # concluded without going below: lost
      assert_list_agrees(game)
      unpaid = outcome(game).reject { |r| r['mark'] == 'right' }
      assert_equal 2, unpaid.size
      unpaid.each do |r|
        assert_equal 'unpaid', r['mark']
        assert r['reason'].end_with?('A lost ending pays for three right calls at most.'), r['reason']
      end
    end

    test 'list: verdictNoun names the group; a restarted run hides the list again' do
      sc = scenario
      sc['social']['deduction']['verdictNoun'] = { 'guilty' => 'Circle', 'clear' => 'Clear' }
      Thread.current[:topic_case_score_render] = sc
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      go_below(game)
      finish(game)
      assert_equal 'In the Circle. Stopped.', row(game, cultists(game).first)['reason']
      game.player_state[Game::RUN_RESTARTED_KEY] = true
      assert_nil outcome(game), 'a restarted run is not concluded'
    end

    def aims(game)
      game.topic_case_outcome_aims
    end

    # Every point shown on a row, the aims' included.
    def shown_sum(game)
      (outcome(game) + aims(game)).sum { |r| r['points'].to_i }
    end

    test 'list: aim rows carry their own titles, and the rows\' points sum to the score: won, partly wrong, lost' do
      won = create_game
      cultists(won).each { |s| beat(won, s) }
      assert_empty aims(won), 'nothing before the end'
      go_below(won)
      finish(won)
      assert_equal [['aim_all', 'Every cultist', 'right', 15], ['aim_win', 'The night', 'right', 15]],
                   aims(won).map { |a| a.values_at('id', 'title', 'mark', 'points') }
      assert_equal [14] * 5, outcome(won).map { |r| r['points'] }
      assert_equal [100, 100], [shown_sum(won), won.score_for_client.to_i]

      partly = create_game
      beat(partly, cultists(partly).first)
      beat(partly, innocents(partly).first)
      go_below(partly)
      finish(partly)
      assert_equal %w[missed right], aims(partly).map { |a| a['mark'] }
      refute aims(partly).first.key?('points'), 'a row that earned nothing shows no figure'
      assert_equal [57, 57], [shown_sum(partly), partly.score_for_client.to_i]

      lost = create_game
      cultists(lost).each { |s| beat(lost, s) }
      finish(lost)
      assert_equal %w[missed missed], aims(lost).map { |a| a['mark'] }
      assert_equal [42, 42], [shown_sum(lost), lost.score_for_client.to_i]
    end

    def all_reason(beaten: nil, knocked: false, helped: false)
      game = create_game
      mine = cultists(game)
      game.do_deduction_quest!('suspect' => mine.first) if helped
      (beaten || (helped ? mine.drop(1) : mine)).each { |s| beat(game, s) }
      beat(game, innocents(game).first) if knocked
      go_below(game)
      finish(game)
      assert_nil aims(game).last['reason'], 'only the all-cultists row has a reason'
      aims(game).first.values_at('mark', 'reason')
    end

    test 'list: all-cultists reason when someone got away, ahead of the others' do
      assert_equal ['missed', 'Not everyone in the Order was stopped.'], all_reason(beaten: [], knocked: true, helped: true)
    end

    test 'list: all-cultists reason when an innocent was knocked out, ahead of an errand' do
      assert_equal ['missed', 'You knocked out someone outside the Order.'], all_reason(knocked: true, helped: true)
    end

    test 'list: all-cultists reason when a member\'s errand was handed in' do
      assert_equal ['missed', 'You ran an errand for the Order.'], all_reason(helped: true)
    end

    test 'list: no all-cultists reason when the aim is done' do
      assert_equal ['right', nil], all_reason
    end

    test 'list: no figures when a host owns scoring' do
      game = create_game
      cultists(game).each { |s| beat(game, s) }
      go_below(game)
      finish(game)
      game.define_singleton_method(:host_owns_score?) { true }
      assert_equal 2, aims(game).size
      assert((outcome(game) + aims(game)).none? { |r| r.key?('points') })
    end

    test 'lostIfNoneStopped: nobody stopped loses (0), one stopped still wins; off unless set' do
      sc = scenario
      sc['social']['deduction']['topicClues']['score']['lostIfNoneStopped'] = true
      Thread.current[:topic_case_score_render] = sc
      none = create_game
      go_below(none)
      finish(none)
      assert_empty ticked(none)
      assert_equal 0, score(none)
      refute none.send(:topic_case_won?)
      assert_equal ['missed', 'Nobody in the Order was stopped.'], aims(none).last.values_at('mark', 'reason')

      one = create_game
      beat(one, cultists(one).first)
      go_below(one)
      finish(one)
      assert_includes ticked(one), 't_win'
      assert_nil aims(one).last['reason']
    end

    # NG1: noneStoppedGrade changes the grade global only. The score, the won ending and rite_stopped read the grade the
    # mistakes give.
    def none_stopped_scenario(grade: 'grim', lost_if_none: false)
      sc = scenario(cultists: 1)
      acc = sc['social']['deduction']['accusation']
      acc['grades'] = [{ 'id' => 'clean', 'max' => 0 }, { 'id' => 'rough', 'max' => 9 }, { 'id' => 'grim', 'max' => 10 }]
      acc['noneStoppedGrade'] = grade if grade
      acc['finaleGlobals'] = { 'tc_grade' => 'grade', 'tc_none' => 'none_stopped', 'tc_won' => 'rite_stopped' }
      sc['social']['deduction']['topicClues']['score']['wonGrades'] = %w[clean rough]
      sc['social']['deduction']['topicClues']['score']['lostIfNoneStopped'] = true if lost_if_none
      sc['globalVariables'].merge!('tc_grade' => '', 'tc_none' => false, 'tc_won' => false)
      sc
    end

    def none_stopped_run(sc, beat_one: false, flood: false)
      Thread.current[:topic_case_score_render] = sc
      game = create_game
      beat(game, cultists(game).first) if beat_one
      if flood
        game.apply_doom_source!('flood', server: true)
        assert_equal 'tide', game.do_deduction_go_below![:body][:trigger]
      else
        go_below(game)
      end
      finish(game)
      [game.player_state['globalVariables'].slice('tc_grade', 'tc_none', 'tc_won'), score(game), game.send(:topic_case_won?)]
    end

    test 'noneStoppedGrade: nobody stopped changes the grade global and never the score or the won ending' do
      [false, true].each do |lost_if_none|
        with = none_stopped_run(none_stopped_scenario(lost_if_none: lost_if_none))
        without = none_stopped_run(none_stopped_scenario(grade: nil, lost_if_none: lost_if_none))
        assert_equal 'grim', with[0]['tc_grade']
        assert_equal 'rough', without[0]['tc_grade']
        assert_equal true, with[0]['tc_none']
        assert_equal without[1..], with[1..], "lostIfNoneStopped #{lost_if_none}: the same score and ending"
        assert_equal without[0]['tc_won'], with[0]['tc_won'], 'rite_stopped is unchanged'
      end
    end

    test 'noneStoppedGrade: one stopped, nothing changes' do
      with = none_stopped_run(none_stopped_scenario, beat_one: true)
      without = none_stopped_run(none_stopped_scenario(grade: nil), beat_one: true)
      assert_equal without, with
      assert_equal({ 'tc_grade' => 'clean', 'tc_none' => false, 'tc_won' => true }, with[0])
      assert_equal 100, with[1]
    end

    test 'noneStoppedGrade: a finale opened early by a full tide with nobody stopped takes it; the score stays' do
      with = none_stopped_run(none_stopped_scenario, flood: true)
      without = none_stopped_run(none_stopped_scenario(grade: nil), flood: true)
      assert_equal 'grim', with[0]['tc_grade']
      assert_equal true, with[0]['tc_none']
      assert_equal without[1..], with[1..]
    end

    test 'noneStoppedGrade: nobody stopped with no mistakes still takes it' do
      Thread.current[:topic_case_score_render] = none_stopped_scenario
      game = create_game
      assert_equal 'grim', game.send(:deduction_finale_grade, { 'fed' => false, 'mistakes' => 0 })
      assert_equal 'fed', game.send(:deduction_finale_grade, { 'fed' => true, 'mistakes' => 0 })
      Thread.current[:topic_case_score_render] = none_stopped_scenario(grade: nil)
      assert_equal 'clean', create_game.send(:deduction_finale_grade, { 'fed' => false, 'mistakes' => 0 })
    end

    test 'list: no score block, no list' do
      Thread.current[:topic_case_score_render] = scenario(score: false)
      game = create_game
      go_below(game)
      finish(game)
      assert_nil outcome(game)
      assert_empty aims(game)
    end
  end
end
