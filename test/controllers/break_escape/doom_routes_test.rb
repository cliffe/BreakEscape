require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/doom_scenario'

# Doom bar server routes (DOOM_BAR_DESIGN.md section 3; DT5, DT10, DT13, DT14 and the section 3.2 rows).
module BreakEscape
  class DoomRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def game_for(scenario = DoomScenario.scenario, state: {})
      DoomScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario, state: state)
    end

    def add(game, source, n)
      post doom_add_game_url(game), params: { source: source, n: n }, as: :json
      response.parsed_body
    end

    def tick(game)
      post doom_tick_game_url(game), params: {}, as: :json
      response.parsed_body if response.body.present?
    end

    def stored(game)
      Game.find(game.id).player_state
    end

    # ------------------------------------------------------------------ add
    test 'a client-run source applies once per n, from the server table' do
      game = game_for
      body = add(game, 'bell', 1)
      assert_equal true, body['applied']
      assert_equal 20, body.dig('doom', 'level')
      assert_equal({ 'bell' => 1 }, body.dig('doom', 'applied'))
      assert_equal 20, body.dig('serverGlobals', 'doom_level')
      assert_equal [], body['doomEffects']
      assert_equal 'You rang the bell', body.dig('doom', 'recent', 0, 'reason')

      replay = add(game, 'bell', 1)
      assert_equal({ 'applied' => false, 'reason' => 'done' }, replay.slice('applied', 'reason'))
      assert_equal({ 'applied' => false, 'reason' => 'used' }, add(game, 'bell', 2).slice('applied', 'reason'))
      assert_equal({ 'applied' => false, 'reason' => 'unknown' }, add(game, 'nope', 1).slice('applied', 'reason'))
      assert_equal 20, stored(game).dig('globalVariables', 'doom_level')
    end

    test 'ENG3: a meter with no deduction finale is never settled, and still moves' do
      game = game_for
      assert_nil stored(game)['deduction']
      assert_equal false, Game.find(game.id).doom_settled?
      assert_equal true, add(game, 'bell', 1)['applied']
      assert_equal 20, stored(game).dig('globalVariables', 'doom_level')
    end

    test 'D-m3: the answer view carries a rev that rises with every applied change and holds on a refusal' do
      game = game_for
      first = add(game, 'valve', 1)
      second = add(game, 'valve', 2)
      assert_equal 1, first.dig('doom', 'rev')
      assert_equal 2, second.dig('doom', 'rev')
      replay = add(game, 'valve', 2)
      assert_equal 2, replay.dig('doom', 'rev'), 'a refused repeat changes nothing'
      assert_equal 2, stored(game).dig('doom', 'rev')
    end

    test 'C-m1: a rise at max and a fall at 0 still answer with the view and the new entry' do
      game = game_for
      Game.find(game.id).tap { |g| g.player_state['doom']['added'] = 90; g.player_state['doom']['crossed'] = %w[gallery warden sluice]; g.save! }
      body = add(game, 'bell', 1) # 10 + 90 + 10, clamped at 100
      assert_equal true, body['applied']
      assert_equal 100, body.dig('doom', 'level')
      assert_equal 'You rang the bell', body.dig('doom', 'recent').last['reason']
      assert_equal({ 'bell' => 1 }, body.dig('doom', 'applied'))

      floor = game_for
      Game.find(floor.id).tap { |g| g.player_state['doom']['added'] = -10; g.save! }
      body = add(floor, 'lamp', 1) # already at 0
      assert_equal true, body['applied']
      assert_equal 0, body.dig('doom', 'level')
      assert_equal 'The lamp holds it back', body.dig('doom', 'recent').last['reason']
    end

    test 'C-m1: a repeated n ("done", a retry after a committed 5xx) and a refusal answer with the view too' do
      game = game_for
      add(game, 'bell', 1)
      replay = add(game, 'bell', 1)
      assert_equal({ 'applied' => false, 'reason' => 'done' }, replay.slice('applied', 'reason'))
      assert_equal 20, replay.dig('doom', 'level')
      assert_equal 'You rang the bell', replay.dig('doom', 'recent').last['reason']
      assert_equal({ 'bell' => 1 }, replay.dig('doom', 'applied'))
      assert_equal 20, add(game, 'bell', 2).dig('doom', 'level') # 'used'
    end

    test 'bad bodies are 422 bad_request' do
      game = game_for
      [{ source: 'bell', n: 0 }, { source: 'bell', n: 1001 }, { source: 'bell', n: '1' }, { source: 'Bell', n: 1 },
       { source: 5, n: 1 }, { n: 1 }, { source: 'bell' }].each do |params|
        post doom_add_game_url(game), params: params, as: :json
        assert_response :unprocessable_entity, params.inspect
        assert_equal({ 'applied' => false, 'reason' => 'bad_request' }, response.parsed_body)
      end
    end

    test 'a source named in a deduction list is refused to the browser' do
      s = DoomScenario.scenario(with_case: true)
      s['social']['deduction']['stakes']['onWrongGuilty'] = [{ 'type' => 'doom_add', 'source' => 'wrong_call' }]
      game = game_for(s)
      assert_equal({ 'applied' => false, 'reason' => 'server' }, add(game, 'wrong_call', 1).slice('applied', 'reason'))
      assert_equal ['wrong_call'], stored(game)['serverDoom']['serverOnly']
      assert_equal 10, Game.find(game.id).doom_level
    end

    test 'a source with toast false marks its recent entry quiet' do
      game = game_for
      body = add(game, 'lamp', 1)
      assert_equal 5, body.dig('doom', 'level')
      assert_equal true, body.dig('doom', 'recent', 0, 'quiet')
      assert_equal 'The lamp holds it back', body.dig('doom', 'recent', 0, 'reason')
      assert_not add(game, 'bell', 1).dig('doom', 'recent').last.key?('quiet')
    end

    test 'crossing a mark runs its list once: globals, door, task, effect with the toast' do
      game = game_for
      add(game, 'valve', 1)
      body = add(game, 'valve', 2) # 10 + 20 + 20 = 50, past gallery (40)
      assert_equal ['gallery'], body.dig('doom', 'crossed')
      assert_equal true, body.dig('serverGlobals', 'doom_threshold_gallery')
      assert_equal true, body.dig('serverGlobals', 'gallery_wet')
      effect = body['doomEffects'].first
      assert_equal 'doom:gallery', effect['token']
      assert_equal 'The grate gives way.', effect['toast']
      assert_equal %w[unlock_door hint], effect['actions'].map { |a| a['type'] }
      ps = stored(game)
      assert_includes ps['unlockedRooms'], 'culvert'
      assert_equal 'completed', Game.find(game.id).task_status('doom_task') # the threshold's trusted complete_task ran
      assert_equal ['gallery'], ps['doom']['crossed']
      assert_equal 1, ps['doom']['effects'].length

      # a fall does not un-cross, and a second request does not run the list again
      add(game, 'lamp', 1)
      assert_equal ['gallery'], stored(game)['doom']['crossed']
      assert_equal 1, stored(game)['doom']['effects'].length
    end

    test 'H-m1: a retry whose first answer was lost carries the still-unmarked effect' do
      game = game_for
      add(game, 'valve', 1)
      add(game, 'valve', 2) # crosses gallery; pretend this answer never arrived
      replay = add(game, 'valve', 2)
      assert_equal 'done', replay['reason']
      assert_equal ['doom:gallery'], replay['doomEffects'].map { |e| e['token'] }
      # once the browser marks it run, the next answer drops it
      put sync_state_game_url(game), params: { globalVariables: { 'doom_ran:doom:gallery' => true } }, as: :json
      assert_equal [], add(game, 'bell', 1)['doomEffects']
    end

    test 'H-m1: a verdict repeat after a crossing carries the doom view and the pending effect' do
      s = DoomScenario.scenario(with_case: true)
      s['social']['deduction']['suspects'] = %w[ded_a ded_b]
      s['social']['deduction']['verdicts']['when'] = 'anytime'
      game = game_for(s)
      post deduction_verdict_game_url(game), params: { suspect: 'ded_a', value: 'guilty', kind: 'report' }, as: :json
      first = response.parsed_body
      assert first['recorded'], first.inspect
      add(game, 'valve', 1)
      add(game, 'valve', 2)
      post deduction_verdict_game_url(game), params: { suspect: 'ded_a', value: 'guilty', kind: 'report' }, as: :json
      body = response.parsed_body
      assert_equal 50, body.dig('doom', 'level')
      assert_equal ['doom:gallery'], body['doomEffects'].map { |e| e['token'] }
    end

    test 'a threshold with a toast and no client action still issues an effect' do
      game = game_for
      Game.find(game.id).tap { |g| g.player_state['doom']['added'] = 55; g.save! }
      game = Game.find(game.id)
      body = add(game, 'bell', 1) # 10 + 55 + 10 = 75: warden (70), with gallery crossed in the same request
      assert_equal %w[gallery warden], body.dig('doom', 'crossed')
      tokens = body['doomEffects'].map { |e| e['token'] }
      assert_equal %w[doom:gallery doom:warden], tokens
      assert_equal [], body['doomEffects'].last['actions']
      assert_equal 'A shape moves.', body['doomEffects'].last['toast']
    end

    test 'a doom-only threshold fail_mission leaves no deduction record and mission_failed sticky' do
      game = game_for
      Game.find(game.id).tap { |g| g.player_state['doom']['added'] = 85; g.save! }
      body = add(game, 'bell', 1) # 10 + 85 + 10 = 105 clamps at 100
      assert_equal 100, body.dig('doom', 'level')
      ps = stored(game)
      assert_not ps.key?('deduction')
      assert_equal true, ps['doom']['missionFailed']
      assert_equal 'Drowned', ps['globalVariables']['mission_failed']
      # a forged sync cannot clear it
      put sync_state_game_url(game), params: { globalVariables: { mission_failed: false } }, as: :json
      assert_equal 'Drowned', stored(game)['globalVariables']['mission_failed']
    end

    test 'protected globals ignore a forged sync' do
      game = game_for
      add(game, 'valve', 1)
      add(game, 'valve', 2)
      put sync_state_game_url(game), params: { globalVariables: { doom_level: 0, doom_threshold_gallery: false, gallery_wet: false } }, as: :json
      g = stored(game)['globalVariables']
      assert_equal 50, g['doom_level']
      assert_equal true, g['doom_threshold_gallery']
      assert_equal true, g['gallery_wet']
      assert_includes stored(game)['unlockedRooms'], 'culvert'
    end

    test 'serverCompletedOnly gains the threshold complete_task target' do
      assert_includes stored(game_for)['serverCompletedOnly'], 'doom_task'
    end

    test 'a deduction list applies a doom source inside the server run; reveal end keeps the level quiet' do
      s = DoomScenario.scenario(with_case: true)
      s['social']['deduction']['stakes']['onClose'] = [{ 'type' => 'doom_add', 'source' => 'wrong_call' }]
      game = game_for(s)
      assert_equal 10, Game.find(game.id).doom_level
      g = Game.find(game.id)
      effects = g.run_deduction_actions!([{ 'type' => 'doom_add', 'source' => 'wrong_call' }], 'test')
      g.save!
      assert_equal [], effects
      g = Game.find(game.id)
      assert_equal 45, g.doom_level
      assert_equal ['gallery'], g.player_state['doom']['crossed']
      assert_equal 45, g.player_state['globalVariables']['doom_level']
      assert_equal 'doom:gallery', g.player_state['doom']['effects'].first['token']
    end

    test 'a doom_add inside a threshold list is refused' do
      s = DoomScenario.scenario
      s['doom']['thresholds'][0]['actions'] << { 'type' => 'doom_add', 'source' => 'bell' }
      game = game_for(s)
      Game.find(game.id).tap { |g| g.player_state['doom']['added'] = 25; g.save! }
      add(game, 'bell', 1)
      assert_equal 45, Game.find(game.id).doom_level # 10 + 25 + 10, no chained rise
    end

    # ------------------------------------------------------------------ tick
    test 'tick adds the gap once drift has started and answers 204 when nothing moved' do
      game = game_for
      travel_to(Time.zone.parse('2026-12-03 10:00:00')) do
        assert_nil tick(game) # first tick: nothing added
        assert_response :no_content
        put sync_state_game_url(game), params: { globalVariables: { pump_read: true } }, as: :json
        assert_nil tick(game) # latches drift.from, gap 0
        assert_response :no_content
      end
      travel_to(Time.zone.parse('2026-12-03 10:00:50')) do
        body = tick(game) # 50 s at 6/min = 5 levels
        assert_response :ok
        assert_equal true, body['ok']
        assert_equal 15, body.dig('doom', 'level')
        assert_equal 15, body.dig('serverGlobals', 'doom_level')
        assert_equal [], body['doomEffects']
        assert_equal 1, body.dig('doom', 'rev'), 'D-m3: a tick that moves the level bumps rev'
      end
      assert_equal 50_000, stored(game)['doom']['activeMs']
    end

    test 'H-m2: a resume tick adds nothing for the gap since the last tick' do
      game = game_for
      travel_to(Time.zone.parse('2026-12-03 10:00:00')) do
        tick(game)
        put sync_state_game_url(game), params: { globalVariables: { pump_read: true } }, as: :json
        tick(game)
      end
      travel_to(Time.zone.parse('2026-12-03 10:00:50')) do
        post doom_tick_game_url(game), params: { resume: true }, as: :json
        assert_response :no_content
      end
      assert_equal 0, stored(game)['doom']['activeMs']
      travel_to(Time.zone.parse('2026-12-03 10:01:20')) { tick(game) } # the interval restarted at 10:00:50
      assert_equal 30_000, stored(game)['doom']['activeMs']
    end

    test 'a spammed tick adds only the real gap, and a long gap adds nothing' do
      game = game_for
      travel_to(Time.zone.parse('2026-12-03 10:00:00')) do
        put sync_state_game_url(game), params: { globalVariables: { pump_read: true } }, as: :json
        tick(game)
      end
      travel_to(Time.zone.parse('2026-12-03 10:00:30')) do
        tick(game)
        tick(game) # spam at the same instant: gaps of 0
        tick(game)
        tick(game)
      end
      assert_equal 30_000, stored(game)['doom']['activeMs']
      travel_to(Time.zone.parse('2026-12-03 10:01:00')) { tick(game) }
      assert_equal 60_000, stored(game)['doom']['activeMs']
      travel_to(Time.zone.parse('2026-12-03 10:06:00')) { tick(game) } # 300 s: past the 90 s cap, adds nothing
      assert_equal 60_000, stored(game)['doom']['activeMs']
    end

    test 'a tick that crosses a mark loads the scenario and runs the list' do
      game = game_for
      Game.find(game.id).tap do |g|
        g.player_state['doom']['added'] = 29
        g.player_state['doom']['driftFromMs'] = 0
        g.player_state['doom']['activeMs'] = 0
        g.player_state['doom']['lastTickAt'] = (Time.zone.parse('2026-12-03 10:00:00').to_f * 1000).to_i
        g.save!
      end
      travel_to(Time.zone.parse('2026-12-03 10:00:30')) do
        body = tick(game) # drift 3 -> 10 + 29 + 3 = 42
        assert_equal ['gallery'], body.dig('doom', 'crossed')
        assert_equal 'doom:gallery', body['doomEffects'].first['token']
        assert_equal 1, body.dig('doom', 'rev'), 'the crossing answer carries the bumped rev'
      end
      assert_equal 1, stored(game)['doom']['rev'], 'complete_task save!s mid-crossing; the rev bump must still be persisted (it was lost on the detached hash)'
      assert_includes stored(game)['unlockedRooms'], 'culvert'
      assert_equal 'completed', Game.find(game.id).task_status('doom_task') # the narrow row runs the trusted complete_task too
    end

    test 'the sanity cap holds activeMs near the saved scenario clock' do
      game = game_for
      Game.find(game.id).tap do |g|
        g.player_state['scenarioClock'] = { 'elapsedMs' => 1000 }
        g.player_state['doom']['activeMs'] = 301_000
        g.player_state['doom']['lastTickAt'] = (Time.zone.parse('2026-12-03 10:00:00').to_f * 1000).to_i
        g.save!
      end
      travel_to(Time.zone.parse('2026-12-03 10:00:30')) { tick(game) }
      assert_equal 301_000, stored(game)['doom']['activeMs']
    end

    # ------------------------------------------------------------------ opt-in (DT5, DT13)
    # ------------------------------------------------------------------ seen fight (doom.witness)
    def witness_doom
      DoomScenario.doom('witness' => { 'source' => 'seen_fight', 'line' => 'Someone saw that.' }).tap do |d|
        d['sources'] = d['sources'].merge('seen_fight' => { 'amount' => 3, 'repeat' => 3, 'reason' => 'Seen fighting', 'toast' => false })
      end
    end

    def stamp_finale(game)
      Game.find(game.id).tap do |g|
        g.player_state['deduction'] = (g.player_state['deduction'] || { 'v' => 1 }).merge('finale' => { 'at' => 1 })
        g.save!
      end
    end

    test 'seen fight: applies, capped by repeat; a re-send answers done' do
      game = game_for(DoomScenario.scenario(doom_block: witness_doom))
      assert_equal 'seen_fight', stored(game).dig('serverDoom', 'witness')
      first = add(game, 'seen_fight', 1)
      assert_equal true, first['applied']
      assert_equal 13, first.dig('doom', 'level')
      assert_equal({ 'applied' => false, 'reason' => 'done' }, add(game, 'seen_fight', 1).slice('applied', 'reason'))
      assert_equal true, add(game, 'seen_fight', 2)['applied']
      assert_equal true, add(game, 'seen_fight', 3)['applied']
      capped = add(game, 'seen_fight', 4)
      assert_equal({ 'applied' => false, 'reason' => 'used' }, capped.slice('applied', 'reason'))
      assert_equal 19, stored(game).dig('globalVariables', 'doom_level')
    end

    test 'seen fight: the doom_witness_told global is stored by the sync and comes back on load' do
      game = game_for(DoomScenario.scenario(doom_block: witness_doom))
      put sync_state_game_url(game), params: { globalVariables: { doom_witness_told: true } }, as: :json
      assert_response :success
      assert_equal true, stored(game).dig('globalVariables', 'doom_witness_told')
      get scenario_game_url(game), as: :json
      assert_equal true, response.parsed_body.dig('savedGlobalVariables', 'doom_witness_told')
    end

    test 'seen fight: refused once the finale record exists, nothing applied' do
      game = game_for(DoomScenario.scenario(doom_block: witness_doom))
      stamp_finale(game)
      body = add(game, 'seen_fight', 1)
      assert_equal({ 'applied' => false, 'reason' => 'finale' }, body.slice('applied', 'reason'))
      assert_nil stored(game).dig('doom', 'applied', 'seen_fight')
      assert_equal({ 'applied' => false, 'reason' => 'settled' }, add(game, 'bell', 1).slice('applied', 'reason'),
                   'the finale settles the level for every other source too')
    end

    test 'seen fight: two reports at once both pass the game lock and the cap still holds' do
      game = game_for(DoomScenario.scenario(doom_block: witness_doom))
      add(game, 'seen_fight', 1)
      add(game, 'seen_fight', 2)
      answers = Array.new(2) do |i|
        Thread.new do
          ActiveRecord::Base.connection_pool.with_connection do
            Game.transaction do
              g = Game.lock.find(game.id)
              res = g.doom_add!('source' => 'seen_fight', 'n' => 3 + i)
              res[:body]
            end
          end
        end
      end.map(&:value)
      assert_equal 1, answers.count { |b| b[:applied] }, answers.inspect
      assert_equal 3, stored(game).dig('doom', 'applied', 'seen_fight')
    end

    test 'seen fight: an old game whose memo lacks the source answers unknown; the public view carries source and line' do
      game = game_for(DoomScenario.scenario(doom_block: witness_doom))
      Game.find(game.id).tap do |g|
        g.player_state['serverDoom'].delete('witness')
        g.player_state['serverDoom']['sources'].delete('seen_fight')
        g.save!
      end
      assert_equal({ 'applied' => false, 'reason' => 'unknown' }, add(game, 'seen_fight', 1).slice('applied', 'reason'))
      get scenario_game_url(game), as: :json
      assert_equal({ 'source' => 'seen_fight', 'line' => 'Someone saw that.' }, response.parsed_body.dig('doom', 'witness'))
      plain = game_for
      get scenario_game_url(plain), as: :json
      assert_not response.parsed_body['doom'].key?('witness')
      assert_not stored(plain)['serverDoom'].key?('witness')
    end

    test 'DT5: a game without doom has no record, no memo, no key, and both routes 404' do
      s = DeductionCaseScenario.scenario.deep_dup
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
      ps = stored(game)
      %w[doom serverDoom serverDoomGlobals].each { |k| assert_not ps.key?(k), k }
      assert_not ps['globalVariables'].key?('doom_level')
      post doom_add_game_url(game), params: { source: 'bell', n: 1 }, as: :json
      assert_response :not_found
      assert_equal({ 'error' => 'no doom' }, response.parsed_body)
      post doom_tick_game_url(game), params: {}, as: :json
      assert_response :not_found
      get scenario_game_url(game), as: :json
      assert_not response.parsed_body.key?('doom')
      assert_not response.parsed_body.key?('savedDoom')
      # an answer from a doom-free game carries no doom key
      post deduction_verdict_game_url(game), params: { suspect: 'ded_a', value: 'report', kind: 'report' }, as: :json
      assert_not response.parsed_body.key?('doom')
      assert_not response.parsed_body.key?('doomEffects')
    end

    test 'DT5: doom null, an array, or a block with no max switch nothing on' do
      [nil, [], { 'label' => 'x' }].each do |value|
        s = DeductionCaseScenario.scenario.deep_dup
        s['doom'] = value
        game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
        assert_not stored(game).key?('doom'), value.inspect
        post doom_add_game_url(game), params: { source: 'bell', n: 1 }, as: :json
        assert_response :not_found
      end
    end

    # ------------------------------------------------------------------ bootstrap (DT10)
    test 'DT10: the bootstrap (the scenario route) carries the public view only, plus savedDoom' do
      game = game_for
      add(game, 'valve', 1)
      add(game, 'valve', 2)
      get scenario_game_url(game), as: :json
      assert_response :success
      view = response.parsed_body['doom']
      assert_equal 'Tide', view['label']
      assert_equal({ 'on' => true, 'pauseIn' => ['vm'] }, view['drift'])
      assert_equal %w[gallery warden sluice], view['thresholds'].map { |t| t['id'] }
      view['thresholds'].each { |t| assert_equal %w[at id label], t.keys.sort & %w[at id label] }
      assert_not view.key?('sources')
      assert_not_includes view.to_json, 'The grate gives way.' # the toast travels only in the crossing's effect (savedDoom)
      outside = response.parsed_body.except('savedDoom').to_json # the whole bootstrap bar savedDoom
      ['The grate gives way.', 'perMinute', 'unlock_door', 'Wrong valve', 'doom_add'].each { |t| assert_not_includes outside, t }
      inside = response.parsed_body['savedDoom'].except('effects', 'recent').to_json # `recent` carries reasons by design
      %w[perMinute unlock_door].each { |t| assert_not_includes inside, t }
      saved = response.parsed_body['savedDoom']
      assert_equal 50, saved['level']
      assert_equal ['gallery'], saved['crossed']
      assert_equal 'doom:gallery', saved['effects'].first['token']
      assert_equal 'The grate gives way.', saved['effects'].first['toast']
      assert_equal({ 'valve' => 2 }, saved['applied'])
    end

    test 'an effect the browser marked run leaves the record on the next doom request' do
      game = game_for
      add(game, 'valve', 1)
      add(game, 'valve', 2)
      put sync_state_game_url(game), params: { globalVariables: { 'doom_ran:doom:gallery' => true } }, as: :json
      add(game, 'bell', 1)
      assert_equal [], stored(game)['doom']['effects']
      get scenario_game_url(game), as: :json
      assert_equal [], response.parsed_body.dig('savedDoom', 'effects')
    end

    # ------------------------------------------------------------------ reset and new session (DT13)
    test 'DT13: reset reseeds the record and the memos' do
      game = game_for
      add(game, 'valve', 1)
      add(game, 'valve', 2)
      post reset_game_url(game), as: :json
      ps = stored(game)
      assert_equal 0, ps['doom']['added']
      assert_equal [], ps['doom']['crossed']
      assert_equal [], ps['doom']['effects']
      assert_equal 10, ps['globalVariables']['doom_level']
      assert_equal 10, Game.find(game.id).doom_level
      assert_equal 'Tide', ps['serverDoom'].present? && 'Tide'
      assert_includes ps['serverDoomGlobals'], 'doom_threshold_gallery'
    end

    test 'DT13: a doom-free game gains no doom keys on reset' do
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player)
      post reset_game_url(game), as: :json
      %w[doom serverDoom serverDoomGlobals].each { |k| assert_not stored(game).key?(k) }
    end

    # ------------------------------------------------------------------ DT14 (T517 is the authority)
    test 'DT14: a locked blank-requires pin door and object refuse a missing or empty attempt; unlocked still opens' do
      game = game_for
      [nil, ''].each do |attempt|
        post unlock_game_url(game), params: { targetType: 'door', targetId: 'culvert', attempt: attempt, method: 'pin' }, as: :json
        assert_not_includes stored(game)['unlockedRooms'], 'culvert', "door #{attempt.inspect}"
        post unlock_game_url(game), params: { targetType: 'object', targetId: 'shut_box', attempt: attempt, method: 'pin' }, as: :json
        assert_not_includes stored(game)['unlockedObjects'], 'shut_box', "object #{attempt.inspect}"
      end
      post unlock_game_url(game), params: { targetType: 'object', targetId: 'open_box', attempt: '', method: 'pin' }, as: :json # 'pin' reaches T518's blank-requires branch
      assert_response :success
      assert_equal true, response.parsed_body['success']
      # the threshold still opens the culvert
      add(game, 'valve', 1)
      add(game, 'valve', 2)
      assert_includes stored(game)['unlockedRooms'], 'culvert'
    end
  end
end
