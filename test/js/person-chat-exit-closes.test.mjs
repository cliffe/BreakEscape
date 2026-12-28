// Chat-close cluster (backlog Engine and UI lines 84 and 86).
//  - A spent reopen with restartOnRetalk:false whose flushed tags include #exit_conversation closes
//    the chat; it used to show "(End of conversation)" after running the tags (m01 Fatima, re-talk).
//  - An exit step with no spoken line closes at once; it used to sit on an empty chat for 1 s
//    through scheduleDialogueAdvance (and, in click-through mode, wait for a click on nothing).
// Drives the REAL PersonChatMinigame methods on compiled ink.
// Run with: node test/js/person-chat-exit-closes.test.mjs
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
const { closedByExit } = await imp('minigames/person-chat/person-chat-reopen.js');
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

// ── Line 86: an exit step with no spoken line ──
test('an exit step with no line closes at once, not after 1 s', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        world();
        const json = inkFrom('-> start\n=== start ===\n~ temp x = 1\n# exit_conversation\n-> DONE\n');
        const { mg, shown, over, completed } = await chat(json, 'dana_silent_exit');
        mg.showCurrentDialogue();
        for (let i = 0; i < 20; i++) await Promise.resolve();   // the exit tag's own run (microtasks, no timer)
        assert.deepEqual(completed, [true], 'closed with no timer ticked');
        assert.equal(shown.length, 0);
        assert.equal(over.length, 0, 'no end message');
    } finally { mock.timers.reset(); }
});

test('an exit step with no line closes in click-through mode too (no click on an empty chat)', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        world();
        const json = inkFrom('-> start\n=== start ===\n# exit_conversation\n-> DONE\n');
        const { mg, completed } = await chat(json, 'dana_silent_exit_ct', { isClickThroughMode: true });
        mg.showCurrentDialogue();
        for (let i = 0; i < 20; i++) await Promise.resolve();
        assert.deepEqual(completed, [true]);
    } finally { mock.timers.reset(); }
});

test('guard: an exit with a spoken line still shows it, then closes after the hold', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        world();
        const json = inkFrom('-> start\n=== start ===\nDana Price: Right, off you go.\n# exit_conversation\n-> DONE\n');
        const { mg, shown, completed } = await chat(json, 'dana_spoken_exit');
        mg.showCurrentDialogue();
        assert.deepEqual(completed, [], 'not closed before the line is read');
        for (let t = 0; t < 30000; t += 250) { mock.timers.tick(250); for (let i = 0; i < 10; i++) await Promise.resolve(); }
        assert.ok(shown.some(s => /off you go/.test(s)));
        assert.deepEqual(completed, [true]);
    } finally { mock.timers.reset(); }
});

// ── Line 84: a spent reopen with restartOnRetalk:false ──
const fatima = JSON.parse(readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_npc_fatima_begum.json'), 'utf8').replace(/^﻿/, ''));

async function spentReopen(restartOnRetalk) {
    const npc = { id: 'fatima_begum', currentKnot: 'start', lastEnteredKnot: 'start' };
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const first = new PhoneChatConversation(npc.id, mgr, new InkEngine(npc.id));
    assert.equal(await first.loadStory(fatima), true);
    first.goToKnot('start');
    let r;
    do { r = first.continue(); } while (!r.choices?.length && !r.hasEnded);
    assert.ok(first.makeChoice(0).text.trim());          // saved before the tag line is read
    const saved = first.saveState();
    const conv = new PhoneChatConversation(npc.id, mgr, new InkEngine(npc.id));
    assert.equal(await conv.loadStory(fatima), true);
    conv.restoreState(saved);
    const completed = []; const over = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId: npc.id, npc: { ...npc, restartOnRetalk },
        isResumedConversation: true, _resumedMidKnot: true, characters: {}, isConversationActive: true, params: {},
        ui: new Proxy({}, { get: () => () => {} }),
        displayAccumulatedDialogue: () => {},
        showConversationOverMessage: (m) => over.push(m),
        complete: (v) => completed.push(v)
    });
    return { mg, completed, over };
}

test('a spent reopen with restartOnRetalk:false and #exit_conversation closes the chat', async () => {
    world();
    const { mg, completed, over } = await spentReopen(false);
    mg.showCurrentDialogue();
    assert.deepEqual(completed, [true]);
    assert.deepEqual(over, [], 'no end message');
});

test('guard: a spent reopen whose tags carry no exit still shows the end message', async () => {
    world();
    const json = inkFrom('-> start\n=== start ===\nDana: Hello.\n# set_global:x:true\n-> DONE\n');
    const npc = { id: 'dana_noexit', currentKnot: 'start', lastEnteredKnot: 'start' };
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const first = new PhoneChatConversation(npc.id, mgr, new InkEngine(npc.id));
    await first.loadStory(json);
    first.goToKnot('start');
    first.continue();
    const saved = first.saveState();
    const conv = new PhoneChatConversation(npc.id, mgr, new InkEngine(npc.id));
    await conv.loadStory(json);
    conv.restoreState(saved);
    const completed = []; const over = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId: npc.id, npc: { ...npc, restartOnRetalk: false },
        isResumedConversation: true, _resumedMidKnot: true, characters: {}, isConversationActive: true, params: {},
        ui: new Proxy({}, { get: () => () => {} }),
        displayAccumulatedDialogue: () => {},
        showConversationOverMessage: (m) => over.push(m),
        complete: (v) => completed.push(v)
    });
    mg.showCurrentDialogue();
    assert.deepEqual(completed, []);
    assert.deepEqual(over, [END_PROMPT]);
});

// ── A later step with a line AND #exit_conversation (EH1, live) ──
// The step after the first used to run its tags and close without showing or voicing its line.
async function lastLine(source, npcId, extra = {}) {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        world();
        const emits = [];
        window.eventDispatcher.emit = (name, data) => emits.push([name, data]);
        const { mg, shown, over, completed } = await chat(inkFrom(source), npcId, extra);
        mg.showCurrentDialogue();
        for (let t = 0; t < 30000; t += 250) { mock.timers.tick(250); for (let i = 0; i < 10; i++) await Promise.resolve(); }
        return { emits, shown, over, completed, left: window.gameState.globalVariables.left, story: mg.inkEngine.story };
    } finally { mock.timers.reset(); }
}

test('a second step with its own line and #exit_conversation shows the line, runs its tags once, then closes', async () => {
    const r = await lastLine('VAR left = false\n-> start\n=== start ===\nDana Price: First thing. #speaker:dana_price\n'
        + 'Dana Price: Last thing, then go. #exit_conversation #set_global:left:true\n-> DONE\n', 'dana_last_line');
    assert.ok(r.shown.some(s => /First thing/.test(s)), 'first line shown');
    assert.ok(r.shown.some(s => /Last thing, then go/.test(s)), 'last line shown before the close');
    assert.equal(r.left, true, 'set_global ran');
    const sets = r.emits.filter(([n, d]) => /global/i.test(n) && JSON.stringify(d).includes('left'));
    assert.equal(sets.length, 1, `the set_global ran once: ${JSON.stringify(r.emits.map(e => e[0]))}`);
    assert.equal(r.story.variablesState.left, true, 'the story has it too');
    assert.deepEqual(r.completed, [true], 'closed once');
    assert.equal(closedByExit('dana_last_line'), true, 'marked as closed by its exit');
    assert.deepEqual(r.over, [], 'no end message');
});

test('control: the exit tags on their own line after the last line still close after it', async () => {
    const r = await lastLine('VAR left = false\n-> start\n=== start ===\nDana Price: First thing. #speaker:dana_price\n'
        + 'Dana Price: Last thing, then go.\n# exit_conversation\n# set_global:left:true\n-> DONE\n', 'dana_last_line_ctl');
    assert.ok(r.shown.some(s => /Last thing, then go/.test(s)));
    assert.equal(r.left, true);
    assert.deepEqual(r.completed, [true]);
    assert.deepEqual(r.over, []);
});

test('Skip all stops on that step: its line is shown before the close', async () => {
    const r = await lastLine('VAR left = false\n-> start\n=== start ===\nDana Price: First thing. #speaker:dana_price\n'
        + 'Dana Price: Last thing, then go. #exit_conversation #set_global:left:true\n-> DONE\n', 'dana_last_line_skip', { _skipBlock: true, _skipCount: 0, _lineSeq: 0 });
    assert.ok(r.shown.some(s => /Last thing, then go/.test(s)));
    assert.equal(r.left, true);
    assert.deepEqual(r.completed, [true]);
});

// The live tester's scenario: the same check on its compiled ink (Abena: tags on the line; Colin: the control)
for (const [npcId, flag] of [['abena_asante', 'abena_left'], ['colin_thwaite', 'colin_left']]) {
    test(`test_exit_last_line ${npcId}: the last line shows, ${flag} is set, the chat closes once`, async () => {
        mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
        try {
            world();
            const json = JSON.parse(readFileSync(join(root, `scenarios/test_exit_last_line/ink/${npcId}.json`), 'utf8').replace(/^﻿/, ''));
            const { mg, shown, over, completed } = await chat(json, `tell_${npcId}`);
            mg.showCurrentDialogue();
            for (let t = 0; t < 30000; t += 250) { mock.timers.tick(250); for (let i = 0; i < 10; i++) await Promise.resolve(); }
            assert.ok(shown.some(s => /gone to collect the post/.test(s)), JSON.stringify(shown));
            assert.equal(window.gameState.globalVariables[flag], true);
            assert.deepEqual(completed, [true]);
            assert.deepEqual(over, []);
        } finally { mock.timers.reset(); }
    });
}
