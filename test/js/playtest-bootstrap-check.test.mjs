// tools/playtest/bootstrap-check.sh: a route that pipes bootstrap's reply through it notices confirmPending
// (settled:false) instead of carrying on against a blocked game.
// Run with: bin/test-js test/js/playtest-bootstrap-check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const check = join(root, 'tools/playtest/bootstrap-check.sh');
const run = (input, env = {}) => spawnSync('bash', [check], { input, encoding: 'utf8', env: { ...process.env, ...env } });

test('a settled reply passes silently', () => {
    const r = run('{"ok":true,"trace":[],"settled":true,"state":{"room":"lobby"}}\n');
    assert.equal(r.status, 0);
    assert.equal(r.stderr, '');
    assert.equal(r.stdout, '');
});

test('confirmPending fails loudly with the text', () => {
    const r = run('{"trace":[],"settled":false,"confirmPending":{"text":"Go below?","buttons":["Go below","Not yet"]},"state":{}}\n');
    assert.equal(r.status, 3);
    assert.match(r.stderr, /BOOTSTRAP BLOCKED/);
    assert.match(r.stderr, /Go below/);
});

test('briefingPending alone is not a confirm', () => {
    assert.equal(run('{"settled":false,"briefingPending":true}').status, 0);
});

test('BOOTSTRAP_CHECK_ECHO=1 echoes the reply', () => {
    assert.match(run('{"settled":true}', { BOOTSTRAP_CHECK_ECHO: '1' }).stdout, /settled/);
});

test('no route discards a bootstrap reply to /dev/null any more', () => {
    const files = [];
    for (const d of ['tools/phone_calls/routes', 'tools/playtest']) {
        for (const f of readdirSync(join(root, d))) if (f.endsWith('.sh')) files.push(join(root, d, f));
    }
    const bad = [];
    for (const f of files) {
        readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
            if (l.includes('"cmd":"bootstrap"') && /\/dev\/null/.test(l)) bad.push(`${f}:${i + 1}`);
        });
    }
    assert.deepEqual(bad, []);
});
