require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Personal quests slice 4 (plan 1.2 to 1.4, 4.2 and 10 row 4): POST deduction/quest on test_pq_quests, dealt as fixture A
# (ded_pq_vale is the cultist, ded_pq_ross and ded_pq_nkem are innocent).
module BreakEscape
  class DeductionQuestTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    VALE = 'ded_pq_vale'.freeze
    ROSS = 'ded_pq_ross'.freeze
    NKEM = 'ded_pq_nkem'.freeze
    ITEM = ->(id) { { 'id' => id, 'type' => id, 'name' => id, 'scenarioData' => { 'id' => id, 'type' => id } } }
    # Both steps of each member quest, as server state
    READY = {
      VALE => { 'signedInPcs' => ['pq_laptop'], 'unlockedObjects' => ['pq_case'] },
      ROSS => { 'globalVariables' => { 'pq_ross_talked' => true }, 'inventory' => [ITEM.call('pq_ross_key')] },
      NKEM => { 'logsRead' => ['pq_door_log'], 'unlockedObjects' => ['pq_tablet'] }
    }.freeze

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

    # state is merged shallowly; the READY entries and extra are folded together first.
    def game_for(ready: [], extra: {}, **opts)
      state = { 'encounteredNPCs' => [VALE, ROSS, NKEM, 'ded_pq_handler'], 'inventory' => [] }
      (ready + [extra]).each do |h|
        h.each do |k, v|
          state[k] = v.is_a?(Array) ? Array(state[k]) + v : (state[k] || {}).merge(v) if v.is_a?(Array) || v.is_a?(Hash)
        end
      end
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: scenario(**opts))
    end

    def quest(game, who)
      post deduction_quest_game_url(game), params: { suspect: who }, as: :json
      response.parsed_body
    end

    def globals(game)
      game.reload.player_state['globalVariables']
    end

    test 'step reads tick from the server records, and untick without them' do
      game = game_for
      assert_equal [false, false], game.deduction_quest_steps(VALE)
      game.player_state['signedInPcs'] = ['pq_laptop']
      assert_equal [true, false], game.deduction_quest_steps(VALE)
      game.player_state['unlockedObjects'] = ['pq_case']
      assert_equal [true, true], game.deduction_quest_steps(VALE)
      game.player_state['signedInPcs'] = []
      assert_equal [false, true], game.deduction_quest_steps(VALE)
    end

    test 'every evidence kind reads its own record' do
      game = game_for
      kinds = { 'signed_in' => ['signedInPcs', ['x1']], 'unlocked' => ['unlockedObjects', ['x1']],
                'cracked' => ['crackedAccounts', ['x1']], 'log_read' => ['logsRead', ['x1']],
                'helpdesk_reset' => ['accountResets', { 'x1' => { 'password' => true } }],
                'capture' => ['seCaptures', { 'x1' => { 'targetId' => 'x1', 'proven' => true } }],
                'held' => ['inventory', [ITEM.call('x1')]],
                'cell' => ['deduction', { 'earned' => ['x1'] }] }
      kinds.each do |kind, (key, value)|
        step = { 'kind' => kind, 'id' => 'x1' }
        assert_not game.deduction_quest_step_ticked?(step), "#{kind} before"
        game.player_state[key] = value
        assert game.deduction_quest_step_ticked?(step), "#{kind} after"
      end
      game.player_state['globalVariables']['x1'] = true
      assert game.deduction_quest_step_ticked?('kind' => 'talked', 'id' => 'x1')
      assert_not game.deduction_quest_step_ticked?('kind' => 'nonsense', 'id' => 'x1')
    end

    # A feed_fact step ticks on the READ (grantFact sets the se_intel_ global), not on the NPC's own serve.
    def feed_step_game
      mutate = lambda do |deduction, _s|
        deduction['quests'][ROSS]['steps'][0] = { 'kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x', 'label' => 'x' }
      end
      game = game_for(ready: [READY[ROSS]], extra: { 'inventory' => [ITEM.call('pq_ross_key'), ITEM.call('pq_stick')] }, mutate: mutate)
      game.define_singleton_method(:served_feed_fact_ids) { %w[pq_feed_x] }
      game
    end

    test 'a feed_fact step does not tick when the post is served but unread' do
      game = feed_step_game
      assert_not game.deduction_quest_steps(ROSS).first
      assert_not game.deduction_quest_step_ticked?('kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x')
    end

    test 'a feed_fact step ticks on the read, with or without the se_intel_ prefix, and a read with no serve does not' do
      game = feed_step_game
      game.player_state['globalVariables']['se_intel_pq_feed_x'] = true
      assert game.deduction_quest_step_ticked?('kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x')
      assert game.deduction_quest_step_ticked?('kind' => 'feed_fact', 'id' => 'pq_feed_x')
      game.define_singleton_method(:served_feed_fact_ids) { [] }
      assert_not game.deduction_quest_step_ticked?('kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x')
    end

    test 'a fact read before a reload still ticks the feed_fact step after it' do
      game = feed_step_game
      game.player_state['globalVariables']['se_intel_pq_feed_x'] = true
      game.save!
      again = Game.find(game.id)
      again.define_singleton_method(:served_feed_fact_ids) { %w[pq_feed_x] }
      assert again.deduction_quest_step_ticked?('kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x')
    end

    test 'a shown read (se_feed_read_) ticks the feed_fact step, and the legacy list never does' do
      game = feed_step_game
      step = { 'kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x' }
      game.player_state['feedReadLegacy'] = %w[pq_feed_x]
      assert_not game.deduction_quest_step_ticked?(step), 'legacy credit is for the cracker only'
      game.player_state['globalVariables']['se_feed_read_pq_feed_x'] = true
      assert game.deduction_quest_step_ticked?(step)
      game.define_singleton_method(:served_feed_fact_ids) { [] }
      assert_not game.deduction_quest_step_ticked?(step), 'a read with no serve does not tick'
    end

    test 'a step with `or` ticks on either evidence, each judged as strictly as a step of its own' do
      game = feed_step_game
      step = { 'kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x', 'or' => { 'kind' => 'unlocked', 'id' => 'pq_case' } }
      assert_not game.deduction_quest_step_ticked?(step)
      game.player_state['unlockedObjects'] = ['pq_case']
      assert game.deduction_quest_step_ticked?(step), 'the second evidence alone'
      game.player_state['unlockedObjects'] = []
      game.player_state['globalVariables']['se_intel_pq_feed_x'] = true
      assert game.deduction_quest_step_ticked?(step), 'the first evidence alone'

      held = { 'kind' => 'cracked', 'id' => 'none', 'or' => { 'kind' => 'held', 'id' => 'pq_forged' } }
      game.player_state['inventory'] = [ITEM.call('pq_forged').merge('clientAdded' => true)]
      assert_not game.deduction_quest_step_ticked?(held), 'a forged item does not count as the second evidence'
    end

    test 'a malformed `or` never ticks a step and never raises' do
      game = feed_step_game
      ['unlocked', [], true, 7, {}, { 'kind' => 'nonsense', 'id' => 'pq_case' }, { 'id' => 'pq_case' },
       { 'or' => { 'kind' => 'unlocked', 'id' => 'pq_case' } }].each do |bad|
        game.player_state['unlockedObjects'] = ['pq_case']
        assert_not game.deduction_quest_step_ticked?('kind' => 'cracked', 'id' => 'none', 'or' => bad), bad.inspect
      end
    end

    # One reader: the step path delegates to quest_evidence_met?, so this pins the delegation (and, with the
    # STEP_KINDS assertion, that no kind is added to one list only). It answers the same for every kind over a set of states.
    test 'deduction_quest_step_ticked? and quest_evidence_met? agree for every kind in every state' do
      ids = { 'signed_in' => 'pq_laptop', 'helpdesk_reset' => ROSS, 'capture' => 'cap_x', 'cracked' => 'acct_x',
              'unlocked' => 'pq_case', 'held' => 'pq_ross_key', 'log_read' => 'pq_door_log',
              'feed_fact' => 'pq_feed_x', 'talked' => 'pq_ross_talked',
              'cell' => 'pq_vale_w' }
      assert_equal QuestEvidence::EVIDENCE_KINDS.sort, ids.keys.sort
      assert_equal QuestEvidence::EVIDENCE_KINDS, DeductionQuests::STEP_KINDS
      states = [
        {},
        { 'signedInPcs' => ['pq_laptop'], 'unlockedObjects' => ['pq_case'], 'crackedAccounts' => ['acct_x'],
          'logsRead' => ['pq_door_log'], 'deduction' => { 'v' => 1, 'earned' => ['pq_vale_w'] } },
        { 'inventory' => [ITEM.call('pq_ross_key')], 'globalVariables' => { 'pq_ross_talked' => true, 'se_feed_read_pq_feed_x' => true },
          'accountResets' => { ROSS => { 'password' => true } }, 'seCaptures' => { 'cap_x' => { 'proven' => true } } },
        { 'inventory' => [ITEM.call('pq_ross_key').merge('clientAdded' => true)], 'accountResets' => { ROSS => { 'typed' => true } },
          'seCaptures' => { 'cap_x' => { 'proven' => false } }, 'droppedItems' => ['cap_x'] }
      ]
      states.each do |state|
        game = feed_step_game
        game.player_state.merge!(state.deep_dup)
        ids.each do |kind, id|
          assert_equal game.quest_evidence_met?(kind, id), game.deduction_quest_step_ticked?('kind' => kind, 'id' => id),
                       "#{kind} in #{state.keys}"
        end
      end
    end

    # `cell` steps: pq_vale_w is given two talk routes, from Nkem and from Ross.
    def cell_game
      mutate = lambda do |deduction, s|
        s['social']['intelFacts']['pq_vale_w']['deduction']['routes'] =
          [{ 'via' => 'npc', 'id' => NKEM }, { 'via' => 'npc', 'id' => ROSS }]
        deduction['quests'][ROSS]['steps'][0] = { 'kind' => 'cell', 'id' => 'pq_vale_w', 'label' => 'x' }
      end
      game_for(mutate: mutate)
    end

    def claim_cell(game, fact, npc)
      post deduction_fact_game_url(game), params: { fact: fact, via: 'npc', id: npc }, as: :json
      assert_response :success
      game.reload
      response.parsed_body['granted']
    end

    test 'a cell step is unticked until the cell is earned, and ticks when it is earned by either of two routes' do
      [NKEM, ROSS].each do |npc|
        game = cell_game
        assert_not game.quest_evidence_met?('cell', 'pq_vale_w')
        assert_not game.deduction_quest_steps(ROSS).first
        assert claim_cell(game, 'pq_vale_w', npc), npc
        assert game.quest_evidence_met?('cell', 'pq_vale_w'), npc
        assert game.deduction_quest_steps(ROSS).first, npc
      end
    end

    test 'a refused claim, a hearsay claim and an unknown id tick no cell step' do
      game = cell_game
      assert_not claim_cell(game, 'pq_vale_w', VALE), 'no route from Vale'
      assert_not game.quest_evidence_met?('cell', 'pq_vale_w')

      assert claim_cell(game, 'pq_hs_vale_w', NKEM)
      assert_includes game.player_state['earnedFacts'], 'pq_hs_vale_w'
      assert_not game.quest_evidence_met?('cell', 'pq_hs_vale_w'), 'hearsay goes to earnedFacts only'

      game.player_state['earnedFacts'] += %w[pq_vale_w nope]
      assert_not game.quest_evidence_met?('cell', 'pq_vale_w'), 'earnedFacts is not the case record'
      assert_not game.quest_evidence_met?('cell', 'nope')
    end

    test 'a cell step in a game with no deduction case is false and does not raise' do
      game = Game.new(scenario_data: { 'rooms' => {} }, player_state: { 'deduction' => { 'earned' => ['x1'] } })
      assert_not game.quest_evidence_met?('cell', 'x1')
      assert_not game.deduction_quest_step_ticked?('kind' => 'cell', 'id' => 'x1')
    end

    test 'a cell step works as either side of `or`' do
      game = cell_game
      steps = [{ 'kind' => 'cell', 'id' => 'pq_vale_w', 'or' => { 'kind' => 'unlocked', 'id' => 'pq_case' } },
               { 'kind' => 'unlocked', 'id' => 'none', 'or' => { 'kind' => 'cell', 'id' => 'pq_vale_w' } }]
      steps.each { |step| assert_not game.deduction_quest_step_ticked?(step), step.inspect }
      assert claim_cell(game, 'pq_vale_w', NKEM)
      steps.each { |step| assert game.deduction_quest_step_ticked?(step), step.inspect }
    end

    test 'the client quest view and the step reads never name a cell step' do
      game = cell_game
      assert_not_includes JSON.generate(game.deduction_public_view(game.deduction_config)['quests']), 'pq_vale_w'
      post deduction_quest_steps_game_url(game), as: :json
      assert_response :success
      assert_not_includes response.body, 'pq_vale_w'
    end

    test 'a client-forged item no longer ticks a held step, and a start item matches by id only' do
      game = feed_step_game
      game.player_state['inventory'] = [ITEM.call('pq_ross_key').merge('clientAdded' => true)]
      assert_not game.deduction_quest_step_ticked?('kind' => 'held', 'id' => 'pq_ross_key')
      game.player_state['inventory'] = [{ 'id' => 'k', 'type' => 'pq_ross_key', 'scenarioData' => { 'id' => 'k', 'type' => 'pq_ross_key' } }]
      assert_not game.deduction_quest_step_ticked?('kind' => 'held', 'id' => 'pq_ross_key'), 'a step names an id, not a type'
    end

    test 'a seCaptures target, an object:item plant and a talked default are read the one way' do
      game = feed_step_game
      assert_not game.quest_evidence_met?('capture', 'dock_x')
      game.player_state['seCaptures'] = { 'dock_x' => { 'proven' => true } }
      assert game.quest_evidence_met?('capture', 'dock_x')
      assert game.deduction_quest_step_ticked?('kind' => 'capture', 'id' => 'dock_x')
      game.player_state['plantedItems'] = [{ 'on' => 'dock', 'item' => 'av_x' }]
      assert game.deduction_quest_step_ticked?('kind' => 'capture', 'id' => 'dock:av_x')
      game.scenario_data['globalVariables'] = (game.scenario_data['globalVariables'] || {}).merge('dflt_true' => true)
      assert_not game.deduction_quest_step_ticked?('kind' => 'talked', 'id' => 'dflt_true')
    end

    test 'a helpdesk reset ticks on a password or MFA reset only' do
      game = feed_step_game
      game.player_state['accountResets'] = { ROSS => { 'typed' => true } }
      assert_not game.deduction_quest_step_ticked?('kind' => 'helpdesk_reset', 'id' => ROSS)
      game.player_state['accountResets'] = { ROSS => { 'mfa' => true } }
      assert game.deduction_quest_step_ticked?('kind' => 'helpdesk_reset', 'id' => ROSS)
    end

    # Open check: the start phone of a game created the normal way has an id a held step can name.
    test 'the start phone of test_pq_quests can tick its held step' do
      sc = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      step = sc.dig('social', 'deduction', 'quests', 'ded_pq_handler', 'steps').find { |st| st['kind'] == 'held' }
      game = Game.create!(player: @player, mission: break_escape_missions(:ceo_exfil), scenario_data: sc)
      assert game.quest_evidence_met?('held', step['id']), 'a plain game holds the phone under the step id'
    end

    # A feed_fact step naming a deduction cell never ticks (quest_feed_fact?: cells are earned as cells). So a
    # mission's feed_fact steps must name plain facts.
    test 'a feed_fact step naming a deduction cell never ticks, served and read or not' do
      game = feed_step_game
      cell = game.deduction_cell_ids.first
      assert cell, 'the case has cells'
      game.define_singleton_method(:served_feed_fact_ids) { [cell, 'pq_feed_x'] }
      [cell, 'pq_feed_x'].each { |f| game.player_state['globalVariables']["se_intel_#{f}"] = true }
      assert game.send(:feed_fact_read?, cell), 'the cell post really was served and read'
      assert_not game.deduction_quest_step_ticked?('kind' => 'feed_fact', 'id' => "se_intel_#{cell}")
      assert_not game.deduction_quest_step_ticked?('kind' => 'feed_fact', 'id' => cell)
      assert game.deduction_quest_step_ticked?('kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x')
    end

    # eh_lodge has no feed_fact step now. Its steps of every other kind but 'cell' read their own records, so none may
    # name a cell id, and a feed_fact step added later may not either.
    test 'eh_lodge quest step ids other than cell steps are not deduction cell ids' do
      sc = JSON.parse(ScenarioBinding.render(File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))))
      steps = sc.dig('social', 'deduction', 'quests').values.flat_map { |q| q['steps'].to_a }
      ids = steps.flat_map { |st| [st, st['or']] }.grep(Hash).reject { |ev| ev['kind'] == 'cell' }
                 .map { |ev| ev['id'].to_s.delete_prefix('se_intel_') }
      assert ids.any?, 'the lodge quests have steps'
      game = Game.new(scenario_data: sc, player_state: {})
      assert game.deduction_case?
      assert game.deduction_cell_ids.any?, 'the lodge case has cells'
      assert((ids & game.deduction_cell_ids).empty?, 'a quest step names a cell id')
    end

    # Through the real routes: the serve is server state (feedRevealed), the read arrives as the client's
    # grantFact global through PUT sync_state, and the Quests page's quest_steps follows it.
    test 'a feed_fact step ticks after the read arrives through sync_state' do
      mutate = lambda do |deduction, s|
        deduction['quests'][ROSS]['steps'][0] = { 'kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x', 'label' => 'x' }
        ross = s['rooms'].values.flat_map { |r| Array(r['npcs']) }.find { |n| n['id'] == ROSS }
        ross['needs'] = { 'social_media' => { 'decayPerMin' => 1 } }
        ross['feed'] = { 'posts' => [{ 'id' => 'pq_feed_post', 'text' => 'x', 'fact' => 'se_intel_pq_feed_x' }] }
      end
      extra = { 'feedRevealed' => { ROSS => { 'shown' => ['pq_feed_post'] } } }
      game = game_for(ready: [READY[ROSS]], extra: extra, mutate: mutate)
      assert_equal %w[pq_feed_x], game.send(:served_feed_fact_ids)

      post deduction_quest_steps_game_url(game), params: {}, as: :json
      assert_response :ok
      assert_equal [false, true], response.parsed_body.dig('steps', ROSS), 'served but unread'

      put sync_state_game_url(game), params: { globalVariables: { 'se_intel_pq_feed_x' => true } }, as: :json
      assert_response :success
      assert_equal true, globals(game)['se_intel_pq_feed_x']

      post deduction_quest_steps_game_url(game), params: {}, as: :json
      assert_response :ok
      assert_equal [true, true], response.parsed_body.dig('steps', ROSS), 'read through sync_state'
    end

    # HOSTILE: the client forges the read globals for a post the server never served. Through the real routes.
    test 'a forged read of an unserved post does not tick a feed_fact step, nor pass the hand-in' do
      mutate = lambda do |deduction, s|
        deduction['quests'][ROSS]['steps'][0] = { 'kind' => 'feed_fact', 'id' => 'se_intel_pq_feed_x', 'label' => 'x' }
        ross = s['rooms'].values.flat_map { |r| Array(r['npcs']) }.find { |n| n['id'] == ROSS }
        ross['needs'] = { 'social_media' => { 'decayPerMin' => 1 } }
        ross['feed'] = { 'posts' => [{ 'id' => 'pq_feed_post', 'text' => 'x', 'fact' => 'se_intel_pq_feed_x' }] }
      end
      game = game_for(ready: [READY[ROSS]], mutate: mutate) # no feedRevealed: nothing served
      assert_empty game.send(:served_feed_fact_ids)

      put sync_state_game_url(game), params: { globalVariables: { 'se_feed_read_pq_feed_x' => true, 'se_intel_pq_feed_x' => true } }, as: :json
      assert_response :success
      assert_equal true, globals(game)['se_feed_read_pq_feed_x'], 'the forged globals are stored, they just earn nothing'

      post deduction_quest_steps_game_url(game), params: {}, as: :json
      assert_response :ok
      assert_equal [false, true], response.parsed_body.dig('steps', ROSS)
      assert_equal 'steps', quest(game, ROSS)['error']
    end

    test 'the hand-in refuses until the feed post is read, then goes through' do
      game = feed_step_game
      assert_equal 'steps', game.do_deduction_quest!('suspect' => ROSS).dig(:body, :error)
      game.player_state['globalVariables']['se_intel_pq_feed_x'] = true
      assert_equal :ok, game.do_deduction_quest!('suspect' => ROSS)[:status]
    end

    # closedBy: a burned route is closed on the server too, so a forged hand-in is refused.
    test 'a quest whose closedBy global is true refuses a hand-in, and hands in normally when it is false' do
      mutate = lambda do |deduction, s|
        deduction['quests'][ROSS]['closedBy'] = 'pq_ross_gone'
        deduction['quests'][ROSS]['closedText'] = 'Ross has gone home.'
        s['globalVariables']['pq_ross_gone'] = false
      end
      items = [ITEM.call('pq_ross_key'), ITEM.call('pq_stick')]
      shut = game_for(ready: [READY[ROSS]], extra: { 'inventory' => items, 'globalVariables' => { 'pq_ross_gone' => true } }, mutate: mutate)
      body = quest(shut, ROSS)
      assert_response :unprocessable_entity
      assert_equal 'quest closed', body['error']
      assert_nil shut.reload.player_state.dig('deduction', 'quests')
      assert_not_equal true, globals(shut)["pq_#{ROSS}_handed"]
      row = shut.deduction_public_view(shut.deduction_config)['quests'][ROSS]
      assert_equal 'pq_ross_gone', row['closedBy']
      assert_equal 'Ross has gone home.', row['closedText']

      open = game_for(ready: [READY[ROSS]], extra: { 'inventory' => items, 'globalVariables' => { 'pq_ross_gone' => false } }, mutate: mutate)
      quest(open, ROSS)
      assert_response :ok
      assert open.reload.player_state.dig('deduction', 'quests').include?(ROSS)
    end

    # R1 m1: a closedBy global is sticky-true. A sync that clears it is ignored, so the hand-in is still refused; a sync
    # may still set it.
    test 'a sync cannot clear a true closedBy global, so the hand-in stays refused' do
      mutate = lambda do |deduction, s|
        deduction['quests'][ROSS]['closedBy'] = 'pq_ross_gone'
        deduction['quests'][ROSS]['closedText'] = 'Ross has gone home.'
        s['globalVariables']['pq_ross_gone'] = false
      end
      items = [ITEM.call('pq_ross_key'), ITEM.call('pq_stick')]
      game = game_for(ready: [READY[ROSS]], extra: { 'inventory' => items, 'globalVariables' => { 'pq_ross_gone' => false } }, mutate: mutate)
      # sync_state loads the row without scenario_data, so the names ride a creation-time memo
      assert_equal ['pq_ross_gone'], game.reload.player_state['serverQuestClosedByGlobals']

      put sync_state_game_url(game), params: { globalVariables: { 'pq_ross_gone' => true } }, as: :json
      assert_response :success
      assert_equal true, globals(game)['pq_ross_gone'], 'a sync may set it'

      put sync_state_game_url(game), params: { globalVariables: { 'pq_ross_gone' => false } }, as: :json
      assert_response :success
      assert_equal true, globals(game)['pq_ross_gone'], 'a sync cannot clear it'

      body = quest(game, ROSS)
      assert_response :unprocessable_entity
      assert_equal 'quest closed', body['error']
      assert_nil game.reload.player_state.dig('deduction', 'quests')
      assert_equal ['pq_ross_gone'], game.player_state['serverQuestClosedByGlobals'], 'the memo neither grows nor rides the sync'

      put sync_state_game_url(game), params: { serverQuestClosedByGlobals: [], globalVariables: {} }, as: :json
      assert_response :success
      assert_equal ['pq_ross_gone'], game.reload.player_state['serverQuestClosedByGlobals'], 'a client-sent copy is ignored'
    end

    test 'a game stored without the closedBy memo gets it on load, and a case without closedBy stores none' do
      mutate = lambda do |deduction, s|
        deduction['quests'][ROSS]['closedBy'] = 'pq_ross_gone'
        deduction['quests'][ROSS]['closedText'] = 'Ross has gone home.'
        s['globalVariables']['pq_ross_gone'] = false
      end
      game = game_for(mutate: mutate)
      game.player_state.delete('serverQuestClosedByGlobals')
      game.save!
      game.reload.ensure_current_format!
      assert_equal ['pq_ross_gone'], game.reload.player_state['serverQuestClosedByGlobals']
      assert_not game_for.reload.player_state.key?('serverQuestClosedByGlobals')
    end

    test 'refusals: no case, no quest, not offered, steps, item, closed' do
      game = game_for
      assert_equal 'no quest', quest(game, 'nobody')['error']
      assert_response :unprocessable_entity
      assert_equal 'steps', quest(game, ROSS)['error']
      ready = game_for(ready: [READY[ROSS]], extra: { 'inventory' => [] })
      assert_equal 'item not held', quest(ready, ROSS)['error']
      unmet = game_for(ready: [READY[ROSS]], extra: { 'encounteredNPCs' => [] })
      unmet.player_state['encounteredNPCs'] = []
      unmet.save!
      assert_equal 'not offered', quest(unmet, ROSS)['error']
      closed = game_for(ready: [READY[ROSS]], extra: { 'inventory' => [ITEM.call('pq_stick')], 'deduction' => { 'v' => 1, 'earned' => [], 'closed' => true } })
      assert_equal 'case closed', quest(closed, ROSS)['error']
      assert_nil game.reload.player_state.dig('deduction', 'quests')
      plain = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: DeductionCaseScenario.scenario)
      assert_equal 'no case', quest(plain, ROSS)['error']
      assert_response :not_found
    end

    test 'the quest hand-in takes the item by id, never a client-added object or a type match' do
      stick = ITEM.call('pq_stick')
      { 'client-added' => stick.merge('clientAdded' => true),
        'type only' => { 'id' => 'other', 'type' => 'pq_stick', 'scenarioData' => { 'id' => 'other', 'type' => 'pq_stick' } } }.each do |label, item|
        game = game_for(ready: [READY[ROSS]], extra: { 'inventory' => [item] })
        assert_equal 'item not held', quest(game, ROSS)['error'], label
      end
      [stick, { 'id' => 'pq_stick', 'type' => 'usb', 'name' => 'Stick' }].each do |item|
        game = game_for(ready: [READY[ROSS]], extra: { 'inventory' => [item] })
        quest(game, ROSS)
        assert_response :ok, "#{item.inspect}: #{response.body}"
      end
    end

    test 'the refusals read the same for the cultist and an innocent' do
      a = game_for(ready: [READY[VALE]])
      b = game_for(ready: [READY[ROSS]])
      assert_equal quest(a, VALE).except('case'), quest(b, ROSS).except('case')
    end

    def handed(who, items)
      game_for(ready: [READY[who]], extra: { 'inventory' => items.map { |i| ITEM.call(i) } })
    end

    test 'an innocent hand-in earns four cells, pays the reward and does not reveal' do
      game = handed(ROSS, ['pq_stick'])
      body = quest(game, ROSS)
      assert_response :ok
      assert_equal 4, body['facts'].size
      g = globals(game)
      assert_equal true, g['pq_ded_pq_ross_handed']
      assert_equal true, g['pq_ded_pq_ross_tool']
      assert_nil g['pq_ded_pq_ross_revealed']
      assert_equal 1, g['pq_gate_count']
      assert_equal true, g['pq_seal'] # gate 1 in this scenario
      types = body['effects'].flat_map { |e| e['actions'].map { |a| a['type'] } }
      assert_includes types, 'remove_item'
      assert_not_includes types, 'quest_reveal'
    end

    test 'the cultist hand-in reveals, and only the cultist' do
      game = handed(VALE, ['pq_slides'])
      body = quest(game, VALE)
      assert_response :ok
      types = body['effects'].flat_map { |e| e['actions'].map { |a| a['type'] } }
      assert_includes types, 'quest_reveal'
      # the browser sets pq_<quest>_seen when its reveal chat is closed early, so the action names the quest
      reveal = body['effects'].flat_map { |e| e['actions'] }.find { |a| a['type'] == 'quest_reveal' }
      assert_equal VALE, reveal['quest']
      assert_equal true, globals(game)['pq_ded_pq_vale_revealed']
      assert_equal 0, globals(game)['pq_gate_count']
      assert_nil globals(game)['pq_seal']
    end

    # B2: tideEvents.bringForward hangs on helped, so it is the cultist hand-in only
    test 'helped is written on the cultist hand-in only, never for an innocent' do
      game = handed(VALE, ['pq_slides'])
      quest(game, VALE)
      assert_equal true, globals(game)['pq_ded_pq_vale_helped']
      innocent = handed(ROSS, ['pq_stick'])
      quest(innocent, ROSS)
      assert_nil globals(innocent)['pq_ded_pq_ross_helped']
      assert_nil globals(innocent)['pq_ded_pq_ross_revealed']
    end

    test 'helped and lost are server-owned: a forged sync does not set them' do
      game = game_for
      %w[pq_ded_pq_vale_helped pq_ded_pq_ross_helped pq_ded_pq_vale_lost pq_ded_pq_ross_lost].each do |name|
        assert game.server_owned_global_name?(name), name
      end
      put sync_state_game_url(game), params: { globalVariables: { pq_ded_pq_vale_helped: true, pq_ded_pq_ross_lost: true } },
                                     as: :json
      assert_nil globals(game)['pq_ded_pq_vale_helped']
      assert_nil globals(game)['pq_ded_pq_ross_lost']
    end

    test 'a repeat hand-in replays and runs nothing twice' do
      game = handed(ROSS, ['pq_stick'])
      quest(game, ROSS)
      saved = game.reload.player_state.deep_dup
      again = quest(game, ROSS)
      assert_response :ok
      assert_equal 4, again['facts'].size
      assert_equal saved['deduction']['quests'], game.reload.player_state['deduction']['quests']
      assert_equal 1, game.player_state['deduction']['quests'].size
    end

    # B2: a repeated POST answers 200 but adds no tide, grants no reward and removes nothing twice
    test 'a repeat hand-in adds no tide and grants no reward twice, for both roles' do
      [[ROSS, 'pq_stick'], [VALE, 'pq_slides']].each do |who, item|
        game = handed(who, [item])
        quest(game, who)
        before = game.reload.player_state.slice('doom', 'deduction', 'inventory', 'globalVariables').deep_dup
        level = Game.new(scenario_data: game.scenario_data, player_state: game.player_state).doom_level
        2.times do
          again = quest(game, who)
          assert_response :ok
          assert_equal 4, again['facts'].size
        end
        after = game.reload.player_state
        assert_equal before['doom'], after['doom'], "#{who}: the doom record is untouched"
        assert_equal level, Game.new(scenario_data: game.scenario_data, player_state: after).doom_level
        assert_equal before['deduction']['quests'], after['deduction']['quests']
        assert_equal before['inventory'], after['inventory'], "#{who}: nothing removed or given again"
        assert_equal before['globalVariables'].except('ded_ran:q:' + who), after['globalVariables'].except('ded_ran:q:' + who)
      end
    end

    test 'the browser never gets a per-member doom source id in the recent tide entries' do
      game = handed(VALE, ['pq_slides'])
      body = quest(game, VALE)
      assert body.dig('doom', 'recent').nil? || body['doom']['recent'].none? { |e| e.key?('source') }
      recent = bootstrap(game).dig('savedDoom', 'recent')
      assert recent.present?, 'the reveal rose the tide'
      assert recent.none? { |e| e.key?('source') }, 'no server-only source id ships'
      assert_equal 20, recent.last['amount']
      assert_equal "revealed_#{VALE}", game.reload.player_state['doom']['recent'].last['source'], 'the stored record keeps its source'
    end

    def bootstrap(game)
      get scenario_game_url(game), as: :json
      assert_response :success
      response.parsed_body
    end

    # B1: the reveal is pending in the bootstrap until the browser marks it run, then it is gone and the member
    # is hidden for good by the server's own record (no reliance on the browser's visibility sync).
    test 'a pending reveal is in the bootstrap until acknowledged, then the cultist stays gone' do
      game = handed(VALE, ['pq_slides'])
      quest(game, VALE)
      b = bootstrap(game)
      pending = b['deductionEffects'].select { |e| e['token'] == "q:#{VALE}" }
      assert_equal 1, pending.size, 'the pending reveal replays on a reload'
      assert_includes pending.first['actions'].map { |a| a['type'] }, 'quest_reveal'
      assert_equal VALE, pending.first['actions'].find { |a| a['type'] == 'quest_reveal' }['quest'], 'the replay names its quest too'
      assert_not b.fetch('savedNpcVisibility', {}).key?(VALE), 'the member is still in the hall while the reveal is pending'

      # the browser marks the effect run when the forced chat STARTS: a reload mid-chat still replays the monologue
      game.reload
      game.player_state['globalVariables']["ded_ran:q:#{VALE}"] = true
      game.save!
      b = bootstrap(game)
      assert_equal 1, b['deductionEffects'].count { |e| e['token'] == "q:#{VALE}" }, 'mid-chat reload replays the reveal'
      assert_not b.fetch('savedGlobalVariables', {}).key?("ded_ran:q:#{VALE}"), 'the run mark is withheld so the browser replays'
      assert_not b.fetch('savedNpcVisibility', {}).key?(VALE), 'the member stays until the chat finished'
      quest(game, ROSS) # any deduction request prunes run effects: the unfinished reveal must survive it
      assert_equal 1, game.reload.player_state['deduction']['effects'].count { |e| e['token'] == "q:#{VALE}" }

      # the chat's last line sets pq_<s>_seen: now the reveal is done
      game.player_state['globalVariables']["pq_#{VALE}_seen"] = true
      game.save!
      b = bootstrap(game)
      assert_empty b['deductionEffects'].select { |e| e['token'] == "q:#{VALE}" }, 'no replay once the reveal was seen'
      assert_equal false, b['savedNpcVisibility'][VALE], 'the departure is server-backed'
    end

    test 'an innocent hand-in never hides the member, whatever the browser marks' do
      game = handed(ROSS, ['pq_stick'])
      quest(game, ROSS)
      game.reload
      game.player_state['globalVariables']["ded_ran:q:#{ROSS}"] = true
      game.save!
      assert_not bootstrap(game).fetch('savedNpcVisibility', {}).key?(ROSS)
    end

    test 'the doom source of each role lands with its own sign' do
      ross = handed(ROSS, ['pq_stick'])
      quest(ross, ROSS)
      vale = handed(VALE, ['pq_slides'])
      quest(vale, VALE)
      down = ross.reload.player_state['doom']
      up = vale.reload.player_state['doom']
      assert down && up, 'doom records exist'
      assert_operator Game.new(scenario_data: ross.scenario_data, player_state: ross.player_state).doom_level.to_i,
                      :<=, Game.new(scenario_data: vale.scenario_data, player_state: vale.player_state).doom_level.to_i
    end

    test 'staff hand-in earns no cells, pays its reward and counts to nothing' do
      game = game_for(extra: { 'globalVariables' => { 'pq_briefed' => true }, 'inventory' => [ITEM.call('player_phone')] })
      body = quest(game, 'ded_pq_handler')
      assert_response :ok
      assert_equal({}, body['facts'])
      assert_equal true, globals(game)['pq_ded_pq_handler_handed']
      assert_nil globals(game)['pq_ded_pq_handler_revealed']
    end

    test 'handInCap: nil is no cap, 2 refuses the third member hand-in with the same body for both roles' do
      cap = ->(d, _s) { d['roleSets']['rules']['handInCap'] = 2 }
      states = READY.values.reduce({}) { |m, h| m.merge(h) { |_, a, b| a.is_a?(Array) ? a + b : a.merge(b) } }
      items = %w[pq_slides pq_stick pq_trace].map { |i| ITEM.call(i) } + states['inventory']
      game = game_for(extra: states.merge('inventory' => items), mutate: cap)
      assert_nil quest(game, ROSS)['error']
      assert_nil quest(game, NKEM)['error']
      body = quest(game, VALE)
      assert_equal 'cap', body['error']
      assert_equal 2, game.reload.player_state['deduction']['quests'].size
      open_game = game_for(extra: states.merge('inventory' => items))
      [ROSS, NKEM, VALE].each { |m| assert_nil quest(open_game, m)['error'], m }
    end

    test 'the seal needs the second innocent when the gate is 2' do
      states = READY.values.reduce({}) { |m, h| m.merge(h) { |_, a, b| a.is_a?(Array) ? a + b : a.merge(b) } }
      items = %w[pq_slides pq_stick pq_trace].map { |i| ITEM.call(i) } + states['inventory']
      game = game_for(extra: states.merge('inventory' => items), mutate: ->(d, _s) { d['gate'] = 2 })
      quest(game, ROSS)
      assert_equal 1, globals(game)['pq_gate_count']
      assert_nil globals(game)['pq_seal']
      quest(game, VALE)
      assert_nil globals(game)['pq_seal']
      quest(game, NKEM)
      assert_equal 2, globals(game)['pq_gate_count']
      assert_equal true, globals(game)['pq_seal']
    end

    test 'pq globals are server-owned: a forged sync does not set them' do
      game = game_for
      %w[pq_ded_pq_vale_revealed pq_ded_pq_ross_handed pq_gate_count pq_seal].each do |name|
        assert game.server_deduction_global_names.include?(name), name
        assert game.server_owned_global_name?(name), name
      end
    end

    test 'the public view carries only the whitelisted quest keys' do
      game = game_for
      view = game.deduction_public_view(game.deduction_config)
      assert_equal [VALE, ROSS, NKEM, 'ded_pq_handler'].sort, view['quests'].keys.sort
      view['quests'].each_value { |q| assert_empty q.keys - DeductionCase::PUBLIC_QUEST_KEYS }
      %w[steps cells reward onReveal countsToGate].each { |k| assert_not_includes view.to_json, "\"#{k}\"", k }
      assert_not_includes view.to_json, 'quest_reveal'
    end

    test 'step labels are public, step kind and id stay private, whoever is dealt the circle' do
      label = ->(i) { "Step label #{i}" }
      mutate = lambda do |ded, _s|
        ded['quests'].each_value do |q|
          q['steps'].each_with_index { |st, i| st['label'] = label.call(i) }
        end
      end
      %w[A B].each do |fx|
        game = game_for(fixture: fx, extra: { 'inventory' => [] }, mutate: mutate)
        [game.deduction_public_view(game.deduction_config)].each do |view|
          view['quests'].each_value do |q|
            assert_equal [label.call(0), label.call(1)], q['stepLabels'], "fixture #{fx}: labels sent"
            assert_empty q.keys - DeductionCase::PUBLIC_QUEST_KEYS, "fixture #{fx}: only public keys"
          end
          json = view['quests'].to_json
          %w[pq_laptop pq_case pq_ross_talked pq_door_log pq_tablet].each { |id| assert_not_includes json, id, "#{id} stays private" }
          %w[kind signed_in unlocked log_read].each { |k| assert_not_includes json, "\"#{k}\"", k }
        end
      end
    end

    test 'a quest with no step labels sends no stepLabels' do
      game = game_for
      game.deduction_public_view(game.deduction_config)['quests'].each_value { |q| assert_not q.key?('stepLabels') }
    end

    test 'favour stays unchanged for a case without quests' do
      s = DeductionCaseScenario.scenario
      assert_nil s.dig('social', 'deduction', 'quests')
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
      post deduction_quest_game_url(game), params: { suspect: 'ded_a' }, as: :json
      assert_response :not_found
      assert_not game.deduction_client_case.key?('quests')
    end

    test 'the doom source amounts equal roleSets.tide, so a retune cannot drift' do
      s = scenario
      tide = s.dig('social', 'deduction', 'roleSets', 'tide')
      sources = s.dig('doom', 'sources')
      [VALE, ROSS, NKEM].each do |m|
        assert_equal tide['reveal'], sources.dig("revealed_#{m}", 'amount'), "revealed_#{m}"
        assert_equal tide['help'], sources.dig("helped_#{m}", 'amount'), "helped_#{m}"
      end
      assert_equal tide['staff'], sources.dig('helped_ded_pq_handler', 'amount')
    end

    test 'every quest source an action names exists in doom.sources, and each quest_reveal npc has its replay mapping as a chat' do
      s = scenario
      named = s['social']['deduction']['quests'].values.flat_map { |q| Array(q['reward']) + Array(q['onReveal']) }
                                             .select { |a| a['type'] == 'doom_add' }.map { |a| a['source'] }
      assert_empty named - s['doom']['sources'].keys
      npcs = s['rooms'].values.flat_map { |r| Array(r['npcs']) }.to_h { |n| [n['id'], n] }
      [VALE, ROSS, NKEM].each do |m|
        map = npcs[m]['eventMappings'].find { |e| e['eventPattern'] == "quest_reveal:#{m}" }
        assert_equal 'person-chat', map['conversationMode'], "#{m} replay opens a chat, not a bark"
      end
    end

    # PQ S6b: the Quests page's step ticks. Read-only, the same shape for every member in every deal.
    test 'quest_steps answers the two ticks per quest and stores nothing' do
      game = game_for(ready: [READY[VALE]])
      before = game.reload.player_state.to_json
      post deduction_quest_steps_game_url(game), params: {}, as: :json
      assert_response :ok
      steps = response.parsed_body['steps']
      assert_equal [true, true], steps[VALE]
      assert_equal [false, false], steps[ROSS]
      assert_equal [VALE, ROSS, NKEM, 'ded_pq_handler'].sort, steps.keys.sort
      assert_equal %w[itemIn steps], response.parsed_body.keys.sort
      assert_equal before, game.reload.player_state.to_json
    end

    # T4 1b: the Quests page can say the item is still in a container, but only one the player has unlocked
    test 'quest_steps names the opened container that still holds a quest item, and nothing else' do
      post deduction_quest_steps_game_url(game_for(ready: [READY[VALE]])), params: {}, as: :json
      assert_equal({ VALE => 'Slide case' }, response.parsed_body['itemIn'], 'the slide case is unlocked and the slides are still in it')
      post deduction_quest_steps_game_url(game_for), params: {}, as: :json
      assert_not response.parsed_body.key?('itemIn'), 'a container the player has not opened is never named'
      post deduction_quest_steps_game_url(game_for(ready: [READY[VALE]], extra: { 'inventory' => [ITEM.call('pq_slides')] })), params: {}, as: :json
      assert_not response.parsed_body.key?('itemIn'), 'taken: nothing to say'
    end

    # T4 1a scenario case: the slide case lists pq_vale_w in routeFacts and still holds the slides
    test 'the opened slide case is not flagged held while the slides are still inside' do
      earned = { 'deduction' => { 'v' => 1, 'earned' => %w[pq_vale_w] } }
      case_of = lambda do |game|
        get room_game_url(game, room_id: 'pq_hall')
        assert_response :success
        (response.parsed_body.dig('room', 'objects') || response.parsed_body['objects']).find { |o| o['id'] == 'pq_case' }
      end
      assert_not case_of.call(game_for(ready: [READY[VALE]], extra: earned)).key?('routeHeld'), 'the slides are still in the case'
      taken = earned.merge('inventory' => [ITEM.call('pq_slides')])
      assert_equal true, case_of.call(game_for(ready: [READY[VALE]], extra: taken))['routeHeld'], 'slides taken: nothing left there'
    end

    test 'quest_steps answers the same bytes whoever is dealt the circle' do
      # Vale is the cultist in fixture A and innocent in B; Ross is the other way round. Same progress, same body.
      bodies = %w[A B].map do |fx|
        game = game_for(fixture: fx, ready: [READY[VALE], READY[ROSS]])
        post deduction_quest_steps_game_url(game), params: {}, as: :json
        assert_response :ok
        response.body
      end
      assert_equal bodies.first, bodies.last
      steps = JSON.parse(bodies.first)['steps']
      assert_equal [true, true], steps[VALE]
      assert_equal [true, true], steps[ROSS]
      assert_equal [false, false], steps[NKEM]
    end

    # B2: roleSets.rules.questConfirm reaches the browser as the author wrote it, and reads the same in every deal
    def confirm_setting(value)
      ->(d, _s) { d['roleSets']['rules']['questConfirm'] = value }
    end

    test 'questConfirm: absent sends nothing; vouch and an own text reach the public view the same in every deal' do
      assert_nil game_for.deduction_public_view(game_for.deduction_config)['questConfirm']
      own = { 'heading' => 'Lend <item>?', 'body' => 'Sure?', 'confirm' => 'Lend it', 'cancel' => 'Not now', 'extra' => 'x' }
      ['vouch', own].each do |setting|
        views = %w[A B].map do |fx|
          g = game_for(fixture: fx, mutate: confirm_setting(setting))
          g.deduction_public_view(g.deduction_config)['questConfirm']
        end
        assert_equal views.first, views.last
        assert_equal(setting == 'vouch' ? 'vouch' : own.except('extra'), views.first)
      end
      get scenario_game_url(game_for(mutate: confirm_setting('vouch')))
      assert_equal 'vouch', response.parsed_body.dig('social', 'deduction', 'questConfirm')
    end

    test 'questConfirm: a malformed setting sends nothing' do
      [true, 'yes', [], { 'body' => 'x' }, { 'body' => 'x', 'confirm' => 'y', 'cancel' => '' },
       { 'body' => 'x', 'confirm' => 'y', 'cancel' => 'z', 'heading' => 3 }].each do |bad|
        g = game_for(mutate: confirm_setting(bad))
        assert_nil g.deduction_public_view(g.deduction_config)['questConfirm'], bad.inspect
      end
    end

    test 'questConfirm: a topic-clue case reads topicClues.questConfirm, never the roleSets one' do
      own = { 'body' => 'Sure?', 'confirm' => 'Lend it', 'cancel' => 'Not now' }
      both = { 'roleSets' => { 'rules' => { 'questConfirm' => 'vouch' } } }
      ['vouch', own].each do |setting|
        config = both.merge('topicClues' => { 'questConfirm' => setting })
        assert_equal setting, DeductionCase.quest_confirm_setting(config)
      end
      assert_nil DeductionCase.quest_confirm_setting(both.merge('topicClues' => {}))
    end

    test 'questConfirm leaves the hand-in route as it was: the server never asks' do
      game = handed(ROSS, ['pq_stick'])
      game.scenario_data['social']['deduction']['roleSets']['rules']['questConfirm'] = 'vouch'
      game.save!
      quest(game, ROSS)
      assert_response :ok
      assert_equal true, globals(game)['pq_ded_pq_ross_handed']
    end

    test 'quest_steps on another player\'s game is refused like the other per-game routes, and writes nothing' do
      theirs = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:other_user),
                                            state: { 'encounteredNPCs' => [VALE, ROSS, NKEM] }, scenario: scenario)
      before = theirs.reload.player_state.to_json
      post deduction_quest_game_url(theirs), params: { suspect: VALE }, as: :json
      refusal = [response.status, response.body]
      assert_response :forbidden, 'the existing quest route refuses a non-owner'
      post deduction_quest_steps_game_url(theirs), params: {}, as: :json
      assert_equal refusal, [response.status, response.body], 'quest_steps refuses the same way'
      assert_no_match(/steps/, response.body)
      assert_equal before, theirs.reload.player_state.to_json
    end

    test 'quest_steps is a 404 for a case without quests' do
      s = DeductionCaseScenario.scenario
      assert_nil s.dig('social', 'deduction', 'quests')
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
      post deduction_quest_steps_game_url(game), params: {}, as: :json
      assert_response :not_found
    end
  end
end
