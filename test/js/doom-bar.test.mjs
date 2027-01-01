// The doom bar's browser runtime (DOOM_BAR_DESIGN.md sections 3.3, 3.4, 3.6; packet DB-D1): the opt-in gate
// (DT2, DT3, DT9, DT11, DT12), a verdict answer that crosses a mark, mark-then-run, clientTs ordering, the
// one-at-a-time request queue (replay of lost rises in order, retry on network failure only), the pauseIn and
// visibility cases of section 3.3, and held toasts before `showWhen`. The doom routes are stubbed.
// Run with: bin/test-js test/js/doom-bar.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

for (const k of ['log', 'info', 'debug']) console[k] = () => {};
const warns = [];
console.warn = (...a) => warns.push(a.join(' '));

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'doom-bar-test-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = (s) => s.replace(/'\.\/(api-client|config|global-writer|vm-context-pause|doom-strings|doom-model|player-idle)\.js'/g, "'./$1.mjs'");
const url = (n) => pathToFileURL(join(dir, n)).href;

// ---- DT3: import every new module in a bare context: no side effects --------------------------------------
const keysBefore = Object.keys(globalThis).sort().join();
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('systems/global-writer.js', 'global-writer.mjs', toMjs);
copy('systems/vm-context-pause.js', 'vm-context-pause.mjs', toMjs);
copy('systems/doom-strings.js', 'doom-strings.mjs', toMjs);
copy('systems/doom-model.js', 'doom-model.mjs', toMjs);
copy('systems/player-idle.js', 'player-idle.mjs', toMjs);
copy('systems/doom-bar.js', 'doom-bar.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);
const Doom = await import(url('doom-bar.mjs'));
await import(url('doom-strings.mjs'));
await import(url('doom-model.mjs'));
const keysAfter = Object.keys(globalThis).sort().join();
globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } }; // state-sync's config reads it
const { StateSync } = await import(url('state-sync.mjs'));
delete globalThis.window;

test('DT3: importing the new modules touches nothing', () => {
    assert.equal(keysAfter, keysBefore);
    assert.equal(globalThis.window, undefined);
    assert.equal(typeof Doom.installDoomBar, 'function');
});

// ---- harness ----------------------------------------------------------------------------------------------
const listeners = {};
let intervals = 0;
let timeouts = [];
let fetches = 0;
let alerts = [];
let applied = [];
let applyHook = null;
let emitted = [];
const dispatcher = {
    on(e, fn) { (listeners[e] ||= []).push(fn); },
    off(e, fn) { listeners[e] = (listeners[e] || []).filter((f) => f !== fn); },
    emit(e, d) { emitted.push([e, d]); for (const f of listeners[e] || []) f(d); }
};
const realSetInterval = globalThis.setInterval;
const realSetTimeout = globalThis.setTimeout;
const realClear = globalThis.clearInterval;
globalThis.fetch = async () => { fetches += 1; throw new Error('no network in this test'); };
const winListeners = {};
function reset(extra = {}) {
    for (const k of Object.keys(listeners)) delete listeners[k];
    intervals = 0; timeouts = []; fetches = 0; alerts = []; applied = []; applyHook = null; emitted = []; warns.length = 0;
    globalThis.window = {
        breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' },
        gameState: { globalVariables: {} },
        eventDispatcher: dispatcher,
        gameAlert: (text, type, title, ms, options) => alerts.push({ text, type, title, options }),
        applyActions: async (actions, opts) => { if (applyHook) applyHook(actions, opts); applied.push({ actions, opts }); },
        addEventListener(e, fn) { (winListeners[e] ||= []).push(fn); },
        removeEventListener(e, fn) { winListeners[e] = (winListeners[e] || []).filter((f) => f !== fn); },
        MinigameFramework: { currentMinigame: null },
        ...extra
    };
    for (const k of Object.keys(winListeners)) delete winListeners[k];
    globalThis.document = { hidden: false };
    globalThis.setInterval = (fn, ms) => { intervals += 1; return realSetInterval(fn, 1e9); };
    globalThis.clearInterval = realClear;
}
const sleep = (ms) => new Promise((r) => realSetTimeout(r, ms));
const globalsOf = () => window.gameState.globalVariables;

const DOOM = {
    label: 'Tide', max: 100, start: 10, style: 'tide', display: { format: 'percent' }, strings: {},
    thresholds: [{ id: 'stirs', at: 30, label: 'The circle stirs', icon: 'eye' }, { id: 'bells', at: 60, label: 'The bells ring', icon: 'alarm' }]
};
const withDrift = (pauseIn) => ({ ...DOOM, drift: { on: true, pauseIn } });
const install = (doom, extra = {}) => Doom.installDoomBar({ scenario: { doom, ...extra.scenario }, dispatcher, api: extra.api, tickMs: 20, riseFoldMs: 20, retryBaseMs: 5, retryMaxMs: 20, ...extra.opts });

// ---- DT9 and DT2: the gate -------------------------------------------------------------------------------
test('DT9: {}, doom null and doom [] install nothing; doom { max: 10 } installs', () => {
    for (const scenario of [{}, { doom: null }, { doom: [] }, { doom: 'x' }, { doom: 3 }]) {
        reset();
        assert.equal(Doom.installDoomBar({ scenario, dispatcher }), null);
        assert.equal(window.doomBar, undefined);
    }
    reset();
    const h = install({ max: 10 });
    assert.ok(h);
    assert.equal(window.doomBar, h);
    assert.equal(h.getView().level, 0);
    h.uninstall();
    assert.equal(window.doomBar, undefined);
});

test('DT2: no doom block, with and without a saved game: no listener, window key, interval, fetch or global write', () => {
    for (const scenario of [{}, { savedDoom: { level: 50, crossed: ['stirs'], recent: [], effects: [{ token: 'doom:stirs', actions: [] }], applied: {} } }]) {
        reset();
        const keys = Object.keys(window).sort().join();
        const before = JSON.stringify(globalsOf());
        assert.equal(Doom.installDoomBar({ scenario, dispatcher }), null);
        assert.equal(Object.keys(window).sort().join(), keys);
        assert.equal(JSON.stringify(globalsOf()), before);
        assert.deepEqual(listeners, {});
        assert.deepEqual(winListeners, {});
        assert.equal(intervals, 0);
        assert.equal(fetches, 0);
        assert.equal(emitted.length, 0);
        assert.equal(globalThis.document.body, undefined);
    }
});

test('a doom scenario without drift starts no interval and one with drift starts exactly one', () => {
    reset();
    install(DOOM).uninstall();
    assert.equal(intervals, 0);
    reset();
    install(withDrift(['vm'])).uninstall();
    assert.equal(intervals, 1);
});

// ---- DT11: the ink tag and the action in a scenario without doom -------------------------------------------
test('DT11: #doom_add:x in a chat with no doom block warns and does nothing else', async () => {
    reset({ NPCGameBridge: {} });
    copy('utils/parse-literal.js', 'parse-literal.mjs');
    copy('utils/room-display-name.js', 'room-display-name.mjs');
    copy('utils/global-condition.js', 'global-condition.mjs', (s) => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
    copy('utils/portrait-variants.js', 'portrait-variants.mjs', (s) => s.replace("'./global-condition.js'", "'./global-condition.mjs'"));
    copy('systems/combat-input.js', 'combat-input.mjs');
    copy('minigames/helpers/chat-helpers.js', 'chat-helpers.mjs', (s) => s
        .replace("'../../utils/room-display-name.js'", "'./room-display-name.mjs'")
        .replace("'../../utils/portrait-variants.js'", "'./portrait-variants.mjs'")
        .replace("'../../systems/combat-input.js'", "'./combat-input.mjs'"));
    const { processGameActionTags } = await import(url('chat-helpers.mjs'));
    const before = JSON.stringify(globalsOf());
    const results = await processGameActionTags(['doom_add:wrong_call'], null);
    assert.equal(results.length, 1);
    assert.equal(results[0].success, false);
    assert.equal(JSON.stringify(globalsOf()), before);
    assert.equal(fetches, 0);
    assert.ok(warns.some((w) => /doom_add/.test(w)));
    // and with a bar installed the tag takes the client path
    const sent = [];
    const h = install(DOOM, { api: { post: async (ep, body) => { sent.push([ep, body]); return { applied: true }; } } });
    const r2 = await processGameActionTags(['doom_add:wrong_call'], null);
    assert.equal(r2[0].success, true);
    await sleep(5);
    assert.deepEqual(sent, [['/doom/add', { source: 'wrong_call', n: 1 }]]);
    h.uninstall();
});

// ---- DT12: applyServerWrites ---------------------------------------------------------------------------------
test('DT12: applyServerWrites without doom calls nothing new; with doom and no bar it does not throw; with a bar it is called', () => {
    reset();
    const sync = new StateSync();
    sync.writeGlobal = null;
    let calls = 0;
    window.doomBar = { applyAnswer() { calls += 1; } };
    sync.applyServerWrites({ serverGlobals: { doom_level: 12 } }, 5);
    assert.equal(calls, 0);
    assert.equal(globalsOf().doom_level, 12);
    delete window.doomBar;
    assert.doesNotThrow(() => sync.applyServerWrites({ doom: { level: 12 }, serverGlobals: {} }, 6));
    let seen = null;
    window.doomBar = { applyAnswer(a, ts) { seen = [a.doom.level, ts]; } };
    sync.applyServerWrites({ doom: { level: 40 } }, 7);
    assert.deepEqual(seen, [40, 7]);
});

// ---- crossing from a verdict answer, mark then run, ordering -------------------------------------------------
function wired() {
    const sync = new StateSync();
    window.stateSync = sync;
    sync.sync = () => {};
    return sync;
}
const verdictAnswer = (level, crossed, recent, effects = []) => ({
    serverGlobals: { doom_level: level, ...Object.fromEntries(crossed.map((c) => [`doom_threshold_${c}`, true])) },
    doom: { level, crossed, recent },
    doomEffects: effects
});

test('a mark passed and dropped below in one answer is silent until the tide is back at it', async () => {
    reset();
    const sync = wired();
    install(DOOM);
    const eff = [{ token: 'doom:stirs', actions: [], toast: 'Something stirs below.' }];
    const up = { source: 'wrong', amount: 25, reason: 'Wrong call', level: 35 };
    const down = { source: 'helped', amount: -12, reason: 'Right call', level: 23 };
    const marks = () => alerts.filter((a) => a.title === 'The circle stirs').length;
    sync.applyServerWrites(verdictAnswer(23, ['stirs'], [up, down], eff), sync.nextClientTs());
    await sleep(40);
    assert.equal(marks(), 0, 'the tide is under the mark');
    assert.equal(emitted.filter(([e]) => e === 'doom_threshold:stirs').length, 1, 'its events still fire');
    assert.equal(globalsOf().doom_threshold_stirs, true);
    sync.applyServerWrites(verdictAnswer(25, ['stirs'], [up, down, { source: 'shot', amount: 2, reason: 'Shot', level: 25 }]), sync.nextClientTs());
    await sleep(40);
    assert.equal(marks(), 0, 'still under it');
    sync.applyServerWrites(verdictAnswer(33, ['stirs'], [down, { source: 'shot', amount: 2, reason: 'Shot', level: 25 }, { source: 'wrong', amount: 8, reason: 'Wrong call', level: 33 }]), sync.nextClientTs());
    await sleep(40);
    assert.equal(marks(), 1, 'back at it: said once');
    assert.equal(emitted.filter(([e]) => e === 'doom_threshold:stirs').length, 1, 'no second event');
});

test('a no-drift crossing from a verdict answer: the view moves, globals land, the effect runs once with source deduction_server', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    const eff = [{ token: 'doom:stirs', actions: [{ type: 'unlock_door', room_id: 'culvert' }], toast: 'Something stirs below.' }];
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], [{ source: 'wrong', amount: 25, reason: 'Wrong call', level: 35 }], eff), sync.nextClientTs());
    await sleep(5);
    assert.equal(h.getView().level, 35);
    assert.deepEqual(h.getView().crossed, ['stirs']);
    assert.equal(globalsOf().doom_level, 35);
    assert.equal(globalsOf().doom_threshold_stirs, true);
    assert.equal(applied.length, 1);
    assert.deepEqual(applied[0].opts, { source: 'deduction_server' });
    assert.equal(globalsOf()['doom_ran:doom:stirs'], true);
    // the crossing toast: label as the title, the effect's line as the body; the rise toast follows the fold window
    assert.ok(alerts.some((a) => a.title === 'The circle stirs' && a.text === 'Something stirs below.'));
    const thr = emitted.filter(([e]) => e === 'doom_threshold');
    assert.equal(thr.length, 1);
    await sleep(40);
    assert.ok(alerts.some((a) => a.title === 'Tide rises' && a.text === 'Wrong call'));
    // the same answer again (a lost-ack replay) changes nothing: no second run, no second toast
    const n = alerts.length;
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], [{ source: 'wrong', amount: 25, reason: 'Wrong call', level: 35 }], eff), sync.nextClientTs());
    await sleep(40);
    assert.equal(applied.length, 1);
    assert.equal(alerts.length, n);
    h.uninstall();
});

test('mark then run: doom_ran:<token> is true before applyActions is called, and a marked effect never runs', async () => {
    reset();
    wired();
    const h = install(DOOM);
    let markedAtRun = null;
    applyHook = () => { markedAtRun = globalsOf()['doom_ran:doom:bells']; };
    await h.runEffects([{ token: 'doom:bells', actions: [{ type: 'set_global', key: 'x', value: true }] }]);
    assert.equal(markedAtRun, true);
    await h.runEffects([{ token: 'doom:bells', actions: [{ type: 'set_global', key: 'x', value: true }] }]);
    assert.equal(applied.length, 1);
    // a toast-only effect (no actions) is marked and runs nothing
    await h.runEffects([{ token: 'doom:stirs', actions: [], toast: 'x' }]);
    assert.equal(globalsOf()['doom_ran:doom:stirs'], true);
    assert.equal(applied.length, 1);
    h.uninstall();
});

test('on load: pending savedDoom effects run once (mark then run), the bar shows the saved level with no toast or event', async () => {
    reset();
    wired();
    const saved = { level: 62, crossed: ['stirs', 'bells'], recent: [], applied: {}, effects: [{ token: 'doom:bells', actions: [{ type: 'hint', message: 'm' }], toast: 'Bells.' }, { token: 'doom:stirs', actions: [] }] };
    const h = install(DOOM, { scenario: { savedDoom: saved } });
    assert.equal(h.getView().level, 62);
    dispatcher.emit('game_loaded', {});
    await sleep(10);
    assert.equal(applied.length, 1);
    assert.equal(alerts.length, 0);
    assert.equal(emitted.filter(([e]) => e === 'doom_changed' || e === 'doom_threshold').length, 0);
    dispatcher.emit('game_loaded', {});
    await sleep(10);
    assert.equal(applied.length, 1);
    h.uninstall();
});

test('clientTs ordering: an older answer landing late never reverts the view, but its effects still run', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    const older = verdictAnswer(35, ['stirs'], [{ source: 'a', amount: 25, reason: 'r', level: 35 }], [{ token: 'doom:stirs', actions: [{ type: 'hint', message: 'm' }] }]);
    const newer = verdictAnswer(65, ['stirs', 'bells'], [{ source: 'a', amount: 25, reason: 'r', level: 35 }, { source: 'b', amount: 30, reason: 's', level: 65 }]);
    sync.applyServerWrites(newer, 200);
    sync.applyServerWrites(older, 100);
    await sleep(5);
    assert.equal(h.getView().level, 65);
    assert.deepEqual(h.getView().crossed, ['stirs', 'bells']);
    assert.equal(globalsOf().doom_level, 65);
    assert.equal(applied.length, 1, "the older answer's effect is not dropped");
    // the toast for 'stirs' still shows once, from the older answer's effect or the newer view, never twice
    assert.equal(emitted.filter(([e, d]) => e === 'doom_threshold' && d.id === 'stirs').length, 1);
    h.uninstall();
});

test('D-m3: the server rev orders answers: an older-stamped answer with a newer rev is applied, a newer-stamped one with an older rev is not', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    const tick = { ...verdictAnswer(30, [], []), doom: { level: 30, crossed: [], recent: [], rev: 2 } };
    const add = { ...verdictAnswer(35, [], [{ source: 'a', amount: 5, reason: 'r', level: 35 }]), doom: { level: 35, crossed: [], recent: [{ source: 'a', amount: 5, reason: 'r', level: 35 }], rev: 3 } };
    // the add was sent first (clientTs 100) but ran after the tick (clientTs 200): the clientTs rule would drop it
    sync.applyServerWrites(tick, 200);
    sync.applyServerWrites(add, 100);
    await sleep(5);
    assert.equal(h.getView().level, 35, 'the newer rev wins whatever its clientTs');
    const stale = { ...verdictAnswer(30, [], []), doom: { level: 30, crossed: [], recent: [], rev: 2 } };
    sync.applyServerWrites(stale, 300);
    await sleep(5);
    assert.equal(h.getView().level, 35, 'an older rev never reverts the view, even with a newer clientTs');
    h.uninstall();
});

// ---- the queue --------------------------------------------------------------------------------------------
function stubApi({ failFirst = 0, status = null, delay = 3 } = {}) {
    const log = { calls: [], active: 0, maxActive: 0, fails: failFirst };
    return {
        log,
        async post(endpoint, body) {
            log.calls.push([endpoint, body]);
            log.active += 1; log.maxActive = Math.max(log.maxActive, log.active);
            await sleep(delay);
            log.active -= 1;
            if (log.fails > 0) { log.fails -= 1; const e = new Error('offline'); if (status) e.status = status; throw e; }
            return { applied: true };
        }
    };
}

test('offline replay: two lost rises are re-sent at load, n = 1 then n = 2, one request at a time', async () => {
    reset();
    wired();
    globalsOf()['doom_sent:wrong_call'] = 2;
    globalsOf()['doom_sent:right_call'] = 3;
    const api = stubApi();
    const h = install(DOOM, { api, scenario: { savedDoom: { level: 10, crossed: [], recent: [], effects: [], applied: { right_call: 1 } } } });
    dispatcher.emit('game_loaded', {});
    await sleep(60);
    assert.deepEqual(api.log.calls.map(([, b]) => `${b.source}:${b.n}`).sort(), ['right_call:2', 'right_call:3', 'wrong_call:1', 'wrong_call:2']);
    const idx = (s) => api.log.calls.findIndex(([, b]) => `${b.source}:${b.n}` === s);
    assert.ok(idx('wrong_call:1') < idx('wrong_call:2'));
    assert.ok(idx('right_call:2') < idx('right_call:3'));
    assert.equal(api.log.maxActive, 1, 'one doom/add in flight at a time');
    // a second load adds nothing already queued or sent... the same lost ones would be replayed, but never doubled in the queue
    h.uninstall();
});

test('addSource counts doom_sent:<source> before the request and sends n; two quick adds go out in order, one at a time', async () => {
    reset();
    wired();
    const api = stubApi({ delay: 10 });
    const h = install(DOOM, { api });
    assert.equal(h.addSource('wrong_call'), true);
    assert.equal(globalsOf()['doom_sent:wrong_call'], 1, 'written before the POST resolves');
    h.addSource('wrong_call');
    h.addSource('right_call');
    await sleep(80);
    assert.deepEqual(api.log.calls, [['/doom/add', { source: 'wrong_call', n: 1 }], ['/doom/add', { source: 'wrong_call', n: 2 }], ['/doom/add', { source: 'right_call', n: 1 }]]);
    assert.equal(api.log.maxActive, 1);
    assert.equal(globalsOf()['doom_sent:wrong_call'], 2);
    assert.equal(h.addSource(''), false);
    h.uninstall();
});

test('onSourceAnswer: the hook gets each delivered answer for its source only, and its remover stops it', async () => {
    reset();
    wired();
    const api = stubApi();
    const h = install(DOOM, { api });
    const got = [];
    const off = h.onSourceAnswer('seen_fight', (a) => got.push(a));
    h.addSource('seen_fight');
    h.addSource('wrong_call');
    await sleep(40);
    assert.deepEqual(got, [{ applied: true }]);
    off();
    h.addSource('seen_fight');
    await sleep(40);
    assert.equal(got.length, 1);
    h.uninstall();
});

test('saveGlobal writes a global and asks for a sync, as doom_sent is saved', () => {
    let synced = 0;
    reset({ stateSync: { sync: () => { synced += 1; }, requestSoon: () => {} } });
    const h = install(DOOM);
    h.saveGlobal('doom_witness_told', true);
    assert.equal(globalsOf().doom_witness_told, true);
    assert.equal(synced, 1);
    h.uninstall();
});

test('a network failure retries with back-off and holds the queue; the same n is re-sent, never skipped', async () => {
    reset();
    wired();
    const api = stubApi({ failFirst: 2 });
    const h = install(DOOM, { api });
    h.addSource('wrong_call');
    h.addSource('wrong_call');
    await sleep(120);
    assert.deepEqual(api.log.calls.map(([, b]) => b.n), [1, 1, 1, 2]);
    assert.equal(h.queueLength(), 0);
    h.uninstall();
});

test('D-M1: a reload before doom_sent synced (sent behind applied) never re-uses an n the server answered "done"', async () => {
    reset();
    wired();
    // The POST for n = 2 landed (applied 2), but the reload came before the count of 2 was saved.
    globalsOf()['doom_sent:wrong_call'] = 1;
    const api = stubApi();
    const h = install(DOOM, { api, scenario: { savedDoom: { level: 10, crossed: [], recent: [], effects: [], applied: { wrong_call: 2, right_call: 1 } } } });
    assert.equal(h.addSource('right_call'), true, 'a source with no doom_sent at all is numbered past applied too');
    dispatcher.emit('game_loaded', {});
    assert.equal(globalsOf()['doom_sent:wrong_call'], 2, 'replay catches the saved count up to applied');
    assert.equal(h.addSource('wrong_call'), true);
    await sleep(60);
    assert.deepEqual(api.log.calls.map(([, b]) => `${b.source}:${b.n}`).sort(), ['right_call:2', 'wrong_call:3']);
    assert.equal(globalsOf()['doom_sent:wrong_call'], 3);
    h.uninstall();
});

test('D-M1: an answer\'s doom.applied raises the next n even when doom_sent is behind', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    sync.applyServerWrites({ doom: { level: 20, crossed: [], recent: [], applied: { wrong_call: 4 } } }, 1);
    h.addSource('wrong_call');
    await sleep(40);
    assert.equal(globalsOf()['doom_sent:wrong_call'], 5);
    h.uninstall();
});

test('a 5xx answer is retried with back-off like a network failure; a 4xx stays final', async () => {
    reset();
    wired();
    const api = stubApi({ failFirst: 2, status: 503 });
    const h = install(DOOM, { api });
    h.addSource('wrong_call');
    await sleep(120);
    assert.deepEqual(api.log.calls.map(([, b]) => b.n), [1, 1, 1]);
    assert.equal(h.queueLength(), 0);
    h.uninstall();
});

test('an HTTP error (a 4xx, and any status) is final: the request is dropped and the queue moves on', async () => {
    reset();
    wired();
    const api = stubApi({ failFirst: 1, status: 422 });
    const h = install(DOOM, { api });
    h.addSource('a');
    h.addSource('b');
    await sleep(60);
    assert.deepEqual(api.log.calls.map(([, b]) => `${b.source}:${b.n}`), ['a:1', 'b:1']);
    assert.equal(h.queueLength(), 0);
    h.uninstall();
});

test("a doom/add answer reaches the bar through applyServerWrites with the dispatch clientTs", async () => {
    reset();
    const sync = wired();
    const seen = [];
    const orig = sync.applyServerWrites.bind(sync);
    sync.applyServerWrites = (a, ts) => { seen.push(ts); return orig(a, ts); };
    let stamp = null;
    const nct = sync.nextClientTs.bind(sync);
    sync.nextClientTs = () => { stamp = nct(); return stamp; };
    const api = { async post() { return { applied: true, ...verdictAnswer(20, [], [{ source: 'w', amount: 10, reason: 'r', level: 20 }]) }; } };
    const h = install(DOOM, { api });
    h.addSource('w');
    await sleep(20);
    assert.deepEqual(seen, [stamp]);
    assert.equal(h.getView().level, 20);
    assert.equal(globalsOf().doom_level, 20);
    h.uninstall();
});

// ---- pauseIn and visibility (section 3.3) ---------------------------------------------------------------------
function tickCounter() {
    const calls = [];
    return { calls, async post(ep) { calls.push(ep); return undefined; } };
}
async function ticks(pauseIn, setup) {
    reset();
    wired();
    const api = tickCounter();
    const ctx = { vm: false, minigame: null };
    const h = install(withDrift(pauseIn), { api, opts: { vmActive: () => ctx.vm, currentMinigame: () => ctx.minigame } });
    setup(ctx);
    await h.tickNow();
    const n = api.calls.length;
    const why = h.pausedBy();
    h.uninstall();
    return { n, why };
}

test('pauseIn and visibility: hidden never ticks (any pauseIn); vm (launcher, blur) pauses only with "vm"; chat and minigame as named', async () => {
    // hidden: any pauseIn, including []
    for (const p of [['vm'], [], ['conversation', 'minigame']]) {
        const r = await ticks(p, () => { document.hidden = true; });
        assert.equal(r.n, 0, `hidden with ${JSON.stringify(p)}`);
        assert.equal(r.why, 'hidden');
        document.hidden = false;
    }
    // the VM context (launcher open, window blurred) pauses with the default ['vm']
    assert.deepEqual(await ticks(['vm'], (c) => { c.vm = true; }), { n: 0, why: 'vm' });
    // ... and keeps ticking with pauseIn: [] (blurred or launcher)
    assert.deepEqual(await ticks([], (c) => { c.vm = true; }), { n: 1, why: null });
    // conversation: paused in a person or phone chat, running in another minigame
    assert.equal((await ticks(['conversation'], (c) => { c.minigame = { _sceneType: 'person-chat' }; })).n, 0);
    assert.equal((await ticks(['conversation'], (c) => { c.minigame = { _sceneType: 'phone-chat' }; })).n, 0);
    assert.equal((await ticks(['conversation'], (c) => { c.minigame = { _sceneType: 'lockpicking' }; })).n, 1);
    // minigame: the reverse
    assert.equal((await ticks(['minigame'], (c) => { c.minigame = { _sceneType: 'lockpicking' }; })).n, 0);
    assert.equal((await ticks(['minigame'], (c) => { c.minigame = { _sceneType: 'person-chat' }; })).n, 1);
    assert.equal((await ticks(['minigame'], () => {})).n, 1);
    // a minigame already closing does not pause
    assert.equal((await ticks(['minigame'], (c) => { c.minigame = { _sceneType: 'lockpicking', _ending: true }; })).n, 1);
    // the default is ['vm'] when the public view carries no pauseIn
    reset(); wired();
    const api = tickCounter();
    const h = install({ ...DOOM, drift: { on: true } }, { api, opts: { vmActive: () => true } });
    await h.tickNow();
    assert.equal(api.calls.length, 0);
    h.uninstall();
});

test('the real vm-context signals: a hidden document, a lost focus and an open launcher pause "vm"; none pauses []', async () => {
    reset();
    wired();
    const vmc = await import(url('vm-context-pause.mjs'));
    assert.equal(vmc.isVmContextActive({ framework: null, vmControlsWidget: null, document: { hidden: false }, blurred: false }), false);
    assert.equal(vmc.isVmContextActive({ framework: null, vmControlsWidget: null, document: { hidden: false }, blurred: true }), true);
    assert.equal(vmc.isVmContextActive({ framework: { currentMinigame: { _sceneType: 'vm-launcher' } }, document: { hidden: false }, blurred: false }), true);
    // wired through the runtime's default: the launcher open in MinigameFramework pauses ['vm'] but not []
    window.MinigameFramework.currentMinigame = { _sceneType: 'vm-launcher' };
    const a = tickCounter();
    const h1 = install(withDrift(['vm']), { api: a });
    await h1.tickNow();
    assert.equal(a.calls.length, 0);
    h1.uninstall();
    const b = tickCounter();
    const h2 = install(withDrift([]), { api: b });
    await h2.tickNow();
    assert.equal(b.calls.length, 1);
    h2.uninstall();
});

test('the ticker fires on its interval, only one tick is in flight, a tick answer with doom reaches the bar, a failure is ignored', async () => {
    reset();
    const sync = wired();
    let release;
    const gate = new Promise((r) => { release = r; });
    let calls = 0;
    const api = { async post(ep) { calls += 1; await gate; return { ok: true, ...verdictAnswer(11, [], []) }; } };
    const h = install(withDrift([]), { api });
    const first = h.tickNow();
    assert.equal(await h.tickNow(), false, 'a second tick while one is in flight is skipped');
    release();
    await first;
    assert.equal(calls, 1);
    assert.equal(h.getView().level, 11);
    assert.equal(globalsOf().doom_level, 11);
    const failing = { async post() { throw new Error('boom'); } };
    h.uninstall();
    const h2 = install(withDrift([]), { api: failing });
    await assert.doesNotReject(h2.tickNow());
    assert.equal(h2.getView().level, 10);
    h2.uninstall();
});

test('a doom scenario without drift never ticks, even forced', async () => {
    reset(); wired();
    const api = tickCounter();
    const h = install(DOOM, { api });
    assert.equal(await h.tickNow({ force: true }), false);
    assert.equal(api.calls.length, 0);
    h.uninstall();
});

// ---- doom_threshold:<id> beside doom_threshold (design 4) -----------------------------------------------------
test('a crossing emits doom_threshold then doom_threshold:<id> with the same data, once each, even on a replayed answer', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    const eff = [{ token: 'doom:stirs', actions: [{ type: 'hint', message: 'm' }], toast: 'Stirs.' }];
    const ans = () => verdictAnswer(35, ['stirs'], [{ source: 'wrong', amount: 25, reason: 'Wrong call', level: 35 }], eff);
    sync.applyServerWrites(ans(), sync.nextClientTs());
    await sleep(5);
    sync.applyServerWrites(ans(), sync.nextClientTs()); // a lost-ack replay
    await sleep(40);
    const got = emitted.filter(([e]) => e.startsWith('doom_threshold'));
    assert.deepEqual(got.map(([e]) => e), ['doom_threshold', 'doom_threshold:stirs']);
    assert.deepEqual(got[1][1], got[0][1]);
    assert.equal(got[1][1].id, 'stirs');
    h.uninstall();
});

test('held marks (bar hidden) emit both events once each, in at order, with held true', async () => {
    reset();
    const sync = wired();
    const h = install({ ...DOOM, showWhen: 'briefing_done' });
    assert.equal(h.isShown(), false);
    sync.applyServerWrites(verdictAnswer(75, ['bells', 'stirs'], [{ source: 'a', amount: 65, reason: 'r', level: 75 }]), 1);
    await sleep(40);
    const got = emitted.filter(([e]) => e.startsWith('doom_threshold')).map(([e, d]) => [e, d.id, d.held]);
    assert.deepEqual(got, [['doom_threshold', 'stirs', true], ['doom_threshold:stirs', 'stirs', true], ['doom_threshold', 'bells', true], ['doom_threshold:bells', 'bells', true]]);
    h.uninstall();
});

// ---- showWhen and held toasts ---------------------------------------------------------------------------------
test('before showWhen, levels and effects still move but toasts are held; when it turns true they show once, marks in `at` order, rises folded', async () => {
    reset();
    const sync = wired();
    const h = install({ ...DOOM, showWhen: 'briefing_done' });
    assert.equal(h.isShown(), false);
    const e1 = [{ token: 'doom:stirs', actions: [{ type: 'hint', message: 'a' }], toast: 'Stirs.' }];
    const e2 = [{ token: 'doom:bells', actions: [{ type: 'hint', message: 'b' }], toast: 'Bells.' }];
    // the higher mark arrives first: the held list is still shown in `at` order
    sync.applyServerWrites(verdictAnswer(65, ['bells'], [{ source: 'a', amount: 55, reason: 'First reason.', level: 65 }], e2), 1);
    sync.applyServerWrites(verdictAnswer(75, ['bells', 'stirs'], [{ source: 'a', amount: 55, reason: 'First reason.', level: 65 }, { source: 'b', amount: 10, reason: 'Second reason.', level: 75 }], e1), 2);
    await sleep(40);
    assert.equal(h.getView().level, 75, 'the level moved');
    assert.equal(applied.length, 2, 'both effects ran while the bar was hidden');
    assert.equal(alerts.length, 0, 'no toast yet');
    assert.deepEqual(emitted.filter(([e]) => e === 'doom_threshold').map(([, x]) => [x.id, x.held]), [['bells', true], ['stirs', true]]);
    // showWhen turns true
    const before = emitted.length;
    window.gameState.globalVariables.briefing_done = true;
    dispatcher.emit('global_variable_changed:briefing_done', { name: 'briefing_done', value: true });
    assert.equal(h.isShown(), true);
    const titles = alerts.map((a) => a.title);
    assert.deepEqual(titles, ['Tide rises by 65', 'The circle stirs', 'The bells ring']);
    assert.equal(alerts[0].text, 'First reason. Second reason.');
    assert.ok(emitted.slice(before).some(([e]) => e === 'doom_shown'));
    // not shown a second time
    dispatcher.emit('global_variable_changed:briefing_done', {});
    assert.equal(alerts.length, 3);
    h.uninstall();
});

test('showWhen already true at install, or absent: toasts are not held', async () => {
    reset();
    window.gameState.globalVariables.briefing_done = true;
    const sync = wired();
    const h = install({ ...DOOM, showWhen: 'briefing_done' });
    assert.equal(h.isShown(), true);
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], [], [{ token: 'doom:stirs', actions: [], toast: 'Stirs.' }]), 1);
    assert.equal(alerts.length, 1);
    h.uninstall();
});

test('hideWhen hides and brings back, wins over showWhen, and leaves levels, marks and toasts alone', async () => {
    reset();
    window.gameState.globalVariables.briefing_done = true;
    const sync = wired();
    const h = install({ ...DOOM, showWhen: 'briefing_done', hideWhen: 'case_over' });
    const set = (value) => {
        window.gameState.globalVariables.case_over = value;
        dispatcher.emit('global_variable_changed:case_over', { name: 'case_over', value });
    };
    const flips = () => emitted.filter(([e]) => e === 'doom_visibility').map(([, d]) => d.hidden);
    assert.equal(h.isShown(), true);
    set(true);
    assert.equal(h.isShown(), false, 'showWhen is true, hideWhen wins');
    assert.equal(h.getView().shown, false);
    assert.equal(h.isHidden(), true);
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], [], [{ token: 'doom:stirs', actions: [{ type: 'hint', message: 'a' }], toast: 'Stirs.' }]), 1);
    await sleep(40);
    assert.equal(h.getView().level, 35);
    assert.equal(applied.length, 1, 'the effect still ran');
    assert.equal(alerts.length, 1, 'the toast is not held');
    set(false);
    assert.equal(h.isShown(), true);
    assert.equal(alerts.length, 1, 'nothing is said twice');
    assert.deepEqual(flips(), [true, false]);
    h.uninstall();
});

test('hideWhen already true at load: hidden from the start; with no hideWhen nothing changes', () => {
    reset();
    window.gameState.globalVariables.case_over = true;
    wired();
    const h = install({ ...DOOM, hideWhen: 'case_over' });
    assert.equal(h.isShown(), false);
    h.uninstall();
    const plain = install(DOOM);
    assert.equal(plain.isShown(), true);
    dispatcher.emit('game_loaded', {});
    assert.equal(emitted.filter(([e]) => e === 'doom_visibility').length, 0);
    plain.uninstall();
});

test('rises within the fold window share one toast with the summed reasons', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    sync.applyServerWrites(verdictAnswer(15, [], [{ source: 'a', amount: 5, reason: 'One.', level: 15 }]), 1);
    sync.applyServerWrites(verdictAnswer(20, [], [{ source: 'a', amount: 5, reason: 'One.', level: 15 }, { source: 'b', amount: 5, reason: 'Two.', level: 20 }]), 2);
    await sleep(60);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].text, 'One. Two.');
    h.uninstall();
});

test('a quiet entry gives no toast but still emits doom_changed with it', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    const changed = [];
    dispatcher.on('doom_changed', (e) => changed.push(e));
    sync.applyServerWrites(verdictAnswer(15, [], [{ source: 'a', amount: 5, reason: 'Hush.', level: 15, quiet: true }]), 1);
    await sleep(60);
    assert.equal(alerts.length, 0);
    assert.equal(changed.length, 1);
    assert.equal(changed[0].entries.length, 1);
    h.uninstall();
});

test('a rise and a fall in one fold window are two toasts, each titled by its own sign', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    sync.applyServerWrites(verdictAnswer(20, [], [{ source: 'a', amount: 10, reason: 'Up.', level: 20 }, { source: 'b', amount: -10, reason: 'Down.', level: 10 }]), 1);
    await sleep(60);
    assert.equal(alerts.length, 2);
    assert.deepEqual(alerts.map((a) => a.text).sort(), ['Down.', 'Up.']);
    assert.notEqual(alerts[0].title, alerts[1].title);
    h.uninstall();
});

test('C-m1: a rise at the wall (level unchanged, the last three identical) still toasts; a "done" answer toasts nothing', async () => {
    reset();
    const sync = wired();
    const e = { source: 'bell', amount: 10, reason: 'Rang.', level: 100 };
    const h = install(DOOM, { scenario: { savedDoom: { level: 100, crossed: [], recent: [e, e, e], effects: [], applied: { bell: 4 } } } });
    sync.applyServerWrites({ applied: true, doom: { level: 100, crossed: [], recent: [e, e, e], applied: { bell: 5 } } }, 1);
    await sleep(60);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].text, 'Rang.');
    sync.applyServerWrites({ applied: false, reason: 'done', doom: { level: 100, crossed: [], recent: [e, e, e], applied: { bell: 5 } } }, 2);
    await sleep(60);
    assert.equal(alerts.length, 1, 'a "done" answer is not a new rise');
    h.uninstall();
});

test('bounded 5xx retries: after the tries it drops the request with a log and the queue moves on', async () => {
    reset();
    wired();
    const api = stubApi({ failFirst: 99, status: 500 });
    const h = install(DOOM, { api, opts: { retryMaxTries: 3 } });
    h.addSource('a');
    await sleep(150);
    assert.deepEqual(api.log.calls.map(([, b]) => `${b.source}:${b.n}`), ['a:1', 'a:1', 'a:1', 'a:1'], 'the first send and 3 retries');
    assert.equal(h.queueLength(), 0, 'the request is dropped, not held for good');
    assert.ok(warns.some((w) => /doom\/add a #1 failed 4 times \(500\); dropped/.test(w)));
    h.uninstall();
});

test('a dropped 5xx does not block later requests', async () => {
    reset();
    wired();
    const api = stubApi({ failFirst: 3, status: 502 });
    const h = install(DOOM, { api, opts: { retryMaxTries: 2 } });
    h.addSource('a');
    h.addSource('b');
    await sleep(150);
    assert.deepEqual(api.log.calls.map(([, b]) => `${b.source}:${b.n}`), ['a:1', 'a:1', 'a:1', 'b:1']);
    assert.equal(h.queueLength(), 0);
    h.uninstall();
});

test('a toast that folds several entries names the summed amount (summedTitle)', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    sync.applyServerWrites(verdictAnswer(15, [], [{ source: 'a', amount: 5, reason: 'One.', level: 15 }]), 1);
    sync.applyServerWrites(verdictAnswer(20, [], [{ source: 'a', amount: 5, reason: 'One.', level: 15 }, { source: 'b', amount: 5, reason: 'Two.', level: 20 }]), 2);
    await sleep(60);
    assert.equal(alerts[0].title, 'Tide rises by 10');
    sync.applyServerWrites(verdictAnswer(25, [], [{ source: 'b', amount: 5, reason: 'Two.', level: 20 }, { source: 'c', amount: 5, reason: 'Three.', level: 25 }]), 3);
    await sleep(60);
    assert.equal(alerts[1].title, 'Tide rises', 'a single entry keeps the plain title');
    h.uninstall();
});

test('newEntries finds what was appended to the last-three list', () => {
    const e = (s, l) => ({ source: s, amount: 5, level: l });
    assert.deepEqual(Doom.newEntries([], [e('a', 1)]), [e('a', 1)]);
    assert.deepEqual(Doom.newEntries([e('a', 1)], [e('a', 1), e('b', 2)]), [e('b', 2)]);
    assert.deepEqual(Doom.newEntries([e('a', 1), e('b', 2), e('c', 3)], [e('b', 2), e('c', 3), e('d', 4)]), [e('d', 4)]);
    assert.deepEqual(Doom.newEntries([e('a', 1)], [e('a', 1)]), []);
});

// ---- H-m2: a pause shorter than a tick period is not drift --------------------------------------------------------
test('H-m2: entering a pause sends a tick, leaving it sends a resume tick (gap 0), and no pause sends neither', async () => {
    reset();
    wired();
    const bodies = [];
    const api = { async post(ep, body) { bodies.push([ep, body]); return undefined; } };
    const ctx = { vm: false };
    const h = install(withDrift(['vm']), { api, opts: { tickMs: 100000, pauseWatchMs: 5, vmActive: () => ctx.vm } });
    await sleep(30);
    assert.deepEqual(bodies, [], 'no pause, no edge tick');
    ctx.vm = true;
    await sleep(30);
    assert.deepEqual(bodies, [['/doom/tick', {}]], 'the pause start closes the counted interval');
    await sleep(30);
    assert.equal(bodies.length, 1, 'no ticks while paused');
    ctx.vm = false;
    await sleep(30);
    assert.deepEqual(bodies[1], ['/doom/tick', { resume: true }], 'the pause end restarts the interval at gap 0');
    assert.equal(bodies.length, 2);
    h.uninstall();
});

// ---- H-m7, H-n1, H-n2 ---------------------------------------------------------------------------------------------
test('H-m7: the rise that caused a mark toasts before the mark does', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], [{ source: 'w', amount: 25, reason: 'Wrong call.', level: 35 }]), 1);
    assert.equal(alerts.length, 2, 'both toast at once, with no wait for the fold');
    assert.equal(alerts[0].title, 'Tide rises', 'the cause first');
    assert.match(alerts[1].text + alerts[1].title, /The circle stirs/, 'then the mark');
    h.uninstall();
});

// The mark asks to queue behind held toasts ({ after: 'held' }) only when it follows a cause toast in the same answer;
// it is always a warning. Whether it waits is the toast layer's call (a real hold queue: toast-hold-over-panels.test.mjs).
const RISE = [{ source: 'w', amount: 25, reason: 'Wrong call.', level: 35 }];
const markOf = () => alerts.find((a) => /The circle stirs/.test(a.text + a.title));

test('H-m7: a fight (nothing held) with a cause: both toast, the mark is a warning that asks to follow the cause', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], RISE), 1);
    assert.equal(alerts.length, 2);
    assert.equal(alerts[0].title, 'Tide rises', 'the cause first');
    assert.equal(alerts[1].type, 'warning');
    assert.deepEqual(alerts[1].options, { after: 'held' });
    h.uninstall();
});

test('H-m7: an idle player with a cause: still a warning that follows the cause (the predicate is the hold, not the player)', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    window.MinigameFramework.currentMinigame = null;
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], RISE), 1);
    assert.equal(markOf().type, 'warning');
    assert.deepEqual(markOf().options, { after: 'held' });
    h.uninstall();
});

test('H-m7: a chat open with a cause: the mark stays a warning (no info downgrade) and follows the cause', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], RISE), 1);
    assert.equal(alerts[0].title, 'Tide rises');
    assert.equal(alerts[1].type, 'warning');
    assert.deepEqual(alerts[1].options, { after: 'held' });
    h.uninstall();
});

test('H-m7: a busy player with no cause toast: the mark is a plain warning, shown at once', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], []), 2);
    const m = alerts.find((a) => a.type === 'warning');
    assert.ok(m, 'the mark toasts');
    assert.equal(m.options, undefined, 'no cause, nothing to follow');
    h.uninstall();
});

test('H-n1: a folded toast collapses a repeated reason', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    const e = { source: 'w', amount: 5, reason: 'Wrong call.', level: 15 };
    sync.applyServerWrites(verdictAnswer(15, [], [e]), 1);
    sync.applyServerWrites(verdictAnswer(20, [], [e, { ...e, level: 20 }]), 2);
    await sleep(60);
    assert.equal(alerts[0].text, 'Wrong call. (×2)');
    h.uninstall();
});

test('H-n2: replayLost never queues more than 20 requests for one source', async () => {
    reset();
    wired();
    window.gameState.globalVariables['doom_sent:x'] = 5000;
    const api = { async post() { return new Promise(() => {}); } };
    const h = install(DOOM, { api, scenario: { savedDoom: { level: 10, crossed: [], recent: [], effects: [], applied: {} } } });
    assert.equal(h.replayLost(), 20);
    h.uninstall();
});

// ---- L6 R1 B1: a confirm_action effect waits for an idle player (CONTRACT section 8) ----------------------
const CONFIRM_EFF = { token: 'doom:bells', actions: [{ type: 'confirm_action', text: 'Go down now?', onConfirm: [{ type: 'set_global', key: 'x', value: true }] }] };
const FAST_IDLE = { idleMs: 30, idlePollMs: 5 };

test('B1: a confirm_action effect holds while a minigame, a confirm or a first-punch fight is open, then runs once after the idle window', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM, { opts: FAST_IDLE });
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [CONFIRM_EFF]), sync.nextClientTs());
    await sleep(80);
    assert.equal(applied.length, 0, 'held behind the open conversation');
    assert.equal(globalsOf()['doom_ran:doom:bells'], undefined, 'not marked while it waits');
    // the conversation closes but an EP1 confirm opens: the idle window restarts
    window.MinigameFramework.currentMinigame = null;
    window.gameConfirmOpen = () => true;
    await sleep(60);
    assert.equal(applied.length, 0, 'held behind an open confirm');
    // the confirm closes but the fight request has not settled
    window.gameConfirmOpen = () => false;
    window.deductionRuntime = { fightBusy: () => true };
    await sleep(60);
    assert.equal(applied.length, 0, 'held behind a fight that is starting');
    window.deductionRuntime = { fightBusy: () => false };
    await sleep(15);
    assert.equal(applied.length, 0, 'not before a full idle window');
    await sleep(60);
    assert.equal(applied.length, 1, 'released once');
    assert.equal(globalsOf()['doom_ran:doom:bells'], true);
    // a replay of the same answer, and a direct runEffects, never offer it twice
    sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [CONFIRM_EFF]), sync.nextClientTs());
    await h.runEffects([CONFIRM_EFF]);
    await sleep(80);
    assert.equal(applied.length, 1);
    h.uninstall();
});

test('B1: a confirm_action effect also holds while a fight is on (a hostile in range or a recent hit), then runs once it is quiet', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM, { opts: FAST_IDLE });
    window.playerInFight = () => true;
    sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [CONFIRM_EFF]), sync.nextClientTs());
    await sleep(100);
    assert.equal(applied.length, 0, 'held over a running fight');
    assert.equal(globalsOf()['doom_ran:doom:bells'], undefined);
    window.playerInFight = () => false;
    await sleep(100);
    assert.equal(applied.length, 1, 'offered once the fight is over');
    h.uninstall();
});

test('closed case: a crossed mark latches silently (no card, nothing held), the events and the bar still move', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    globalsOf().deduction_closed = true;
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], [{ source: 'w', amount: 5, reason: 'Drift.', quiet: true, level: 35 }]), 1);
    assert.equal(markOf(), undefined, 'no "The circle stirs" card');
    assert.equal(alerts.filter((a) => a.type === 'warning').length, 0);
    assert.deepEqual(emitted.filter(([e]) => e.startsWith('doom_threshold')).map(([e, d]) => [e, d.id, d.held]), [['doom_threshold', 'stirs', false], ['doom_threshold:stirs', 'stirs', false]]);
    assert.equal(h.getView().level, 35, 'the bar still moves to the new level');
    // latched once: a replay shows nothing either
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], []), 2);
    assert.equal(markOf(), undefined);
    h.uninstall();
});

test('open case: the same crossing still shows its card', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    globalsOf().deduction_closed = false;
    sync.applyServerWrites(verdictAnswer(35, ['stirs'], []), 1);
    assert.ok(markOf(), 'the card shows while the case is open');
    h.uninstall();
});

test('B1: a replay while the effect waits queues no second wait, and an effect with no confirm_action still runs at once', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM, { opts: FAST_IDLE });
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    const plain = { token: 'doom:stirs', actions: [{ type: 'set_global', key: 'y', value: true }] };
    sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [CONFIRM_EFF]), sync.nextClientTs());
    sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [CONFIRM_EFF, plain]), sync.nextClientTs());
    await sleep(15);
    assert.equal(applied.length, 1, 'the plain effect ran at once; the confirm waits');
    assert.equal(applied[0].actions[0].type, 'set_global');
    window.MinigameFramework.currentMinigame = null;
    await sleep(90);
    assert.equal(applied.filter((a) => a.actions[0].type === 'confirm_action').length, 1);
    h.uninstall();
});

test('B1: a reload while it waits leaves no mark, so the saved effect is offered again once; a reload after it ran does not offer it', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM, { opts: FAST_IDLE });
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [CONFIRM_EFF]), sync.nextClientTs());
    await sleep(40);
    assert.equal(applied.length, 0);
    h.uninstall(); // the page goes away mid-wait: the wait ends without running
    await sleep(40);
    assert.equal(applied.length, 0, 'the old wait never runs after uninstall');
    assert.equal(globalsOf()['doom_ran:doom:bells'], undefined);
    // the reload: same globals (nothing was marked), the server's saved effects, an idle player
    window.MinigameFramework.currentMinigame = null;
    const saved = { level: 65, crossed: ['stirs', 'bells'], recent: [], effects: [CONFIRM_EFF], applied: {} };
    const h2 = install(DOOM, { opts: FAST_IDLE, scenario: { savedDoom: saved } });
    listeners.game_loaded.forEach((f) => f());
    await sleep(15);
    assert.equal(applied.length, 0, 'waits its idle window after the load too');
    await sleep(70);
    assert.equal(applied.length, 1);
    h2.uninstall();
    // a second reload, now marked: nothing
    const h3 = install(DOOM, { opts: FAST_IDLE, scenario: { savedDoom: saved } });
    listeners.game_loaded.forEach((f) => f());
    await sleep(90);
    assert.equal(applied.length, 1);
    h3.uninstall();
});

test('a pause edge that lands while a tick is in flight is retried, not lost', async () => {
    reset();
    wired();
    const bodies = [];
    const api = { async post(ep, body) { bodies.push([ep, body]); await sleep(40); return undefined; } };
    const ctx = { vm: false };
    const h = install(withDrift(['vm']), { api, opts: { tickMs: 100000, pauseWatchMs: 5, vmActive: () => ctx.vm } });
    const first = h.tickNow();
    ctx.vm = true; // the pause begins while that tick is still in flight
    await first;
    await sleep(120);
    assert.deepEqual(bodies, [['/doom/tick', {}], ['/doom/tick', {}]], 'the pause-entry tick went out once the first finished');
    ctx.vm = false;
    await sleep(120);
    assert.deepEqual(bodies[2], ['/doom/tick', { resume: true }], 'and the resume tick follows');
    h.uninstall();
});

test('marks held before showWhen stay silent when the case has closed by the time it turns true', async () => {
    reset();
    const sync = wired();
    const h = install({ ...DOOM, showWhen: 'briefing_done' });
    sync.applyServerWrites(verdictAnswer(65, ['bells'], [{ source: 'a', amount: 55, reason: 'First reason.', level: 65 }], [{ token: 'doom:bells', actions: [{ type: 'hint', message: 'b' }], toast: 'Bells.' }]), 1);
    await sleep(40);
    globalsOf().deduction_closed = true;
    window.gameState.globalVariables.briefing_done = true;
    dispatcher.emit('global_variable_changed:briefing_done', { name: 'briefing_done', value: true });
    assert.equal(h.isShown(), true);
    assert.equal(alerts.filter((a) => a.type === 'warning').length, 0, 'no mark card after close');
    h.uninstall();
});

// toast:false sources (the lodge's right_call): the server marks each entry quiet, and the sliding three-entry window
// must never turn an old quiet entry into a toast, whatever else arrives (LODGE_PERSONA_CAREFUL_2).
test('quiet entries stay silent as the three-entry window slides past loud and quiet ones', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM);
    const rc = (level) => ({ source: 'right_call', amount: 1, reason: 'Word gets round.', level, quiet: true });
    const loud = (level) => ({ source: 'word_out', amount: 3, reason: 'Kwame has been talking', level });
    const window3 = [];
    const push = (e) => { window3.push(e); while (window3.length > 3) window3.shift(); return window3.map((x) => ({ ...x })); };
    let t = 1;
    sync.applyServerWrites(verdictAnswer(11, [], push(rc(11))), t++);
    sync.applyServerWrites(verdictAnswer(12, [], push(rc(12))), t++);
    sync.applyServerWrites(verdictAnswer(13, [], push(rc(13))), t++);
    await sleep(60);
    assert.equal(alerts.length, 0, 'three quiet right calls: no toast');
    sync.applyServerWrites(verdictAnswer(16, [], push(loud(16))), t++);
    await sleep(60);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].text, 'Kwame has been talking', 'only the loud entry speaks');
    sync.applyServerWrites(verdictAnswer(17, [], push(rc(17))), t++);
    sync.applyServerWrites(verdictAnswer(17, [], window3.map((x) => ({ ...x }))), t++);   // a later sync repeats the view
    await sleep(60);
    assert.equal(alerts.length, 1, 'a quiet entry after a loud one stays silent, and a repeated view adds nothing');
    h.uninstall();
});

// ---- S6c: an open_rite effect waits for an idle player like a confirm_action ---------------------------------
const RITE_EFF = { token: 'doom:rite', actions: [{ type: 'open_rite' }] };
test('S6c: an open_rite effect holds while a conversation is open, is not marked while it waits, then runs once after the idle window', async () => {
    reset();
    const sync = wired();
    const h = install(DOOM, { opts: FAST_IDLE });
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [RITE_EFF]), sync.nextClientTs());
    await sleep(80);
    assert.equal(applied.length, 0, 'held behind the open conversation');
    assert.equal(globalsOf()['doom_ran:doom:rite'], undefined, 'not marked while it waits');
    window.MinigameFramework.currentMinigame = null;
    await sleep(90);
    assert.equal(applied.length, 1);
    assert.equal(applied[0].actions[0].type, 'open_rite');
    assert.equal(globalsOf()['doom_ran:doom:rite'], true);
    h.uninstall();
});

// The two-minute limit on a fight lives in openRite (whenRiteMayOpen), so the bar must hand the full meter over during one:
// waiting here for the fight to end meant the limit was never looked at (LC1: 203 s in one fight, no ending).
test('a full meter is handed to openRite during a live fight; a confirm_action still waits for the fight', async () => {
    for (const [eff, trigger] of [[RITE_EFF], [{ token: 'doom:rite', actions: [{ type: 'open_rite', trigger: 'tide' }] }]]) {
        reset({ playerInFight: () => true, deductionRuntime: { fightBusy: () => true } });
        const sync = wired();
        const h = install(DOOM, { opts: FAST_IDLE });
        sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [eff]), sync.nextClientTs());
        await sleep(150);
        assert.equal(applied.length, 1, 'handed over mid-fight');
        assert.equal(applied[0].actions[0].type, 'open_rite');
        h.uninstall();
    }
    for (const eff of [CONFIRM_EFF, { token: 'doom:rite', actions: [{ type: 'open_rite' }, ...CONFIRM_EFF.actions] }, { token: 'doom:rite', actions: [{ type: 'open_rite', trigger: 'seal' }] }]) {
        reset({ playerInFight: () => true });
        const sync = wired();
        const h = install(DOOM, { opts: FAST_IDLE });
        sync.applyServerWrites(verdictAnswer(65, ['stirs', 'bells'], [], [eff]), sync.nextClientTs());
        await sleep(150);
        assert.equal(applied.length, 0, 'still held by the fight');
        h.uninstall();
    }
});

// ---- the debrief freeze: drift stops while the scenario timers are stopped ---------------------------------------
test('freeze: no drift tick while the scenario timers are stopped (forced too), and the first tick after a thaw is a resume', async () => {
    reset();
    wired();
    const bodies = [];
    const api = { async post(ep, body) { bodies.push([ep, body]); return undefined; } };
    const h = install(withDrift(['vm']), { api, opts: { tickMs: 100000, pauseWatchMs: 100000 } });
    let stopped = true;
    window.scenarioTimersStopped = () => stopped;
    assert.equal(await h.tickNow(), false, 'no tick while stopped');
    assert.equal(await h.tickNow({ force: true }), false, 'not even a pause-entry tick');
    assert.deepEqual(bodies, []);
    stopped = false;
    assert.equal(await h.tickNow(), true);
    assert.deepEqual(bodies, [['/doom/tick', { resume: true }]], 'the frozen stretch is a gap of 0, not a catch-up');
    await h.tickNow();
    assert.deepEqual(bodies[1], ['/doom/tick', {}], 'then ordinary ticks again');
    h.uninstall();
});

test('freeze: with the timers running, a chat open (pauseIn without conversation) still drifts as today', async () => {
    reset({ MinigameFramework: { currentMinigame: { _sceneType: 'person-chat' } } });
    wired();
    const bodies = [];
    const api = { async post(ep, body) { bodies.push([ep, body]); return undefined; } };
    const h = install(withDrift(['vm']), { api, opts: { tickMs: 100000, pauseWatchMs: 100000 } });
    window.scenarioTimersStopped = () => false;   // e.g. a capture scene with endingCheck false: nothing froze
    assert.equal(await h.tickNow(), true);
    assert.deepEqual(bodies, [['/doom/tick', {}]]);
    h.uninstall();
});

// ---- B2: chatTicks: a tick says which chat is open, only when the doom view asks ---------------------------------
async function chatBodies(doom, minigame, global = null) {
    reset();
    wired();
    window.currentConversationNPCId = global;
    const bodies = [];
    const api = { async post(ep, body) { bodies.push(body); return undefined; } };
    const h = install(doom, { api, opts: { vmActive: () => false, currentMinigame: () => minigame } });
    await h.tickNow({ force: true });
    h.uninstall();
    return bodies;
}

test('chatTicks: an open person or phone chat sends its NPC; anything else sends the body as before', async () => {
    const asks = { ...withDrift(['vm', 'conversation']), chatTicks: true };
    assert.deepEqual(await chatBodies(asks, { _sceneType: 'person-chat', npcId: 'npc_a' }), [{ chat: 'npc_a' }]);
    assert.deepEqual(await chatBodies(asks, { _sceneType: 'phone-chat', currentNPCId: 'npc_b' }), [{ chat: 'npc_b' }]);
    assert.deepEqual(await chatBodies(asks, null, 'npc_a'), [{}], 'no chat open');
    assert.deepEqual(await chatBodies(asks, { _sceneType: 'lockpicking', npcId: 'npc_a' }, 'npc_a'), [{}], 'a puzzle or fight');
    assert.deepEqual(await chatBodies(asks, { _sceneType: 'person-chat', npcId: 'npc_a', _ending: true }), [{}], 'a closing chat');
    // back on the phone's contact list the last thread's id is still in the window global: no chat is open
    assert.deepEqual(await chatBodies(asks, { _sceneType: 'phone-chat', currentNPCId: null }, 'npc_b'), [{}], 'contact list');
    for (const chatTicks of [undefined, false, 'yes']) {
        assert.deepEqual(await chatBodies({ ...withDrift(['vm']), chatTicks }, { _sceneType: 'person-chat', npcId: 'npc_a' }, 'npc_a'), [{}],
            `chatTicks ${chatTicks}`);
    }
});

test('chatTicks: the pause-entry tick carries the chat, and the resume tick after it closes does not', async () => {
    reset();
    wired();
    const bodies = [];
    const api = { async post(ep, body) { bodies.push(body); return undefined; } };
    const ctx = { minigame: null };
    const h = install({ ...withDrift(['conversation']), chatTicks: true },
        { api, opts: { tickMs: 100000, pauseWatchMs: 5, vmActive: () => false, currentMinigame: () => ctx.minigame } });
    await sleep(30);
    ctx.minigame = { _sceneType: 'person-chat', npcId: 'npc_a' };
    await sleep(30);
    ctx.minigame = null;
    await sleep(30);
    assert.deepEqual(bodies, [{ chat: 'npc_a' }, { resume: true }]);
    h.uninstall();
});

test('a fall reason on the answer (who was stopped) replaces the source\'s own words; a rise keeps its own', async () => {
    reset();
    const h = install({ ...DOOM, start: 50 }, { opts: { idleMs: 20, idlePollMs: 5 } });
    const answer = verdictAnswer(45, [], [{ source: 'a', amount: 3, reason: 'Things were moved.', level: 53 }, { source: 'c', amount: -10, reason: 'A member was stopped on proof.', level: 43 }]);
    answer.doom.fallReason = 'Dara was stopped on proof.';
    h.applyAnswer(answer, 2);
    await sleep(80);
    assert.deepEqual(alerts.map((a) => a.text).sort(), ['Dara was stopped on proof.', 'Things were moved.']);
});

test('the fall that says who was stopped waits for the open chat, then shows once and is kept; a rise in the same answer keeps its timing', async () => {
    reset();
    const h = install({ ...DOOM, start: 50 }, { opts: { idleMs: 20, idlePollMs: 5 } });
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    const answer = verdictAnswer(45, [], [{ source: 'a', amount: 3, reason: 'Things were moved.', level: 53 }, { source: 'c', amount: -10, reason: 'A member was stopped on proof.', level: 43 }]);
    answer.doom.fallReason = 'Dara was stopped on proof.';
    h.applyAnswer(answer, 2);
    await sleep(80);
    assert.deepEqual(alerts.map((a) => a.text), ['Things were moved.'], 'no fall over the chat; the rise as before');
    window.MinigameFramework.currentMinigame = null;
    window.playerIsKnockedOut = () => true; // the KNOCKED OUT card
    await sleep(60);
    assert.equal(alerts.length, 1, 'not under the card');
    window.playerIsKnockedOut = () => false;
    await sleep(80);
    const falls = alerts.filter((a) => a.text === 'Dara was stopped on proof.');
    assert.equal(falls.length, 1);
    assert.equal(falls[0].type, 'info');
    assert.equal(falls[0].options?.keep, true);
    assert.equal(alerts.find((a) => a.text === 'Things were moved.').options, undefined);
    assert.equal(alerts.length, 2);
    h.uninstall();
});

// ---- review R4: the held catch message and the rite screen, and its cap -------------------------------------
const catchAnswer = () => {
    const answer = verdictAnswer(40, [], [{ source: 'c', amount: -10, reason: 'A member was stopped on proof.', level: 40 }]);
    answer.doom.fallReason = 'Dara was stopped on proof.';
    return answer;
};

test('R4: a rite screen that opens while the catch message waits drops it, then and after', async () => {
    reset();
    let riteUp = false;
    globalThis.document = { hidden: false, querySelector: (sel) => (sel === '.rite-overlay' && riteUp ? {} : null) };
    const h = install({ ...DOOM, start: 50 }, { opts: { idleMs: 30, idlePollMs: 5 } });
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    h.applyAnswer(catchAnswer(), 2);
    await sleep(30);
    riteUp = true;
    window.MinigameFramework.currentMinigame = null;
    await sleep(80);
    assert.equal(alerts.length, 0, 'never under the rite screen');
    riteUp = false;
    await sleep(80);
    assert.equal(alerts.length, 0, 'and not after it: the rite lists the catch');
    h.uninstall();
});

test('R4: the wait is capped, and a chat still open at the cap does not hide the message', async () => {
    reset();
    const h = install({ ...DOOM, start: 50 }, { opts: { idleMs: 20, idlePollMs: 5, fallCapMs: 60 } });
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    h.applyAnswer(catchAnswer(), 2);
    await sleep(20);
    assert.equal(alerts.length, 0, 'not before the cap');
    await sleep(120);
    assert.deepEqual(alerts.map((a) => [a.text, a.options?.keep]), [['Dara was stopped on proof.', true]]);
    h.uninstall();
});

test('R5: a message raised at the cap under an open chat goes stale once the rite screen is up', async () => {
    reset();
    let riteUp = false;
    globalThis.document = { hidden: false, querySelector: (sel) => (sel === '.rite-overlay' && riteUp ? {} : null) };
    const h = install({ ...DOOM, start: 50 }, { opts: { idleMs: 20, idlePollMs: 5, fallCapMs: 60 } });
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    h.applyAnswer(catchAnswer(), 2);
    await sleep(140);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].options?.staleIf?.(), false, 'still wanted after the chat');
    riteUp = true;
    assert.equal(alerts[0].options.staleIf(), true, 'dropped by the queue under the rite screen');
    h.uninstall();
});

test('casebook over a screen: the doom moves the same with it open and shut, for each pauseIn', async () => {
    const screens = [null, { _sceneType: 'person-chat' }, { _sceneType: 'phone-chat' }, { _sceneType: 'ops-log' }];
    for (const pauseIn of [[], ['vm'], ['conversation'], ['minigame'], ['conversation', 'minigame'], ['vm', 'conversation', 'minigame']]) {
        for (const screen of screens) {
            for (const vm of [false, true]) {
                const shut = await ticks(pauseIn, (c) => { c.minigame = screen; c.vm = vm; });
                const open = await ticks(pauseIn, (c) => { c.minigame = screen; c.vm = vm; window.__casebookPeekOpen = {}; });
                assert.deepEqual(open, shut, `pauseIn ${JSON.stringify(pauseIn)}, ${screen?._sceneType}, vm ${vm}`);
            }
        }
    }
});
