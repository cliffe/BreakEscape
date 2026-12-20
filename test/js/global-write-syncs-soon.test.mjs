// A global written by a minigame or a world action reaches the server soon, as a delta, not only at the
// next 30 s timer or on pagehide (sis01: network_isolated set by SEVER was gone after a reload; sis02:
// jump_server_isolated). Covers writeGlobal (including deferEmit, the once-trigger latch), the catch-all
// listener installGlobalSyncSoon (a minigame's direct assign plus emit, a timer setGlobal) and the delta
// rule. The real global writer, StateSync, trigger installer and timer dispatcher run; only fetch is faked
// and time is mocked (node:test mock.timers), so nothing really waits.
// Run with: node test/js/global-write-syncs-soon.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'global-write-sync-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = (s) => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('systems/global-writer.js', 'global-writer.mjs');
copy('systems/npc-events.js', 'npc-events.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', (s) => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
copy('systems/scenario-triggers.js', 'scenario-triggers.mjs',
    (s) => s.replace("'../utils/global-condition.js'", "'./global-condition.mjs'").replace("'./global-writer.js'", "'./global-writer.mjs'"));
copy('ui/scenario-timer-dispatcher.js', 'scenario-timer-dispatcher.mjs',
    (s) => s.replace("'../systems/apply-actions.js'", "'./stub-apply-actions.mjs'").replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'"));
writeFileSync(join(dir, 'stub-apply-actions.mjs'), 'export const applyActions = () => {};\n');
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' }, currentRoom: { name: 'lobby' },
    addEventListener() {}, removeEventListener() {} };
globalThis.document = { querySelector: () => null, addEventListener() {}, removeEventListener() {} };

const imp = (n) => import(pathToFileURL(join(dir, n)).href);
const { writeGlobal, installGlobalSyncSoon } = await imp('global-writer.mjs');
const { default: Dispatcher } = await imp('npc-events.mjs');
const { installScenarioTriggers, firedKey } = await imp('scenario-triggers.mjs');
const { ScenarioTimerDispatcher } = await imp('scenario-timer-dispatcher.mjs');
const { StateSync } = await imp('state-sync.mjs');

// let the mocked clock run, then let the async sync (awaited fetch) settle
async function advance(ms) {
    mock.timers.tick(ms);
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
}
const sent = (requests, name) => requests.filter((r) => r.globalVariables && name in r.globalVariables);

function boot({ wire = false } = {}) {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    const requests = [];
    globalThis.fetch = async (_url, init) => {
        requests.push(JSON.parse(init.body));
        return { ok: true, status: 200, statusText: '', json: async () => ({ success: true }) };
    };
    window.gameState = { globalVariables: { network_isolated: false, other: 'same' } };
    const s = new StateSync();
    s.seedFromBootstrap({ savedGlobalVariables: { network_isolated: false, other: 'same' } });
    s.writeGlobal = writeGlobal;
    const soon = [];
    const real = s.requestSoon.bind(s);
    s.requestSoon = () => { soon.push(1); real(); };
    window.stateSync = s;
    window.eventDispatcher = new Dispatcher();
    if (wire) installGlobalSyncSoon(window.eventDispatcher);
    return { s, requests, soon, d: window.eventDispatcher };
}
const done = (s) => { s.stop(); mock.timers.reset(); };

test('a minigame write (writeGlobal) asks for a soon sync and is sent within 1.5 s, as a delta', async () => {
    const { s, requests, soon } = boot();
    writeGlobal('network_isolated', true);   // the SEVER path
    assert.equal(soon.length, 1, 'requestSoon was called');
    await advance(1500);
    const hits = sent(requests, 'network_isolated');
    assert.equal(hits.length, 1, 'one request carried it');
    assert.equal(hits[0].globalVariables.network_isolated, true);
    assert.ok(!('other' in hits[0].globalVariables), 'unchanged globals are not re-sent');
    done(s);
});

test('a write that changes nothing does not call requestSoon', async () => {
    const { s, requests, soon } = boot();
    writeGlobal('other', 'same');
    assert.equal(soon.length, 0);
    await advance(1800);
    assert.equal(requests.length, 0);
    done(s);
});

test('a burst of writes shares one request', async () => {
    const { s, requests } = boot();
    writeGlobal('a1', true); writeGlobal('a2', true); writeGlobal('a3', true);
    await advance(1500);
    assert.equal(requests.length, 1);
    assert.deepEqual(Object.keys(requests[0].globalVariables).sort(), ['a1', 'a2', 'a3']);
    done(s);
});

test('a deferEmit write that changes a value also asks for a soon sync (m1)', async () => {
    const { s, requests, soon } = boot();
    writeGlobal('triage_complete', true, { deferEmit: true });
    assert.equal(soon.length, 1);
    await advance(1500);
    assert.equal(sent(requests, 'triage_complete').length, 1);
    done(s);
});

test('the once-trigger fired latch gets a soon sync (m1)', async () => {
    const { s, requests, soon, d } = boot();
    const handle = installScenarioTriggers({
        scenario: { triggers: [{ id: 't1', on: 'door_opened', actions: [{ type: 'noop' }] }] },
        dispatcher: d, applyActions: () => {}
    });
    d.emit('game_loaded', {});
    d.emit('door_opened', {});
    assert.equal(window.gameState.globalVariables[firedKey('t1')], true);
    assert.equal(soon.length, 1, 'latch asked for a soon sync');
    await advance(1500);
    assert.equal(sent(requests, firedKey('t1')).length, 1, 'latch reached the server');
    handle.uninstall();
    done(s);
});

test('direct assign plus emit (minigame setGlobalAndNotify fallback) asks for a soon sync (M1)', async () => {
    const { s, requests, soon, d } = boot({ wire: true });
    // what dual-auth, infusion-pump, siem and the other minigame copies do when npcManager.setGlobalVariable is absent
    const old = window.gameState.globalVariables.network_isolated;
    window.gameState.globalVariables.network_isolated = true;
    d.emit('global_variable_changed:network_isolated', { name: 'network_isolated', value: true, oldValue: old });
    assert.equal(soon.length, 1);
    await advance(1500);
    const hits = sent(requests, 'network_isolated');
    assert.equal(hits.length, 1);
    assert.deepEqual(Object.keys(hits[0].globalVariables), ['network_isolated'], 'delta only');
    done(s);
});

test('installGlobalSyncSoon subscribes once per dispatcher', () => {
    const { s, soon, d } = boot();
    assert.equal(installGlobalSyncSoon(d), true);
    assert.equal(installGlobalSyncSoon(d), true);
    d.emit('global_variable_changed:x', { value: 1 });
    assert.equal(soon.length, 1, 'one listener, one request');
    window.eventDispatcher = null;
    assert.equal(installGlobalSyncSoon(null), false);
    done(s);
});

test('a timer setGlobal (gameState set before writeGlobal) gets a soon sync via the emit (m2)', async () => {
    const { s, requests, soon } = boot({ wire: true });
    ScenarioTimerDispatcher.prototype._executeSetGlobal.call({}, { timer_flag: true });
    assert.ok(soon.length >= 1);
    await advance(1500);
    assert.equal(sent(requests, 'timer_flag').length, 1);
    done(s);
});

test('without the listener a timer setGlobal gets no soon sync (what m2 was)', async () => {
    const { s, soon } = boot({ wire: false });
    ScenarioTimerDispatcher.prototype._executeSetGlobal.call({}, { timer_flag: true });
    assert.equal(soon.length, 0);
    done(s);
});
