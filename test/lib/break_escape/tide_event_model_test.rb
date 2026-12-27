# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  class TideEventModelTest < ActiveSupport::TestCase
    MIN = 60_000

    def block
      {
        'marks' => [{ 'id' => 'ev_1', 'peakRise' => 6, 'minutes' => 10 },
                    { 'id' => 'deep', 'peakRise' => 13, 'minutes' => 18, 'fixed' => 'deep' },
                    { 'id' => 'ev_2', 'peakRise' => 24, 'minutes' => 30 }],
        'fixed' => { 'deep' => { 'due' => 'deep_due', 'closedBy' => 'deep_clear' } },
        'pool' => %w[a b c d].map do |id|
          { 'id' => id, 'due' => "#{id}_due", 'warned' => "#{id}_warned", 'cost' => "#{id}_cost",
            'fixedTask' => "#{id}_fixed", 'notSlots' => id == 'a' ? ['ev_1'] : [] }
        end,
        'gapSeconds' => 90, 'deadlineMinutes' => 3, 'unwarnedMinutes' => 10,
        'dropGlobals' => ['robes'], 'finaleGlobals' => ['finale']
      }
    end

    def cfg
      TideEventModel.config_in('tideEvents' => block)
    end

    def state(dealt = { 'ev_1' => 'b', 'ev_2' => 'a' })
      TideEventModel.fresh_state(cfg, dealt)
    end

    def step(st, peak: 0, ms: 0, globals: {}, tasks: [])
      TideEventModel.step(st, peak_rise: peak, active_ms: ms, globals: globals, tasks_done: tasks)
    end

    test 'no block or no marks: no config' do
      assert_nil TideEventModel.config_in({})
      assert_nil TideEventModel.config_in('tideEvents' => { 'marks' => [] })
      assert_equal 3, TideEventModel.config_in('tideEvents' => { 'marks' => [{ 'id' => 'x' }] })['deadlineMinutes']
    end

    test 'server-only names are every pool due and cost and every fixed due' do
      assert_equal %w[a_cost a_due b_cost b_due c_cost c_due d_cost d_due deep_due], TideEventModel.server_only_names(cfg)
    end

    test 'the deal fills every slot with different events, honours notSlots and is fixed by the seed' do
      seen = Hash.new(0)
      200.times do |seed|
        dealt = TideEventModel.deal(cfg, seed)
        assert_equal %w[ev_1 ev_2], dealt.keys
        refute_equal dealt['ev_1'], dealt['ev_2']
        refute_equal 'a', dealt['ev_1']
        seen[dealt['ev_1']] += 1
        assert_equal dealt, TideEventModel.deal(cfg, seed)
      end
      assert_equal %w[b c d], seen.keys.sort
      assert_equal({}, TideEventModel.deal(TideEventModel.config_in('tideEvents' => block.merge('pool' => block['pool'].first(1))), 1))
    end

    test 'per-slot shares over 2,000 seeds are even across the valid deals' do
      shares = { 'ev_1' => Hash.new(0), 'ev_2' => Hash.new(0) }
      2000.times { |seed| TideEventModel.deal(cfg, seed).each { |slot, id| shares[slot][id] += 1 } }
      # 9 valid deals (a never first): ev_1 is b, c or d in 3 each; ev_2 is a in 3 and each other in 2
      expected = { 'ev_1' => { 'b' => 3, 'c' => 3, 'd' => 3 }, 'ev_2' => { 'a' => 3, 'b' => 2, 'c' => 2, 'd' => 2 } }
      expected.each do |slot, ninths|
        assert_equal ninths.keys, shares[slot].keys.sort
        ninths.each { |id, n| assert_in_delta n / 9.0, shares[slot][id] / 2000.0, 0.035, "#{slot} #{id}" }
      end
    end

    test 'reached by peak rise or by minutes' do
      mark = cfg['marks'].first
      assert TideEventModel.reached?(mark, 6, 0)
      assert TideEventModel.reached?(mark, 0, 10)
      refute TideEventModel.reached?(mark, 5, 9.9)
    end

    test 'a jump past several marks queues them with the fixed event first, released one at a time with the gap' do
      st = state
      assert_equal({ 'deep_due' => true }, step(st, peak: 30, ms: MIN))
      assert_equal %w[ev_1 ev_2], st['queue']
      assert_equal({}, step(st, peak: 30, ms: 2 * MIN))
      assert_equal({}, step(st, ms: 3 * MIN, globals: { 'deep_clear' => true }))
      assert_equal 'cleared', st['closed']['deep']
      assert_equal({}, step(st, ms: 3 * MIN + 89_000, globals: { 'deep_clear' => true }))
      assert_equal({ 'b_due' => true }, step(st, ms: 3 * MIN + 90_000, globals: { 'deep_clear' => true }))
      assert_equal 30, st['peakRise'] # the peak never falls
    end

    test 'a handled event writes no cost; a warned and ignored one writes its cost after the deadline' do
      st = state
      step(st, peak: 6, ms: 0)
      assert_equal({}, step(st, ms: MIN, tasks: ['b_fixed']))
      assert_equal 'handled', st['closed']['ev_1']

      st = state
      step(st, peak: 6, ms: 0)
      step(st, ms: MIN, globals: { 'b_warned' => true })
      assert_equal({}, step(st, ms: 3 * MIN + 59_000, globals: { 'b_warned' => true }))
      assert_equal({ 'b_cost' => true }, step(st, ms: 4 * MIN, globals: { 'b_warned' => true }))
      assert_equal 'ignored', st['closed']['ev_1']
    end

    test 'an event never warned is dropped after the unwarned minutes, with its due written back to false' do
      st = state
      step(st, peak: 6, ms: 0)
      assert_equal({ 'b_due' => false }, step(st, ms: 10 * MIN))
      assert_equal 'dropped', st['closed']['ev_1']
    end

    test 'R7: a drop global drops queued and unwarned dealt events; a warned one runs to its end; the fixed one stays' do
      st = state
      step(st, peak: 6, ms: 0) # ev_1 (b) due, not warned
      assert_equal({ 'b_due' => false }, step(st, ms: MIN, globals: { 'robes' => true }))

      st = state
      step(st, peak: 6, ms: 0)
      step(st, ms: MIN, globals: { 'b_warned' => true })
      writes = step(st, peak: 30, ms: 2 * MIN, globals: { 'b_warned' => true, 'robes' => true })
      assert_equal({}, writes)
      assert_equal ['deep'], st['queue'] # ev_2 dropped at once, deep waits
      assert_equal 'dropped', st['closed']['ev_2']
      assert_equal({ 'b_cost' => true }, step(st, ms: 4 * MIN, globals: { 'b_warned' => true, 'robes' => true }))
      assert_equal({ 'deep_due' => true }, step(st, ms: 4 * MIN + 90_000, globals: { 'robes' => true }))
    end

    test 'a warned event closes in the finale with no cost, and nothing starts after it' do
      st = state
      step(st, peak: 30, ms: 0, globals: { 'deep_clear' => true })
      step(st, ms: 0, globals: { 'deep_clear' => true }) # clears deep
      step(st, ms: 2 * MIN) # releases ev_1 (b)
      step(st, ms: 3 * MIN, globals: { 'b_warned' => true })
      assert_equal({}, step(st, ms: 4 * MIN, globals: { 'b_warned' => true, 'finale' => true }))
      assert_equal 'dropped', st['closed']['ev_1']
      assert_equal({}, step(st, ms: 20 * MIN, globals: { 'b_warned' => true, 'finale' => true }))
      assert_nil st['active']
      assert_empty st['queue']
    end

    def lost_state(lost = 'b_lost')
      with_lost = block.merge('pool' => block['pool'].map { |p| p.merge('lostTo' => "#{p['id']}_lost") })
      st = TideEventModel.fresh_state(TideEventModel.config_in('tideEvents' => with_lost), { 'ev_1' => 'b', 'ev_2' => 'a' })
      step(st, peak: 6, ms: 0)
      step(st, ms: MIN, globals: { 'b_warned' => true })
      assert_equal 'ev_1', st.dig('active', 'mark'), lost
      st
    end

    test 'lostTo on a warned event costs at once, also with the finale in the same step' do
      [{}, { 'finale' => true }].each do |extra|
        st = lost_state
        globals = { 'b_warned' => true, 'b_lost' => true }.merge(extra)
        assert_equal({ 'b_cost' => true }, step(st, ms: MIN + 1000, globals: globals))
        assert_equal 'ignored', st['closed']['ev_1']
        assert_nil st['active']
      end
    end

    test 'a completed fix task still wins over lostTo' do
      st = lost_state
      assert_equal({}, step(st, ms: 2 * MIN, globals: { 'b_lost' => true }, tasks: ['b_fixed']))
      assert_equal 'handled', st['closed']['ev_1']
    end

    test 'with lostTo unset, the deadline, finale and drop behave as before' do
      st = lost_state
      assert_equal({}, step(st, ms: 3 * MIN, globals: { 'b_warned' => true, 'b_lost' => false }))
      assert_equal({ 'b_cost' => true }, step(st, ms: 4 * MIN, globals: { 'b_warned' => true }))

      st = lost_state
      assert_equal({}, step(st, ms: 2 * MIN, globals: { 'b_warned' => true, 'finale' => true }))
      assert_equal 'dropped', st['closed']['ev_1']

      st = state
      step(st, peak: 6, ms: 0)
      assert_equal({ 'b_due' => false }, step(st, ms: MIN, globals: { 'robes' => true, 'b_lost' => true }))
    end

    test 'the finale drops the queue and an active fixed event' do
      st = state
      step(st, peak: 30, ms: 0)
      assert_equal({ 'deep_due' => false }, step(st, ms: MIN, globals: { 'finale' => true }))
      assert_empty st['queue']
      assert_equal({}, step(st, ms: 9 * MIN, globals: { 'finale' => true }))
    end
  end
end
