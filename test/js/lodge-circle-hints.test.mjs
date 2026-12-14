// eh_lodge: no condition may compare a deduction_* global to the empty string (the server writes those only once
// judged). The per-suspect circle hints (t_lodge_stage_circle) went with the old ending in PQ 7e; this guard stays.
// Run with: bin/test-js test/js/lodge-circle-hints.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
test('no condition compares a deduction_* global to the empty string', () => {
    const bad = JSON.stringify(sc).match(/globalVars\.deduction_\w+ *[!=]==? *(?:''|\\"\\")/g);
    assert.equal(bad, null);
});
