# frozen_string_literal: true

require 'test_helper'
require 'timeout'
require_relative '../../support/deduction_case_scenario'

# POST deduction/shot (EH1, the revolver): server-owned rounds, the accusations, the noise. test_body_search, which
# starts with the revolver and six rounds. In fixture A ded_pq_vale is the cultist, in fixture B innocent.
module BreakEscape
  module DeductionShotHelpers
    PATH = Engine.root.join('scenarios/test_body_search/scenario.json.erb')
    VALE = 'ded_pq_vale'
    ROSS = 'ded_pq_ross'
    NKEM = 'ded_pq_nkem'
    HANDLER = 'ded_pq_handler' # phone staff
    STEWARD = 'bs_steward' # room staff
    ROUNDS = 'bs_rounds'

    def setup_player
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def shot_scenario(fixture: 'A')
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      # The demo keeps the revolver in its display case; these tests start with it in the bag
      data['startItemsInInventory'] << display_case(data)['contents'].first.dup
      game = Game.new(scenario_data: data)
      game.deal_deduction_case!(seed: nil, fixture: fixture)
      game.scenario_data
    end

    def display_case(data)
      data.dig('rooms', 'pq_hall', 'objects').find { |o| o['id'] == 'bs_display_case' }
    end

    def game_for(fixture: 'A', scenario: nil)
      state = { 'currentRoom' => 'pq_hall', 'unlockedRooms' => ['pq_hall'], 'unlockedObjects' => [],
                'encounteredNPCs' => [VALE, ROSS, NKEM, HANDLER, STEWARD] }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player,
                                   state: state, scenario: scenario || shot_scenario(fixture: fixture))
    end

    def body_params(target, members, shot_id)
      { target: target, members: members, shotId: shot_id }
    end

    def shoot(game, target = VALE, members: [], id: SecureRandom.hex(6))
      post deduction_shot_game_url(game), params: body_params(target, members, id), as: :json
      response.body.blank? ? nil : response.parsed_body # the 404 has no body
    end

    # An accepted shot's full answer: ok, the rounds, the server writes (the count among them) and, when the noise
    # landed, the doom view.
    def assert_fired(body, left, noise: true)
      assert_equal(noise ? %w[doom doomEffects ok rounds serverGlobals] : %w[ok rounds serverGlobals], body.keys.sort)
      assert_equal [true, left], body.values_at('ok', 'rounds')
      assert_equal left, body['serverGlobals'][ROUNDS]
    end

    def state(game)
      game.reload.player_state
    end

    def rounds(game)
      state(game).dig('globalVariables', ROUNDS)
    end

    def set_rounds(game, n)
      game.reload.player_state['globalVariables'][ROUNDS] = n
      game.save!
    end

    def accusations(game)
      state(game).dig('deduction', 'accusations') || {}
    end

    def noise_count(game)
      state(game).dig('doom', 'applied', 'shot').to_i
    end

    def level(game)
      Game.new(scenario_data: game.scenario_data, player_state: state(game)).doom_level
    end
  end

  class DeductionShotTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include DeductionShotHelpers

    setup { setup_player }

    def assert_refused(game, reason, target = VALE, members: [VALE, ROSS], id: SecureRandom.hex(6))
      before = state(game).deep_dup
      body = shoot(game, target, members: members, id: id)
      assert_response :unprocessable_entity, "#{reason}: #{target.inspect}"
      assert_equal({ 'ok' => false, 'reason' => reason }, body, "target #{target.inspect}")
      assert_equal before, state(game), "#{reason} wrote to the game"
    end

    test 'an accepted shot at a calm member answers ok and rounds, accuses, and makes noise once' do
      game = game_for
      assert_equal 6, rounds(game)
      before = level(game)
      body = shoot(game, VALE, members: [ROSS])
      assert_response :ok
      assert_fired(body, 5)
      assert_equal 5, rounds(game)
      assert_equal [ROSS, VALE], accusations(game).keys.sort
      assert_equal %w[open open], accusations(game).values.map { |a| a['state'] }
      assert_equal 1, noise_count(game)
      assert_equal before + 4, level(game)
    end

    test 'a shot at a hostile who is not a case member takes one round and opens no accusation' do
      game = game_for
      before = level(game)
      assert_fired(shoot(game, 'bs_bruiser'), 5)
      assert_equal 5, rounds(game)
      assert_equal({}, accusations(game))
      assert_equal before + 4, level(game), 'the shot is still loud'
    end

    test 'T5 S3: a tide creature, by the scenario flag only, takes a round and makes noise but opens no accusation' do
      data = shot_scenario
      flagged = 0
      ([data['npcs']] + data['rooms'].values.map { |r| r['npcs'] }).compact.flatten.each do |npc|
        next unless npc.is_a?(Hash) && npc['id'] == 'bs_bruiser'

        npc['tideCreature'] = true
        flagged += 1
      end
      assert flagged.positive?
      game = game_for(scenario: data)
      before = level(game)
      # a named member would be accused by a shot at an ordinary fighter; at a creature nobody is
      assert_fired(shoot(game, 'bs_bruiser', members: [VALE]), 5)
      assert_equal({}, accusations(game))
      assert_equal 1, noise_count(game)
      assert_equal before + 4, level(game)
      # the request cannot claim it: a body flag on a member who is not one still accuses
      post deduction_shot_game_url(game), params: body_params(ROSS, [], SecureRandom.hex(6)).merge(tideCreature: true), as: :json
      assert_response :ok
      assert_equal [ROSS], accusations(game).keys
    end

    test 'a spree adds up: three shot and searched, one cultist among them, is two wrong, one beaten and the noise' do
      game = game_for
      before = level(game)
      [VALE, ROSS, NKEM].each { |id| shoot(game, id) }
      game.reload.player_state['npcHostility'] = [VALE, ROSS, NKEM].to_h { |id| [id, { 'ko' => true }] }
      game.save!
      travel 5.seconds do
        [VALE, ROSS, NKEM].each do |id|
          post deduction_settle_game_url(game), params: { suspect: id, search: true }, as: :json
          assert_response :ok
          assert response.parsed_body['settled'], id
        end
      end
      assert_equal 3, rounds(game)
      assert_equal [before + (3 * 4) + (2 * 25) - 12, 100].min, level(game)
    end

    test 'a shot, a lost fight and a wrong knock-out each give the tide bar a reason' do
      game = game_for
      latest = -> { state(game).dig('doom', 'recent').last['reason'] }
      shoot(game, VALE, members: [ROSS])
      assert_equal 'A shot rang out, and the lodge heard it', latest.call
      post deduction_settle_game_url(game), params: { suspect: ROSS, lost: true }, as: :json
      assert_response :ok
      assert_equal 'You lost a fight, and the lodge heard it', latest.call
      game.reload.player_state['npcHostility'] = { ROSS => { 'ko' => true } }
      game.save!
      travel 5.seconds do
        post deduction_settle_game_url(game), params: { suspect: ROSS, search: true }, as: :json
        assert_response :ok
      end
      assert_equal 'Sam Ross was not in the circle', latest.call
    end

    test 'empty is refused and changes nothing' do
      game = game_for
      set_rounds(game, 0)
      assert_refused(game, 'empty')
    end

    test 'bad targets are refused: unknown, missing, not a string, staff, and a knocked-out member' do
      game = game_for
      ['nobody', '', nil, 7, [VALE], HANDLER, STEWARD].each { |t| assert_refused(game, 'bad_target', t) }
      game.reload.player_state['npcHostility'] = { VALE => { 'ko' => true } }
      game.save!
      assert_refused(game, 'bad_target', VALE)
    end

    test 'in the finale a calm member is refused, and a standing one costs a round but no noise or accusation' do
      game = game_for
      game.reload.player_state['deduction'] = (game.player_state['deduction'] || {}).merge('finale' => { 'standing' => [ROSS] })
      game.save!
      assert_refused(game, 'finale_calm', VALE)
      before = level(game)
      assert_fired(shoot(game, ROSS, members: [VALE, ROSS]), 5, noise: false)
      assert_equal({}, accusations(game))
      assert_equal 0, noise_count(game)
      assert_equal before, level(game)
    end

    test 'a robed figure at the rite is a target only in the finale, and only for a member still standing' do
      data = shot_scenario
      data['social']['deduction']['accusation'] =
        (data['social']['deduction']['accusation'] || {}).merge('riteMembers' => { VALE => 'rite_vale', ROSS => 'rite_ross' })
      %w[rite_vale rite_ross].each do |id|
        data['rooms']['pq_hall']['npcs'] << { 'id' => id, 'displayName' => id, 'npcType' => 'person', 'position' => { 'x' => 2, 'y' => 2 },
                                              'behavior' => { 'pushable' => false } }
      end
      game = game_for(scenario: data)
      assert_refused(game, 'bad_target', 'rite_ross')
      figures = ->(g) { g.reload.filtered_room_data('pq_hall')['npcs'].select { |n| n['id'].start_with?('rite_') } }
      assert_empty figures.call(game)

      game.reload.player_state['deduction'] = (game.player_state['deduction'] || {}).merge('finale' => { 'standing' => [ROSS] })
      game.save!
      assert_equal([['rite_ross', true]], figures.call(game).map { |n| n.values_at('id', 'riteFigure') })
      assert_refused(game, 'bad_target', 'rite_vale')
      assert_fired(shoot(game, 'rite_ross'), 5, noise: false)
      assert_equal({}, accusations(game))
    end

    test 'a closed case answers busy and changes nothing' do
      game = game_for
      game.reload.player_state['deduction'] = (game.player_state['deduction'] || {}).merge('closed' => true)
      game.save!
      assert_refused(game, 'busy')
    end

    test 'no revolver held, or only a client-added one, is bad_target' do
      game = game_for
      revolver = game.reload.player_state['inventory'].find { |i| i.to_json.include?('revolver') }
      assert revolver, 'the scenario starts the player with the revolver'
      game.player_state['inventory'] -= [revolver]
      game.save!
      assert_refused(game, 'bad_target')
      game.reload.player_state['inventory'] << revolver.merge(BreakEscape::ItemIdentity::CLIENT_ADDED_MARKER => true)
      game.save!
      assert_refused(game, 'bad_target')
    end

    test 'a scenario with no shot config is 404 and writes nothing' do
      sc = shot_scenario
      sc['social']['deduction'].delete('shot')
      game = game_for(scenario: sc)
      before = state(game).deep_dup
      shoot(game, VALE)
      assert_response :not_found
      assert response.body.blank?
      assert_equal before, state(game)
    end

    test 'unknown ids and staff ids in members are dropped and never echoed' do
      game = game_for
      body = shoot(game, VALE, members: ['zz_unknown', STEWARD, HANDLER, 7, nil, ROSS])
      assert_response :ok
      assert_fired(body, 5)
      assert_equal [ROSS, VALE], accusations(game).keys.sort
      assert_not_includes response.body, 'zz_unknown'
      assert_not_includes state(game).to_json, 'zz_unknown'
    end

    test 'the same shotId twice: the same count, one round, one noise, and the repeat carries only the tide' do
      game = game_for
      first = shoot(game, VALE, id: 'shot-1')
      assert_fired(first, 5)
      after_first = state(game).deep_dup
      again = shoot(game, VALE, id: 'shot-1')
      assert_response :ok
      assert_equal %w[doom ok rounds], again.keys.sort, 'no server writes and no effects on a repeat'
      assert_equal [true, 5], again.values_at('ok', 'rounds')
      assert_equal first['doom'], again['doom'], 'the same public doom view as the first answer'
      assert_equal after_first, state(game)
      assert_equal 5, rounds(game)
      assert_equal 1, noise_count(game)
    end

    test 'a repeat of the last round answers ok, not empty' do
      game = game_for
      set_rounds(game, 1)
      assert_fired(shoot(game, VALE, id: 'last'), 0)
      again = shoot(game, VALE, id: 'last')
      assert_response :ok
      assert_equal [true, 0], again.values_at('ok', 'rounds')
    end

    test 'a repeat after more noise shows the tide as it is now, and writes nothing' do
      game = game_for
      first = shoot(game, VALE, id: 'r-1')
      shoot(game, ROSS, id: 'r-2')
      after = state(game).deep_dup
      again = shoot(game, VALE, id: 'r-1')
      assert_response :ok
      assert_equal 5, again['rounds'], 'the first shot\'s count is kept'
      assert_equal level(game), again.dig('doom', 'level')
      assert_operator again.dig('doom', 'rev'), :>, first.dig('doom', 'rev')
      assert_nil again['doomEffects']
      assert_equal after, state(game)
    end

    test 'a repeat is role-blind: the same bytes for the cultist (A) and the innocent (B)' do
      answers = travel_to(Time.utc(2026, 12, 26, 12, 0, 0)) do
        %w[A B].map do |fixture|
          game = game_for(scenario: shot_scenario(fixture: fixture))
          get scenario_game_url(game), as: :json
          shoot(game, VALE, members: [VALE], id: 'blind-r')
          shoot(game, VALE, members: [VALE], id: 'blind-r')
          response.body
        end
      end
      assert_equal answers[0], answers[1]
    end

    test 'with more than eight rounds every shot id is remembered' do
      sc = shot_scenario
      sc['social']['deduction']['shot']['rounds'] = 12
      sc['globalVariables'][ROUNDS] = 12
      game = game_for(scenario: sc)
      set_rounds(game, 12)
      10.times { |i| shoot(game, VALE, id: "s#{i}") }
      assert_equal 2, rounds(game)
      assert_equal [true, 11], shoot(game, VALE, id: 's0').values_at('ok', 'rounds')
      assert_equal 2, rounds(game)
    end

    test 'a shot from before a Start over is 410 and spends nothing' do
      game = body_search_game
      post reset_game_url(game), params: { runIds: true }, as: :json
      old_run = game.reload.run_id
      post reset_game_url(game), params: { runIds: true }, as: :json
      assert_not_equal old_run, game.reload.run_id
      take_revolver(game)
      before = state(game).deep_dup
      post deduction_shot_game_url(game), params: body_params(VALE, [VALE], 'stale').merge(runId: old_run), as: :json
      assert_response :gone
      assert_equal before, state(game)
      post deduction_shot_game_url(game), params: body_params(VALE, [VALE], 'live').merge(runId: game.run_id), as: :json
      assert_response :ok
      assert_fired(response.parsed_body, 5)
    end

    test 'the shot target can be searched at once; a member named beside them keeps the normal time' do
      # The two times come from separate clock reads, so hold the clock still
      travel_to(Time.utc(2026, 12, 26, 12, 0, 0)) do
        game = game_for
        shoot(game, VALE, members: [ROSS])
        assert_equal 4000, accusations(game)[ROSS]['at'] - accusations(game)[VALE]['at']
        game.reload.player_state['npcHostility'] = { VALE => { 'ko' => true }, ROSS => { 'ko' => true } }
        game.save!
        post deduction_settle_game_url(game), params: { suspect: ROSS, search: true }, as: :json
        assert_equal 'too_soon', response.parsed_body['reason']
        post deduction_settle_game_url(game), params: { suspect: VALE, search: true }, as: :json
        assert_response :ok
        assert response.parsed_body['settled']
      end
    end

    test 'a shot at a member already accused backdates that accusation too' do
      travel_to(Time.utc(2026, 12, 26, 12, 0, 0)) do
        game = game_for
        post deduction_accuse_game_url(game), params: { suspect: VALE }, as: :json
        spoken = accusations(game)[VALE]['at']
        shoot(game, VALE)
        assert_equal spoken - 4000, accusations(game)[VALE]['at']
      end
    end

    test 'a malformed shotId is refused and changes nothing' do
      game = game_for
      ['', 'a b', 'x' * 65, "ok\n", '../etc', 12, nil, ['a']].each do |id|
        assert_refused(game, 'bad_target', VALE, id: id)
      end
      shoot(game, VALE, id: 'x' * 64)
      assert_response :ok
    end

    def shot_views(tide_start: nil)
      travel_to(Time.utc(2026, 12, 26, 12, 0, 0)) do
        %w[A B].map do |fixture|
          sc = shot_scenario(fixture: fixture)
          sc['doom']['start'] = sc['globalVariables']['doom_level'] = tide_start if tide_start
          game = game_for(scenario: sc)
          get scenario_game_url(game), as: :json # settle any first-load writes before the baseline
          before = state(game).deep_dup
          shoot(game, VALE, members: [VALE], id: 'blind')
          assert_response :ok
          out = { answer: response.body }
          after = state(game)
          changed = (before.keys | after.keys).reject { |k| before[k] == after[k] }
          out[:changed] = changed.sort.to_h { |k| [k, after[k]] }.to_json
          out[:accusation] = accusations(game).to_json
          out[:doom] = after['doom'].to_json
          get scenario_game_url(game), as: :json
          assert_response :ok
          boot = response.parsed_body
          out[:boot_case] = boot['deductionCase'].to_json
          out[:boot_globals] = boot['savedGlobalVariables'].to_json
          get room_game_url(game, room_id: 'pq_hall'), as: :json
          assert_response :ok
          npcs = response.parsed_body.dig('room', 'npcs') || response.parsed_body['npcs']
          member = Array(npcs).find { |n| n['id'] == VALE }
          assert member, 'the room serves the member'
          out[:room_member] = member.to_json
          out
        end
      end
    end

    test 'the shot is role-blind: the same bytes for the cultist (A) and the innocent (B) before any search' do
      seen = shot_views
      seen[0].each_key { |k| assert seen[0][k] == seen[1][k], "#{k} differs by role" }
    end

    test 'a shot whose noise crosses a threshold answers with it, the same bytes for either role' do
      seen = shot_views(tide_start: 97)
      body = JSON.parse(seen[0][:answer])
      assert_equal true, body.dig('serverGlobals', 'doom_threshold_rite'), 'the crossing is in this answer'
      assert_includes body['doomEffects'].to_json, 'open_rite'
      seen[0].each_key { |k| assert seen[0][k] == seen[1][k], "#{k} differs by role" }
    end

    # Gun fault B: a shot answered while the rite screen is up lands nothing in the browser (no hit, no knock-out). Going
    # below then counts nothing for it, with no word from the browser: the accusations it opened close unsettled, nobody
    # is beaten or wronged by it, and the answer carries no settle.
    test 'a shot that landed nothing, then go below: its accusations close uncounted, either role' do
      %w[A B].each do |fixture|
        sc = shot_scenario(fixture: fixture)
        sc['doom']['start'] = sc['globalVariables']['doom_level'] = 97
        game = game_for(scenario: sc)
        shoot(game, VALE, members: [VALE, ROSS], id: "held-#{fixture}")
        assert_response :ok
        assert_equal %w[open open], accusations(game).values_at(VALE, ROSS).map { |a| a['state'] }, fixture
        post deduction_go_below_game_url(game), as: :json
        assert_response :ok
        body = response.parsed_body
        assert_equal [true, 'tide'], body.values_at('ok', 'trigger'), fixture
        assert_nil body['facts'], "#{fixture}: no settle rides the answer"
        [VALE, ROSS].each do |s|
          a = accusations(game)[s]
          assert_equal 'closed', a['state'], "#{fixture} #{s}"
          assert_not a.key?('result'), "#{fixture} #{s}: nothing counted"
        end
        g = game.reload
        cultists = g.send(:deduction_suspects).select { |s| g.send(:deduction_guilty?, s) }
        fin = state(game).dig('deduction', 'finale')
        assert_equal [], fin['wronged'], fixture
        assert_equal cultists.sort, fin['standing'], "#{fixture}: nobody beaten"
      end
    end

    test 'the browser cannot write the rounds, and the bootstrap carries the spent count after a reload' do
      game = game_for
      shoot(game, VALE)
      assert_equal 5, rounds(game)
      [6, 20, 0].each do |forged|
        put sync_state_game_url(game), params: { globalVariables: { ROUNDS => forged } }, as: :json
        assert_response :ok
        assert_equal 5, rounds(game), "sync wrote the rounds (#{forged})"
      end
      get scenario_game_url(game), as: :json
      assert_response :ok
      assert_equal 5, response.parsed_body.dig('savedGlobalVariables', ROUNDS)
      assert_equal 5, rounds(game)
    end

    def body_search_game
      mission = Mission.find_or_create_by!(name: 'test_body_search') do |m|
        m.display_name = 'Body search'
        m.published = true
        m.difficulty_level = 1
      end
      game = Game.create!(mission: mission, player: @player)
      take_revolver(game)
    end

    # A new or restarted game has it in the case again
    def take_revolver(game)
      game.reload.player_state['inventory'] += [display_case(game.scenario_data)['contents'].first.dup]
      game.save!
      game
    end

    [['the same mystery', false], ['a new mystery', true]].each do |label, new_case|
      test "Start over with #{label} puts the rounds back to 6" do
        game = body_search_game
        assert_equal 6, rounds(game)
        shoot(game, VALE, id: 'before-reset')
        assert_response :ok
        assert_equal 5, rounds(game)
        post reset_game_url(game), params: { runIds: true, newCase: new_case }, as: :json
        assert_response :ok
        assert_equal 6, rounds(game)
        get scenario_game_url(game), as: :json
        assert_equal 6, response.parsed_body.dig('savedGlobalVariables', ROUNDS)
        # the old run's shotId is forgotten with the run: it spends again
        take_revolver(game)
        assert_fired(shoot(game, VALE, id: 'before-reset'), 5)
      end
    end

    test 'the accusation a shot makes is the one the accuse route makes' do
      travel_to(Time.utc(2026, 12, 26, 12, 0, 0)) do
        shot = game_for
        shoot(shot, VALE)
        assert_response :ok
        spoken = game_for
        post deduction_accuse_game_url(spoken), params: { suspect: VALE }, as: :json
        assert_response :ok
        said = accusations(spoken)[VALE]
        assert_equal({ VALE => said.merge('at' => said['at'] - 4000) }, accusations(shot), 'all but the backdated time')
        assert_equal %w[at state], said.keys.sort
      end
    end
  end

  # Threads need real commits, so this class is not transactional and removes only the games it makes.
  class DeductionShotLockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include DeductionShotHelpers
    self.use_transactional_tests = false

    # Holds the first shot inside its lock until released, after the game row has been re-read.
    module Pause
      def do_deduction_shot!(params)
        gate = Thread.current[:shot_pause]
        if gate
          Thread.current[:shot_pause] = nil
          gate[:inside].push(true)
          gate[:release].pop
        end
        super
      end
    end

    setup do
      setup_player
      @games = []
      BreakEscape::Game.prepend(Pause) unless BreakEscape::Game < Pause
    end

    teardown do
      BreakEscape::Game.where(id: @games.map(&:id)).delete_all
    end

    def made_game
      game = game_for
      @games << game
      game
    end

    # The first shot stops inside the lock; the second loads the game (before the first writes) and must wait.
    def two_shots(game, first_id, second_id)
      gate = { inside: Queue.new, release: Queue.new }
      results = []
      second_done = Queue.new
      path = deduction_shot_game_path(game)
      send_shot = lambda do |slot, id|
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post path, params: body_params(VALE, [VALE], id), as: :json
          results[slot] = [s.response.status, s.response.parsed_body]
        end
      end
      one = Thread.new do
        Thread.current[:shot_pause] = gate
        send_shot.call(0, first_id)
      end
      assert Timeout.timeout(10) { gate[:inside].pop }, 'the first shot never reached its lock'
      two = Thread.new do
        send_shot.call(1, second_id)
        second_done.push(true)
      end
      sleep 0.7
      assert second_done.empty?, 'the second shot ran while the first held the game lock'
      gate[:release].push(true)
      one.join(15)
      two.join(15)
      results
    end

    test 'two different shots at once with one round left: one fires, one finds it empty' do
      game = made_game
      set_rounds(game, 1)
      first, second = two_shots(game, 'thread-a', 'thread-b')
      assert_equal 200, first[0]
      assert_fired(first[1], 0)
      assert_equal [422, { 'ok' => false, 'reason' => 'empty' }], second
      assert_equal 0, rounds(game)
      assert_equal 1, noise_count(game)
    end

    test 'the same shot sent twice at once spends one round' do
      game = made_game
      first, second = two_shots(game, 'twin', 'twin')
      assert_equal 200, first[0]
      assert_fired(first[1], 5)
      assert_equal [200, true, 5], [second[0], *second[1].values_at('ok', 'rounds')]
      assert_equal first[1]['doom'], second[1]['doom'], 'the twin carries the same tide'
      assert_equal 5, rounds(game)
      assert_equal 1, noise_count(game)
    end
  end
end
