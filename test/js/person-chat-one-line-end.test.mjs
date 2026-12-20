// A chat that opens on a knot whose only content is one line then `-> END` (test_bark_bubbles
// Dana, Lee, Amira) printed its line and ended in one continue(). showCurrentDialogue saw hasEnded and went straight to
// the "End of conversation" message: the line was never shown. (A longer knot is fine:
// continue() returns one line at a time, so only its last line arrives with hasEnded.)
// Drives the REAL PersonChatMinigame methods on a compiled story.
// Run with: node test/js/person-chat-one-line-end.test.mjs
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
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: stateManager } = await imp('systems/npc-conversation-state.js').then(m => ({ default: m.default || m.npcConversationStateManager }));

function world() {
    const events = [];
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d?.value]), on: () => () => {}, off: () => {} };
    window.currentConversationNPCId = null;
    window.NPCGameBridge = {};
    window.npcConversationStateManager = stateManager;
    return events;
}

function inkFrom(source) {
    const dir = mkdtempSync(join(tmpdir(), 'one-line-end-'));
    writeFileSync(join(dir, 's.ink'), source);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^\uFEFF/, ''));
}

// A fresh chat opened at `knot`, before anything has been read (as the game opens one).
async function chat(json, knot, npcId) {
    stateManager.conversationStates?.delete?.(npcId);
    const npc = { id: npcId, displayName: 'Dana Price', currentKnot: knot, lastEnteredKnot: knot };
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const conv = new PhoneChatConversation(npcId, mgr, new InkEngine(npcId));
    assert.equal(await conv.loadStory(json), true);
    stateManager.observeGlobalVariableChanges(conv.engine.story, npcId);
    conv.goToKnot(knot);
    const shown = [];
    const over = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId, npc, characters: {}, params: {},
        isConversationActive: true, isClickThroughMode: false, _eventListeners: [], gameState: { isActive: true },
        ui: new Proxy({ showDialogue: (t) => shown.push(t), showChoices: () => {}, hideChoices: () => {} }, {
            get: (t, k) => (k in t ? t[k] : () => {})
        })
    });
    mg._tagOptions = () => ({});
    mg.showConversationOverMessage = (m) => over.push({ m, shownBefore: shown.length });
    return { mg, conv, shown, over };
}

async function settle(ms = 30000) {
    for (let t = 0; t < ms; t += 250) {
        mock.timers.tick(250);
        for (let i = 0; i < 10; i++) await Promise.resolve();
    }
}

test('a one-line knot that ENDs shows its line, then the end message', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        world();
        const json = inkFrom('-> start\n=== start ===\nDana Price: Just doing my rounds. Nothing to see here.\n-> END\n');
        const { mg, shown, over } = await chat(json, 'start', 'dana_one_line');
        mg.showCurrentDialogue();
        await settle();
        assert.ok(shown.some(t => /Just doing my rounds/.test(t)), `the line is shown (shown: ${JSON.stringify(shown)})`);
        assert.equal(over.length, 1, 'the end message once');
        assert.ok(over[0].shownBefore >= 1, 'the end message comes after the line');
    } finally { mock.timers.reset(); }
});

test('guard: a multi-line opening knot that ENDs shows every line and runs its tags (eh_lodge reveal replay)', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        world();
        const json = inkFrom([
            'VAR seen = false',
            '-> start',
            '=== start ===',
            '{ seen:',
            '    -> END',
            '}',
            '-> reveal',
            '=== reveal ===',
            'Dana Price: Thank you. These are the last leaves.',
            'Dana Price: Tonight it reads whole again.',
            'Narrator: She makes for the stairs. #set_global:seen:true',
            '-> END', ''
        ].join('\n'));
        const { mg, shown, over } = await chat(json, 'start', 'dana_reveal');
        mg.showCurrentDialogue();
        await settle();
        const all = shown.join('\n');
        assert.match(all, /last leaves/);
        assert.match(all, /reads whole again/);
        assert.match(all, /makes for the stairs/);
        assert.equal(window.gameState.globalVariables.seen, true, 'the knot\'s #set_global ran');
        assert.equal(over.length, 1, 'the end message once, after the lines');
    } finally { mock.timers.reset(); }
});

test('a story that ENDs with no text still shows the end message straight away', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        world();
        const json = inkFrom('VAR seen = true\n-> start\n=== start ===\n{ seen:\n    -> END\n}\nNever shown.\n-> END\n');
        const { mg, shown, over } = await chat(json, 'start', 'dana_empty');
        mg.showCurrentDialogue();
        assert.equal(over.length, 1, 'end message at once');
        assert.equal(shown.length, 0);
    } finally { mock.timers.reset(); }
});

test('a one-line knot with #exit_conversation then DONE (eh_lodge doorman) shows its line, then closes', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        const events = world();
        const json = inkFrom('VAR door_said = false\n-> start\n=== start ===\nDana Price: Members only below. #set_global:door_said:true #exit_conversation\n-> DONE\n');
        const { mg, shown, over } = await chat(json, 'start', 'dana_exit');
        const closed = [];
        mg.complete = (v) => closed.push({ v, shownBefore: shown.length });
        mg.showCurrentDialogue();
        await settle();
        assert.ok(shown.some(t => /Members only below/.test(t)), `the line is shown (shown: ${JSON.stringify(shown)})`);
        assert.equal(over.length, 0, 'no "End of conversation" message');
        assert.equal(closed.length, 1, 'the exit tag closes the chat once');
        assert.ok(closed[0].shownBefore >= 1, 'after the line');
        assert.equal(events.filter(e => e[0] === 'global_variable_changed:door_said').length, 1,
            `the line's tags run exactly once (events: ${JSON.stringify(events)})`);
    } finally { mock.timers.reset(); }
});
