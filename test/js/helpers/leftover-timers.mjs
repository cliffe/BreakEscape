// Teardown for the timers that production modules leave pending after a test file's last test
// (toast lifetimes and announcement clears, bark auto-close, ask-cue marks, backup-recovery
// delays, HUD mounts). They keep the node process alive for up to a minute after every test has
// passed: bin/test-js runs each file as its own `node` process, so the file only ends when the
// last timer fires.
//
// Usage, at the top of a test file:
//   import { reapAfterTests } from './helpers/leftover-timers.mjs';
//   reapAfterTests();
//
// Only timers started by PRODUCTION code are tracked. The wrapper looks at the frame that called
// setTimeout/setInterval and skips it when that frame is a file under test/js/ (the test's own
// waits and helpers) or Node itself. The modules under test run from the repo, from temporary
// copies, or from data: URLs, so they are told apart by what they are not, not by path. A timer
// the test starts therefore still keeps the process alive, and a real leak in test code still
// shows up as a slow file. No assertion is touched; the production timers are cleared once the
// file's last test has finished, and any started after that are unref'd so they cannot hold
// the process.
import { after } from 'node:test';

const NOT_PRODUCTION = /[\\/]test[\\/]js[\\/]|node:/;

const tracked = new Set();
let reaped = false;
const g = globalThis;

function callerIsProduction() {
    const old = Error.stackTraceLimit;
    Error.stackTraceLimit = 4;
    const stack = new Error().stack || '';
    Error.stackTraceLimit = old;
    // line 0 "Error", 1 this function, 2 the wrapper, 3 the caller of setTimeout/setInterval
    const frame = stack.split('\n')[3];
    return !!frame && !NOT_PRODUCTION.test(frame);
}

if (!g.__leftoverTimersInstalled) {
    g.__leftoverTimersInstalled = true;
    for (const [name, clear] of [['setTimeout', 'clearTimeout'], ['setInterval', 'clearInterval']]) {
        const orig = g[name];
        g[name] = function wrapped(...args) {
            const handle = orig.apply(this, args);
            try {
                if (handle && callerIsProduction()) {
                    // After the last test a callback can still start a fresh timer (a toast's
                    // announcement clear, started from a frame callback): let it run but not
                    // hold the process.
                    if (reaped) handle.unref?.(); else tracked.add({ handle, clear });
                }
            } catch (e) { /* never let tracking change behaviour */ }
            return handle;
        };
    }
}

/** Clear every pending timer production code started, and unref any it starts afterwards. */
export function reapProductionTimers() {
    for (const { handle, clear } of tracked) g[clear](handle);
    tracked.clear();
    reaped = true;
}

/** Register the reaper to run once the calling file's last test has finished. */
export function reapAfterTests() {
    after(reapProductionTimers);
}
