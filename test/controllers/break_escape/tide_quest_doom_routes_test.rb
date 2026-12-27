# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/doom_scenario'

# B2 quest doom, server half through the real routes: tideEvents.fromGlobal, bringForward's cause kept over a reload
# and closed to the browser, the tick's `chat` read as untrusted, and a pool event's graceNpc deadline grace.
module BreakEscape
  class TideQuestDoomRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    T0 = '2026-12-03 10:00:00'
    GLOBALS = %w[a_due a_warned a_cost b_due b_warned b_cost deep_due deep_clear robes finale
                 clock_go helped_x fw_cause b_lost].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def tide_block(extra = {}, pool_extra: {})
      {
        'marks' => [{ 'id' => 'ev_1', 'peakRise' => 100, 'minutes' => 1 },
                    { 'id' => 'ev_2', 'peakRise' => 100, 'minutes' => 60 }],
        'fixed' => {},
        'pool' => %w[a b].map do |id|
          { 'id' => id, 'due' => "#{id}_due", 'warned' => "#{id}_warned", 'cost' => "#{id}_cost",
            'fixedTask' => "#{id}_fixed", 'notSlots' => [] }.merge(pool_extra.fetch(id, {}))
        end,
        'gapSeconds' => 90, 'deadlineMinutes' => 3, 'unwarnedMinutes' => 10,
        'dropGlobals' => ['robes'], 'finaleGlobals' => ['finale'],
        'dealt' => { 'seed' => 1, 'slots' => { 'ev_1' => 'b', 'ev_2' => 'a' } }
      }.merge(extra)
    end

    # start 10 with drift until 10: the level never moves, so only the minutes fallback reaches a mark
    def still_doom
      DoomScenario.doom('drift' => { 'perMinute' => 6, 'from' => 'pump_read', 'until' => 10 })
    end

    def game_for(block)
      s = DoomScenario.scenario(doom_block: still_doom)
      s['tideEvents'] = block
      GLOBALS.each { |g| s['globalVariables'][g] = false }
      DoomScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
    end

    def tick(game, chat: nil)
      post doom_tick_game_url(game), params: chat.nil? ? {} : { chat: chat }, as: :json
      response.parsed_body if response.body.present?
    end

    def sync(game, globals)
      put sync_state_game_url(game), params: { globalVariables: globals }, as: :json
      response.parsed_body
    end

    def stored(game)
      Game.find(game.id).player_state
    end

    # A server write, as the hand-in route makes it (deduction_complete_quest! writes pq_<s>_helped)
    def server_write!(game, globals)
      g = Game.find(game.id)
      g.player_state['globalVariables'].merge!(globals)
      g.save!
    end

    def at(seconds, &block)
      travel_to(Time.zone.parse(T0) + seconds, &block)
    end

    def start_drift(game)
      at(0) do
        tick(game)
        sync(game, pump_read: true)
        tick(game)
      end
    end

    # --- fromGlobal ---

    test 'fromGlobal: no event before the global turns true; the minutes then count from that tick' do
      game = game_for(tide_block({ 'fromGlobal' => 'clock_go' }))
      start_drift(game)
      [30, 61, 90].each { |s| at(s) { assert_nil tick(game) } }
      refute stored(game).dig('globalVariables', 'b_due')
      at(95) { sync(game, clock_go: true) }
      at(100) { assert_nil tick(game) } # latched here: the events' clock reads 0
      assert_equal 100_000, stored(game).dig('tideEvents', 'fromMs')
      [130, 159].each { |s| at(s) { assert_nil tick(game) } }
      at(161) { assert_equal({ 'b_due' => true }, tick(game)['serverGlobals']) }
      at(170) { sync(game, clock_go: false) }
      assert_equal 100_000, stored(game).dig('tideEvents', 'fromMs'), 'latched: a later false does not stop the clock'
    end

    test 'without fromGlobal the clock is the evening, as before, and no fromMs is stored' do
      game = game_for(tide_block)
      start_drift(game)
      at(30) { tick(game) }
      at(61) { assert_equal({ 'b_due' => true }, tick(game)['serverGlobals']) }
      assert_nil stored(game)['tideEvents']['fromMs']
    end

    # --- bringForward ---

    def forward_block
      tide_block({ 'bringForward' => [{ 'when' => 'helped_x', 'cause' => 'fw_cause' }], 'holdSeconds' => 20 })
    end

    test 'bringForward: the next event comes after the hold, its cause first; both survive a reload' do
      game = game_for(forward_block)
      start_drift(game)
      at(5) { sync(game, fw_cause: true) }
      refute stored(game).dig('globalVariables', 'fw_cause'), 'the cause is server-only'
      server_write!(game, 'helped_x' => true)
      at(10) { assert_nil tick(game) } # the hold starts
      at(25) { assert_nil tick(game) }
      at(30) do
        body = tick(game)
        assert_equal({ 'fw_cause' => true, 'b_due' => true }, body['serverGlobals'])
      end
      ps = stored(game)
      assert_equal true, ps.dig('globalVariables', 'fw_cause')
      assert_equal({ 'ev_1' => 'fw_cause' }, ps.dig('tideEvents', 'forward', 'claimed'))
      assert_equal [0], ps.dig('tideEvents', 'forward', 'done')
      at(40) { sync(game, fw_cause: false) }
      assert_equal true, stored(game).dig('globalVariables', 'fw_cause'), 'a sync cannot clear the cause'
      get scenario_game_url(game)
      assert_response :ok
      assert_equal true, response.parsed_body.dig('savedGlobalVariables', 'fw_cause') ||
                         response.parsed_body.dig('globalVariables', 'fw_cause'), 'the reload carries the cause'
      refute_includes response.body, '"forward"'
      at(61) { assert_nil tick(game) } # ev_1 already ran early: the minute mark adds nothing
      assert_equal 'ev_1', stored(game).dig('tideEvents', 'active', 'mark')
    end

    test 'bringForward acts once: clearing and setting its global again brings nothing more' do
      game = game_for(forward_block)
      start_drift(game)
      server_write!(game, 'helped_x' => true)
      at(10) { tick(game) }
      at(30) { tick(game) }
      server_write!(game, 'helped_x' => false)
      at(40) { tick(game) }
      server_write!(game, 'helped_x' => true)
      at(50) { tick(game) }
      at(80) { tick(game) }
      assert_equal [], stored(game).dig('tideEvents', 'forward', 'pending')
      assert_equal %w[ev_1], stored(game).dig('tideEvents', 'reached')
    end

    test 'a hand-over before fromGlobal starts its hold when the clock starts' do
      game = game_for(forward_block.merge('fromGlobal' => 'clock_go'))
      start_drift(game)
      server_write!(game, 'helped_x' => true)
      [10, 40].each { |s| at(s) { assert_nil tick(game) } }
      assert_nil stored(game).dig('tideEvents', 'forward')
      server_write!(game, 'clock_go' => true)
      at(50) { assert_nil tick(game) }
      assert_equal [{ 'i' => 0, 'atMs' => 0, 'mark' => 'ev_1' }], stored(game).dig('tideEvents', 'forward', 'pending')
      at(69) { assert_nil tick(game) }
      at(71) { assert_equal({ 'fw_cause' => true, 'b_due' => true }, tick(game)['serverGlobals']) }
    end

    # --- a rise before fromGlobal ---

    # ev_1 and ev_2 are both crossed by the drift before the clock starts; the minutes fallback is far off
    def early_rise_block(ev2_rise: 8, extra: {})
      tide_block({ 'fromGlobal' => 'clock_go',
                   'marks' => [{ 'id' => 'ev_1', 'peakRise' => 4, 'minutes' => 60 },
                               { 'id' => 'ev_2', 'peakRise' => ev2_rise, 'minutes' => 90 }] }.merge(extra))
    end

    def moving_game(block)
      s = DoomScenario.scenario
      s['tideEvents'] = block
      GLOBALS.each { |g| s['globalVariables'][g] = false }
      DoomScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: s)
    end

    # the doom only drifts while ticks keep coming
    def drift_for(game, seconds)
      (10..seconds).step(10) { |t| at(t) { tick(game) } }
    end

    # the event globals a tick wrote (the drift also crosses a flood threshold on the way)
    def tide_writes(game)
      (tick(game)&.dig('serverGlobals') || {}).slice('a_due', 'b_due', 'a_cost', 'b_cost')
    end

    test 'a rise before fromGlobal: the events queue in mark order and come out one per gap' do
      game = moving_game(early_rise_block)
      start_drift(game)
      drift_for(game, 90)
      at(100) do # level up 10: both marks crossed, the clock not started
        tick(game)
        sync(game, clock_go: true)
        tick(game)
        ps = stored(game)
        assert_equal 10, ps.dig('globalVariables', 'doom_level') - 10
        assert_equal true, ps.dig('globalVariables', 'b_due')
      end
      assert_equal %w[ev_2], stored(game).dig('tideEvents', 'queue')
      at(110) do
        sync(game, b_warned: true)
        tick(game)
      end
      (120..280).step(10) { |t| at(t) { assert_empty tide_writes(game) } }
      at(290) { assert_equal({ 'b_cost' => true }, tide_writes(game)) }
      (300..370).step(10) { |t| at(t) { assert_empty tide_writes(game) } } # the gap: 90 s from the close
      at(380) { assert_equal({ 'a_due' => true }, tide_writes(game)) }
      assert_equal %w[ev_1 ev_2], stored(game).dig('tideEvents', 'reached')
      assert_equal [], stored(game).dig('tideEvents', 'queue')
    end

    test 'a hand-over before fromGlobal claims a mark the rise had not crossed when the clock started' do
      game = moving_game(early_rise_block(ev2_rise: 100, extra: forward_block.slice('bringForward', 'holdSeconds')))
      start_drift(game)
      server_write!(game, 'helped_x' => true)
      drift_for(game, 90)
      at(100) do
        tick(game)
        sync(game, clock_go: true)
        tick(game)
        assert_equal true, stored(game).dig('globalVariables', 'b_due'), 'ev_1 was coming anyway: no hold'
        refute stored(game).dig('globalVariables', 'fw_cause'), 'and no cause'
      end
      assert_equal %w[ev_2], stored(game).dig('tideEvents', 'forward', 'pending').map { |p| p['mark'] }
    end

    # --- the tick's chat and the grace ---

    def grace_block(cap: nil)
      block = tide_block({}, pool_extra: { 'b' => { 'graceNpc' => 'npc_b' } })
      block['graceCapSeconds'] = cap if cap
      block
    end

    # b is due at 61 s and warned at 70 s, so its deadline is 250 s
    def warned_game(block = grace_block)
      game = game_for(block)
      start_drift(game)
      at(30) { tick(game) }
      at(61) { tick(game) }
      at(65) { sync(game, b_warned: true) }
      at(70) { tick(game) }
      (100..220).step(30) { |s| at(s) { assert_nil tick(game) } }
      game
    end

    test 'tick_chat_param keeps a plain NPC id and nothing else' do
      assert_equal 'npc_b', TideEvents.tick_chat_param('npc_b')
      [nil, '', 7, true, ['npc_b'], { 'id' => 'npc_b' }, 'npc b', "npc_b\n", 'x' * 65, '../npc'].each do |v|
        assert_nil TideEvents.tick_chat_param(v), v.inspect
      end
    end

    test 'the doom view asks for the chat on a tick only when an event names graceNpc' do
      get scenario_game_url(game_for(grace_block))
      assert_equal true, response.parsed_body.dig('doom', 'chatTicks')
      refute_includes response.body, 'graceNpc'
      refute_includes response.body, 'npc_b'
      get scenario_game_url(game_for(tide_block))
      assert_nil response.parsed_body.dig('doom', 'chatTicks')
    end

    test 'grace: the deadline on a tick with its chat open is charged one tick after the chat closes, over a reload' do
      game = warned_game
      at(250) { assert_nil tick(game, chat: 'npc_b') }
      grace = stored(game).dig('tideEvents', 'active', 'grace')
      assert_equal 250_000, grace['fromMs']
      game = Game.find(game.id) # a reload mid-chat: the state is on the row
      at(280) { assert_nil tick(game, chat: 'npc_b') }
      at(310) { assert_nil tick(game) } # first tick with the chat closed holds
      at(340) { assert_equal({ 'b_cost' => true }, tick(game)['serverGlobals']) }
      assert_equal 'ignored', stored(game).dig('tideEvents', 'closed', 'ev_1')
    end

    test 'grace: a chat the client claims open for ever is charged at the cap' do
      game = warned_game(grace_block(cap: 60))
      at(250) { assert_nil tick(game, chat: 'npc_b') }
      at(280) { assert_nil tick(game, chat: 'npc_b') }
      at(310) { assert_equal({ 'b_cost' => true }, tick(game, chat: 'npc_b')['serverGlobals']) }
    end

    test 'grace: another chat, or a malformed one, is no chat: charged on the deadline tick' do
      [{ 'id' => 'npc_b' }, 'npc_b; x', 'npc_a'].each do |chat|
        game = warned_game
        at(250) { assert_equal({ 'b_cost' => true }, tick(game, chat: chat)['serverGlobals']) }
      end
    end

    test 'no graceNpc: a claimed chat changes nothing' do
      game = warned_game(tide_block)
      at(250) { assert_equal({ 'b_cost' => true }, tick(game, chat: 'npc_b')['serverGlobals']) }
    end

    test 'grace: lostTo already set charges at once with the chat open' do
      game = warned_game(tide_block({}, pool_extra: { 'b' => { 'graceNpc' => 'npc_b', 'lostTo' => 'b_lost' } }))
      at(240) { sync(game, b_lost: true) }
      at(245) { assert_equal({ 'b_cost' => true }, tick(game, chat: 'npc_b')['serverGlobals']) }
    end
  end
end
