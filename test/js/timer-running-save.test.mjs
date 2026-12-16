// NP-1 (m09 blind playtest, game 24015): a started race countdown saved its run time about a second after it began
// (the global's requestSoon) and then only on the 30 s tick, so a browser closed with no pagehide a few seconds in
// came back with a run time near 0 and a full countdown. While a timer is started StateSync now saves the clock on
// its own short tick; with none started it sends nothing extra.
// Run with: node --test test/js/timer-running-save.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'timer-running-save-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = {
    breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' },
    addEventListener() {}, removeEventListener() {}
};
globalThis.document = { querySelector: () => null, visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
const loud = { log: console.log, warn: console.warn, error: console.error };
const hush = () => Object.assign(console, { log: () => {}, warn: () => {}, error: () => {} });
const unhush = () => Object.assign(console, loud);
hush();
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);
unhush();

let requests = [];
globalThis.fetch = async (url, init) => {
    requests.push({ body: JSON.parse(init.body) });
    return { ok: true, status: 200, statusText: '', json: async () => ({ success: true }) };
};

// Capture the intervals start() registers instead of waiting for them.
const realSetInterval = globalThis.setInterval;
const realClearInterval = globalThis.clearInterval;
const realNow = Date.now;
let registered = [];

function setup({ startedMs }) {
    let elapsed = 1000;
    Object.assign(window, {
        gameState: { globalVariables: {}, notes: [] },
        currentPlayerRoom: 'lobby',
        gameClock: { exportState: () => ({ elapsedMs: elapsed }) },
        scenarioTimerDispatcher: {
            exportState: () => ({ elapsedMs: elapsed, fired: [], cancelled: [], started: startedMs === null ? {} : { wipe: startedMs + elapsed } })
        },
        npcManager: null, npcHostileSystem: null
    });
    return { advance: (ms) => { elapsed += ms; } };
}

test('a started timer has its run time saved on a short tick, between the 30 s syncs', async () => {
    registered = [];
    globalThis.setInterval = (fn, ms) => { registered.push({ fn, ms }); return registered.length; };
    globalThis.clearInterval = () => {};
    let now = 5_000_000;
    Date.now = () => now;
    const clock = setup({ startedMs: 0 });
    hush();
    const sync = new StateSync(30000);
    try {
        sync.start();
        const short = registered.filter(r => r.ms < 30000);
        assert.equal(short.length, 1, 'one extra tick, shorter than the 30 s sync');
        assert.ok(short[0].ms <= 10000, `the tick is at most 10 s (${short[0].ms})`);

        assert.equal(await sync.sync(), true, 'first sync confirms the page');
        requests = [];

        // 3 s later the tick finds nothing new to save (the clock was confirmed moments ago).
        now += 3000; clock.advance(3000);
        short[0].fn(); await new Promise(r => setImmediate(r));
        assert.equal(requests.length, 0, 'too soon: no request');

        // Past the short interval the tick saves the run time.
        now += 6000; clock.advance(6000);
        short[0].fn(); await new Promise(r => setImmediate(r));
        assert.equal(requests.length, 1, 'one clock save');
        const timers = requests[0].body.scenarioClock.timers;
        assert.equal(timers.started.wipe, 10000, 'the run time at that moment: 1 s + 3 s + 6 s of clock, from a start at 0');
    } finally {
        sync.stop();
        unhush();
        globalThis.setInterval = realSetInterval; globalThis.clearInterval = realClearInterval; Date.now = realNow;
    }
});

test('with no timer started the short tick sends nothing', async () => {
    registered = [];
    globalThis.setInterval = (fn, ms) => { registered.push({ fn, ms }); return registered.length; };
    globalThis.clearInterval = () => {};
    let now = 6_000_000;
    Date.now = () => now;
    const clock = setup({ startedMs: null });
    hush();
    const sync = new StateSync(30000);
    try {
        sync.start();
        const short = registered.filter(r => r.ms < 30000);
        assert.equal(await sync.sync(), true);
        requests = [];
        now += 20000; clock.advance(20000);
        short[0].fn(); await new Promise(r => setImmediate(r));
        assert.equal(requests.length, 0, 'a quiet game sends no extra save');
    } finally {
        sync.stop();
        unhush();
        globalThis.setInterval = realSetInterval; globalThis.clearInterval = realClearInterval; Date.now = realNow;
    }
});
