require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Personal quests slice 5 (plan 1.6, 1.7, 4.6 and 10 row 5): accuse, settle and go below on test_pq_quests, dealt as
# fixture A (ded_pq_vale is the cultist, ded_pq_ross and ded_pq_nkem are innocent).
module BreakEscape
  class DeductionAccuseTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    VALE = 'ded_pq_vale'.freeze
    ROSS = 'ded_pq_ross'.freeze
    NKEM = 'ded_pq_nkem'.freeze
    HANDLER = 'ded_pq_handler'.freeze
    OLD = 10_000 # ms: an accusation older than the 4 s wait

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario(fixture: 'A', mutate: nil)
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      game = Game.new(scenario_data: data)
      game.deal_deduction_case!(seed: nil, fixture: fixture)
      s = game.scenario_data
      mutate&.call(s['social']['deduction'], s)
      s
    end

    def game_for(extra: {}, **opts)
      state = { 'encounteredNPCs' => [VALE, ROSS, NKEM, HANDLER], 'inventory' => [] }.merge(extra)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: scenario(**opts))
    end

    def call(game, route, params = {})
      post public_send("deduction_#{route}_game_url", game), params: params, as: :json
      response.parsed_body
    end

    # The member's KO record, and the accusation pushed back in time so the 4 s wait has passed
    def ko!(game, who)
      game.reload.player_state['npcHostility'] = (game.player_state['npcHostility'] || {}).merge(who => { 'ko' => true })
      game.save!
    end

    def age!(game, who, ms = OLD)
      game.reload
      game.player_state['deduction']['accusations'][who]['at'] -= ms
      game.save!
    end

    def acc(game, who)
      game.reload.player_state.dig('deduction', 'accusations', who)
    end

    def level(game)
      Game.new(scenario_data: game.scenario_data, player_state: game.reload.player_state).doom_level
    end

    def applied(game, source)
      game.reload.player_state.dig('doom', 'applied', source).to_i
    end

    def globals(game)
      game.reload.player_state['globalVariables']
    end

    def accuse_and_ko(game, who, age: true)
      call(game, :accuse, suspect: who)
      ko!(game, who)
      age!(game, who) if age
    end

    test 'the accuse answer is byte-identical for the cultist and an innocent, with no role in it' do
      a = game_for
      b = game_for
      call(a, :accuse, suspect: VALE)
      body_a = response.body
      assert_response :ok
      call(b, :accuse, suspect: ROSS)
      body_b = response.body
      assert_equal body_a, body_b
      assert_equal '{"ok":true}', body_a
      assert_no_match(/outcome|truth|guilty|revealed/, body_a)
      assert_equal 'open', acc(a, VALE)['state']
      assert_equal 'open', acc(b, ROSS)['state']
    end

    test 'the accuse write is the same shape for both roles and writes no global, tide or cell' do
      a = game_for
      b = game_for
      call(a, :accuse, suspect: VALE)
      call(b, :accuse, suspect: ROSS)
      [[a, VALE], [b, ROSS]].each do |game, who|
        state = game.reload.player_state
        assert_equal %w[at state], acc(game, who).keys.sort
        assert_equal [], state.dig('deduction', 'earned')
        assert_equal({}, state.dig('doom', 'applied') || {})
        assert_not globals(game).key?("pq_#{who}_revealed") && globals(game)["pq_#{who}_revealed"] == true
      end
    end

    # A helped reward is a server-run source: only a hand-in applies it, never a browser call (or opening a confirm)
    test 'the browser cannot apply a helped reward to the tide' do
      game = game_for
      before = level(game)
      post doom_add_game_url(game), params: { source: "helped_#{VALE}", n: 1 }, as: :json
      assert_equal false, response.parsed_body['applied']
      assert_equal 'server', response.parsed_body['reason']
      assert_equal before, level(game)
      assert_equal 0, applied(game, "helped_#{VALE}")
    end

    test 'accuse refusals: staff and strangers, a revealed cultist, a settled member, a defeated member, after the finale' do
      game = game_for
      assert_equal({ 'ok' => false, 'reason' => 'not_accusable' }, call(game, :accuse, suspect: HANDLER))
      assert_response :unprocessable_entity
      assert_equal 'not_accusable', call(game, :accuse, suspect: 'nobody')['reason']
      ko!(game, ROSS)
      assert_equal 'defeated', call(game, :accuse, suspect: ROSS)['reason']
      assert_nil acc(game, ROSS)
      revealed = game_for(extra: { 'deduction' => { 'v' => 1, 'earned' => [], 'quests' => [VALE] },
                                   'globalVariables' => { "pq_#{VALE}_revealed" => true } })
      assert_equal 'not_available', call(revealed, :accuse, suspect: VALE)['reason']
      innocent_helped = game_for(extra: { 'deduction' => { 'v' => 1, 'earned' => [], 'quests' => [ROSS] } })
      assert_equal({ 'ok' => true }, call(innocent_helped, :accuse, suspect: ROSS), 'a helped innocent can still be accused')
      sealed = game_for(extra: { 'globalVariables' => { 'pq_seal' => true } })
      call(sealed, :go_below)
      assert_equal 'finale', call(sealed, :accuse, suspect: NKEM)['reason']
    end

    test 'accusing twice keeps one open record' do
      game = game_for
      call(game, :accuse, suspect: ROSS)
      at = acc(game, ROSS)['at']
      assert_equal({ 'ok' => true }, call(game, :accuse, suspect: ROSS))
      assert_equal at, acc(game, ROSS)['at']
      assert_equal [ROSS], game.reload.player_state['deduction']['accusations'].keys
    end

    test 'an accusation closes the member quest for either role' do
      a = game_for
      call(a, :accuse, suspect: VALE)
      call(a, :quest, suspect: VALE)
      assert_equal 'accused', response.parsed_body['error']
      b = game_for
      call(b, :accuse, suspect: ROSS)
      call(b, :quest, suspect: ROSS)
      assert_equal 'accused', response.parsed_body['error']
    end

    test 'settle is refused without an open record, without a KO, and under four seconds' do
      game = game_for
      assert_equal 'no_accusation', call(game, :settle, suspect: VALE)['reason']
      call(game, :accuse, suspect: VALE)
      assert_equal 'not_defeated', call(game, :settle, suspect: VALE)['reason']
      ko!(game, VALE)
      assert_equal 'too_soon', call(game, :settle, suspect: VALE)['reason']
      assert_equal 'open', acc(game, VALE)['state']
      assert_equal 23, level(game), 'nothing applied by the refusals'
      assert_equal 'not_accusable', call(game, :settle, suspect: HANDLER)['reason']
    end

    test 'a KO of a member nobody has met is not claimable, so it never settles' do
      game = game_for(extra: { 'encounteredNPCs' => [] })
      call(game, :accuse, suspect: ROSS)
      ko!(game, ROSS)
      age!(game, ROSS)
      assert_equal 'not_defeated', call(game, :settle, suspect: ROSS)['reason']
    end

    test 'beating the cultist: tide down, all four cells, unmasked, no walk-out' do
      game = game_for
      accuse_and_ko(game, VALE)
      body = call(game, :settle, suspect: VALE)
      assert_response :ok
      assert body['ok'] && body['settled']
      assert_equal 4, body['facts'].size
      assert_equal 23 - 12, level(game)
      assert_equal 1, applied(game, "beat_#{VALE}")
      g = globals(game)
      assert_equal true, g["pq_#{VALE}_beaten"]
      assert_equal true, g["pq_#{VALE}_revealed"]
      assert_nil g["pq_#{VALE}_wronged"]
      assert_equal 'beaten', acc(game, VALE)['result']
      assert_equal 4, (game.reload.player_state['deduction']['earned'] & %w[pq_vale_w pq_vale_o pq_vale_b pq_vale_m]).size
    end

    test 'knocking out an innocent: tide up, four cells, tool lost, wronged' do
      game = game_for(extra: { 'globalVariables' => { "pq_#{ROSS}_tool" => true } })
      accuse_and_ko(game, ROSS)
      body = call(game, :settle, suspect: ROSS)
      assert body['ok'] && body['settled']
      assert_equal 4, body['facts'].size
      assert_equal 23 + 25, level(game)
      assert_equal 1, applied(game, "wronged_#{ROSS}")
      g = globals(game)
      assert_equal true, g["pq_#{ROSS}_wronged"]
      assert_equal false, g["pq_#{ROSS}_tool"]
      assert_not_equal true, g["pq_#{ROSS}_revealed"]
      assert_not_equal true, g['pq_wrong_ko_finale'], 'Q3 default off'
      assert_nil game.reload.player_state['deduction']['finale']
    end

    LOST_NOW = lambda do |d, _s|
      d['stakes']['solvedTaskLost'] = 'verdict'
      d['verdicts']['reveal'] = 'now'
    end

    def task_status(game, id)
      game.reload.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    def solved_id
      scenario.dig('social', 'deduction', 'stakes', 'solvedTask')
    end

    test 'solvedTaskLost "verdict": knocking out an innocent closes the solved task, a cultist leaves it' do
      lost = LOST_NOW
      solved = scenario.dig('social', 'deduction', 'stakes', 'solvedTask')

      innocent = game_for(mutate: lost)
      accuse_and_ko(innocent, ROSS)
      assert_equal [solved], call(innocent, :settle, suspect: ROSS)['skippedTasks']
      assert_equal 'skipped', innocent.reload.player_state.dig('objectivesState', 'tasks', solved, 'status')
      assert_equal [solved], call(innocent, :settle, suspect: ROSS)['skippedTasks'], 'a lost answer asks again'

      cultist = game_for(mutate: lost)
      accuse_and_ko(cultist, VALE)
      assert_nil call(cultist, :settle, suspect: VALE)['skippedTasks']
      assert_not_equal 'skipped', cultist.reload.player_state.dig('objectivesState', 'tasks', solved, 'status')
    end

    test 'solvedTaskLost "verdict" with reveal "end": a wrong knockout leaves the solved task open until the end' do
      game = game_for(mutate: ->(d, _s) { d['stakes']['solvedTaskLost'] = 'verdict' })
      accuse_and_ko(game, ROSS)
      assert_nil call(game, :settle, suspect: ROSS)['skippedTasks']
      assert_not_equal 'skipped', task_status(game, solved_id)
    end

    test 'the settle on a case read closes the solved task too' do
      game = game_for(mutate: LOST_NOW)
      accuse_and_ko(game, ROSS)
      get scenario_game_url(game), as: :json
      assert_response :ok
      assert_equal 'settled', acc(game, ROSS)['state']
      assert_equal 'skipped', task_status(game, solved_id)
    end

    test 'go below, every cultist beaten and no innocent touched: the solved task completes once' do
      game = game_for
      accuse_and_ko(game, VALE)
      call(game, :settle, suspect: VALE)
      call(game, :report_in)
      body = call(game, :go_below)
      assert_equal 'all_revealed', body['trigger']
      assert_equal [solved_id], body['completedTasks']
      assert_nil body['skippedTasks']
      assert_not_includes Array(body['serverCompletedTasks']), solved_id, 'the runtime shows it after the opening'
      assert_equal 'completed', task_status(game, solved_id)
      done = game.reload.tasks_completed
      again = call(game, :go_below)
      assert_equal [solved_id], again['completedTasks'], 'a repeat answers what happened'
      assert_nil again['skippedTasks']
      assert_equal done, game.reload.tasks_completed, 'and completes nothing more'
    end

    test 'go below after one wrong knockout: the solved task is skipped' do
      game = game_for
      accuse_and_ko(game, VALE)
      call(game, :settle, suspect: VALE)
      accuse_and_ko(game, ROSS)
      call(game, :settle, suspect: ROSS)
      assert_not_equal 'skipped', task_status(game, solved_id), 'reveal "end": the settle leaves it'
      call(game, :report_in)
      body = call(game, :go_below)
      assert_equal [solved_id], body['skippedTasks']
      assert_nil body['completedTasks']
      assert_equal 'skipped', task_status(game, solved_id)
      assert_equal [solved_id], call(game, :go_below)['skippedTasks']
    end

    test 'go below with a cultist still standing, or handed in rather than beaten: the solved task is skipped' do
      seal = game_for(extra: { 'globalVariables' => { 'pq_seal' => true } })
      assert_equal [solved_id], call(seal, :go_below)['skippedTasks']
      assert_equal 'skipped', task_status(seal, solved_id)

      handed = game_for(extra: { 'deduction' => { 'v' => 1, 'earned' => [], 'quests' => [VALE] },
                                 'globalVariables' => { "pq_#{VALE}_revealed" => true } })
      call(handed, :report_in)
      body = call(handed, :go_below)
      assert_equal 'all_revealed', body['trigger']
      assert_equal [solved_id], body['skippedTasks']
    end

    test 'go below while an innocent knockout has not settled yet: it counts as wronged for the solved task' do
      game = game_for
      accuse_and_ko(game, VALE)
      call(game, :settle, suspect: VALE)
      accuse_and_ko(game, ROSS, age: false)
      call(game, :report_in)
      body = call(game, :go_below)
      assert_equal %w[settled wronged], acc(game, ROSS).values_at('state', 'result'), 'go below settles every member who is down'
      assert_equal [solved_id], body['skippedTasks']
      assert_equal 'skipped', task_status(game, solved_id)
    end

    test 'a repeat settle applies nothing more and answers the same effects' do
      game = game_for
      accuse_and_ko(game, ROSS)
      first = call(game, :settle, suspect: ROSS)
      lvl = level(game)
      again = call(game, :settle, suspect: ROSS)
      assert_equal first['facts'], again['facts']
      assert_equal lvl, level(game)
      assert_equal 1, applied(game, "wronged_#{ROSS}")
    end

    test 'two settles at once apply once: the second instance finds the state moved' do
      game = game_for
      accuse_and_ko(game, ROSS)
      one = Game.find(game.id)
      two = Game.find(game.id)
      one.with_lock { one.do_deduction_settle!('suspect' => ROSS) }
      result = two.with_lock { two.do_deduction_settle!('suspect' => ROSS) }
      assert_equal :ok, result[:status]
      assert_equal 1, applied(game, "wronged_#{ROSS}")
      assert_equal 23 + 25, level(game)
    end

    test 'a settle racing a lost call applies once, whichever arrives first' do
      first_ko = game_for
      accuse_and_ko(first_ko, ROSS)
      a = Game.find(first_ko.id)
      b = Game.find(first_ko.id)
      a.with_lock { a.do_deduction_settle!('suspect' => ROSS) }
      lost = b.with_lock { b.do_deduction_settle!('suspect' => ROSS, 'lost' => true) }
      assert_equal :ok, lost[:status] # the settled answer, not a second write
      assert_equal 0, applied(first_ko, 'lost_fight')
      assert_equal 23 + 25, level(first_ko)

      lost_first = game_for
      call(lost_first, :accuse, suspect: ROSS)
      a = Game.find(lost_first.id)
      b = Game.find(lost_first.id)
      a.with_lock { a.do_deduction_settle!('suspect' => ROSS, 'lost' => true) }
      ko!(lost_first, ROSS)
      age!(lost_first, ROSS)
      # The member's KO landed after the `lost`: he is beaten all the same, and the +5 stands beside the +25
      late = b.with_lock { b.do_deduction_settle!('suspect' => ROSS) }
      assert_equal :ok, late[:status]
      assert late[:body][:settled]
      assert_equal 'settled', acc(lost_first, ROSS)['state']
      assert_equal 1, applied(lost_first, 'lost_fight')
      assert_equal 1, applied(lost_first, "wronged_#{ROSS}")
      assert_equal 23 + 5 + 25, level(lost_first)
    end

    test 'lost, then the member KO arrives: the next case read settles him; a cultist is unmasked' do
      innocent = game_for
      call(innocent, :accuse, suspect: ROSS)
      call(innocent, :settle, suspect: ROSS, lost: true)
      ko!(innocent, ROSS)
      age!(innocent, ROSS)
      get scenario_game_url(innocent), as: :json
      assert_response :ok
      assert_equal 'settled', acc(innocent, ROSS)['state']
      assert_equal true, globals(innocent)["pq_#{ROSS}_wronged"]

      cultist = game_for
      call(cultist, :accuse, suspect: VALE)
      call(cultist, :settle, suspect: VALE, lost: true)
      ko!(cultist, VALE)
      age!(cultist, VALE)
      body = call(cultist, :settle, suspect: VALE)
      assert body['ok'] && body['settled']
      assert_equal true, globals(cultist)["pq_#{VALE}_revealed"]
      assert_equal true, globals(cultist)["pq_#{VALE}_beaten"]
    end

    # B2: pq_<s>_lost only records the loss for the ink; the accusation stays lost and still settles on a later KO
    test 'a lost fight writes pq_lost and nothing else changes: the accusation stays lost and a later KO settle clears it' do
      game = game_for
      call(game, :accuse, suspect: VALE)
      body = call(game, :settle, suspect: VALE, lost: true)
      assert body['ok'] && body['lost']
      assert_equal true, globals(game)["pq_#{VALE}_lost"]
      assert_equal 'lost', acc(game, VALE)['state']
      assert_nil globals(game)["pq_#{VALE}_revealed"]
      assert_nil globals(game)["pq_#{VALE}_helped"], 'an accusation is never a hand-in'
      assert_equal [], game.reload.player_state['deduction']['earned']
      ko!(game, VALE)
      age!(game, VALE)
      settled = call(game, :settle, suspect: VALE)
      assert settled['ok'] && settled['settled']
      assert_equal true, globals(game)["pq_#{VALE}_revealed"]
      assert_nil globals(game)["pq_#{VALE}_helped"], 'revealed on a settle, still not helped'
      assert_equal false, globals(game)["pq_#{VALE}_lost"], 'the settle clears it in the same save'
      assert_equal 1, %w[lost beaten wronged].count { |k| globals(game)["pq_#{VALE}_#{k}"] == true }, 'one outcome'
    end

    test 'a settle without a lost fight writes no pq_lost' do
      game = game_for
      accuse_and_ko(game, ROSS)
      call(game, :settle, suspect: ROSS)
      assert_nil globals(game)["pq_#{ROSS}_lost"]
    end

    test 'a lost call after the member is already beaten and settled changes nothing' do
      game = game_for
      accuse_and_ko(game, ROSS)
      call(game, :settle, suspect: ROSS)
      lvl = level(game)
      assert call(game, :settle, suspect: ROSS, lost: true)['settled']
      assert_equal lvl, level(game)
    end

    test 'lost fights mint at most three effect tokens per member' do
      game = game_for
      6.times do
        call(game, :accuse, suspect: ROSS)
        call(game, :settle, suspect: ROSS, lost: true)
      end
      tokens = game.reload.player_state.dig('deduction', 'effects').to_a.map { |e| e['token'] }.grep(/\Al:#{ROSS}:/).uniq
      assert_operator tokens.size, :<=, 3
    end

    test 'lost fight: +5, no cell, no tool, the member can be accused again' do
      game = game_for
      call(game, :accuse, suspect: ROSS)
      body = call(game, :settle, suspect: ROSS, lost: true)
      assert body['ok'] && body['lost']
      assert_equal 23 + 5, level(game)
      assert_equal 'lost', acc(game, ROSS)['state']
      assert_equal [], game.reload.player_state['deduction']['earned']
      assert_nil globals(game)["pq_#{ROSS}_wronged"]
      assert_equal({ 'ok' => true }, call(game, :accuse, suspect: ROSS))
      assert_equal 'open', acc(game, ROSS)['state']
    end

    test 'lost is refused while the member is defeated, and the +25 still lands' do
      game = game_for
      accuse_and_ko(game, ROSS, age: false)
      assert_equal 'too_soon', call(game, :settle, suspect: ROSS, lost: true)['reason']
      assert_equal 23, level(game)
      assert_equal 'open', acc(game, ROSS)['state']
      age!(game, ROSS)
      body = call(game, :settle, suspect: ROSS, lost: true)
      assert body['settled']
      assert_not body['lost']
      assert_equal 23 + 25, level(game)
      assert_equal 0, applied(game, 'lost_fight')
    end

    test 'sim: accuse and lose ten times, the tide stops at +15 and nothing is gained' do
      game = game_for
      10.times do
        call(game, :accuse, suspect: ROSS)
        call(game, :settle, suspect: ROSS, lost: true)
      end
      assert_equal 23 + 15, level(game)
      assert_equal [], game.reload.player_state['deduction']['earned']
      assert_equal 'lost', acc(game, ROSS)['state']
    end

    test 'the settle on a case read: a lost call still lands, as pending effects' do
      game = game_for
      accuse_and_ko(game, ROSS)
      get scenario_game_url(game), as: :json
      assert_response :ok
      assert_equal 'settled', acc(game, ROSS)['state']
      assert_equal 23 + 25, level(game)
      assert response.parsed_body['deductionCase']['accused'].include?(ROSS)
      assert_not_includes response.body, '"result"'
      get scenario_game_url(game), as: :json
      assert_equal 1, applied(game, "wronged_#{ROSS}")
      too_soon = game_for
      accuse_and_ko(too_soon, ROSS, age: false)
      get scenario_game_url(too_soon), as: :json
      assert_equal 'open', acc(too_soon, ROSS)['state']
    end

    test 'the old verdict, close, retry, favour and finish routes are refused with one body, for either role' do
      bodies = []
      [VALE, ROSS].each do |who|
        game = game_for(extra: { 'inventory' => [] })
        [[:verdict, { suspect: who, value: 'guilty', kind: 'accuse' }], [:close, { verdicts: [{ suspect: who, value: 'guilty' }] }],
         [:retry, { choice: 'retry' }], [:favour, { suspect: who }], [:finish, { endingConfirmed: true }]].each do |route, params|
          call(game, route, params)
          assert_response :unprocessable_entity, route.to_s
          bodies << [route, response.body]
        end
        assert_nil game.reload.player_state.dig('deduction', 'verdicts'), 'no verdict recorded'
      end
      bodies.group_by(&:first).each_value do |pair|
        assert_equal 1, pair.map(&:last).uniq.size, 'the same bytes for both roles'
      end
      bodies.each { |(_, body)| assert_equal '{"ok":false,"reason":"not_available"}', body }
    end

    test 'go below is refused with no trigger true, and the refusal names no role' do
      game = game_for
      body = call(game, :go_below)
      assert_response :unprocessable_entity
      assert_equal({ 'ok' => false, 'reason' => 'no_trigger' }, body)
      assert_nil game.reload.player_state.dig('deduction', 'finale')
    end

    test 'go below on the seal freezes the case: stamp, unlock, open accusation closed, every route refused' do
      game = game_for(extra: { 'globalVariables' => { 'pq_seal' => true } })
      call(game, :accuse, suspect: NKEM)
      body = call(game, :go_below)
      assert_response :ok
      assert_equal({ 'ok' => true, 'finale' => true, 'trigger' => 'seal' }, body.slice('ok', 'finale', 'trigger'))
      state = game.reload.player_state
      assert_equal 'closed', acc(game, NKEM)['state']
      assert_includes state['unlockedRooms'], 'pq_archive'
      assert_equal true, globals(game)['pq_finale']
      assert_equal 'finale', call(game, :accuse, suspect: ROSS)['reason']
      assert_equal 'finale', call(game, :settle, suspect: NKEM)['reason']
      assert_equal 'finale', call(game, :quest, suspect: ROSS)['error']
      assert_equal 'ok', 'ok' # reached
      again = call(game, :go_below)
      assert_equal 'seal', again['trigger'], 'one-way and repeatable'
      assert_equal true, call(game, :go_below)['finale']
    end

    test 'go below triggers: last bell, tide at 100, every cultist revealed, and the optional wrong KO' do
      bell = game_for(extra: { 'globalVariables' => { 'pq_last_bell' => true } })
      assert_equal 'last_bell', call(bell, :go_below)['trigger']

      tide = game_for
      tide.reload.player_state['doom']['added'] = 100
      tide.save!
      assert_equal 'tide', call(tide, :go_below)['trigger']

      revealed = game_for(extra: { 'deduction' => { 'v' => 1, 'earned' => [], 'quests' => [VALE] },
                                   'globalVariables' => { "pq_#{VALE}_revealed" => true } })
      assert_equal 'no_trigger', call(revealed, :go_below)['reason'], 'all revealed counts only once the player reports in'
      assert_equal true, call(revealed, :report_in)['ok']
      assert_equal 'all_revealed', call(revealed, :go_below)['trigger']

      beaten = game_for
      accuse_and_ko(beaten, VALE)
      call(beaten, :settle, suspect: VALE)
      call(beaten, :report_in)
      assert_equal 'all_revealed', call(beaten, :go_below)['trigger']
    end

    test 'once the tide has reached the rite mark, go below stays open when the tide falls again' do
      game = game_for
      game.reload.player_state['doom']['added'] = 70 # the case itself starts it at 23
      game.save!
      assert_equal 'no_trigger', call(game, :go_below)['reason'], 'below the mark and never crossed'
      [ROSS, VALE].each do |who| # the innocent takes the tide over the mark, then the cultist brings it back down
        accuse_and_ko(game, who)
        call(game, :settle, suspect: who)
      end
      assert_includes game.reload.player_state.dig('doom', 'crossed'), 'rite'
      assert_operator level(game), :<, 100
      body = call(game, :go_below)
      assert_response :ok
      assert_equal 'tide', body['trigger']
    end

    test 'another crossed mark does not open go below, and Start over closes it again' do
      game = game_for
      game.reload.player_state['doom'].merge!('added' => 60, 'crossed' => %w[restless])
      game.save!
      assert_equal 'no_trigger', call(game, :go_below)['reason']
      game.reload.player_state['doom']['crossed'] = ['rite']
      game.save!
      game.reset_player_state!
      assert_equal 'no_trigger', call(game, :go_below)['reason']
    end

    test 'Q3: one wrong KO starts the finale only when wrongKoTriggersFinale is on' do
      off = game_for
      accuse_and_ko(off, ROSS)
      call(off, :settle, suspect: ROSS)
      assert_equal 'no_trigger', call(off, :go_below)['reason']

      on = game_for(mutate: ->(ded, _s) { ded['accusation']['wrongKoTriggersFinale'] = true })
      accuse_and_ko(on, ROSS)
      call(on, :settle, suspect: ROSS)
      assert_equal true, globals(on)['pq_wrong_ko_finale']
      assert_equal 23 + 25, level(on), 'the tide cost is the same either way'
      assert_equal 'wrong_ko', call(on, :go_below)['trigger']

      beat_on = game_for(mutate: ->(ded, _s) { ded['accusation']['wrongKoTriggersFinale'] = true })
      accuse_and_ko(beat_on, VALE)
      call(beat_on, :settle, suspect: VALE)
      assert_not_equal true, globals(beat_on)['pq_wrong_ko_finale'], 'beating a cultist is no wrong KO'
    end

    test 'the client case view lists accused members and the finale only, no state or result' do
      game = game_for
      accuse_and_ko(game, VALE)
      call(game, :settle, suspect: VALE)
      view = game.reload.deduction_client_case
      assert_equal [VALE], view['accused']
      assert_equal false, view['finale']
      assert_not_includes view.to_json, 'beaten'
    end
  end
end
