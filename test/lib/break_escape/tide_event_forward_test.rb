# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # tideEvents.bringForward / holdSeconds and a pool event's graceNpc (B2, quest doom). Pure model; the server half
  # (fromGlobal, the tick's chat, reloads) is in test/models/break_escape/tide_quest_doom_test.rb.
  class TideEventForwardTest < ActiveSupport::TestCase
    MIN = 60_000

    def block(extra = {})
      {
        'marks' => [{ 'id' => 'ev_1', 'peakRise' => 16, 'minutes' => 30 },
                    { 'id' => 'ev_2', 'peakRise' => 32, 'minutes' => 60 },
                    { 'id' => 'deep', 'peakRise' => 52, 'minutes' => 90, 'fixed' => 'deep' }],
        'fixed' => { 'deep' => { 'due' => 'deep_due', 'closedBy' => 'deep_clear' } },
        'pool' => %w[a b].map do |id|
          { 'id' => id, 'due' => "#{id}_due", 'warned' => "#{id}_warned", 'cost' => "#{id}_cost",
            'fixedTask' => "#{id}_fixed", 'lostTo' => "#{id}_lost" }
        end,
        'gapSeconds' => 90, 'deadlineMinutes' => 3, 'unwarnedMinutes' => 10, 'finaleGlobals' => ['finale'],
        'bringForward' => [{ 'when' => 'pq_x_helped', 'cause' => 'v_cause_x' },
                           { 'when' => 'pq_y_helped', 'cause' => 'v_cause_y' }]
      }.merge(extra)
    end

    def state(extra = {})
      TideEventModel.fresh_state(TideEventModel.config_in('tideEvents' => block(extra)), { 'ev_1' => 'a', 'ev_2' => 'b' })
    end

    def step(st, peak: 0, ms: 0, globals: {}, tasks: [], chat: TideEventModel::NO_TICK)
      TideEventModel.step(st, peak_rise: peak, active_ms: ms, globals: globals, tasks_done: tasks, chat: chat)
    end

    test 'absent keys store the same config as before' do
      plain = block.except('bringForward')
      cfg = TideEventModel.config_in('tideEvents' => plain)
      refute cfg.key?('bringForward')
      refute cfg.key?('holdSeconds')
      refute cfg.key?('fromGlobal')
      refute cfg.key?('graceCapSeconds')
      refute cfg['pool'].first.key?('graceNpc')
    end

    test 'defaults: holdSeconds 20; causes are server-only' do
      cfg = TideEventModel.config_in('tideEvents' => block)
      assert_equal 20, cfg['holdSeconds']
      assert_includes TideEventModel.server_only_names(cfg), 'v_cause_x'
      assert_includes TideEventModel.server_only_names(cfg), 'v_cause_y'
    end

    test 'a helped cultist brings the next unreached event forward after the hold, cause before due' do
      st = state
      assert_equal({}, step(st, ms: MIN, globals: { 'pq_x_helped' => true }))
      assert_equal({}, step(st, ms: MIN + 19_000, globals: { 'pq_x_helped' => true }), 'held for 20 s')
      writes = step(st, ms: MIN + 20_000, globals: { 'pq_x_helped' => true })
      assert_equal({ 'v_cause_x' => true, 'a_due' => true }, writes)
      assert_equal %w[v_cause_x a_due], writes.keys, 'the cause is written just before the due global'
      assert_equal 'v_cause_x', st['forward']['claimed']['ev_1']
      # once only: the same global still true brings nothing more
      st['active'] = nil
      st['lastClosedMs'] = 0
      assert_equal({}, step(st, ms: 10 * MIN, globals: { 'pq_x_helped' => true }))
      assert_equal %w[ev_1], st['reached']
    end

    test 'a rise that crosses the mark on the same hand-in starts exactly one event' do
      st = state
      # the +20 crosses ev_1 (16) in the same step that the helped global is first seen
      assert_equal({}, step(st, peak: 20, ms: MIN, globals: { 'pq_x_helped' => true }), 'nothing released during the hold')
      assert_empty st['queue'], 'claimed and held, not yet queued'
      assert_equal({ 'v_cause_x' => true, 'a_due' => true }, step(st, peak: 20, ms: MIN + 20_000, globals: { 'pq_x_helped' => true }))
      assert_empty st['queue']
      refute_includes st['reached'], 'ev_2', 'never two: ev_2 keeps its place'
    end

    test 'a running event: the brought-forward one is queued and follows after the gap' do
      st = state
      step(st, peak: 16, ms: MIN) # ev_1 releases
      assert_equal 'ev_1', st['active']['mark']
      step(st, ms: 2 * MIN, globals: { 'pq_x_helped' => true })
      step(st, ms: 2 * MIN + 20_000, globals: { 'pq_x_helped' => true })
      assert_equal %w[ev_2], st['queue']
      assert_equal 'ev_1', st['active']['mark'], 'never two at once'
      # ev_1 handled; ev_2 waits for the 90 s gap
      assert_equal({}, step(st, ms: 3 * MIN, globals: { 'pq_x_helped' => true }, tasks: ['a_fixed']))
      assert_equal({}, step(st, ms: 4 * MIN, globals: { 'pq_x_helped' => true }))
      assert_equal({ 'v_cause_x' => true, 'b_due' => true }, step(st, ms: 4 * MIN + 30_000, globals: { 'pq_x_helped' => true }))
    end

    test 'two helped: two events, in mark order, one at a time, never skipping' do
      st = state
      g = { 'pq_x_helped' => true, 'pq_y_helped' => true }
      step(st, ms: MIN, globals: g)
      assert_equal({ 'v_cause_x' => true, 'a_due' => true }, step(st, ms: MIN + 20_000, globals: g))
      assert_equal %w[ev_1 ev_2], st['reached'], 'the second entry claims the next mark'
      assert_equal %w[ev_2], st['queue']
      assert_equal 'v_cause_y', st['forward']['claimed']['ev_2']
      step(st, ms: 2 * MIN, globals: g, tasks: ['a_fixed'])
      assert_equal({ 'v_cause_y' => true, 'b_due' => true }, step(st, ms: 4 * MIN, globals: g, tasks: ['a_fixed']))
    end

    test 'nothing left: nothing happens; the finale: nothing and no line' do
      st = state
      st['reached'] = %w[ev_1 ev_2 deep]
      step(st, ms: MIN, globals: { 'pq_x_helped' => true })
      assert_equal({}, step(st, ms: 2 * MIN, globals: { 'pq_x_helped' => true }))
      assert_empty st['forward']['claimed']

      st = state
      step(st, ms: MIN, globals: { 'pq_x_helped' => true })
      assert_equal({}, step(st, ms: 2 * MIN, globals: { 'pq_x_helped' => true, 'finale' => true }))
      assert_empty st['forward']['claimed']
      assert_equal [0], st['forward']['done']
    end

    test 'an unhelped quest (global false) brings nothing' do
      st = state
      assert_equal({}, step(st, ms: 5 * MIN, globals: { 'pq_x_helped' => false }))
      assert_empty st['reached']
    end

    test 'an event already queued is left alone: no hold, no cause, and the next unreached one is claimed' do
      st = state
      step(st, peak: 16, ms: MIN)                        # ev_1 runs
      step(st, peak: 16, ms: 2 * MIN, tasks: ['a_fixed']) # handled; the gap starts
      st['reached'] << 'ev_2'
      st['queue'] << 'ev_2'                              # ev_2 queued, waiting for the gap
      g = { 'pq_x_helped' => true }
      assert_equal({ 'b_due' => true }, step(st, peak: 16, ms: 3 * MIN + 30_000, globals: g), 'the gap alone, no hold, no cause')
      assert_equal 'deep', st['forward']['pending'].first['mark']
    end

    test 'queued event and nothing unreached: the hand-over does nothing and says so in the state' do
      st = state
      st['reached'] = %w[ev_1 ev_2 deep]
      st['queue'] = %w[ev_2]
      writes = step(st, ms: MIN, globals: { 'pq_x_helped' => true })
      assert_equal({ 'b_due' => true }, writes, 'released now, with no cause')
      assert_empty st['forward']['claimed']
      assert_empty st['forward']['pending']
      assert_equal [0], st['forward']['nothing']
    end

    test 'a mark the minutes reached since the last step is not claimed' do
      st = state
      writes = step(st, ms: 30 * MIN, globals: { 'pq_x_helped' => true })
      assert_equal({ 'a_due' => true }, writes)
      assert_equal 'ev_2', st['forward']['pending'].first['mark']
    end

    test 'a later mark reached during the hold waits, then follows the claimed one after the gap' do
      st = state
      g = { 'pq_x_helped' => true }
      step(st, ms: MIN, globals: g) # claims ev_1
      assert_equal({}, step(st, peak: 32, ms: MIN + 1000, globals: g))
      assert_claimed_then_next(st, g)
    end

    test "the hand-over's own rise crosses the claimed mark and the next: claimed first, next after the gap, once" do
      st = state
      g = { 'pq_x_helped' => true }
      assert_equal({}, step(st, peak: 32, ms: MIN, globals: g))
      assert_claimed_then_next(st, g)
    end

    test 'the same with a save and reload during the hold' do
      st = state
      g = { 'pq_x_helped' => true }
      step(st, peak: 32, ms: MIN, globals: g)
      st = JSON.parse(st.to_json)
      assert_equal({}, step(st, peak: 32, ms: MIN + 10_000, globals: g))
      assert_claimed_then_next(JSON.parse(st.to_json), g)
    end

    test 'the same with a notSlots event as the later one' do
      pool = block['pool'].map { |p| p['id'] == 'b' ? p.merge('notSlots' => ['ev_1']) : p }
      st = state('pool' => pool)
      g = { 'pq_x_helped' => true }
      assert_equal({}, step(st, peak: 32, ms: MIN, globals: g))
      assert_claimed_then_next(st, g)
    end

    test 'a later fixed event waits for the claimed one too' do
      st = state
      g = { 'pq_x_helped' => true }
      assert_equal({}, step(st, peak: 52, ms: MIN, globals: g))
      assert_equal({ 'v_cause_x' => true, 'a_due' => true }, step(st, peak: 52, ms: MIN + 20_000, globals: g))
      step(st, ms: 2 * MIN, globals: g, tasks: ['a_fixed'])
      assert_equal({ 'deep_due' => true }, step(st, ms: 4 * MIN, globals: g, tasks: ['a_fixed']))
    end

    test 'an earlier mark is not delayed by a held one' do
      st = state
      st['reached'] = %w[ev_1]
      st['queue'] = %w[ev_1]
      st['lastClosedMs'] = MIN
      g = { 'pq_x_helped' => true }
      step(st, ms: MIN, globals: g) # claims ev_2, inside the gap
      st['lastClosedMs'] = nil
      assert_equal({ 'a_due' => true }, step(st, ms: MIN + 1000, globals: g))
      assert_equal 'ev_2', st['forward']['pending'].first['mark']
    end

    # ev_1 claimed at MIN with ev_2 already crossed: ev_1 and its cause when the hold ends, then ev_2 after the gap
    def assert_claimed_then_next(st, globals)
      assert_equal({}, step(st, peak: 32, ms: MIN + 19_000, globals: globals), 'nothing overtakes the held one')
      writes = step(st, peak: 32, ms: MIN + 20_000, globals: globals)
      assert_equal %w[v_cause_x a_due], writes.keys
      assert_equal({}, step(st, ms: 2 * MIN, globals: globals, tasks: ['a_fixed']))
      assert_equal({}, step(st, ms: 2 * MIN + 89_000, globals: globals, tasks: ['a_fixed']))
      assert_equal({ 'b_due' => true }, step(st, ms: 2 * MIN + 90_000, globals: globals, tasks: ['a_fixed']))
      step(st, ms: 4 * MIN, globals: globals, tasks: %w[a_fixed b_fixed])
      assert_equal({}, step(st, ms: 8 * MIN, globals: globals, tasks: %w[a_fixed b_fixed]))
      assert_equal %w[ev_1 ev_2], st['reached']
      assert_empty st['queue']
    end

    # --- grace ---

    def grace_state
      pool = block['pool'].map { |p| p['id'] == 'a' ? p.merge('graceNpc' => 'caller') : p }
      st = state('pool' => pool, 'bringForward' => [])
      step(st, peak: 16, ms: 0, chat: nil)
      step(st, ms: 10_000, globals: { 'a_warned' => true }, chat: nil)
      st
    end

    test 'grace config: graceCapSeconds defaults to 120 only when an event names graceNpc' do
      st = grace_state
      assert_equal 120, st['cfg']['graceCapSeconds']
      assert_equal 'caller', st['cfg']['pool'].first['graceNpc']
    end

    test 'no grace: deadline charged on the tick with the chat open when graceNpc is absent' do
      st = state('bringForward' => [])
      step(st, peak: 16, ms: 0, chat: nil)
      step(st, ms: 10_000, globals: { 'a_warned' => true }, chat: nil)
      assert_equal({ 'a_cost' => true }, step(st, ms: 4 * MIN, globals: { 'a_warned' => true }, chat: 'caller'))
    end

    test 'an earlier mark waiting for the gap is not overtaken by the claimed one when a fixed mark is queued' do
      marks = [{ 'id' => 'ev_0', 'peakRise' => 4, 'minutes' => 10 }] + block['marks']
      pool = block['pool'] + [{ 'id' => 'z', 'due' => 'z_due', 'warned' => 'z_warned', 'cost' => 'z_cost', 'fixedTask' => 'z_fixed' }]
      cfg = TideEventModel.config_in('tideEvents' => block('marks' => marks, 'pool' => pool))
      st = TideEventModel.fresh_state(cfg, { 'ev_0' => 'z', 'ev_1' => 'a', 'ev_2' => 'b' })
      st['lastClosedMs'] = MIN # an event has just closed, so ev_0 waits out the 90 s gap
      g = { 'pq_x_helped' => true }
      assert_equal({}, step(st, peak: 5, ms: MIN + 1_000))
      assert_equal({}, step(st, peak: 53, ms: MIN + 2_000, globals: g), 'the hand-over claims ev_1; its rise crosses deep')
      assert_equal({}, step(st, peak: 53, ms: MIN + 30_000, globals: g), 'hold over, still in the gap')
      assert_equal({ 'z_due' => true }, step(st, peak: 53, ms: MIN + 90_000, globals: g), 'ev_0 first')
      step(st, peak: 53, ms: MIN + 100_000, globals: g, tasks: ['z_fixed'])
      assert_equal({ 'v_cause_x' => true, 'a_due' => true },
                   step(st, peak: 53, ms: MIN + 190_000, globals: g, tasks: ['z_fixed']), 'then the claimed one')
      step(st, peak: 53, ms: MIN + 200_000, globals: g, tasks: %w[z_fixed a_fixed])
      assert_equal({ 'deep_due' => true },
                   step(st, peak: 53, ms: MIN + 290_000, globals: g, tasks: %w[z_fixed a_fixed]), 'then the fixed one')
    end

    test 'deadline on the tick that opens its own chat, unsolved: charged one tick after the chat closes, once' do
      st = grace_state
      g = { 'a_warned' => true }
      assert_equal({}, step(st, ms: 4 * MIN, globals: g, chat: 'caller'), 'opening tick: held')
      assert_equal({}, step(st, ms: 4 * MIN + 30_000, globals: g, chat: 'caller'), 'still open: held')
      assert_equal({}, step(st, ms: 4 * MIN + 30_001, globals: g), 'a doom apply mid-chat moves nothing')
      assert_equal({}, step(st, ms: 5 * MIN, globals: g, chat: nil), 'the tick that sees it closed: held')
      assert_equal({ 'a_cost' => true }, step(st, ms: 5 * MIN + 30_000, globals: g, chat: nil), 'one tick after: charged')
      assert_equal 'ignored', st['closed']['ev_1']
      assert_equal({}, step(st, ms: 6 * MIN, globals: g, chat: nil), 'charged once')
    end

    test 'solved mid-chat wins' do
      st = grace_state
      g = { 'a_warned' => true }
      step(st, ms: 4 * MIN, globals: g, chat: 'caller')
      assert_equal({}, step(st, ms: 5 * MIN, globals: g, tasks: ['a_fixed'], chat: 'caller'))
      assert_equal 'handled', st['closed']['ev_1']
    end

    test 'solved on the closing tick still wins' do
      st = grace_state
      g = { 'a_warned' => true }
      step(st, ms: 4 * MIN, globals: g, chat: 'caller')
      step(st, ms: 5 * MIN, globals: g, chat: nil)
      assert_equal({}, step(st, ms: 6 * MIN, globals: g, tasks: ['a_fixed'], chat: nil))
      assert_equal 'handled', st['closed']['ev_1']
    end

    test 'reopened: no second grace' do
      st = grace_state
      g = { 'a_warned' => true }
      step(st, ms: 4 * MIN, globals: g, chat: 'caller')
      step(st, ms: 4 * MIN + 30_000, globals: g, chat: nil)
      assert_equal({ 'a_cost' => true }, step(st, ms: 5 * MIN, globals: g, chat: 'caller'))
    end

    test 'another NPC chat open: no grace' do
      st = grace_state
      assert_equal({ 'a_cost' => true }, step(st, ms: 4 * MIN, globals: { 'a_warned' => true }, chat: 'someone_else'))
    end

    test 'the cap ends a chat the client claims is open for ever' do
      st = grace_state
      g = { 'a_warned' => true }
      step(st, ms: 4 * MIN, globals: g, chat: 'caller')
      assert_equal({}, step(st, ms: 5 * MIN, globals: g, chat: 'caller'))
      assert_equal({ 'a_cost' => true }, step(st, ms: 6 * MIN, globals: g, chat: 'caller'), '120 s after the grace began')
    end

    test 'lostTo already set: charged at once, no grace' do
      st = grace_state
      assert_equal({ 'a_cost' => true }, step(st, ms: 4 * MIN, globals: { 'a_warned' => true, 'a_lost' => true }, chat: 'caller'))
      st = grace_state
      step(st, ms: 4 * MIN, globals: { 'a_warned' => true }, chat: 'caller')
      assert_equal({ 'a_cost' => true }, step(st, ms: 4 * MIN + 30_000, globals: { 'a_warned' => true, 'a_lost' => true }, chat: 'caller'))
    end
  end
end
