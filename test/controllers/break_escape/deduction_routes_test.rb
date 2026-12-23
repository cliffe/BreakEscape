require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/access_social_scenario'
require_relative '../../support/deduction_t5'

# P10-S2, plan §11.9 "Verdicts, close, retry, favour", "The lock", "Server-written globals" and the four
# earn-path answers (inventory add, feed_post, submit_flag, a flag lock's /unlock).
module BreakEscape
  class DeductionRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FLAG_ONE = 'flag{ded_one}'.freeze
    FLAG_TWO = 'flag{ded_two}'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @saved_on_flag_submit = BreakEscape.configuration&.on_flag_submit
      BreakEscape.configuration.on_flag_submit = nil if BreakEscape.configuration
    end

    teardown do
      BreakEscape.configuration.on_flag_submit = @saved_on_flag_submit if BreakEscape.configuration
    end

    # The case scenario with a VM's flags on the station and a flag lock (flag one -> the station's
    # first reward, a cell grant_fact).
    def flag_scenario(with_case: true)
      s = DeductionCaseScenario.scenario.deep_dup
      s['flags'] = { 'target_vm' => { 'flag_1' => FLAG_ONE, 'flag_2' => FLAG_TWO } }
      lobby = s['rooms']['lobby']['objects']
      station = lobby.find { |o| o['id'] == 'station' }
      station['acceptsVms'] = ['target_vm']
      station['flags'] = ['target_vm:flag_1', 'target_vm:flag_2']
      lobby << { 'id' => 'flag_safe', 'type' => 'safe', 'name' => 'Flag safe', 'locked' => true,
                 'lockType' => 'flag', 'requires' => 'target_vm:flag_1' }
      s['social'].delete('deduction') unless with_case
      s
    end

    def game_for(scenario, state = {})
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: scenario)
    end

    def add_item(game, item)
      post inventory_game_url(game), params: { action_type: 'add', item: item }, as: :json
      response.parsed_body
    end

    def submit(game, flag)
      post flags_game_url(game), params: { flag: flag, stationId: 'station' }, as: :json
      response.parsed_body
    end

    def unlock_flag_safe(game, flag)
      post unlock_game_url(game), params: { targetType: 'object', targetId: 'flag_safe', attempt: flag, method: 'flag' },
                                  as: :json
      response.parsed_body
    end

    # ---------------------------------------------------------------- non-case answers (T5)
    # Full golden bodies (invariant 6), recorded at 4d230b298 (the commit before P10-S2's first app edit,
    # 95a214537^) from a sparse worktree of that commit; see test/fixtures/deduction_s2. Game ids and
    # time stamps are masked. Write mode: DEDUCTION_S2_WRITE=1.
    # inventory_add, submit_flag, unlock_flag_safe: the fact's `deduction.slot` line removed at f8cbb8e50 when the
    # test scenario's facts stopped carrying it (input change, not server output).
    GOLDEN_DIR = File.expand_path('../../fixtures/deduction_s2', __dir__)

    def assert_golden(name, body, game)
      live = JSON.pretty_generate(DeductionT5.mask(body, game.id))
      path = File.join(GOLDEN_DIR, "#{name}.json")
      if ENV['DEDUCTION_S2_WRITE'] == '1'
        FileUtils.mkdir_p(GOLDEN_DIR)
        File.write(path, "#{live}\n")
      end
      assert_equal File.read(path).chomp, live
    end

    test 'a non-case inventory add answer is unchanged' do
      game = game_for(flag_scenario(with_case: false))
      body = add_item(game, { id: 'evidence', type: 'notes', name: 'Evidence' })
      assert_equal %w[facts success], body.keys.sort
      assert_golden('inventory_add', body, game)
    end

    test 'a non-case submit_flag answer is unchanged' do
      game = game_for(flag_scenario(with_case: false))
      body = submit(game, FLAG_ONE)
      assert_equal true, body['success']
      assert_equal %w[grant_fact], body['rewards'].map { |r| r['type'] }
      assert_golden('submit_flag', body, game)
    end

    test 'a non-case flag lock /unlock answer is unchanged' do
      game = game_for(flag_scenario(with_case: false))
      body = unlock_flag_safe(game, FLAG_ONE)
      assert_equal %w[grant_fact], body['rewards'].map { |r| r['type'] }
      assert_golden('unlock_flag_safe', body, game)
    end

    test 'a non-case feed_post answer is unchanged' do
      game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: @player, scenario: AccessSocialScenario.scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby office], 'encounteredNPCs' => %w[jake] }
      )
      post feed_post_game_url(game), params: { npc_id: 'jake' }, as: :json
      body = response.parsed_body
      assert_golden('feed_post', body, game)
    end

    # W2 server review R1 m2: goldens recorded at 1853ca55c, see test/fixtures/deduction_w2.
    def assert_w2_golden(name, body, game)
      expected, live = DeductionT5.w2_golden(name, body, game)
      assert_equal expected, live
    end

    test 'a non-case sync_state answer is unchanged' do
      game = game_for(flag_scenario(with_case: false))
      put sync_state_game_url(game), params: { globalVariables: { 'seen_intro' => true, 'mission_failed' => 'x' },
                                               currentRoom: 'lobby' }, as: :json
      assert_response :success, response.body
      assert_w2_golden('sync_state', response.parsed_body, game)
      assert_equal 'x', game.reload.player_state.dig('globalVariables', 'mission_failed')
    end

    test 'a non-case inventory echo is unchanged' do
      game = game_for(flag_scenario(with_case: false))
      add_item(game, { id: 'evidence', type: 'notes', name: 'Evidence', revealsFacts: ['plain_fact'] })
      get scenario_game_url(game)
      assert_response :success, response.body
      assert_w2_golden('inventory_echo', response.parsed_body['playerInventory'] || [], game)
    end

    # ---------------------------------------------------------------- a schema-shaped case
    def sg(key, value = true, extra = {})
      { 'type' => 'set_global', 'key' => key, 'value' => value }.merge(extra)
    end

    # ded_a is guilty (holds the motive clue), ded_b is clear.
    def case_config(verdict_when: 'anytime', reveal: 'end', retries: 0, extra_profile: false, knockouts: nil)
      {
        'title' => 'Who', 'suspects' => %w[ded_a ded_b],
        'slots' => DeductionCaseScenario::SLOTS.map { |id| { 'id' => id, 'label' => id.capitalize, 'perSuspect' => 'oneOrMore' } },
        'clues' => DeductionCaseScenario.clues.merge(
          'clue_motive' => { 'slot' => 'motive', 'label' => 'Motive', 'count' => 1 },
          'clue_office' => { 'slot' => 'office', 'label' => 'Office', 'count' => 1 }
        ),
        'profiles' => [{ 'id' => 'insider', 'label' => 'Insider', 'text' => 'Has a motive.', 'rule' => { 'has' => 'clue_motive' } }] +
                      (extra_profile ? [{ 'id' => 'other', 'label' => 'Other', 'text' => 'Has an office.', 'rule' => { 'has' => 'clue_office' } }] : []),
        'verdicts' => { 'allowed' => %w[accuse report trust ko final], 'when' => verdict_when, 'reveal' => reveal }.merge(knockouts ? { 'knockouts' => knockouts } : {}),
        'stakes' => {
          'retry' => retries, 'solvedTask' => 'solve_it',
          'onRightGuilty' => [sg('right_a')],
          'onWrongGuilty' => [sg('wrong_now', true, 'at' => 'verdict'), sg('wrong_later'),
                              { 'type' => 'show_notification', 'message' => 'Oops', 'at' => 'verdict' }],
          'onMissedGuilty' => [{ 'type' => 'fail_mission', 'reason' => 'missed', 'at' => 'verdict' }],
          'onRightClear' => [{ 'type' => 'grant_fact', 'fact' => 'c_b_office', 'at' => 'verdict' }],
          'escalation' => [{ 'wrongCount' => 1, 'actions' => [sg('esc_one', 1, 'at' => 'verdict')] }],
          'onClose' => [sg('closed_x')]
        },
        'onEarn' => { 'c_a_motive' => [sg('a_sighted')],
                      'c_a_item' => [sg('a_item_seen', true, 'condition' => 'globalVars.gate_ok === true')],
                      'c_b_flag' => [sg('b_flagged')] },
        'debrief' => { 'heading' => 'Debrief', 'closingLine' => 'The end.',
                       'notes' => [{ 'suspect' => 'ded_a', 'condition' => "globalVars.deduction_outcome_ded_a === 'right_guilty'", 'text' => 'n_right' },
                                   { 'suspect' => 'ded_b', 'condition' => 'globalVars.deduction_solved === false', 'text' => 'n_lost' }] },
        'favours' => { 'ded_a' => { 'item' => 'mug', 'reward' => [{ 'type' => 'unlock_door', 'room_id' => 'office' },
                                                                  { 'type' => 'unlock_object', 'objectId' => 'drawer' }],
                                    'onBackfire' => [sg('a_backfired')] },
                       'ded_b' => { 'reward' => [sg('b_helped')], 'onBackfire' => [sg('b_backfired')] } }
      }
    end

    def ded_game(state: {}, **opts)
      s = flag_scenario
      s['social']['deduction'] = case_config(**opts)
      s['objectives'] = [{ 'aimId' => 'aim_case', 'title' => 'Case', 'missionConclusion' => true,
                           'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'manual' }] }]
      game_for(s, state)
    end

    def ded(game, route, body)
      post public_send("deduction_#{route}_game_url", game), params: body, as: :json
      response.parsed_body
    end

    def globals(game)
      game.reload.player_state['globalVariables']
    end

    test 'the four routes answer 404 without a case' do
      game = game_for(flag_scenario(with_case: false))
      %w[verdict close retry favour].each do |route|
        assert_equal({ 'error' => 'no case' }, ded(game, route, suspect: 'ded_a'), route)
        assert_response :not_found
      end
      assert_nil game.reload.player_state['deduction']
      assert_nil game.player_state['serverDeductionGlobals']
    end

    test 'every verdict refusal rule' do
      game = ded_game
      [[{ suspect: 'nobody', value: 'guilty', kind: 'accuse' }, 'unknown suspect'],
       [{ suspect: 'ded_a', value: 'guilty', kind: 'act' }, 'kind not allowed'],
       [{ suspect: 'ded_a', value: 'clear', kind: 'none' }, 'unknown kind'],
       [{ suspect: 'ded_a', value: 'clear', kind: 'accuse' }, 'value does not fit the kind'],
       [{ suspect: 'ded_a', value: 'guilty', kind: 'trust' }, 'value does not fit the kind']].each do |body, reason|
        answer = ded(game, 'verdict', body)
        assert_equal false, answer['recorded'], body.inspect
        assert_equal reason, answer['reason'], body.inspect
        assert answer.key?('case')
      end
      assert ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')['recorded']
      again = ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'report')
      assert_equal 'verdict already given', again['reason']
      assert_equal({ 'value' => 'guilty', 'kind' => 'accuse' }, again.dig('case', 'verdicts', 'ded_b'))
      final = ded_game(verdict_when: 'final')
      assert_equal 'not before the final call', ded(final, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'accuse')['reason']
      no_ko = ded_game
      no_ko.scenario_data['disableAttacks'] = true
      no_ko.save!
      assert_equal 'kind not allowed', ded(no_ko, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'ko')['reason']
      closed = ded_game
      ded(closed, 'close', {})
      assert_equal 'case closed', ded(closed, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'accuse')['reason']
    end

    test 'anytime and reveal end: only at-verdict actions before close, and a repeat replays' do
      game = ded_game
      body = ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse', source: 'board')
      assert body['recorded']
      assert_nil body['outcome']
      assert_nil body['truth']
      assert_equal({ 'deduction_verdict_ded_b' => 'guilty', 'wrong_now' => true, 'esc_one' => 1 }, body['serverGlobals'])
      assert_equal [{ 'token' => 'v:ded_b', 'actions' => [{ 'type' => 'show_notification', 'message' => 'Oops' }] }], body['effects']
      g = globals(game)
      assert_nil g['wrong_later']
      %w[deduction_outcome_ded_b deduction_wrong_calls deduction_solved deduction_closed].each { |k| assert_not g.key?(k), k }
      rec = game.player_state['deduction']
      assert_equal 1, rec['wrongCount']
      assert_equal %w[v:ded_b e:0:v], rec['ran']
      # Repeat: the stored answer, the verdict's globals read back, the unmarked effects, nothing run twice
      again = ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')
      assert again['recorded']
      assert_equal body['effects'], again['effects']
      assert_equal({ 'deduction_verdict_ded_b' => 'guilty', 'wrong_now' => true }, again['serverGlobals'])
      assert_equal 1, game.reload.player_state.dig('deduction', 'wrongCount')
      assert_equal 1, game.player_state.dig('deduction', 'effects').length
      # The browser marks the effect run: the next request prunes it and the repeat carries none
      put sync_state_game_url(game), params: { globalVariables: { 'ded_ran:v:ded_b' => true } }, as: :json
      assert_equal true, globals(game)['ded_ran:v:ded_b'], response.body
      assert_equal [], ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')['effects']
      assert_equal [], game.reload.player_state.dig('deduction', 'effects')
    end

    test 'anytime and reveal now: outcome, truth and counts per verdict; escalation once' do
      game = ded_game(reveal: 'now')
      body = ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')
      assert_equal 'wrong_guilty', body['outcome']
      assert_equal 'clear', body.dig('truth', 'status')
      w = body['serverGlobals']
      assert_equal 'wrong_guilty', w['deduction_outcome_ded_b']
      assert_equal 1, w['deduction_wrong_calls']
      assert_equal 0, w['deduction_right']
      assert_equal true, w['wrong_later'] # default timing is verdict under reveal now
      assert_equal({ 'ded_b' => 'wrong_guilty' }, body.dig('case', 'outcomes'))
      assert_nil body['reveal'], 'T10: reveal now answers with the verdict only, no reveal'
      assert_not body.key?('facts'), 'T10: and no missed entries'
      a = ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      assert_nil a['reveal']
      assert_not a.key?('facts')
      assert_equal 'right_guilty', a['outcome']
      assert_equal 'insider', a.dig('truth', 'profile')
      assert_equal 1, a.dig('serverGlobals', 'deduction_right')
      assert_equal ['e:0:v'], game.reload.player_state.dig('deduction', 'ran').grep(/\Ae:/)
    end

    test 'P10: a right guilty call stores the profiles the held set met, in the reveal; a wrong call stores none; an old save has none' do
      held = ded_game(verdict_when: 'final', state: { 'deduction' => { 'earned' => %w[c_a_motive] } })
      ded(held, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      ded(held, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')
      body = ded(held, 'close', {})
      assert_equal ['insider'], body.dig('reveal', 'suspects', 'ded_a', 'profiles')
      assert_not body.dig('reveal', 'suspects', 'ded_b').key?('profiles'), 'a wrong call has no held profiles'
      cold = ded_game(verdict_when: 'final')
      ded(cold, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      cb = ded(cold, 'close', {})
      assert_equal ['insider'], cb.dig('reveal', 'suspects', 'ded_a', 'profiles'), 'no cell held: the pigeonhole count still met the profile'
      old = ded_game(verdict_when: 'final')
      ded(old, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      old.reload
      old.player_state['deduction']['verdicts']['ded_a'].delete('profiles')
      old.save!
      assert_not ded(old, 'close', {}).dig('reveal', 'suspects', 'ded_a').key?('profiles'), 'an old save has no key'
    end

    # ---------------------------------------------------------------- the "Deduced" stamp (plan 11.8)
    def deduced_of(game, suspect = 'ded_a')
      game.reload.player_state.dig('deduction', 'verdicts', suspect, 'deduced')
    end

    test 'Deduced: a count-settled right call is stamped with the first line, and the answer carries it under reveal now only' do
      game = ded_game(reveal: 'now')
      body = ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      assert_equal({ 'ded_a' => 'insider' }, body.dig('case', 'deduced'))
      assert_equal({ 'profiles' => ['insider'], 'pick' => nil, 'profile' => 'insider' }, deduced_of(game))
      assert_equal({ 'value' => 'guilty', 'kind' => 'report' }, body.dig('case', 'verdicts', 'ded_a'), 'the verdicts slice never carries it')
      hidden = ded_game
      assert_equal({}, ded(hidden, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report').dig('case', 'deduced'), 'no deduced before the outcomes gate')
      assert_equal 'insider', deduced_of(hidden)['profile'], 'but the server has computed it'
    end

    test 'Deduced: the profile posted through /deduction/verdict is the pick: in the list, not in the list, none, or filtered' do
      stamped = ded_game(reveal: 'now', extra_profile: true)
      body = ded(stamped, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report', profile: 'insider')
      assert_equal({ 'ded_a' => 'insider' }, body.dig('case', 'deduced'))
      assert_equal 'insider', deduced_of(stamped)['pick']

      off_list = ded_game(reveal: 'now', extra_profile: true)
      body = ded(off_list, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report', profile: 'other')
      assert_equal 'right_guilty', body['outcome']
      assert_equal({}, body.dig('case', 'deduced'), 'a pick that is not a count line earns nothing')
      assert_nil deduced_of(off_list)

      [['not a profile id', 'nope'], ['an Integer', 7], ['an Array', ['insider']], ['a Hash', { 'id' => 'insider' }]].each do |what, pick|
        game = ded_game(reveal: 'now', extra_profile: true)
        ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report', profile: pick)
        assert_equal({ 'profiles' => ['insider'], 'pick' => nil, 'profile' => 'insider' }, deduced_of(game), "#{what} is dropped, so the first line")
      end
    end

    test 'Deduced: a knockout, a card-held line, a wrong call, a clear call and an old save store none' do
      kod = ded_game(reveal: 'now')
      assert ded(kod, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'ko', profile: 'insider')['recorded']
      assert_nil deduced_of(kod), 'a knockout is not a deduction'

      held = ded_game(reveal: 'now', state: { 'deduction' => { 'earned' => %w[c_a_motive] } })
      body = ded(held, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report', profile: 'insider')
      assert_equal 'right_guilty', body['outcome']
      assert_nil deduced_of(held), 'a card-held line is Fits, not Deduced'
      assert_equal({}, body.dig('case', 'deduced'))

      wrong = ded_game(reveal: 'now')
      body = ded(wrong, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse', profile: 'insider')
      assert_equal 'wrong_guilty', body['outcome']
      assert_nil deduced_of(wrong, 'ded_b')

      clear = ded_game(reveal: 'now')
      ded(clear, 'verdict', suspect: 'ded_b', value: 'clear', kind: 'trust', profile: 'insider')
      assert_nil deduced_of(clear, 'ded_b')
      assert_not_includes game_stored_keys(clear, 'ded_b'), 'deduced'

      old = ded_game(reveal: 'now', verdict_when: 'final')
      ded(old, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      old.reload
      old.player_state['deduction']['verdicts']['ded_a'].delete('deduced')
      old.save!
      get scenario_game_url(old), as: :json
      assert_equal({}, response.parsed_body.dig('deductionCase', 'deduced'), 'an old save has no stamp')
    end

    def game_stored_keys(game, suspect)
      game.reload.player_state.dig('deduction', 'verdicts', suspect).keys
    end

    test 'Deduced: the pick is frozen with the first verdict; a repeat carries the stamp and never changes it; a later find leaves it' do
      game = ded_game(reveal: 'now', extra_profile: true)
      ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      again = ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report', profile: 'other')
      assert again['recorded']
      assert_equal({ 'ded_a' => 'insider' }, again.dig('case', 'deduced'), 'the repeat carries it')
      assert_nil deduced_of(game)['pick'], 'a pick on a repeat is ignored'
      state = game.reload.player_state
      state['deduction']['earned'] = (state['deduction']['earned'] || []) + %w[c_a_motive]
      game.save!
      later = ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report', profile: 'insider')
      assert_equal({ 'ded_a' => 'insider' }, later.dig('case', 'deduced'), 'a find after the call leaves the stamp')
      pick_first = ded_game(reveal: 'now', extra_profile: true)
      ded(pick_first, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report', profile: 'insider')
      ded(pick_first, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report', profile: 'other')
      assert_equal 'insider', deduced_of(pick_first)['pick']
    end

    test 'Deduced: a close entry carries its pick, and the reveal carries the stamp' do
      game = ded_game(verdict_when: 'final', extra_profile: true)
      body = ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty', profile: 'insider' }, { suspect: 'ded_b', value: 'clear', profile: 'insider' }])
      assert_equal({ 'ded_a' => 'insider' }, body.dig('case', 'deduced'))
      assert_equal({ 'profiles' => ['insider'], 'pick' => 'insider', 'profile' => 'insider' }, body.dig('reveal', 'suspects', 'ded_a', 'deduced'))
      assert_not body.dig('reveal', 'suspects', 'ded_b').key?('deduced')
      off = ded_game(verdict_when: 'final', extra_profile: true)
      body = ded(off, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty', profile: 'other' }])
      assert_equal({}, body.dig('case', 'deduced'))
      none = ded_game(verdict_when: 'final')
      assert_equal({ 'ded_a' => 'insider' }, ded(none, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty' }]).dig('case', 'deduced'))
    end

    test 'Deduced: a retry under reveal end lets the rule decide; under reveal now a corrected call earns none' do
      %w[end now].each do |reveal|
        game = ded_game(verdict_when: 'final', retries: 1, reveal: reveal)
        body = ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'clear' }, { suspect: 'ded_b', value: 'guilty' }])
        assert_equal 'due', body['retry'], reveal
        assert_equal({}, body.dig('case', 'deduced'))
        ded(game, 'retry', choice: 'retry')
        first = game.reload.player_state.dig('deduction', 'deducedFirst')
        assert_equal({ 'ded_a' => nil, 'ded_b' => nil }, first, reveal)
        done = ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty', profile: 'insider' }, { suspect: 'ded_b', value: 'clear' }])
        assert_equal true, done.dig('case', 'disclosed'), reveal
        if reveal == 'end'
          assert_equal({ 'ded_a' => 'insider' }, done.dig('case', 'deduced'), 'reveal end: the retry panel named nobody, the rule decides')
        else
          assert_equal({}, done.dig('case', 'deduced'), 'reveal now: a corrected call earns none')
          assert_nil deduced_of(game)
        end
      end
    end

    test 'Deduced: a retry under reveal now keeps the stamp a cleared right call had' do
      game = ded_game(verdict_when: 'final', retries: 1, reveal: 'now')
      body = ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty' }, { suspect: 'ded_b', value: 'guilty' }])
      assert_equal 'due', body['retry']
      assert_equal({ 'ded_a' => 'insider' }, body.dig('case', 'deduced'))
      ded(game, 'retry', choice: 'retry')
      first = game.reload.player_state.dig('deduction', 'deducedFirst')
      assert_equal 'insider', first.dig('ded_a', 'profile')
      assert_nil first['ded_b']
      assert first.key?('ded_b')
      done = ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty', profile: 'insider' }, { suspect: 'ded_b', value: 'clear' }])
      assert_equal({ 'ded_a' => 'insider' }, done.dig('case', 'deduced'))
    end

    test 'Deduced: an old save whose retry was used with no deducedFirst earns no stamp for a corrected call under reveal now' do
      game = ded_game(verdict_when: 'final', retries: 1, reveal: 'now')
      ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty' }, { suspect: 'ded_b', value: 'guilty' }])
      ded(game, 'retry', choice: 'retry')
      # a save from before deducedFirst existed: the retry is used, and no first-call record was kept
      game.reload
      state = game.player_state.deep_dup
      assert_equal 'used', state.dig('deduction', 'retry')
      state['deduction'].delete('deducedFirst')
      game.update!(player_state: state)
      done = ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty', profile: 'insider' }, { suspect: 'ded_b', value: 'clear' }])
      assert_equal true, done.dig('case', 'disclosed')
      assert_equal({}, done.dig('case', 'deduced'), 'a used retry with no first-call record: the first call did not earn it')
      assert_nil deduced_of(game)
    end

    test 'a missed guilty at verdict writes mission_failed, and it is sticky' do
      game = ded_game
      body = ded(game, 'verdict', suspect: 'ded_a', value: 'clear', kind: 'trust')
      assert_equal 'missed', body.dig('serverGlobals', 'mission_failed')
      assert game.reload.player_state.dig('deduction', 'missionFailed')
      assert_nil body['reveal'], 'T10: a strict loss discloses nothing'
      assert_not body.key?('facts')
      assert_not_equal true, game.reload.player_state.dig('deduction', 'disclosed')
      get scenario_game_url(game), as: :json
      assert_not response.parsed_body.key?('deductionReveal')
      put sync_state_game_url(game), params: { globalVariables: { 'mission_failed' => '' } }, as: :json
      assert_equal 'missed', globals(game)['mission_failed']
      # Before the server writes it, a browser write is accepted
      other = ded_game
      put sync_state_game_url(other), params: { globalVariables: { 'mission_failed' => 'elsewhere' } }, as: :json
      assert_equal 'elsewhere', globals(other)['mission_failed']
    end

    test 'a stakes grant_fact of a cell earns it and its effect carries the entry' do
      game = ded_game
      body = ded(game, 'verdict', suspect: 'ded_b', value: 'clear', kind: 'trust')
      action = body['effects'].first['actions'].first
      assert_equal 'grant_fact', action['type']
      assert_equal 'ded_b', action.dig('entry', 'deduction', 'suspect')
      assert_includes game.reload.player_state.dig('deduction', 'earned'), 'c_b_office'
    end

    test 'final: close discloses with outcomes, counts, reveal and finishEnds; a repeat close replays' do
      game = ded_game(verdict_when: 'final')
      assert ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')['recorded']
      assert_nil globals(game)['deduction_outcome_ded_a']
      body = ded(game, 'close', verdicts: [{ suspect: 'ded_b', value: 'clear' }])
      w = body['serverGlobals']
      assert_equal 'right_guilty', w['deduction_outcome_ded_a']
      assert_equal 'right_clear', w['deduction_outcome_ded_b']
      assert_equal [true, true, 2, 0, 0], w.values_at('deduction_closed', 'deduction_solved', 'deduction_right',
                                                       'deduction_wrong_calls', 'deduction_missed')
      assert_equal true, body['finishEnds']
      assert_equal %w[n_right], body.dig('reveal', 'notes').map { |n| n['text'] }
      assert_equal 'final', body.dig('case', 'verdicts', 'ded_b', 'kind')
      assert body.dig('case', 'disclosed')
      assert_nil globals(game)['right_a'] # close-timed: waits for Finish
      again = ded(game, 'close', {})
      assert_equal body.except('serverGlobals'), again
    end

    # ded_b as a room NPC the player met and knocked out (the server's KO record, npc_defeated?)
    def ko_scenario_state
      { 'encounteredNPCs' => ['ded_b'], 'npcHostility' => { 'ded_b' => { 'ko' => true } } }
    end

    def ko_ded_game(**opts)
      s = flag_scenario
      s['social']['deduction'] = case_config(**opts)
      s['rooms']['lobby']['npcs'] << { 'id' => 'ded_b', 'displayName' => 'B', 'npcType' => 'person' }
      game_for(s, ko_scenario_state)
    end

    test 'close fills unnamed suspects with none and takes ko' do
      game = ko_ded_game(verdict_when: 'final')
      body = ded(game, 'close', ko: ['ded_b'])
      v = body.dig('case', 'verdicts')
      assert_equal({ 'value' => 'guilty', 'kind' => 'ko' }, v['ded_b'])
      assert_equal({ 'value' => 'clear', 'kind' => 'none' }, v['ded_a'])
      assert_equal false, body.dig('serverGlobals', 'deduction_solved')
      assert_equal 1, game.reload.player_state.dig('deduction', 'wrongCount')
      assert_equal %w[n_lost], body.dig('reveal', 'notes').map { |n| n['text'] }
    end

    test 'verdicts.knockouts "fight": a ko verdict is refused and the close sweep skips the KO; "verdict" and an absent key are unchanged' do
      fight = ko_ded_game(verdict_when: 'final', knockouts: 'fight')
      assert_equal 'kind not allowed', ded(fight, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'ko')['reason']
      body = ded(fight, 'close', ko: ['ded_b'])
      assert_equal({ 'value' => 'clear', 'kind' => 'none' }, body.dig('case', 'verdicts', 'ded_b'), 'a KO no longer counts as a verdict')
      assert_equal 1, ko_ded_game(verdict_when: 'final', knockouts: 'verdict').then { |g| ded(g, 'close', ko: ['ded_b']).dig('case', 'verdicts').values.count { |v| v['kind'] == 'ko' } }
      plain = ko_ded_game(verdict_when: 'final')
      assert ded(plain, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'ko')['recorded']
      keyed = ko_ded_game(verdict_when: 'final', knockouts: 'verdict')
      assert ded(keyed, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'ko')['recorded']
      odd = ko_ded_game(verdict_when: 'final', knockouts: 'sideways')
      assert ded(odd, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'ko')['recorded'], 'an unknown value reads as the default'
    end

    test 'F8: close ignores a ko the server has no record of' do
      game = ded_game(verdict_when: 'final')
      body = ded(game, 'close', ko: %w[ded_a ded_b nobody])
      v = body.dig('case', 'verdicts')
      assert_equal({ 'value' => 'clear', 'kind' => 'none' }, v['ded_a'])
      assert_equal({ 'value' => 'clear', 'kind' => 'none' }, v['ded_b'])
      assert_equal %w[ded_a ded_b], v.keys.sort
      # a ko verdict recorded through /verdict before close stands, whatever the close body says
      kod = ko_ded_game(verdict_when: 'final')
      assert ded(kod, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'ko')['recorded']
      assert_equal 'ko', ded(kod, 'close', ko: ['ded_a']).dig('case', 'verdicts', 'ded_b', 'kind')
      assert_equal 'none', kod.reload.player_state.dig('deduction', 'verdicts', 'ded_a', 'kind')
    end

    # ---------------------------------------------------------------- F4: a missing verdicts.when
    def whenless_game
      game = ded_game
      game.scenario_data['social']['deduction']['verdicts'].delete('when')
      game.save!
      game
    end

    test 'F4: a case with no verdicts.when behaves as anytime' do
      game = whenless_game
      assert_equal 'anytime', game.send(:deduction_when)
      body = ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')
      assert body['recorded'], body.inspect
      assert_equal true, body.dig('serverGlobals', 'wrong_now') # verdict-timed effects run
      assert_equal 1, game.reload.player_state.dig('deduction', 'wrongCount')
      closed = ded(game, 'close', {})
      assert_equal 1, game.reload.player_state.dig('deduction', 'wrongCount') # close does not recount (final only)
      assert closed.dig('case', 'disclosed')
      odd = ded_game
      odd.scenario_data['social']['deduction']['verdicts']['when'] = 'sometime'
      odd.save!
      assert_equal 'anytime', odd.send(:deduction_when)
    end

    # ---------------------------------------------------------------- EQ1: onEarn after close
    test 'EQ1: a cell earned after disclosure records g:<cell> and runs nothing, even on a later earn path' do
      game = ded_game(verdict_when: 'final')
      assert ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty' }])['case']['disclosed']
      body = ded(game, 'fact', fact: 'c_a_motive', via: 'object', id: 'desk')
      assert_nil body.dig('serverGlobals', 'a_sighted')
      assert_nil globals(game)['a_sighted']
      rec = game.player_state['deduction']
      assert_includes rec['earned'], 'c_a_motive'
      assert_includes rec['ran'], 'g:c_a_motive'
    end

    test 'EQ1: a cell earned while a retry is due is held, then runs once when the retry reopens' do
      game = ded_game(verdict_when: 'final', retries: 1)
      assert_equal 'due', ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'clear' }, { suspect: 'ded_b', value: 'guilty' }])['retry']
      body = ded(game, 'fact', fact: 'c_a_motive', via: 'object', id: 'desk')
      assert_nil body.dig('serverGlobals', 'a_sighted')
      rec = game.reload.player_state['deduction']
      assert_includes rec['earned'], 'c_a_motive'
      assert_not_includes Array(rec['ran']), 'g:c_a_motive'
      assert_nil globals(game)['a_sighted']
      retried = ded(game, 'retry', choice: 'retry')
      assert_equal true, retried.dig('serverGlobals', 'a_sighted'), retried.inspect
      assert_equal 1, game.reload.player_state.dig('deduction', 'ran').count('g:c_a_motive')
      assert_nil ded(game, 'fact', fact: 'c_a_motive', via: 'object', id: 'desk')['serverGlobals']
    end

    test 'EQ1: a cell held while a retry is due never runs when the retry is declined' do
      game = ded_game(verdict_when: 'final', retries: 1)
      ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'clear' }, { suspect: 'ded_b', value: 'guilty' }])
      ded(game, 'fact', fact: 'c_a_motive', via: 'object', id: 'desk')
      declined = ded(game, 'retry', choice: 'decline')
      assert declined.dig('case', 'disclosed')
      assert_nil declined.dig('serverGlobals', 'a_sighted')
      assert_nil globals(game)['a_sighted']
    end

    test 'retry due, then used: verdicts cleared, nothing outcome-based written, never due again' do
      game = ded_game(verdict_when: 'final', retries: 1)
      body = ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'clear' }, { suspect: 'ded_b', value: 'guilty' }])
      assert_equal 'due', body['retry']
      assert_nil body['reveal']
      assert_equal({ 'deduction_verdict_ded_a' => 'clear', 'deduction_verdict_ded_b' => 'guilty' }, body['serverGlobals'])
      assert_equal body.except('serverGlobals'), ded(game, 'close', {})
      retried = ded(game, 'retry', choice: 'retry')
      assert_equal({}, retried.dig('case', 'verdicts'))
      assert_equal [false, 'used'], retried['case'].values_at('closed', 'retry')
      assert_equal({ 'deduction_verdict_ded_a' => '', 'deduction_verdict_ded_b' => '' }, retried['serverGlobals'])
      second = ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'clear' }])
      assert second.dig('case', 'disclosed')
      assert_nil second['retry']
      assert_equal 'missed_guilty', second.dig('serverGlobals', 'deduction_outcome_ded_a')
      assert_equal second.except('serverGlobals'), ded(game, 'retry', choice: 'retry').except('serverGlobals')
    end

    test 'SC1 BL2: a wrong first call that is retried and then put right never writes mission_failed' do
      s = flag_scenario
      cfg = case_config(verdict_when: 'final', retries: 1)
      cfg['stakes']['onMissedGuilty'] = [{ 'type' => 'fail_mission', 'reason' => 'wrong_call' }]
      cfg['stakes']['onWrongGuilty'] = [{ 'type' => 'fail_mission', 'reason' => 'wrong_call' }]
      s['social']['deduction'] = cfg
      s['objectives'] = [{ 'aimId' => 'aim_case', 'title' => 'Case', 'missionConclusion' => true,
                           'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'manual' }] }]
      game = game_for(s)
      assert_equal 'due', ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'clear' }, { suspect: 'ded_b', value: 'guilty' }])['retry']
      assert_not_includes globals(game).keys, 'mission_failed'
      ded(game, 'retry', choice: 'retry')
      ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty' }, { suspect: 'ded_b', value: 'clear' }])
      ded(game, 'finish', {})
      assert_not_includes globals(game).keys, 'mission_failed'
      assert_not_equal true, game.reload.player_state.dig('deduction', 'missionFailed')
      assert_equal true, globals(game)['deduction_solved']
    end

    test 'retry declined discloses; retry refused when none is due' do
      game = ded_game(verdict_when: 'final', retries: 1)
      ded(game, 'close', verdicts: [{ suspect: 'ded_a', value: 'guilty' }, { suspect: 'ded_b', value: 'guilty' }])
      body = ded(game, 'retry', choice: 'decline')
      assert body.dig('case', 'disclosed')
      assert_equal 'used', body.dig('case', 'retry')
      assert_equal 'wrong_guilty', body.dig('serverGlobals', 'deduction_outcome_ded_b')
      assert body.key?('reveal')
      assert_equal game.deduction_cell_ids.sort, body.dig('reveal', 'facts').keys.sort, 'a declined retry reveals every cell'
      fresh = ded_game(verdict_when: 'final', retries: 1)
      assert_equal 'no retry due', ded(fresh, 'retry', choice: 'retry')['error']
      assert_response :unprocessable_entity
    end

    test 'a favour for an innocent runs the reward only, once' do
      game = ded_game(state: { 'encounteredNPCs' => %w[ded_a ded_b] })
      body = ded(game, 'favour', suspect: 'ded_b')
      assert_equal({ 'b_flagged' => true, 'deduction_favour_ded_b' => true, 'b_helped' => true }, body['serverGlobals'])
      assert_includes body['facts'].keys, 'c_b_office'
      assert_equal ['ded_b'], body.dig('case', 'favours')
      again = ded(game, 'favour', suspect: 'ded_b')
      assert_equal body['facts'], again['facts']
      assert_nil globals(game)['b_backfired']
      assert_equal 1, game.player_state.dig('deduction', 'ran').count('f:ded_b')
    end

    test 'a favour for a guilty suspect needs the item, runs reward then backfire, and opens what it unlocks' do
      game = ded_game(state: { 'encounteredNPCs' => %w[ded_a ded_b] })
      assert_equal 'item not held', ded(game, 'favour', suspect: 'ded_a')['error']
      game.player_state['inventory'] = [{ 'type' => 'mug', 'name' => 'Mug', 'id' => 'mug' }]
      game.save!
      body = ded(game, 'favour', suspect: 'ded_a')
      assert_equal true, body.dig('serverGlobals', 'a_backfired')
      actions = body['effects'].first['actions']
      assert_equal %w[remove_item unlock_door unlock_object], actions.map { |a| a['type'] }
      state = game.reload.player_state
      assert_includes state['unlockedRooms'], 'office'
      assert_includes state['unlockedObjects'], 'drawer'
      get room_game_url(game, room_id: 'office'), as: :json
      assert_response :success
      assert_equal true, body.dig('serverGlobals', 'a_sighted') # onEarn through the favour's earn
    end

    test 'the favour hand-in takes the item by id, never a client-added object or a type match' do
      game = ded_game(state: { 'encounteredNPCs' => %w[ded_a ded_b] })
      [[{ 'id' => 'mug', 'type' => 'mug', 'name' => 'Mug', 'clientAdded' => true }],
       [{ 'id' => 'other', 'type' => 'mug', 'name' => 'Mug' }],
       [{ 'id' => 'other', 'type' => 'mug', 'name' => 'Mug', 'scenarioData' => { 'id' => 'other', 'type' => 'mug' } }]].each do |inventory|
        game.reload.player_state['inventory'] = inventory
        game.save!
        assert_equal 'item not held', ded(game, 'favour', suspect: 'ded_a')['error'], inventory.inspect
      end
      game.reload.player_state['inventory'] = [{ 'id' => 'mug', 'type' => 'cup', 'name' => 'Mug' }]
      game.save!
      ded(game, 'favour', suspect: 'ded_a')
      assert_response :success, response.body
    end

    # A hand-in item the server granted from a timer give_item (eh_lodge's lodge_q_trace): the stored copy
    # carries the authored id and no client marker, and its type is not its id.
    test 'the favour hand-in accepts an item granted by a timer give_item, by id' do
      s = flag_scenario
      config = case_config
      config['favours']['ded_a']['item'] = 'trace_note'
      s['social']['deduction'] = config
      s['timers'] = [{ 'id' => 'grant', 'afterMs' => 1000, 'actions' => [{ 'type' => 'give_item', 'item' => {
        'type' => 'notes', 'id' => 'trace_note', 'name' => 'Trace', 'takeable' => true
      } }] }]
      game = game_for(s, { 'encounteredNPCs' => %w[ded_a ded_b] })
      assert_equal 'item not held', ded(game, 'favour', suspect: 'ded_a')['error']
      add_item(game, { id: 'trace_note', type: 'notes', name: 'Trace' })
      assert_response :success, response.body
      held = game.reload.player_state['inventory'].find { |i| (i.dig('scenarioData', 'id') || i['id']) == 'trace_note' }
      assert held, game.player_state['inventory'].inspect
      assert_not BreakEscape::ItemIdentity.client_forged?(held)
      ded(game, 'favour', suspect: 'ded_a')
      assert_response :success, response.body
    end

    test 'EQ19: the reveal after close carries every cell, a missed clue with its routes and places; nothing before' do
      game = ded_game(verdict_when: 'final')
      ded(game, 'fact', fact: 'c_a_motive', via: 'object', id: 'desk')
      body = ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      assert_nil body['reveal'], 'T10: no reveal before disclosure'
      get scenario_game_url(game), as: :json
      assert_not response.parsed_body.key?('deductionReveal')
      assert_not response.parsed_body.dig('social', 'intelFacts')&.key?('c_b_office'), 'T10: unearned cell withheld'
      body = ded(game, 'close', verdicts: [{ suspect: 'ded_b', value: 'clear' }])
      facts = body.dig('reveal', 'facts')
      assert_equal game.deduction_cell_ids.sort, facts.keys.sort, 'every cell, held or missed'
      missed = facts['c_b_office']
      assert_equal 'ded_b', missed.dig('deduction', 'suspect')
      assert_equal 'the cabinet', missed.dig('deduction', 'routes').first['place']
      assert_equal %w[c_a_motive], game.reload.deduction_earned_cells, 'the reveal earns nothing'
      assert_equal %w[c_a_motive], body.dig('case', 'earned')
    end

    test 'an earned cell cannot be faded by a sync; an unearned one can, so faded-and-held means recovered' do
      game = ded_game
      ded(game, 'fact', fact: 'c_a_motive', via: 'object', id: 'desk')
      put sync_state_game_url(game), params: { globalVariables: { 'deduction_faded_c_a_motive' => true, 'ded_faded:c_a_motive' => true,
                                                                  'deduction_faded_c_b_office' => true, 'ded_faded:c_b_office' => true } }, as: :json
      g = globals(game)
      assert_not g.key?('deduction_faded_c_a_motive')
      assert_not g.key?('ded_faded:c_a_motive')
      assert_equal [true, true], g.values_at('deduction_faded_c_b_office', 'ded_faded:c_b_office')
      first = ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report').fetch('case')
      assert_equal %w[c_a_motive], first['earned']
      assert_equal [], first['fadedEarned'], 'the dropped tamper left no fade, so nothing is listed'
      # A faded cell earned later by a route that skips the fade check is recovered: the fade stays
      body = ded(game, 'verdict', suspect: 'ded_b', value: 'clear', kind: 'trust')
      assert_includes body.dig('case', 'earned'), 'c_b_office' # onRightClear grant_fact
      assert_equal true, globals(game)['deduction_faded_c_b_office']
      # EQ19 R2-1: the case view lists the earned cells whose fade the server kept (held ones only)
      assert_equal %w[c_b_office], body.dig('case', 'fadedEarned')
      assert_equal %w[c_b_office], game.reload.deduction_client_case['fadedEarned']
    end

    test 'a sync cannot write a server-written global; the solved task is server-completed only' do
      game = ded_game
      assert_includes game.player_state['serverDeductionGlobals'], 'deduction_closed'
      assert_includes game.player_state['serverDeductionGlobals'], 'wrong_now'
      put sync_state_game_url(game), params: { globalVariables: { 'deduction_closed' => true, 'deduction_outcome_ded_a' => 'x',
                                                                  'deduction_wrong_calls' => 5, 'right_a' => true, 'free' => 1 } }, as: :json
      g = globals(game)
      assert_equal 1, g['free']
      %w[deduction_closed deduction_outcome_ded_a deduction_wrong_calls right_a].each { |k| assert_not g.key?(k), k }
      assert_includes game.player_state['serverCompletedOnly'], 'solve_it'
      post complete_task_game_url(game, task_id: 'solve_it'), as: :json
      assert_not response.parsed_body['success']
      post skip_task_game_url(game, task_id: 'solve_it'), as: :json
      assert_not response.parsed_body['success']
      assert game.reload.skip_task!('solve_it', trusted: true)[:success]
      plain = game_for(flag_scenario(with_case: false))
      assert_equal [], plain.player_state['serverCompletedOnly']
      assert_not plain.player_state.key?('serverDeductionGlobals')
    end

    # ---------------------------------------------------------------- onEarn on every earn path
    test 'onEarn runs once on a claim, and its global survives a browser sync' do
      game = ded_game
      body = ded(game, 'fact', fact: 'c_a_motive', via: 'object', id: 'desk')
      assert_equal({ 'a_sighted' => true }, body['serverGlobals'])
      assert_nil ded(game, 'fact', fact: 'c_a_motive', via: 'object', id: 'desk')['serverGlobals']
      put sync_state_game_url(game), params: { globalVariables: { 'a_sighted' => false } }, as: :json
      assert_equal true, globals(game)['a_sighted']
      assert_equal ['g:c_a_motive'], game.player_state.dig('deduction', 'ran')
    end

    test 'onEarn on a pickup writes only when its condition holds, and the add answer carries it' do
      game = ded_game(state: { 'globalVariables' => { 'gate_ok' => true } })
      body = add_item(game, { id: 'evidence', type: 'notes', name: 'Evidence' })
      assert_equal({ 'a_item_seen' => true }, body['serverGlobals'])
      off = ded_game
      body = add_item(off, { id: 'evidence', type: 'notes', name: 'Evidence' })
      assert_nil body['serverGlobals']
      assert_includes off.reload.player_state.dig('deduction', 'earned'), 'c_a_item'
      assert_includes off.player_state.dig('deduction', 'ran'), 'g:c_a_item'
    end

    test 'verdicts.knockouts "fight": a knocked-out suspect no longer blocks an onEarn cell, and a quests case ignores the key' do
      fight = ded_game(state: { 'encounteredNPCs' => ['ded_a'] })
      fight.scenario_data['social']['deduction']['verdicts']['knockouts'] = 'fight'
      fight.define_singleton_method(:npc_defeated?) { |id| id == 'ded_a' }
      fight.earn_cells!(['c_a_motive'])
      assert_equal true, fight.player_state.dig('globalVariables', 'a_sighted'), 'a KO is only a fight under "fight"'
      assert_equal false, fight.send(:ko_verdicts?)
      fight.scenario_data['social']['deduction']['quests'] = { 'ded_a' => {} }
      assert_equal true, fight.send(:ko_verdicts?), 'a quests case ignores the opt-out'
      assert_equal 'verdict', fight.send(:deduction_knockouts)
    end

    test 'a knocked-out suspect: the earn records g:<cell> and writes nothing' do
      game = ded_game(state: { 'encounteredNPCs' => ['ded_a'] })
      game.define_singleton_method(:npc_defeated?) { |id| id == 'ded_a' }
      game.earn_cells!(['c_a_motive'])
      assert_includes game.player_state.dig('deduction', 'ran'), 'g:c_a_motive'
      assert_nil game.player_state.dig('globalVariables', 'a_sighted')
    end

    test 'attacks off with no knockouts key: a knocked-out suspect still skips onEarn, as before the key existed' do
      game = ded_game(state: { 'encounteredNPCs' => ['ded_a'] })
      game.scenario_data['disableAttacks'] = true
      game.define_singleton_method(:npc_defeated?) { |id| id == 'ded_a' }
      game.earn_cells!(['c_a_motive'])
      assert_includes game.player_state.dig('deduction', 'ran'), 'g:c_a_motive'
      assert_nil game.player_state.dig('globalVariables', 'a_sighted')
      assert_equal false, game.send(:ko_verdicts?), 'no ko verdicts with attacks off'
    end

    test 'a flag reward onEarn global arrives on the submit_flag and the flag lock /unlock answers' do
      body = submit(ded_game, FLAG_ONE)
      assert_equal true, body.dig('serverGlobals', 'b_flagged'), body.inspect
      body = unlock_flag_safe(ded_game, FLAG_ONE)
      assert_equal true, body.dig('serverGlobals', 'b_flagged'), body.inspect
    end

    # ---------------------------------------------------------------- onEarn through a feed post
    # Jake's feed (AccessSocialScenario): the first post carries jake_pet_name. Make it a cell of a
    # small case so reading the served post earns it.
    def feed_case_scenario(on_earn: true)
      s = AccessSocialScenario.scenario.deep_dup
      s['social']['intelFacts']['jake_pet_name']['deduction'] =
        { 'suspect' => 'jake', 'clue' => 'clue_motive', 'routes' => [] }
      s['social']['deduction'] = case_config.merge('suspects' => %w[jake lena])
      s['social']['deduction'].delete('favours')
      s['social']['deduction']['onEarn'] = on_earn ? { 'jake_pet_name' => [sg('pet_seen')] } : {}
      s['objectives'] = [{ 'aimId' => 'aim_case', 'title' => 'Case', 'missionConclusion' => true,
                           'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'manual' }] }]
      s
    end

    def feed_game(scenario)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: @player, scenario: scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby office], 'encounteredNPCs' => %w[jake] }
      )
    end

    def read_pet(game)
      put sync_state_game_url(game), params: { globalVariables: { 'se_feed_read_jake_pet_name' => true } }, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    test 'a feed post that is a cell runs its onEarn once on the read and the sync answer carries serverGlobals' do
      game = feed_game(feed_case_scenario)
      post feed_post_game_url(game), params: { npc_id: 'jake' }, as: :json
      body = response.parsed_body
      assert_equal 'jake_pet_name', body.dig('fact', 'id'), body.inspect
      assert_nil body['serverGlobals'], 'the serve earns nothing'
      body = read_pet(game)
      assert_equal true, body.dig('serverGlobals', 'pet_seen'), body.inspect
      state = game.reload.player_state
      assert_equal true, state.dig('globalVariables', 'pet_seen')
      assert_includes state.dig('deduction', 'earned'), 'jake_pet_name'
      assert_includes state.dig('deduction', 'ran'), 'g:jake_pet_name'
      # A browser sync cannot unwrite it, and a later post (a different fact) runs nothing again
      put sync_state_game_url(game), params: { globalVariables: { 'pet_seen' => false } }, as: :json
      assert_equal true, game.reload.player_state.dig('globalVariables', 'pet_seen')
      post feed_post_game_url(game), params: { npc_id: 'jake' }, as: :json
      assert_nil response.parsed_body['serverGlobals'], response.body
      read_pet(game)
      assert_equal 1, game.reload.player_state.dig('deduction', 'ran').count('g:jake_pet_name')
    end

    test 'the same feed post with no onEarn answers with no serverGlobals, and the cell is still earned' do
      game = feed_game(feed_case_scenario(on_earn: false))
      post feed_post_game_url(game), params: { npc_id: 'jake' }, as: :json
      assert_nil response.parsed_body['serverGlobals'], response.body
      assert_nil read_pet(game)['serverGlobals'], response.body
      assert_includes game.reload.player_state.dig('deduction', 'earned'), 'jake_pet_name'
    end

    # ---------------------------------------------------------------- a door gate on deduction_wrong_calls
    # A split gated door (openFor an NPC) whose pass global is the server-written count: the player may
    # slip into the route room only once a call has gone wrong, and the browser cannot forge the count.
    def gate_game
      s = flag_scenario
      s['social']['deduction'] = case_config(reveal: 'now')
      s['objectives'] = [{ 'aimId' => 'aim_case', 'title' => 'Case', 'missionConclusion' => true,
                           'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'manual' }] }]
      s['rooms']['lobby']['doors'] = [{ 'connectedRoom' => 'vault', 'direction' => 'north', 'requires' => 'vault_key',
                                        'gate' => { 'openFor' => ['guard'], 'openRadius' => 72,
                                                    'playerMayPassIf' => 'deduction_wrong_calls' } }]
      s['rooms']['lobby']['connections'] = (s['rooms']['lobby']['connections'] || {}).merge('north' => 'vault')
      s['rooms']['vault'] = { 'type' => 'room_office', 'connections' => { 'south' => 'lobby' }, 'locked' => true,
                              'lockType' => 'key', 'requires' => 'vault_key', 'objects' => [] }
      game_for(s, 'npcRouteRooms' => ['vault'])
    end

    def sync_room(game, room)
      put sync_state_game_url(game), params: { currentRoom: room }, as: :json
      assert_response :success
      game.reload.player_state
    end

    test 'a door gate on deduction_wrong_calls: a browser write does not pass it, only a wrong call does' do
      game = gate_game
      assert game.server_owned_global_name?('deduction_wrong_calls')
      assert game.gate_splits?(game.gate_for_connected_room('vault'))
      # Before any call, and with the browser claiming the count: refused (the global is read-only to sync)
      put sync_state_game_url(game), params: { currentRoom: 'vault', globalVariables: { 'deduction_wrong_calls' => 3 } }, as: :json
      state = game.reload.player_state
      assert_not_includes Array(state['unlockedRooms']), 'vault'
      assert_includes Array(state['npcRouteRooms']), 'vault'
      assert_nil state.dig('globalVariables', 'deduction_wrong_calls')
      # A right call writes the count 0: zero wrong calls must not open the gate
      ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'report')
      assert_equal 0, globals(game)['deduction_wrong_calls']
      state = sync_room(game, 'vault')
      assert_not_includes Array(state['unlockedRooms']), 'vault', 'a count of 0 wrong calls passed the gate'
      assert_includes Array(state['npcRouteRooms']), 'vault'
      # A wrong call writes 1: the slip-in is credited and the room promoted
      ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'accuse')
      assert_equal 1, globals(game)['deduction_wrong_calls']
      state = sync_room(game, 'vault')
      assert_includes Array(state['unlockedRooms']), 'vault'
      assert_not_includes Array(state['npcRouteRooms']), 'vault'
    end

    # ---------------------------------------------------------------- W2 server review R1 fixes
    test 'm1: a condition after a complete_task save reads the globals the save left' do
      game = ded_game
      list = [{ 'type' => 'complete_task', 'taskId' => 'solve_it' }, sg('after_task'),
              sg('judged_late', true, 'condition' => 'globalVars.after_task === true')]
      game.send(:run_deduction_actions!, list, 'close')
      game.save!
      g = game.reload.player_state['globalVariables']
      assert_equal true, g['after_task']
      assert_equal true, g['judged_late']
    end

    test 'm3: a verdict given after a retry gets a fresh effect token' do
      game = ded_game(retries: 1)
      assert ded(game, 'verdict', suspect: 'ded_a', value: 'clear', kind: 'final')['recorded']
      first = ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'final')
      assert_equal ['v:ded_b'], first['effects'].map { |e| e['token'] }.uniq
      assert_equal 'due', ded(game, 'close', {})['retry']
      assert_equal 'used', ded(game, 'retry', choice: 'retry').dig('case', 'retry')
      second = ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'final')
      assert second['recorded']
      assert_equal ['v2:ded_b'], second['effects'].map { |e| e['token'] }.uniq
      assert_equal ['v2:ded_b'], ded(game, 'verdict', suspect: 'ded_b', value: 'guilty', kind: 'final')['effects'].map { |e| e['token'] }.uniq
    end

    test 'm5: finishEnds reaches the bootstrap only once the case is disclosed' do
      game = ded_game(verdict_when: 'final')
      get scenario_game_url(game)
      assert_response :success
      assert_not response.parsed_body.key?('deductionFinishEnds')
      assert_not response.parsed_body['deductionCase'].key?('finishEnds')
      ded(game, 'close', verdicts: [{ suspect: 'ded_b', value: 'clear' }])
      get scenario_game_url(game)
      assert_equal true, response.parsed_body['deductionFinishEnds']
    end

    test 'R1-S1: a forged favour at the opening is refused: no cells, no globals, no backfire effects' do
      game = ded_game(verdict_when: 'final')
      %w[ded_a ded_b].each do |who|
        body = ded(game, 'favour', suspect: who)
        assert_response :unprocessable_entity
        assert_equal 'not offered', body['error'], who
        assert_not body.key?('effects')
        assert_not body.key?('facts')
      end
      state = game.reload.player_state
      assert_empty Array(state.dig('deduction', 'favours'))
      assert_empty Array(state.dig('deduction', 'earned'))
      assert_nil globals(game)['a_backfired']
      assert_nil globals(game)['deduction_favour_ded_a']
    end

    test 'R1-S1: with an unlockFact the favour needs that cell earned, not just the suspect met; earning it opens it' do
      s = flag_scenario
      cfg = case_config(verdict_when: 'final')
      cfg['favours']['ded_b']['unlockFact'] = 'c_b_flag'
      s['social']['deduction'] = cfg
      s['objectives'] = [{ 'aimId' => 'aim_case', 'title' => 'Case', 'missionConclusion' => true,
                           'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'manual' }] }]
      game = game_for(s, 'encounteredNPCs' => %w[ded_a ded_b])
      assert_equal 'not offered', ded(game, 'favour', suspect: 'ded_b')['error']
      assert_response :unprocessable_entity
      game.player_state['deduction'] = (game.player_state['deduction'] || {}).merge('earned' => %w[c_b_flag])
      game.save!
      ded(game, 'favour', suspect: 'ded_b')
      assert_response :ok
    end

    test 'P8: favourGrants "reward" earns no cells and runs reward, item removal and backfire; absent or "cells" is unchanged' do
      reward_game = lambda do |grants|
        s = flag_scenario
        cfg = case_config(verdict_when: 'final')
        cfg['favourGrants'] = grants if grants
        s['social']['deduction'] = cfg
        s['objectives'] = [{ 'aimId' => 'aim_case', 'title' => 'Case', 'missionConclusion' => true,
                             'tasks' => [{ 'taskId' => 'solve_it', 'title' => 'Solve', 'type' => 'manual' }] }]
        game_for(s, 'encounteredNPCs' => %w[ded_a ded_b], 'inventory' => [{ 'type' => 'mug', 'name' => 'Mug', 'id' => 'mug' }])
      end
      game = reward_game.call('reward')
      body = ded(game, 'favour', suspect: 'ded_b')
      assert_response :ok
      assert_empty body['facts'], 'reward: no cells'
      assert_equal true, body.dig('serverGlobals', 'b_helped')
      assert_nil body.dig('serverGlobals', 'b_flagged'), 'reward: no onEarn from the favour'
      assert_empty Array(game.reload.player_state.dig('deduction', 'earned'))
      guilty = ded(game, 'favour', suspect: 'ded_a')
      assert_equal true, guilty.dig('serverGlobals', 'a_backfired')
      assert_equal %w[remove_item unlock_door unlock_object], guilty['effects'].first['actions'].map { |a| a['type'] }
      assert_empty guilty['facts']
      assert_empty Array(game.reload.player_state.dig('deduction', 'earned'))
      assert_equal %w[ded_b ded_a], game.player_state.dig('deduction', 'favours')

      [nil, 'cells'].each do |grants|
        g = reward_game.call(grants)
        assert_includes ded(g, 'favour', suspect: 'ded_b')['facts'].keys, 'c_b_office', "favourGrants #{grants.inspect}"
      end
    end

    test 'm6: a favour is refused once the case is closed' do
      game = ded_game(verdict_when: 'final')
      ded(game, 'close', {})
      body = ded(game, 'favour', suspect: 'ded_b')
      assert_response :unprocessable_entity
      assert_equal 'case closed', body['error']
      assert_empty Array(game.reload.player_state.dig('deduction', 'favours'))
    end

    test 'N1: a favour done before close replays after close; a new favour is still refused' do
      game = ded_game(verdict_when: 'final', state: { 'encounteredNPCs' => %w[ded_a ded_b] })
      first = ded(game, 'favour', suspect: 'ded_b')
      ded(game, 'close', {})
      again = ded(game, 'favour', suspect: 'ded_b')
      assert_response :ok
      assert_equal first['facts'], again['facts']
      assert_equal 1, game.reload.player_state.dig('deduction', 'ran').count('f:ded_b')
      refused = ded(game, 'favour', suspect: 'ded_a')
      assert_response :unprocessable_entity
      assert_equal 'case closed', refused['error']
    end

    test 'm7: a case with an invalid profile rule refuses to grade instead of grading everyone clear' do
      s = flag_scenario
      cfg = case_config
      cfg['profiles'] = [{ 'id' => 'insider', 'label' => 'Insider', 'text' => 'x', 'rule' => { 'bogus' => 'clue_motive' } }]
      s['social']['deduction'] = cfg
      game = game_for(s)
      body = ded(game, 'verdict', suspect: 'ded_a', value: 'guilty', kind: 'accuse')
      assert_response :unprocessable_entity
      assert_equal 'case invalid', body['error']
      assert_empty game.reload.player_state.dig('deduction', 'verdicts').to_h
    end

    test 'm8: a start item never earns a cell, and still serves a plain fact' do
      s = flag_scenario
      s['startItemsInInventory'] = [{ 'id' => 'start_note', 'type' => 'notes', 'name' => 'Note', 'revealsFacts' => %w[c_a_motive plain_fact] }]
      game = game_for(s)
      assert_equal ['plain_fact'], game.earned_fact_ids & %w[c_a_motive plain_fact]
      s['social'].delete('deduction')
      assert_equal %w[c_a_motive plain_fact], game_for(s).earned_fact_ids & %w[c_a_motive plain_fact]
    end

    # ---- EH1 "gone quiet": POST deduction/reach (read-only, cell ids only) ----
    def reach(game, body = {})
      post deduction_reach_game_url(game), params: body, as: :json
      response.parsed_body
    end

    test 'reach answers the quiet cell ids and the case view; extra body params change nothing and nothing is stored' do
      game = game_for(DeductionCaseScenario.scenario.deep_dup, 'globalVariables' => { 'gate_closed' => true })
      before = game.reload.player_state.to_json
      answer = reach(game, quiet: ['c_a_motive'], fact: 'c_a_motive', routes: [{ 'id' => 'x' }], via: 'npc')
      assert_response :ok
      assert_equal ['c_b_closed'], answer['quiet']
      assert_equal ['c_b_closed'], answer.dig('case', 'quiet')
      assert_equal ['c_b_closed'], answer['closed'], 'its only route is closed'
      assert_equal before, game.reload.player_state.to_json, 'a read: nothing is saved'
    end

    test 'reach lists nothing and the case view has no quiet key when no route is closed' do
      answer = reach(game_for(DeductionCaseScenario.scenario.deep_dup))
      assert_response :ok
      assert_equal [], answer['quiet']
      assert_not answer['case'].key?('quiet')
      assert_not answer.key?('closed')
      assert_not answer['case'].key?('closedCells')
    end

    test 'reach never names a route, an npc, a closing global or a place: cell ids only' do
      game = game_for(DeductionCaseScenario.scenario.deep_dup, 'globalVariables' => { 'gate_closed' => true })
      reach(game)
      text = response.body
      %w[t_desk witness gate_closed the\ desk the\ cabinet route closedBy via].each { |leak| assert_not_includes text, leak, leak }
      assert_equal %w[case closed quiet], response.parsed_body.keys.sort
    end

    test 'reach on another player\'s game is refused as quest_steps is, and an unauthenticated call is refused' do
      theirs = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:other_user),
                                            state: { 'globalVariables' => { 'gate_closed' => true } },
                                            scenario: DeductionCaseScenario.scenario.deep_dup)
      post deduction_reach_game_url(theirs), params: {}, as: :json
      assert_response :forbidden
      assert_no_match(/quiet/, response.body)
      GamesController.define_method(:current_player) { nil }
      post deduction_reach_game_url(theirs), params: {}, as: :json
      assert_response :forbidden
      assert_no_match(/quiet/, response.body)
    ensure
      GamesController.remove_method(:current_player) if GamesController.instance_methods(false).include?(:current_player)
    end

    test 'reach answers a managing role on its own game the same as a player, and a hostile body is ignored' do
      @player.update!(role: 'account_manager')
      game = game_for(DeductionCaseScenario.scenario.deep_dup, 'globalVariables' => { 'gate_closed' => true })
      post deduction_reach_game_url(game), params: { quiet: { '$ne' => 1 }, routes: 'x', closedBy: [nil, 7] }, as: :json
      assert_response :ok
      assert_equal ['c_b_closed'], response.parsed_body['quiet']
    end

    test 'reach on a game without a case answers no case, like the other read routes' do
      game = game_for(flag_scenario(with_case: false))
      assert_equal({ 'error' => 'no case' }, reach(game))
      assert_response :not_found
      assert_nil game.reload.player_state['deduction']
    end

    test 'reach with malformed routes in the scenario answers ok and lists nothing' do
      sc = DeductionCaseScenario.scenario.deep_dup
      sc['social']['intelFacts']['c_b_closed']['deduction']['routes'] = [nil, 'x', { 'closedBy' => 7 }]
      answer = reach(game_for(sc, 'globalVariables' => { 'gate_closed' => true }))
      assert_response :ok
      assert_equal [], answer['quiet']
    end
  end
end
