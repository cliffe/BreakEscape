# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/doom_scenario'
require_relative '../../support/pq_deal_scan'

# T5 tide events, server half (T5_TIDE_EVENTS.md section 7): the step on the tick and on an apply, the server-only
# globals, a crossing's complete_task during the step, and every serving route keeping the deal to itself.
module BreakEscape
  class TideEventsRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    T0 = '2026-12-03 10:00:00'

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def tide_block
      {
        'marks' => [{ 'id' => 'ev_1', 'peakRise' => 100, 'minutes' => 1 },
                    { 'id' => 'deep', 'peakRise' => 30, 'minutes' => 50, 'fixed' => 'deep' },
                    { 'id' => 'ev_2', 'peakRise' => 100, 'minutes' => 60 }],
        'fixed' => { 'deep' => { 'due' => 'deep_due', 'closedBy' => 'deep_clear' } },
        'pool' => %w[a b].map do |id|
          { 'id' => id, 'due' => "#{id}_due", 'warned' => "#{id}_warned", 'cost' => "#{id}_cost",
            'fixedTask' => "#{id}_fixed", 'notSlots' => id == 'a' ? ['ev_1'] : [] }
        end,
        'gapSeconds' => 90, 'deadlineMinutes' => 3, 'unwarnedMinutes' => 10,
        'dropGlobals' => ['robes'], 'finaleGlobals' => ['finale'],
        'dealt' => { 'seed' => 1, 'slots' => { 'ev_1' => 'b', 'ev_2' => 'a' } }
      }
    end

    def scenario(doom_block: DoomScenario.doom)
      s = DoomScenario.scenario(doom_block: doom_block)
      s['tideEvents'] = tide_block
      %w[a_due a_warned a_cost b_due b_warned b_cost deep_due deep_clear robes finale].each { |g| s['globalVariables'][g] = false }
      s
    end

    def still_doom
      DoomScenario.doom('drift' => { 'perMinute' => 6, 'from' => 'pump_read', 'until' => 10 }) # start 10: never moves
    end

    def game_for(scn = scenario)
      DoomScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scn)
    end

    def tick(game)
      post doom_tick_game_url(game), params: {}, as: :json
      response.parsed_body if response.body.present?
    end

    def sync(game, globals)
      put sync_state_game_url(game), params: { globalVariables: globals }, as: :json
      response.parsed_body
    end

    def stored(game)
      Game.find(game.id).player_state
    end

    def start_drift(game)
      travel_to(Time.zone.parse(T0)) do
        tick(game)
        sync(game, pump_read: true)
        tick(game)
      end
    end

    def at(seconds, &block)
      travel_to(Time.zone.parse(T0) + seconds, &block)
    end

    test 'seeded from the saved deal, only with the block and the bar' do
      st = stored(game_for)['tideEvents']
      assert_equal({ 'ev_1' => 'b', 'ev_2' => 'a' }, st['dealt'])
      assert_equal [0, [], [], nil], st.values_at('peakRise', 'reached', 'queue', 'active')
      assert_nil stored(DoomScenario.create(break_escape_missions(:ceo_exfil), @player))['tideEvents']
      no_deal = scenario
      no_deal['tideEvents'].delete('dealt')
      assert_nil stored(game_for(no_deal))['tideEvents'], 'a game from before the deal has no events'
    end

    test 'deal_tide_events! deals from the block with its own seed, and does nothing without one' do
      data = scenario
      data['tideEvents'].delete('dealt')
      game = Game.new(scenario_data: data)
      game.deal_tide_events!(seed: 7)
      cfg = TideEventModel.config_in(data)
      assert_equal({ 'seed' => 7, 'slots' => TideEventModel.deal(cfg, 7) }, game.scenario_data['tideEvents']['dealt'])
      bare = Game.new(scenario_data: DoomScenario.scenario)
      bare.deal_tide_events!(seed: 7)
      assert_nil bare.scenario_data['tideEvents']
    end

    test 'a tick with the level still answers 200 with the tide write alone, and rev is untouched' do
      game = game_for(scenario(doom_block: still_doom))
      start_drift(game)
      rev = stored(game)['doom']['rev']
      at(30) { assert_nil tick(game) }
      at(59) { assert_nil tick(game) }
      at(61) do
        body = tick(game)
        assert_response :ok
        assert_equal({ 'b_due' => true }, body['serverGlobals'])
        assert_nil body['doom'], 'no level change, so no doom view and no rev for the browser to order'
      end
      assert_equal rev, stored(game)['doom']['rev']
      assert_equal true, stored(game).dig('globalVariables', 'b_due')
      assert_equal 'ev_1', stored(game).dig('tideEvents', 'active', 'mark')
    end

    test 'the browser cannot write a due or cost, dealt or not; a warning it reports starts the deadline' do
      game = game_for(scenario(doom_block: still_doom))
      start_drift(game)
      at(61) { tick(game) }
      at(62) { sync(game, a_due: true, a_cost: true, b_cost: true, deep_due: true, b_due: false, b_warned: true) }
      g = stored(game)['globalVariables']
      %w[a_due a_cost b_cost deep_due].each { |name| refute g[name], name }
      assert_equal [true, true], g.values_at('b_due', 'b_warned')
      at(70) { tick(game) } # the warning is seen at 70 s active
      (100..220).step(30) { |s| at(s) { assert_nil tick(game) } }
      at(249) { assert_nil tick(game) }
      at(250) { assert_equal({ 'b_cost' => true }, tick(game)['serverGlobals']) }
      assert_equal 'ignored', stored(game).dig('tideEvents', 'closed', 'ev_1')
    end

    test "a crossing's complete_task during the tick replaces the hashes; the step still writes and saves" do
      scn = scenario
      scn['tideEvents']['marks'][0]['minutes'] = 5 # ev_1 and deep both reached on the 300 s tick
      game = game_for(scn)
      start_drift(game)
      (30..270).step(30) { |s| at(s) { tick(game) } } # a long gap adds nothing, so tick as the browser does
      at(300) do
        body = tick(game) # 300 s at 6/min: 40, the gallery crossing completes doom_task
        assert_response :ok
        assert_equal 40, body.dig('serverGlobals', 'doom_level')
        assert_equal true, body.dig('serverGlobals', 'deep_due')
      end
      ps = stored(game)
      assert_equal 'completed', ps.dig('objectivesState', 'tasks', 'doom_task', 'status')
      assert_equal true, ps.dig('globalVariables', 'deep_due')
      assert_equal 'deep', ps.dig('tideEvents', 'active', 'mark'), 'the Deep One goes first'
      assert_equal ['ev_1'], ps.dig('tideEvents', 'queue')
    end

    test 'nothing is queued or released before the evening; an earlier rise counts once it starts' do
      game = game_for
      post doom_add_game_url(game), params: { source: 'wrong_call', n: 1 }, as: :json
      assert_response :ok
      assert_nil response.parsed_body.dig('serverGlobals', 'deep_due')
      assert_equal [[], [], nil], stored(game)['tideEvents'].values_at('reached', 'queue', 'active')
      refute stored(game).dig('globalVariables', 'deep_due')
      start_drift(game)
      assert_equal true, stored(game).dig('globalVariables', 'deep_due')
      assert_equal 'deep', stored(game).dig('tideEvents', 'active', 'mark')
    end

    test 'a doom/add that lifts the peak past a mark carries the due global' do
      game = game_for
      start_drift(game)
      post doom_add_game_url(game), params: { source: 'wrong_call', n: 1 }, as: :json
      assert_response :ok
      assert_equal true, response.parsed_body.dig('serverGlobals', 'deep_due')
    end

    test 'no serving route carries the block, the deal or the run state' do
      game = game_for
      get scenario_game_url(game)
      assert_response :ok
      boot = response.parsed_body
      assert_nil boot['tideEvents']
      refute_includes response.body, '"slots"'
      refute_includes response.body, '"dealt"'
      [boot['savedGlobalVariables'], boot['globalVariables']].compact.each do |g|
        %w[a_due b_due deep_due].each { |name| refute g[name], name }
      end

      get objectives_game_url(game)
      refute_includes response.body, 'tideEvents'
      refute_includes response.body, '"dealt"'
      put sync_state_game_url(game), params: { globalVariables: { pump_read: true } }, as: :json
      refute_includes response.body, 'tideEvents'
      post doom_tick_game_url(game), params: {}, as: :json
      refute_includes response.body.to_s, 'tideEvents'
      post reset_game_url(game), params: {}, as: :json
      refute_includes response.body, 'tideEvents'
      refute_includes response.body, '"dealt"'
    end

    test 'ruling 1: a hidden fix task changes neither the score nor the aims, and its aim never shows open' do
      data = JSON.parse(ScenarioBinding.render(File.read(Engine.root.join('scenarios/test_tide_queue/scenario.json.erb'))))
      data['tideEvents']['dealt'] = { 'seed' => 1, 'slots' => { 'ev_1' => 'lights', 'ev_2' => 'caller' } }
      game = DoomScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: data)
      game.send(:set_scoring_totals)
      game.save!
      totals = [game.total_tasks, game.total_aims]
      %w[tq_lights_fixed tq_caller_fixed].each do |task|
        post complete_task_game_url(game, task_id: task), params: {}, as: :json
        assert_response :unprocessable_entity, 'refused before its event is due'
        assert_includes response.body, 'Not available yet'
      end
      game.reload
      refute_equal 'completed', game.player_state.dig('objectivesState', 'tasks', 'tq_lights_fixed', 'status')
      game.player_state['globalVariables'].merge!('tq_lights_due' => true, 'tq_caller_due' => true) # as the server's step does
      game.save!
      %w[tq_lights_fixed tq_caller_fixed].each do |task|
        post complete_task_game_url(game, task_id: task), params: {}, as: :json
        assert_response :ok
      end
      game.reload
      assert_equal [0, 0], [game.tasks_completed.to_i, game.objectives_completed.to_i]
      assert_equal totals, [game.total_tasks, game.total_aims]
      assert_equal [1, 1], totals, 'only the visible aim and task are counted'
      get objectives_game_url(game)
      aim = response.parsed_body.dig('aims', 'tq_aim_hidden')
      refute_includes %w[active completed], aim&.dig('status'), "the hidden aim shows: #{aim.inspect}"
      get scenario_game_url(game)
      aim = response.parsed_body.dig('objectivesState', 'aims', 'tq_aim_hidden')
      refute_includes %w[active completed], aim&.dig('status'), "the bootstrap shows the hidden aim: #{aim.inspect}"
    end

    test 'Start over keeps the deal and resets the run' do
      game = game_for(scenario(doom_block: still_doom))
      start_drift(game)
      at(61) { tick(game) }
      assert_equal 'ev_1', stored(game).dig('tideEvents', 'active', 'mark')
      post reset_game_url(game), params: {}, as: :json
      assert_response :ok
      st = stored(game)['tideEvents']
      assert_equal({ 'ev_1' => 'b', 'ev_2' => 'a' }, st['dealt'])
      assert_equal [0, [], [], nil], st.values_at('peakRise', 'reached', 'queue', 'active')
    end

    # A case with role sets (test_pq_deal) plus the tide block and bar, rendered by the real creation path. Each
    # render is a fresh copy. Dealt case values are never printed: compare with assert(a == b, 'words').
    def case_template
      data = PqDealScan.scenario
      data['doom'] = DoomScenario.doom('drift' => { 'perMinute' => 1, 'until' => 1 })
      data['tideEvents'] = tide_block.except('dealt')
      %w[a_due a_warned a_cost b_due b_warned b_cost deep_due deep_clear robes finale].each { |g| data['globalVariables'][g] = false }
      data
    end

    def rendering(render)
      original = Mission.instance_method(:generate_scenario_data)
      Mission.send(:define_method, :generate_scenario_data) { |*| render.call }
      yield
    ensure
      Mission.send(:define_method, :generate_scenario_data, original)
    end

    def game_for_new_case_mission
      mission = Mission.find_or_create_by!(name: 'test_pq_deal') do |m|
        m.display_name = 'PQ deal'
        m.published = true
        m.difficulty_level = 1
      end
      rendering(-> { case_template }) { Game.create!(mission: mission, player: @player) }
    end

    test 'Start over with a new mystery deals the events again and resets the run; the same mystery keeps the deal' do
      game = game_for_new_case_mission
      (0..90).step(30) { |s| at(s) { tick(game) } }
      first = Game.find(game.id).scenario_data['tideEvents']['dealt']
      refute_nil first['seed']
      active = stored(game).dig('tideEvents', 'active', 'mark')
      assert_equal 'ev_1', active
      old_due = "#{first['slots']['ev_1']}_due"
      assert_equal true, stored(game).dig('globalVariables', old_due)

      rendering(-> { case_template }) { post reset_game_url(game), params: { newCase: true }, as: :json }
      assert_response :ok
      data = Game.find(game.id).scenario_data
      refute_equal first['seed'], data['tideEvents']['dealt']['seed'], 'a new seed'
      st = stored(game)['tideEvents']
      assert_equal data['tideEvents']['dealt']['slots'], st['dealt'], 'the run follows the new deal'
      assert_equal [0, [], [], nil, {}], st.values_at('peakRise', 'reached', 'queue', 'active', 'closed')
      refute stored(game).dig('globalVariables', old_due), 'the old due is gone'
      # a re-deal can match the old slots by chance, so check the slots come from the new seed
      assert_equal TideEventModel.deal(TideEventModel.config_in(data), data['tideEvents']['dealt']['seed']), st['dealt']
      get scenario_game_url(game)
      refute_includes response.body, '"dealt"'
      assert_nil response.parsed_body['tideEvents']

      post reset_game_url(game), params: {}, as: :json # same mystery
      assert_response :ok
      assert_equal data['tideEvents']['dealt'], Game.find(game.id).scenario_data['tideEvents']['dealt']
    end

    test 'a failed new-case render keeps the old deal and the run' do
      game = game_for_new_case_mission
      (0..90).step(30) { |s| at(s) { tick(game) } }
      before = [Game.find(game.id).scenario_data['tideEvents']['dealt'], stored(game)['tideEvents']]
      rendering(-> { raise 'boom' }) { post reset_game_url(game), params: { newCase: true }, as: :json }
      assert_response :internal_server_error
      assert_equal before, [Game.find(game.id).scenario_data['tideEvents']['dealt'], stored(game)['tideEvents']]
    end

    test 'the same event seed deals the same events whoever the cultists are' do
      deal = lambda do |case_seed|
        game = Game.new(scenario_data: case_template)
        game.deal_deduction_case!(seed: case_seed)
        game.deal_tide_events!(seed: 7)
        [game.scenario_data.dig('social', 'deduction', 'solution'), game.scenario_data['tideEvents']['dealt']]
      end
      solution, events = deal.call(1)
      other = (2..60).lazy.map { |s| deal.call(s) }.find { |sol, _| sol != solution }
      assert other, 'some seed in 2..60 deals another solution'
      assert_equal events, other.last
    end
  end
end
