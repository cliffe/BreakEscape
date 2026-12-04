// tools/playtest/start-keyless-server.sh keeps the earlier run's log: a restart on the same port
// rotates tmp/keyless-<port>.log to .log.1 instead of truncating it. A fake `bundle` on PATH stands
// in for rails (it prints the keyless warning and serves HTTP), so no Rails server is started.
// Run with: bin/test-js test/js/start-keyless-server-log.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, '../../tools/playtest/start-keyless-server.sh');
const skip = spawnSync('python3', ['--version']).status !== 0 && 'python3 not found';

const freePort = () => new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
});

test('a restart on the same port keeps the earlier log as .log.1 and keeps the interface', { skip }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'keyless-'));
    const port = await freePort();
    const pids = [];
    try {
        mkdirSync(join(dir, 'tools/playtest'), { recursive: true });
        mkdirSync(join(dir, 'bin'));
        copyFileSync(script, join(dir, 'tools/playtest/start-keyless-server.sh'));
        const fake = join(dir, 'bin/bundle');
        writeFileSync(fake, `#!/usr/bin/env bash
# args: exec rails server -b 127.0.0.1 -p PORT -P PIDFILE
while [ $# -gt 0 ]; do case "$1" in -p) P="$2";; -P) F="$2";; esac; shift; done
mkdir -p "$(dirname "$F")"; echo $$ > "$F"
echo "run marker $RUN_MARK"
echo "GEMINI_API_KEY environment variable is not set"
exec python3 -m http.server "$P" --bind 127.0.0.1
`);
        chmodSync(fake, 0o755);
        const run = (mark) => {
            const r = spawnSync('bash', [join(dir, 'tools/playtest/start-keyless-server.sh'), String(port)],
                { encoding: 'utf8', env: { ...process.env, PATH: `${join(dir, 'bin')}:${process.env.PATH}`, RUN_MARK: mark, BUNDLE_PATH: dir, GEMINI_API_KEY: '' } });
            assert.equal(r.status, 0, r.stdout + r.stderr);
            const pid = Number(readFileSync(join(dir, `tmp/pids/server-${port}.pid`), 'utf8'));
            pids.push(pid);
            return pid;
        };
        const log = join(dir, `tmp/keyless-${port}.log`);
        const first = run('one');
        assert.match(readFileSync(log, 'utf8'), /run marker one/);
        assert.ok(!existsSync(`${log}.1`), 'no rotation on the first start');
        process.kill(first);
        await new Promise(r => setTimeout(r, 500));
        run('two');
        assert.match(readFileSync(log, 'utf8'), /run marker two/);
        assert.doesNotMatch(readFileSync(log, 'utf8'), /run marker one/);
        assert.match(readFileSync(`${log}.1`, 'utf8'), /run marker one/, 'the earlier run is kept');
    } finally {
        for (const pid of pids) { try { process.kill(pid); } catch { /* already gone */ } }
        rmSync(dir, { recursive: true, force: true });
    }
});
