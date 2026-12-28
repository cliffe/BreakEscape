require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../lib/break_escape/topic_clues_test'

# Personal quests slice 7a: report in, the finale stamp, the go-below effects, the finale payload and the credits, on
# test_pq_finale (one cultist; fixture A makes ded_pq_vale guilty, B and C make another member guilty).
module BreakEscape
  class DeductionFinaleTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_pq_finale/scenario.json.erb')
    VALE = 'ded_pq_vale'.freeze
    ROSS = 'ded_pq_ross'.freeze
    NKEM = 'ded_pq_nkem'.freeze
    HANDLER = 'ded_pq_handler'.freeze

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

    def globals(game)
      game.reload.player_state['globalVariables']
    end

    def finale(game)
      game.reload.player_state.dig('deduction', 'finale')
    end

    def level(game)
      Game.new(scenario_data: game.scenario_data, player_state: game.reload.player_state).doom_level
    end

    def room_json(game, id)
      get room_game_url(game, room_id: id)
      assert_response :success
      response.body
    end

    def revealed_extra(who = VALE, extra = {})
      { 'deduction' => { 'v' => 1, 'earned' => [], 'quests' => [who] },
        'globalVariables' => { "pq_#{who}_revealed" => true } }.merge(extra) { |_k, a, b| a.is_a?(Hash) ? a.merge(b) : b }
    end

    test 'report in tells the player only what the player has already earned: the flag, and only once all are revealed' do
      a = game_for(extra: revealed_extra)
      b = game_for
      call(a, :report_in)
      assert_response :ok
      assert_equal({ 'ok' => true, 'serverGlobals' => { 'pq_all_revealed' => true } }, response.parsed_body)
      call(b, :report_in)
      assert_response :ok
      assert_equal '{"ok":true}', response.body
      assert_equal true, globals(a)['pq_all_revealed']
      assert_not_equal true, globals(b)['pq_all_revealed']
    end

    test 'with accusation.reportIn false report in is refused the same way whether or not anyone is left' do
      off = ->(d, _s) { d['accusation']['reportIn'] = false }
      revealed = "pq_#{VALE}_revealed"
      seen = lambda do |extra|
        g = game_for(mutate: off, extra: extra)
        call(g, :report_in)
        report = [response.status, response.body]
        get scenario_game_url(g), as: :json
        assert_response :success
        boot = response.parsed_body
        boot['savedGlobalVariables']&.delete(revealed) # the reveal the player has already seen
        after_report = globals(g).except(revealed)
        before_seal = call(g, :go_below)['reason']
        g.reload.player_state['globalVariables']['pq_seal'] = true
        g.save!
        answer = call(g, :go_below)
        assert_equal 'seal', answer['trigger']
        [report, boot, after_report, before_seal, answer, finale(g).except('at'), globals(g).except(revealed)]
      end
      one_left = seen.call({})
      none_left = seen.call('globalVariables' => { revealed => true })
      assert_equal [404, '{"error":"no case"}'], none_left.first
      assert_equal 'no_trigger', none_left[3]
      one_left.zip(none_left).each { |a, b| assert_equal a, b }
    end

    test 'with accusation.reportIn false an earlier pq_all_revealed is not the all_revealed trigger' do
      g = game_for(mutate: ->(d, _s) { d['accusation']['reportIn'] = false },
                   extra: revealed_extra(VALE, 'globalVariables' => { 'pq_all_revealed' => true }))
      assert_equal 'no_trigger', call(g, :go_below)['reason']
    end

    test 'report in is the same for every deal until the cultist is revealed' do
      bodies = %w[A B C].map do |fx|
        g = game_for(fixture: fx)
        call(g, :report_in)
        [response.status, response.body, globals(g).slice('pq_all_revealed', 'pq_report_failed')]
      end
      assert_equal 1, bodies.uniq.size
    end

    test 'go below with every cultist revealed needs the report in first, then stamps the record and stores gb effects' do
      g = game_for(extra: revealed_extra)
      assert_equal 'no_trigger', call(g, :go_below)['reason']
      call(g, :report_in)
      body = call(g, :go_below)
      assert_response :ok
      assert_equal 'all_revealed', body['trigger']
      assert_equal true, body['finale']
      tokens = body['effects'].map { |e| e['token'] }
      assert_not_empty tokens
      assert(tokens.all? { |t| t.start_with?('gb:') })
      rec = finale(g)
      assert_equal %w[altar at credits fed lost mistakes standing tier tierIndex trigger wronged].sort, rec.keys.sort
      assert_equal [VALE], rec['altar']
      assert_equal true, globals(g)['pq_finale']
      assert_includes g.reload.player_state['unlockedRooms'], 'pq_undercroft'
      again = call(g, :go_below)
      assert_equal tokens, again['effects'].map { |e| e['token'] }, 'a repeat answers the same effects'
    end

    test 'the go-below effects carry no condition, cost or role' do
      g = game_for(extra: revealed_extra)
      call(g, :report_in)
      text = JSON.generate(call(g, :go_below)['effects'])
      assert_no_match(/"condition"|"cost"|"at":|guilty|innocent/, text)
    end

    test 'the finale tier follows the tide at 49/50, 69/70 and 99/100' do
      { 49 => 0, 50 => 1, 69 => 1, 70 => 2, 99 => 2, 100 => 3 }.each do |added, want|
        g = game_for(extra: { 'globalVariables' => { 'pq_seal' => true } })
        s = g.reload.player_state
        s['doom'] = (s['doom'] || {}).merge('added' => 0)
        g.save!
        base = level(g)
        g.reload.player_state['doom']['added'] = added - base
        g.save!
        assert_equal added, level(g), "the tide reads #{added}"
        call(g, :go_below)
        assert_response :ok
        assert_equal want, finale(g)['tierIndex'], "tide #{added}"
        assert_equal want, globals(g)['pq_tier_i']
      end
    end

    test 'a forged write of the finale globals is refused even from an old memo' do
      g = game_for(extra: { 'serverDeductionGlobals' => %w[pq_finale] })
      names = g.reload.server_deduction_global_names
      %w[pq_all_revealed pq_finale_tier pq_altar_waves pq_wrong_kos pq_finale].each { |n| assert_includes names, n }
    end

    test 'the undercroft payload before the stamp is identical across deals and holds no rite figure' do
      pin = { 'unlockedRooms' => %w[pq_undercroft] }
      bodies = %w[A B C].map { |fx| room_json(game_for(fixture: fx, extra: pin), 'pq_undercroft') }
      assert_equal 1, bodies.uniq.size
      assert_no_match(/ded_pq_rite_|pq_altar_/, bodies.first)
    end

    test 'the credits and the stamp are absent from the case view before the finale and present after' do
      g = game_for(extra: revealed_extra)
      view = g.reload.deduction_client_case
      assert_not view.key?('credits')
      assert_equal [], view['fighting']
      call(g, :report_in)
      call(g, :go_below)
      view = g.reload.deduction_client_case
      assert_kind_of Array, view['credits']
      assert_equal true, view['finale']
    end

    test 'the fighting list is the same for every deal while the same member is accused' do
      lists = %w[A B C].map do |fx|
        g = game_for(fixture: fx)
        call(g, :accuse, suspect: ROSS)
        [response.body, g.reload.deduction_client_case['fighting']]
      end
      assert_equal 1, lists.uniq.size
      assert_equal [ROSS], lists.first[1]
    end

    test 'the go-below answer carries the credits the stamp stored, and a repeat answers the same lines' do
      g = game_for(extra: revealed_extra)
      call(g, :report_in)
      body = call(g, :go_below)
      assert_kind_of Array, body['credits']
      assert_equal finale(g)['credits'], body['credits']
      assert_equal body['credits'], call(g, :go_below)['credits']
    end

    test 'a standing member put down at the rite changes the credits line and nothing else' do
      add = lambda do |ded, _s|
        ded['accusation']['credits'].each { |id, lines| lines['standing_downed'] = "#{id} put down" }
      end
      checked = %w[A B C].count do |fx|
        g = game_for(fixture: fx, mutate: add, extra: { 'globalVariables' => { 'pq_last_bell' => true } })
        call(g, :report_in)
        body = call(g, :go_below)
        stamped = finale(g)
        assert stamped, "#{fx}: the bell opens the rite"

        who = stamped['standing'].first
        next false unless who

        figure = g.scenario_data.dig('social', 'deduction', 'accusation', 'riteMembers', who)
        entry = body['credits'].find { |c| c['npc'] == who }
        assert_equal [figure, "#{who} put down"], entry.values_at('figure', 'downedLine')
        assert_equal stamped['credits'].find { |c| c['npc'] == who }['line'], entry['line'], 'still up'
        assert_equal stamped['standing'], body['credits'].select { |c| c.key?('figure') }.map { |c| c['npc'] }.sort,
                     'standing members only'

        g.reload.player_state['encounteredNPCs'] |= [figure]
        g.player_state['npcHostility'] = { figure => { 'ko' => true } }
        g.save!
        entry = g.reload.deduction_client_case['credits'].find { |c| c['npc'] == who }
        assert_equal({ 'npc' => who, 'line' => "#{who} put down" }, entry)
        assert_equal stamped, finale(g), 'the record, the mistakes and the grade stay'
        true
      end
      assert_operator checked, :>, 0, 'no fixture leaves a member standing'
    end

    test 'a member left standing at the stamp is among the departed, and one who was not is not' do
      g = game_for(extra: revealed_extra)
      assert_equal({}, g.reload.deduction_finale_departed_npcs, 'nothing departs before the stamp')
      call(g, :report_in)
      call(g, :go_below)
      rec = finale(g)
      departed = g.reload.deduction_finale_departed_npcs
      assert_equal rec['standing'].sort, departed.keys.sort
      assert(departed.values.all? { |v| v == false })
      assert_empty departed.keys & rec['altar'], 'a member at the altar is not sent upstairs'
    end

    test 'after go below a POST doom/add moves nothing' do
      add = ->(_cfg, s) { (s['doom']['sources'] ||= {})['e3_probe'] = { 'amount' => 7, 'reason' => 'A late noise' } }
      g = game_for(extra: revealed_extra, mutate: add)
      call(g, :report_in)
      call(g, :go_below)
      assert finale(g), 'the finale is stamped'
      before = [level(g), g.reload.player_state['doom'].slice('added', 'crossed', 'recent')]
      post doom_add_game_url(g), params: { source: 'e3_probe', n: 1 }, as: :json
      assert_equal before, [level(g), g.reload.player_state['doom'].slice('added', 'crossed', 'recent')], response.body
      # Quiet: a normal answer with the level unchanged, the allowance unspent, no reason recorded
      assert_response :ok
      assert_equal false, response.parsed_body['applied']
      assert_equal before[0], response.parsed_body.dig('doom', 'level')
      assert_not g.reload.player_state.dig('doom', 'applied').key?('e3_probe')
    end

    # ENG3: drift, a server-run source and a lost fight's list leave the settled meter alone; go below's own list does not
    E3_SOURCES = lambda do |ded, s|
      s['doom']['drift'] = { 'perMinute' => 6 }
      sources = (s['doom']['sources'] ||= {})
      { 'e3_probe' => 7, 'e3_srv' => 5, 'e3_gb' => 3, 'e3_lost' => 4 }.each { |id, n| sources[id] = { 'amount' => n, 'reason' => id } }
      acc = ded['accusation']
      acc['onGoBelow'] = acc['onGoBelow'].is_a?(Hash) ? acc['onGoBelow'] : {}
      acc['onGoBelow']['always'] = Array(acc['onGoBelow']['always']) + [{ 'type' => 'doom_add', 'source' => 'e3_gb' }]
      acc['onLost'] = [{ 'type' => 'doom_add', 'source' => 'e3_lost' }, { 'type' => 'set_global', 'key' => 'e3_lost_seen', 'value' => true }]
    end

    def meter(game)
      [level(game), game.reload.player_state['doom'].slice('added', 'applied', 'crossed', 'recent', 'activeMs', 'driftFromMs')]
    end

    def doom_tick(game, params = {})
      post doom_tick_game_url(game), params: params, as: :json
    end

    # The finale screen's reasons list and figures (POST deduction/rite)
    def rite_reasons(game)
      call(game, :rite).slice('level', 'drift', 'causes')
    end

    T0 = Time.zone.parse('2026-12-28 10:00:00')

    test 'before go below drift and every source still move the meter' do
      g = game_for(extra: revealed_extra, mutate: E3_SOURCES)
      start = level(g)
      travel_to(T0) { doom_tick(g) }
      travel_to(T0 + 50) { doom_tick(g) } # 50 s at 6/min
      assert_equal start + 5, level(g), 'drift'
      post doom_add_game_url(g), params: { source: 'e3_probe', n: 1 }, as: :json
      assert_equal true, response.parsed_body['applied']
      g.reload.apply_doom_source!('e3_srv', server: true)
      g.save!
      assert_equal start + 5 + 7 + 5, level(g), 'a browser source and a server-run one'
    end

    test 'go below still applies its own list, then drift and a server-run source move nothing; crossed marks stay' do
      g = game_for(extra: revealed_extra, mutate: E3_SOURCES)
      call(g, :report_in)
      base = nil
      travel_to(T0) do
        doom_tick(g)
        base = level(g)
        call(g, :go_below)
      end
      assert_equal base + 3, level(g), "go below's own doom_add applies after the stamp, as before"
      assert_equal 1, g.reload.player_state.dig('doom', 'applied', 'e3_gb')
      # A mark already crossed stays crossed (the freeze never clears one)
      g.reload.player_state['doom']['crossed'] |= ['e3_old_mark']
      g.save!
      before = meter(g)
      reasons = rite_reasons(g)
      assert_includes reasons['causes'].map { |c| c['reason'] }, 'e3_gb', 'the go-below rise is already listed at the stamp'
      travel_to(T0 + 50) { doom_tick(g) }
      assert_response :no_content
      assert_equal before, meter(g), 'drift stands still in the finale'
      assert_equal({ applied: false, reason: 'settled' }, g.reload.apply_doom_source!('e3_srv', server: true))
      g.save!
      assert_equal before, meter(g), 'a server-run source moves nothing in the finale'
      assert_includes g.reload.player_state.dig('doom', 'crossed'), 'e3_old_mark'
      assert_equal reasons, rite_reasons(g), 'the reasons list needs no new row after go below'
    end

    # A topic-clue game whose askCost feeds the meter. test_pq_finale has no topic clues, so it cannot take an ask.
    def ask_cost_game
      s = TopicCluesTest.config.deep_dup
      s['social']['deduction']['topicClues']['askCost'] = { 'doomSource' => 'ask' }
      s['startRoom'] = 'lobby'
      s['rooms'] = { 'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [],
                                  'npcs' => [{ 'id' => 's1', 'displayName' => 'S1', 'npcType' => 'person', 'gender' => 'female' }] } }
      s['doom'] = { 'label' => 'Tide', 'max' => 100, 'start' => 0, 'style' => 'tide',
                    'sources' => { 'ask' => { 'amount' => 5, 'reason' => 'You asked around', 'repeat' => 20 } }, 'thresholds' => [] }
      s['globalVariables'] = { 'doom_level' => 0 }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: s,
                          player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'inventory' => [],
                                          'encounteredNPCs' => ['s1'], 'globalVariables' => {} })
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => ['tc_s1_interests_0'] }
      game.save!
      game
    end

    # The ask route closes with the finale, so its askCost is never reached: a quiet 200 refusal
    test 'a POST deduction/ask after go below is refused as closed and moves nothing' do
      g = game_for(extra: revealed_extra)
      call(g, :report_in)
      call(g, :go_below)
      asking = ask_cost_game
      call(asking, :ask, speaker: 's1', about: 's2', topic: 'location', channel: 'person')
      assert_equal 5, level(asking), 'before the finale the ask costs'
      # The record go below stamped above, carried onto the topic-clue game
      asking.reload.player_state['deduction']['finale'] = finale(g)
      asking.player_state['globalVariables']['pq_finale'] = true
      asking.save!
      before = meter(asking)
      body = call(asking, :ask, speaker: 's1', about: 's3', topic: 'location', channel: 'person')
      assert_response :ok
      assert_equal({ 'asked' => false, 'reason' => 'closed' }, body)
      assert_equal before, meter(asking)
    end

    test 'a lost fight in the finale still runs the rest of its list, and its tide source moves nothing' do
      g = game_for(extra: revealed_extra, mutate: E3_SOURCES)
      call(g, :report_in)
      call(g, :go_below)
      call(g, :settle, suspect: ROSS, lost: true)
      assert_equal({ 'ok' => false, 'reason' => 'finale' }, response.parsed_body.slice('ok', 'reason'), 'the settle route refuses as before')
      # Reach the lost-fight list the way a lost settle does, with an open record in the finale
      g.reload.player_state['deduction']['accusations'] = { ROSS => { 'at' => 1, 'state' => 'open' } }
      g.save!
      before = meter(g)
      reasons = rite_reasons(g)
      answer = g.reload.send(:apply_lost_fight!, ROSS)
      assert_equal :ok, answer[:status], 'a refused tide source does not fail the request'
      assert_equal true, answer[:body][:lost]
      assert_equal true, globals(g)["pq_#{ROSS}_lost"]
      assert_equal true, globals(g)['e3_lost_seen'], 'the list runs on past its refused doom_add'
      assert_equal 1, g.reload.player_state.dig('deduction', 'lostFights', ROSS)
      assert_equal before, meter(g)
      assert_equal reasons, rite_reasons(g)
    end

    test 'a reload in the finale moves nothing: bootstrap, resume tick, later tick and the replayed send' do
      g = game_for(extra: revealed_extra, mutate: E3_SOURCES)
      call(g, :report_in)
      travel_to(T0) do
        doom_tick(g)
        call(g, :go_below)
      end
      before = meter(g)
      get scenario_game_url(g), as: :json
      assert_response :success
      assert_equal before[0], response.parsed_body.dig('savedDoom', 'level')
      travel_to(T0 + 40) { doom_tick(g, resume: true) }
      travel_to(T0 + 80) { doom_tick(g) }
      post doom_add_game_url(g), params: { source: 'e3_probe', n: 1 }, as: :json
      assert_response :ok
      assert_equal before, meter(g)
    end

    test 'a player who does not own the game is refused on report in, go below, accuse and settle, and nothing is written' do
      g = game_for(extra: revealed_extra)
      g.update!(player: break_escape_demo_users(:other_user))
      before = g.reload.player_state.deep_dup
      %i[report_in go_below accuse settle].each do |route|
        call(g, route, { suspect: VALE })
        assert_response :forbidden, "#{route} must refuse a player who does not own the game"
      end
      assert_equal before, g.reload.player_state, 'a refused call writes nothing'
      @player.update!(role: 'admin')
      call(g, :report_in)
      assert_response :success, 'an admin is allowed on a game they do not own'
    end

    test 'the altar is fed only when nobody but a cultist was rewarded, staff included' do
      g = game_for(extra: revealed_extra)
      call(g, :report_in)
      call(g, :go_below)
      assert_equal true, finale(g)['fed'], 'the cultist alone at the altar is a fed altar'
      h = game_for(extra: revealed_extra(VALE, 'deduction' => { 'v' => 1, 'earned' => [], 'quests' => [VALE, HANDLER] }))
      call(h, :report_in)
      call(h, :go_below)
      assert_equal false, finale(h)['fed'], 'a staff reward handed to an innocent stops the altar being fed'
    end

    %w[test_pq_finale test_pq_finale_wrongko].each do |name|
      test "#{name}: the seal and the last bell open the rite by themselves, and the handler offers Go below after a wrong call" do
        dir = Engine.root.join('scenarios', name)
        data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(dir.join('scenario.json.erb'))))
        trig = data['triggers'].index_by { |t| t['id'] }
        { 't_pq_seal' => 'pq_seal', 't_pq_last_bell' => 'pq_last_bell' }.each do |id, var|
          t = trig.fetch(id)
          assert_equal "global_variable_changed:#{var}", t['on']
          # Each of these globals turns true once, so a once trigger is fine here
          action = t['actions'].find { |a| a['type'] == 'open_rite' }
          assert_equal 'auto', action['trigger']
        end
        call = trig.fetch('t_pq_rite_call')
        assert_equal 'global_variable_changed:rite_call', call['on']
        # The engine treats a missing once as once per game: every Report in and Go below press must reopen the rite
        assert_equal false, call['once'], 't_pq_rite_call needs "once": false'
        ink = File.read(dir.join('ink/ded_pq_handler.ink'))
        assert_match(/pq_seal or pq_last_bell or pq_wrong_ko_finale/, ink)
        assert_no_match(/seal_call|bell_call/, ink, 'the rite opens by trigger now, not by a handler knot')
      end
    end

    GRADED = lambda do |ded, s|
      acc = ded['accusation']
      acc['fedAt'] = 4
      acc['grades'] = [{ 'max' => 0, 'id' => 'clean' }, { 'max' => 1, 'id' => 'costly' }, { 'max' => 3, 'id' => 'grim' }]
      acc['finaleGlobals'] = (acc['finaleGlobals'] || {}).merge('lodge_grade' => 'grade', 'lodge_lost_ids' => 'lost_ids')
      s['globalVariables'].merge!('lodge_grade' => '', 'lodge_lost_ids' => '')
    end

    def graded_game(fixture: 'A')
      game_for(fixture: fixture, mutate: GRADED,
               extra: { 'globalVariables' => { 'lodge_grade' => '', 'lodge_lost_ids' => '' } })
    end

    test 'grade and lost ids stay empty until the stamp, and a client cannot write them' do
      g = graded_game
      assert_equal %w[lodge_grade lodge_lost_ids], g.reload.server_deduction_global_names & %w[lodge_grade lodge_lost_ids]
      put sync_state_game_url(g), params: { globalVariables: { 'lodge_grade' => 'clean', 'lodge_lost_ids' => VALE } }, as: :json
      assert_equal({ 'lodge_grade' => '', 'lodge_lost_ids' => '' }, globals(g).slice('lodge_grade', 'lodge_lost_ids'))
      g.player_state['globalVariables']['pq_seal'] = true
      g.save!
      call(g, :go_below)
      assert_response :ok
      assert_equal({ 'lodge_grade' => 'costly', 'lodge_lost_ids' => VALE }, globals(g).slice('lodge_grade', 'lodge_lost_ids'))
    end

    test 'with graded endings the case view and payloads before the stamp are identical across deals' do
      pin = { 'unlockedRooms' => %w[pq_undercroft] }
      seen = %w[A B C].map do |fx|
        g = game_for(fixture: fx, mutate: GRADED, extra: pin.merge('globalVariables' => { 'lodge_grade' => '', 'lodge_lost_ids' => '' }))
        call(g, :accuse, suspect: ROSS)
        accused = response.body
        [accused, room_json(g, 'pq_undercroft'), g.reload.deduction_client_case, globals(g).slice('lodge_grade', 'lodge_lost_ids')]
      end
      assert_equal 1, seen.uniq.size
    end

    test 'test_pq_finale_graded ships graded endings, and a go below there writes the grade and the lost ids' do
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/test_pq_finale_graded/scenario.json.erb'))))
      dealer = Game.new(scenario_data: data)
      dealer.deal_deduction_case!(seed: nil, fixture: 'A')
      g = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: dealer.scenario_data,
                                       state: { 'encounteredNPCs' => [VALE, ROSS, NKEM, HANDLER], 'inventory' => [],
                                                'globalVariables' => { 'pq_seal' => true, 'lodge_grade' => '', 'lodge_lost_ids' => '' } })
      call(g, :go_below)
      assert_response :ok
      assert_equal 1, finale(g)['mistakes']
      assert_equal({ 'lodge_grade' => 'costly', 'lodge_lost_ids' => VALE }, globals(g).slice('lodge_grade', 'lodge_lost_ids'))
      assert_equal %w[lodge_grade lodge_lost_ids], data['exportGlobals']
    end

    test 'the rite answer has the same keys and no fed state whether or not going below now is a lost night' do
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/test_pq_finale_graded/scenario.json.erb'))))
      dealer = Game.new(scenario_data: data)
      dealer.deal_deduction_case!(seed: nil, fixture: 'A')
      g = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: dealer.scenario_data,
                                       state: { 'encounteredNPCs' => [VALE, ROSS, NKEM, HANDLER], 'inventory' => [],
                                                'globalVariables' => { 'pq_seal' => true, 'lodge_grade' => '', 'lodge_lost_ids' => '' } })
      call(g, :rite)
      assert_response :ok
      not_lost = response.parsed_body.keys.sort
      at = (Time.now.to_f * 1000).to_i - 60_000
      g.reload.player_state['deduction'] ||= {}
      g.player_state['deduction']['accusations'] = [ROSS, NKEM].to_h { |s| [s, { 'at' => at, 'state' => 'open' }] }
      g.player_state['npcHostility'] = [ROSS, NKEM].to_h { |s| [s, { 'ko' => true }] }
      g.save!
      call(g, :rite)
      assert_response :ok
      lost_night = response.parsed_body.keys.sort
      assert_equal not_lost, lost_night
      assert_empty lost_night & %w[fed lost mistakes]
      call(g, :go_below)
      assert_equal true, finale(g)['fed'], 'the second state really was a lost night'
    end

    test 'test_pq_finale_graded: two innocents struck and the cultist missed is a fed night' do
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/test_pq_finale_graded/scenario.json.erb'))))
      dealer = Game.new(scenario_data: data)
      dealer.deal_deduction_case!(seed: nil, fixture: 'A')
      g = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: dealer.scenario_data,
                                       state: { 'encounteredNPCs' => [VALE, ROSS, NKEM, HANDLER], 'inventory' => [],
                                                'globalVariables' => { 'pq_seal' => true, 'lodge_grade' => '', 'lodge_lost_ids' => '' } })
      at = (Time.now.to_f * 1000).to_i - 60_000
      g.player_state['deduction'] ||= {}
      g.player_state['deduction']['accusations'] = [ROSS, NKEM].to_h { |s| [s, { 'at' => at, 'state' => 'open' }] }
      g.player_state['npcHostility'] = [ROSS, NKEM].to_h { |s| [s, { 'ko' => true }] }
      g.save!
      call(g, :go_below)
      assert_response :ok
      assert_equal 3, finale(g)['mistakes']
      assert_equal true, finale(g)['fed']
      assert_equal 'fed', globals(g)['lodge_grade']
      assert_equal [NKEM, ROSS, VALE].sort.join(','), globals(g)['lodge_lost_ids']
    end

    # NG1: accusation.noneStoppedGrade and the finaleGlobals kind none_stopped. Fixture A has one cultist, so a night
    # with nobody stopped leaves them standing: one mistake, two with an innocent knocked out as well.
    NS_GLOBALS = { 'lodge_grade' => '', 'lodge_none' => false }.freeze
    NONE_STOPPED = lambda do |grade = 'grim', fed_at = 4|
      lambda do |ded, s|
        acc = ded['accusation']
        acc['fedAt'] = fed_at
        acc['grades'] = [{ 'max' => 0, 'id' => 'clean' }, { 'max' => 1, 'id' => 'costly' }, { 'max' => 2, 'id' => 'rough' },
                         { 'max' => 3, 'id' => 'grim' }]
        acc['noneStoppedGrade'] = grade if grade
        acc['finaleGlobals'] = (acc['finaleGlobals'] || {}).merge('lodge_grade' => 'grade', 'lodge_none' => 'none_stopped')
        s['globalVariables'].merge!(NS_GLOBALS)
      end
    end

    def ns_game(results = {}, grade: 'grim', fed_at: 4)
      acc = results.transform_values { |r| { 'at' => 0, 'state' => 'settled', 'result' => r } }
      game_for(mutate: NONE_STOPPED.call(grade, fed_at),
               extra: { 'deduction' => { 'v' => 1, 'earned' => [], 'accusations' => acc },
                        'globalVariables' => NS_GLOBALS.merge('pq_seal' => true) })
    end

    def ns_ending(game)
      call(game, :go_below)
      assert_response :ok
      [finale(game)['mistakes'], globals(game).slice('lodge_grade', 'lodge_none')]
    end

    test 'noneStoppedGrade: nobody stopped takes that grade with one and two mistakes; without it, mistakes decide' do
      assert_equal [1, { 'lodge_grade' => 'grim', 'lodge_none' => true }], ns_ending(ns_game)
      assert_equal [2, { 'lodge_grade' => 'grim', 'lodge_none' => true }], ns_ending(ns_game({ ROSS => 'wronged' }))
      assert_equal [1, { 'lodge_grade' => 'costly', 'lodge_none' => true }], ns_ending(ns_game(grade: nil))
      assert_equal [2, { 'lodge_grade' => 'rough', 'lodge_none' => true }], ns_ending(ns_game({ ROSS => 'wronged' }, grade: nil))
    end

    test 'noneStoppedGrade: one stopped keeps the grade the mistakes give, with 0, 1 and 2 mistakes' do
      assert_equal [0, { 'lodge_grade' => 'clean', 'lodge_none' => false }], ns_ending(ns_game({ VALE => 'beaten' }))
      assert_equal [1, { 'lodge_grade' => 'costly', 'lodge_none' => false }], ns_ending(ns_game({ VALE => 'beaten', ROSS => 'wronged' }))
      assert_equal [2, { 'lodge_grade' => 'rough', 'lodge_none' => false }],
                   ns_ending(ns_game({ VALE => 'beaten', ROSS => 'wronged', NKEM => 'wronged' }))
    end

    test 'noneStoppedGrade: a fed night is graded fed' do
      g = ns_game({ ROSS => 'wronged' }, fed_at: 2)
      assert_equal [2, { 'lodge_grade' => 'fed', 'lodge_none' => true }], ns_ending(g)
      assert_equal true, finale(g)['fed']
    end

    test 'none_stopped: the page never sees the answer before the finale, cannot write it, and the server value wins' do
      none = ns_game
      one = ns_game({ VALE => 'beaten' })
      seen = [none, one].map do |g|
        get scenario_game_url(g), as: :json
        assert_response :success
        assert_no_match(/noneStoppedGrade|none_stopped/, response.body)
        put sync_state_game_url(g), params: { globalVariables: { 'lodge_none' => true, 'lodge_grade' => 'clean' } }, as: :json
        [globals(g).slice('lodge_grade', 'lodge_none'), response.parsed_body.dig('serverGlobals')&.keys]
      end
      assert_equal 1, seen.uniq.size, 'the page sees the same before the finale whether or not anyone was stopped'
      assert_equal NS_GLOBALS, seen.first.first, 'the page wrote neither'
      assert_equal [1, { 'lodge_grade' => 'grim', 'lodge_none' => true }], ns_ending(none)
      assert_equal [0, { 'lodge_grade' => 'clean', 'lodge_none' => false }], ns_ending(one)
    end

    test 'none_stopped: a reload during the ending changes nothing, and a later page write is refused' do
      g = ns_game
      ending = ns_ending(g)
      stamped = finale(g)
      get scenario_game_url(g), as: :json
      assert_response :success
      put sync_state_game_url(g), params: { globalVariables: { 'lodge_none' => false, 'lodge_grade' => 'clean' } }, as: :json
      call(g, :go_below)
      assert_response :ok
      assert_equal ending, [finale(g)['mistakes'], globals(g).slice('lodge_grade', 'lodge_none')]
      assert_equal stamped, finale(g)
    end

    test 'report in is routed and listed with the other deduction actions' do
      assert_includes BreakEscape::GamesController.instance_method(:deduction_report_in).owner.name, 'GamesController'
      assert_equal '/break_escape/games/1/deduction/report_in'.sub('/break_escape', ''),
                   deduction_report_in_game_path(1).sub('/break_escape', '').sub('/games/1', '/games/1')
    end
  end
end
