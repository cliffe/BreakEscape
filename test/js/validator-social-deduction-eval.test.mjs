// The Ruby port of the deduction evaluator (deduction plan §5.8, §11.1): every case of
// fixtures/social_deduction/conformance.json run through lib/break_escape/deduction_eval.rb in a
// spawned `ruby -e`, compared key by key with `expect` (matchedClause's `forced` included) and with
// the JS module's own answers. Unlike the other validator-* tests this one FAILS when ruby is
// missing: the validator's deduction checks and the server's grading must never skip.
// Run with: node --test test/js/validator-social-deduction-eval.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as D from '../../public/break_escape/js/systems/social-deduction.js';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = join(root, 'test/js/fixtures/social_deduction/conformance.json');
const CASES = JSON.parse(readFileSync(FILE, 'utf8'));
const env = { ...process.env, LANG: 'C.UTF-8' };

// One ruby process answers every case: per suspect the evaluation and each helper the case names.
const SCRIPT = `require 'json'
require ${JSON.stringify(join(root, 'lib/break_escape/deduction_eval.rb'))}
E = BreakEscape::DeductionEval
out = JSON.parse(File.read(ARGV[0])).map do |c|
  d = c['deduction']; f = c['intelFacts']; h = c['held']
  ev = E.evaluate_all(h, d, f)
  per = c['expect'].to_h do |s, x|
    e = ev[s].dup
    e['suspectEval'] = E.evaluate_suspect(s, h, d, f) == ev[s]
    e['decidable'] = E.decidable?(s, h, d, f)
    e['settling'] = E.settling_facts(s, h, d, f) if x.key?('settling')
    e['deciders'] = E.deciders(s, h, d, f) if x.key?('deciders')
    e['matchedClause'] = E.matched_clause(s, h, d, f) if x.key?('matchedClause')
    e['brokenClause'] = E.broken_clause(s, h, d, f) if x.key?('brokenClause')
    e['heldDeciders'] = E.held_deciders(s, h, d, f) if x.key?('heldDeciders')
    [s, e]
  end
  sat = (c['satisfiable'] || {}).to_h { |pid, _| [pid, E.profile_satisfiable(d['profiles'].find { |p| p['id'] == pid }, d, f)] }
  { 'per' => per, 'sat' => sat }
end
puts JSON.generate(out)`;

const run = rubySync(['-e', SCRIPT, FILE], { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 });

test('ruby runs the port over the conformance file', () => {
    assert.ok(!run.error, `ruby not found or failed to start: ${run.error && run.error.message}`);
    assert.equal(run.status, 0, run.stderr);
});

const RESULTS = run.status === 0 ? JSON.parse(run.stdout.trim().split('\n').pop()) : null;
const KEYS = ['status', 'profiles', 'matched', 'byCount', 'decidedBy', 'settling', 'deciders', 'matchedClause', 'brokenClause', 'heldDeciders'];

CASES.forEach((c, i) => {
    test(`ruby conformance: ${c.name}`, () => {
        assert.ok(RESULTS, 'no ruby results');
        const got = RESULTS[i];
        for (const [s, x] of Object.entries(c.expect)) {
            const r = got.per[s];
            for (const k of KEYS) {
                if (k in x) assert.deepEqual(r[k], x[k], `${s} ${k}`);
            }
            assert.equal(r.suspectEval, true, `${s} evaluate_suspect equals evaluate_all`);
            assert.equal(r.decidable, x.status !== 'undetermined', `${s} decidable?`);
            // The same answers as the JS module (keys the file does not pin included)
            assert.deepEqual(r.byCount, D.evaluateAll(c.held, c.deduction, c.intelFacts)[s].byCount, `${s} byCount vs JS`);
            if ('matchedClause' in r) assert.deepEqual(r.matchedClause, D.matchedClause(s, c.held, c.deduction, c.intelFacts), `${s} matchedClause vs JS`);
        }
        for (const [pid, ok] of Object.entries(c.satisfiable || {})) {
            const r = got.sat[pid];
            assert.equal(r.ok, ok, `${pid} satisfiable: ${r.reason}`);
            const js = D.profileSatisfiable(c.deduction.profiles.find((p) => p.id === pid), c.deduction, c.intelFacts);
            assert.deepEqual(r, js, `${pid} satisfiable (reason) vs JS`);
        }
    });
});
