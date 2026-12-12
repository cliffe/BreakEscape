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
      # pinned as a literal: the draw uses rng.rand only, so a Ruby upgrade must not move it
      assert_equal ['ded_pq_vale'], a['guilty']
      assert_equal({ 'ded_pq_vale' => %w[B M], 'ded_pq_nkem' => ['O'] }, a['marks'])
      assert_operator (1..30).map { |n| D.deal(s, seed: n)['marks'].to_a }.uniq.size, :>, 3
    end

    test 'every enumerated deal of test_pq_deal passes and the run reports no failure' do
      r = D.run(base)
      assert_empty r[:failures].map(&:to_s)
      assert_equal 360, r[:deals]
      assert_equal D.each_deal(base).count, r[:deals]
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
        'R12' => ->(rs, _d, _s) { rs['requiredLocks']['pq_vestry_cabinet'] = ['pq_brass_key'] },
        # a mark template on another slot's clue, on a clean clue, a profile that needs three marks (graded by DeductionEval)
        'R8 graded' => ->(rs, _d, _s) { Array(rs['templates']['W']['mark']).each { |v| v['clue'] = 'o_mark' } },
        'R2 graded' => ->(_rs, d, _s) { d['profiles'][0]['rule'] = { 'all' => %w[w_mark o_mark b_mark].map { |c| { 'has' => c } } } },
        # the lists R6, R10 and R12 read must exist; a fact about another member; an unknown effect target; same hearsay text
        'R6 graded' => ->(rs, _d, _s) { rs.delete('effects') },
        'R12 graded' => ->(rs, _d, _s) { rs.delete('requiredLocks') },
        'R10 graded' => ->(rs, _d, _s) { rs['hearsay'][0]['text']['clean'] = rs['hearsay'][0]['text']['mark'] },
        'R7 graded' => ->(_rs, _d, s) { s['social']['intelFacts']['pq_vale_w']['deduction']['suspect'] = 'ded_pq_ross' },
        'range' => ->(rs, _d, _s) { rs['rules']['marksPerCultist'] = '2' }
      }.each do |label, change|
        rule = label.split.first
        assert_includes rules_failing(mutated(&change)), rule, "#{label} for #{change.source_location.last}"
      end
    end

    test 'each of R6, R10 and R12 fails on its own when its list is missing, and an empty list needs a why note' do
      %w[effects hearsay requiredLocks].zip(%w[R6 R10 R12]).each do |key, rule|
        assert_includes rules_failing(mutated { |rs, _d, _s| rs.delete(key) }), rule
      end
      empty = mutated { |rs, _d, _s| rs['effects'] = {} }
      assert(D.run(empty)[:failures].any? { |f| f.rule == 'R6' && f.message.include?('_why') })
      noted = mutated { |rs, _d, _s| rs['effects'] = {}; rs['_why'] = { 'effects' => 'none yet' } }
      assert_not(D.run(noted)[:failures].any? { |f| f.message.include?('_why') })
    end

    test 'R6 fails a target that no member owns, and R4 reads the validator opening set' do
      assert_includes rules_failing(mutated { |rs, _d, _s| rs['effects']['ded_pq_vale']['targets'] << 'pq_nothing' }), 'R6'
      opened = D.run(base, opening: %w[pq_vale_w pq_vale_m])
      assert_includes opened[:failures].map(&:rule), 'R4'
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

    test 'the closed-form count equals the walk, for the test case and the lodge shape' do
      two = lodge_shaped(range: [1, 2], proven: [1, 3])
      m = D.model(two)
      assert_equal D.each_deal(two, range: [1, 2], model: m).count, D.deal_count(m, [1, 2]).values.sum
      t = base
      tm = D.model(t)
      assert_equal D.each_deal(t, model: tm).count, D.deal_count(tm, [1, 1]).values.sum
    end

    test 'every drawn deal is one the enumeration lists' do
      [[base, nil], [lodge_shaped(range: [1, 2], proven: [1, 3]), nil]].each do |s, range|
        key = ->(d) { [d['guilty'], d['marks'].to_a.sort] }
        listed = D.each_deal(s, range: range).to_set(&key)
        300.times { |seed| assert_includes listed, key.call(D.deal(s, seed: seed, range: range)), "seed #{seed}" }
      end
    end

    test 'a herring range no k can meet is a failure, not zero deals and a green line' do
      s = mutated { |rs, _d, _s| rs['rules']['herrings'] = [3, 3] }
      r = D.run(s)
      assert_equal 0, r[:deals]
      assert_includes r[:failures].map(&:rule), 'R9'
      assert_equal [], D.herring_counts(D.model(s), 1)
    end

    test 'an eight-suspect pool is counted and checked in well under a second' do
      names = (1..8).map { |i| "ded_#{i}" }
      slots = %w[W O B M]
      quest = names.each_with_index.to_h { |n, i| [n, [slots[i % 4], slots[(i + 1) % 4]]] }
      s = { 'social' => { 'deduction' => { 'suspects' => names, 'cultists' => { 'min' => 1, 'max' => 3 }, 'gate' => 2,
                                           'roleSets' => { 'cells' => names.to_h { |n| [n, slots.to_h { |x| [x, "#{n}_#{x}"] }] },
                                                           'questOnly' => quest, 'rules' => { 'maxRangeProven' => [1, 3] } } } } }
      m = D.model(s)
      t = Process.clock_gettime(Process::CLOCK_MONOTONIC)
      total = D.deal_count(m, [1, 3]).values.sum
      D.member_deals(m).each { |d| D.deal_failures(m, d, nil, full: false) }
      assert_operator Process.clock_gettime(Process::CLOCK_MONOTONIC) - t, :<, 1.0
      assert_operator total, :>, 1_000_000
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

    test 'every fixture renders every note, document and hearsay card with no placeholder left' do
      s = base
      D.fixtures(s).each do |fx|
        deal = D.fixture_deal(s, fx['id'])
        notes = D.render_notes(s, deal)
        assert_equal 12, notes.size
        notes.each_value { |n| n['lines'].each { |l| assert_match(/\A[^{}]+\z/, l.to_s, "fixture #{fx['id']}") } }
        s['social']['deduction']['roleSets']['documents'].each_key do |id|
          rows = D.render_document(s, deal, id)
          assert_not_empty rows
          rows.each { |r| r['lines'].each { |l| assert_match(/\A[^{}]+\z/, l.to_s) } }
        end
        cards = D.render_hearsay(s, deal)
        assert_equal 6, cards.size
        cards.each_value { |c| assert_not_nil c['text'] }
      end
    end
  end
end
