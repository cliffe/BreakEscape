#!/usr/bin/env node
// Live smoke for systems/npc-needs.js (plan NPC_UNLOADED_ROOM_PLAN 6.7): the real engine path
// loads and the staff still use things. One fresh test_needs_sims game on a keyless server on a
// free port in 3400-3499, headless, window.__test.throttleFps(20) with fixed steps on, 3 minutes
// of needs clock. The player does not move; the office NPCs run their day.
//
//   node tools/playtest/needs-live-smoke.mjs                  check this checkout against the baseline
//   node tools/playtest/needs-live-smoke.mjs --measure [3]    measure N runs and write the baseline
//   --root <checkout>   serve and make games from this checkout (default: this one). --measure is
//                       run with --root <worktree at the base hash>; the script stays on the branch.
//   --port <n>          use this port (default: first free in 3400-3499)
//   --out <file>        also write the report JSON here
//
// Games come from tools/playtest/new-game.sh (no DB task is ever run, no row is edited). The server
// is started by tools/playtest/start-keyless-server.sh and stopped by its PID, never by name.
//
// Pass rules (check mode), thresholds in needs-smoke-baseline.json:
//   - zero page errors;
//   - the invariant (mode === 'job' implies a job) holds in every getState() sampled each second;
//   - no open_room_* log entries (the feature is off in this scenario until stage 2b);
//   - every NPC that logged at least one `using` in ALL baseline runs logs at least one now
//     (NPCs that used nothing in some baseline run carry no per-NPC rule);
//   - the total `using` count is at least 70% of the lowest baseline total.
// One re-run is allowed when only a per-NPC rule is missed; the re-run decides.
//
// THE BASELINE IS RE-MEASURED whenever systems/npc-needs.js changes on main (a needs change that
// lands there moves the counts). The check prints STALE-BASELINE when main's npc-needs.js differs
// from the one at the baseline's hash. Re-measure: make a worktree at the new merge-base under
// .claude/worktrees/, run --measure --root <it>, commit the JSON, move the worktree to tmp/delete/.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SELF_ROOT = path.resolve(HERE, '../..');
const NEEDS_REL = 'public/break_escape/js/systems/npc-needs.js';
const BASELINE = path.join(HERE, 'needs-smoke-baseline.json');
const EXEC = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    || path.join(homedir(), '.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell');
const NEEDS_CLOCK_MS = 180000;
const WALL_CAP_MS = 14 * 60000;
const TOTAL_FRACTION = 0.7;

const argv = process.argv.slice(2);
const opt = (n, d = null) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const measure = argv.includes('--measure');
const runsWanted = measure ? Number(opt('measure', 3)) : 1;
const ROOT = path.resolve(opt('root', SELF_ROOT));

function playwright() {
    for (const base of [SELF_ROOT, path.resolve(SELF_ROOT, '../../..'), ROOT]) {
        try { return createRequire(path.join(base, 'package.json'))('playwright-core'); } catch { /* try the next */ }
    }
    throw new Error('playwright-core not found in this checkout or the main checkout');
}

const run = (cmd, args, env = {}, cwd = ROOT) => spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 32 * 1024 * 1024 });

function bundleEnv() {
    if (process.env.BUNDLE_PATH) return {};
    const common = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']).stdout.trim();
    const bp = path.join(path.dirname(common), 'vendor/bundle');
    return fs.existsSync(bp) ? { BUNDLE_PATH: bp } : {};
}

function freePort() {
    for (let p = 3400; p < 3500; p++) {
        const busy = run('bash', ['-c', `ss -ltn 2>/dev/null | grep -qE "[:.]${p}\\s" || curl -s -o /dev/null --max-time 1 http://127.0.0.1:${p}/`]).status === 0;
        if (!busy) return p;
    }
    throw new Error('no free port in 3400-3499');
}

function startServer(port) {
    const r = run('bash', [path.join(ROOT, 'tools/playtest/start-keyless-server.sh'), String(port)], bundleEnv());
    if (r.status !== 0) throw new Error(`server start failed: ${r.stdout}${r.stderr}`);
    // the PID: the process listening on the port (the pid file's name differs between checkouts)
    const ss = run('bash', ['-c', `ss -ltnp 2>/dev/null | grep -E "[:.]${port}\\s" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2`]).stdout.trim();
    let pid = Number(ss) || null;
    if (!pid) {
        for (const f of [path.join(ROOT, `tmp/pids/server-${port}.pid`), path.join(ROOT, `test/dummy/tmp/pids/server-${port}.pid`)]) {
            if (fs.existsSync(f)) { pid = Number(fs.readFileSync(f, 'utf8').trim()) || null; break; }
        }
    }
    if (!pid) throw new Error(`could not find the PID of the server on :${port}`);
    return pid;
}

function stopServer(pid) {
    try { process.kill(pid, 'SIGTERM'); } catch { /* already gone */ }
}

function newGame(port) {
    const r = run(path.join(ROOT, 'tools/playtest/new-game.sh'), ['test_needs_sims'], { ...bundleEnv(), PLAYTEST_PORT: String(port) });
    const m = /^GAME_ID=(\d+)/m.exec(r.stdout || '');
    if (!m) throw new Error(`new-game.sh gave no GAME_ID: ${(r.stdout || '').slice(-400)}${(r.stderr || '').slice(-400)}`);
    return Number(m[1]);
}

async function oneRun(chromium, port) {
    const gid = newGame(port);
    const browser = await chromium.launch({ headless: true, executablePath: EXEC });
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    const errs = [];
    page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) { /* none */ } });
    try {
        await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.npcNeedsSystem, null, { timeout: 90000 });
        await page.waitForTimeout(2000);
        await page.keyboard.press('Escape');
        const th = await page.evaluate(() => window.__test.throttleFps(20));
        if (!th || th.ok !== true) throw new Error(`throttleFps(20) failed: ${JSON.stringify(th)}`);
        const c0 = await page.evaluate(() => window.npcNeedsSystem.clockMs);
        const t0 = Date.now();
        let samples = 0;
        const violations = [];
        while (Date.now() - t0 < WALL_CAP_MS) {
            const s = await page.evaluate(() => {
                const sys = window.npcNeedsSystem;
                const bad = [];
                for (const id of sys.states.keys()) {
                    const st = sys.getState(id);
                    if (st && st.mode === 'job' && !st.job) bad.push(id);
                }
                return { clock: sys.clockMs, bad, n: sys.states.size };
            });
            samples++;
            for (const id of s.bad) violations.push({ npc: id, clock: s.clock });
            if (s.clock - c0 >= NEEDS_CLOCK_MS) break;
            await page.waitForTimeout(1000);
        }
        const out = await page.evaluate(() => {
            const sys = window.npcNeedsSystem;
            const log = sys.getLog();
            const using = {};
            for (const id of sys.states.keys()) using[id] = 0;
            for (const e of log) if (e.ev === 'using') using[e.npc] = (using[e.npc] || 0) + 1;
            return { using, openRoom: log.filter(e => String(e.ev).startsWith('open_room')).length, clock: sys.clockMs, npcs: sys.states.size, logLen: log.length };
        });
        const total = Object.values(out.using).reduce((a, b) => a + b, 0);
        return { gid, usingByNpc: out.using, usingTotal: total, openRoomEntries: out.openRoom, needsClockS: Math.round((out.clock - c0) / 1000), wallS: Math.round((Date.now() - t0) / 1000), samples, invariantViolations: violations.length, violationSample: violations.slice(0, 3), pageErrors: errs, throttle: { fps: th.fps, rafFps: th.rafFps, fixedStep: th.fixedStep } };
    } finally {
        await browser.close();
    }
}

function judge(r, base) {
    const fails = [];
    const perNpcFails = [];
    if (r.pageErrors.length) fails.push(`page errors: ${r.pageErrors.length} (${r.pageErrors[0]})`);
    if (r.invariantViolations) fails.push(`invariant violated ${r.invariantViolations} times`);
    if (r.openRoomEntries) fails.push(`${r.openRoomEntries} open_room_* log entries`);
    if (r.needsClockS < NEEDS_CLOCK_MS / 1000 - 2) fails.push(`only ${r.needsClockS} s of needs clock`);
    for (const id of base.thresholds.perNpcAtLeastOne) if (!(r.usingByNpc[id] >= 1)) perNpcFails.push(id);
    if (r.usingTotal < base.thresholds.totalAtLeast) fails.push(`total using ${r.usingTotal} < ${base.thresholds.totalAtLeast}`);
    return { fails, perNpcFails };
}

function thresholdsFrom(runs) {
    const ids = [...new Set(runs.flatMap(r => Object.keys(r.usingByNpc)))].sort();
    const perNpcAtLeastOne = ids.filter(id => runs.every(r => (r.usingByNpc[id] || 0) >= 1));
    const lowest = Math.min(...runs.map(r => r.usingTotal));
    return { perNpcAtLeastOne, lowestBaseTotal: lowest, totalFraction: TOTAL_FRACTION, totalAtLeast: Math.ceil(lowest * TOTAL_FRACTION) };
}

const git = (args, cwd = ROOT) => run('git', args, {}, cwd);

async function main() {
    const { chromium } = playwright();
    const port = Number(opt('port', 0)) || freePort();
    const head = git(['rev-parse', 'HEAD']).stdout.trim();
    console.log(`checkout ${ROOT} at ${head.slice(0, 12)}, port ${port}, ${measure ? `measuring ${runsWanted} runs` : 'check'}`);
    const pid = startServer(port);
    console.log(`server pid ${pid}`);
    let code = 0;
    try {
        if (measure) {
            const runs = [];
            for (let i = 1; i <= runsWanted; i++) {
                const r = await oneRun(chromium, port);
                runs.push(r);
                console.log(`BASE-RUN ${i}: game ${r.gid} using total ${r.usingTotal} ${JSON.stringify(r.usingByNpc)} needs ${r.needsClockS}s wall ${r.wallS}s errs ${r.pageErrors.length} invariant ${r.invariantViolations}`);
            }
            const doc = {
                note: 'Measured by tools/playtest/needs-live-smoke.mjs --measure. Re-measure whenever systems/npc-needs.js changes on main.',
                baseHash: head,
                needsBlob: git(['rev-parse', `${head}:${NEEDS_REL}`]).stdout.trim(),
                measuredAt: new Date().toISOString(),
                scenario: 'test_needs_sims', needsClockSeconds: NEEDS_CLOCK_MS / 1000, throttleFps: 20,
                runs: runs.map(r => ({ game: r.gid, usingByNpc: r.usingByNpc, usingTotal: r.usingTotal, needsClockS: r.needsClockS, wallS: r.wallS, pageErrors: r.pageErrors.length, invariantViolations: r.invariantViolations })),
                thresholds: thresholdsFrom(runs)
            };
            fs.writeFileSync(BASELINE, JSON.stringify(doc, null, 2) + '\n');
            console.log(`wrote ${path.relative(SELF_ROOT, BASELINE)}: ${JSON.stringify(doc.thresholds)}`);
            if (runs.some(r => r.pageErrors.length || r.invariantViolations)) { console.log('MEASURE-NOTE: a base run had page errors or invariant violations'); code = 1; }
        } else {
            const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
            const nowBlob = git(['rev-parse', 'main:' + NEEDS_REL], SELF_ROOT).stdout.trim();
            if (nowBlob && nowBlob !== base.needsBlob) console.log(`STALE-BASELINE: main's npc-needs.js (${nowBlob.slice(0, 10)}) differs from the baseline's (${base.needsBlob.slice(0, 10)}); re-measure`);
            let r = await oneRun(chromium, port);
            let j = judge(r, base);
            let first = null;
            if (j.perNpcFails.length && !j.fails.length) {
                console.log(`SMOKE per-NPC miss (${j.perNpcFails.join(', ')}); one re-run`);
                first = r;
                r = await oneRun(chromium, port);
                j = judge(r, base);
            }
            const fails = [...j.fails, ...j.perNpcFails.map(id => `${id} logged no using (baseline: used in every run)`)];
            console.log(`SMOKE game ${r.gid}: using total ${r.usingTotal} (need >= ${base.thresholds.totalAtLeast}) ${JSON.stringify(r.usingByNpc)}; needs ${r.needsClockS}s wall ${r.wallS}s; samples ${r.samples}; page errors ${r.pageErrors.length}; invariant violations ${r.invariantViolations}; open_room entries ${r.openRoomEntries}${first ? '; re-run used' : ''}`);
            console.log(fails.length ? `SMOKE FAIL: ${fails.join('; ')}` : 'SMOKE PASS');
            if (opt('out')) fs.writeFileSync(opt('out'), JSON.stringify({ head, port, first, result: r, fails }, null, 2));
            code = fails.length ? 1 : 0;
        }
    } finally {
        stopServer(pid);
        console.log(`server pid ${pid} stopped`);
    }
    process.exit(code);
}

main().catch(e => { console.error(e); process.exit(2); });
