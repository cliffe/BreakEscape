require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# accusation.searchBody (KO rule, brief KO1): a member's KO settles nothing until the player searches the body. The
# search is the settle (`search: true`); before it nothing the browser can read differs by role. test_pq_quests, fixture
# A (ded_pq_vale is the cultist, ded_pq_ross innocent) and fixture B (ded_pq_ross is the cultist).
module BreakEscape
  class DeductionBodySearchTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    VALE = 'ded_pq_vale'.freeze
    ROSS = 'ded_pq_ross'.freeze
    NKEM = 'ded_pq_nkem'.freeze
    HANDLER = 'ded_pq_handler'.freeze
    OLD = 10_000
    SEARCH_ON = ->(d, _s) { d['accusation']['searchBody'] = true }

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario(fixture: 'A', search: true)
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      game = Game.new(scenario_data: data)
      game.deal_deduction_case!(seed: nil, fixture: fixture)
      s = game.scenario_data
      SEARCH_ON.call(s['social']['deduction'], s) if search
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

    def accuse_and_ko(game, who, age: true)
      call(game, :accuse, suspect: who)
      game.reload.player_state['npcHostility'] = (game.player_state['npcHostility'] || {}).merge(who => { 'ko' => true })
      game.player_state['deduction']['accusations'][who]['at'] -= OLD if age
      game.save!
    end

    def acc(game, who)
      game.reload.player_state.dig('deduction', 'accusations', who)
    end

    def level(game)
      Game.new(scenario_data: game.scenario_data, player_state: game.reload.player_state).doom_level
    end

    def globals(game)
      game.reload.player_state['globalVariables']
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    test 'searching a beaten cultist settles him and gives his four cells' do
      game = game_for
      accuse_and_ko(game, VALE)
      assert_equal 'not_searched', call(game, :settle, suspect: VALE)['reason']
      body = call(game, :settle, suspect: VALE, search: true)
      assert_response :ok
      assert body['ok'] && body['settled']
      assert_equal 4, body['facts'].size
      assert_equal %w[settled beaten], acc(game, VALE).values_at('state', 'result')
      assert_equal true, globals(game)["pq_#{VALE}_revealed"]
      assert_equal 23 - 12, level(game)
      assert_equal 4, (earned(game) & %w[pq_vale_w pq_vale_o pq_vale_b pq_vale_m]).size
    end

    test 'searching a knocked-out innocent gives no cell, and every penalty lands' do
      game = game_for(extra: { 'globalVariables' => { "pq_#{ROSS}_tool" => true } })
      accuse_and_ko(game, ROSS)
      body = call(game, :settle, suspect: ROSS, search: true)
      assert body['ok'] && body['settled']
      assert_equal({}, body['facts'])
      assert_equal %w[settled wronged], acc(game, ROSS).values_at('state', 'result')
      assert_equal 23 + 25, level(game)
      g = globals(game)
      assert_equal true, g["pq_#{ROSS}_wronged"]
      assert_equal false, g["pq_#{ROSS}_tool"]
      assert_equal [], earned(game) & %w[pq_ross_w pq_ross_o pq_ross_b pq_ross_m]
    end

    test 'a settle without search is refused and writes nothing; auto counts as a search' do
      game = game_for
      accuse_and_ko(game, VALE)
      before = game.reload.player_state.deep_dup
      assert_equal({ 'ok' => false, 'reason' => 'not_searched' }, call(game, :settle, suspect: VALE).slice('ok', 'reason'))
      assert_response :unprocessable_entity
      assert_equal 'not_searched', call(game, :settle, suspect: VALE, lost: true)['reason'], 'a lost call on a downed member'
      assert_equal before, game.reload.player_state
      assert_equal 4, call(game, :settle, suspect: VALE, search: true, auto: true)['facts'].size
    end

    test 'before the search, the case view, bootstrap, sync answer and refusals are byte-equal for either role' do
      seen = %w[A B].map do |fixture| # ded_pq_ross is innocent in A, the cultist in B
        game = game_for(fixture: fixture)
        accuse_and_ko(game, ROSS)
        out = {}
        out[:settle] = (call(game, :settle, suspect: ROSS) && response.body)
        out[:case] = game.reload.deduction_client_case.to_json
        get scenario_game_url(game), as: :json
        boot = response.parsed_body
        out[:boot_case] = boot['deductionCase'].to_json
        out[:boot_globals] = boot['globalVariables'].to_json
        put sync_state_game_url(game), params: { globalVariables: { 'ink_gate' => true } }, as: :json
        out[:sync] = response.body
        out[:globals] = globals(game).to_json
        out[:doom] = game.reload.player_state['doom'].to_json
        out[:accusation] = acc(game, ROSS).except('at').to_json
        out
      end
      seen[0].each_key { |k| assert_equal seen[0][k], seen[1][k], "#{k} differs by role before the search" }
      assert_includes seen[0][:case], ROSS
    end

    test 'a page load does not settle an unsearched KO' do
      game = game_for
      accuse_and_ko(game, ROSS)
      assert_not game.reload.deduction_settle_due?
      get scenario_game_url(game), as: :json
      assert_response :ok
      assert_equal 'open', acc(game, ROSS)['state']
      assert_equal 23, level(game)
      assert_includes response.parsed_body['deductionCase']['fighting'], ROSS
    end

    # Step 4, server half: two members down at once, neither searched, then a reload. Both stay fighting and open; the
    # bootstrap settles neither; each search settles only its own member.
    test 'two members down and a reload: both open and fighting, and each search settles only its own' do
      game = game_for
      accuse_and_ko(game, VALE)
      accuse_and_ko(game, ROSS)
      assert_not game.reload.deduction_settle_due?
      get scenario_game_url(game), as: :json
      assert_response :ok
      assert_equal [ROSS, VALE], (response.parsed_body['deductionCase']['fighting'] & [ROSS, VALE]).sort
      assert_equal %w[open open], [acc(game, VALE)['state'], acc(game, ROSS)['state']]
      assert_equal 23, level(game)
      assert_equal 4, call(game, :settle, suspect: VALE, search: true)['facts'].size
      assert_equal 'open', acc(game, ROSS)['state'], 'searching one body settles only that member'
      assert_equal 23 - 12, level(game)
      get scenario_game_url(game), as: :json
      assert_equal [ROSS], response.parsed_body['deductionCase']['fighting'] & [ROSS, VALE]
      assert_equal({}, call(game, :settle, suspect: ROSS, search: true)['facts'])
      assert_equal %w[settled settled], [acc(game, VALE)['state'], acc(game, ROSS)['state']]
      assert_equal 23 - 12 + 25, level(game)
    end

    test 'a repeat search answers the same and applies nothing more' do
      game = game_for
      accuse_and_ko(game, VALE)
      first = call(game, :settle, suspect: VALE, search: true)
      again = call(game, :settle, suspect: VALE, search: true)
      assert_equal first['facts'], again['facts']
      assert_equal first['facts'], call(game, :settle, suspect: VALE)['facts'], 'once settled, a plain repeat answers too'
      innocent = game_for
      accuse_and_ko(innocent, ROSS)
      call(innocent, :settle, suspect: ROSS, search: true)
      assert_equal({}, call(innocent, :settle, suspect: ROSS, search: true)['facts'])
      assert_equal 23 - 12, level(game)
      assert_equal 1, game.reload.player_state.dig('doom', 'applied', "beat_#{VALE}").to_i
    end

    test 'a search under four seconds answers too_soon and leaves the record open' do
      game = game_for
      accuse_and_ko(game, VALE, age: false)
      assert_equal 'too_soon', call(game, :settle, suspect: VALE, search: true)['reason']
      assert_equal 'not_searched', call(game, :settle, suspect: VALE)['reason']
      assert_equal 'open', acc(game, VALE)['state']
      assert_equal 23, level(game)
    end

    test 'a lost fight is unchanged with the option on' do
      game = game_for
      call(game, :accuse, suspect: ROSS)
      body = call(game, :settle, suspect: ROSS, lost: true)
      assert body['ok'] && body['lost']
      assert_equal 'lost', acc(game, ROSS)['state']
      # the member's KO reaches the server after the lost call: he settles only when searched
      game.reload.player_state['npcHostility'] = { ROSS => { 'ko' => true } }
      game.player_state['deduction']['accusations'][ROSS]['at'] -= OLD
      game.save!
      assert_equal 'not_searched', call(game, :settle, suspect: ROSS)['reason']
      assert_equal 'wronged', call(game, :settle, suspect: ROSS, search: true) && acc(game, ROSS)['result']
    end

    # KO4 item 4: a member whose fight was lost and who is knocked out later. The case view lists him as fighting (so a
    # reload lays the spot), one search settles him, and each penalty lands once.
    def lose_then_ko(game, who)
      call(game, :accuse, suspect: who)
      assert call(game, :settle, suspect: who, lost: true)['lost']
      game.reload.player_state['npcHostility'] = (game.player_state['npcHostility'] || {}).merge(who => { 'ko' => true })
      game.player_state['deduction']['accusations'][who]['at'] -= OLD
      game.save!
    end

    def fighting(game)
      get scenario_game_url(game), as: :json
      assert_response :ok
      Array(response.parsed_body.dig('deductionCase', 'fighting'))
    end

    test 'a lost fight, then a KO: listed as fighting for the reload; one search beats a cultist, once' do
      game = game_for
      lose_then_ko(game, VALE)
      after_lost = level(game)
      assert_includes fighting(game), VALE
      assert_equal 'lost', acc(game, VALE)['state'], 'the reload settles nothing'
      assert_equal 4, call(game, :settle, suspect: VALE, search: true)['facts'].size
      assert_equal %w[settled beaten], acc(game, VALE).values_at('state', 'result')
      assert_equal after_lost - 12, level(game)
      again = call(game, :settle, suspect: VALE, search: true)
      assert_equal 4, again['facts'].size
      assert_equal after_lost - 12, level(game)
      assert_equal 1, game.reload.player_state.dig('doom', 'applied', "beat_#{VALE}").to_i
      assert_not_includes fighting(game), VALE
    end

    test 'a lost fight, then a KO: one search wrongs an innocent; the penalty lands once' do
      game = game_for
      lose_then_ko(game, ROSS)
      after_lost = level(game)
      assert_includes fighting(game), ROSS
      assert_equal({}, call(game, :settle, suspect: ROSS, search: true)['facts'])
      assert_equal %w[settled wronged], acc(game, ROSS).values_at('state', 'result')
      assert_equal after_lost + 25, level(game)
      call(game, :settle, suspect: ROSS, search: true)
      call(game, :settle, suspect: ROSS, lost: true)
      assert_equal after_lost + 25, level(game)
      assert_equal 'settled', acc(game, ROSS)['state']
    end

    test 'a lost fight still standing is not fighting; with the option off a lost KO is not listed either' do
      game = game_for
      call(game, :accuse, suspect: ROSS)
      call(game, :settle, suspect: ROSS, lost: true)
      assert_not_includes fighting(game), ROSS
      off = game_for(search: false)
      call(off, :accuse, suspect: ROSS)
      call(off, :settle, suspect: ROSS, lost: true)
      off.reload.player_state['npcHostility'] = { ROSS => { 'ko' => true } }
      off.save!
      assert_not_includes fighting(off), ROSS
    end

    # Go below on the seal with an unsearched cultist and an unsearched innocent down: both settle there, only the
    # cultist's cells come back, and the finale record (grades, tier, altar) is what the option-off game records.
    test 'go below settles every unsearched KO; only the cultist gives cells; the finale matches option off' do
      finales = [true, false].map do |search|
        game = game_for(search: search, extra: { 'globalVariables' => { 'pq_seal' => true } })
        accuse_and_ko(game, VALE)
        accuse_and_ko(game, ROSS)
        body = call(game, :go_below)
        assert body['ok'], body.inspect
        assert_equal %w[settled beaten], acc(game, VALE).values_at('state', 'result')
        assert_equal %w[settled wronged], acc(game, ROSS).values_at('state', 'result')
        if search
          assert_equal 4, body['facts'].size
          assert(body['facts'].values.all? { |f| f.dig('deduction', 'suspect') == VALE })
          assert_equal [], earned(game) & %w[pq_ross_w pq_ross_o pq_ross_b pq_ross_m]
        else
          assert_equal 8, body['facts'].size
        end
        assert_equal 23 - 12 + 25, level(game)
        [game.reload.player_state.dig('deduction', 'finale').except('at'), body['skippedTasks'], body['trigger']]
      end
      assert_equal finales[1], finales[0]
    end
  end
end
