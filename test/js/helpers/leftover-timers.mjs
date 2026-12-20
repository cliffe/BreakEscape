// Teardown for the timers that production modules leave pending after a test file's last test
// (toast lifetimes and announcement clears, bark auto-close, ask-cue marks, backup-recovery
// delays, HUD mounts). They keep the node process alive for up to a minute after every test has
// passed: bin/test-js runs each file as its own `node` process, so the file only ends when the
// last timer fires.
//
// Usage, at the top of a test file:
//   import { reapAfterTests } from './helpers/leftover-timers.mjs';
//   reapAfterTests();
//   reapAfterTests({ allowIntervals: ['health-ui.js:mountBesidePortrait'] });  // see below
//
// Only timers started by PRODUCTION code are tracked. The wrapper looks at the frame that called
// setTimeout/setInterval and skips it when that frame is a file under test/js/ (the test's own
// waits and helpers) or Node itself. The modules under test run from the repo, from temporary
// copies, or from data: URLs, so they are told apart by what they are not, not by path. A timer
// the test starts therefore still keeps the process alive, and a leak started directly by test code still
// shows up as a slow file. No assertion is touched; the production timers are cleared once the
// file's last test has finished, and any started after that are unref'd so they cannot hold
// the process.
//
// What this hides and what stays visible: a timer started by production code, whether directly or
// through window.setTimeout (jsdom's frame is classed as node_modules, below), is cleared. A timer
// started by a frame under test/js/ is left alone. Known edge: a native frame such as
// `Array.forEach (<anonymous>)` that calls setTimeout itself is not under test/js/, so it counts as
// production.
//
// Guard: a one-shot setTimeout still pending at the end is expected (a toast's 60 s lifetime) and
// is cleared silently. A production setInterval still pending at the end is a leak that never
// ends on its own, so it FAILS the file (an error thrown from the `after` hook) naming the
// interval's creation site, unless the opt-in call lists that site in allowIntervals. A site is
// `<file basename>:<function name>` or `<file basename>:<line>`, e.g. 'network-view.js:startRefetchTimer'.
// Allowed intervals are cleared like any other timer. Timers started from node_modules (jsdom's
// animation-frame interval) are cleared but never fail the guard: they are not the code under test.
//
// Report: LEFTOVER_TIMERS=report prints every timer cleared, with kind, site and delay, to stderr.
import { after } from 'node:test';
import { promisify } from 'node:util';

const NOT_PRODUCTION = /[\\/]test[\\/]js[\\/]|node:/;

const tracked = new Map();   // handle -> { clear, kind, site, base, fn, line, delay }
let reaped = false;
const g = globalThis;

// The caller of setTimeout/setInterval: frame 3 (0 Error, 1 this fn, 2 the wrapper). One extra
// frame of limit is kept so a frame cut by the limit cannot truncate the one we parse.
function callerFrame() {
    const old = Error.stackTraceLimit;
    Error.stackTraceLimit = 5;
    const stack = new Error().stack || '';
    Error.stackTraceLimit = old;
    return stack.split('\n')[3] || '';
}

function parseFrame(frame) {
    const m = /at (?:(.*?) \()?(.*?):(\d+):\d+\)?\s*$/.exec(frame);
    if (!m) return { fn: '', base: '?', line: '0' };
    const where = m[2];
    const base = where.startsWith('data:') ? 'data:' : where.split(/[\\/]/).pop();
    return { fn: m[1] || '<anonymous>', base, line: m[3] };
}

if (!g.__leftoverTimersInstalled) {
    g.__leftoverTimersInstalled = true;
    for (const [name, clear] of [['setTimeout', 'clearTimeout'], ['setInterval', 'clearInterval']]) {
        const orig = g[name];
        g[name] = function wrapped(...args) {
            const handle = orig.apply(this, args);
            try {
                const frame = callerFrame();
                if (handle && frame && !NOT_PRODUCTION.test(frame)) {
                    // After the last test a callback can still start a fresh timer (a toast's
                    // announcement clear, started from a frame callback): let it run but not
                    // hold the process.
                    if (reaped) handle.unref?.();
                    else {
                        const p = parseFrame(frame);
                        tracked.set(handle, { clear, kind: name, ...p, vendor: /[\\/]node_modules[\\/]/.test(frame), site: `${p.base}:${p.fn}:${p.line}`, delay: args[1] });
                    }
                }
            } catch (e) { /* never let tracking change behaviour */ }
            return handle;
        };
        // Keep util.promisify(setTimeout) working: copy the custom promisifier across.
        if (orig[promisify.custom]) g[name][promisify.custom] = orig[promisify.custom];
    }
}

const allows = (list, rec) => list.some((entry) => {
    const i = entry.lastIndexOf(':');
    const file = entry.slice(0, i), what = entry.slice(i + 1);
    if (file !== rec.base) return false;
    return what === rec.line || what === rec.fn || what === rec.fn.split('.').pop();
});

/**
 * Clear every pending timer production code started, unref any it starts afterwards, and return
 * the pending intervals not named in allowIntervals (the caller decides to throw).
 */
export function reapProductionTimers({ allowIntervals = [] } = {}) {
    const report = process.env.LEFTOVER_TIMERS === 'report';
    const leaks = [];
    for (const [handle, rec] of tracked) {
        if (handle._destroyed) continue;   // already fired (timeout) or cleared
        if (report) process.stderr.write(`leftover-timers: cleared ${rec.kind} ${rec.site}${rec.delay !== undefined ? ` delay=${rec.delay}ms` : ''}\n`);
        if (rec.kind === 'setInterval' && !rec.vendor && !allows(allowIntervals, rec)) leaks.push(rec);
        g[rec.clear](handle);
    }
    tracked.clear();
    reaped = true;
    return leaks;
}

/** Register the reaper to run once the calling file's last test has finished. */
export function reapAfterTests(opts = {}) {
    after(() => {
        const leaks = reapProductionTimers(opts);
        if (leaks.length) {
            // A failing root `after` hook is printed but leaves a plain `node file` run (bin/test-js) at
            // exit code 0, so the exit code is set as well.
            process.exitCode = 1;
            throw new Error('production setInterval still pending after the last test (a leak; fix it, or list the site in allowIntervals):\n'
                + leaks.map((r) => `  ${r.site} every ${r.delay}ms`).join('\n'));
        }
    });
}
