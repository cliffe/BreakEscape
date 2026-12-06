# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'

module BreakEscape
  # POST se/lure_send (lure judge port, packet LJ-B; BreakEscape::LureSends over BreakEscape::LureJudge).
  # Driven through real requests on the small deduction case: the forum lure grants a_key_sighted (a
  # server-owned deduction global, standing in for a mailbox account), the collector lure needs an
  # item the player must really pick up.
  class SeLureSendTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    GOOD = { 'fromAccount' => 'guest', 'subject' => 'subj_renewal',
             'templates' => { 'pretext' => 'pre_hosting' }, 'slots' => { 'plan' => 'forum_hosting' } }.freeze
    DEALERS = { 'fromAccount' => 'guest', 'subject' => 'subj_enquiry',
                'templates' => { 'pretext' => 'pre_stock' }, 'slots' => { 'stock' => 'antiquarian_stock' } }.freeze

    def target(id, extra = {})
      { 'id' => id, 'address' => "#{id}@x.example", 'displayName' => id,
        'subjects' => [{ 'id' => 'subj_renewal', 'text' => 'r', 'topic' => 'forum' },
                       { 'id' => 'subj_enquiry', 'text' => 'e', 'topic' => 'books' }],
        'primedFor' => { 'trusts' => ['*'], 'distinctiveValues' => ['forum_hosting'], 'minDistinct' => 1 },
        'requiredFactors' => ['pretextRelevant'],
        'templateSets' => { 'pretext' => %w[pre_hosting pre_stock] } }.merge(extra)
    end

    def lure_scenario
      s = DeductionCaseScenario.scenario.deep_dup
      s['rooms']['lobby']['objects'].find { |o| o['id'] == 'drawer' }['contents'] <<
        { 'id' => 'roll', 'type' => 'notes', 'name' => 'Roll', 'takeable' => true }
      s['rooms']['lobby']['objects'] << { 'id' => 'vault', 'type' => 'safe', 'name' => 'Vault', 'locked' => true, 'lockType' => 'key',
                                          'contents' => [{ 'id' => 'locked_roll', 'type' => 'notes', 'name' => 'Locked roll', 'takeable' => true }] }
      s['rooms']['lobby']['npcs'] << { 'id' => 'ded_a', 'displayName' => 'A', 'npcType' => 'person' }
      s['triggers'] += [
        { 'id' => 't_roll', 'on' => 'item_picked_up:roll', 'where' => { 'itemId' => 'roll' },
          'actions' => [{ 'type' => 'grant_fact', 'fact' => 'oduya_fact' }] },
        { 'id' => 't_locked', 'on' => 'item_picked_up:locked_roll', 'where' => { 'itemId' => 'locked_roll' },
          'actions' => [{ 'type' => 'grant_fact', 'fact' => 'vault_fact' }] }
      ]
      social = s['social']
      social['intelFacts'].merge!(
        'host_fact' => { 'text' => 'h', 'label' => 'h', 'provides' => [{ 'type' => 'project', 'value' => 'forum_hosting' }] },
        'oduya_fact' => { 'text' => 'o', 'label' => 'o', 'provides' => [{ 'type' => 'project', 'value' => 'antiquarian_stock' }] },
        'vault_fact' => { 'text' => 'v', 'label' => 'v' }
      )
      social['templates'] = {
        'pre_hosting' => { 'part' => 'pretext', 'text' => '{plan}', 'slots' => [{ 'id' => 'plan', 'type' => 'project' }] },
        'pre_stock' => { 'part' => 'pretext', 'text' => '{stock}', 'slots' => [{ 'id' => 'stock', 'type' => 'project' }] },
        # offered only by lure_collector, and it implies the FORUM target's distinctive value
        'pre_trap' => { 'part' => 'pretext', 'text' => 'trap', 'slots' => [], 'implies' => [{ 'type' => 'project', 'value' => 'forum_hosting' }] }
      }
      social['mailClient'] = { 'accounts' => [{ 'id' => 'guest', 'address' => 'g@x.example', 'kind' => 'given' }] }
      social['phishTargets'] = [
        target('lure_forum', 'serverJudge' => true,
                             'outcome' => { 'setGlobal' => { 'lure_forum_landed' => true },
                                            'serverGrant' => [{ 'type' => 'set_global', 'key' => 'a_key_sighted', 'value' => true },
                                                              { 'type' => 'set_global', 'key' => 'client_writable', 'value' => true }] }),
        target('lure_collector', 'serverJudge' => true, 'requiresIntelToAttempt' => ['oduya_fact'],
                                 'primedFor' => { 'trusts' => ['*'], 'distinctiveValues' => ['antiquarian_stock'], 'minDistinct' => 1 },
                                 'templateSets' => { 'pretext' => %w[pre_stock pre_trap] },
                                 'outcome' => { 'setGlobal' => { 'lure_collector_landed' => true } }),
        target('lure_vault', 'serverJudge' => true, 'requiresIntelToAttempt' => ['vault_fact'],
                             'outcome' => { 'setGlobal' => { 'lure_vault_landed' => true } }),
        target('lure_odd', 'serverJudge' => true, 'primedFor' => { 'trusts' => ['someone'], 'distinctiveValues' => ['x'] },
                           'outcome' => { 'setGlobal' => { 'lure_odd_landed' => true } }),
        target('client_only', 'outcome' => { 'setGlobal' => { 'client_only_landed' => true } })
      ]
      s
    end

    def build(state = {}, scenario = lure_scenario)
      @game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:test_user),
                                           state: state, scenario: scenario)
    end

    def holding_host
      { 'earnedFacts' => ['host_fact'] }
    end

    def lure(message = GOOD, id = 'lure_forum')
      post se_lure_send_game_url(@game), params: message.merge('targetId' => id), as: :json
      response.parsed_body
    end

    def globals
      @game.reload.player_state['globalVariables'] || {}
    end

    def record(id = 'lure_forum')
      @game.reload.player_state.dig('seLureSends', id)
    end

    test 'a landed lure sets the landed global and the grant, and the answer carries both' do
      build(holding_host)
      body = lure
      assert_response :ok
      assert_equal true, body['landed']
      assert_equal 'landed', body['reason']
      assert_equal true, body.dig('serverGlobals', 'lure_forum_landed')
      assert_equal true, body.dig('serverGlobals', 'a_key_sighted')
      assert_equal true, globals['lure_forum_landed']
      assert_equal true, globals['a_key_sighted']
      assert_equal true, record['landed']
    end

    test 'M1: a pretext the target does not offer is refused, even when its implies would land this target' do
      build # holds nothing: only the foreign template's implies could land it
      lure(GOOD.merge('templates' => { 'pretext' => 'pre_trap' }, 'slots' => {}))
      assert_response :unprocessable_entity
      assert_equal 'bad_message', response.parsed_body['reason']
      assert_nil globals['lure_forum_landed']
      assert_nil globals['a_key_sighted']
      assert_equal false, record['landed']
      assert_equal 1, record['attempts'], 'the attempt is counted'
      # the same template on the target that does offer it is judged normally
      build('earnedFacts' => %w[host_fact oduya_fact])
      lure(DEALERS.merge('templates' => { 'pretext' => 'pre_trap' }), 'lure_collector')
      assert_response :ok
      assert_equal false, response.parsed_body['landed'], 'its implies value is the forum one, not the collector\'s'
    end

    test 'M1: a missing or non-string pretext pick is refused' do
      build(holding_host)
      lure(GOOD.merge('templates' => {}))
      assert_response :unprocessable_entity
      lure(GOOD.merge('templates' => { 'pretext' => ['pre_hosting'] }))
      assert_response :unprocessable_entity
      assert_equal 'bad_message', response.parsed_body['reason']
    end

    test 'a grant row naming a global the server does not own is skipped' do
      build(holding_host)
      lure
      assert_nil globals['client_writable']
    end

    test 'L3: a grant key outside the validator set (credit, worn, doom, another lure landed global) is skipped' do
      s = lure_scenario
      forum = s['social']['phishTargets'].find { |t| t['id'] == 'lure_forum' }
      forum['outcome']['serverGrant'] = [
        { 'type' => 'set_global', 'key' => 'a_key_sighted', 'value' => true },        # server-owned deduction global: granted
        { 'type' => 'set_global', 'key' => 'lure_collector_landed', 'value' => true }, # another target's landed global: skipped
        { 'type' => 'set_global', 'key' => 'credit_probe', 'value' => true }           # credit global: skipped
      ]
      build(holding_host, s)
      @game.player_state['serverCreditGlobals'] = ['credit_probe']
      @game.save!
      assert @game.reload.server_owned_global_name?('credit_probe'), 'the runtime set is wider than the validator set'
      body = lure
      assert_equal true, body['landed']
      assert_equal true, globals['a_key_sighted']
      assert_equal true, globals['lure_forum_landed']
      assert_nil globals['lure_collector_landed']
      assert_nil globals['credit_probe']
      assert_nil body.dig('serverGlobals', 'lure_collector_landed')
      assert_nil body.dig('serverGlobals', 'credit_probe')
    end

    test 'a correct pretext whose fact is not held is a miss, and grants nothing' do
      build
      body = lure
      assert_response :ok
      assert_equal false, body['landed']
      assert_equal 'missed', body['reason']
      assert_nil body['refused']
      assert_nil globals['lure_forum_landed']
      assert_nil globals['a_key_sighted']
    end

    test 'refusal: unknown target is a 404' do
      build(holding_host)
      lure(GOOD, 'no_such_target')
      assert_response :not_found
      assert_equal 'unknown_target', response.parsed_body['reason']
    end

    test 'a scenario target without serverJudge is a 404 and writes nothing' do
      build(holding_host)
      lure(GOOD, 'no_such_target')
      unknown = [response.status, response.parsed_body]
      lure(GOOD, 'client_only')
      assert_equal unknown, [response.status, response.parsed_body], 'L4: a real non-serverJudge id is indistinguishable from an invented one'
      assert_response :not_found
      assert_equal 'unknown_target', response.parsed_body['reason'], 'the same answer as an id the scenario does not have'
      assert_equal true, response.parsed_body['refused']
      assert_nil globals['client_only_landed']
      assert_nil record('client_only')
    end

    test 'refusal: a scenario without any serverJudge target is a 404' do
      s = lure_scenario
      s['social']['phishTargets'].each { |t| t.delete('serverJudge') }
      build(holding_host, s)
      lure
      assert_response :not_found
    end

    test 'refusal: unknown subject' do
      build(holding_host)
      lure(GOOD.merge('subject' => 'subj_made_up'))
      assert_response :unprocessable_entity
      assert_equal 'bad_message', response.parsed_body['reason']
      assert_nil globals['lure_forum_landed']
    end

    test 'refusal: a body the model bounds (unknown account, oversized slot)' do
      build(holding_host)
      lure(GOOD.merge('fromAccount' => 'not_an_account'))
      assert_response :unprocessable_entity
      assert_equal 'bad_message', response.parsed_body['reason']
      lure(GOOD.merge('slots' => { 'plan' => 'x' * 500 }))
      assert_response :unprocessable_entity
      assert_equal 'bad_message', response.parsed_body['reason']
    end

    test 'refusal: a send carrying a link is outside the judged shape' do
      s = lure_scenario
      s['social']['mailClient']['payloadKit'] = [{ 'id' => 'kit_l', 'kind' => 'link', 'label' => 'l' }]
      build(holding_host, s)
      lure(GOOD.merge('link' => 'kit_l'))
      assert_response :unprocessable_entity
      assert_equal 'bad_message', response.parsed_body['reason']
    end

    test 'refusal: a serverJudge target of an unsupported shape is not judged' do
      build(holding_host)
      lure(GOOD, 'lure_odd')
      assert_response :unprocessable_entity
      assert_equal 'bad_message', response.parsed_body['reason']
      assert_nil globals['lure_odd_landed']
    end

    test 'a tampered send without the intel is refused, even with a claimed fact in the body' do
      build
      lure(DEALERS.merge('earnedFacts' => ['oduya_fact'], 'heldFacts' => ['oduya_fact']), 'lure_collector')
      assert_response :unprocessable_entity
      assert_equal 'intel_missing', response.parsed_body['reason']
      assert_nil globals['lure_collector_landed']
      assert_nil @game.reload.player_state['earnedFacts']&.include?('oduya_fact') || nil
    end

    test 'a tampered inventory sync does not satisfy the intel gate' do
      build
      put sync_state_game_url(@game), params: { inventory: [{ 'id' => 'roll', 'type' => 'notes' }],
                                                globalVariables: { 'se_intel_oduya_fact' => true } }, as: :json
      lure(DEALERS, 'lure_collector')
      assert_response :unprocessable_entity
      assert_equal 'intel_missing', response.parsed_body['reason']
    end

    test 'the intel gate passes after a real pickup from an open container' do
      build
      post inventory_game_url(@game), params: { action_type: 'add', item: { type: 'notes', id: 'roll', name: 'Roll' } }, as: :json
      assert_response :ok
      lure(DEALERS, 'lure_collector')
      assert_response :ok
      assert_equal true, response.parsed_body['landed']
      assert_equal true, globals['lure_collector_landed']
    end

    test 'a pickup from a container the server has not seen opened is refused, so the intel stays unheld' do
      build
      post inventory_game_url(@game), params: { action_type: 'add', item: { type: 'notes', id: 'locked_roll', name: 'Locked roll' } }, as: :json
      assert_response :unprocessable_entity
      lure({ 'fromAccount' => 'guest', 'subject' => 'subj_renewal', 'templates' => { 'pretext' => 'pre_hosting' },
             'slots' => { 'plan' => 'forum_hosting' } }, 'lure_vault')
      assert_response :unprocessable_entity
      assert_equal 'intel_missing', response.parsed_body['reason']
    end

    test 'replay: the first landing wins, grants once, and a later send cannot un-land it' do
      build(holding_host)
      lure
      assert_equal 1, record['attempts']
      globals_before = globals.dup
      @game.reload.player_state['globalVariables'].delete('a_key_sighted')
      @game.save!
      body = lure(GOOD.merge('slots' => { 'plan' => 'wrong' })) # a send that would miss
      assert_response :ok
      assert_equal true, body['landed']
      assert_equal true, body['replay']
      assert_nil globals['a_key_sighted'], 'a replay must not grant again'
      assert_equal true, globals['lure_forum_landed']
      assert_equal 1, record['attempts']
      assert_equal globals_before.keys.sort - ['a_key_sighted'], globals.keys.sort
    end

    test 'the attempt cap: the 21st attempt is refused, even a would-be landing' do
      build(holding_host)
      miss = GOOD.merge('slots' => { 'plan' => 'wrong' })
      LureSends::ATTEMPT_CAP.times { lure(miss) }
      assert_equal LureSends::ATTEMPT_CAP, record['attempts']
      body = lure
      assert_response :too_many_requests
      assert_equal 'attempt_cap', body['reason']
      assert_nil globals['lure_forum_landed']
      assert_equal LureSends::ATTEMPT_CAP, record['attempts']
    end

    test 'refusal after the mission has concluded' do
      build(holding_host)
      @game.update!(mission_concluded_at: Time.current)
      body = lure
      assert_response :unprocessable_entity
      assert_equal 'case_closed', body['reason']
      assert_nil globals['lure_forum_landed']
    end

    # Restart after conclusion (slice 1b). The scenario declares no conclusion aim, so the column-only
    # test above reads concluded through legacy rule 1; these three use the key.
    test 'a restarted run is not refused with case_closed' do
      build(holding_host)
      @game.update_columns(mission_concluded_at: Time.current, status: 'completed', completed_at: Time.current)
      @game.player_state[Game::RUN_RESTARTED_KEY] = true
      @game.save!
      body = lure
      assert_response :ok
      assert_equal true, body['landed']
    end

    test 'a concluded run (key false) is refused with case_closed' do
      build(holding_host)
      @game.update_columns(mission_concluded_at: Time.current)
      @game.player_state[Game::RUN_RESTARTED_KEY] = false
      @game.save!
      body = lure
      assert_response :unprocessable_entity
      assert_equal 'case_closed', body['reason']
    end

    test 'a host Finish (status completed, no conclusion) is refused with case_closed' do
      build(holding_host)
      @game.update_columns(status: 'completed')
      body = lure
      assert_response :unprocessable_entity
      assert_equal 'case_closed', body['reason']
    end

    test 'no grant while the member the grant opens is knocked out' do
      build(holding_host.merge('encounteredNPCs' => ['ded_a'], 'npcHostility' => { 'ded_a' => { 'ko' => true } }))
      body = lure
      assert_response :unprocessable_entity
      assert_equal 'member_ko', body['reason']
      assert_nil globals['lure_forum_landed']
      assert_nil globals['a_key_sighted']
      assert_equal false, record['landed']
    end

    test 'L4: member_ko is answered before judging, so a miss and a would-be landing look the same' do
      build(holding_host.merge('encounteredNPCs' => ['ded_a'], 'npcHostility' => { 'ded_a' => { 'ko' => true } }))
      lure(GOOD.merge('slots' => { 'plan' => 'wrong' })) # would be a miss
      miss = [response.status, response.parsed_body]
      lure(GOOD) # would land
      assert_equal miss, [response.status, response.parsed_body]
      assert_equal 'member_ko', response.parsed_body['reason']
      lure(GOOD.merge('subject' => 'subj_made_up')) # not even a valid message gets a different answer
      assert_equal 'member_ko', response.parsed_body['reason']
    end

    test 'a se/lure_send against another player\'s game is refused and writes nothing' do
      theirs = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:other_user),
                                            state: holding_host, scenario: lure_scenario)
      post se_lure_send_game_url(theirs), params: GOOD.merge('targetId' => 'lure_forum'), as: :json
      assert_includes [401, 403, 404], response.status, "got #{response.status}: #{response.body}"
      assert_not_equal true, response.parsed_body['landed']
      theirs.reload
      assert_nil theirs.player_state['seLureSends']
      assert_nil (theirs.player_state['globalVariables'] || {})['lure_forum_landed']
    end

    test 'the landed global is server-owned for a sync write but readable by the client' do
      build(holding_host)
      assert @game.server_owned_global_name?('lure_forum_landed')
      assert @game.server_owned_global_name?('lure_collector_landed')
      assert_not @game.server_owned_global_name?('client_only_landed')
      assert @game.client_visible_global?('lure_forum_landed')
      put sync_state_game_url(@game), params: { globalVariables: { 'lure_forum_landed' => true, 'lure_collector_landed' => true } }, as: :json
      assert_nil globals['lure_forum_landed']
      assert_nil globals['lure_collector_landed']
      lure
      put sync_state_game_url(@game), params: { globalVariables: { 'lure_forum_landed' => false } }, as: :json
      assert_equal true, globals['lure_forum_landed'], 'a sync cannot un-set the landed global'
      assert_equal true, @game.client_visible_globals(globals)['lure_forum_landed']
    end

    def drop_memo!
      @game.reload.player_state.delete('serverLureGlobals')
      @game.save!
    end

    test 'L2: a game stored without the memo gets it on its next load, so the narrow sync path guards the landed global' do
      build(holding_host)
      assert_equal %w[lure_collector_landed lure_forum_landed lure_odd_landed lure_vault_landed],
                   @game.reload.player_state['serverLureGlobals']
      drop_memo!
      assert_nil @game.reload.player_state['serverLureGlobals']
      get scenario_game_url(@game) # any set_game route loads the game (ensure_current_format!)
      assert_equal 4, @game.reload.player_state['serverLureGlobals'].size
      put sync_state_game_url(@game), params: { globalVariables: { 'lure_forum_landed' => true } }, as: :json
      assert_nil globals['lure_forum_landed'], 'the narrow sync path must drop a write of the landed global'
    end

    test 'L2: a game reset seeds the memo again' do
      build(holding_host)
      drop_memo!
      @game.reload.reset_player_state!
      assert_equal 4, @game.reload.player_state['serverLureGlobals'].size
    end

    test 'L2: a game with no serverJudge target never gets a memo written' do
      s = lure_scenario
      s['social']['phishTargets'].each { |t| t.delete('serverJudge') }
      build({}, s)
      get scenario_game_url(@game)
      assert_nil @game.reload.player_state['serverLureGlobals']
    end

    test 'a client-judged target stays client-writable (the server change is inert for it)' do
      build(holding_host)
      put sync_state_game_url(@game), params: { globalVariables: { 'client_only_landed' => true } }, as: :json
      assert_equal true, globals['client_only_landed']
    end
  end
end
