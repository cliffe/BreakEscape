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
const env = (dir, extra = {}) => ({ ...trainEnv(), HEAVY_SLOT_DIR: join(dir, 'slots'), HEAVY_SLOT_POLL: '1', HEAVY_SLOT_MAX_WAIT: '45', ...extra });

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
    for (const args of [[], ['--label'], ['--bogus', 'true'], ['--while-pid', 'x', 'true']]) {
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

test('--status names the holder and shows a free slot', opts, async () => {
    const dir = freshDir();
    const a = start(dir, job(dir, 'a'));
    await until('a runs', () => on(dir, 'a'));
    const s = start(dir, ['--status']);
    assert.equal(await s.done, 0);
    assert.match(s.out, /^slot 1 held by a, pid \d+/);
    assert.match(s.out, /^slot 2 free$/m);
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
