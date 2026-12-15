// The deduction runtime's hunks in shared engine files (deduction plan 5.5, 11.3; P10-U1b):
// inventory.js (the add answer's facts map and server writes), api-client.js feedPost (U1a's hunk),
// flag-station-minigame.js (a submit_flag answer's server writes), mail-client's `source: 'mail'`
// grant (U1a's change) and forced-minigame-guard.js (the blockingInventory check).
//
// Each hunk acts only while window.deductionRuntime is set. Without it, the inventory calls equal a
// spy recording saved at the packet's base hash before inventory.js was edited
// (fixtures/social_deduction/inventory-noncase-calls.json; re-record only at a base hash with
// RECORD_INVENTORY_SPY=1).
// Run with: bin/test-js test/js/social-deduction-runtime-hunks.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const SPY_FILE = join(here, 'fixtures/social_deduction/inventory-noncase-calls.json');
const dir = mkdtempSync(join(tmpdir(), 'ded-hunks-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const put = (out, code) => { const p = join(dir, out); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, code); return pathToFileURL(p).href; };
const clone = (v) => JSON.parse(JSON.stringify(v));
const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

// ---- inventory.js -------------------------------------------------------------------------------------
put('package.json', '{"type":"module"}');
put('core/rooms.js', 'export const rooms = {};');
put('systems/ink/ink-engine.js', 'export default class InkEngine {}');
put('config.js', "export const CSRF_TOKEN = 'x'; export const API_BASE = '/g'; export function getApiBase() { return '/g'; } export function getCsrfToken() { return 'x'; }");
put('ui/info-label.js', 'export function setHudLabel() {} export function clearHudLabel() {}');
put('systems/forced-minigame-guard.js', read('systems/forced-minigame-guard.js'));
put('systems/consumables.js', read('systems/consumables.js'));
const inventoryUrl = put('systems/inventory.js', read('systems/inventory.js'));
const guardUrl = pathToFileURL(join(dir, 'systems/forced-minigame-guard.js')).href;

const dom = new JSDOM('<!doctype html><div id="inventory-container"></div>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const inv = await import(inventoryUrl);
const guard = await import(guardUrl);

const ENTRY = { label: 'An entry', kind: 'fact' };
/** The add answer: a facts map holding the item's own ids and one more, plus server writes. */
const addAnswer = (ids) => ({ success: true, facts: Object.fromEntries([...ids, 'extra_fact'].map((id) => [id, ENTRY])), serverGlobals: { ded_test_global: true } });
const ITEMS = {
    key: { objectId: 'obj_key', scenarioData: { type: 'key', id: 'k1', name: 'Brass key', key_id: 'k1', takeable: true, revealsFacts: ['f_key'] } },
    note: { objectId: 'obj_note', scenarioData: { type: 'notes', id: 'n1', name: 'A note', text: 'Body', takeable: true, revealsFacts: ['f_note'] } },
    rewardNote: { objectId: 'action_item_7', scenarioData: { type: 'notes', id: 'n2', name: 'Reward note', text: 'Body', takeable: true, revealsFacts: ['f_reward'] } },
    general: { objectId: 'obj_gen', scenarioData: { type: 'lockpick', id: 'g1', name: 'Pick', takeable: true, revealsFacts: ['f_gen'] } }
};

/** Run the four add paths against a stubbed fetch; returns the calls the page saw. */
async function runAdds({ inCase = false, strip = false } = {}) {
    const calls = { applyActions: [], applyServerWrites: [], nextClientTs: 0, fetch: 0 };
    let ts = 0;
    window.breakEscapeConfig = { gameId: 77 };
    window.lockRef = (item) => item?.opens_lock || item?.key_id || null;
    window.gameState = { notes: [], globalVariables: {} };
    window.gameAlert = () => {};
    window.addNote = () => ({ id: 1 });
    window.eventDispatcher = { emit() {} };
    window.gameScenario = {};
    window.applyActions = (actions, opts) => { calls.applyActions.push({ actions: clone(actions), opts: clone(opts || {}) }); };
    window.stateSync = {
        nextClientTs() { calls.nextClientTs += 1; ts += 1; return ts; },
        applyServerWrites(answer, clientTs) { calls.applyServerWrites.push({ clientTs, serverGlobals: clone(answer.serverGlobals) }); }
    };
    if (inCase) window.deductionRuntime = { installed: true }; else delete window.deductionRuntime;
    inv.initializeInventory();
    await settle();
    // initializeInventory's own notepad add is not one of the four paths
    calls.applyActions.length = 0;
    calls.applyServerWrites.length = 0;
    calls.nextClientTs = 0;
    ts = 0;
    for (const name of ['key', 'note', 'rewardNote', 'general']) {
        const sprite = clone(ITEMS[name]);
        if (strip) delete sprite.scenarioData.revealsFacts;
        const ids = ITEMS[name].scenarioData.revealsFacts;
        globalThis.fetch = window.fetch = async () => { calls.fetch += 1; return { ok: true, json: async () => addAnswer(ids) }; };
        calls.applyActions.push({ path: name });
        await inv.addToInventory(sprite);
        await settle();
    }
    delete window.deductionRuntime;
    return calls;
}

if (process.env.RECORD_INVENTORY_SPY === '1') {
    const calls = await runAdds({ inCase: false });
    writeFileSync(SPY_FILE, JSON.stringify({ note: 'Recorded at the base hash before P10-U1b edited inventory.js (deduction plan 11.3).', calls }, null, 2) + '\n');
}

test('inventory, no case: the calls equal the recording saved before the edit; no applyServerWrites, no clientTs', async () => {
    const saved = JSON.parse(readFileSync(SPY_FILE, 'utf8'));
    const calls = await runAdds({ inCase: false });
    assert.deepEqual(calls, saved.calls);
    assert.equal(calls.applyServerWrites.length, 0);
    assert.equal(calls.nextClientTs, 0);
});

test('inventory, in a case: the facts map ids are granted on each path, even with no revealsFacts; server writes once with the dispatch clientTs', async () => {
    const calls = await runAdds({ inCase: true, strip: true });
    const byPath = {};
    let path = null;
    for (const c of calls.applyActions) {
        if (c.path) { path = c.path; byPath[path] = []; continue; }
        for (const a of c.actions) if (a.type === 'grant_fact') byPath[path].push(a.fact);
    }
    assert.deepEqual(byPath, {
        key: ['f_key', 'extra_fact'], note: ['f_note', 'extra_fact'], rewardNote: ['f_reward', 'extra_fact'], general: ['f_gen', 'extra_fact']
    });
    assert.equal(calls.applyServerWrites.length, 4, 'one per add answer');
    assert.deepEqual(calls.applyServerWrites.map((w) => w.clientTs), [1, 2, 3, 4]);
    assert.deepEqual(calls.applyServerWrites[0].serverGlobals, { ded_test_global: true });
});

test('inventory, in a case: an item with revealsFacts and the same ids in the map grants each id once', async () => {
    const calls = await runAdds({ inCase: true });
    const general = [];
    let on = false;
    for (const c of calls.applyActions) {
        if (c.path) { on = c.path === 'general'; continue; }
        if (on) for (const a of c.actions) general.push(a.fact);
    }
    assert.deepEqual(general, ['f_gen', 'extra_fact']);
});

// ---- forced-minigame-guard.js ---------------------------------------------------------------------------
test('guard: blockingInventory blocks with no current minigame; absent, the guard is unchanged (T4)', () => {
    assert.equal(guard.inventoryBlockedByForcedMinigame({ framework: { currentMinigame: null } }), false);
    window.deductionRuntime = { blockingInventory: true };
    assert.equal(guard.inventoryBlockedByForcedMinigame({ framework: { currentMinigame: null } }), true);
    assert.equal(guard.inventoryBlockedByForcedMinigame({ framework: { currentMinigame: null }, deductionBlocking: false }), false);
    window.deductionRuntime.blockingInventory = false;
    assert.equal(guard.inventoryBlockedByForcedMinigame({ framework: { currentMinigame: null } }), false);
    assert.equal(guard.inventoryBlockedByForcedMinigame({ framework: { currentMinigame: { params: { disableClose: true } } } }), true);
    delete window.deductionRuntime;
    assert.equal(guard.inventoryBlockedByForcedMinigame({ framework: { currentMinigame: { params: {} } } }), false);
    assert.equal(guard.inventoryBlockedByForcedMinigame({ deductionBlocking: true }), true);
});

// ---- api-client.js feedPost (U1a's hunk) --------------------------------------------------------------
const apiSrc = read('api-client.js');
const { ApiClient } = await import(put('api-client.js', apiSrc));

function stubSync() {
    const s = { calls: [], ts: 0 };
    window.stateSync = {
        nextClientTs() { s.ts += 1; s.calls.push(['ts', s.ts]); return s.ts; },
        applyServerWrites(answer, clientTs) { s.calls.push(['apply', clientTs, clone(answer.serverGlobals || null)]); }
    };
    return s;
}

test('feedPost in a case: server writes applied once with the clientTs taken at dispatch', async () => {
    const s = stubSync();
    window.deductionRuntime = {};
    let sent = null;
    globalThis.fetch = window.fetch = async (url, init) => {
        sent = { url, body: JSON.parse(init.body) };
        s.calls.push(['fetch']);
        return { ok: true, status: 200, json: async () => ({ success: true, facts: {}, serverGlobals: { deduction_x: true } }) };
    };
    const answer = await ApiClient.feedPost('npc_a', 'obj_1');
    assert.equal(answer.serverGlobals.deduction_x, true);
    assert.match(sent.url, /feed_post$/);
    assert.deepEqual(sent.body, { npc_id: 'npc_a', object_id: 'obj_1' });
    assert.deepEqual(s.calls, [['ts', 1], ['fetch'], ['apply', 1, { deduction_x: true }]]);
    delete window.deductionRuntime;
});

test('feedPost with no runtime: no clientTs taken and no applyServerWrites, writes or not', async () => {
    for (const body of [{ success: true }, { success: true, serverGlobals: { g: 1 } }]) {
        const s = stubSync();
        delete window.deductionRuntime;
        globalThis.fetch = window.fetch = async () => ({ ok: true, status: 200, json: async () => body });
        await ApiClient.feedPost('npc_a');
        assert.deepEqual(s.calls, []);
    }
});

test('feedPost in a case: an answer with no server writes makes no applyServerWrites call', async () => {
    const s = stubSync();
    window.deductionRuntime = {};
    globalThis.fetch = window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true }) });
    await ApiClient.feedPost('npc_a');
    assert.deepEqual(s.calls, [['ts', 1]]);
    delete window.deductionRuntime;
});

// ---- flag-station-minigame.js -----------------------------------------------------------------------------
put('minigames/framework/base-minigame.js', 'export class MinigameScene { constructor() {} }\n');
put('systems/apply-actions.js', 'export function applyActions(list, opts) { (globalThis.__rewards ||= []).push({ list, opts }); }\n');
for (const f of ['display-dashes', 'author-html', 'escape-html', 'lock-scope-refusal', 'flag-wording']) put(`utils/${f}.js`, read(`utils/${f}.js`));
const { FlagStationMinigame } = await import(put('minigames/flag-station/flag-station-minigame.js', read('minigames/flag-station/flag-station-minigame.js')));

function station() {
    const doc = new JSDOM(`<div id="c"><input id="flag-input" value="flag{abc}"><button id="flag-submit-btn"></button>
        <div id="flag-result"></div><div id="reward-notification"></div><ul id="flag-history-list"></ul></div>`).window.document;
    const s = Object.create(FlagStationMinigame.prototype);
    Object.assign(s, { gameId: 5, stationId: 'st1', gameContainer: doc.getElementById('c'), submittedFlags: [], recognisedFlags: [], isSubmitting: false, mode: 'standard' });
    s.getCsrfToken = () => 't';
    s.showRewards = () => {};
    s.updateFlagHistory = () => {};
    s.emitFlagRejected = () => {};
    return s;
}

test('flag station in a case: the submit_flag answer\'s server writes go after the reward grants, with the dispatch clientTs', async () => {
    const s = stubSync();
    globalThis.__rewards = [];
    window.deductionRuntime = {};
    window.eventDispatcher = { emit() {} };
    globalThis.fetch = window.fetch = async () => {
        s.calls.push(['fetch']);
        return { ok: true, status: 200, json: async () => ({ success: true, flagId: 'f1', rewards: [{ type: 'grant_fact', fact: 'x' }], serverGlobals: { deduction_y: true } }) };
    };
    const st = station();
    const origProcess = st.processRewardEvents;
    st.processRewardEvents = function (r) { s.calls.push(['rewards']); return origProcess.call(this, r); };
    await st.submitFlag();
    assert.deepEqual(s.calls, [['ts', 1], ['fetch'], ['rewards'], ['apply', 1, { deduction_y: true }]]);
    delete window.deductionRuntime;
});

test('flag station with no runtime: no clientTs and no applyServerWrites', async () => {
    const s = stubSync();
    delete window.deductionRuntime;
    globalThis.fetch = window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true, flagId: 'f1', serverGlobals: { g: 1 } }) });
    await station().submitFlag();
    assert.deepEqual(s.calls, []);
});

// ---- mail-client-minigame.js (U1a's change) ---------------------------------------------------------------
test('mail: a highlight grant passes source mail (the claim table\'s mail row)', () => {
    const src = read('minigames/mail-client/mail-client-minigame.js');
    const lines = src.split('\n').filter((l) => /grantFact\(highlight\.grants/.test(l));
    assert.equal(lines.length, 1);
    assert.match(lines[0], /source: window\.deductionRuntime \? 'mail' : \(highlight\.id \|\| 'highlight'\)/, 'source mail only while the deduction runtime is installed');
});
