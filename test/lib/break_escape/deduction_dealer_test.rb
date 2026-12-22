# frozen_string_literal: true

require 'test_helper'

# Personal quests slice 1 (plan 3 and 10 row 1): the deal rules, fixtures, enumeration and range gate of
# BreakEscape::DeductionDealer. Plain Ruby, no database. The lodge-shaped scenario is built in the test (five suspects,
# two quest-only slots each) so the enumeration counts of plan section 3.9 are checked without touching scenarios/eh_lodge.
module BreakEscape
  class DeductionDealerTest < ActiveSupport::TestCase
    D = DeductionDealer
    PATH = Engine.root.join('scenarios/test_pq_deal/scenario.json.erb')
    # Repinned in PQ S3 R1 (m9): Vale's W clean list lost hall_door, which moves the later clean picks.
    PINNED_42 = {
      'hearsay' => { 'pq_hs_vale_m' => true, 'pq_hs_vale_w' => true, 'pq_hs_ross_o' => true, 'pq_hs_ross_b' => false,
                     'pq_hs_nkem_b' => true, 'pq_hs_nkem_w' => true },
      'clean' => { 'ded_pq_vale' => { 'W' => 'in_library', 'O' => 'own_name' },
                   'ded_pq_ross' => { 'W' => 'hall_door', 'O' => 'not_on_forum', 'B' => 'reading_glasses', 'M' => 'deleted' },
                   'ded_pq_nkem' => { 'W' => 'in_library', 'B' => 'hip_flask', 'M' => 'not_opened' } },
      'wording' => %w[W O B M].product(%w[ded_pq_vale ded_pq_ross ded_pq_nkem]).to_h { |sl, mem| ["#{mem}/#{sl}", 0] }
    }.freeze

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
      # hearsay truth, clean values and wording come from the same rng: pinned too
      assert_equal PINNED_42['hearsay'], a['hearsay']
      assert_equal PINNED_42['clean'], a['clean']
      assert_equal PINNED_42['wording'].sort.to_h, a['wording'].sort.to_h
      assert_operator (1..30).map { |n| D.deal(s, seed: n)['marks'].to_a }.uniq.size, :>, 3
    end

    test 'the run of test_pq_deal reports no failure and counts the deals the walk lists' do
      r = D.run(base)
      assert_empty r[:failures].map(&:to_s)
      assert_equal 360, r[:deals]
      assert_equal D.each_deal(base).count, r[:deals]
      assert_equal 3, D.fixtures(base).size
    end

    test 'every enumerated deal of test_pq_deal passes the full per-deal rules' do
      s = base
      m = D.model(s)
      n = 0
      D.each_deal(s, model: m) do |deal|
        n += 1
        assert_empty D.deal_failures(m, deal, m.range, scenario: s).map(&:to_s), deal.inspect
      end
      assert_equal 360, n
    end

    # What the full product walk would report: the static rules plus every deal's rules (fixtures left out of both sides).
    def product_rules(scenario)
      m = D.model(scenario)
      rules = D.static_failures(scenario, m).map(&:rule)
      D.each_deal(scenario, model: m) { |deal| rules.concat(D.deal_failures(m, deal, m.range, scenario: scenario).map(&:rule)) }
      rules.uniq.sort
    end

    test 'the per-member run reports the same rules as the full product walk, for a clean case and for broken ones' do
      {
        'clean' => ->(_rs, _d, _s) { },
        'circleAt 3' => ->(rs, _d, _s) { rs['rules']['circleAt'] = 3 },
        'circleAt 1' => ->(rs, _d, _s) { rs['rules']['circleAt'] = 1 },
        'clearAt 2' => ->(rs, _d, _s) { rs['rules']['clearAt'] = 2 },
        'clearAt 5' => ->(rs, _d, _s) { rs['rules']['clearAt'] = 5 },
        'one quest-only slot' => ->(rs, _d, _s) { rs['questOnly']['ded_pq_vale'] = ['M'] },
        'two general marks' => ->(rs, _d, _s) { rs['rules']['maxGeneralMarks'] = 2 },
        'opening gives two cells' => ->(rs, _d, _s) { rs['openingCells'] = %w[pq_vale_w pq_vale_m] },
        'herrings 2..2' => ->(rs, _d, _s) { rs['rules']['herrings'] = [2, 2] },
        'herrings 0..2' => ->(rs, _d, _s) { rs['rules']['herrings'] = [0, 2] },
        'herringMarks 2' => ->(rs, _d, _s) { rs['rules']['herringMarks'] = 2 },
        'mark on another slot clue' => ->(rs, _d, _s) { Array(rs['templates']['W']['mark']).each { |v| v['clue'] = 'o_mark' } },
        'three-mark profile' => ->(_rs, d, _s) { d['profiles'][0]['rule'] = { 'all' => %w[w_mark o_mark b_mark].map { |c| { 'has' => c } } } },
        'document lists another member' => ->(rs, _d, _s) { rs['documents'].values.first['members'] = ['ded_pq_vale'] },
        'second wording names another member' => ->(rs, _d, _s) { rs['templates']['W']['mark'][1]['lines'] = ['ADA VALE was here'] }
      }.each do |label, change|
        s = mutated(&change)
        got = D.run(s)[:failures].map(&:rule).uniq.reject { |r| r == 'fixture' }.sort
        assert_equal product_rules(s), got, label
      end
    end

    test 'a random deal passes every rule' do
      s = base
      m = D.model(s)
      (1..50).each { |seed| assert_empty D.check(s, D.deal(s, seed: seed), model: m).map(&:to_s), "seed #{seed}" }
    end

    test 'a broken rule set fails each rule' do
      {
        'R2' => ->(rs, _d, _s) { rs['rules']['circleAt'] = 3 },
        'R3' => ->(_rs, d, _s) { d['quests']['ded_pq_vale']['cells'] = { '0' => ['M'] } },
        'R4' => ->(rs, _d, _s) { rs['openingCells'] = %w[pq_vale_w pq_vale_m] },
        'R5' => ->(rs, _d, _s) { rs['questOnly']['ded_pq_vale'] = ['M'] },
        'R6' => ->(_rs, d, _s) { d['quests']['ded_pq_vale']['onReveal'] = [{ 'type' => 'set_global', 'key' => 'pq_ross_w', 'value' => true }] },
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
        'R3 graded' => ->(_rs, d, _s) { d['quests'].delete('ded_pq_vale') },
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
      %w[hearsay requiredLocks].zip(%w[R10 R12]).each do |key, rule|
        assert_includes rules_failing(mutated { |rs, _d, _s| rs.delete(key) }), rule
      end
      empty = mutated { |rs, _d, _s| rs['hearsay'] = [] }
      assert(D.run(empty)[:failures].any? { |f| f.rule == 'R10' && f.message.include?('_why') })
      noted = mutated { |rs, _d, _s| rs['hearsay'] = []; rs['_why'] = { 'hearsay' => 'none yet' } }
      assert_not(D.run(noted)[:failures].any? { |f| f.message.include?('_why') })
    end

    test 'R6 fails a target that no member owns, and R4 reads the validator opening set' do
      assert_includes rules_failing(mutated { |_rs, d, _s| d['quests']['ded_pq_vale']['reward'] = [{ 'type' => 'set_global', 'key' => 'pq_nothing', 'value' => true }] }), 'R6'
      opened = D.run(base, opening: %w[pq_vale_w pq_vale_m])
      assert_includes opened[:failures].map(&:rule), 'R4'
    end

    test 'R6 fails a copied npc or doom source that names another member' do
      leak_npc = mutated { |_rs, d, _s| d['quests']['ded_pq_ross']['onReveal'] = [{ 'type' => 'lose_ally', 'npc' => 'ded_pq_vale', 'leave' => true }] }
      assert_includes rules_failing(leak_npc), 'R6'
      leak_src = mutated { |_rs, d, _s| d['quests']['ded_pq_ross']['onReveal'] = [{ 'type' => 'doom_add', 'source' => 'revealed_ded_pq_vale' }] }
      assert_includes rules_failing(leak_src), 'R6'
      own = mutated { |_rs, d, _s| d['quests']['ded_pq_ross']['onReveal'] = [{ 'type' => 'lose_ally', 'npc' => 'ded_pq_ross' }, { 'type' => 'doom_add', 'source' => 'revealed_ded_pq_ross' }, { 'type' => 'doom_add', 'source' => 'shared' }] }
      assert_not_includes rules_failing(own), 'R6'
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

    test 'R11 reads every wording variant: a second variant that names another member fails, statically' do
      s = mutated { |rs, _d, _s| rs['templates']['W']['mark'][1]['lines'] = ['SAM ROSS was here', 'IFE NKEM too'] }
      r = D.run(s)
      hits = r[:failures].select { |f| f.rule == 'R11' && f.message.include?('wording 1') }
      assert_not_empty hits, r[:failures].map(&:to_s).inspect
      # wording 0 is the one the enumeration renders, so only the static scan can see wording 1
      assert_empty r[:failures].select { |f| f.rule == 'R11' && f.message.include?('wording 0') }
      # a clean variant is scanned too, and a variant that names its own member is fine
      clean = mutated { |rs, _d, _s| rs['templates']['W']['clean']['hall_door'] = [rs['templates']['W']['clean']['hall_door'], { 'clue' => 'w_hall', 'lines' => ['{NAME} {card}', 'ADA VALE'] }] }
      assert_includes rules_failing(clean), 'R11'
      own = mutated { |rs, _d, _s| rs['templates']['W']['mark'][1]['lines'] = ['{NAME} was here'] }
      assert_not_includes rules_failing(own), 'R11'
    end

    test 'R11 fails a hand-written log row that names a member, and passes an anonymous one' do
      src = base['logSources'].keys.first
      named = mutated { |rs, _d, s| s['logSources'][src]['seedRows'] = [{ 'id' => 'x1', 'at' => '21:00', 'event' => 'badge_swipe', 'as' => rs['documents'].values.first['member'] || 'ded_pq_vale', 'result' => 'ok' }] }
      hits = D.run(named)[:failures].select { |f| f.rule == 'R11' && f.message.include?('x1') }
      assert_not_empty hits
      anon = mutated { |_rs, _d, s| s['logSources'][src]['seedRows'] = [{ 'id' => 'x1', 'at' => '21:00', 'event' => 'badge_swipe', 'result' => 'ok' }] }
      assert_empty D.run(anon)[:failures].select { |f| f.rule == 'R11' && f.message.include?('x1') }
    end

    test 'R11 also reads an authored event row (eventRows) that names a member' do
      src = base['logSources'].keys.first
      named = mutated { |rs, _d, s| s['logSources'][src]['eventRows'] = [{ 'id' => 'e1', 'event' => 'badge_swipe', 'as' => rs['documents'].values.first['member'] || 'ded_pq_vale', 'result' => 'ok' }] }
      assert_not_empty D.run(named)[:failures].select { |f| f.rule == 'R11' && f.message.include?('e1') }
      anon = mutated { |_rs, _d, s| s['logSources'][src]['eventRows'] = [{ 'id' => 'e1', 'event' => 'badge_swipe', 'result' => 'ok' }] }
      assert_empty D.run(anon)[:failures].select { |f| f.rule == 'R11' && f.message.include?('e1') }
    end

    test 'R11 reads every form of a log row that names a member: hash forms, aliases, cards, detail' do
      src = base['logSources'].keys.first
      forms = {
        'npc hash' => { 'as' => { 'npc' => 'ded_pq_vale' } },
        'account hash' => { 'as' => { 'account' => 'a.vale' } },
        'card hash' => { 'as' => { 'card' => 'pq_vale_card' } },
        'typed hash' => { 'as' => { 'typed' => 'AVale' } },
        'username alias' => { 'as' => 'a.vale' },
        'surname alias' => { 'as' => 'vale' },
        'card id string' => { 'as' => 'pq_vale_card' },
        'name in detail' => { 'detail' => { 'note' => 'Ada Vale tried it twice' } }
      }
      forms.each do |label, extra|
        s = mutated do |_rs, _d, sc|
          sc['rooms'].each_value { |r| Array(r['npcs']).each { |n| n.merge!('creds' => { 'username' => 'a.vale', 'card' => { 'card_id' => 'pq_vale_card' } }) if n['id'] == 'ded_pq_vale' } }
          sc['logSources'][src]['seedRows'] = [{ 'id' => 'x1', 'at' => '21:00', 'event' => 'badge_swipe', 'result' => 'ok' }.merge(extra)]
        end
        hits = D.run(s)[:failures].select { |f| f.rule == 'R11' && f.message.include?('x1') }
        assert_not_empty hits, "#{label} should fail R11"
      end
      # a non-member account and an anonymous row still pass
      other = mutated do |_rs, _d, sc|
        sc['logSources'][src]['seedRows'] = [{ 'id' => 'x1', 'at' => '21:00', 'event' => 'badge_swipe', 'as' => { 'account' => 'gwen.staff' }, 'result' => 'ok' }]
      end
      assert_empty D.run(other)[:failures].select { |f| f.rule == 'R11' && f.message.include?('x1') }
    end

    test 'a member who can never be a cultist, and herringMarks 0, are static failures' do
      stuck = mutated { |rs, _d, _s| rs['questOnly']['ded_pq_vale'] = [] }
      r = D.run(stuck)
      assert(r[:failures].any? { |f| f.rule == 'range' && f.message.include?('ded_pq_vale can never be dealt as a cultist') })
      assert_equal 0, r[:deals]
      zero = D.run(mutated { |rs, _d, _s| rs['rules']['herringMarks'] = 0 })
      assert(zero[:failures].any? { |f| f.rule == 'range' && f.message.include?('herringMarks must be at least 1') })
      too_many = D.run(mutated { |rs, _d, _s| rs['rules']['herringMarks'] = 5 })
      assert(too_many[:failures].any? { |f| f.message.include?('more than the 4 slots') })
    end

    test 'wrong-typed effects, locks, hearsay, tide and intel facts are failures, not skipped entries' do
      {
        'R3' => [->(_rs, d, _s) { d['quests']['ded_pq_vale'] = 'x' }, ->(_rs, d, _s) { d['quests'] = [] },
                 ->(_rs, d, _s) { d['quests']['ded_pq_vale']['cells'] = 'pq_vale_w' }],
        'R12' => [->(rs, _d, _s) { rs['requiredLocks'] = ['a'] }, ->(rs, _d, _s) { rs['requiredLocks']['pq_vestry_cabinet'] = 'two' }],
        'R10' => [->(rs, _d, _s) { rs['hearsay'] = { 'a' => 1 } }],
        'range' => [->(rs, _d, _s) { rs['tide'] = 'x' }, ->(rs, _d, _s) { rs['tide']['reveal'] = '20' }, ->(rs, _d, _s) { rs['tide']['help'] = 1.5 }],
        'R7' => [->(_rs, _d, s) { s['social']['intelFacts']['pq_vale_w'].delete('deduction') },
                 ->(_rs, _d, s) { s['social']['intelFacts']['pq_vale_w']['deduction'] = 'x' }]
      }.each do |rule, changes|
        changes.each_with_index do |change, i|
          assert_includes rules_failing(mutated(&change)), rule, "#{rule} change #{i}"
        end
      end
    end

    test 'derived locks replace the hand-written requiredLocks, and the hand-written list is the fallback' do
      one_route = { 'pq_vestry_cabinet' => ['tool:pq_x_tool'] }
      assert_includes D.run(base, locks: one_route)[:failures].map(&:rule), 'R12'
      assert_equal D.run(base)[:failures].map(&:rule), D.run(base, locks: nil)[:failures].map(&:rule)
    end

    test 'circleAt and clearAt are checked against the evaluator, and clearAt defaults from the slot count' do
      assert_empty D.check_thresholds(base, D.model(base))
      bad = mutated { |rs, _d, _s| rs['rules']['clearAt'] = 2 }
      assert(D.check_thresholds(bad, D.model(bad)).any? { |f| f.message.include?('disagree with the evaluator') })
      assert_equal 3, D.clear_at(D.model(base))
      five = lodge_shaped(range: [1, 2], proven: [1, 3])
      five['social']['deduction']['roleSets']['rules']['marksPerCultist'] = 3
      assert_equal 2, D.clear_at(D.model(five))
    end

    test 'rules.cultistPool narrows who can be dealt guilty; absent means every suspect' do
      s = mutated { |rs, _d, _s| (rs['rules'] ||= {})['cultistPool'] = %w[ded_pq_nkem] }
      guilty = (1..20).map { |seed| D.deal(s, seed: seed, range: { 'min' => 1, 'max' => 1 })['guilty'] }.uniq
      assert_equal [%w[ded_pq_nkem]], guilty
      assert_raises(D::RangeRefused) { D.deal(s, seed: 1, range: { 'min' => 2, 'max' => 2 }) }
      open = (1..40).map { |seed| D.deal(base, seed: seed, range: { 'min' => 1, 'max' => 1 })['guilty'] }.flatten.uniq
      assert_operator open.size, :>, 1
      bad = mutated { |rs, _d, _s| (rs['rules'] ||= {})['cultistPool'] = %w[ded_pq_handler] }
      assert_includes rules_failing(bad), 'range'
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

    # test_pq_deal grown to eight suspects: cells, notes, facts, steps, hearsay and documents for each, so the timed run
    # takes the graded path (templates, intel facts, the real evaluator).
    def eight_suspects
      s = base
      d = s['social']['deduction']
      rs = d['roleSets']
      names = (1..8).map { |i| "ded_pq_x#{i}" }
      slots = %w[W O B M]
      quest = names.each_with_index.to_h { |n, i| [n, [slots[i % 4], slots[(i + 1) % 4]]] }
      facts = {}
      base_facts = s['social']['intelFacts']
      names.each_with_index do |n, i|
        slots.each do |sl|
          f = Marshal.load(Marshal.dump(base_facts["pq_vale_#{sl.downcase}"]))
          f['deduction']['suspect'] = n
          f['subject'] = n
          facts["#{n}_#{sl}"] = f
        end
        d['suspects'][i] = n
      end
      s['social']['intelFacts'] = facts
      d['suspects'] = names
      d['solution'] = names.to_h { |n| [n, n == names.first ? 'cultist' : nil] }
      rs['cells'] = names.to_h { |n| [n, slots.to_h { |sl| [sl, "#{n}_#{sl}"] }] }
      rs['questOnly'] = quest
      d['quests'] = quest.to_h do |n, q|
        [n, { 'steps' => q.map { |sl| { 'kind' => 'talked', 'id' => "#{n}_#{sl}" } }, 'cells' => { '0' => [q[0]], '1' => [q[1]] },
              'reward' => [], 'onReveal' => [], 'countsToGate' => true }]
      end
      rs['cleanFor'] = names.to_h { |n| [n, rs['cleanFor']['ded_pq_vale']] }
      rs['dealVars'] = names.each_with_index.to_h { |n, i| [n, { 'NAME' => "PERSON NUMBER #{i}", 'card' => "##{50 + i}" }] }
      rs['hearsay'] = quest.flat_map do |n, q|
        q.map { |sl| { 'id' => "hs_#{n}_#{sl}", 'dealFrom' => { 'subject' => n, 'slot' => sl }, 'text' => { 'mark' => "#{n} #{sl} yes", 'clean' => "#{n} #{sl} no" } } }
      end
      rs['documents'] = slots.to_h { |sl| ["doc_#{sl}", { 'slot' => sl, 'members' => names.reject { |n| quest[n].include?(sl) } }] }
      rs['fixtures'] = []
      rs['rules']['maxRangeProven'] = [1, 3]
      d['cultists'] = { 'min' => 1, 'max' => 3 }
      d['gate'] = 2
      s
    end

    test 'an eight-suspect case is counted and checked, graded path included, in well under a second' do
      s = eight_suspects
      t = Process.clock_gettime(Process::CLOCK_MONOTONIC)
      r = D.run(s)
      elapsed = Process.clock_gettime(Process::CLOCK_MONOTONIC) - t
      assert_empty r[:failures].map(&:to_s)
      assert_operator elapsed, :<, 1.0
      assert_operator r[:deals], :>, 1_000_000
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

    test 'R10 checks a card said: both stances, different, at most 60 characters; no said passes' do
      r10 = lambda do |said|
        sc = mutated { |rs, _d, _s| rs['hearsay'][0]['said'] = said }
        D.run(sc)[:failures].select { |f| f.rule == 'R10' }.map(&:message).grep(/said/)
      end
      assert_empty(D.run(base)[:failures].select { |f| f.rule == 'R10' })
      assert_empty r10.call({ 'mark' => 'a' * 60, 'clean' => 'b' })
      assert(r10.call({ 'mark' => 'a' * 61, 'clean' => 'b' }).any? { |m| m.include?('over 60') })
      assert(r10.call({ 'mark' => 'a' }).any? { |m| m.include?("no 'clean' said") })
      assert(r10.call({ 'mark' => ' ', 'clean' => 'b' }).any? { |m| m.include?("no 'mark' said") })
      assert(r10.call({ 'mark' => 'a', 'clean' => 'a' }).any? { |m| m.include?('same for a mark and a clean') })
      assert_equal 2, r10.call('a line').size
    end

    # Hearsay deal R1: a card's saysGlobal is an ink VAR GET /ink sets, so declaring it as a scenario global fails R10.
    test 'R10 fails a saysGlobal declared in globalVariables and passes an undeclared one' do
      r10 = ->(sc) { D.run(sc)[:failures].select { |f| f.rule == 'R10' }.map(&:message) }
      ok = mutated { |rs, _d, _s| rs['hearsay'][0]['saysGlobal'] = 'pq_hs_stance_vale' }
      assert_empty r10.call(ok).grep(/saysGlobal/)
      bad = mutated do |rs, _d, sc|
        rs['hearsay'][0]['saysGlobal'] = 'pq_hs_stance_vale'
        (sc['globalVariables'] ||= {})['pq_hs_stance_vale'] = false
      end
      assert(r10.call(bad).any? { |m| m.include?('pq_hs_stance_vale') && m.include?('declared in globalVariables') })
    end

    # Hearsay deal R1 (minor, made a rule): the board settles a claim against one markClue per slot, so a slot a hearsay
    # card names whose mark variants carry two clues fails R10. A single mark clue passes.
    test 'r10_mark_clue fails a hearsay slot whose mark variants carry two clues' do
      clean_run = D.run(base)[:failures].select { |f| f.rule == 'R10' }.map(&:message)
      assert_empty clean_run.grep(/mark variants/)
      slot = nil
      bad = mutated do |rs, _d, _s|
        slot = rs['hearsay'][0]['dealFrom']['slot']
        t = rs['templates'][slot]
        first = t['mark'].is_a?(Array) ? t['mark'].first : t['mark']
        t['mark'] = [first, first.merge('clue' => "#{first['clue']}_other")]
      end
      msgs = D.run(bad)[:failures].select { |f| f.rule == 'R10' }.map(&:message)
      assert(msgs.any? { |m| m.include?("slot #{slot} mark variants carry 2 clues") }, msgs.inspect)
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
