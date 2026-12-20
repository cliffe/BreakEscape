// rubySync(args, opts): a drop-in for spawnSync('ruby', args, opts) that skips the 0.5 s validator require.
//
// A `ruby -e` script that requires scripts/validate_scenario.rb is run in a fork of a warm ruby that has
// already required it (ruby-preload-server.rb). Every call still gets its own process, so globals, ENV,
// cwd, stdin, stdout, stderr and the exit status are the case's own, exactly as with a fresh spawn.
//
// Anything outside that pattern goes to a real spawnSync, unchanged:
//   - args other than exactly ['-e', script], or a script that does not require validate_scenario.rb;
//   - options other than env, cwd, input, encoding and maxBuffer (a timeout, stdio, shell...);
//   - a script that requires another scripts/*.rb before validate_scenario.rb (it is checking load order);
//   - a server that failed to start (a validator that does not load gives the real error), printed anything
//     while loading the validator (a warning a real spawn would show in every case), or died.
// A script that does not compile is exec'd as a real `ruby -e` by the server.
//
// RUBY_PRELOAD=0 turns it off (every call is a real spawn), for comparing results or if a train looks wrong.
// RUBY_PRELOAD_STATS=1 prints how many calls went each way when the test process exits.
// One server per interpreter environment (PATH, locale, RUBY*/GEM_*/BUNDLE*/BE_ISEQ_CACHE* variables), because
// those are fixed when ruby starts. It exits with the test process.

import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync, writeSync, constants as fsc } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const PRELOAD = join(root, 'scripts/validate_scenario.rb');
const SERVER = join(here, 'ruby-preload-server.rb');
const STARTUP_MS = 60_000;
const ALLOWED_OPTS = new Set(['env', 'cwd', 'input', 'encoding', 'maxBuffer']);
const sleeper = new Int32Array(new SharedArrayBuffer(4));
const sleep = (ms) => Atomics.wait(sleeper, 0, 0, ms);

// Variables ruby reads once at start-up: a call whose values differ needs its own server.
// Under bundler (RUBYOPT=-rbundler/setup, BUNDLE_*) the Gemfile is found from the working directory at start-up,
// and RUBYLIB or -I may name relative paths, so then the working directory is part of the key too and the server
// starts there. bin/test-js's own RUBYOPT (-r<absolute path to the iseq cache hook>) does not depend on it.
const startupVar = (k) => k === 'PATH' || k === 'HOME' || k === 'LANG' || k.startsWith('LC_') || k.startsWith('RUBY')
    || k.startsWith('GEM_') || k.startsWith('BUNDLE') || k === 'RBENV_VERSION' || k.startsWith('BE_ISEQ_CACHE');
const cwdMatters = (env) => 'RUBYLIB' in env || Object.keys(env).some((k) => k.startsWith('BUNDLE'))
    || /bundler|-I|-r\s*[^\s/]/.test(env.RUBYOPT ?? '');
const startupKey = (env, cwd) => JSON.stringify([cwdMatters(env) ? cwd : null,
    Object.keys(env).sort().filter(startupVar).map((k) => [k, env[k]])]);

const servers = new Map(); // startupKey -> { dir, child, pid, dead, seq }
export const stats = { warm: 0, cold: 0 };
// Why each server that did not come up was given up on, with what it printed and its load error, for diagnosis.
export const startFailures = [];
const tail = (f) => { try { return readFileSync(f, 'utf8').slice(-2000); } catch { return ''; } };
function noteFailure(s, why) {
    startFailures.push({ why, failed: tail(join(s.dir, 'failed')), out: tail(join(s.dir, 'preload.out')), err: tail(join(s.dir, 'preload.err')) });
}
// For test/js/ruby-preload.test.mjs: the running servers' pids, so it can kill one and check the fallback.
export const serverPids = () => [...servers.values()].filter((s) => !s.dead).map((s) => s.pid);

// A server that died is a zombie until node reaps it, and node cannot reap while a call blocks it here, so
// kill(pid, 0) alone would call it alive and the call would wait for ever. /proc says Z for a zombie.
// Without /proc (macOS), ps gives the same state letter.
const hasProc = existsSync('/proc/self/stat');
function alive(pid) {
    try { process.kill(pid, 0); } catch (e) { if (e.code !== 'EPERM') return false; }
    if (!hasProc) return !/^Z/.test(spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout ?? '');
    try { return readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /s, '')[0] !== 'Z'; } catch { return true; }
}

// The server leads its own process group, so a case still running in a fork goes with it.
function killServer(s) {
    s.dead = true;
    if (s.reaped) return; // its pid, and so its group id, may belong to someone else by now
    try { process.kill(-s.pid, 'SIGKILL'); } catch { /* gone */ }
}

function startServer(env, cwd) {
    const dir = mkdtempSync(join(tmpdir(), 'ruby-preload-'));
    spawnSync('mkfifo', [join(dir, 'req')]);
    // Anything the server prints while loading goes to these files; waitReady checks they are empty.
    const out = openSync(join(dir, 'preload.out'), 'w');
    const err = openSync(join(dir, 'preload.err'), 'w');
    const child = spawn('ruby', [SERVER, dir, String(process.pid), PRELOAD],
        { env, stdio: ['ignore', out, err], cwd: cwdMatters(env) ? cwd : root, detached: true });
    closeSync(out); closeSync(err);
    child.unref();
    const s = { dir, child, pid: child.pid, dead: !child.pid || !existsSync(join(dir, 'req')), seq: 0 };
    child.on('error', () => { s.dead = true; }); // ruby not found: real spawns report it
    child.on('exit', () => { s.dead = true; s.reaped = true; });
    return s;
}

function waitReady(s) {
    const until = Date.now() + STARTUP_MS;
    while (!s.ready && !s.dead) {
        if (existsSync(join(s.dir, 'ready'))) {
            s.ready = true;
            if (statSync(join(s.dir, 'preload.out')).size || statSync(join(s.dir, 'preload.err')).size) {
                noteFailure(s, 'printed while loading the validator'); killServer(s);
            }
            break;
        }
        if (existsSync(join(s.dir, 'failed')) || !alive(s.pid) || Date.now() > until) {
            noteFailure(s, existsSync(join(s.dir, 'failed')) ? 'failed to load' : Date.now() > until ? 'not ready in time' : 'exited');
            killServer(s); break;
        }
        sleep(5);
    }
    return s.ready && !s.dead;
}

function serverFor(env, cwd) {
    const key = startupKey(env, cwd);
    let s = servers.get(key);
    if (!s) { s = startServer(env, cwd); servers.set(key, s); }
    return waitReady(s) ? s : null;
}

process.on('exit', () => {
    if (process.env.RUBY_PRELOAD_STATS) process.stderr.write(`ruby-preload: ${stats.warm} warm, ${stats.cold} real spawns\n`);
    for (const s of servers.values()) {
        if (s.pid) killServer(s);
        try { rmSync(s.dir, { recursive: true, force: true }); } catch { /* best effort */ }
    }
});

// The first scripts/ file the script requires must be this checkout's validator, the one the server loaded: a
// script that requires one of its parts first is checking that the part loads on its own, which a warm server
// cannot show, and another checkout's copy would load beside this one.
const requiresValidator = (script) => {
    if (typeof script !== 'string') return false;
    const path = /require\s*\(?\s*["']([^"']*scripts\/[^"']+)["']/.exec(script)?.[1];
    return path === PRELOAD || path === PRELOAD.replace(/\.rb$/, '');
};

function eligible(args, opts) {
    if (process.env.RUBY_PRELOAD === '0') return false;
    if (!Array.isArray(args) || args.length !== 2 || args[0] !== '-e' || !requiresValidator(args[1])) return false;
    return Object.keys(opts).every((k) => ALLOWED_OPTS.has(k) && (k !== 'encoding' || typeof opts[k] === 'string'));
}

function warmRun(s, script, opts, env) {
    const id = `${process.pid}-${++s.seq}`;
    const f = (ext) => join(s.dir, `${id}.${ext}`);
    let stdin = null;
    if (opts.input !== undefined && opts.input !== null) { stdin = f('in'); writeFileSync(stdin, opts.input); }
    writeFileSync(f('json'), JSON.stringify({ script, env, cwd: opts.cwd ? resolve(opts.cwd) : process.cwd(), stdin }));
    let fd;
    try { fd = openSync(join(s.dir, 'req'), fsc.O_WRONLY | fsc.O_NONBLOCK); } catch { killServer(s); return null; }
    try { writeSync(fd, `${id}\n`); } finally { closeSync(fd); }
    let n = 0;
    while (!existsSync(f('status'))) {
        if (++n % 20 === 0 && !alive(s.pid)) { killServer(s); return null; }
        sleep(n < 50 ? 1 : 5);
    }
    const st = JSON.parse(readFileSync(f('status'), 'utf8'));
    const enc = opts.encoding && opts.encoding !== 'buffer' ? opts.encoding : null;
    const read = (ext) => { const b = existsSync(f(ext)) ? readFileSync(f(ext)) : Buffer.alloc(0); return b; };
    let out = read('out'); let err = read('err');
    for (const ext of ['json', 'in', 'out', 'err', 'status']) rmSync(f(ext), { force: true });
    const r = { pid: 0, status: st.status, signal: st.signal, output: null, stdout: null, stderr: null };
    const max = opts.maxBuffer ?? 1024 * 1024;
    if (out.length > max || err.length > max) {
        // spawnSync kills the child and reports ENOBUFS; the case has already run here, so report the same.
        r.error = Object.assign(new Error('spawnSync ruby ENOBUFS'), { code: 'ENOBUFS', errno: -105, syscall: 'spawnSync ruby' });
        out = out.subarray(0, max); err = err.subarray(0, max);
        r.status = null; r.signal = 'SIGTERM';
    }
    r.stdout = enc ? out.toString(enc) : out;
    r.stderr = enc ? err.toString(enc) : err;
    r.output = [null, r.stdout, r.stderr];
    return r;
}

export function rubySync(args, opts = {}) {
    if (eligible(args, opts)) {
        const env = Object.fromEntries(Object.entries(opts.env ?? process.env)
            .filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
        const cwd = opts.cwd ? resolve(opts.cwd) : process.cwd();
        const s = serverFor(env, cwd);
        if (s && !s.dead) {
            const r = warmRun(s, args[1], opts, env);
            if (r) { stats.warm++; return r; }
        }
    }
    stats.cold++;
    return spawnSync('ruby', args, opts);
}
