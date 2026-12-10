// The inbox triage starter, systems/triage-starter.js (05 "Bridging", N6; 00 S3 and
// section 11 "Sync, then emit", "Reopen re-emits"; packet P3-C):
//  - the result globals are written with deferEmit, and nothing is emitted until
//    stateSync.syncConfirmed() resolves true;
//  - then only the changed names are emitted (complete last), then the done event;
//  - on false nothing is emitted, and the held names go out with the next confirmed save;
//  - <prefix>pass is written only when passPercent > 0, and is never cleared by a lower round;
//  - a reopen with <prefix>complete set and the conclusion task incomplete re-emits once;
//  - a pre-rename save holding <prefix>done still opens read-only;
//  - with the real StateSync: a blocked sync shows the notice and emits after it clears;
//    a 403 stops at once and emits nothing.
// Run with: bundle exec node --test test/js/social-triage-starter.test.mjs
//
// Browser modules are copied to a temp dir as .mjs, as in social-global-writer.test.mjs.

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-triage-starter-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('systems/global-writer.js', 'global-writer.mjs');
copy('minigames/inbox-triage/triage-scoring.js', 'triage-scoring.mjs');
copy('systems/triage-starter.js', 'triage-starter.mjs', s => s
    .replace("'./global-writer.js'", "'./global-writer.mjs'")
    .replace("'../minigames/inbox-triage/triage-scoring.js'", "'./triage-scoring.mjs'"));
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };
globalThis.document = { querySelector: () => null };
const starter = await import(pathToFileURL(join(dir, 'triage-starter.mjs')).href);
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);
const { writeGlobal: starterWriter } = await import(pathToFileURL(join(dir, 'global-writer.mjs')).href);
const {
    startInboxTriageMinigame, persistTriageResult, saveTriageResultFor, reemitTriageDone, resolvePrefix,
    hostPassPercent, showResultSetting, effectivePassPercent,
    TRIAGE_DONE_EVENT, SAVING_NOTICE, _resetTriageStarterForTests
} = starter;

const quiet = { log: () => {}, warn: () => {}, error: () => {} };
const realConsole = globalThis.console;

// ---- fixtures ---------------------------------------------------------------

const labSet = {
    id: 'lab_triage', stage: 'mission', scoringProfile: 'analyst', title: 'Blue Team inbox',
    outcome: { setGlobalPrefix: 'triage_', passPercent: 60 },
    messages: []
};
const preSet = {
    id: 'pre_a', stage: 'pre', scoringProfile: 'awareness',
    outcome: { setGlobalPrefix: 'triage_{stage}_', passPercent: 0 },
    bands: [{ min: 85, headline: 'Sharp' }, { min: 60, headline: 'Getting there' }, { min: 0, headline: 'Worth practising' }],
    messages: []
};

/** A deferred stand-in for stateSync: each syncConfirmed call waits for settle(). */
function stubSync() {
    const calls = [];
    return {
        calls,
        syncConfirmed(opts = {}) {
            let settle;
            const p = new Promise(r => { settle = r; });
            calls.push({ opts, settle });
            return p;
        },
        settleAll(value) { while (calls.length) calls.shift().settle(value); }
    };
}

/** Fresh window state: globals, an event log, objectives, a framework stub. */
function setup({ globals = {}, tasks = {}, sets = [labSet, preSet] } = {}) {
    _resetTriageStarterForTests();
    const events = [];
    const writes = [];
    const started = [];
    Object.assign(globalThis.window, {
        gameState: { globalVariables: { ...globals } },
        gameScenario: { social: { triageSets: sets } },
        eventDispatcher: { emit: (event, data) => events.push({ event, data }) },
        objectivesManager: { taskIndex: Object.fromEntries(Object.entries(tasks).map(([id, status]) => [id, { taskId: id, status }])) },
        MinigameFramework: {
            mainGameScene: {},
            currentMinigame: null,
            startMinigame(type, _x, params) {
                started.push({ type, params });
                this.currentMinigame = { params, saving: [], setSavingState(s) { this.saving.push(s); } };
            }
        },
        gameAlert: () => {}
    });
    delete globalThis.window.stateSync;
    return { events, writes, started, globals: globalThis.window.gameState.globalVariables };
}

const ctxFor = (set, extra = {}) => ({ set, stage: set.stage, prefix: resolvePrefix(set, set.stage), ...extra });
const names = (events) => events.map(e => e.event);
const tick = () => new Promise(r => setImmediate(r));

// ---- sync, then emit --------------------------------------------------------

test('writes with deferEmit, and emits nothing until syncConfirmed resolves true', async () => {
    const env = setup();
    const sync = stubSync();
    const seenOpts = [];
    const write = (name, value, opts) => {
        seenOpts.push({ name, deferEmit: opts?.deferEmit === true });
        return starterWriter(name, value, opts);
    };
    const pending = persistTriageResult({ percent: 72, reportRate: 0.5 }, ctxFor(labSet), { stateSync: sync, write });
    await tick();

    assert.deepEqual(seenOpts.map(o => o.name), ['triage_percent', 'triage_reportRate', 'triage_pass', 'triage_complete']);
    assert.ok(seenOpts.every(o => o.deferEmit), 'every result write uses deferEmit');
    assert.equal(env.globals.triage_percent, 72, 'gameState holds the value before the sync');
    assert.equal(env.globals.triage_complete, true);
    assert.equal(env.events.length, 0, 'nothing emitted while the sync is unconfirmed');
    assert.equal(sync.calls.length, 1);

    sync.settleAll(true);
    const out = await pending;
    assert.equal(out.confirmed, true);
    assert.deepEqual(names(env.events), [
        'global_variable_changed:triage_percent',
        'global_variable_changed:triage_reportRate',
        'global_variable_changed:triage_pass',
        'global_variable_changed:triage_complete',
        TRIAGE_DONE_EVENT
    ]);
    assert.deepEqual(env.events[3].data, { name: 'triage_complete', value: true });
    assert.equal(env.events[4].data.reemit, false);
});

test('emits only the names whose value changed, then the done event last', async () => {
    const env = setup({ globals: { triage_percent: 68, triage_reportRate: 0, triage_pass: false, triage_complete: false } });
    const sync = stubSync();
    const pending = persistTriageResult({ percent: 68, reportRate: 0.5 }, ctxFor(labSet), { stateSync: sync });
    await tick();
    sync.settleAll(true);
    await pending;
    assert.deepEqual(names(env.events), [
        'global_variable_changed:triage_reportRate',
        'global_variable_changed:triage_pass',
        'global_variable_changed:triage_complete',
        TRIAGE_DONE_EVENT
    ], 'percent did not change, so it is not emitted');
});

test('on false nothing is emitted; the held names go out with the next confirmed round', async () => {
    const env = setup();
    const sync = stubSync();
    const states = [];
    const first = persistTriageResult({ percent: 72, reportRate: 1 }, ctxFor(labSet), { stateSync: sync, onSaving: s => states.push(s) });
    await tick();
    sync.calls[0].opts.onRetry?.(0);
    sync.settleAll(false);
    const out = await first;
    assert.equal(out.confirmed, false);
    assert.deepEqual(out.emitted, []);
    assert.equal(env.events.length, 0, 'a failed save emits nothing');
    assert.deepEqual(states, ['saving', 'failed']);
    assert.equal(env.globals.triage_pass, true, 'the values stay in gameState for the next sync');

    // "Try again": the same values again are not a change, but the held events go out now
    const second = persistTriageResult({ percent: 72, reportRate: 1 }, ctxFor(labSet), { stateSync: sync });
    await tick();
    sync.settleAll(true);
    await second;
    assert.deepEqual(names(env.events), [
        'global_variable_changed:triage_percent',
        'global_variable_changed:triage_reportRate',
        'global_variable_changed:triage_pass',
        'global_variable_changed:triage_complete',
        TRIAGE_DONE_EVENT
    ]);
});

test('_pass is never cleared by a lower round', async () => {
    const env = setup();
    const sync = stubSync();
    const ctx = ctxFor(labSet);
    const a = persistTriageResult({ percent: 72, reportRate: 1 }, ctx, { stateSync: sync });
    await tick(); sync.settleAll(true); await a;
    env.events.length = 0;

    const b = persistTriageResult({ percent: 40, reportRate: 0 }, ctx, { stateSync: sync });
    await tick(); sync.settleAll(true); await b;
    assert.equal(env.globals.triage_pass, true, 'pass stays true');
    assert.equal(env.globals.triage_percent, 72, 'percent keeps the best round');
    assert.equal(env.globals.triage_reportRate, 1, 'reportRate keeps the best round');
    assert.deepEqual(names(env.events), [TRIAGE_DONE_EVENT],
        'nothing changed, so no global is re-emitted');

    const c = persistTriageResult({ percent: 90, reportRate: 0.5 }, ctx, { stateSync: sync });
    await tick(); sync.settleAll(true); await c;
    assert.equal(env.globals.triage_percent, 90, 'a better round replaces it');
    assert.equal(env.globals.triage_reportRate, 0.5);
});

test('a failed first round is replaced by a better later round, and a worse one is kept out', async () => {
    const env = setup();
    const sync = stubSync();
    const ctx = ctxFor(labSet);
    const a = persistTriageResult({ percent: 30, reportRate: 0.2 }, ctx, { stateSync: sync });
    await tick(); sync.settleAll(true); await a;
    const b = persistTriageResult({ percent: 20, reportRate: 0.9 }, ctx, { stateSync: sync });
    await tick(); sync.settleAll(true); await b;
    assert.equal(env.globals.triage_percent, 30);
    assert.equal(env.globals.triage_reportRate, 0.2, 'reportRate comes from the best round');
    const c = persistTriageResult({ percent: 50, reportRate: 0.4 }, ctx, { stateSync: sync });
    await tick(); sync.settleAll(true); await c;
    assert.equal(env.globals.triage_percent, 50);
    assert.equal(env.globals.triage_reportRate, 0.4);
    assert.equal(env.globals.triage_pass, false);
});

test('a round below passPercent writes pass false and complete true', async () => {
    const env = setup();
    const sync = stubSync();
    const p = persistTriageResult({ percent: 59, reportRate: 0 }, ctxFor(labSet), { stateSync: sync });
    await tick(); sync.settleAll(true); await p;
    assert.equal(env.globals.triage_pass, false);
    assert.equal(env.globals.triage_complete, true);
});

test('a passPercent-0 set writes no pass global, only complete', async () => {
    const env = setup();
    window.stateSync = stubSync();
    const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'pre_a' } } }, { stage: 'pre' });
    const p = params.persistResult({ percent: 90, reportRate: 1 });
    await tick(); window.stateSync.settleAll(true); await p;
    assert.equal(env.globals.triage_pre_complete, true);
    assert.equal(env.globals.triage_pre_pass, undefined, 'passPercent 0: no pass global is written');
});

// ---- host pass mark (Phase 6) ----------------------------------------------

test('effectivePassPercent / hostPassPercent / showResultSetting read the host config', () => {
    setup();
    assert.equal(hostPassPercent(), null, 'no host config: null');
    assert.equal(showResultSetting(), true, 'default: show the result');
    assert.equal(effectivePassPercent(labSet), 60, 'no host mark: the set\'s own 60');
    assert.equal(effectivePassPercent(preSet), 0, 'no host mark, set passPercent 0');
    window.breakEscapeConfig.awareness = { passPercent: 70, showResult: false };
    try {
        assert.equal(hostPassPercent(), 70);
        assert.equal(showResultSetting(), false);
        assert.equal(effectivePassPercent(preSet), 70, 'the host mark wins over the set');
        assert.equal(effectivePassPercent(labSet), 70, 'the host mark wins over the set\'s own 60');
    } finally { delete window.breakEscapeConfig.awareness; }
    window.breakEscapeConfig.awareness = { passPercent: 0 };
    try { assert.equal(effectivePassPercent(preSet), 0, 'a host 0 is no mark; fall back to the set'); }
    finally { delete window.breakEscapeConfig.awareness; }
});

test('the host pass mark wins over the set: below it writes pass false, at or above writes pass true', async () => {
    const env = setup();
    window.breakEscapeConfig.awareness = { passPercent: 70 };
    try {
        const sync = stubSync();
        // preSet's own outcome.passPercent is 0, but the host mark of 70 applies.
        const below = persistTriageResult({ percent: 60, reportRate: 0 }, ctxFor(preSet), { stateSync: sync });
        await tick(); sync.settleAll(true); await below;
        assert.equal(env.globals.triage_pre_pass, false, 'below the host mark, pass is written false');
        assert.equal(env.globals.triage_pre_complete, true);

        const above = persistTriageResult({ percent: 80, reportRate: 1 }, ctxFor(preSet), { stateSync: sync });
        await tick(); sync.settleAll(true); await above;
        assert.equal(env.globals.triage_pre_pass, true, 'a round at or above the mark writes pass true');
    } finally { delete window.breakEscapeConfig.awareness; }
});

test('params carry the host pass mark and showResult for the debrief', () => {
    setup();
    window.breakEscapeConfig.awareness = { passPercent: 65, showResult: false };
    try {
        const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'pre_a' } } }, { stage: 'post' });
        assert.equal(params.hostPassPercent, 65);
        assert.equal(params.showResult, false);
    } finally { delete window.breakEscapeConfig.awareness; }
    const plain = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'pre_a' } } }, { stage: 'post' });
    assert.equal(plain.hostPassPercent, null, 'no host config: null mark');
    assert.equal(plain.showResult, true, 'no host config: show the result');
});

test('the same result object saves once (persistResult, then onComplete)', async () => {
    const env = setup();
    const sync = stubSync();
    window.stateSync = sync;
    const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'lab_triage' } } });
    const result = { percent: 80, reportRate: 1 };
    const p = params.persistResult(result);
    params.onComplete(true, result);
    await tick();
    assert.equal(sync.calls.length, 1, 'one save for one round');
    sync.settleAll(true);
    await p;
    assert.equal(names(env.events).filter(n => n === TRIAGE_DONE_EVENT).length, 1);
});

test('an aborted round writes no global and emits nothing', async () => {
    const env = setup();
    window.stateSync = stubSync();
    const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'lab_triage' } } });
    params.onComplete(false, { aborted: true });
    await tick();
    assert.deepEqual(env.globals, {});
    assert.equal(env.events.length, 0);
    assert.equal(window.stateSync.calls.length, 0);
});

test('the notice goes to the open overlay through setSavingState', async () => {
    setup();
    const sync = stubSync();
    window.stateSync = sync;
    const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'lab_triage' } } });
    const p = params.persistResult({ percent: 80, reportRate: 1 });
    await tick();
    sync.calls[0].opts.onRetry(0);
    sync.calls[0].opts.onRetry(1);
    sync.settleAll(true);
    await p;
    assert.deepEqual(window.MinigameFramework.currentMinigame.saving, ['saving', 'saved'], 'shown once, then hidden');
});

test('skin: a workstation can ask for awareness through minigameData.skin; the launcher option wins; default unchanged', () => {
    setup();
    const ws = (md) => ({ scenarioData: { minigameData: { triageSetId: 'lab_triage', ...md } } });
    assert.equal(startInboxTriageMinigame(ws({})).skin, null, 'no skin anywhere: none, as before');
    assert.equal(startInboxTriageMinigame(ws({ skin: 'awareness' })).skin, 'awareness');
    assert.equal(startInboxTriageMinigame(ws({ skin: 'neon' })).skin, null, 'an unknown skin is ignored');
    assert.equal(startInboxTriageMinigame(ws({}), { skin: 'awareness' }).skin, 'awareness', 'the launcher option still works');
    assert.equal(startInboxTriageMinigame(ws({ skin: 'awareness' }), { skin: null }).skin, null, 'an explicit launcher null wins');
});

test('the {stage} prefix takes the launch stage', async () => {
    const env = setup();
    window.stateSync = stubSync();
    const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'pre_a' } } }, { stage: 'post' });
    assert.equal(params.prefix, 'triage_post_');
    assert.equal(params.stage, 'post');
    const p = params.persistResult({ percent: 86, reportRate: 1 });
    await tick(); window.stateSync.settleAll(true); await p;
    assert.equal(env.globals.triage_post_complete, true);
    assert.equal(env.globals.triage_post_pass, undefined, 'passPercent 0: no pass mark, so the pass flag is not written');
});

test('a round of the paired set saves under that set\'s prefix', async () => {
    const trainA = { id: 'train_a', stage: 'training', pairedWith: 'train_b', outcome: { setGlobalPrefix: 'train_a_', passPercent: 60 }, messages: [] };
    const trainB = { id: 'train_b', stage: 'training', pairedWith: 'train_a', outcome: { setGlobalPrefix: 'train_b_', passPercent: 60 }, messages: [] };
    const env = setup({ sets: [trainA, trainB] });
    window.stateSync = stubSync();
    const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'train_a' } } });
    const p = params.persistResult({ setId: 'train_b', percent: 90, reportRate: 1 });
    await tick(); window.stateSync.settleAll(true); await p;
    assert.equal(env.globals.train_b_complete, true);
    assert.equal(env.globals.train_a_complete, undefined);
});

// ---- reopen -----------------------------------------------------------------

const completeGlobals = { triage_pre_percent: 86, triage_pre_reportRate: 1, triage_pre_complete: true };

test('a pre reopen with _complete set opens read-only from the stored globals', async () => {
    const env = setup({ globals: completeGlobals });
    window.stateSync = stubSync();
    const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'pre_a' } } });
    assert.equal(env.started[0].type, 'inbox-triage');
    assert.equal(params.readOnly, true);
    assert.deepEqual(params.storedResult, { percent: 86, reportRate: 1, headline: 'Sharp', readOnly: true });
    params.onComplete(true, { percent: 10, reportRate: 0 });
    await tick();
    assert.equal(env.globals.triage_pre_percent, 86, 'a read-only reopen overwrites nothing');
    assert.equal(window.stateSync.calls.length, 0, 'no conclusionTaskId: no re-emit, no save');
});

test('a pre-rename save holding _done still opens read-only', async () => {
    const env = setup({ globals: { triage_pre_percent: 86, triage_pre_reportRate: 1, triage_pre_done: true } });
    window.stateSync = stubSync();
    const params = startInboxTriageMinigame({ scenarioData: { minigameData: { triageSetId: 'pre_a' } } });
    assert.equal(params.readOnly, true);
    assert.deepEqual(params.storedResult, { percent: 86, reportRate: 1, headline: 'Sharp', readOnly: true });
});

test('a reopen with _complete set and the conclusion task incomplete re-emits once', async () => {
    const env = setup({ globals: completeGlobals, tasks: { pre_check: 'active' } });
    const sync = stubSync();
    window.stateSync = sync;
    const sprite = { scenarioData: { minigameData: { triageSetId: 'pre_a', conclusionTaskId: 'pre_check' } } };
    startInboxTriageMinigame(sprite);
    startInboxTriageMinigame(sprite); // a second open while the first re-emit waits
    await tick();
    assert.equal(sync.calls.length, 1, 'one re-emit in flight');
    assert.equal(env.events.length, 0, 'held until the sync is confirmed');
    sync.settleAll(true);
    await tick(); await tick();
    assert.deepEqual(names(env.events), [
        'global_variable_changed:triage_pre_complete',
        TRIAGE_DONE_EVENT
    ]);
    assert.equal(env.events[1].data.reemit, true);

    // The mapping completed the task: the next reopen emits nothing
    window.objectivesManager.taskIndex.pre_check.status = 'completed';
    env.events.length = 0;
    startInboxTriageMinigame(sprite);
    await tick();
    assert.equal(sync.calls.length, 0);
    assert.equal(env.events.length, 0);
});

test('a reopen whose sync fails emits nothing; one that finds the task completed emits nothing', async () => {
    const env = setup({ globals: completeGlobals, tasks: { pre_check: 'active' } });
    const sync = stubSync();
    const ctx = ctxFor(preSet, { conclusionTaskId: 'pre_check' });
    const a = reemitTriageDone(ctx, { stateSync: sync });
    await tick(); sync.settleAll(false);
    assert.equal((await a).confirmed, false);
    assert.equal(env.events.length, 0);

    const b = reemitTriageDone(ctx, { stateSync: sync });
    await tick();
    window.objectivesManager.taskIndex.pre_check.status = 'completed'; // completed while retrying
    sync.settleAll(true);
    assert.equal((await b).skipped, 'task-completed');
    assert.equal(env.events.length, 0);
});

test('a mission round with the conclusion task still open re-emits unchanged pass and complete', async () => {
    // Round 1 confirmed on the server earlier (pagehide), nothing emitted; this round is lower
    const env = setup({ globals: { triage_percent: 72, triage_reportRate: 1, triage_pass: true, triage_complete: true }, tasks: { triage_passed: 'active' } });
    const sync = stubSync();
    const p = persistTriageResult({ percent: 50, reportRate: 1 }, ctxFor(labSet, { conclusionTaskId: 'triage_passed' }), { stateSync: sync });
    await tick(); sync.settleAll(true); await p;
    assert.deepEqual(names(env.events), [
        'global_variable_changed:triage_pass',
        'global_variable_changed:triage_complete',
        TRIAGE_DONE_EVENT
    ], 'percent keeps the best round, so it does not change');
    assert.equal(env.globals.triage_percent, 72);
});

test('CA20 R3 M1: the band key is written once beside percent with deferEmit, emits no event, and stays with its percent', async () => {
    const env = setup();
    const sync = stubSync();
    const seen = [];
    const write = (name, value, opts) => { seen.push({ name, deferEmit: opts?.deferEmit === true }); return starterWriter(name, value, opts); };
    let p = persistTriageResult({ percent: 90, reportRate: 1, bandKey: '60' }, ctxFor(preSet), { stateSync: sync, write });
    await tick(); sync.settleAll(true); await p;
    assert.equal(env.globals.triage_pre_band, '90:60');
    assert.ok(seen.find(o => o.name === 'triage_pre_band').deferEmit);
    assert.ok(!names(env.events).some(n => n.includes('triage_pre_band')), 'no event for the band key');
    assert.equal(starter.readStoredResult(preSet, 'triage_pre_', env.globals).headline, 'Getting there');
    // A lower later round keeps the best round's percent and its key
    p = persistTriageResult({ percent: 40, reportRate: 0, bandKey: '0' }, ctxFor(preSet), { stateSync: sync });
    await tick(); sync.settleAll(true); await p;
    assert.equal(env.globals.triage_pre_band, '90:60');
    // A better round with no key leaves the old key, which no longer matches the percent: the band for the percent
    p = persistTriageResult({ percent: 95, reportRate: 1 }, ctxFor(preSet), { stateSync: sync });
    await tick(); sync.settleAll(true); await p;
    assert.equal(env.globals.triage_pre_band, '90:60');
    assert.equal(starter.readStoredResult(preSet, 'triage_pre_', env.globals).headline, 'Sharp');
    // A malformed key is never written
    const env2 = setup();
    p = persistTriageResult({ percent: 90, reportRate: 1, bandKey: '<b>60</b>' }, ctxFor(preSet), { stateSync: sync });
    await tick(); sync.settleAll(true); await p;
    assert.equal(env2.globals.triage_pre_band, undefined);
});

// ---- with the real StateSync ------------------------------------------------

function realSync(replies) {
    const requests = [];
    globalThis.fetch = async (url, init) => {
        requests.push(JSON.parse(init.body));
        const r = replies.length > 1 ? replies.shift() : replies[0];
        return { ok: r.status === 200, status: r.status, statusText: '', json: async () => r.json || { success: true } };
    };
    window.currentRoom = { name: 'lobby' };
    const s = new StateSync();
    s.buildChanges = () => ({ body: { globalVariables: { ...window.gameState.globalVariables } } });
    s.confirm = () => {};
    return { s, requests };
}
const realSetTimeout = globalThis.setTimeout;
const fastTimers = () => { globalThis.setTimeout = (fn, ms, ...a) => realSetTimeout(fn, 0, ...a); };
const realTimers = () => { globalThis.setTimeout = realSetTimeout; };

test('blocked sync: the notice shows, nothing is emitted until the server confirms', async () => {
    globalThis.console = quiet; fastTimers();
    try {
        const env = setup();
        const { s, requests } = realSync([{ status: 503 }, { status: 503 }, { status: 200 }]);
        const states = [];
        const out = await persistTriageResult({ percent: 72, reportRate: 1 }, ctxFor(labSet), {
            stateSync: s,
            onSaving: (st) => { states.push({ st, emittedSoFar: env.events.length }); }
        });
        assert.equal(out.confirmed, true);
        assert.equal(requests.length, 3);
        assert.equal(requests[2].globalVariables.triage_complete, true, 'the confirmed PUT carried complete');
        assert.deepEqual(states, [{ st: 'saving', emittedSoFar: 0 }, { st: 'saved', emittedSoFar: 5 }]);
        assert.equal(names(env.events).at(-1), TRIAGE_DONE_EVENT);
    } finally { globalThis.console = realConsole; realTimers(); }
});

test('a 403 stops the retries at once and emits nothing', async () => {
    globalThis.console = quiet; fastTimers();
    try {
        const env = setup();
        const { s, requests } = realSync([{ status: 403, json: { success: false } }]);
        const states = [];
        const out = await persistTriageResult({ percent: 72, reportRate: 1 }, ctxFor(labSet), { stateSync: s, onSaving: st => states.push(st) });
        assert.equal(out.confirmed, false);
        assert.equal(requests.length, 1, 'no retry after a refusal');
        assert.equal(env.events.length, 0);
        assert.deepEqual(states, ['failed']);
    } finally { globalThis.console = realConsole; realTimers(); }
});

test('a section the server refused counts as unconfirmed: retried, then nothing emitted', async () => {
    globalThis.console = quiet; fastTimers();
    try {
        const env = setup();
        const { s, requests } = realSync([{ status: 200, json: { success: true, notSaved: ['mailState'] } }]);
        const orig = s.syncConfirmed.bind(s);
        s.syncConfirmed = (opts) => orig({ ...opts, attempts: 3 });
        const out = await persistTriageResult({ percent: 72, reportRate: 1 }, ctxFor(labSet), { stateSync: s });
        assert.equal(out.confirmed, false);
        assert.equal(requests.length, 3);
        assert.equal(env.events.length, 0);
    } finally { globalThis.console = realConsole; realTimers(); }
});

// ---- E1b: saveTriageResultFor (the episode runner's desk finish) ------------

test('saveTriageResultFor saves under the starter ctx: band, messageGlobals and complete in one deferred batch', async () => {
    const set = {
        id: 'desk_set', stage: 'mission', scoringProfile: 'awareness',
        outcome: { setGlobalPrefix: 'desk_', passPercent: 0, messageGlobals: { m1: 'kit_key_caught' }, messageCaughtVerdicts: {} },
        messages: [{ id: 'm1', kind: 'call' }]
    };
    const env = setup({ sets: [set] });
    const sync = stubSync();
    const seen = [];
    const write = (name, value, opts) => { seen.push({ name, deferEmit: opts?.deferEmit === true }); return starterWriter(name, value, opts); };
    const result = { percent: 85, reportRate: 1, bandKey: '85', answers: [{ id: 'm1', verdict: 'report', flags: [] }] };
    const pending = saveTriageResultFor({ set, stage: null, conclusionTaskId: 'finish_it' }, result, { stateSync: sync, write });
    await tick();
    const written = seen.map((w) => w.name);
    assert.deepEqual(written, ['desk_band', 'desk_percent', 'desk_reportRate', 'kit_key_caught', 'desk_complete']);
    assert.ok(seen.every((w) => w.deferEmit), 'one deferred batch');
    assert.equal(env.globals.desk_band, '85:85');
    assert.equal(env.globals.desk_complete, true);
    assert.equal(env.events.length, 0, 'nothing emitted before the confirmed sync');
    sync.settleAll(true);
    const out = await pending;
    assert.equal(out.confirmed, true);
    // the same result object is saved once
    assert.equal(saveTriageResultFor({ set }, result, { stateSync: sync, write }), pending);
});

test('saveTriageResultFor builds the same ctx as the starter (stage, prefix with {stage})', async () => {
    const env = setup({ sets: [preSet] });
    const sync = stubSync();
    const pending = saveTriageResultFor({ set: preSet }, { percent: 50, reportRate: 0.5 }, { stateSync: sync });
    await tick();
    assert.equal(env.globals.triage_pre_percent, 50, 'prefix resolved with the set stage, as startInboxTriageMinigame does');
    sync.settleAll(true);
    await pending;
});

test('saveTriageResultFor shows the saving alert when the sync needs a retry (no overlay is open)', async () => {
    setup({ sets: [preSet] });
    const alerts = [];
    globalThis.window.gameAlert = (text, kind) => alerts.push([text, kind]);
    const sync = stubSync();
    const pending = saveTriageResultFor({ set: preSet }, { percent: 50, reportRate: 0.5 }, { stateSync: sync });
    await tick();
    sync.calls[0].opts.onRetry?.(0);
    sync.settleAll(true);
    await pending;
    assert.ok(alerts.some(([text, kind]) => text === SAVING_NOTICE && kind === 'info'), JSON.stringify(alerts));
    // an explicit onSaving still wins
    setup({ sets: [preSet] });
    const states = [];
    globalThis.window.gameAlert = (text) => alerts.push([text, 'again']);
    const sync2 = stubSync();
    const p2 = saveTriageResultFor({ set: preSet }, { percent: 51, reportRate: 0.5 }, { stateSync: sync2, onSaving: (s) => states.push(s) });
    await tick();
    sync2.calls[0].opts.onRetry?.(0);
    sync2.settleAll(true);
    await p2;
    assert.ok(states.includes('saving'));
    assert.ok(!alerts.some(([, kind]) => kind === 'again'));
});
