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
const { default: manager } = await imp('systems/npc-conversation-state.js');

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

/**
 * The page goes away: beforeunload (and pagehide) fire, then every timer of the old page is
 * dropped and nothing of it runs again (no cleanup: a reload never closes the chat). What the
 * server holds comes back through JSON, in game.js order: npcInkVariables, then npcStoryStates.
 */
async function reload(...oldChats) {
    window.dispatchEvent(new window.Event('beforeunload'));
    window.dispatchEvent(new window.Event('pagehide'));
    await drain();
    for (const c of oldChats) {
        const mg = c.mg;
        if (mg.autoAdvanceTimer) clearTimeout(mg.autoAdvanceTimer);
        mg.autoAdvanceTimer = null;
        mg.pendingContinueCallback = null;
        mg._dropPageHideHook();
        mg._cleanedUp = true;
        mg.gameState.isActive = false;
        window.npcManager.inkEngineCache.delete(mg.npcId);
    }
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
