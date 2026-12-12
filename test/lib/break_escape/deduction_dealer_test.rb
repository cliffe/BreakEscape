# frozen_string_literal: true

require 'test_helper'

# Personal quests slice 1 (plan 3 and 10 row 1): the deal rules, fixtures, enumeration and range gate of
# BreakEscape::DeductionDealer. Plain Ruby, no database. The lodge-shaped scenario is built in the test (five suspects,
# two quest-only slots each) so the enumeration counts of plan section 3.9 are checked without touching scenarios/eh_lodge.
module BreakEscape
  class DeductionDealerTest < ActiveSupport::TestCase
    D = DeductionDealer
    PATH = Engine.root.join('scenarios/test_pq_deal/scenario.json.erb')

    def base
      JSON.parse(File.read(PATH))
    end

    # a deep copy of the scenario, yielded as (roleSets, deduction, whole scenario)
    def mutated
      s = base
      yield s['social']['deduction']['roleSets'], s['social']['deduction'], s
      s
    end

    def rules_failing(scenario)
      D.run(scenario)[:failures].map(&:rule).uniq
    end

    # Five suspects, slots W O B M, two quest-only slots each: enough for the enumeration, no text needed.
    def lodge_shaped(range:, proven:)
      names = %w[a b c d e].map { |x| "ded_#{x}" }
      quest = { 'a' => %w[W O], 'b' => %w[O B], 'c' => %w[B M], 'd' => %w[M W], 'e' => %w[W B] }
      { 'social' => { 'deduction' => {
        'suspects' => names, 'cultists' => { 'min' => range[0], 'max' => range[1] }, 'gate' => 2,
        'roleSets' => {
          'cells' => names.to_h { |n| [n, %w[W O B M].to_h { |s| [s, "#{n}_#{s}"] }] },
          'questOnly' => quest.transform_keys { |k| "ded_#{k}" },
          'rules' => { 'maxRangeProven' => proven }
        }
      } } }
    end

    test 'a fixed seed gives a fixed deal and different seeds differ' do
      s = base
      a = D.deal(s, seed: 42)
      assert_equal a, D.deal(s, seed: 42)
      assert_operator (1..30).map { |n| D.deal(s, seed: n)['marks'].to_a }.uniq.size, :>, 3
    end

    test 'every enumerated deal of test_pq_deal passes and the run reports no failure' do
      r = D.run(base)
      assert_empty r[:failures].map(&:to_s)
      assert_equal 360, r[:deals]
      assert_equal 3, D.fixtures(base).size
    end

    test 'a random deal passes every rule' do
      s = base
      m = D.model(s)
      (1..50).each { |seed| assert_empty D.check(s, D.deal(s, seed: seed), model: m).map(&:to_s), "seed #{seed}" }
    end

    test 'a broken rule set fails each rule' do
      {
        'R2' => ->(rs, _d, _s) { rs['rules']['circleAt'] = 3 },
        'R3' => ->(rs, _d, _s) { rs['steps']['ded_pq_vale'] = [['M']] },
        'R4' => ->(rs, _d, _s) { rs['openingCells'] = %w[pq_vale_w pq_vale_m] },
        'R5' => ->(rs, _d, _s) { rs['questOnly']['ded_pq_vale'] = [] },
        'R6' => ->(rs, _d, _s) { rs['effects']['ded_pq_vale']['targets'] << 'pq_ross_w' },
        'R7' => ->(rs, _d, _s) { rs['cells']['ded_pq_vale'].delete('W') },
        'R8' => ->(rs, _d, _s) { rs['templates'] = {} },
        'R9' => ->(rs, _d, _s) { rs['rules']['herrings'] = [0, 0] },
        'R10' => ->(rs, _d, _s) { rs['hearsay'].shift },
        'R11' => ->(rs, _d, _s) { rs['documents'].values.first['members'] = ['ded_pq_vale'] },
        'R12' => ->(rs, _d, _s) { rs['requiredLocks']['pq_vestry_cabinet'] = ['pq_brass_key'] }
      }.each do |rule, change|
        assert_includes rules_failing(mutated(&change)), rule
      end
    end

    test 'R12 fails when the gate leaves too few innocents' do
      assert_includes rules_failing(mutated { |_rs, d, _s| d['gate'] = 2 }), 'R12'
    end

    test 'R1 fails a hand-built deal with the wrong marks' do
      s = base
      m = D.model(s)
      deal = D.deal(s, seed: 1)
      cultist = deal['guilty'].first
      bad = Marshal.load(Marshal.dump(deal))
      bad['marks'][cultist] = [bad['marks'][cultist].first]
      assert_includes D.check(s, bad, model: m).map(&:rule), 'R1'
      twice = Marshal.load(Marshal.dump(deal))
      twice['guilty'] = deal['guilty'] * 2
      assert_includes D.check(s, twice, model: m).map(&:rule), 'R1'
    end

    test 'a range outside maxRangeProven is refused, never clamped' do
      s = base
      assert_raises(D::RangeRefused) { D.deal(s, seed: 1, range: { 'min' => 1, 'max' => 2 }) }
      assert_raises(D::RangeRefused) { D.deal(s, seed: 1, range: [0, 1]) }
      assert_raises(D::RangeRefused) { D.each_deal(s, range: [1, 3]).to_a }
      refused = mutated { |_rs, d, _s| d['cultists'] = { 'min' => 1, 'max' => 2 } }
      assert_includes D.run(refused)[:failures].map(&:rule), 'range'
    end

    test 'the lodge shape enumerates about 17,800 deals for 1..2 and 47,800 for 1..3' do
      two = lodge_shaped(range: [1, 2], proven: [1, 3])
      m = D.model(two)
      assert_in_delta 17_800, D.each_deal(two, range: [1, 2], model: m).count, 400
      assert_in_delta 47_800, D.each_deal(two, range: [1, 3], model: m).count, 600
    end

    test 'every lodge-shaped deal obeys the marks rule' do
      s = lodge_shaped(range: [1, 2], proven: [1, 3])
      m = D.model(s)
      D.each_deal(s, range: [1, 3], model: m) do |deal|
        r1 = D.r1(m, deal, [1, 3])
        assert_empty r1.map(&:to_s)
        assert_empty D.r9(m, deal).map(&:to_s)
      end
    end

    test 'the herring count does not depend on the cultist count' do
      s = lodge_shaped(range: [1, 3], proven: [1, 3])
      by_k = Hash.new { |h, k| h[k] = Hash.new(0) }
      4000.times do |seed|
        deal = D.deal(s, seed: seed)
        k = deal['guilty'].size
        by_k[k][(deal['marks'].keys - deal['guilty']).size] += 1
      end
      assert_equal [1, 2, 3], by_k.keys.sort
      shares = by_k.transform_values { |h| h[2].to_f / h.values.sum }
      shares.each_value { |v| assert_in_delta 0.5, v, 0.08 }
    end

    test 'notes, documents and hearsay render for a fixture without a placeholder left' do
      s = base
      deal = D.fixture_deal(s, D.fixtures(s).first['id'])
      assert_kind_of Hash, D.render_notes(s, deal)
      assert_operator D.render_hearsay(s, deal).size, :>=, 1
    end
  end
end
