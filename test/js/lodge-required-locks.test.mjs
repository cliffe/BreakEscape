// eh_lodge R12 (PQ 7c): at least one lock is gated by a member's quest tool, so the validator derives a required lock and
// the dealer checks it has a second way in. An empty derivation is a validator ERROR, not a warning.
// Run with: node test/js/lodge-required-locks.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('the lodge validator raises no R12 error, so a lock is gated by a quest tool', () => {
    const r = spawnSync('/usr/bin/ruby', ['scripts/validate_scenario.rb', 'scenarios/eh_lodge/scenario.json.erb'],
        { cwd: root, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    const out = r.stdout + r.stderr;
    assert.ok(out.length > 0, 'validator ran');
    assert.doesNotMatch(out, /R12 has no locks to check/);
});

test('a locked lodge object names a pq_<member>_tool global', () => {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { cwd: root, input: fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    const gated = [];
    (function walk(o) {
        if (Array.isArray(o)) return o.forEach(walk);
        if (o && typeof o === 'object') {
            if (o.locked === true && /^pq_\w+_tool$/.test(String(o.requiresGlobal || ''))) gated.push(o.id);
            Object.values(o).forEach(walk);
        }
    })(JSON.parse(r.stdout));
    assert.ok(gated.length >= 1, 'a locked object is gated by a tool global');
});
