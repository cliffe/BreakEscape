// B3: the five e17_pick_* globals written by Carry on go to the server as a delta. With the real
// StateSync.buildChanges, only the five changed keys ride the next sync (never the whole globalVariables map,
// never the large episode state global), and the sync after that carries none of them.
// Run with: node --test test/js/ca17-pick-globals-sync.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca17-pick-sync-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);
copy('systems/global-writer.js', 'global-writer.mjs');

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
const { writeGlobal } = await import(pathToFileURL(join(dir, 'global-writer.mjs')).href);
unhush();

let requests = [];
globalThis.fetch = async (url, init) => {
    requests.push({ url, init, body: JSON.parse(init.body), size: init.body.length });
    return { ok: true, status: 200, statusText: '', json: async () => ({ success: true }) };
};

const PICKS = { e17_pick_protection: 'pause', e17_pick_converter: 'portal', e17_pick_signin: 'hers', e17_pick_file: 'desktop', e17_pick_screen: 'leave' };

test('the five pick globals ride one sync as a delta, and are not re-sent', async () => {
    const big = { practice: { done: true }, filler: 'x'.repeat(4000) };
    Object.assign(window, {
        gameState: { globalVariables: { episode_e17_acceptable_use_defend_state: big, ...Object.fromEntries(Object.keys(PICKS).map(k => [k, ''])) }, notes: [] },
        currentPlayerRoom: 'lobby',
        gameClock: { exportState: () => ({ elapsedMs: 1000 }) },
        scenarioTimerDispatcher: null, npcManager: null, npcHostileSystem: null
    });
    hush();
    const sync = new StateSync(60 * 60 * 1000);
    window.stateSync = sync;
    try {
        sync.start();
        assert.equal(await sync.sync(), true, 'first sync confirms the whole page');
        requests = [];

        for (const [k, v] of Object.entries(PICKS)) writeGlobal(k, v, { openChat: false });
        const planned = sync.buildChanges().body;
        assert.deepEqual(Object.keys(planned.globalVariables).sort(), Object.keys(PICKS).sort(), 'buildChanges names only the five picks');
        assert.deepEqual(planned.globalVariables, PICKS);

        assert.equal(await sync.sync(), true);
        assert.equal(requests.length, 1);
        const body = requests[0].body;
        assert.deepEqual(body.globalVariables, PICKS, 'the delta, without the 4 kB state global');
        assert.ok(requests[0].size < 1000, `delta body is small (${requests[0].size} bytes)`);

        requests = [];
        await sync.sync();
        for (const r of requests) assert.equal(r.body.globalVariables, undefined, 'the next sync does not resend the picks');

        // Picks written again with the same value change nothing and are not sent.
        for (const [k, v] of Object.entries(PICKS)) writeGlobal(k, v, { openChat: false });
        requests = [];
        await sync.sync();
        for (const r of requests) assert.equal(r.body.globalVariables, undefined);
    } finally {
        sync.stop();
        delete window.stateSync;
        unhush();
    }
});
