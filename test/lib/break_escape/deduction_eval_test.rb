# frozen_string_literal: true

require 'test_helper'

# The Ruby port of the deduction evaluator (deduction plan §5.8, §11.1): every case of the shared
# conformance file (test/js/fixtures/social_deduction/conformance.json, which the JS module
# social-deduction.js passes too) run through BreakEscape::DeductionEval with no node, key by key,
# matchedClause's `forced` included. Plus the server functions the file does not drive (grade,
# grade_verdict) and the nil answer on a rule validate_rule rejects.
module BreakEscape
  class DeductionEvalTest < ActiveSupport::TestCase
    E = DeductionEval
    CASES = JSON.parse(File.read(Engine.root.join('test/js/fixtures/social_deduction/conformance.json')))

    # assert_equal, or assert_nil for a nil expectation (Minitest 6 refuses assert_equal nil)
    def assert_same_value(want, got, msg)
      want.nil? ? assert_nil(got, msg) : assert_equal(want, got, msg)
    end

    def case_named(prefix)
      CASES.find { |c| c['name'].start_with?(prefix) }
    end

    test 'the conformance file holds at least 40 cases' do
      assert_operator CASES.length, :>=, 40
    end

    CASES.each do |c|
      test "conformance: #{c['name']}" do
        d = c['deduction']
        f = c['intelFacts']
        held = c['held']
        ev = E.evaluate_all(held, d, f)
        refute_nil ev
        c['expect'].each do |s, x|
          e = ev[s]
          %w[status profiles matched byCount decidedBy].each do |k|
            assert_same_value x[k], e[k], "#{s} #{k}" if x.key?(k) || k == 'status' || k == 'profiles'
          end
          assert_equal e, E.evaluate_suspect(s, held, d, f), "#{s} evaluate_suspect"
          assert_equal x['status'] != E::OPEN, E.decidable?(s, held, d, f), "#{s} decidable?"
          assert_same_value x['decidedBy'], E.decided_by(s, held, d, f), "#{s} decided_by" if x.key?('decidedBy')
          assert_equal x['countLines'], E.count_lines(e), "#{s} count_lines" if x.key?('countLines')
          assert_equal x['byCount'], E.by_count(s, held, d, f), "#{s} by_count" if x.key?('byCount')
          assert_equal x['settling'], E.settling_facts(s, held, d, f), "#{s} settling" if x.key?('settling')
          assert_equal x['deciders'], E.deciders(s, held, d, f), "#{s} deciders" if x.key?('deciders')
          assert_same_value x['matchedClause'], E.matched_clause(s, held, d, f), "#{s} matchedClause" if x.key?('matchedClause')
          assert_equal x['brokenClause'], E.broken_clause(s, held, d, f), "#{s} brokenClause" if x.key?('brokenClause')
          assert_equal x['heldDeciders'], E.held_deciders(s, held, d, f), "#{s} heldDeciders" if x.key?('heldDeciders')
        end
        (c['satisfiable'] || {}).each do |pid, ok|
          profile = d['profiles'].find { |p| p['id'] == pid }
          r = E.profile_satisfiable(profile, d, f)
          assert_equal ok, r['ok'], "#{pid} satisfiable: #{r['reason']}"
          assert_equal ok, E.profile_satisfiable?(profile, d, f)
          assert_kind_of String, r['reason'], "#{pid} reason" unless ok
        end
      end
    end

    test 'count_lines: only a guilty call decided by count with a matched profile; nil and {} give none' do
      assert_equal [], E.count_lines(nil)
      assert_equal [], E.count_lines({})
      assert_equal [], E.count_lines('status' => 'guilty', 'decidedBy' => 'card', 'matched' => 'x', 'profiles' => { 'x' => 'T' })
      assert_equal [], E.count_lines('status' => 'guilty', 'decidedBy' => 'count', 'matched' => nil, 'profiles' => { 'x' => 'U' })
      assert_equal [], E.count_lines('status' => 'clear', 'decidedBy' => 'count', 'matched' => nil, 'profiles' => { 'x' => 'F' })
      assert_equal %w[a c], E.count_lines('status' => 'guilty', 'decidedBy' => 'count', 'matched' => 'a', 'profiles' => { 'a' => 'T', 'b' => 'F', 'c' => 'T' })
    end

    test 'truth equals each fixture solution, with guiltyCount leaving it unchanged' do
      fixtures = CASES.reject { |c| c['deduction']['skeleton'] }.uniq { |c| c['deduction']['title'] }
      assert_operator fixtures.length, :>=, 4
      fixtures.each do |c|
        prefix = c['deduction']['title']
        d = c['deduction']
        t = E.truth(d, c['intelFacts'])
        want = d['suspects'].to_h { |s| [s, d['solution'][s] ? E::GUILTY : E::CLEAR] }
        assert_equal want, t.transform_values { |e| e['status'] }, prefix
        with_count = d.merge('guiltyCount' => want.values.count(E::GUILTY))
        assert_equal t, E.truth(with_count, c['intelFacts']), prefix
      end
    end

    test 'grade_verdict and grade' do
      assert_equal 'right_guilty', E.grade_verdict('guilty', 'guilty')
      assert_equal 'wrong_guilty', E.grade_verdict('guilty', 'clear')
      assert_equal 'missed_guilty', E.grade_verdict('clear', 'guilty')
      assert_equal 'right_clear', E.grade_verdict('clear', 'clear')
      assert_equal 'missed_guilty', E.grade_verdict(nil, 'guilty')
      assert_equal 'right_clear', E.grade_verdict('none', 'clear')
      b = case_named('B opening')
      g = E.grade({ 'ded_b_okoro' => nil, 'ded_b_lindqvist' => 'guilty', 'ded_b_haddad' => 'clear' },
                  b['deduction'], b['intelFacts'])
      assert_equal({ 'ded_b_okoro' => 'missed_guilty', 'ded_b_lindqvist' => 'wrong_guilty',
                     'ded_b_haddad' => 'right_clear', 'ded_b_morgan' => 'right_clear' }, g['perSuspect'])
      assert_equal({ 'right_guilty' => 0, 'wrong_guilty' => 1, 'missed_guilty' => 1, 'right_clear' => 2,
                     'right' => 2, 'total' => 4 }, g['counts'])
    end

    test 'a rule validate_rule rejects answers nil; undeclared cells are left out' do
      b = case_named('B opening')
      bad = b['deduction'].merge('profiles' => [{ 'id' => 'x', 'rule' => { 'has' => 'nope' } }])
      assert_nil E.evaluate_all([], bad, b['intelFacts'])
      assert_nil E.truth(bad, b['intelFacts'])
      assert_nil E.grade({}, bad, b['intelFacts'])
      assert_nil E.deciders('ded_b_okoro', [], bad, b['intelFacts'])
      assert_nil E.settling_facts('ded_b_okoro', [], bad, b['intelFacts'])
      assert_nil E.held_deciders('ded_b_okoro', [], bad, b['intelFacts'])
      ctx = E.build_context([], b['deduction'], b['intelFacts'])
      assert_nil E.eval_rule({ 'all' => [] }, 'ded_b_okoro', ctx)
      assert_equal 'U', E.eval_rule({ 'has' => 'grievance' }, 'ded_b_okoro', ctx)
      assert_equal ['rule: unknown key \'some\''], E.validate_rule({ 'some' => [] }, ['grievance'])
      facts = b['intelFacts'].merge('stray' => { 'deduction' => { 'suspect' => 'nobody', 'clue' => 'grievance' } })
      refute_includes E.cells_of(b['deduction'], facts).map { |c| c['fact'] }, 'stray'
    end

    test 'a malformed atLeast is refused by validate_rule and evaluates to nil (topic clues plan A 2.6 state 6)' do
      known = %w[grievance access_out_of_role gadgets]
      msg = ['rule: atLeast needs n (an integer of at least 1) and of (at least n distinct known clues)']
      [{ 'n' => 0, 'of' => known }, { 'n' => 3, 'of' => known.first(2) }, { 'n' => 1, 'of' => %w[grievance nope] },
       { 'n' => 2, 'of' => %w[grievance grievance gadgets] }, { 'n' => 1.5, 'of' => known },
       { 'n' => 1, 'of' => known, 'extra' => 1 }, { 'n' => 1 }, [1, known], nil].each do |bad|
        assert_equal msg, E.validate_rule({ 'atLeast' => bad }, known), bad.inspect
      end
      assert_equal [], E.validate_rule({ 'not' => { 'atLeast' => { 'n' => 2, 'of' => known } } }, known)
      b = case_named('B opening')
      bad = b['deduction'].merge('profiles' => [{ 'id' => 'x', 'rule' => { 'atLeast' => { 'n' => 0, 'of' => ['grievance'] } } }])
      assert_nil E.evaluate_all([], bad, b['intelFacts'])
      assert_nil E.truth(bad, b['intelFacts'])
    end

    test 'held_from_globals reads se_intel_<id> exactly true' do
      facts = { 'a' => {}, 'b' => {}, 'c' => {} }
      assert_equal %w[a], E.held_from_globals({ 'se_intel_a' => true, 'se_intel_b' => 'true', 'se_intel_c' => 1 }, facts)
    end

    test 'settling_facts prefers the clue that proves guilt alone over one that completes a second profile' do
      d = {
        'suspects' => %w[q r], 'slots' => [{ 'id' => 's1' }, { 'id' => 's2' }, { 'id' => 's3' }],
        'clues' => { 'tattoo' => { 'slot' => 's1', 'count' => 1 }, 'vestry' => { 'slot' => 's2', 'count' => 1 },
                     'sigil' => { 'slot' => 's3', 'count' => 1 } },
        'profiles' => [{ 'id' => 'sworn', 'rule' => { 'has' => 'sigil' } },
                       { 'id' => 'tidemarked', 'rule' => { 'all' => [{ 'has' => 'tattoo' }, { 'has' => 'vestry' }] } }],
        'solution' => { 'q' => 'sworn', 'r' => nil }
      }
      facts = {}
      %w[q r].each { |who| %w[tattoo vestry sigil].each { |c| facts["#{who}_#{c}"] = { 'deduction' => { 'suspect' => who, 'clue' => c } } } }
      assert_equal %w[q_sigil], E.settling_facts('q', %w[q_tattoo], d, facts)
    end
  end
end
