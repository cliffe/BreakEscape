// The scripts that start a play server refuse a test database, before they stop or start anything: a
// test run reloads those databases and would delete the games. Stand-ins for bundle and fuser on PATH
// note any call, so nothing real is started or stopped.
// Run with: node test/js/server-refuses-test-database.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const badSettings = [
    { RAILS_ENV: 'test' },
    { RACK_ENV: 'test' },
    { DATABASE_URL: 'postgresql://localhost/break_escape_test' },
    { RAILS_ENV: 'development', DATABASE_URL: 'postgresql://localhost/break_escape_test-16' },
];

for (const [script, args] of [['tools/playtest/start-keyless-server.sh', ['3977']], ['start_server.sh', []]]) {
    for (const bad of badSettings) {
        test(`${script} refuses ${JSON.stringify(bad)}`, () => {
            const dir = mkdtempSync(join(tmpdir(), 'refuse-'));
            try {
                for (const name of ['bundle', 'fuser']) {
                    writeFileSync(join(dir, name), `#!/bin/sh\necho ${name} >> "${join(dir, 'called')}"\n`);
                    chmodSync(join(dir, name), 0o755);
                }
                const env = { ...process.env, PATH: `${dir}:${process.env.PATH}` };
                for (const name of ['RAILS_ENV', 'RACK_ENV', 'DATABASE_URL']) delete env[name];
                const r = spawnSync('bash', [join(root, script), ...args], { encoding: 'utf8', env: { ...env, ...bad } });
                assert.equal(r.status, 2, r.stdout + r.stderr);
                assert.match(r.stderr, /test database/);
                assert.ok(!existsSync(join(dir, 'called')), 'nothing was stopped or started');
            } finally {
                rmSync(dir, { recursive: true, force: true });
            }
        });
    }
}
