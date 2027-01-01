// tools/heavy-slot.sh: at most N heavy commands at once, one line when waiting, a killed holder frees its
// slot, and the ways round the queue. Real processes and real locks, in a throwaway folder.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync, realpathSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';
import { memoryFixture, plentyOfMemory } from './helpers/slot-memory.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'tools', 'heavy-slot.sh');
// The script as it was before the queue (origin/main at the time), for running old and new copies together.
const OLD_SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'heavy-slot-pre-queue.sh');
const hasFlock = spawnSync('bash', ['-c', 'command -v flock']).status === 0;
// Limits here only stop a broken run from hanging, so they are long: the suite runs on a busy machine.
const opts = { skip: hasFlock ? false : 'flock is not installed', timeout: 240000 };

// Whether a memory-capped scope can be made here. The merge bot's sandbox has the bus variables and the socket,
// but no bus answers, so ask by making one.
const canScope = hasFlock && existsSync(join(process.env.XDG_RUNTIME_DIR ?? '/nonexistent', 'bus'))
    && spawnSync('systemd-run', ['--user', '--scope', '--quiet', '--collect', '-p', 'MemoryMax=8G', '--', 'true'], { timeout: 10000 }).status === 0;

let root;
let n = 0;
const started = [];
const freshDir = () => { const d = join(root, `d${n += 1}`); mkdirSync(d); return d; };
// Where no scope can be made the cap is off, or the script's own "without one" line would land in every stderr check.
const env = (dir, extra = {}) => ({ ...trainEnv(), ...plentyOfMemory(dir), ...(canScope ? {} : { HEAVY_SLOT_MEM_CAP: 'off' }), HEAVY_SLOT_DIR: join(dir, 'slots'), HEAVY_SLOT_POLL: '1', HEAVY_SLOT_MAX_WAIT: '45', HEAVY_SLOT_BROWSER_MAX_WAIT: '45', ...extra });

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
// Under the 45 s HEAVY_SLOT_MAX_WAIT below, so a waiter that only gives up is never taken for one that got its slot.
async function until(what, fn, ms = 40000) {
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
// The script's own figures, from its --status line with nobody waiting, so that no test holds a copy of them.
// Tests about behaviour give their needs explicitly instead.
let NEEDS;
const needs = () => {
    if (NEEDS) return NEEDS;
    const dir = freshDir();
    const r = spawnSync('bash', [SCRIPT, '--status'], { env: env(dir), encoding: 'utf8', cwd: dir });
    const m = r.stdout.match(/tests needs (\d+) GB \(full JS suite (\d+), full Rails suite (\d+), other commands (\d+)\), browser needs (\d+) GB/);
    assert.ok(m, r.stdout + r.stderr);
    const [small, js, rails, unknown, browser] = m.slice(1).map(Number);
    NEEDS = { small, js, rails, unknown, browser, full: Math.max(js, rails) };
    return NEEDS;
};
// Needs given explicitly, for tests of behaviour.
const FIXED = { HEAVY_SLOT_MEM_NEED: '8', HEAVY_SLOT_BROWSER_MEM_NEED: '3' };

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
    assert.equal(s.out.trim().split('\n').length, 11, s.out);
    assert.match(s.out, /^browser slot 6 free$/m);
    assert.match(s.out, /^tests queue: 0 waiting, 0 give-ups logged$/m);
    assert.match(s.out, /^browser queue: 0 waiting, 0 give-ups logged$/m);
    const b = start(dir, ['--pool', 'browser', '--status']);
    assert.equal(await b.done, 0);
    assert.equal(b.out.trim().split('\n').length, 8, 'one pool when --pool is given');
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

test("a separate clone uses the main checkout's folder, and HEAVY_SLOT_DIR still wins", opts, () => {
    const dir = realpathSync(freshDir());
    // Without a hook's GIT_DIR, which would send these commands to the real repository. Nor the slot settings of a run already in the queue.
    const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_(DIR|COMMON_DIR|WORK_TREE|INDEX_FILE)$|HEAVY_SLOT_)/.test(k)));
    const git = (cwd, ...args) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd, env: clean }).status, 0, args.join(' '));
    const at = (name) => join(dir, name);
    const github = (name) => git(at(name), 'remote', 'set-url', 'origin', 'https://example.invalid/x.git');
    mkdirSync(at('main'));
    git(at('main'), 'init', '-q');
    git(at('main'), 'commit', '-q', '--allow-empty', '-m', 'x');
    git(dir, 'clone', '-q', 'main', 'local');
    git(dir, 'clone', '-q', '--shared', 'main', 'shared'); github('shared'); // how the sessions make theirs
    git(dir, 'clone', '-q', '--shared', 'shared', 'chained'); github('chained');
    git(dir, 'clone', '-q', `file://${at('main')}`, 'fileurl');
    git(at('shared'), 'worktree', 'add', '-q', at('shared-wt'));
    git(dir, 'clone', '-q', 'main', 'remote-only'); github('remote-only');
    git(dir, 'clone', '-q', 'main', 'gone'); git(at('gone'), 'remote', 'set-url', 'origin', at('no-such-checkout'));
    git(dir, 'clone', '-q', 'main', 'loop'); git(at('loop'), 'remote', 'set-url', 'origin', at('loop'));
    git(dir, 'clone', '-q', '--bare', 'main', 'bare.git');
    git(dir, 'clone', '-q', 'bare.git', 'from-bare');
    git(dir, 'clone', '-q', '--reference', 'bare.git', 'main', 'cached');
    git(dir, 'clone', '-q', '--shared', 'main', 'a relative one'); github('a relative one');
    writeFileSync(at('a relative one/.git/objects/info/alternates'), '../../../main/.git/objects\n');
    // The folder a run from `tree` takes its slot in: the one that gains a slot file.
    const folder = (tree, extra = {}) => {
        const { HEAVY_SLOT_DIR: _, ...rest } = { ...clean, ...env(dir), GIT_DIR: undefined, GIT_COMMON_DIR: undefined, GIT_WORK_TREE: undefined };
        const r = spawnSync('bash', [SCRIPT, '--label', tree, 'bash', '-c', 'readlink -f /proc/$PPID/fd/* | grep be-heavy-slots/slot; true'],
            { cwd: at(tree), env: { ...rest, ...extra }, encoding: 'utf8', timeout: 120000 });
        assert.equal(r.status, 0, r.stderr);
        return r.stdout.trim().split('/be-heavy-slots/')[0];
    };
    const main = at('main/.git');
    for (const tree of ['main', 'local', 'shared', 'chained', 'fileurl', 'shared-wt', 'cached', 'a relative one']) assert.equal(folder(tree), main, tree);
    for (const tree of ['remote-only', 'gone', 'loop', 'from-bare']) assert.equal(folder(tree), at(`${tree}/.git`), tree);
    assert.equal(folder('local', { GIT_DIR: at('local/.git') }), main, 'with GIT_DIR set, as in a hook');
    assert.equal(folder('shared', { HEAVY_SLOT_DIR: at('own/be-heavy-slots') }), at('own'));

    const gitDir = (cwd) => spawnSync('bash', [SCRIPT, '--git-dir'], { cwd, env: { ...clean, HEAVY_SLOT_DIR: at('own') }, encoding: 'utf8' });
    assert.equal(gitDir(at('chained')).stdout, `${main}\n`);
    assert.equal(gitDir(dir).status, 1, 'not in a repository');
    assert.equal(gitDir(dir).stdout, '');
});

test('a run with no queue marks its command, and a nested call goes straight on', opts, () => {
    const dir = freshDir();
    const bad = { HEAVY_SLOT_DIR: '/proc/nonexistent/x', HEAVY_SLOT_MEM_CAP: 'off' };
    const r = spawnSync('bash', [SCRIPT, 'bash', '-c', 'echo $HEAVY_SLOT_HELD; exec bash "$0" echo inner', SCRIPT], { env: env(dir, bad), encoding: 'utf8', cwd: dir, timeout: 60000 });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, 'none\ninner\n');
    assert.equal(r.stderr.match(/no queue here/g).length, 1, r.stderr);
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

// Queue order. `waits` holds the slot with `a`, then starts each waiter only once the one before has joined.
const tickets = (dir) => {
    const d = join(dir, 'slots');
    return existsSync(d) ? readdirSync(d).filter((f) => /^(browser\.)?slot\.wait\./.test(f)) : [];
};

for (const pool of ['tests', 'browser']) {
    test(`${pool} pool: first come, first served with four waiters`, opts, async () => {
        const dir = freshDir();
        const one = { HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_BROWSER_COUNT: '1' };
        const a = start(dir, ['--pool', pool, ...job(dir, 'a')], one);
        await until('a runs', () => on(dir, 'a'));
        const names = ['w1', 'w2', 'w3', 'w4'];
        const ws = [];
        for (const name of names) {
            const w = start(dir, ['--pool', pool, ...job(dir, name)], one);
            await until(`${name} waits`, () => new RegExp(`${name} waits`).test(w.err));
            ws.push(w);
        }
        assert.match(ws[3].err, /3 ahead of it in the queue/);
        const st = status(dir, one);
        assert.match(st, new RegExp(`^${pool} queue: 4 waiting`, 'm'), st);
        assert.match(st, new RegExp(`^${pool} waiter 1: w1, pid \\d+, .*, waited \\d+ s, needs ${pool === 'tests' ? needs().unknown : needs().browser} GB$`, 'm'), st);
        assert.match(st, new RegExp(`^${pool} waiter 4: w4, pid `, 'm'), st);
        let prev = 'a';
        for (let i = 0; i < names.length; i += 1) {
            go(dir, prev);
            await until(`${names[i]} runs`, () => on(dir, names[i]) || names.some((n) => n !== names[i] && on(dir, n) && !existsSync(join(dir, `${n}.go`))));
            assert.ok(on(dir, names[i]), `${names[i]} should run next, not ${names.filter((n) => on(dir, n)).join(', ')}`);
            for (const later of names.slice(i + 1)) assert.equal(on(dir, later), false, `${later} ran before its turn`);
            prev = names[i];
        }
        go(dir, prev);
        assert.equal(await a.done, 0);
        for (const w of ws) assert.equal(await w.done, 0, w.err);
        assert.deepEqual(tickets(dir), [], 'every waiter dropped its ticket');
    });
}

test('a waiter killed in the queue does not hold up the one behind it, and its ticket is cleared', opts, async () => {
    const dir = freshDir();
    // A long poll, so the next waiter could only get past the dead one by noticing its lock is free.
    const one = { HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_POLL: '30' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const b = start(dir, job(dir, 'b'), one);
    await until('b waits', () => /b waits/.test(b.err));
    const c = start(dir, job(dir, 'c'), one);
    await until('c waits', () => /c waits/.test(c.err));
    assert.equal(tickets(dir).length, 2);
    b.kill('SIGKILL');
    await b.done;
    await new Promise((r) => setTimeout(r, 500));
    go(dir, 'a');
    assert.equal(await a.done, 0);
    await until('c runs soon after a ends', () => on(dir, 'c'), 20000);
    assert.equal(on(dir, 'b'), false);
    assert.deepEqual(tickets(dir), [], 'the dead ticket was removed');
    go(dir, 'c');
    assert.equal(await c.done, 0);
});

// Guard: passes before and after the stale-ticket change.
test('a copy from before the queue and a new waiter share the slot with no deadlock', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const old = spawn('bash', [OLD_SCRIPT, ...job(dir, 'old')], { env: env(dir, one), cwd: dir });
    started.push(old);
    old.err = ''; old.stderr.on('data', (d) => { old.err += d; });
    const oldDone = new Promise((res) => old.on('close', res));
    const w = start(dir, job(dir, 'w'), one);
    await until('both wait', () => /old waits/.test(old.err) && /w waits/.test(w.err));
    // An old copy under a new run that gave up waiting goes straight on.
    const nested = spawnSync('bash', [OLD_SCRIPT, 'echo', 'ran'], { env: env(dir, { ...one, HEAVY_SLOT_HELD: 'gave-up' }), encoding: 'utf8', cwd: dir, timeout: 60000 });
    assert.equal(nested.stdout, 'ran\n', nested.stderr);
    go(dir, 'a');
    assert.equal(await a.done, 0);
    // Whichever wins the freed slot, the other runs once it is free again.
    await until('w or old runs', () => on(dir, 'w') || on(dir, 'old'));
    const [first, second] = on(dir, 'w') ? ['w', 'old'] : ['old', 'w'];
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(on(dir, second), false, 'one slot, one runner');
    go(dir, first);
    await until(`${second} runs`, () => on(dir, second));
    go(dir, second);
    assert.equal(await w.done, 0);
    assert.equal(await oldDone, 0);
    assert.doesNotMatch(w.err + old.err, /anyway/);
    assert.deepEqual(tickets(dir), []);
});

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

for (const pool of ['tests', 'browser']) {
    test(`${pool} pool: a stopped head is skipped, keeps its ticket, and takes its old place when resumed`, opts, async () => {
        const dir = freshDir();
        const one = { HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_BROWSER_COUNT: '1', HEAVY_SLOT_STALE: '3' };
        const run = (name) => start(dir, ['--pool', pool, ...job(dir, name)], one);
        const a = run('a');
        await until('a runs', () => on(dir, 'a'));
        const ws = {};
        for (const name of ['b', 'c', 'd']) {
            ws[name] = run(name);
            await until(`${name} waits`, () => new RegExp(`${name} waits`).test(ws[name].err));
        }
        ws.b.kill('SIGSTOP');
        go(dir, 'a');
        assert.equal(await a.done, 0);
        await until('c runs although b, ahead of it, is stopped', () => on(dir, 'c'), 30000);
        assert.equal(on(dir, 'd'), false);
        const st = status(dir, one);
        assert.match(st, new RegExp(`^${pool} waiter 1: b, .*, needs \\d+ GB, not responding$`, 'm'), st);
        assert.match(st, new RegExp(`^${pool} waiter 2: d, .*, waited \\d+ s, needs \\d+ GB$`, 'm'), st);
        assert.equal(tickets(dir).length, 2, 'the stopped waiter keeps its ticket');
        ws.b.kill('SIGCONT');
        await until('b responds again', () => !/not responding/.test(status(dir, one)));
        go(dir, 'c');
        await until('b or d runs', () => on(dir, 'b') || on(dir, 'd'), 30000);
        assert.ok(on(dir, 'b') && !on(dir, 'd'), 'b is ahead of d again');
        go(dir, 'b');
        await until('d runs', () => on(dir, 'd'));
        go(dir, 'd');
        for (const w of Object.values(ws)) {
            assert.equal(await w.done, 0, w.err);
            assert.doesNotMatch(w.err, /anyway/);
        }
        assert.deepEqual(tickets(dir), []);
    });
}

// Guard: nothing was skipped before there was staleness. It fails if a healthy waiter stops touching its
// ticket, or blocks on the ticket ahead for longer than the stale time.
test('healthy waiters, head or not, are never skipped, however long the poll', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_STALE: '4', HEAVY_SLOT_POLL: '30' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const b = start(dir, job(dir, 'b'), one);
    await until('b waits', () => /b waits/.test(b.err));
    const c = start(dir, job(dir, 'c'), one);
    await until('c waits', () => /c waits/.test(c.err));
    await pause(6500);
    const d = start(dir, job(dir, 'd'), one);
    await until('d waits', () => /d waits/.test(d.err));
    assert.match(d.err, /2 ahead of it in the queue/);
    assert.doesNotMatch(status(dir, one), /not responding/);
    b.kill('SIGKILL'); // c has been quiet behind b all this time, and is the head at once
    await b.done;
    assert.doesNotMatch(status(dir, one), /not responding/);
    go(dir, 'a');
    await until('c runs', () => on(dir, 'c'));
    assert.equal(on(dir, 'd'), false);
    go(dir, 'c');
    await until('d runs', () => on(dir, 'd'));
    go(dir, 'd');
    for (const p of [a, c, d]) assert.equal(await p.done, 0, p.err);
});

test('a waiter\'s child processes do not inherit its ticket lock', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_STALE: '60', HEAVY_SLOT_POLL: '20', HEAVY_SLOT_HEAD_POLL: '20' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    // b, the head, is in its sleep; c is in its flock on b. Killing each leaves that child behind.
    for (const [name, ahead] of [['b', 0], ['c', 1]]) {
        const w = start(dir, job(dir, name), one);
        await until(`${name} waits`, () => new RegExp(`${name} waits`).test(w.err));
        await pause(500);
        w.kill('SIGKILL');
        await new Promise((res) => w.on('exit', res));
        assert.match(status(dir, one), /^tests queue: 0 waiting/m, `${name}'s child kept its ticket locked (${ahead})`);
    }
    go(dir, 'a');
    assert.equal(await a.done, 0);
});

test('a ticket that cannot be written leaves no temporary file behind', opts, () => {
    const dir = freshDir();
    // No file may grow past 0 bytes, as on a full disk; with XFSZ ignored the write fails instead of killing.
    const r = spawnSync('bash', ['-c', `trap '' XFSZ; ulimit -f 0; exec bash '${SCRIPT}' echo ran`], { env: env(dir), encoding: 'utf8', cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, 'ran\n');
    assert.deepEqual(readdirSync(join(dir, 'slots')).filter((f) => f.includes('.join.')), []);
});

test('--hold waiters behind the head do not rescan the queue at the head\'s rate, and still see stdin close', opts, async () => {
    const dir = freshDir();
    // A flock that records who called it and how, then runs the real one.
    const bin = join(dir, 'bin'); mkdirSync(bin);
    const real = spawnSync('bash', ['-c', 'type -P flock'], { encoding: 'utf8' }).stdout.trim();
    const log = join(dir, 'flock.log');
    writeFileSync(join(bin, 'flock'), `#!/bin/sh\necho "$PPID $*" >> '${log}'\nexec '${real}' "$@"\n`, { mode: 0o755 });
    const one = { HEAVY_SLOT_BROWSER_COUNT: '1', HEAVY_SLOT_POLL: '30', PATH: `${bin}:${process.env.PATH}` };
    const ws = [];
    for (const name of ['h', 'b', 'c', 'd']) {
        const w = hold(dir, 'browser', name, one);
        await until(`${name} ready`, () => (name === 'h' ? w.out !== '' : new RegExp(`${name} waits`).test(w.err)));
        ws.push(w);
    }
    const [h, b, c, d] = ws;
    // Each look at a ticket ahead is one "flock -n 7" from the waiter's own shell.
    const looks = () => readFileSync(log, 'utf8').split('\n').filter((l) => l === `${d.pid} -n 7`).length;
    const before_ = looks();
    await pause(4000);
    assert.ok(looks() - before_ <= 6, `${looks() - before_} looks at tickets in 4 s`);
    d.stdin.end();
    await until('d sees stdin close', () => d.exitCode !== null, 20000);
    assert.equal(d.exitCode, 75);
    for (const w of [c, b]) { w.stdin.end(); assert.equal(await w.done, 75); }
    h.stdin.end();
    assert.equal(await h.done, 0);
});

// The memory-capped scope. The tests that make one need a user bus, and skip without it.
const scopeOpts = { ...opts, skip: canScope ? false : 'no user bus that can make a scope' };
const run = (dir, args, extra = {}, more = {}) => spawnSync('bash', [SCRIPT, ...args], { env: env(dir, extra), encoding: 'utf8', cwd: dir, ...more });
// The v2 line only: a host may list v1 hierarchies such as net_cls as well.
const CGROUP = "grep ^0:: /proc/self/cgroup";
const ownCgroup = () => readFileSync('/proc/self/cgroup', 'utf8').match(/^0::.*\n/m)[0];
const SCOPED = /\/heavy-(tests|browser)-\d+-\d+\.scope$/m;

test('the command runs in its own capped scope, with status, stdin, arguments and --out unchanged', scopeOpts, () => {
    const dir = freshDir();
    const script = `${CGROUP}; cat "/sys/fs/cgroup$(${CGROUP} | cut -d: -f3)/memory.max"; cat; echo "$1"; [ -e /proc/$$/fd/9 ] && echo fd9; exit 7`;
    const r = run(dir, ['bash', '-c', script, 'x', '$HOME ${USER} $$'], { HEAVY_SLOT_MEM_CAP: '512M' }, { input: 'from stdin\n' });
    assert.equal(r.status, 7, r.stderr);
    assert.match(r.stdout, SCOPED);
    assert.deepEqual(r.stdout.split('\n').slice(1), [String(512 * 1024 * 1024), 'from stdin', '$HOME ${USER} $$', '']);
    assert.equal(r.stderr, '');
    const o = run(dir, ['--out', 'o.txt', 'bash', '-c', `${CGROUP}; echo err >&2`]);
    assert.equal(o.status, 0, o.stderr);
    assert.equal(o.stdout + o.stderr, '');
    assert.match(readFileSync(join(dir, 'o.txt'), 'utf8'), SCOPED);
    assert.match(readFileSync(join(dir, 'o.txt'), 'utf8'), /^err$/m);
    assert.equal(run(dir, ['no-such-command-here']).status, 127);
});

test('a skipped queue still gets the scope; cap off and a nested call make no new one', scopeOpts, () => {
    const dir = freshDir();
    const skip = run(dir, ['bash', '-c', CGROUP], { HEAVY_SLOT_SKIP: '1' });
    assert.equal(skip.status, 0, skip.stderr);
    assert.match(skip.stdout, SCOPED);
    const off = run(dir, ['bash', '-c', CGROUP], { HEAVY_SLOT_MEM_CAP: 'off' });
    assert.equal(off.stdout, ownCgroup(), off.stderr);
    const nested = run(dir, ['bash', '-c', `${CGROUP}; bash '${SCRIPT}' --pool browser bash -c '${CGROUP}'`]);
    assert.equal(nested.status, 0, nested.stderr);
    const [outer, inner] = nested.stdout.trim().split('\n');
    assert.match(outer, SCOPED);
    assert.equal(inner, outer);
});

test('exit 137 in a scope names the cap; a process left running is not stopped', scopeOpts, async () => {
    const dir = freshDir();
    const k = run(dir, ['bash', '-c', 'kill -9 $$']);
    assert.equal(k.status, 137);
    assert.match(k.stderr, /^heavy-slot: bash was killed \(exit 137\).*8G \(HEAVY_SLOT_MEM_CAP\)$/m);
    const left = run(dir, ['bash', '-c', 'sleep 30 >/dev/null 2>&1 & echo $!']);
    assert.equal(left.status, 0, left.stderr);
    const pid = Number(left.stdout);
    await pause(500);
    assert.doesNotThrow(() => process.kill(pid, 0), 'the background process was stopped with the scope');
    process.kill(pid, 'SIGKILL');
});

test('with no bus, or a scope that cannot be made, the command runs directly and once', opts, () => {
    const dir = freshDir();
    const here = ownCgroup();
    const noBus = run(dir, ['bash', '-c', CGROUP], { XDG_RUNTIME_DIR: dir, HEAVY_SLOT_MEM_CAP: '8G' });
    assert.equal(noBus.status, 0, noBus.stderr);
    assert.equal(noBus.stdout, here);
    assert.equal(noBus.stderr, '');
    // A socket for a bus and a systemd-run that always fails, noting each call.
    const bin = join(dir, 'bin'); mkdirSync(bin);
    writeFileSync(join(bin, 'systemd-run'), `#!/bin/sh\necho "$*" >> '${dir}/calls'\nexit 1\n`, { mode: 0o755 });
    const sock = spawnSync('python3', ['-c', 'import socket,sys; socket.socket(socket.AF_UNIX).bind(sys.argv[1])', 'bus'], { cwd: dir });
    assert.equal(sock.status, 0);
    const failed = run(dir, ['bash', '-c', `echo ran >> marks; ${CGROUP}; exit 3`], { XDG_RUNTIME_DIR: dir, HEAVY_SLOT_MEM_CAP: '8G', PATH: `${bin}:${process.env.PATH}` });
    assert.equal(failed.status, 3, failed.stderr);
    assert.equal(failed.stdout, here);
    assert.equal(readFileSync(join(dir, 'marks'), 'utf8'), 'ran\n');
    assert.match(failed.stderr, /without one/);
    for (const call of readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n')) assert.match(call, / -- true$/);
});

test('a give-up drops its ticket, is logged with its pool, and --status counts it', opts, async () => {
    const dir = freshDir();
    const one = { HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_BROWSER_COUNT: '1' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    const q = start(dir, ['--label', 'quick', 'echo', 'ran'], { ...one, HEAVY_SLOT_MAX_WAIT: '2' });
    await until('quick waits', () => /quick waits/.test(q.err));
    const w = start(dir, job(dir, 'w'), one);
    await until('w waits behind quick', () => /w waits.*1 ahead of it/.test(w.err));
    assert.equal(await q.done, 0);
    assert.equal(q.out, 'ran\n');
    assert.equal(tickets(dir).length, 1, 'only w is still queued');
    const log = readFileSync(join(dir, 'slots', 'give-up.log'), 'utf8');
    assert.match(log, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d tests gave up after 2 s: quick, pid \d+, \S+\n$/);
    const st = status(dir, one);
    assert.match(st, /^tests queue: 1 waiting, 1 give-up logged \(last \d{4}-\d\d-\d\dT[\d:]+\)$/m, st);
    assert.match(st, /^tests waiter 1: w, pid \d+/m);
    assert.match(st, /^browser queue: 0 waiting, 0 give-ups logged$/m);
    // A browser give-up lands in the same log under its own pool.
    const h = hold(dir, 'browser', 'h', one);
    await until('h holds', () => h.out !== '');
    const bq = start(dir, ['--pool', 'browser', '--label', 'bq', 'true'], { ...one, HEAVY_SLOT_BROWSER_MAX_WAIT: '1' });
    assert.equal(await bq.done, 0);
    assert.match(status(dir, one), /^browser queue: 0 waiting, 1 give-up logged/m);
    assert.match(readFileSync(join(dir, 'slots', 'give-up.log'), 'utf8'), / browser gave up after 1 s: bq, pid /);
    h.stdin.end();
    await h.done;
    // w is now the head: it takes the slot as soon as a frees it.
    go(dir, 'a');
    await until('w runs', () => on(dir, 'w'), 20000);
    go(dir, 'w');
    assert.equal(await w.done, 0);
    assert.equal(await a.done, 0);
    assert.deepEqual(tickets(dir), []);
});

// Memory: the head takes a slot only when the fixture files allow it.
test('low memory waits, holds no slot, and starts when memory frees; the lines say so', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 2.5 });
    const extra = { ...mem.env, HEAVY_SLOT_REPEAT: '1', HEAVY_SLOT_BROWSER_MEM_NEED: '3' };
    const a = start(dir, ['--mem-need', '8', ...job(dir, 'a')], extra);
    await until('a waits and repeats', () => /a still waits for memory/.test(a.err));
    assert.match(a.err, /^heavy-slot: a waits for memory before taking a tests slot: 2\.5 GB free, 8 GB needed /m);
    assert.match(a.err, /a still waits for memory: 2\.5 GB free, 8 GB needed \(/);
    assert.doesNotMatch(a.err, /held by/);
    // One behind it says memory too.
    const b = start(dir, ['--mem-need', '8', '--label', 'b', 'true'], extra);
    await until('b waits', () => /b waits/.test(b.err));
    assert.match(b.err, /b waits for memory .*2\.5 GB free, 8 GB needed/);
    const st = status(dir, extra);
    assert.match(st, /^tests slot 1 free$/m);
    assert.match(st, /^tests slot 2 free$/m);
    assert.match(st, /^memory: 2\.5 GB free, tests head needs 8 GB, browser needs 3 GB, pressure 0; could start now: tests no \(2\.5 GB free, 8 GB needed\), browser no \(2\.5 GB free, 3 GB needed\)$/m);
    assert.equal(on(dir, 'a'), false);
    mem.set({ gb: 40 });
    await until('a runs', () => on(dir, 'a'));
    assert.match(a.err, /a starts after \d+ s/);
    assert.equal(await b.done, 0);
    assert.match(status(dir, extra), /could start now: tests yes, browser yes$/m);
    go(dir, 'a');
    assert.equal(await a.done, 0);
});

test('high pressure waits; the limit, the pool needs and off are honoured', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 40, full: 35.2 });
    const a = start(dir, job(dir, 'a'), { ...mem.env, ...FIXED });
    await until('a waits', () => /a waits for memory .*pressure 35, limit 10/.test(a.err));
    assert.equal(on(dir, 'a'), false);
    mem.set({ gb: 40, full: 9.9 });
    await until('a runs', () => on(dir, 'a'));
    go(dir, 'a');
    assert.equal(await a.done, 0);
    const short = { ...mem.env, ...FIXED, HEAVY_SLOT_MAX_WAIT: '1', HEAVY_SLOT_BROWSER_MAX_WAIT: '1' };
    const said = (args, extra = {}) => spawnSync('bash', [SCRIPT, ...args, 'echo', 'ran'], { env: env(dir, { ...short, ...extra }), encoding: 'utf8', cwd: dir }).stderr;
    const browser = ['--pool', 'browser'];
    mem.set({ gb: 4 });
    assert.equal(said(browser), '', 'browser needs 3');
    // 5 s, not 1: whole-second clocks can tick over before the first memory check, and it then starts with no message
    assert.match(said(browser, { HEAVY_SLOT_BROWSER_MEM_NEED: '5', HEAVY_SLOT_BROWSER_MAX_WAIT: '5' }), /4\.0 GB free, 5 GB needed/);
    assert.equal(said([], { HEAVY_SLOT_MEM_NEED: '4' }), '');
    mem.set({ gb: 1, full: 80 });
    assert.equal(said([], { HEAVY_SLOT_MEM_NEED: 'off' }), '');
    assert.equal(said(browser, { HEAVY_SLOT_BROWSER_MEM_NEED: 'off' }), '');
    mem.set({ gb: 40, full: 30 });
    assert.equal(said([], { HEAVY_SLOT_MEM_PRESSURE: '50' }), '');
});

test('missing or unreadable memory files do not hold anything up', opts, () => {
    const dir = freshDir();
    const none = { HEAVY_SLOT_MEMINFO: join(dir, 'no-meminfo'), HEAVY_SLOT_PRESSURE: dir, HEAVY_SLOT_MAX_WAIT: '2' };
    const r = spawnSync('bash', [SCRIPT, 'echo', 'ran'], { env: env(dir, none), encoding: 'utf8', cwd: dir });
    assert.equal(r.stdout, 'ran\n');
    assert.equal(r.stderr, '');
    assert.match(status(dir, none), /^memory: \? GB free, .*pressure \?; could start now: tests yes, browser yes$/m);
});

test('a second run of a pool waits out the gap unless there is memory for both', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 12 });
    const extra = { ...mem.env, ...FIXED, HEAVY_SLOT_MEM_GAP: '600' };
    const a = start(dir, job(dir, 'a'), extra);
    await until('a runs', () => on(dir, 'a'));
    const b = start(dir, job(dir, 'b'), extra);
    await until('b waits', () => /b waits for memory .*another tests run started under 600 s ago; 12\.0 GB free, 16 GB needed/.test(b.err));
    // The other pool is not held back.
    const c = start(dir, ['--pool', 'browser', 'true'], extra);
    assert.equal(await c.done, 0);
    assert.equal(c.err, '');
    await pause(1000);
    assert.equal(on(dir, 'b'), false);
    mem.set({ gb: 16 });
    await until('b runs with twice the need free', () => on(dir, 'b'));
    go(dir, 'a'); go(dir, 'b');
    assert.equal(await a.done, 0);
    assert.equal(await b.done, 0);
    // A finished run, however recent, holds nothing back.
    mem.set({ gb: 12 });
    const d = start(dir, job(dir, 'd'), extra);
    await until('d runs', () => on(dir, 'd'));
    assert.equal(d.err, '');
    // Nor does a gap of 0, and a short gap passes while d is still held.
    const e = start(dir, ['true'], { ...mem.env, ...FIXED, HEAVY_SLOT_MEM_GAP: '0' });
    assert.equal(await e.done, 0);
    assert.equal(e.err, '');
    const f = start(dir, ['true'], { ...mem.env, ...FIXED, HEAVY_SLOT_MEM_GAP: '3' });
    assert.equal(await f.done, 0, f.err);
    assert.doesNotMatch(f.err, /anyway/);
    go(dir, 'd');
    assert.equal(await d.done, 0);
});

test('after the max wait a run short of memory takes a free slot, with no give-up', opts, () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 1 });
    const r = spawnSync('bash', [SCRIPT, '--label', 'late', 'bash', '-c', 'echo $HEAVY_SLOT_HELD'], { env: env(dir, { ...mem.env, HEAVY_SLOT_MAX_WAIT: '2' }), encoding: 'utf8', cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '1\n');
    assert.match(r.stderr, /late starts after \d+ s/);
    assert.doesNotMatch(r.stderr, /anyway|No such file/);
    assert.match(status(dir), /^tests queue: 0 waiting, 0 give-ups logged/m);
});

test('two waiters short of memory never run together on one slot, however long memory stays low', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 1 });
    const extra = { ...mem.env, HEAVY_SLOT_COUNT: '1', HEAVY_SLOT_MAX_WAIT: '4' };
    const run = (name) => start(dir, ['--label', name, 'bash', '-c',
        'mkdir running || exit 9; echo "$HEAVY_SLOT_HELD"; sleep 1; rmdir running'], extra);
    const a = run('a');
    await until('a waits', () => /a waits for memory/.test(a.err));
    const b = run('b');
    for (const p of [a, b]) {
        assert.equal(await p.done, 0, `${p.err}${p.out}`);
        assert.equal(p.out, '1\n', p.err);
        assert.doesNotMatch(p.err, /anyway|No such file/);
    }
});

test('a run short of memory goes without a slot only when every slot is held at twice the max wait', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir);
    const one = { ...mem.env, HEAVY_SLOT_COUNT: '1' };
    const a = start(dir, job(dir, 'a'), one);
    await until('a runs', () => on(dir, 'a'));
    mem.set({ gb: 1 });
    const t0 = Date.now();
    const late = start(dir, ['--label', 'late', 'bash', '-c', 'echo $HEAVY_SLOT_HELD'], { ...one, ...FIXED, HEAVY_SLOT_MAX_WAIT: '2' });
    assert.equal(await late.done, 0, late.err);
    assert.ok(Date.now() - t0 >= 3000, `gave up too soon: ${Date.now() - t0} ms\n${late.err}`);
    assert.equal(late.out, 'gave-up\n');
    assert.match(late.err, /no tests slot after 4 s \(waiting for memory: 1\.0 GB free, 8 GB needed\); running late anyway/);
    assert.match(readFileSync(join(dir, 'slots', 'give-up.log'), 'utf8'), /^\d{4}-\d\d-\d\dT[\d:]+ tests gave up after 4 s waiting for memory \(1\.0 GB free, 8 GB needed\): late, pid \d+, /);
    assert.match(status(dir), /^tests queue: 0 waiting, 1 give-up logged/m);
    go(dir, 'a');
    await a.done;
});

test('each run started within the gap raises what the next one needs', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 7 });
    const extra = { ...mem.env, ...FIXED, HEAVY_SLOT_MEM_GAP: '600' };
    const a = hold(dir, 'browser', 'a', extra);
    await until('a holds', () => a.out !== '');
    const b = hold(dir, 'browser', 'b', extra);
    await until('b holds: 6 GB needed', () => b.out !== '');
    const c = hold(dir, 'browser', 'c', extra);
    await until('c waits', () => /c waits for memory .*2 browser runs started under 600 s ago; 7\.0 GB free, 9 GB needed/.test(c.err));
    assert.equal(c.out, '');
    mem.set({ gb: 9 });
    await until('c holds', () => c.out !== '');
    for (const p of [a, b, c]) p.stdin.end();
    for (const p of [a, b, c]) assert.equal(await p.done, 0, p.err);
});

test('a need of 0 is off, and a need above the machine\'s memory is cut with one line', opts, () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 1 });
    const said = (extra) => spawnSync('bash', [SCRIPT, 'echo', 'ran'], { env: env(dir, { ...extra, HEAVY_SLOT_MAX_WAIT: '2' }), encoding: 'utf8', cwd: dir }).stderr;
    assert.equal(said({ ...mem.env, HEAVY_SLOT_MEM_NEED: '0' }), '');
    // The fixture's MemTotal is 2000000000 kB, so three quarters of it is 1430 GB.
    mem.set({ gb: 1500 });
    const err = said({ ...mem.env, HEAVY_SLOT_MEM_NEED: '5000' });
    assert.match(err, /^heavy-slot: the tests memory need of 5000 GB is more than this machine's 1907\.3 GB; using 1430 GB\n$/);
});

test('SKIP and nested calls ignore memory; --hold gives up on stdin close while waiting for it', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 1 });
    for (const extra of [{ HEAVY_SLOT_SKIP: '1' }, { HEAVY_SLOT_HELD: '1' }, { HEAVY_SLOT_HELD: 'gave-up' }]) {
        const p = start(dir, ['echo', 'ran'], { ...mem.env, ...extra });
        assert.equal(await p.done, 0);
        assert.equal(p.out, 'ran\n');
        assert.doesNotMatch(p.err, /memory/);
    }
    const w = hold(dir, 'browser', 'w', mem.env);
    await until('w waits', () => /w waits for memory/.test(w.err));
    w.stdin.end();
    assert.equal(await w.done, 75);
    assert.equal(w.out, '');
    assert.match(w.err, /w gave up: its caller closed stdin/);
    assert.match(status(dir, mem.env), /^browser slot 1 free$/m);
});

// ---- Needs by command, the gap across needs and pools, and the browser hold ----

test('a tests run\'s need: HEAVY_SLOT_MEM_NEED, then --mem-need, then a figure by command', opts, async () => {
    const N = needs();
    assert.ok(N.small < N.unknown && N.unknown < N.full, JSON.stringify(N));
    const suiteGlob = Array.from({ length: 20 }, (_, i) => `t${i}.test.mjs`);
    const files = freshDir();
    mkdirSync(join(files, 'test'));
    const script = (name, text) => { writeFileSync(join(files, name), text); return join(files, name); };
    const cases = [
        [['bin/test-js'], N.js],
        [['bin/test-js', '-j', '4'], N.js],
        [['bin/test-js', 'test/js/x.test.mjs'], N.small],
        [['env', 'X=1', 'bin/rails', 'test'], N.rails],
        [['RBENV_VERSION=2.7.8', 'bin/rails', 'test', '--seed', '1'], N.rails],
        [['bin/rails', 'test', '-n', 'test_x'], N.rails],
        [['bin/rails', 'test', 'test/a_test.rb'], N.small],
        [['bin/rails', 'test', 'a_test.rb:12'], N.small],
        [['bin/test-js', '-j', '2', 'x.test.mjs'], N.small],
        [['bash', 'tools/run-ink-routes.sh', 'm02'], N.small],
        [['tools/pre-pr.sh', '--quick'], N.small],
        [['tools/pre-pr.sh'], N.full],
        // A folder, a pattern, VAR=path or a whole glob filled in by the shell is the full suite.
        [['bin/rails', 'test', join(files, 'test')], N.rails],
        [['bin/rails', 'test', 'TEST=test/x'], N.rails],
        [['bin/test-js', 'test/js/*.test.mjs'], N.js],
        [['bin/test-js', ...suiteGlob], N.js],
        [['bin/test-js', ...suiteGlob.slice(1)], N.small],
        // Shell text and scripts are read for the known commands; the largest counts.
        [['timeout', '-k', '5', '600', 'bin/test-js'], N.js],
        [['timeout', '600', 'bash', 'tools/pre-pr.sh', '--quick'], N.small],
        [['bash', '-c', 'cd /x && X=1 bash tools/pre-pr.sh --quick > /tmp/out 2>&1; echo $?'], N.small],
        [['bash', '-c', 'cd /x && bin/test-js > /tmp/out 2>&1'], N.js],
        [['bash', '-lc', "bin/test-js 'test/js/x.test.mjs' | tail -5"], N.small],
        [['bash', '-c', 'tools/run-ink-routes.sh m02 && bin/rails test'], N.rails],
        // Input from a file or another command names no file; brackets and backquotes hold commands.
        [['bash', '-c', 'bin/test-js </dev/null'], N.js],
        [['bash', '-c', 'bin/rails test </dev/null >o 2>&1'], N.rails],
        [['bash', '-c', 'bin/test-js $(cat tmp/list)'], N.js],
        [['bash', '-c', 'out=$(bin/rails test)'], N.rails],
        [['bash', '-c', 'out=`bin/rails test`; echo "$out"'], N.rails],
        // Other ways to start a suite, whatever options the word in front takes.
        [['bundle', 'exec', 'rails', 'test'], N.rails],
        [['bundle', 'exec', 'rake', 'test'], N.rails],
        [['bin/rails', 't'], N.rails],
        [['bin/rails', 'test:all'], N.rails],
        [['bin/rails', 't', 'test/a_test.rb'], N.small],
        [['nice', '-n', '10', 'bin/test-js'], N.js],
        [['/usr/bin/env', '-u', 'X', 'bin/rails', 'test'], N.rails],
        [['timeout', '--signal', 'KILL', '600', 'bin/rails', 'test'], N.rails],
        [['nice', '-n', '10', 'bash', '-c', 'bin/test-js'], N.js],
        [['bundle', 'exec', 'rubocop'], N.unknown],
        [['rake'], N.rails],
        [['ruby', 'bin/rails', 'test'], N.rails],
        [['bash', '-c', 'eval "bin/test-js"'], N.js],
        [['bash', '-c', 'bin/rails \\\n  test'], N.rails],
        // Shell text is read in full, whatever name it ends in.
        [['bash', '-c', 'bin/test-js && tools/run-ink-routes.sh'], N.js],
        [['timeout', '600', 'bash', '-c', 'bin/rails test && bash tools/run-ink-routes.sh'], N.rails],
        [['bash', '-c', 'tools/pre-pr.sh --quick && ls tools/pre-pr.sh'], N.small],
        [['bash', '-c', 'node x.mjs'], N.unknown],
        [['bash', script('full.sh', '#!/bin/bash\n# quick\nfor n in 1 2; do bin/rails test; done\n')], N.rails],
        [['bash', script('quick.sh', '# bin/test-js is not run\ntools/pre-pr.sh --quick\n')], N.small],
        [['bash', script('other.sh', 'node x.mjs\n')], N.unknown],
        [['bin/rails', 'runner', 'x'], N.unknown],
        [['make', 'all'], N.unknown],
        [['--hold'], N.full],
        [['--mem-need', '97', 'bin/test-js'], 97],
        [['--mem-need', 'js-suite', 'true'], N.js],
        [['--mem-need', 'rails-suite', 'true'], N.rails],
        [['--mem-need', '97', 'true'], 98, { HEAVY_SLOT_MEM_NEED: '98' }],
        ...['1.5', '010', '-3', '99999'].map((v) => [['--mem-need', '97', 'true'], 97, { HEAVY_SLOT_MEM_NEED: v }]),
    ];
    // Each in its own folder with 1 GB free, so its first line names its need; the command never runs.
    const ps = cases.map(([args, , extra = {}]) => {
        const dir = freshDir();
        const p = start(dir, ['--label', 'n', ...args], { ...memoryFixture(dir, { gb: 1 }).env, ...extra });
        return p;
    });
    try {
        for (const [i, p] of ps.entries()) {
            await until(`${cases[i][0].join(' ')} waits`, () => /GB needed/.test(p.err));
            assert.match(p.err, new RegExp(`1\\.0 GB free, ${cases[i][1]} GB needed`), `${cases[i][0].join(' ')}\n${p.err}`);
            // A value that is not used says so.
            const v = cases[i][2]?.HEAVY_SLOT_MEM_NEED;
            const bad = `heavy-slot: HEAVY_SLOT_MEM_NEED=${v} is not a whole number of GB (1 to 9999) or off; using 97\n`;
            assert.equal(p.err.includes(bad), v !== undefined && v !== '98', p.err);
        }
    } finally {
        for (const p of ps) p.kill('SIGKILL');
    }
    const dir = freshDir();
    for (const args of [['--mem-need'], ['--mem-need', '0', 'true'], ['--mem-need', 'x', 'true'], ['--mem-need', '1.5', 'true'], ['--mem-need', 'browser', 'true']]) {
        assert.equal(spawnSync('bash', [SCRIPT, ...args], { env: env(dir) }).status, 2, args.join(' '));
    }
});

test('a small run started just after a large one leaves the large one its room, in either pool', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 7 });
    const extra = { ...mem.env, HEAVY_SLOT_MEM_GAP: '600', HEAVY_SLOT_BROWSER_MEM_NEED: '2' };
    const a = start(dir, ['--mem-need', '6', ...job(dir, 'a')], extra);
    await until('a runs', () => on(dir, 'a'));
    const b = start(dir, ['--mem-need', '2', ...job(dir, 'b')], extra);
    await until('b waits', () => /b waits for memory .*another tests run started under 600 s ago; 7\.0 GB free, 8 GB needed/.test(b.err));
    const c = start(dir, ['--pool', 'browser', ...job(dir, 'c')], extra);
    await until('c waits', () => /c waits for memory .*a tests run started under 600 s ago; 7\.0 GB free, 8 GB needed/.test(c.err));
    await pause(1000);
    assert.equal(on(dir, 'b') || on(dir, 'c'), false);
    // Room for one of them: whichever starts first raises what the other needs.
    mem.set({ gb: 8 });
    await until('b or c runs', () => on(dir, 'b') || on(dir, 'c'));
    await pause(1500);
    assert.equal(on(dir, 'b') && on(dir, 'c'), false, 'both started on room for one');
    mem.set({ gb: 10 });
    await until('both run', () => on(dir, 'b') && on(dir, 'c'));
    for (const name of ['a', 'b', 'c']) go(dir, name);
    for (const p of [a, b, c]) assert.equal(await p.done, 0, p.err);
});

test('a tests run and a browser that look at memory together do not both start on room for one', opts, async () => {
    const trials = Array.from({ length: 8 }, () => {
        const dir = freshDir();
        const extra = { ...memoryFixture(dir, { gb: 6 }).env, HEAVY_SLOT_MEM_GAP: '600', HEAVY_SLOT_BROWSER_MEM_NEED: '3' };
        const t = start(dir, ['--mem-need', '5', ...job(dir, 't')], extra);
        const b = start(dir, ['--pool', 'browser', ...job(dir, 'b')], extra);
        return { dir, extra, t, b };
    });
    for (const { dir } of trials) await until('one runs', () => on(dir, 't') || on(dir, 'b'));
    await pause(1500);
    const both = trials.filter(({ dir }) => on(dir, 't') && on(dir, 'b')).length;
    for (const { dir, t, b } of trials) { t.kill('SIGKILL'); b.kill('SIGKILL'); go(dir, 't'); go(dir, 'b'); }
    assert.equal(both, 0, `both started in ${both} of ${trials.length}`);
});

test('a slot file from an older copy counts as a full suite, and only for the gap', opts, async () => {
    const dir = freshDir();
    const N = needs();
    // Room for the new run's 2 GB, not for that and the older copy's guessed need.
    const mem = memoryFixture(dir, { gb: N.full + 1 });
    const extra = { ...mem.env, HEAVY_SLOT_MEM_GAP: '3' };
    const old = spawn('bash', [OLD_SCRIPT, ...job(dir, 'old')], { env: env(dir, extra), cwd: dir });
    started.push(old);
    const oldDone = new Promise((res) => old.on('close', res));
    await until('old runs', () => on(dir, 'old'));
    const t0 = Date.now();
    const w = start(dir, ['--mem-need', '2', ...job(dir, 'w')], extra);
    await until('w waits', () => /w waits/.test(w.err));
    assert.match(w.err, new RegExp(`another tests run started under 3 s ago; ${N.full + 1}\\.0 GB free, ${N.full + 2} GB needed`));
    // Memory stays as it is: the older copy's run stops nobody once its start is GAP seconds old.
    await until('w runs', () => on(dir, 'w'), 20000);
    assert.ok(Date.now() - t0 < 25000, `${Date.now() - t0} ms`);
    // Each copy's --status shows the other's slot as before (old copies read two lines).
    const oldStatus = spawnSync('bash', [OLD_SCRIPT, '--status'], { env: env(dir, extra), encoding: 'utf8', cwd: dir }).stdout;
    assert.match(oldStatus, /^tests slot \d held by w, pid \d+, .*, held \d+ s$/m, oldStatus);
    assert.match(status(dir, extra), /^tests slot \d held by old, pid \d+, .*, held \d+ s$/m);
    go(dir, 'old'); go(dir, 'w');
    assert.equal(await oldDone, 0);
    assert.equal(await w.done, 0, w.err);
});

// A tests head that waits for memory: a --hold, so that closing stdin makes it give up.
const HOLD_ENV = (mem, more = {}) => ({ ...mem.env, HEAVY_SLOT_BROWSER_HOLD_AFTER: '3', HEAVY_SLOT_BROWSER_MEM_NEED: '2', HEAVY_SLOT_STALE: '3', ...more });
const starvedHead = (dir, e) => start(dir, ['--mem-need', '8', '--label', 't', '--hold'], e);
const HELD_LINE = /^browser starts held back for t, pid \d+, .*, for \d+ s: a tests run short of memory for \d+ s$/m;
// The pattern tools/playtest/lib/session-wait.sh looks for.
const SESSION_WAIT = /heavy-slot: .* waits (for one of|for memory before taking)/;

test('a tests head short of memory past the hold time holds new browsers back until it starts', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 3 });
    const e = HOLD_ENV(mem);
    const t = starvedHead(dir, e);
    await until('t waits', () => /t waits for memory/.test(t.err));
    // Not yet: short for under the hold time.
    const b0 = start(dir, ['--pool', 'browser', '--label', 'b0', 'true'], e);
    assert.equal(await b0.done, 0);
    assert.equal(b0.err, '');
    await until('the hold shows', () => HELD_LINE.test(status(dir, e)), 30000);
    const st = status(dir, e);
    assert.match(st, /^tests waiter 1: t, pid \d+, .*, needs 8 GB, holding new browsers back for \d+ s$/m, st);
    assert.match(st, /could start now: tests no \(3\.0 GB free, 8 GB needed\), browser no \(new browsers held back for t\)$/m, st);
    const b = start(dir, ['--pool', 'browser', ...job(dir, 'b')], e);
    await until('b waits', () => /b waits/.test(b.err));
    assert.match(b.err, SESSION_WAIT);
    assert.match(b.err, /b waits for memory before taking a browser slot: new browsers held back for t \(pid \d+\), a tests run short of memory for \d+ s /);
    await pause(1500);
    assert.equal(on(dir, 'b'), false);
    // Running browsers are never touched; once t starts, b goes.
    mem.set({ gb: 40 });
    await until('t starts', () => t.out === 'held tests slot 1\n');
    await until('b runs', () => on(dir, 'b'));
    assert.doesNotMatch(status(dir, e), /held back/);
    go(dir, 'b');
    assert.equal(await b.done, 0, b.err);
    t.stdin.end();
    assert.equal(await t.done, 0);
});

test('the hold stays while memory is back but the head still waits for the gap or a slot', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 4 });
    const e = HOLD_ENV(mem, { HEAVY_SLOT_COUNT: '1' });
    // The only slot is held, and its run started within the gap: the head needs 8 + 1, a browser 2 + 1.
    const a = start(dir, ['--mem-need', '1', ...job(dir, 'a')], { ...e, HEAVY_SLOT_MEM_GAP: '0' });
    await until('a runs', () => on(dir, 'a'));
    const t = start(dir, ['--mem-need', '8', '--label', 't', '--hold'], { ...e, HEAVY_SLOT_MEM_GAP: '600' });
    await until('the hold shows', () => HELD_LINE.test(status(dir, e)), 30000);
    const b = start(dir, ['--pool', 'browser', ...job(dir, 'b')], { ...e, HEAVY_SLOT_MEM_GAP: '600' });
    await until('b is held', () => /held back for t/.test(b.err));
    mem.set({ gb: 8 });   // enough for t alone, not with the gap
    await pause(2000);
    assert.equal(on(dir, 'b'), false, 'a browser passed the head at the gap');
    mem.set({ gb: 40 });  // enough for all: only the slot is missing
    await pause(2000);
    assert.equal(on(dir, 'b'), false, 'a browser passed the head at the slot');
    assert.match(status(dir, e), HELD_LINE);
    go(dir, 'a');
    await until('t takes the slot', () => t.out !== '');
    await until('b runs', () => on(dir, 'b'));
    go(dir, 'b');
    t.stdin.end();
    assert.deepEqual([await a.done, await b.done, await t.done], [0, 0, 0]);
});

test('time waiting for a slot does not count towards the hold', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 40 });
    const e = HOLD_ENV(mem, { HEAVY_SLOT_COUNT: '1' });
    const a = start(dir, ['--mem-need', '8', ...job(dir, 'a')], e);
    await until('a runs', () => on(dir, 'a'));
    const t = starvedHead(dir, e);
    await until('t waits for the slot', () => /t waits for one of 1 tests slots/.test(t.err));
    await pause(5000);
    assert.doesNotMatch(status(dir, e), /held back|holding/);
    const b = start(dir, ['--pool', 'browser', '--label', 'b', 'true'], e);
    assert.equal(await b.done, 0);
    assert.equal(b.err, '');
    go(dir, 'a');
    await until('t takes the slot', () => t.out !== '');
    t.stdin.end();
    assert.equal(await t.done, 0);
    assert.equal(await a.done, 0);
});

for (const how of ['gives up', 'is killed with -9', 'is stopped']) {
    test(`the hold lifts at once when the tests head ${how}`, opts, async () => {
        const dir = freshDir();
        const mem = memoryFixture(dir, { gb: 3 });
        const e = HOLD_ENV(mem);
        const t = starvedHead(dir, e);
        await until('the hold shows', () => HELD_LINE.test(status(dir, e)), 30000);
        const b = start(dir, ['--pool', 'browser', ...job(dir, 'b')], e);
        await until('b is held', () => /b waits for memory .*held back for t/.test(b.err));
        if (how === 'gives up') t.stdin.end();
        else if (how === 'is killed with -9') t.kill('SIGKILL');
        else t.kill('SIGSTOP');
        // A stopped head is let go once its ticket is stale (3 s here).
        await until('b runs', () => on(dir, 'b'), how === 'is stopped' ? 8000 : 3000);
        go(dir, 'b');
        assert.equal(await b.done, 0, b.err);
        if (how === 'is stopped') { t.kill('SIGCONT'); t.stdin.end(); }
        await t.done;
    });
}

test('a held browser still goes at its own max wait, and a browser inside any tests run ignores the hold', opts, async () => {
    const dir = freshDir();
    const mem = memoryFixture(dir, { gb: 3 });
    const e = HOLD_ENV(mem);
    const t = starvedHead(dir, e);
    await until('the hold shows', () => HELD_LINE.test(status(dir, e)), 30000);
    for (const held of ['1', 'gave-up', 'none']) {
        const p = start(dir, ['--pool', 'browser', '--label', 'in', 'echo', 'ran'], { ...e, HEAVY_SLOT_HELD: held });
        assert.equal(await p.done, 0);
        assert.equal(p.out, 'ran\n');
        assert.equal(p.err, '', `HEAVY_SLOT_HELD=${held}`);
    }
    const t0 = Date.now();
    const late = start(dir, ['--pool', 'browser', '--label', 'late', 'true'], { ...e, HEAVY_SLOT_BROWSER_MAX_WAIT: '3' });
    assert.equal(await late.done, 0);
    // The script counts bash's whole SECONDS, so three of them can pass in just over 2 s.
    assert.ok(Date.now() - t0 >= 1900 && Date.now() - t0 < 25000, `${Date.now() - t0} ms`);
    assert.match(late.err, /late starts after \d+ s/);
    assert.doesNotMatch(late.err, /anyway/);
    assert.match(status(dir, e), HELD_LINE, 't still holds new browsers back');
    // An older copy knows nothing of the hold and is not stopped by it.
    const old = spawnSync('bash', [OLD_SCRIPT, '--pool', 'browser', 'echo', 'ran'], { env: env(dir, e), encoding: 'utf8', cwd: dir, timeout: 60000 });
    assert.equal(old.stdout, 'ran\n', old.stderr);
    t.stdin.end();
    assert.equal(await t.done, 75);
});
