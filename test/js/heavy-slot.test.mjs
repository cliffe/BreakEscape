// tools/heavy-slot.sh: at most N heavy commands at once, one line when waiting, a killed holder frees its
// slot, and the ways round the queue. Real processes and real locks, in a throwaway folder.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, realpathSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'tools', 'heavy-slot.sh');
const hasFlock = spawnSync('bash', ['-c', 'command -v flock']).status === 0;
const opts = { skip: hasFlock ? false : 'flock is not installed', timeout: 60000 };

let root;
let n = 0;
const started = [];
const freshDir = () => { const d = join(root, `d${n += 1}`); mkdirSync(d); return d; };
const env = (dir, extra = {}) => ({ ...trainEnv(), HEAVY_SLOT_DIR: join(dir, 'slots'), HEAVY_SLOT_POLL: '1', HEAVY_SLOT_MAX_WAIT: '45', HEAVY_SLOT_BROWSER_MAX_WAIT: '45', ...extra });

// Start a command in a slot; .err collects this script's lines, .done resolves with the exit code.
function start(dir, args, extra = {}) {
    const p = spawn('bash', [SCRIPT, ...args], { env: env(dir, extra), cwd: dir });
    started.push(p);
    p.err = ''; p.out = '';
    p.stderr.on('data', (d) => { p.err += d; });
    p.stdout.on('data', (d) => { p.out += d; });
    p.done = new Promise((res) => p.on('close', (code, signal) => res(code ?? signal)));
    return p;
}
async function until(what, fn, ms = 20000) {
    const end = Date.now() + ms;
    while (!fn()) {
        assert.ok(Date.now() < end, `timed out: ${what}`);
        await new Promise((r) => setTimeout(r, 25));
    }
}
// A command that marks <name>.on, then runs until <name>.go exists. It also ends when its folder has gone, so
// a failed test leaves no loop behind to hold node's pipes open (that would hang the whole run).
const job = (dir, name) => ['--label', name, 'bash', '-c',
    `echo $$ > ${name}.pid; touch ${name}.on; while [ ! -e ${name}.go ] && [ -e '${dir}/${name}.on' ]; do sleep 0.05; done`];
const on = (dir, name) => existsSync(join(dir, `${name}.on`));
const go = (dir, name) => writeFileSync(join(dir, `${name}.go`), '');

before(() => { root = realpathSync(mkdtempSync(join(tmpdir(), 'heavy-slot-'))); });
after(() => {
    for (const p of started) if (p.exitCode === null && p.signalCode === null) p.kill('SIGKILL');
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

test('passes the exit status, the output and --out through', opts, () => {
    const dir = freshDir();
    const r = spawnSync('bash', [SCRIPT, 'bash', '-c', 'echo hi; exit 7'], { env: env(dir), encoding: 'utf8', cwd: dir });
    assert.equal(r.status, 7);
    assert.equal(r.stdout, 'hi\n');
    assert.equal(r.stderr, '', 'nothing is printed when there is no wait');
    const o = spawnSync('bash', [SCRIPT, '--out', 'o.txt', 'bash', '-c', 'echo a; echo b >&2'], { env: env(dir), encoding: 'utf8', cwd: dir });
    assert.equal(o.status, 0);
    assert.equal(readFileSync(join(dir, 'o.txt'), 'utf8'), 'a\nb\n');
});

test('usage errors exit 2', opts, () => {
    const dir = freshDir();
    for (const args of [[], ['--label'], ['--bogus', 'true'], ['--while-pid', 'x', 'true'], ['--pool', 'a b', 'true'],
        ['--pool', 'x/y', 'true'], ['--pool', 'browsers', 'true'], ['--hold', 'true'], ['--status', 'true'], ['--hold', '--status']]) {
        assert.equal(spawnSync('bash', [SCRIPT, ...args], { env: env(dir) }).status, 2, args.join(' '));
    }
});

test('a third run waits, says so once, and starts when a slot frees', opts, async () => {
    const dir = freshDir();
    const a = start(dir, job(dir, 'a'));
    const b = start(dir, job(dir, 'b'));
    await until('a and b run', () => on(dir, 'a') && on(dir, 'b'));
    const c = start(dir, job(dir, 'c'));
    await until('c says it waits', () => /c waits/.test(c.err));
    await new Promise((r) => setTimeout(r, 2500));
    assert.equal(on(dir, 'c'), false, 'c must not run while both slots are held');
    assert.equal(c.err.trim().split('\n').length, 1, c.err);
    // a and b race for slot 1, so either may be named first.
    assert.match(c.err, /\[a, pid \d+/);
    assert.match(c.err, /\[b, pid \d+/);
    go(dir, 'a');
    assert.equal(await a.done, 0);
    await until('c runs', () => on(dir, 'c'));
    go(dir, 'b'); go(dir, 'c');
    assert.equal(await b.done, 0);
    assert.equal(await c.done, 0);
});

test('kill -9 on the holder frees the slot, even while its command lives on', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const b = start(dir, job(dir, 'b'), one);
    await until('b waits', () => /b waits/.test(b.err));
    a.kill('SIGKILL');
    await until('b runs', () => on(dir, 'b'));
    const cmdPid = Number(readFileSync(join(dir, 'a.pid'), 'utf8'));
    assert.doesNotThrow(() => process.kill(cmdPid, 0), 'the orphaned command is still alive, so it did not hold the lock');
    go(dir, 'a'); go(dir, 'b');
    assert.equal(await b.done, 0);
});

test('a killed waiter takes no slot', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const b = start(dir, job(dir, 'b'), one);
    await until('b waits', () => /b waits/.test(b.err));
    b.kill('SIGKILL');
    await b.done;
    go(dir, 'a');
    await a.done;
    const c = start(dir, ['true'], one);
    assert.equal(await c.done, 0);
    assert.equal(c.err, '');
    assert.equal(on(dir, 'b'), false);
});

test('--while-pid: a waiter whose caller has gone gives up without running', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const caller = spawn('sleep', ['60']);
    started.push(caller);
    const b = start(dir, ['--while-pid', String(caller.pid), ...job(dir, 'b')], one);
    await until('b waits', () => /b waits/.test(b.err));
    caller.kill('SIGKILL');
    assert.equal(await b.done, 75);
    assert.equal(on(dir, 'b'), false);
    go(dir, 'a');
    await a.done;
});

test('--while-pid: a caller that has gone is noticed even when a slot is free', opts, async () => {
    const dir = freshDir();
    const gone = spawnSync('bash', ['-c', 'echo $$'], { encoding: 'utf8' }).stdout.trim();
    const b = start(dir, ['--while-pid', gone, ...job(dir, 'b')]);
    assert.equal(await b.done, 75);
    assert.equal(on(dir, 'b'), false);
});

test('HEAVY_SLOT_SKIP=1, a nested call and the longest wait all run while the slot is held', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const skip = start(dir, ['echo', 'ran'], { ...one, HEAVY_SLOT_SKIP: '1' });
    assert.equal(await skip.done, 0);
    assert.equal(skip.out, 'ran\n');
    assert.match(skip.err, /queue skipped/);
    const late = start(dir, ['echo', 'ran'], { ...one, HEAVY_SLOT_MAX_WAIT: '1' });
    assert.equal(await late.done, 0);
    assert.equal(late.out, 'ran\n');
    assert.match(late.err, /running echo anyway/);
    go(dir, 'a');
    await a.done;
    const nested = start(dir, ['bash', SCRIPT, 'echo', 'inner'], one);
    assert.equal(await nested.done, 0);
    assert.equal(nested.out, 'inner\n');
    assert.equal(nested.err, '');
});

test('a nested call goes straight on after its parent gave up waiting, or inside a held slot, in either pool', opts, async () => {
    const dir = freshDir();
    const full = { HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_BROWSER_COUNT: '1', HEAVY_SLOT_MAX_WAIT: '1', HEAVY_SLOT_BROWSER_MAX_WAIT: '1' };
    const t = start(dir, job(dir, 't'), full);
    const b = start(dir, ['--pool', 'browser', '--label', 'b', '--hold'], full);
    await until('both pools are full', () => on(dir, 't') && b.out !== '');
    for (const pool of ['tests', 'browser']) {
        // The outer call gives up after 1 s and runs; the nested call in the same pool must not queue again.
        const outer = start(dir, ['--pool', pool, '--label', 'outer', 'bash', SCRIPT, '--pool', pool, '--label', 'inner', 'echo', 'ran'], full);
        assert.equal(await outer.done, 0, outer.err);
        assert.equal(outer.out, 'ran\n');
        assert.match(outer.err, /running outer anyway/);
        assert.doesNotMatch(outer.err, /inner waits|running inner anyway/, `${pool}: the nested call waited again\n${outer.err}`);
        // The same through --hold, the way playtest-session.js asks for a browser slot.
        const outerHold = start(dir, ['--pool', pool, '--label', 'outer', 'bash', SCRIPT, '--pool', pool, '--label', 'inner', '--hold'], full);
        outerHold.stdin.end();
        assert.equal(await outerHold.done, 0, outerHold.err);
        assert.equal(outerHold.out, `inside a ${pool} run that gave up waiting\n`);
    }
    // A nested call in the other pool still queues for its own slot (and here gives up in its turn).
    const cross = start(dir, ['--pool', 'tests', '--label', 'outer', 'bash', SCRIPT, '--pool', 'browser', '--label', 'inner', 'echo', 'ran'], full);
    assert.equal(await cross.done, 0, cross.err);
    assert.match(cross.err, /inner waits for one of 1 browser slots/);
    assert.match(cross.err, /running inner anyway/);
    go(dir, 't');
    await t.done;
    b.stdin.end();
    await b.done;
    // A parent holding a browser slot: the nested browser call runs inside it, with no line and no wait.
    const one = { HEAVY_SLOT_BROWSER_COUNT: '1' };
    const held = start(dir, ['--pool', 'browser', 'bash', SCRIPT, '--pool', 'browser', 'echo', 'inner'], one);
    assert.equal(await held.done, 0, held.err);
    assert.equal(held.out, 'inner\n');
    assert.equal(held.err, '');
});

test('--status lists both pools, names the holder and how long it has held its slot', opts, async () => {
    const dir = freshDir();
    const a = start(dir, job(dir, 'a'));
    await until('a runs', () => on(dir, 'a'));
    const s = start(dir, ['--status']);
    assert.equal(await s.done, 0);
    assert.match(s.out, /^tests slot 1 held by a, pid \d+, .*, since \d\d:\d\d, held \d+ s$/m);
    assert.match(s.out, /^tests slot 2 free$/m);
    assert.equal(s.out.trim().split('\n').length, 8, s.out);
    assert.match(s.out, /^browser slot 6 free$/m);
    const b = start(dir, ['--pool', 'browser', '--status']);
    assert.equal(await b.done, 0);
    assert.equal(b.out.trim().split('\n').length, 6, 'one pool when --pool is given');
    go(dir, 'a');
    await a.done;
});

test('two worktrees of one repository share the slots', opts, async () => {
    const dir = freshDir();
    const git = (cwd, ...args) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd }).status, 0, args.join(' '));
    const main = join(dir, 'main'); mkdirSync(main);
    git(main, 'init', '-q');
    git(main, 'commit', '-q', '--allow-empty', '-m', 'x');
    git(main, 'worktree', 'add', '-q', join(dir, 'wt'));
    const e = { HEAVY_SLOT_COUNT: '1' };
    const inTree = (tree, args) => {
        const { HEAVY_SLOT_DIR: _, ...rest } = env(dir, e);
        const p = spawn('bash', [SCRIPT, ...args], { cwd: join(dir, tree), env: rest });
        started.push(p);
        p.err = ''; p.stderr.on('data', (d) => { p.err += d; });
        p.done = new Promise((res) => p.on('close', res));
        return p;
    };
    const a = inTree('main', ['--label', 'a', 'bash', '-c', `touch ../a.on; while [ ! -e ../a.go ] && [ -e '${dir}/a.on' ]; do sleep 0.05; done`]);
    await until('a runs', () => on(dir, 'a'));
    const b = inTree('wt', ['--label', 'b', 'true']);
    await until('b waits', () => /b waits/.test(b.err));
    go(dir, 'a');
    assert.equal(await a.done, 0);
    assert.equal(await b.done, 0);
});

test('without flock it runs straight away and says so', opts, () => {
    const dir = freshDir();
    const bin = join(dir, 'bin'); mkdirSync(bin);
    for (const c of ['bash', 'basename', 'git', 'mkdir', 'echo']) {
        symlinkSync(spawnSync('bash', ['-c', `type -P ${c}`], { encoding: 'utf8' }).stdout.trim(), join(bin, c));
    }
    const r = spawnSync(join(bin, 'bash'), [SCRIPT, 'echo', 'ran'], { env: env(dir, { PATH: bin }), encoding: 'utf8', cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, 'ran\n');
    assert.match(r.stderr, /no queue here/);
    const s = spawnSync(join(bin, 'bash'), [SCRIPT, '--status'], { env: env(dir, { PATH: bin }), encoding: 'utf8', cwd: dir });
    assert.equal(s.status, 0);
    assert.doesNotMatch(s.stderr, /running/);
});

// A --hold process in pool `pool`: .out collects stdout, closing .stdin lets it go.
const hold = (dir, pool, label, extra = {}) => start(dir, ['--pool', pool, '--label', label, '--hold'], extra);
const status = (dir, extra = {}) => spawnSync('bash', [SCRIPT, '--status'], { env: env(dir, extra), encoding: 'utf8', cwd: dir }).stdout;

test('pools are independent, with their own lock files and their own HELD mark', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_BROWSER_COUNT: '1' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const b = start(dir, ['--pool', 'browser', ...job(dir, 'b')], one);
    await until('b runs beside a', () => on(dir, 'b'));
    assert.ok(existsSync(join(dir, 'slots', 'slot.1')), 'the tests pool keeps its file names');
    assert.ok(existsSync(join(dir, 'slots', 'browser.slot.1')));
    // Holding a tests slot does not let a browser command past the browser queue, and the other way round.
    const c = start(dir, ['--pool', 'browser', '--label', 'c', 'true'], { ...one, HEAVY_SLOT_HELD: '1' });
    const d = start(dir, ['--label', 'd', 'true'], { ...one, HEAVY_SLOT_HELD_BROWSER: '1' });
    await until('c and d wait', () => /c waits for one of 1 browser slots/.test(c.err) && /d waits for one of 1 tests slots/.test(d.err));
    // Inside its own pool's slot, a nested call runs at once.
    const e = start(dir, ['--pool', 'browser', 'echo', 'in'], { ...one, HEAVY_SLOT_HELD_BROWSER: '1' });
    assert.equal(await e.done, 0);
    assert.equal(e.out, 'in\n');
    go(dir, 'a'); go(dir, 'b');
    assert.equal(await a.done, 0);
    assert.equal(await b.done, 0);
    assert.equal(await c.done, 0);
    assert.equal(await d.done, 0);
});

test('a waiter repeats a short line, and a browser waiter is told to start in the background', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_BROWSER_COUNT: '1', HEAVY_SLOT_REPEAT: '1' };
    const a = start(dir, ['--pool', 'browser', ...job(dir, 'a')], one);
    await until('a runs', () => on(dir, 'a'));
    const b = start(dir, ['--pool', 'browser', ...job(dir, 'b')], one);
    await until('b repeats twice', () => (b.err.match(/b still waits for a browser slot/g) || []).length >= 2);
    const first = b.err.split('\n')[0];
    assert.match(first, /b waits for one of 1 browser slots, held by \[a, pid \d+, .*, held \d+ s\]/);
    assert.match(first, /in the background/);
    assert.match(b.err.split('\n')[1], /^heavy-slot: b still waits for a browser slot \(\d+ s so far; tools\/heavy-slot\.sh --status\)$/);
    go(dir, 'a');
    await until('b runs', () => on(dir, 'b'));
    go(dir, 'b');
    assert.equal(await b.done, 0);
    // The tests pool says nothing about the background, and repeats only on its own interval.
    const c = start(dir, job(dir, 'c'), { HEAVY_SLOT_COUNT: '1' });
    await until('c runs', () => on(dir, 'c'));
    const d = start(dir, ['--label', 'd', 'true'], { HEAVY_SLOT_COUNT: '1' });
    await until('d waits', () => /d waits/.test(d.err));
    await new Promise((r) => setTimeout(r, 1500));
    assert.doesNotMatch(d.err, /background|still waits/);
    go(dir, 'c');
    assert.equal(await d.done, 0);
    assert.equal(await c.done, 0);
});

test('--hold keeps a slot until stdin closes; kill -9 frees it too', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_BROWSER_COUNT: '1' };
    const h = hold(dir, 'browser', 'h', one);
    await until('h holds', () => h.out === 'held browser slot 1\n');
    await new Promise((r) => setTimeout(r, 1200));
    assert.match(status(dir, one), /^browser slot 1 held by h, pid \d+/m, 'still held while stdin is open');
    h.stdin.end();
    assert.equal(await h.done, 0);
    assert.match(status(dir, one), /^browser slot 1 free$/m);
    const k = hold(dir, 'browser', 'k', one);
    await until('k holds', () => k.out !== '');
    k.kill('SIGKILL');
    await k.done;
    assert.match(status(dir, one), /^browser slot 1 free$/m);
});

test('--hold: stdin closing while it waits gives up without taking a slot', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_BROWSER_COUNT: '1' };
    const h = hold(dir, 'browser', 'h', one);
    await until('h holds', () => h.out !== '');
    const w = hold(dir, 'browser', 'w', one);
    await until('w waits', () => /w waits/.test(w.err));
    w.stdin.end();
    assert.equal(await w.done, 75);
    assert.equal(w.out, '', 'a waiter that gave up prints nothing on stdout');
    assert.match(w.err, /w gave up/);
    h.stdin.end();
    await h.done;
    assert.match(status(dir, one), /^browser slot 1 free$/m, 'w did not take the slot that h freed');
});

test('--hold with HEAVY_SLOT_SKIP=1 or a held mark prints its line and takes nothing', opts, async () => {
    const dir = freshDir();
    for (const [extra, line] of [[{ HEAVY_SLOT_SKIP: '1' }, 'no browser slot: queue skipped\n'], [{ HEAVY_SLOT_HELD_BROWSER: '3' }, 'inside browser slot 3\n']]) {
        const h = hold(dir, 'browser', 'h', extra);
        assert.equal(await h.done, 0);
        assert.equal(h.out, line);
    }
    assert.doesNotMatch(status(dir), /held/);
});
