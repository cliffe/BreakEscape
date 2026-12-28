require 'test_helper'
require 'minitest/mock'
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
         win c_pull_out a_key_sighted].each { |n| assert_includes names, n }
      assert_equal %w[case_task solve_it], game.player_state['serverCompletedOnly']
      assert game.server_owned_global_name?('deduction_wrong_calls')
      assert game.gate_splits?('playerMayPassIf' => 'deduction_wrong_calls')
    end

    # X3 R4-1: run_deduction_actions! reads a grant_facts `facts` through fact_ids, so a string or object earns its cell
    [['a string', 'c_a_means'], ['an object', { 'c_a_means' => true }], ['an array', ['c_a_means']]].each do |label, facts|
      test "run_deduction_actions! earns the cell of #{label} facts on a grant_facts" do
        game = create(case_scenario)
        effects = game.send(:run_deduction_actions!, [{ 'type' => 'grant_facts', 'facts' => facts }], 'test')
        assert_includes game.player_state.dig('deduction', 'earned'), 'c_a_means'
        assert_equal ['c_a_means'], effects.first['actions'].first['entries'].keys
      end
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

    test 'the public view carries countsView and the summary nudge, and none when the case sets neither' do
      s = case_scenario
      s['social']['deduction'].merge!('countsView' => 'grid', 'nudge' => 'summary')
      view = create(s).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_equal 'grid', view['countsView']
      assert_equal 'summary', view['nudge']
      plain = create(case_scenario).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_not plain.key?('countsView')
    end

    test 'the public view carries the casebook witnesses when set, and omits them otherwise' do
      s = case_scenario
      s['social']['deduction']['witnesses'] = ['witness_npc']
      game = create(s)
      assert_equal ['witness_npc'], game.send(:deduction_public_view, game.deduction_config)['witnesses']
      plain = create(case_scenario).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_not plain.key?('witnesses')
    end

    test 'the public view carries verdictBeat when set, and omits it otherwise' do
      s = case_scenario
      s['social']['deduction']['verdictBeat'] = 'ink'
      game = create(s)
      assert_equal 'ink', game.send(:deduction_public_view, game.deduction_config)['verdictBeat']
      plain = create(case_scenario).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_not plain.key?('verdictBeat')
    end

    test 'the public view carries showMarked (boolean, "key" or condition string, even false) and omits it when absent' do
      [false, true, 'key', 'globalVars.lodge_hint_taken === true'].each do |v|
        s = case_scenario
        s['social']['deduction']['showMarked'] = v
        game = create(s)
        view = game.send(:deduction_public_view, game.deduction_config)
        assert view.key?('showMarked'), "showMarked #{v.inspect} must reach the client"
        assert_equal v, view['showMarked']
      end
      plain = create(case_scenario).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_not plain.key?('showMarked')
    end

    # Icon board (plan 2.4): boardView and countTip describe how the client draws clues it already sees, so they join
    # PUBLIC_KEYS; clues, slots and profiles pass whole, so icon and short ride along. Sources stay withheld.
    test 'the public view carries boardView and countTip (even false and text) and omits them when absent' do
      [['icons', true], ['text', false]].each do |view_name, tip|
        s = case_scenario
        s['social']['deduction'].merge!('boardView' => view_name, 'countTip' => tip)
        game = create(s)
        view = game.send(:deduction_public_view, game.deduction_config)
        assert_equal view_name, view['boardView']
        assert view.key?('countTip'), 'countTip false must reach the client'
        assert_equal tip, view['countTip']
      end
      plain = create(case_scenario).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_not plain.key?('boardView')
      assert_not plain.key?('countTip')
      assert_includes DeductionCase::PUBLIC_KEYS, 'boardView'
      assert_includes DeductionCase::PUBLIC_KEYS, 'countTip'
    end

    # Board skin (m08 E2): a colour choice for the client, so it joins PUBLIC_KEYS like boardView.
    test 'the public view carries skin when set and omits it when absent' do
      s = case_scenario
      s['social']['deduction']['skin'] = 'safetynet'
      view = create(s).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_equal 'safetynet', view['skin']
      plain = create(case_scenario).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_not plain.key?('skin')
    end

    # Debrief hold (m08 "Not yet"): the client reads it to keep the board from launching on idle.
    test 'the public view carries holdDebriefUntil when set and omits it when absent' do
      s = case_scenario
      s['social']['deduction']['holdDebriefUntil'] = ['fate_decided']
      view = create(s).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_equal ['fate_decided'], view['holdDebriefUntil']
      plain = create(case_scenario).then { |g| g.send(:deduction_public_view, g.deduction_config) }
      assert_not plain.key?('holdDebriefUntil')
    end

    test 'icon, short and the new nudge value ride along in the public view, and the sources stay withheld' do
      s = case_scenario
      d = s['social']['deduction']
      d['nudge'] = 'afterTip'
      d['boardView'] = 'icons'
      d['clues']['clue_motive'].merge!('icon' => 'keypad', 'short' => 'Motive')
      d['slots'][0].merge!('icon' => 'slot-where', 'short' => 'Where')
      d['profiles'][0]['icon'] = 'sigil'
      d['stakes']['onRightGuilty'] << { 'type' => 'set_global', 'key' => 'leak_probe_onRight', 'value' => true }
      game = create(s)
      view = game.send(:deduction_public_view, game.deduction_config)
      assert_equal 'afterTip', view['nudge']
      assert_equal %w[keypad Motive], view['clues']['clue_motive'].values_at('icon', 'short')
      assert_equal %w[slot-where Where], view['slots'][0].values_at('icon', 'short')
      assert_equal 'sigil', view['profiles'][0]['icon']
      # what stays on the server is still on the server
      %w[solution onEarn onClose escalation allowEarly favourGrants].each { |k| assert_not view.key?(k), "#{k} must stay server-side" }
      assert_not view['stakes'].key?('onRightGuilty')
      assert_not view['stakes'].key?('twistNote')
      json = view.to_json
      %w[leak_probe_onRight a_key_sighted closed_x].each { |probe| assert_not_includes json, probe }
      # the client case (the answer view) carries the stamp map, and nothing else new
      assert_equal %w[closed deduced disclosed earned fadedEarned favours finished outcomes retry verdicts],
                   game.deduction_client_case.keys.sort
    end

    test 'doom sources are not in the doom public view the board draws its tide chip from' do
      cfg = { 'label' => 'Tide', 'max' => 100, 'start' => 10,
              'sources' => { 'wrong_call' => { 'amount' => 27, 'reason' => 'secret source' } },
              'thresholds' => [{ 'id' => 't1', 'at' => 50, 'label' => 'High', 'actions' => [{ 'type' => 'set_global', 'key' => 'x', 'value' => true }] }] }
      view = BreakEscape::Game.doom_public_view(cfg)
      assert_not view.key?('sources')
      assert_not_includes view.to_json, 'secret source'
      assert_not view['thresholds'].first.key?('actions')
    end

    test "a mission's own words for the rite screen reach the page, and only when it has some" do
      cfg = { 'label' => 'The Storm', 'max' => 100, 'riteStrings' => { 'tide' => 'The storm: <readout>' } }
      assert_equal({ 'tide' => 'The storm: <readout>' }, BreakEscape::Game.doom_public_view(cfg)['riteStrings'])
      assert_not BreakEscape::Game.doom_public_view(cfg.except('riteStrings')).key?('riteStrings')
    end

    # Guard: every social.deduction key the schema allows is either sent to the browser (PUBLIC_KEYS, or a
    # nested whitelist) or named here as server-only with its reason. A new key that is neither fails this
    # test, so a client-read key cannot be silently dropped (showMarked, verdictBeat).
    SERVER_ONLY_DEDUCTION_KEYS = {
      'solution' => 'the answer key; sending it would give the case away',
      'onEarn' => 'set_global actions the server runs when a cell is earned; never read by the client',
      'favourGrants' => 'server-side rule for what a favour pays; the client only sees the favour shape',
      'allowEarly' => 'validator-only authoring list (needs a _why note); the client reads earlyCollapse instead',
      'roleSets' => 'a dealt case: cells, templates, fixtures and the dealt record (roles, marks, seed); the deal itself',
      'accusation' => 'personal quests S5: fight rules (wrong-KO finale, fight wait, onLost actions, finale room); the server settles fights'
    }.freeze
    NESTED_PUBLIC_DEDUCTION_KEYS = {
      'stakes' => 'sent through PUBLIC_STAKES_KEYS (secret outcome actions withheld)',
      'favours' => 'sent through PUBLIC_FAVOUR_KEYS (reward and backfire withheld)',
      'quests' => 'sent through PUBLIC_QUEST_KEYS (steps, cells, reward, onReveal and countsToGate withheld)',
      'debrief' => 'sent through PUBLIC_DEBRIEF_KEYS (secret debrief lines withheld)',
      'topicClues' => 'rebuilt fresh by topic_clues_public_view (texts, readers, the deal and answers withheld)'
    }.freeze

    test 'every schema social.deduction key is public, nested-public or explicitly server-only' do
      schema = JSON.parse(File.read(BreakEscape::Engine.root.join('scripts', 'scenario-schema.json')))
      keys = schema.dig('definitions', 'socialDeduction', 'properties').keys
      assert_operator keys.size, :>, 20
      classified = DeductionCase::PUBLIC_KEYS + NESTED_PUBLIC_DEDUCTION_KEYS.keys + SERVER_ONLY_DEDUCTION_KEYS.keys
      assert_equal [], keys - classified, 'schema keys neither in PUBLIC_KEYS nor on the server-only list'
      assert_equal [], classified - keys, 'listed keys that are not in the schema'
      assert_equal [], DeductionCase::PUBLIC_KEYS & SERVER_ONLY_DEDUCTION_KEYS.keys
    end

    test 'the public view keeps the authored Finish lines and still withholds the secret debrief keys' do
      s = case_scenario
      s['social']['deduction']['debrief'].merge!('finishGoesOnLine' => 'Goes on line.', 'finishEndsLine' => 'Ends line.',
                                                 'closingLine' => 'Secret closing.')
      s['social']['deduction']['stakes']['twistNote'] = 'secret twist'
      game = create(s)
      view = game.send(:deduction_public_view, game.deduction_config)
      assert_equal 'Goes on line.', view.dig('debrief', 'finishGoesOnLine')
      assert_equal 'Ends line.', view.dig('debrief', 'finishEndsLine')
      assert_equal 'Debrief', view.dig('debrief', 'heading')
      %w[notes closingLine].each { |k| assert_not view['debrief'].key?(k), "debrief.#{k} must stay server-side" }
      assert_not view['stakes'].key?('twistNote')
      assert_not_includes view.to_json, 'Secret closing.'
    end

    # ---- EH1 "gone quiet": deduction_quiet_cells and the case view's `quiet` key ----
    def quiet_game(globals = {}, earned = [], mutate = nil)
      sc = case_scenario
      mutate&.call(sc['social']['intelFacts'])
      game = create(sc)
      game.player_state['globalVariables'] = (game.player_state['globalVariables'] || {}).merge(globals)
      game.player_state['deduction'] = (game.player_state['deduction'] || {}).merge('earned' => earned) if earned.any?
      game
    end

    test 'quiet cells: none closed lists nothing and the case view leaves the key out' do
      game = quiet_game
      assert_equal [], game.send(:deduction_quiet_cells)
      assert_not game.send(:deduction_client_case).key?('quiet')
    end

    test 'quiet cells: a closed route lists its cell; the case view carries the sorted ids and nothing else about it' do
      game = quiet_game({ 'gate_closed' => true })
      assert_equal ['c_b_closed'], game.send(:deduction_quiet_cells)
      assert_equal ['c_b_closed'], game.send(:deduction_client_case)['quiet']
      # its only route is closed, so the cell is also listed `closed` (the casebook shows it as out of reach)
      assert_equal({ status: :ok, body: { quiet: ['c_b_closed'], closed: ['c_b_closed'], case: game.send(:deduction_client_case) } }, game.do_deduction_reach!({ 'quiet' => ['x'] }))
      assert_equal ['c_b_closed'], game.send(:deduction_client_case)['closedCells']
    end

    test 'quiet cells: Cold rearm (the global back to false) drops the cell' do
      game = quiet_game({ 'gate_closed' => true })
      assert_equal ['c_b_closed'], game.send(:deduction_quiet_cells)
      game.player_state['globalVariables']['gate_closed'] = false
      assert_equal [], game.send(:deduction_quiet_cells)
    end

    test 'quiet cells: a held cell and a faded cell are never listed' do
      assert_equal [], quiet_game({ 'gate_closed' => true }, ['c_b_closed']).send(:deduction_quiet_cells)
      assert_equal [], quiet_game({ 'gate_closed' => true, 'deduction_faded_c_b_closed' => true }).send(:deduction_quiet_cells)
    end

    test 'quiet cells: only a strictly true global closes (a string, a number or a truthy value does not)' do
      ['true', 1, 'yes', {}].each do |v|
        assert_equal [], quiet_game({ 'gate_closed' => v }).send(:deduction_quiet_cells), v.inspect
      end
    end

    # A real-path wrong naming (slice K): wrongNameClosesTalk, a wrong_guilty verdict on the witness, and the grade told or not.
    def named_wrong_game(disclosed:, reveal: 'end', mutate: nil)
      sc = case_scenario
      sc['social']['deduction']['stakes']['wrongNameClosesTalk'] = true
      sc['social']['deduction']['verdicts']['reveal'] = reveal
      mutate&.call(sc['social']['intelFacts'])
      game = create(sc)
      game.player_state['deduction'] = (game.player_state['deduction'] || {}).merge(
        'verdicts' => { 'witness' => { 'value' => 'guilty', 'outcome' => 'wrong_guilty' } }, 'disclosed' => disclosed
      )
      game
    end

    test 'quiet cells: a hidden wrong_guilty grade is never an oracle; once disclosed the npc route closes the cell' do
      hidden = named_wrong_game(disclosed: false)
      assert_equal [], hidden.send(:deduction_quiet_cells), 'the grade is not told yet'
      assert_equal [], hidden.send(:deduction_closed_cells)
      assert_not hidden.send(:deduction_client_case).key?('quiet')
      told = named_wrong_game(disclosed: true)
      # c_b_closed's only route is also an npc route on the witness, so both cells are shut
      assert_equal %w[c_a_said c_b_closed], told.send(:deduction_quiet_cells)
      assert_equal %w[c_a_said c_b_closed], told.send(:deduction_closed_cells), 'their only routes are the closed npc one'
      assert_equal %w[c_a_said c_b_closed], told.send(:deduction_client_case)['closedCells']
      assert_equal %w[c_a_said c_b_closed], named_wrong_game(disclosed: false, reveal: 'now').send(:deduction_quiet_cells), 'reveal now tells the grade at once'
    end

    test 'quiet cells: without wrongNameClosesTalk a wrong naming closes nothing' do
      game = named_wrong_game(disclosed: true)
      game.scenario_data['social']['deduction']['stakes'].delete('wrongNameClosesTalk')
      assert_equal [], game.send(:deduction_quiet_cells)
    end

    test 'quiet cells: a cell with one closed route and one open route is quiet but not closed' do
      mutate = ->(facts) { facts['c_a_said']['deduction']['routes'] << { 'via' => 'object', 'id' => 'desk', 'place' => 'the desk' } }
      game = named_wrong_game(disclosed: true, mutate: mutate)
      assert_equal %w[c_a_said c_b_closed], game.send(:deduction_quiet_cells)
      assert_equal %w[c_b_closed], game.send(:deduction_closed_cells), 'c_a_said still has its desk route'
      assert_equal %w[c_b_closed], game.send(:deduction_client_case)['closedCells']
    end

    # The closed-way text: a route's `closedText` reaches the case view's `quietText` only while that route is closed.
    def closed_text_game(closed_texts, open_text: 'Open route words.', globals: { 'gate_closed' => true })
      mutate = lambda do |facts|
        routes = closed_texts.map { |t| { 'via' => 'npc', 'id' => 'witness', 'closedBy' => 'gate_closed', 'closedText' => t } }
        routes << { 'via' => 'object', 'id' => 'desk', 'place' => 'the desk', 'closedText' => open_text } if open_text
        facts['c_b_closed']['deduction']['routes'] = routes
      end
      quiet_game(globals, [], mutate)
    end

    test 'quiet text: the closed route text is sent for a quiet cell that still has an open route' do
      game = closed_text_game(['The witness stopped talking.'])
      view = game.send(:deduction_client_case)
      assert_equal({ 'c_b_closed' => 'The witness stopped talking.' }, view['quietText'])
      assert_equal ['c_b_closed'], view['quiet']
      assert_not view.key?('closedCells')
      assert_equal view, game.do_deduction_reach!({})[:body][:case]
    end

    test 'quiet text: an open route text is never in the case view, and nothing is sent while all routes are open' do
      assert_not_includes closed_text_game(['The witness stopped talking.']).send(:deduction_client_case).to_json, 'Open route words.'
      untouched = closed_text_game(['The witness stopped talking.'], globals: {}).send(:deduction_client_case)
      assert_not untouched.key?('quietText')
      assert_not_includes untouched.to_json, 'The witness stopped talking.'
      assert_not_includes untouched.to_json, 'Open route words.'
    end

    test 'quiet text: a cell with every route closed sends no text' do
      view = closed_text_game(['The witness stopped talking.'], open_text: nil).send(:deduction_client_case)
      assert_equal ['c_b_closed'], view['closedCells']
      assert_not view.key?('quietText')
      assert_not_includes view.to_json, 'The witness stopped talking.'
    end

    test 'quiet text: a malformed closedText is ignored, a 120 character one is kept' do
      [7, '', '  ', 'x' * 121, nil, ['A list.']].each do |bad|
        view = closed_text_game([bad]).send(:deduction_client_case)
        assert_equal ['c_b_closed'], view['quiet'], bad.inspect
        assert_not view.key?('quietText'), bad.inspect
      end
      assert_equal({ 'c_b_closed' => 'x' * 120 }, closed_text_game([" #{'x' * 120} "]).send(:deduction_client_case)['quietText'])
    end

    test 'quiet text: repeats are dropped and at most two lines are joined, in route order' do
      view = closed_text_game(['Second word.', 'Second word.', 'First word.', 'Third word.']).send(:deduction_client_case)
      assert_equal({ 'c_b_closed' => 'Second word. First word.' }, view['quietText'])
    end

    test 'quiet text: texts that differ only in the name become one sentence, any follow-on sentence once' do
      text = ->(lines) { closed_text_game(lines).send(:deduction_client_case)['quietText']['c_b_closed'] }
      assert_equal "You can't get this from Oduya or Gwen now.",
                   text.call(["You can't get this from Oduya now.", "You can't get this from Gwen now."])
      assert_equal "You can't get this from Oduya, Gwen or Kwame now.",
                   text.call(["You can't get this from Oduya now.", "You can't get this from Gwen now.",
                              "You can't get this from Kwame now."])
      assert_equal "You can't get this from Prof. Quayle or Gwen now. Try elsewhere.",
                   text.call(["You can't get this from Prof. Quayle now. Try elsewhere.",
                              "You can't get this from Gwen now. Try elsewhere."])
      # different sentences, or a sentence break inside the differing part: the old space join
      assert_equal "You can't get this from Kwame now. The mail link log is locked.",
                   text.call(["You can't get this from Kwame now.", 'The mail link log is locked.'])
      assert_equal 'The witness left. Go home. The witness left. Stay here.',
                   text.call(['The witness left. Go home.', 'The witness left. Stay here.'])
    end

    test 'quiet text: a one-sentence form longer than two texts falls back to the two-text join' do
      long = ->(c) { "You can't get this from #{Array.new(4) { c * 20 }.join(' ')} now." }
      lines = %w[a b c d].map(&long)
      assert(lines.all? { |l| l.length <= 120 })
      text = closed_text_game(lines).send(:deduction_client_case)['quietText']['c_b_closed']
      assert_equal lines.first(2).join(' '), text
      assert_operator text.length, :<=, 240
    end

    test 'quiet cells: listing them writes no claim log line, the claim path still does' do
      game = named_wrong_game(disclosed: true)
      lines = []
      Rails.logger.stub(:info, ->(msg = nil, *) { lines << msg.to_s }) do
        game.send(:deduction_quiet_cells)
        game.send(:deduction_client_case)
        game.do_deduction_reach!({})
        assert_empty lines.grep(/refused via npc claim/), 'a read must not log a refused claim'
        assert game.send(:npc_claim_closed?, 'witness')
        assert_equal 1, lines.grep(/refused via npc claim/).size
      end
    end

    test 'quiet cells: a cell faded under either spelling is never listed' do
      assert_equal [], quiet_game({ 'gate_closed' => true, 'ded_faded:c_b_closed' => true }).send(:deduction_quiet_cells)
    end

    test 'quiet cells: malformed routes and gates never raise and never list' do
      bad = lambda do |facts|
        facts['c_a_motive']['deduction']['routes'] = 'desk'
        facts['c_a_means']['deduction']['routes'] = [nil, 'x', { 'via' => 'object' }, { 'closedBy' => 7 }, { 'closedBy' => [nil, 3, { 'a' => 1 }] }]
        facts['c_a_said']['deduction']['routes'] = [{ 'via' => 'npc', 'id' => 7, 'closedBy' => {} }]
        facts['c_b_office']['deduction'] = { 'suspect' => 'ded_b', 'clue' => 'clue_office' }
        facts['c_b_closed']['deduction']['routes'] = { 'closedBy' => 'gate_closed' }
      end
      game = quiet_game({ 'gate_closed' => true, '7' => true }, [], bad)
      assert_nothing_raised { game.send(:deduction_quiet_cells) }
      assert_equal [], game.send(:deduction_quiet_cells)
      assert_nothing_raised { game.do_deduction_reach!({}) }
    end

    test 'quiet cells: a non-deduction game answers no case and never raises' do
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:test_user),
                                          scenario: DeductionCaseScenario.scenario.deep_dup.tap { |sc| sc['social'].delete('deduction') })
      assert_equal [], game.send(:deduction_quiet_cells)
      assert_equal :not_found, game.do_deduction_reach!({})[:status]
    end
  end
end
