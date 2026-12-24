// playtest-session.js takes a browser slot (tools/heavy-slot.sh --pool browser --hold) before it launches a
// browser, and frees it however it ends. Runs the real session script in a copied tree whose `playwright` is
// a stub (no browser), with the lock files in a throwaway folder.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, rmSync, realpathSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';
import { memoryFixture, plentyOfMemory } from './helpers/slot-memory.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const hasFlock = spawnSync('bash', ['-c', 'command -v flock']).status === 0;
const opts = { skip: hasFlock ? false : 'flock is not installed', timeout: 60000 };

// chromium.launch marks <STUB_DIR>/launched, then crashes once <STUB_DIR>/crash.go exists (STUB_LAUNCH=crash)
// or never returns. Either way it ends by itself once STUB_DIR has gone, so a failed test leaves nothing behind.
const STUB = `const fs = require('fs'), path = require('path');
const dir = process.env.STUB_DIR;
exports.chromium = { launch: () => new Promise((resolve, reject) => {
  fs.writeFileSync(path.join(dir, 'launched'), '');
  setInterval(() => {
    if (!fs.existsSync(dir)) process.exit(3);
    if (process.env.STUB_LAUNCH === 'crash' && fs.existsSync(path.join(dir, 'crash.go'))) reject(new Error('stub browser crashed'));
  }, 50);
}) };
`;

let root;
let n = 0;
const started = [];
// A copy of the session's scripts, with tools/heavy-slot.sh unless noHelper, and the stub as node_modules/playwright.
function tree(noHelper = false) {
    const t = join(root, `t${n += 1}`);
    cpSync(join(REPO, '.claude/skills/playtest-scenario/scripts'), join(t, '.claude/skills/playtest-scenario/scripts'), { recursive: true });
    cpSync(join(REPO, 'tools/phone_calls'), join(t, 'tools/phone_calls'), { recursive: true });
    cpSync(join(REPO, 'tools/playtest/lib'), join(t, 'tools/playtest/lib'), { recursive: true });
    cpSync(join(REPO, 'tools/playtest/session-start.sh'), join(t, 'tools/playtest/session-start.sh'));
    if (!noHelper) cpSync(join(REPO, 'tools/heavy-slot.sh'), join(t, 'tools/heavy-slot.sh'));
    mkdirSync(join(t, 'node_modules/playwright'), { recursive: true });
    writeFileSync(join(t, 'node_modules/playwright/index.js'), STUB);
    mkdirSync(join(t, 'stub'));
    return t;
}
const env = (t, extra = {}) => ({
    ...trainEnv(), ...plentyOfMemory(t), HEAVY_SLOT_DIR: join(t, 'slots'), HEAVY_SLOT_POLL: '1', HEAVY_SLOT_BROWSER_COUNT: '1',
    HEAVY_SLOT_BROWSER_MAX_WAIT: '45', STUB_DIR: join(t, 'stub'), ...extra,
});
function track(p) {
    started.push(p);
    p.err = ''; p.out = '';
    p.stderr.on('data', (d) => { p.err += d; });
    p.stdout.on('data', (d) => { p.out += d; });
    p.done = new Promise((res) => p.on('close', (code, signal) => res(code ?? signal)));
    return p;
}
const session = (t, extra = {}) => track(spawn(process.execPath,
    [join(t, '.claude/skills/playtest-scenario/scripts/playtest-session.js'), '--url', 'http://127.0.0.1:9/x', '--headless', '--no-log'],
    { cwd: t, env: env(t, extra) }));
const holdSlot = (t) => track(spawn('bash', [join(REPO, 'tools/heavy-slot.sh'), '--pool', 'browser', '--label', 'other', '--hold'], { cwd: t, env: env(t) }));
const status = (t) => spawnSync('bash', [join(REPO, 'tools/heavy-slot.sh'), '--pool', 'browser', '--status'], { env: env(t), encoding: 'utf8' }).stdout;
const launched = (t) => existsSync(join(t, 'stub', 'launched'));
const gone = (pid) => { try { process.kill(pid, 0); return false; } catch { return true; } };
async function until(what, fn, ms = 20000) {
    const end = Date.now() + ms;
    while (!fn()) {
        assert.ok(Date.now() < end, `timed out: ${what}`);
        await new Promise((r) => setTimeout(r, 25));
    }
}

before(() => { root = realpathSync(mkdtempSync(join(tmpdir(), 'session-slot-'))); });
after(() => {
    for (const p of started) if (p.exitCode === null && p.signalCode === null) p.kill('SIGKILL');
    if (root) rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

test('a session holds a browser slot while its browser runs, and kill -9 frees it', opts, async () => {
    const t = tree();
    const s = session(t);
    await until('the browser launches', () => launched(t));
    const st = status(t);
    const m = st.match(/^browser slot 1 held by playtest-session (\d+), pid (\d+)/m);
    assert.ok(m, st);
    assert.equal(Number(m[1]), s.pid, 'the slot names the session that the caller started (no re-exec)');
    s.kill('SIGKILL');
    await s.done;
    await until('the helper ends', () => gone(Number(m[2])));
    assert.match(status(t), /^browser slot 1 free$/m);
    assert.equal(s.out, '', 'stdout carries only the JSON protocol');
});

test('a session waits while the slots are full and launches once one frees', opts, async () => {
    const t = tree();
    const other = holdSlot(t);
    await until('the other holder has the slot', () => other.out !== '');
    const s = session(t);
    await until('the session says it waits', () => /playtest-session \d+ waits for one of 1 browser slots/.test(s.err));
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(launched(t), false, 'no browser while every slot is held');
    other.stdin.end();
    await until('the browser launches', () => launched(t));
    assert.match(status(t), /^browser slot 1 held by playtest-session/m);
    assert.equal(s.out, '');
    s.kill('SIGKILL');
    await s.done;
});

test('a session that crashes before its browser opens frees its slot', opts, async () => {
    const t = tree();
    const s = session(t, { STUB_LAUNCH: 'crash' });
    await until('launch starts', () => launched(t));
    assert.match(status(t), /^browser slot 1 held by playtest-session/m);
    writeFileSync(join(t, 'stub', 'crash.go'), '');
    assert.notEqual(await s.done, 0);
    assert.match(s.err, /stub browser crashed/);
    await until('the slot frees', () => /^browser slot 1 free$/m.test(status(t)));
});

test('HEAVY_SLOT_SKIP=1 launches at once without a slot', opts, async () => {
    const t = tree();
    const other = holdSlot(t);
    await until('the other holder has the slot', () => other.out !== '');
    const s = session(t, { HEAVY_SLOT_SKIP: '1' });
    await until('the skipped session launches', () => launched(t));
    assert.doesNotMatch(s.err, /waits/);
    s.kill('SIGKILL');
    await s.done;
    other.stdin.end();
    await other.done;
});

test('a session that cannot find the queue script refuses to start', opts, async () => {
    const bare = tree(true);
    for (const script of ['.claude/skills/playtest-scenario/scripts/playtest-session.js', 'tools/phone_calls/ps.js']) {
        const b = track(spawn(process.execPath, [join(bare, script), '--url', 'http://127.0.0.1:9/x', '--headless', '--no-log'],
            { cwd: bare, env: env(bare) }));
        assert.equal(await b.done, 78, b.err);
        assert.match(b.err, /not starting a browser outside the browser queue \(no tools\/heavy-slot\.sh above /);
        assert.equal(b.out, '', 'stdout carries only the JSON protocol');
        assert.equal(launched(bare), false);
    }
});

test('a queue script that fails means no browser', opts, async () => {
    const t = tree(true);
    writeFileSync(join(t, 'tools/heavy-slot.sh'), 'exit 5\n');
    const s = session(t);
    assert.equal(await s.done, 78, s.err);
    assert.match(s.err, /not starting a browser outside the browser queue \(\/.*tools\/heavy-slot\.sh ended with 5\)/);
    assert.equal(launched(t), false);
});

test('a queue script that finds no queue where it runs means no browser', opts, async () => {
    const t = tree();
    writeFileSync(join(t, 'not-a-folder'), '');
    const s = track(spawn(process.execPath, [join(t, '.claude/skills/playtest-scenario/scripts/playtest-session.js'),
        '--url', 'http://127.0.0.1:9/x', '--headless', '--no-log'],
        { cwd: t, env: { ...env(t), HEAVY_SLOT_DIR: join(t, 'not-a-folder') } }));
    assert.equal(await s.done, 78, s.err);
    assert.match(s.err, /not starting a browser outside the browser queue \(.*found no queue/);
    assert.equal(launched(t), false);
});

test('copied session scripts find the queue above them, or above the folder they were started in', opts, async () => {
    const t = tree();
    const kits = [[join(t, 'tmp/handover/proof/kit'), root], [join(root, 'kit-elsewhere'), join(t, 'tmp')]];
    for (const [kit, cwd] of kits) {
        cpSync(join(t, '.claude/skills/playtest-scenario/scripts'), join(kit, 'scripts'), { recursive: true });
        cpSync(join(t, 'node_modules'), join(kit, 'node_modules'), { recursive: true });
        rmSync(join(t, 'stub/launched'), { force: true });
        const s = track(spawn(process.execPath, [join(kit, 'scripts/playtest-session.js'), '--url', 'http://127.0.0.1:9/x', '--headless', '--no-log'],
            { cwd, env: env(t) }));
        await until('the browser launches', () => launched(t) || s.exitCode !== null);
        assert.match(status(t), /^browser slot 1 held by playtest-session/m, s.err);
        s.kill('SIGKILL');
        await s.done;
        await until('the slot frees', () => /^browser slot 1 free$/m.test(status(t)));
    }
});

test("a start works in an ordinary clone (its own queue) and in a worktree (the main checkout's queue)", opts, async () => {
    const t = tree();
    const git = (...args) => {
        const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: t, encoding: 'utf8' });
        assert.equal(r.status, 0, r.stderr);
    };
    git('init', '-q');
    git('add', '-f', '.claude', 'tools', 'node_modules');
    git('commit', '-qm', 'x');
    const clone = `${t}-clone`;
    const worktree = `${t}-worktree`;
    git('clone', '-q', t, clone);
    git('worktree', 'add', '-q', '--detach', worktree);
    for (const [dir, repo] of [[clone, clone], [worktree, t]]) {
        mkdirSync(join(dir, 'stub'));
        const e = env(dir);
        delete e.HEAVY_SLOT_DIR; // the real lock folder: inside the repository's own git folder
        const s = track(spawn(process.execPath, [join(dir, '.claude/skills/playtest-scenario/scripts/playtest-session.js'),
            '--url', 'http://127.0.0.1:9/x', '--headless', '--no-log'], { cwd: dir, env: e }));
        await until('the browser launches', () => launched(dir) || s.exitCode !== null);
        const held = spawnSync('bash', [join(dir, 'tools/heavy-slot.sh'), '--pool', 'browser', '--status'],
            { env: { ...e, HEAVY_SLOT_DIR: join(repo, '.git/be-heavy-slots') }, encoding: 'utf8' }).stdout;
        assert.match(held, /^browser slot 1 held by playtest-session/m, s.err);
        s.kill('SIGKILL');
        await s.done;
    }
});

test('the phone-calls session takes a slot too', opts, async () => {
    const t = tree();
    const s = track(spawn(process.execPath, [join(t, 'tools/phone_calls/ps.js'), '--url', 'http://127.0.0.1:9/x', '--headless', '--no-log'],
        { cwd: t, env: env(t) }));
    await until('the browser launches', () => launched(t));
    assert.match(status(t), /^browser slot 1 held by phone-calls session/m, s.err);
    s.kill('SIGKILL');
    await s.done;
});

for (const script of ['tools/playtest/session-start.sh', 'tools/phone_calls/session-start.sh']) {
    test(`${script} killed while its session queues: the session ends and never opens a browser`, opts, async () => {
        const t = tree();
        const other = holdSlot(t);
        await until('the other holder has the slot', () => other.out !== '');
        const s = track(spawn('bash', [join(t, script), '--url', 'http://127.0.0.1:9/games/77', '--headless', '--no-log'], { cwd: t, env: env(t) }));
        await until('it passes on the waiting line', () => /waits for one of 1 browser slots/.test(s.err));
        const harness = Number(readFileSync(join(t, 'tools/playtest/77.pid'), 'utf8'));
        const holder = Number(readFileSync(join(t, 'tools/playtest/pipes-77/holder.pid'), 'utf8'));
        s.kill('SIGKILL');
        try {
            await until('the queued session ends', () => gone(harness));
            other.stdin.end();
            await other.done;
            assert.equal(launched(t), false);
            assert.match(status(t), /^browser slot 1 free$/m);
        } finally {
            for (const pid of [harness, holder]) if (!gone(pid)) process.kill(pid);
        }
    });
}

test('session-start reports a session that ends during startup', opts, () => {
    const r = waitOpen(tree(), 20, 30, 'echo boom >&2; exit 4');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /harness exited during startup:\nboom/);
});

// tools/playtest/lib/session-wait.sh, as session-start.sh uses it: a queued harness gets the slot wait on top
// of the usual limit, and a harness that never opens is stopped with its holder. The limit counts whole seconds,
// so a limit of 1 can end after a few milliseconds: a test that must see the queue line first uses 3 or more.
function waitOpen(t, limit, slotWait, harness) {
    const dir = join(t, 'pipes');
    mkdirSync(dir);
    writeFileSync(join(dir, 'out'), '');
    writeFileSync(join(dir, 'err'), '');
    const script = `cd "$1" || exit 9
        ( ${harness} ) > pipes/out 2> pipes/err < /dev/null & h=$!
        ( while [ -d "$1" ]; do sleep 0.2; done ) > /dev/null 2>&1 < /dev/null & echo $! > pipes/holder.pid
        echo "pids $h $(cat pipes/holder.pid)" >&2
        . "$2"; session_wait_open pipes 77 "$h"`;
    return spawnSync('bash', ['-euc', script, 'x', t, join(REPO, 'tools/playtest/lib/session-wait.sh')],
        { env: env(t, { SESSION_OPEN_LIMIT: String(limit), HEAVY_SLOT_BROWSER_MAX_WAIT: String(slotWait) }), encoding: 'utf8' });
}
const QUEUED = 'echo "heavy-slot: playtest-session 5 waits for one of 6 browser slots, held by [x]" >&2';

test('session-start keeps waiting for a session that is queued for a slot, and says so', opts, () => {
    const r = waitOpen(tree(), 3, 30, `${QUEUED}; sleep 5; echo '{"event":"session-open"}'; sleep 1`);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '{"event":"session-open"}\nSESSION=77\n');
    assert.match(r.stderr, /waits for one of 6 browser slots/);
});

test('session-start keeps waiting for a session that waits for memory', opts, () => {
    const t = tree();
    const mem = memoryFixture(t, { gb: 1 });
    const vars = Object.entries({ ...mem.env, HEAVY_SLOT_BROWSER_MEM_NEED: '64', HEAVY_SLOT_BROWSER_MAX_WAIT: '6' })
        .map(([k, v]) => `${k}='${v}'`).join(' ');
    // The real heavy-slot.sh: it says it waits for memory, then takes a slot at its max wait, past the usual limit.
    const r = waitOpen(t, 3, 30, `${vars} exec bash tools/heavy-slot.sh --pool browser --label s echo '{"event":"session-open"}'`);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '{"event":"session-open"}\nSESSION=77\n');
    assert.match(r.stderr, /heavy-slot: s waits for memory before taking a browser slot: 1\.0 GB free, 64 GB needed/);
});

test('a session that never opens is stopped with its holder, queued or not', opts, async () => {
    for (const queued of [QUEUED, ':']) {
        const t = tree();
        const r = waitOpen(t, 1, 1, `${queued}; while [ -d "${t}" ]; do sleep 0.2; done`);
        assert.equal(r.status, 1);
        assert.match(r.stderr, /TIMEOUT waiting for session-open/);
        const [, h, k] = r.stderr.match(/pids (\d+) (\d+)/);
        await until('the harness and holder end', () => gone(Number(h)) && gone(Number(k)));
    }
});

test('the slot folder comes from the session\'s own repository, wherever it was started', opts, async () => {
    const t = tree();
    assert.equal(spawnSync('git', ['init', '-q', t], { env: trainEnv() }).status, 0);
    const e = env(t);
    delete e.HEAVY_SLOT_DIR;
    const s = track(spawn(process.execPath, [join(t, '.claude/skills/playtest-scenario/scripts/playtest-session.js'),
        '--url', 'http://127.0.0.1:9/x', '--headless', '--no-log'], { cwd: root, env: e }));
    await until('the browser launches', () => launched(t));
    assert.ok(existsSync(join(t, '.git/be-heavy-slots/browser.slot.1')), s.err);
    s.kill('SIGKILL');
    await s.done;
});
