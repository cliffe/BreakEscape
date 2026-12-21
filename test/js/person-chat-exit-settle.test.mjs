// Chat-close cluster, fix round 1 (R1 M1, m1, m3). The two direct close paths (a silent exit step,
// and a spent one-shot reopen) must get the state settle to the server, with sync, BEFORE the
// chat completes, even while the step's own tags (`# set_global`) are still running; and they
// wait for the session-resume overlay like scheduleDialogueAdvance does.
// Drives the REAL PersonChatMinigame methods on compiled ink.
// Run with: node test/js/person-chat-exit-settle.test.mjs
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
const { PersonChatMinigame, END_PROMPT } = await imp('minigames/person-chat/person-chat-minigame.js');
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: stateManager } = await imp('systems/npc-conversation-state.js').then(m => ({ default: m.default || m.npcConversationStateManager }));

function world() {
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: () => {}, on: () => () => {}, off: () => {} };
    window.currentConversationNPCId = null;
    window.NPCGameBridge = {};
    window.npcConversationStateManager = stateManager;
}

function inkFrom(source) {
    const dir = mkdtempSync(join(tmpdir(), 'exit-closes-'));
    writeFileSync(join(dir, 's.ink'), source);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^﻿/, ''));
}

async function chat(json, npcId, extra = {}, npcExtra = {}) {
    stateManager.conversationStates?.delete?.(npcId);
    const npc = { id: npcId, displayName: 'Dana Price', currentKnot: 'start', lastEnteredKnot: 'start', ...npcExtra };
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const conv = new PhoneChatConversation(npcId, mgr, new InkEngine(npcId));
    assert.equal(await conv.loadStory(json), true);
    stateManager.observeGlobalVariableChanges(conv.engine.story, npcId);
    conv.goToKnot('start');
    const shown = []; const over = []; const completed = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId, npc, characters: {}, params: {},
        isConversationActive: true, isClickThroughMode: false, _eventListeners: [], gameState: { isActive: true },
        ui: new Proxy({ showDialogue: (t) => shown.push(t), showChoices: () => {}, hideChoices: () => {} }, {
            get: (t, k) => (k in t ? t[k] : () => {})
        }),
        ...extra
    });
    mg._tagOptions = () => ({});
    mg.showConversationOverMessage = (m) => over.push(m);
    mg.complete = (v) => completed.push(v);
    return { mg, conv, shown, over, completed, npc };
}

const wait = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise(res => setTimeout(res, 20)); };
const OVERLAY_CLOSED = 'break-escape:session-overlay-closed';

/** Record settles and completes in one ordered list; complete() runs the real cleanup once. */
function record(mg) {
    const events = [];
    const orig = stateManager.settleNPCState.bind(stateManager);
    stateManager.settleNPCState = (id, story, meta) => { events.push({ e: 'settle', x: meta.x, sync: meta.sync }); return orig(id, story, meta); };
    let closed = false;
    mg.complete = (v) => { events.push({ e: 'complete', v }); if (!closed) { closed = true; mg.cleanup(); } };
    return { events, restore: () => { stateManager.settleNPCState = orig; } };
}
const settlesBeforeComplete = (events) => events.slice(0, events.findIndex(ev => ev.e === 'complete')).filter(ev => ev.e === 'settle');

const SILENT_EXIT = '-> start\n=== start ===\nDana Price: Hi.\n+ [Never mind.]\n    -> leave\n=== leave ===\n# set_global:probe_flag:true\n# exit_conversation\n-> DONE\n';

async function pickSilentExit(npcId) {
    world();
    const c = await chat(inkFrom(SILENT_EXIT), npcId);
    c.mg.lastResult = c.conv.continue();
    c.displayChoice = () => c.mg.displayAccumulatedDialogue(c.conv.makeChoice(0));
    return c;
}

test('M1: a silent exit step carrying a state tag settles (sync) before the chat completes', async () => {
    const c = await pickSilentExit('dana_settle');
    const { events, restore } = record(c.mg);
    try {
        c.displayChoice();
        await wait();
        const completes = events.filter(ev => ev.e === 'complete');
        assert.deepEqual(completes.map(ev => ev.v), [true], 'closed exactly once');
        const before = settlesBeforeComplete(events);
        assert.ok(before.some(s => s.sync === true && s.x === true), `sync settle with the exit marker before complete: ${JSON.stringify(events)}`);
    } finally { restore(); }
});

test('M1: a silent exit step closes within microtasks, with no timer ticked', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
    world();
    const json = inkFrom('-> start\n=== start ===\n# exit_conversation\n-> DONE\n');
    const { mg, completed } = await chat(json, 'dana_silent_plain');
    mg.showCurrentDialogue();
    for (let i = 0; i < 20; i++) await Promise.resolve();   // the exit tag's own run
    assert.deepEqual(completed, [true], 'closed with no timer ticked');
    } finally { mock.timers.reset(); }
});

test('M3: a silent exit step waits for the session overlay before it completes', async () => {
    const c = await pickSilentExit('dana_overlay');
    const { events, restore } = record(c.mg);
    try {
        window.breakEscapeSessionOverlayShowing = true;
        c.displayChoice();
        await wait();
        assert.equal(events.filter(ev => ev.e === 'complete').length, 0, 'not closed under the overlay');
        window.breakEscapeSessionOverlayShowing = false;
        window.dispatchEvent(new window.Event(OVERLAY_CLOSED));
        await wait(5);
        assert.equal(events.filter(ev => ev.e === 'complete').length, 1, 'closed once the overlay is gone');
        assert.ok(settlesBeforeComplete(events).some(s => s.sync === true));
    } finally { window.breakEscapeSessionOverlayShowing = false; restore(); }
});

// ── m1: the spent one-shot reopen ──
async function spentReopen(source, npcId, restartOnRetalk = false) {
    world();
    const json = inkFrom(source);
    stateManager.conversationStates?.delete?.(npcId);
    const npc = { id: npcId, currentKnot: 'start', lastEnteredKnot: 'start' };
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const first = new PhoneChatConversation(npcId, mgr, new InkEngine(npcId));
    assert.equal(await first.loadStory(json), true);
    first.goToKnot('start');
    let r;
    do { r = first.continue(); } while (!r.choices?.length && !r.hasEnded);
    assert.ok(first.makeChoice(0).text.trim());          // saved before the tag line is read
    const saved = first.saveState();
    const conv = new PhoneChatConversation(npcId, mgr, new InkEngine(npcId));
    assert.equal(await conv.loadStory(json), true);
    stateManager.observeGlobalVariableChanges(conv.engine.story, npcId);
    conv.restoreState(saved);
    const over = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId, npc: { ...npc, restartOnRetalk },
        isResumedConversation: true, _resumedMidKnot: true, characters: {}, isConversationActive: true, params: {},
        ui: new Proxy({}, { get: () => () => {} }),
        displayAccumulatedDialogue: () => {},
        showConversationOverMessage: (m) => over.push(m),
        _eventListeners: [], gameState: { isActive: true }
    });
    mg._tagOptions = () => ({});
    return { mg, over };
}
const FATIMA_SHAPE = '-> start\n=== start ===\nFatima: Hello.\n+ [Bye.]\n    Fatima: Bye then.\n    # exit_conversation\n    -> DONE\n';
const TAGGED = '-> start\n=== start ===\nFatima: Hello.\n+ [Bye.]\n    Fatima: Bye then.\n    # set_global:reopen_flag:true\n    # exit_conversation\n    -> DONE\n';

for (const [name, src] of [['an exit tag', FATIMA_SHAPE], ['a set_global and an exit tag', TAGGED]]) {
    test(`m1: a spent reopen carrying ${name} settles (sync) before the close`, async () => {
        const { mg, over } = await spentReopen(src, 'fatima_settle_' + name.length);
        const { events, restore } = record(mg);
        try {
            mg.showCurrentDialogue();
            await wait();
            assert.deepEqual(events.filter(ev => ev.e === 'complete').map(ev => ev.v), [true], 'closed exactly once');
            assert.deepEqual(over, [], 'no end message');
            assert.ok(settlesBeforeComplete(events).some(s => s.sync === true), `sync settle before complete: ${JSON.stringify(events)}`);
        } finally { restore(); }
    });
}

test('m1: the reopened output\'s set_global is applied before the close', async () => {
    const { mg } = await spentReopen(TAGGED, 'fatima_flag');
    const { events, restore } = record(mg);
    try {
        window.gameState.globalVariables.reopen_flag = undefined;
        mg.showCurrentDialogue();
        await wait();
        assert.equal(window.gameState.globalVariables.reopen_flag, true);
        assert.equal(events.filter(ev => ev.e === 'complete').length, 1);
    } finally { restore(); }
});

test('M3: a spent reopen waits for the session overlay before it completes', async () => {
    const { mg } = await spentReopen(TAGGED, 'fatima_overlay');
    const { events, restore } = record(mg);
    try {
        window.breakEscapeSessionOverlayShowing = true;
        mg.showCurrentDialogue();
        await wait();
        assert.equal(events.filter(ev => ev.e === 'complete').length, 0, 'not closed under the overlay');
        window.breakEscapeSessionOverlayShowing = false;
        window.dispatchEvent(new window.Event(OVERLAY_CLOSED));
        await wait(5);
        assert.equal(events.filter(ev => ev.e === 'complete').length, 1);
        assert.ok(settlesBeforeComplete(events).some(s => s.sync === true));
    } finally { window.breakEscapeSessionOverlayShowing = false; restore(); }
});
