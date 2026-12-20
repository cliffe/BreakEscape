// The strict action-condition evaluator (deduction plan §5.8): fixtures/action_condition/conformance.json
// run through utils/global-condition.js (evaluateActionCondition, parseActionCondition) and through its
// Ruby twin lib/break_escape/action_condition.rb in a spawned `ruby -e`. The Rails twin of this test is
// test/lib/break_escape/action_condition_test.rb. Fails, not skips, when ruby is missing.
// Run with: node --test test/js/action-condition-conformance.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { evaluateActionCondition, parseActionCondition } from '../../public/break_escape/js/utils/global-condition.js';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = join(root, 'test/js/fixtures/action_condition/conformance.json');
const DATA = JSON.parse(readFileSync(FILE, 'utf8'));

test('the file holds the grammar\'s good and bad forms', () => {
    assert.ok(DATA.cases.length >= 60);
    assert.ok(DATA.cases.filter((c) => c.wellFormed).length >= 30);
    assert.ok(DATA.cases.filter((c) => !c.wellFormed).length >= 25);
    for (const c of DATA.cases) assert.equal(c.results.length, (c.globals || DATA.globals).length, JSON.stringify(c.condition));
});

test('the JS evaluator matches every case', () => {
    for (const c of DATA.cases) {
        assert.equal(parseActionCondition(c.condition) !== null, c.wellFormed, `parse ${JSON.stringify(c.condition)}`);
        (c.globals || DATA.globals).forEach((g, i) => assert.equal(evaluateActionCondition(c.condition, g), c.results[i], `${JSON.stringify(c.condition)} under ${JSON.stringify(g)}`));
    }
});

test('the Ruby port matches every case', () => {
    const script = `require 'json'
require ${JSON.stringify(join(root, 'lib/break_escape/action_condition.rb'))}
d = JSON.parse(File.read(ARGV[0]))
puts JSON.generate(d['cases'].map { |c| { 'wf' => BreakEscape::ActionCondition.well_formed?(c['condition']), 'r' => (c['globals'] || d['globals']).map { |g| BreakEscape::ActionCondition.evaluate(c['condition'], g) } } })`;
    const r = rubySync(['-e', script, FILE], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.ok(!r.error, `ruby not found: ${r.error && r.error.message}`);
    assert.equal(r.status, 0, r.stderr);
    const got = JSON.parse(r.stdout.trim().split('\n').pop());
    DATA.cases.forEach((c, i) => {
        assert.equal(got[i].wf, c.wellFormed, `ruby parse ${JSON.stringify(c.condition)}`);
        assert.deepEqual(got[i].r, c.results, `ruby values ${JSON.stringify(c.condition)}`);
    });
});
