// MI2 (ENG-visit-counts = b): a person-chat NPC's whole ink state survives a reload.
// Plan: tmp/handover/mi2/npcstate/PLAN.md sections 2, 3, 5 and 8 (tests 1-10 and 15-26;
// 11-14 are in state-sync.test.mjs). Fail-first: written before the implementation.
//
// Every test drives a real PersonChatMinigame (Object.create on the prototype, the real
// startConversation, showCurrentDialogue, handleChoice, displayAccumulatedDialogue,
// displayDialogueBlocksSequentially and cleanup) with mocked timers, a recording UI and the
// real state manager. Nothing calls saveNPCState or settleNPCState by hand. A reload is the
// page going away (beforeunload, timers dropped, no cleanup), then what the server would
// hand back: the npcInkVariables and npcStoryStates exports and the globals, each through a
// JSON round trip, imported in game.js order into an empty manager, and a new minigame.
//
// The NPC is the fixture test/js/fixtures/npc_story_states.ink (same shapes as m02 Ms Chen,
// m03 Victoria's ethics_discussion and m01 Derek's #ending_check reply; BUILD_HANDOVER.md
// deviation 4). Its opener `start` is unguarded and counts itself into a shared global, so a
// reload that restarts the story (main today) shows it again.
// Run with: node test/js/npc-story-states.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(), construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = function () { return anything(); };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { forgetNpcLine, forgetShownText } = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: manager, storedJsonBytes } = await imp('systems/npc-conversation-state.js');

const inkJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const fixture = inkJson(join(here, 'fixtures/npc_story_states.json'));
function inkFrom(source) {
    const dir = mkdtempSync(join(tmpdir(), 'npc-story-ink-'));
    writeFileSync(join(dir, 's.ink'), source);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return inkJson(join(dir, 's.json'));
}

const ID = 'story_npc';
const OPENER = 'Hello, I am the opener.';
const GLOBALS = { influence: 0, opener_count: 0, gate_open: false, imported_flag: 0, clue_heard: false, wrapped: false };

// ---- the world ---------------------------------------------------------------------------

let events = [];
let requestSoonCalls = 0;
let inventory = new Map();   // item type -> count, as the server holds it
let giveHold = null;          // when set, giveItem waits on this promise

/** A fresh page: the scenario's globals, the server's globals, an empty manager. */
function world({ globals = GLOBALS, values = {}, readOnly = ['imported_flag'] } = {}) {
    events = [];
    requestSoonCalls = 0;
    inventory = new Map();
    giveHold = null;
    window.gameScenario = { globalVariables: { ...globals } };
    window.gameState = { globalVariables: { ...globals, ...values } };
    manager.conversationStates.clear();
    manager.declaredGlobalNames = null;
    manager.setDeclaredGlobals(Object.keys(globals));
    manager.setReadOnlyGlobals(readOnly);
    window.npcConversationStateManager = manager;
    window.eventDispatcher = { emit: (n, d) => events.push([n, d?.value]), on: () => () => {}, off: () => {} };
    window.stateSync = { requestSoon: () => { requestSoonCalls++; } };
    window.npcManager = { inkEngineCache: new Map() };
    window.currentConversationNPCId = ID;
    // The server's give: once per NPC and item (game.rb refuses a repeat grant)
    window.NPCGameBridge = {
        giveItem: async (npcId, type) => {
            if (giveHold) await giveHold;
            const key = `${npcId}:${type}`;
            if (!inventory.has(key)) inventory.set(key, 1);
            return { success: true, item: { name: type } };
        }
    };
    delete window.endingCheck;
    forgetNpcLine(ID); forgetShownText(ID);
}

/** A give_item the test resolves (or rejects) by hand. */
function holdGives() {
    let resolve, reject;
    giveHold = new Promise((res, rej) => { resolve = res; reject = rej; });
    giveHold.catch(() => {});
    return { resolve: () => { giveHold = null; resolve(); }, reject: () => { giveHold = null; reject(new Error('give failed')); } };
}

const drain = () => new Promise(r => setImmediate(r));
async function advance(ms, step = 50) {
    for (let t = 0; t < ms; t += step) { mock.timers.tick(step); await drain(); }
}
async function until(pred, max = 30000, label = 'condition') {
    for (let t = 0; t < max; t += 50) {
        if (pred()) return;
        mock.timers.tick(50); await drain();
    }
    assert.fail(`timed out waiting for ${label}`);
}

/** A PersonChatMinigame as the framework builds it, recording what it shows. */
function chat({ id = ID, json = fixture, npc } = {}) {
    npc = npc || { id, displayName: 'Story NPC', currentKnot: 'start', storyJSON: json };
    const shown = { lines: [], choices: null, choiceSets: [], over: [] };
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        npcId: id, npc, params: {}, characters: {}, gameState: { isActive: true },
        inkEngine: new InkEngine(id), _eventListeners: [], _lineSeq: 0, _started: true,
        npcManager: { getNPC: () => npc, getConversationHistory: () => [] },
        isClickThroughMode: false, isProcessingDialogue: false,
        ui: new Proxy({
            showDialogue: (t, speaker) => { if (speaker !== 'player') shown.lines.push(String(t).split('\n').pop()); },
            showChoices: (c) => { shown.choices = c.map(x => x.text); shown.choiceSets.push(shown.choices); },
            hideChoices: () => { shown.choices = null; }
        }, { get: (t, k) => (k in t ? t[k] : () => {}) }),
        showConversationOverMessage: (m) => shown.over.push(m),
        endConversation: () => {},
        complete: () => { mg.cleanup(); },
        showError: (m) => { throw new Error(m); }
    });
    window.npcManager.inkEngineCache.set(id, mg.inkEngine);
    return { mg, shown, npc, story: () => mg.inkEngine.story };
}

/** Open a chat and wait for its first choice rest. */
async function open(opts) {
    const c = chat(opts);
    await c.mg.startConversation();
    await until(() => c.shown.choices?.length > 0, 30000, 'the first choices');
    return c;
}

function click(c, text) {
    const idx = (c.mg.lastResult?.choices || []).findIndex(x => x.text === text);
    assert.ok(idx >= 0, `"${text}" is offered: ${JSON.stringify(c.shown.choices)}`);
    c.mg.handleChoice(idx);
}

/** Click and wait for the reply to play out to the next choice rest. */
async function clickToRest(c, text) {
    const sets = c.shown.choiceSets.length;
    click(c, text);
    await until(() => c.shown.choiceSets.length > sets && c.shown.choices?.length > 0, 30000, `the rest after "${text}"`);
}

const sawOpener = (c) => c.shown.lines.some(l => l.includes(OPENER));
const offered = (c, text) => (c.shown.choices || []).includes(text);
const g = (name) => window.gameState.globalVariables[name];
const exportStates = () => (typeof manager.exportNpcStoryStates === 'function' ? manager.exportNpcStoryStates() : undefined) || {};
const settledOf = (id = ID) => manager.getNPCState(id)?.settled;

/** Stop a chat's page dead: its timers dropped, nothing of it runs again, no cleanup. */
function drop(c) {
    const mg = c.mg;
    if (mg.autoAdvanceTimer) clearTimeout(mg.autoAdvanceTimer);
    mg.autoAdvanceTimer = null;
    mg.pendingContinueCallback = null;
    mg._dropPageHideHook();
    mg._cleanedUp = true;
    mg.gameState.isActive = false;
    window.npcManager.inkEngineCache.delete(mg.npcId);
}

/**
 * The page goes away: beforeunload (and pagehide) fire, then every timer of the old page is
 * dropped and nothing of it runs again (no cleanup: a reload never closes the chat). What the
 * server holds comes back through JSON, in game.js order: npcInkVariables, then npcStoryStates.
 */
async function reload(...oldChats) {
    window.dispatchEvent(new window.Event('beforeunload'));
    window.dispatchEvent(new window.Event('pagehide'));
    await drain();
    oldChats.forEach(drop);
    const inkVars = JSON.parse(JSON.stringify(manager.exportNpcInkVariables()));
    const storyStates = JSON.parse(JSON.stringify(exportStates()));
    const globals = JSON.parse(JSON.stringify(window.gameState.globalVariables));
    world({ values: globals });
    manager.importNpcInkVariables(inkVars);
    if (typeof manager.importNpcStoryStates === 'function') manager.importNpcStoryStates(storyStates);
    return { inkVars, storyStates };
}

/** Prelude used by most reload tests: open, take the plain once-only "Thanks", reach the rest. */
async function openAndThank() {
    const c = await open();
    await clickToRest(c, 'Thanks for watching.');
    assert.ok(!offered(c, 'Thanks for watching.'));
    return c;
}

function withTimers(fn) {
    return async () => {
        mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
        try { await fn(); } finally { mock.timers.reset(); }
    };
}

// ---- 1-10: the settled snapshot across a reload ----------------------------------------

test('1 choice rest: a once-only choice taken before the reload stays taken, no opener', withTimers(async () => {
    world();
    const first = await openAndThank();
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    assert.equal(offered(second, 'Thanks for watching.'), false, `spent choice back: ${JSON.stringify(second.shown.choices)}`);
    assert.ok(offered(second, 'Tell me the clue.'), 'the rest of the hub is there');
}));

/** Start a chat without waiting for a choice rest, then let `ms` of mock time pass. */
async function openFor(ms, opts) {
    const c = chat(opts);
    await c.mg.startConversation();
    await advance(ms);
    return c;
}

/** The hash the implementation stamps on a story, read the way the engine exposes it. */
function storyHashOf(json) {
    const eng = new InkEngine('hash_probe');
    eng.loadStory(json);
    return eng.storyHash || '0123456789abcdef'.slice(0, 14);
}

const freshStateJson = (json = fixture) => new inkjs.Story(json).state.ToJson();

test('2 the opener is not replayed and its counter ticks once across a reload', withTimers(async () => {
    world();
    const first = await open();
    assert.equal(sawOpener(first), true, 'the first visit shows the opener');
    assert.equal(g('opener_count'), 1);
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    assert.equal(g('opener_count'), 1, 'the opener ran once, not again after the reload');
}));

test('3 reload with an ending_check reply unshown: the choice is back and its reply has not played', withTimers(async () => {
    world();
    const first = await openAndThank();
    window.endingCheck = { confirm: async () => true };
    click(first, 'Finish up.');
    await advance(1200);
    await reload(first);
    window.endingCheck = { confirm: async () => true };
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    assert.ok(offered(second, 'Finish up.'), `the click is offered again: ${JSON.stringify(second.shown.choices)}`);
    assert.equal(offered(second, 'Thanks for watching.'), false, 'the earlier once-only choice stays taken');
    assert.equal(second.shown.lines.some(l => l.includes('Wrapping up now.')), false, 'the reply was never seen');
}));

test('4 reload with a fast-tag reply unshown: the choice is offered again and the clue line plays', withTimers(async () => {
    world();
    const first = await openAndThank();
    click(first, 'Tell me the clue.');
    await advance(1200);
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    assert.equal(offered(second, 'Thanks for watching.'), false, 'the earlier once-only choice stays taken');
    assert.ok(offered(second, 'Tell me the clue.'), `offered again: ${JSON.stringify(second.shown.choices)}`);
    await clickToRest(second, 'Tell me the clue.');
    assert.ok(second.shown.lines.some(l => l.includes('The clue is under the mat.')), 'the clue line is shown');
    assert.equal(g('clue_heard'), true);
}));

test('5 reload with a slow-tag reply unshown: the choice is offered again and one item results', withTimers(async () => {
    world();
    const first = await openAndThank();
    click(first, 'Hand it over.');
    await advance(1200);
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    assert.equal(offered(second, 'Thanks for watching.'), false, 'the earlier once-only choice stays taken');
    assert.ok(offered(second, 'Hand it over.'), `offered again: ${JSON.stringify(second.shown.choices)}`);
    await clickToRest(second, 'Hand it over.');
    assert.equal(inventory.get(`${ID}:widget`), 1, 'exactly one widget');
}));

const PUSH_INK = `
VAR influence = 0
-> start
=== start ===
Hi.
-> hub
=== hub ===
What now?
* [Push.]
    ~ influence += 5
    Pushed. #ending_check
    -> hub
+ [Leave.]
    Bye. #exit_conversation
    -> DONE
`;
const FINISH_INK = `
-> start
=== start ===
Hi. #give_item:token
* [Finish.]
    Done. #ending_check
    -> after
=== after ===
Afterwards.
-> END
`;

test('6a close within 1.5 s of an ending_check reply and reopen: the choice is back and the global reverts', withTimers(async () => {
    world();
    const json = inkFrom(PUSH_INK);
    const npc = { id: ID, displayName: 'Story NPC', currentKnot: 'start', storyJSON: json };
    const first = await open({ json, npc });
    click(first, 'Push.');
    assert.equal(g('influence'), 5, 'the click raised the global');
    await advance(1200);
    first.mg.cleanup();
    const second = await open({ json, npc });
    assert.ok(offered(second, 'Push.'), `the click is offered again: ${JSON.stringify(second.shown.choices)}`);
    assert.equal(g('influence'), 0, 'the global is back at its pre-click value');
}));

test('6b close at 1.2 s with no settled rest (a held give_item at the opener): the reopen starts at the opener', withTimers(async () => {
    world();
    holdGives();
    const json = inkFrom(FINISH_INK);
    const npc = { id: ID, displayName: 'Story NPC', currentKnot: 'start', storyJSON: json };
    const first = await open({ json, npc });
    assert.ok(first.shown.lines.some(l => l.includes('Hi.')));
    click(first, 'Finish.');
    await advance(1200);
    first.mg.cleanup();
    const second = await openFor(4000, { json, npc });
    assert.ok(second.shown.lines.some(l => l.includes('Hi.')), `the opener is shown again: ${JSON.stringify(second.shown.lines)}`);
    assert.ok(offered(second, 'Finish.'), `the click is offered again: ${JSON.stringify(second.shown.choices)}`);
}));

test('7 REGRESSION GUARD (passes on main): a corrupt saved state falls back to variables only', withTimers(async () => {
    const good = freshStateJson();
    const h = storyHashOf(fixture);
    const bad = {
        truncated: good.slice(0, 40),
        array: '[]',
        noVersion: JSON.stringify({ flows: {}, currentFlowName: 'DEFAULT_FLOW' }),
        probeThrow: JSON.stringify({ inkSaveVersion: 10, flows: { DEFAULT_FLOW: { callstack: 'junk', outputStream: 5 } }, currentFlowName: 'DEFAULT_FLOW' })
    };
    for (const [label, s] of Object.entries(bad)) {
        world();
        manager.importNpcInkVariables({ [ID]: { retyped: 7 } });
        if (typeof manager.importNpcStoryStates === 'function') {
            manager.importNpcStoryStates({ [ID]: { s, h, k: 'hub', c: 'start', at: 1 } });
        }
        const c = chat();
        let loaded = null;
        const realLoad = c.mg.inkEngine.loadStory.bind(c.mg.inkEngine);
        c.mg.inkEngine.loadStory = (j) => { const r = realLoad(j); loaded = c.mg.inkEngine.story; return r; };
        await c.mg.startConversation();
        await until(() => c.shown.choices?.length > 0, 30000, `${label}: choices`);
        assert.ok(c.story() === loaded, `${label}: the story object was not rebuilt`);
        assert.equal(c.story().variablesState.retyped, 7, `${label}: the saved local is kept`);
        await clickToRest(c, 'Ethics.');
        assert.equal(g('influence'), 25, `${label}: the observer still writes shared globals`);
    }
}));

test('8 a real LoadJson failure after the probe is survived: one throw, a working story', withTimers(async () => {
    world();
    const first = await openAndThank();
    await reload(first);
    const proto = Object.getPrototypeOf(new inkjs.Story(fixture).state);
    const realLoadJson = proto.LoadJson;
    let calls = 0;
    let throwCount = 0;
    proto.LoadJson = function (...a) {
        calls++;
        if (calls === 2) { throwCount++; throw new Error('forced LoadJson failure'); }
        return realLoadJson.apply(this, a);
    };
    let second;
    try {
        second = await open();
    } finally {
        proto.LoadJson = realLoadJson;
    }
    assert.equal(throwCount, 1, `the real load (call 2, after the probe) was attempted and failed once; calls=${calls}`);
    assert.ok(second.shown.choices.length > 0, 'a working story with choices');
    await clickToRest(second, 'Ethics.');
    assert.equal(g('influence'), 25, 'the observer fires on the rebuilt story');
}));

test('9 a saved local of the wrong type keeps the declared default', withTimers(async () => {
    world();
    manager.importNpcInkVariables({ [ID]: { retyped: true } });
    const c = await open();
    assert.equal(c.story().variablesState.retyped, 0, 'retyped stays the int default');
}));

test('10 a global that moved elsewhere wins at the settled position: gated choice offered, no opener, spent choice absent', withTimers(async () => {
    world();
    const first = await openAndThank();
    assert.equal(offered(first, 'Gate choice.'), false);
    window.gameState.globalVariables.gate_open = true;
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    assert.equal(offered(second, 'Thanks for watching.'), false, `spent choice back: ${JSON.stringify(second.shown.choices)}`);
    assert.ok(offered(second, 'Gate choice.'), `the gated choice is offered: ${JSON.stringify(second.shown.choices)}`);
}));

// ---- 15-26: sync frequency, saves, deferred settles and the click delta `d` -----------------

const same = (a, b, msg) => assert.ok(a !== undefined && a === b, msg);
const dOf = (name, id = ID) => { const d = settledOf(id)?.d; return d && Object.hasOwn(d, name) ? Array.from(d[name]) : undefined; };
const lineShown = (c, text) => c.shown.lines.some(l => l.includes(text));

test('15 one requestSoon for a choice rest; the cleanup at the same rest adds none', withTimers(async () => {
    // opener_count is not a declared global here, so the opener's counter does not call requestSoon itself
    const { opener_count, ...declared } = GLOBALS;
    world({ globals: declared });
    const c = await open();
    await advance(3000);
    assert.equal(requestSoonCalls, 1, 'the first choice rest asks for one sync');
    c.mg.cleanup();
    await advance(500);
    assert.equal(requestSoonCalls, 1, 'cleanup at the same rest asks for none');
}));

test('16 a click keeps the settled snapshot, and a seeded entry keeps its variables and settled', withTimers(async () => {
    world();
    const c = await open();
    const rest = c.story().state.ToJson();
    click(c, 'Ethics.');
    await advance(500);
    same(exportStates()[ID]?.s, rest, 'within the reply delay the export is still the rest the click was made from');

    // A fresh page: the first chat (Ethics taken) must not run on into the second half
    drop(c);
    world();
    const first = await openAndThank();
    await reload(first);
    const seeded = await open();
    const before = { s: settledOf()?.s, vars: JSON.stringify(manager.getNPCState(ID)?.variables) };
    assert.ok(before.s, 'the seeded entry has a settled snapshot');
    assert.ok(before.vars && before.vars !== '{}' && before.vars !== undefined, 'and its variables');
    click(seeded, 'Ethics.');
    await advance(200);
    same(settledOf()?.s, before.s, 'settled survives the save after the click');
    // Survive, not stay byte-equal: the save writes the story's current values (BUILD_HANDOVER
    // deviation 1), so the seeded locals must still be there with their values
    const after = manager.getNPCState(ID)?.variables || {};
    for (const [k, v] of Object.entries(JSON.parse(before.vars))) {
        assert.deepEqual(after[k], v, `variables survive it too (${k})`);
    }
}));

test('17 a rest reached while a give_item is in flight settles when the item resolves (one sync); a rejected give does not block the next rest', withTimers(async () => {
    world();
    const c = await open();
    const hold = holdGives();
    await clickToRest(c, 'Hand it over.');
    const rest = c.story().state.ToJson();
    assert.ok(exportStates()[ID]?.s, 'the first rest was exported');
    assert.ok(exportStates()[ID].s !== rest, 'the rest reached under a held give is not settled yet');
    const soon = requestSoonCalls;
    hold.resolve();
    await advance(200);
    assert.equal(requestSoonCalls, soon + 1, 'resolving the item settles and asks for one sync');
    same(exportStates()[ID]?.s, rest, 'the export is the rest reached under the give');

    world();
    const d = await open();
    const rejecting = holdGives();
    await clickToRest(d, 'Hand it over.');
    rejecting.reject();
    await advance(200);
    await clickToRest(d, 'Three lines.');
    same(exportStates()[ID]?.s, d.story().state.ToJson(), 'after a rejected give the next rest still settles');
}));

test('18a reload 1.2 s after a +15/+10 click: the replay lands on 25, not 40', withTimers(async () => {
    world();
    const first = await open();
    click(first, 'Ethics.');
    await advance(1200);
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    await clickToRest(second, 'Ethics.');
    assert.equal(g('influence'), 25, 'one click worth of influence');
}));

test('18b reload once the second step of the reply is on screen: no double count', withTimers(async () => {
    world();
    const first = await open();
    click(first, 'Ethics.');
    await until(() => lineShown(first, 'Then we will get on.'), 30000, 'the second step line');
    assert.equal(g('influence'), 25);
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    if (offered(second, 'Ethics.')) await clickToRest(second, 'Ethics.');
    assert.equal(g('influence'), 25, 'resumed: one click worth of influence');
}));

test('19 d is recorded from the reply steps, not the click: [0,15] during the delay, [0,25] across a held give', withTimers(async () => {
    world();
    const calls = [];
    const realSync = manager.syncGlobalVariablesFromStory;
    manager.syncGlobalVariablesFromStory = function (...a) { const r = realSync.apply(this, a); calls.push(r); return r; };
    try {
        const c = await open();
        calls.length = 0;
        click(c, 'Ethics.');
        await drain();
        assert.ok(calls.length >= 1 && calls.every(r => r.length === 0), `the click's sync saw no change: ${JSON.stringify(calls)}`);
        assert.deepEqual(dOf('influence'), [0, 15], 'during the 1.5 s delay d holds the click');

        // The first chat is mid-reply: stop it, or its "+10" lands in the fresh world
        drop(c);
        world();
        const e = await open();
        holdGives();
        await clickToRest(e, 'Hand it over.');
        await clickToRest(e, 'Ethics.');
        assert.deepEqual(dOf('influence'), [0, 25], 'a held give blocks settles, so d spans the whole reply');
    } finally {
        manager.syncGlobalVariablesFromStory = realSync;
    }
}));

test('20 two clicks before a settle: d spans both, a replay lands on 30 not 60, and a cancelling pair drops the name', withTimers(async () => {
    world();
    const first = await open();
    // Three replies run 16.5-18.5 s of reading time, past the 15 s slow-tag timeout (PLAN section 2): keep the hold
    first.mg._slowTagTimeoutMs = 60000;
    holdGives();
    await clickToRest(first, 'Hand it over.');
    await clickToRest(first, 'Ethics.');
    await clickToRest(first, 'Nudge.');
    assert.deepEqual(dOf('influence'), [0, 30], 'd runs from the first before to the latest after');
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    await clickToRest(second, 'Hand it over.');
    await clickToRest(second, 'Ethics.');
    await clickToRest(second, 'Nudge.');
    assert.equal(g('influence'), 30, 'the replay is not added on top');

    world();
    const c = await open();
    // Three replies run 16.5-18.5 s of reading time, past the 15 s slow-tag timeout (PLAN section 2): keep the hold
    c.mg._slowTagTimeoutMs = 60000;
    holdGives();
    await clickToRest(c, 'Hand it over.');
    await clickToRest(c, 'Nudge.');
    assert.deepEqual(dOf('influence'), [0, 5]);
    await clickToRest(c, 'Undo nudge.');
    assert.equal(g('influence'), 0);
    assert.ok(settledOf(), 'a settled snapshot is held');
    assert.equal(dOf('influence'), undefined, 'a name back at its start is dropped');
}));

test('21 a number another NPC moved after the click is reverted by difference; a moved non-number is left alone', withTimers(async () => {
    world();
    const first = await openAndThank();
    click(first, 'Ethics.');
    await drain();
    assert.deepEqual(dOf('influence'), [0, 15], 'd holds the click');
    // Another writer adds 5 between the click and the reload
    window.gameState.globalVariables.influence += 5;
    await reload(first);
    const second = await open();
    assert.equal(sawOpener(second), false, `opener replayed: ${JSON.stringify(second.shown.lines)}`);
    assert.equal(offered(second, 'Thanks for watching.'), false, `spent choice back: ${JSON.stringify(second.shown.choices)}`);
    assert.equal(g('influence'), 5, "the click's 15 is taken off; the other writer's 5 is kept");
    await clickToRest(second, 'Ethics.');
    assert.equal(g('influence'), 30, 'the replayed click counts once: 5 + 25, not 20 + 25');

    // Non-numbers: written back only while gameState still holds `after`
    window.gameState.globalVariables.clue_heard = false;
    assert.equal(manager._applyDelta({ clue_heard: [false, true] }), 0);
    assert.equal(g('clue_heard'), false, 'a boolean that moved since is left alone');
    window.gameState.globalVariables.clue_heard = true;
    assert.equal(manager._applyDelta({ clue_heard: [false, true] }), 1);
    assert.equal(g('clue_heard'), false, 'a boolean still at after is reverted');
}));

test('22 an in-session reopen after a mid-reply close does not revert, and its rest is exported', withTimers(async () => {
    world();
    const npc = { id: ID, displayName: 'Story NPC', currentKnot: 'start', storyJSON: fixture };
    const first = await open({ npc });
    click(first, 'Ethics.');
    await advance(1200);
    first.mg.cleanup();
    const second = await open({ npc });
    assert.equal(g('influence'), 25, 'the reply finished at close and nothing was reverted');
    assert.equal(offered(second, 'Ethics.'), false, `the choice is not offered again: ${JSON.stringify(second.shown.choices)}`);
    same(exportStates()[ID]?.s, second.story().state.ToJson(), "the reopen's rest is exported");
}));

test('23 a click that changes a read-only global leaves it out of d', withTimers(async () => {
    world();
    const c = await open();
    // Three replies run 16.5-18.5 s of reading time, past the 15 s slow-tag timeout (PLAN section 2): keep the hold
    c.mg._slowTagTimeoutMs = 60000;
    holdGives();
    await clickToRest(c, 'Hand it over.');
    await clickToRest(c, 'Ethics.');
    await clickToRest(c, 'Touch imported.');
    assert.ok(settledOf(), 'a settled snapshot is held');
    assert.deepEqual(dOf('influence'), [0, 25], 'the shared global is recorded');
    assert.equal(dOf('imported_flag'), undefined, 'the read-only one is not');
    assert.equal(g('imported_flag'), 0);
}));

test('24 a reload replays the click without an event for the revert and one event for the click', withTimers(async () => {
    world();
    const first = await open();
    click(first, 'Ethics.');
    await advance(1200);
    await reload(first);
    const second = await open();
    const name = 'global_variable_changed:influence';
    assert.equal(events.filter(e => e[0] === name).length, 0, 'opening (and the revert) emits nothing');
    click(second, 'Ethics.');
    await drain();
    const emitted = events.filter(e => e[0] === name);
    assert.equal(emitted.length, 1, `one event for the click: ${JSON.stringify(emitted)}`);
    assert.equal(emitted[0][1], 15, 'carrying the value after one click');
}));

test('25 a give_item resolving while a reply is half on screen does not settle until the next line boundary', withTimers(async () => {
    for (const when of ['delay', 'line two']) {
        world();
        const c = await open();
        const s0 = exportStates()[ID]?.s;
        assert.ok(s0, `${when}: the first rest was exported`);
        const hold = holdGives();
        await clickToRest(c, 'Hand it over.');
        click(c, 'Three lines.');
        let s2 = null;
        if (when === 'delay') {
            hold.resolve();
            await drain();
            same(exportStates()[ID]?.s, s0, 'no settle when the count reaches zero in the reply delay');
        }
        await until(() => lineShown(c, 'Line two.'), 30000, 'Line two.');
        s2 = c.story().state.ToJson();
        if (when === 'line two') {
            hold.resolve();
            await drain();
            same(exportStates()[ID]?.s, s0, 'no settle when the count reaches zero with line two on screen');
        }
        await until(() => lineShown(c, 'Line three.'), 30000, 'Line three.');
        same(exportStates()[ID]?.s, s2, `${when}: settled at the line boundary, with line two read`);
    }
}));

const ID2 = 'story_npc_b';
const openAs = (id, opts = {}) => { window.currentConversationNPCId = id; return open({ id, ...opts }); };

test('26a an entry that d would push over 24 KB is not exported, and the other NPC still is', withTimers(async () => {
    world();
    await openAs(ID);
    await openAs(ID2);
    const a = settledOf(ID);
    assert.ok(a && settledOf(ID2), 'both NPCs have a settled snapshot');
    const o = JSON.parse(a.s);
    o.pad = '';
    a.s = JSON.stringify(o);
    // Pad so the whole exported entry weighs exactly the cap, as the server measures it
    o.pad = 'x'.repeat(24 * 1024 - storedJsonBytes(exportStates()[ID]));
    a.s = JSON.stringify(o);
    assert.equal(storedJsonBytes(exportStates()[ID]), 24 * 1024);
    assert.ok(exportStates()[ID], 'positive control: exactly at the cap it is exported');
    o.pad += 'x';
    a.s = JSON.stringify(o);
    assert.equal(exportStates()[ID], undefined, 'one byte over the cap it is dropped');
    o.pad = o.pad.slice(1);
    a.s = JSON.stringify(o);
    a.d = Object.assign(Object.create(null), { influence: [0, 15] });
    const out = exportStates();
    assert.equal(out[ID], undefined, 'with d over the cap the entry is dropped');
    assert.ok(out[ID2], 'the other NPC stays');
}));

test('26c a small number is weighed at least as wide as Ruby writes it', () => {
    // ActiveSupport::JSON.encode writes 1e-7 as 0.0000001 (9 bytes), JS as 1e-7 (4)
    assert.ok(storedJsonBytes({ d: { a: [0, 1e-7] } }) >= JSON.stringify({ d: { a: [0, 0] } }).length + 8);
    assert.ok(storedJsonBytes({ d: { a: [0, 1.5e-9] } }) >= JSON.stringify({ d: { a: [0, 0] } }).length + 11);
    // e- inside a string is text, not an exponent
    assert.equal(storedJsonBytes({ s: 'see-5' }), JSON.stringify({ s: 'see-5' }).length);
    assert.equal(storedJsonBytes({ s: '1e-9' }), JSON.stringify({ s: '1e-9' }).length);
});

test('26b a forged d is applied only for valid names, and nothing else is written', withTimers(async () => {
    world();
    const seed = await openAs(ID);
    const entry = JSON.parse(JSON.stringify(exportStates()[ID] || null));
    assert.ok(entry, 'a settled entry to forge from');
    await reload(seed);
    world({ values: { influence: 15 } });
    const forgedA = { ...entry, d: { influence: [0, 15] } };
    const forgedB = {
        ...entry,
        d: JSON.parse('{"__proto__":[0,1],"unknown_name":[0,1],"clue_heard":{"x":1},"imported_flag":[0,1]}')
    };
    manager.importNpcInkVariables({ [ID]: {}, [ID2]: {} });
    manager.importNpcStoryStates({ [ID]: forgedA, [ID2]: forgedB });
    // The import refuses entry B whole, so ID2 starts fresh: its opener's own +1 is the only write
    assert.equal(settledOf(ID2), undefined, 'the forged entry is refused');
    const before = { ...window.gameState.globalVariables };
    await openAs(ID2);
    assert.equal(JSON.stringify(window.gameState.globalVariables),
        JSON.stringify({ ...before, opener_count: before.opener_count + 1 }), 'the forged d wrote nothing');
    assert.equal(({}).polluted, undefined);
    assert.equal(Object.getPrototypeOf(window.gameState.globalVariables), Object.prototype);
    await openAs(ID);
    assert.equal(g('influence'), 0, 'the valid d was applied on the first restore');
}));

test('26c a format-valid forged d reaches the apply filter: unknown and read-only names are not written, a valid one is', withTimers(async () => {
    world();
    const seed = await openAs(ID);
    const entry = JSON.parse(JSON.stringify(exportStates()[ID] || null));
    assert.ok(entry, 'a settled entry to forge from');
    await reload(seed);
    // Every name holds its `after`, so only the name filter can stop a write
    world({ values: { influence: 15, imported_flag: 1 } });
    window.gameState.globalVariables.unknown_name = 1;
    const forged = { ...entry, d: { unknown_name: [0, 1], imported_flag: [0, 1], influence: [0, 15] } };
    manager.importNpcInkVariables({ [ID]: {} });
    manager.importNpcStoryStates({ [ID]: forged });
    assert.ok(settledOf(ID)?.d, 'the import kept the entry and its d (format-valid)');
    await openAs(ID);
    assert.equal(g('unknown_name'), 1, 'a name the scenario does not declare is not written');
    assert.equal(g('imported_flag'), 1, 'a read-only name is not written');
    assert.equal(g('influence'), 0, 'the valid name is reverted');
}));

// ---- R1 fixes ------------------------------------------------------------------------------

/** Another story keyed on the NPC's id, as the cached bark engine and a phone chat are. */
function otherStoryFor(id) {
    const eng = new InkEngine(id);
    eng.loadStory(fixture);
    manager.syncGlobalVariablesToStory(eng.story);
    manager.observeGlobalVariableChanges(eng.story, id);
    return eng.story;
}

test('27 a write from another story with the same NPC id stays out of d, and a reload keeps it', withTimers(async () => {
    world();
    const first = await openAndThank();
    assert.ok(settledOf(), 'a settled snapshot is held');
    const bark = otherStoryFor(ID);
    bark.variablesState['influence'] = 15;
    assert.equal(g('influence'), 15, 'the other story wrote the global');
    assert.equal(dOf('influence'), undefined, `d is only the person chat's: ${JSON.stringify(settledOf()?.d)}`);
    await reload(first);
    await open();
    assert.equal(g('influence'), 15, 'the reopen does not undo progress made outside the person chat');
}));

test('28 a hung fast tag batch stops holding settles after the default 15 s; the next rest settles', withTimers(async () => {
    world();
    const c = await openAndThank();
    // A network-backed fast tag (verdict, quest, email) whose promise never settles
    c.mg._trackTags(new Promise(() => {}), ['set_global:clue_heard:true']);
    await clickToRest(c, 'Ethics.');
    const held = c.story().state.ToJson();
    assert.ok(exportStates()[ID]?.s !== held, 'the rest reached under the hung batch is not settled');
    await advance(15100);
    assert.equal(c.mg._tagsInFlight, 0, 'the default timeout released the hung batch');
    await clickToRest(c, 'Tell me the clue.');
    same(exportStates()[ID]?.s, c.story().state.ToJson(), 'the next rest settles');
}));

test('29 a give_item that never answers is released by the default 15 s timeout; a late answer does not touch the count', withTimers(async () => {
    world();
    const c = await open();
    const hold = holdGives();
    await clickToRest(c, 'Hand it over.');
    assert.equal(c.mg._slowTagTimeoutMs, undefined, 'the default timeout is in use');
    assert.ok(c.mg._tagsInFlight > 0, 'the give holds settles');
    await advance(15100);
    assert.equal(c.mg._tagsInFlight, 0, 'released after 15 s');
    await clickToRest(c, 'Ethics.');
    same(exportStates()[ID]?.s, c.story().state.ToJson(), 'the next rest settles');
    hold.resolve();
    await advance(200);
    assert.equal(c.mg._tagsInFlight, 0, 'the late answer does not take the count below zero');
}));

const STATE_OPENER_INK = `=== start ===
Hi, quick one. #set_global:gate_open:true
* [Bye.]
    Bye.
    -> END
`;

test('30 a one-line opening step runs its state tags once, and its rest settles', withTimers(async () => {
    world();
    const json = inkFrom(STATE_OPENER_INK);
    const npc = { id: ID, displayName: 'Story NPC', currentKnot: 'start', storyJSON: json };
    const c = chat({ json, npc });
    // The one-line path takes a line with no newline, as the reopen refresh returns it; ink's own
    // lines end in one, so trim it here
    const realContinue = c.mg.inkEngine.continue.bind(c.mg.inkEngine);
    c.mg.inkEngine.continue = () => { const r = realContinue(); if (r.text) r.text = r.text.trimEnd(); return r; };
    await c.mg.startConversation();
    await until(() => c.shown.choices?.length > 0, 30000, 'the first choices');
    assert.ok(offered(c, 'Bye.'));
    assert.equal(events.filter(e => e[0] === 'global_variable_changed:gate_open').length, 1, 'the tag ran once');
    assert.equal(g('gate_open'), true);
    assert.ok(settledOf(), 'the opening rest is settled');
    c.mg.cleanup();
    assert.equal(events.filter(e => e[0] === 'global_variable_changed:gate_open').length, 1, 'the close does not run it again');
}));

test('31 a d number outside the safe-integer range is not exported, and an import carrying one refuses the d', withTimers(async () => {
    world();
    const seed = await openAs(ID);
    const a = settledOf(ID);
    assert.ok(a, 'a settled snapshot');
    a.d = Object.assign(Object.create(null), { influence: [0, 15] });
    assert.deepEqual(exportStates()[ID]?.d, { influence: [0, 15] }, 'positive control: a safe number is exported');
    a.d = Object.assign(Object.create(null), { influence: [0, 2 ** 60] });
    assert.equal(exportStates()[ID]?.d, undefined, 'an unsafe number is not exported for that name');
    const entry = JSON.parse(JSON.stringify(exportStates()[ID] || null));
    assert.ok(entry, 'the entry itself is still exported');
    await reload(seed);
    manager.importNpcInkVariables({ [ID]: {} });
    manager.importNpcStoryStates({ [ID]: { ...entry, d: { influence: [0, 2 ** 60] } } });
    assert.equal(settledOf(ID)?.d, undefined, 'the import refuses a d holding an unsafe number');
}));

test('32 an import keeps a valid at, and sets 0 for a missing, non-finite or unsafe one', withTimers(async () => {
    world();
    const seed = await openAs(ID);
    const entry = JSON.parse(JSON.stringify(exportStates()[ID] || null));
    assert.ok(entry, 'a settled entry to import');
    const atAfter = async (at) => {
        await reload(seed);
        manager.importNpcInkVariables({ [ID]: {} });
        manager.importNpcStoryStates({ [ID]: { ...entry, at } });
        return settledOf(ID)?.at;
    };
    assert.equal(await atAfter(1700000000000), 1700000000000, 'a valid at is kept');
    assert.equal(await atAfter(undefined), 0, 'a missing at is 0');
    assert.equal(await atAfter('5'), 0, 'a string at is 0');
    assert.equal(await atAfter(2 ** 60), 0, 'an unsafe at is 0');
    assert.equal(await atAfter(null), 0, 'a null at is 0');
}));

test('33 a batch that resolves after its 15 s timeout settles the rest the chat is still at; after a cleanup it settles nothing', withTimers(async () => {
    world();
    const c = await openAndThank();
    let late;
    c.mg._trackTags(new Promise(r => { late = r; }), ['set_global:clue_heard:true']);
    await clickToRest(c, 'Ethics.');
    const rest = c.story().state.ToJson();
    assert.ok(exportStates()[ID]?.s !== rest, 'the rest reached under the batch is not settled');
    await advance(15100);
    assert.equal(c.mg._tagsInFlight, 0, 'the timeout released the batch');
    assert.ok(exportStates()[ID]?.s !== rest, 'still the previous rest after the timeout');
    late();
    await advance(200);
    same(exportStates()[ID]?.s, rest, 'the late resolve settles the rest the chat is still at');
    assert.equal(c.mg._tagsInFlight, 0, 'the count did not go below zero');

    // A late resolve after a cleanup settles nothing
    world();
    const d = await openAndThank();
    let late2;
    d.mg._trackTags(new Promise(r => { late2 = r; }), ['set_global:clue_heard:true']);
    await clickToRest(d, 'Ethics.');
    await advance(15100);
    d.mg.cleanup();
    const before = JSON.stringify(exportStates()[ID]?.s);
    const soon = requestSoonCalls;
    const settles = countSettles();
    late2();
    await advance(200);
    assert.equal(JSON.stringify(exportStates()[ID]?.s), before, 'a late resolve after a cleanup changes nothing stored');
    assert.equal(settles.n, 0, 'and adds no settle');
    assert.equal(requestSoonCalls, soon, 'and asks for no sync');
    settles.stop();

    // The generation guard alone (no cleanup): a newer generation drops the late finish
    world();
    const g = await openAndThank();
    let late3;
    g.mg._trackTags(new Promise(r => { late3 = r; }), ['set_global:clue_heard:true']);
    await clickToRest(g, 'Ethics.');
    await advance(15100);
    g.mg._tagGeneration = (g.mg._tagGeneration || 0) + 1;
    assert.ok(!g.mg._cleanedUp, 'not cleaned up, so only the generation guard can stop it');
    const genBefore = JSON.stringify(exportStates()[ID]?.s);
    const genSettles = countSettles();
    late3();
    await advance(200);
    assert.equal(genSettles.n, 0, 'a late finish from an older generation adds no settle');
    assert.equal(JSON.stringify(exportStates()[ID]?.s), genBefore, 'and changes nothing stored');
    genSettles.stop();
}));

/** Count settleNPCState calls from now on. */
function countSettles() {
    const orig = manager.settleNPCState;
    const out = { n: 0, stop: () => { manager.settleNPCState = orig; } };
    manager.settleNPCState = function (...a) { out.n++; return orig.apply(this, a); };
    return out;
}

test('34 a late reject of a timed-out batch settles the rest like a late resolve', withTimers(async () => {
    world();
    const c = await openAndThank();
    let fail;
    c.mg._trackTags(new Promise((_r, rej) => { fail = rej; }), ['set_global:clue_heard:true']);
    await clickToRest(c, 'Ethics.');
    const rest = c.story().state.ToJson();
    await advance(15100);
    assert.ok(exportStates()[ID]?.s !== rest, 'not settled after the timeout');
    fail(new Error('network'));
    await advance(200);
    same(exportStates()[ID]?.s, rest, 'the late reject settles the rest');
}));

test('35 a newer batch still in flight at the late finish defers the settle until that batch ends', withTimers(async () => {
    world();
    const c = await openAndThank();
    let late, newer;
    c.mg._trackTags(new Promise(r => { late = r; }), ['set_global:clue_heard:true']);
    await clickToRest(c, 'Ethics.');
    const rest = c.story().state.ToJson();
    await advance(15100);
    c.mg._trackTags(new Promise(r => { newer = r; }), ['set_global:clue_heard:true']);
    assert.equal(c.mg._tagsInFlight, 1, 'the newer batch is counted');
    late();
    await advance(200);
    assert.ok(exportStates()[ID]?.s !== rest, 'the late finish settles nothing while the newer batch runs');
    newer();
    await advance(200);
    same(exportStates()[ID]?.s, rest, 'the newer batch ending settles the rest');
}));

const QUIET_END_INK = `VAR clue_heard = false
-> start
=== start ===
Hello there.
* [Ethics.]
    Good point.
    -> hub
=== hub ===
What now?
* [Say nothing.]
    -> DONE
`;

test('36 a late finish does not settle a story already past the rest it was wanted for', withTimers(async () => {
    world();
    const json = inkFrom(QUIET_END_INK);
    const npc = { id: ID, displayName: 'Story NPC', currentKnot: 'start', storyJSON: json };
    const c = chat({ json, npc });
    await c.mg.startConversation();
    await until(() => c.shown.choices?.length > 0, 30000, 'the first choices');
    let late;
    c.mg._trackTags(new Promise(r => { late = r; }), ['set_global:clue_heard:true']);
    await clickToRest(c, 'Ethics.');
    await advance(15100);
    const staleRest = c.mg._settleWanted?.rest;
    assert.ok(Number.isInteger(staleRest), 'the rest is still wanted after the timeout');
    click(c, 'Say nothing.');
    assert.equal(c.mg._settleWanted, null, 'leaving the rest drops the want for it');
    await advance(3000);
    assert.ok(!c.mg._cleanedUp, 'the chat is still open');
    // Second guard: even if a want for the old rest were still held, the late finish refuses it
    c.mg._settleWanted = { sync: true, rest: staleRest };
    const settles = countSettles();
    const soon = requestSoonCalls;
    late();
    await advance(200);
    assert.equal(settles.n, 0, 'no settle under the old rest id');
    assert.equal(requestSoonCalls, soon, 'and no sync request');
    settles.stop();
}));

// ---- R6: the client weighs an entry as the server stores it -------------------------------

test('R6a storedJsonBytes matches ActiveSupport::JSON.encode byte for byte', () => {
    // 166 is ActiveSupport::JSON.encode(entry).bytesize for this entry (measured in Ruby, R6):
    // " and \ escaped, < > & and U+2028 / U+2029 as \uXXXX, controls short or \u00XX, UTF-8 raw.
    const s = 'a"b\\c<d>e&f\u2028g\u2029h\u0001i\u0008\t\n\f\r/j\u007fké中😀\u0085';
    const entry = { s, h: '0123456789abcd', k: 'start', at: 1766300000000, d: { v: ['<x>', 3.5] } };
    assert.equal(storedJsonBytes(entry), 166);
});

test('R6b an entry whose raw s fits but whose stored form does not is left out, not sent to be refused', withTimers(async () => {
    world();
    await openAs(ID);
    await openAs(ID2);
    const a = settledOf(ID);
    const o = JSON.parse(a.s);
    o.pad = '';
    a.s = JSON.stringify(o);
    // Quotes, as a real save is full of: a " in a string is \" in s (2 bytes) and \\\" (4) once stored
    const quotes = Math.floor((24 * 1024 - Buffer.byteLength(a.s) - 1) / 2);
    o.pad = '"'.repeat(quotes);
    a.s = JSON.stringify(o);
    assert.ok(Buffer.byteLength(a.s) < 24 * 1024, 'raw s is under the cap');
    assert.ok(storedJsonBytes({ s: a.s }) > 24 * 1024, 'its stored form is over it');
    const out = exportStates();
    assert.equal(out[ID], undefined, 'left out, so the server never refuses it');
    assert.ok(out[ID2], 'the other NPC stays');
}));

// ---- Hand-overs on a reopen: a hub step a changed global now prints ------------------------
// A chat left at its choices and opened again after a global changed gets that step from the
// reopen refresh, trimmed to one line or none. Its tags must run, once, and never again.

const HANDOVER_INK = `VAR ready = false
VAR silent_ready = false
VAR given = false
VAR ticked = false
-> start
=== start ===
Story NPC: Hello there.
-> hub
=== hub ===
{ ready and not given:
    ~ given = true
    #give_item:key:brass_key
    #set_global:gate_open:true
    #complete_task:collect_key
    Story NPC: Here is the key.
}
{ silent_ready and not ticked:
    ~ ticked = true
    #give_item:key:tin_key
    #complete_task:silent_task
}
+ [What now?]
    Story NPC: Have a look round.
    -> hub
+ [Two things.]
    Story NPC: First thing.
    Story NPC: Second thing. #give_item:key:late_key #set_global:clue_heard:true
    -> hub
`;
const HANDOVER_GLOBALS = { ...GLOBALS, ready: false, silent_ready: false };

/** World for the hand-over tests: every give is recorded with its selector, repeats included. */
function handoverWorld(globals = HANDOVER_GLOBALS) {
    world({ globals });
    const gives = [];
    window.NPCGameBridge.giveItem = async (npcId, type, selector) => {
        gives.push(selector ?? type);
        return { success: true, item: { name: type } };
    };
    const ran = (name) => events.filter(e => e[0] === name).length;
    const ticks = () => events.filter(e => e[0] === 'task_completed_by_npc').length;
    return { gives, ran, ticks };
}
const handoverNpc = (json) => ({ id: ID, displayName: 'Story NPC', currentKnot: 'start', storyJSON: json });
const setG = (name, value) => { window.gameState.globalVariables[name] = value; };
async function reopenAndClose(json, npc) {
    const c = await openAs(ID, { json, npc });
    await advance(500);
    c.mg.cleanup();
    await advance(500);
    return c;
}

test('38 reopen with one new line: its give, global and task each run once, and later talks run none', withTimers(async () => {
    const { gives, ran, ticks } = handoverWorld();
    const json = inkFrom(HANDOVER_INK);
    const npc = handoverNpc(json);
    await reopenAndClose(json, npc);
    assert.deepEqual(gives, [], 'nothing handed over yet');
    setG('ready', true);
    const second = await reopenAndClose(json, npc);
    assert.ok(second.shown.lines.some(l => l.includes('Here is the key.')), `line shown: ${JSON.stringify(second.shown.lines)}`);
    assert.ok(offered(second, 'What now?'), 'choices follow the line');
    assert.equal(gives.length, 1, `one give: ${JSON.stringify(gives)}`);
    assert.equal(ran('global_variable_changed:gate_open'), 1);
    assert.equal(ticks(), 1);
    await reopenAndClose(json, npc);
    await reopenAndClose(json, npc);
    assert.equal(gives.length, 1, 'no second give');
    assert.equal(ran('global_variable_changed:gate_open'), 1, 'no second global');
    assert.equal(ticks(), 1, 'no second tick');
}));

test('39 reopen with tags and no line: the last line stays as the recap, tags run once', withTimers(async () => {
    const { gives, ticks } = handoverWorld();
    const json = inkFrom(HANDOVER_INK);
    const npc = handoverNpc(json);
    await reopenAndClose(json, npc);
    setG('silent_ready', true);
    const second = await reopenAndClose(json, npc);
    assert.equal(second.shown.lines.length, 1);
    assert.ok(second.shown.lines[0].endsWith('Hello there.'), `the last line is shown again: ${second.shown.lines[0]}`);
    assert.equal(second.shown.choiceSets.length, 1, 'choices shown once');
    assert.equal(gives.length, 1, `one give: ${JSON.stringify(gives)}`);
    assert.equal(ticks(), 1);
    await reopenAndClose(json, npc);
    assert.equal(gives.length, 1, 'no second give');
    assert.equal(ticks(), 1, 'no second tick');
}));

test('40 reopen with a hand-over, then a reload: one give, and the next talk is past it', withTimers(async () => {
    const { gives } = handoverWorld();
    const json = inkFrom(HANDOVER_INK);
    const npc = handoverNpc(json);
    await reopenAndClose(json, npc);
    setG('silent_ready', true);
    const second = await openAs(ID, { json, npc });
    await advance(500);
    assert.equal(gives.length, 1);
    await reload(second);
    window.NPCGameBridge.giveItem = async (n, type, sel) => { gives.push(sel ?? type); return { success: true, item: { name: type } }; };
    await reopenAndClose(json, npc);
    assert.equal(gives.length, 1, `not given again after the reload: ${JSON.stringify(gives)}`);
}));

test('41 REGRESSION GUARD (passes on main): closed before a reply\'s last, tagged line: the next talk shows it and runs its tags once', withTimers(async () => {
    const { gives, ran } = handoverWorld();
    const json = inkFrom(HANDOVER_INK);
    const npc = handoverNpc(json);
    const first = await openAs(ID, { json, npc });
    click(first, 'Two things.');
    await until(() => first.shown.lines.some(l => l.includes('First thing.')), 30000, 'the first line');
    assert.equal(first.shown.lines.some(l => l.includes('Second thing.')), false, 'closed before the last line');
    assert.equal(gives.length, 0);
    first.mg.cleanup();
    await advance(500);
    const second = await reopenAndClose(json, npc);
    assert.ok(second.shown.lines.some(l => l.includes('Second thing.')), `the last line plays: ${JSON.stringify(second.shown.lines)}`);
    assert.equal(gives.length, 1, `one give: ${JSON.stringify(gives)}`);
    assert.equal(ran('global_variable_changed:clue_heard'), 1);
    await reopenAndClose(json, npc);
    assert.equal(gives.length, 1, 'no second give');
    assert.equal(ran('global_variable_changed:clue_heard'), 1, 'no second global');
}));

const TAIL_INK = `VAR quiet = false
-> start
=== start ===
Story NPC: Hello there.
-> hub
=== hub ===
#complete_task:done_before
{ not quiet:
    Story NPC: Anything else?
}
~ quiet = false
+ [Hand it over.]
    Story NPC: Here you go.
    #give_item:key:tail_key
    ~ quiet = true
    -> hub
`;
for (const [n, reopenRefreshesHub] of [[43, false], [44, true]]) {
    test(`${n} closed on a reply's last line with a give still after it: the reopen gives it once (reopenRefreshesHub ${reopenRefreshesHub})`, withTimers(async () => {
        const { gives } = handoverWorld();
        const json = inkFrom(TAIL_INK);
        const npc = { ...handoverNpc(json), reopenRefreshesHub };
        const first = await openAs(ID, { json, npc });
        click(first, 'Hand it over.');
        await until(() => first.shown.lines.some(l => l.includes('Here you go.')), 30000, 'the reply line');
        first.mg.cleanup();
        await advance(500);
        const second = await reopenAndClose(json, npc);
        assert.ok(offered(second, 'Hand it over.'), 'choices are back');
        assert.deepEqual(gives, ['tail_key'], 'given once');
        // The hub's re-check tag is in the tail too (as Ruth's is), and must not cancel the refresh
        assert.equal(second.shown.lines.some(l => l.includes('Anything else?')), reopenRefreshesHub, 'the hub\'s own line only for a person with the setting');
        await reopenAndClose(json, npc);
        assert.deepEqual(gives, ['tail_key'], 'no second give');
    }));
}

test('42 the Social Engineering lab: Ruth hands over the recon key when she is opened again after the plan', withTimers(async () => {
    const json = inkJson(join(root, 'scenarios/lab_social_engineering/ink/ruth.json'));
    const { gives } = handoverWorld({ plan_done: false, fairbairn_condition_heard: false, report_filed: false });
    const npc = { id: ID, displayName: 'Ruth', currentKnot: 'start', storyJSON: json };
    const first = await openAs(ID, { json, npc });
    await clickToRest(first, first.shown.choices[0]); // her opening question, then her hub
    first.mg.cleanup();
    await advance(500);
    assert.deepEqual(gives, []);
    setG('fairbairn_condition_heard', true);
    setG('plan_done', true);
    await reopenAndClose(json, npc);
    assert.equal(gives.length, 1, `the key is given once: ${JSON.stringify(gives)}`);
    await reopenAndClose(json, npc);
    assert.equal(gives.length, 1, 'and not again');
}));

test('38 forced scene resume: a rest seeded through importNpcStoryStates and opened with startKnot null keeps the rest', withTimers(async () => {
    world();
    const first = await openAndThank();
    const { storyStates } = await reload(first);
    assert.ok(storyStates[ID], 'the rest reached the server');
    const c = chat();
    c.mg.params = { startKnot: null };   // what resumeForcedScene passes (resumeAtRest)
    await c.mg.startConversation();
    await until(() => c.shown.choices?.length > 0, 30000, 'the resumed choices');
    assert.equal(sawOpener(c), false, `opener replayed: ${JSON.stringify(c.shown.lines)}`);
    assert.equal(offered(c, 'Thanks for watching.'), false, `spent choice back: ${JSON.stringify(c.shown.choices)}`);
    assert.ok(offered(c, 'Tell me the clue.'), 'the rest of the hub is there');
}));
