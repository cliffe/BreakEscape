// Two person-chat tag gaps.
// 1. An opening step of tags alone that ends (`#set_global #exit_conversation` / `-> DONE`) never ran its
//    tags and showed "(End of conversation)" even for an exit tag. (PhoneChatConversation.processTags
//    does NOT fire exit_conversation: only end_conversation, and that one dispatches a CustomEvent.)
// 2. Suspected: the all-blocks exit close in displayDialogueBlocksSequentially never called markClosedByExit.
//    Not a gap: its only caller, displayAccumulatedDialogue, runs rememberShownText first, which sets the
//    exit flag from the same tags. The last test guards that; it passes on the base source too.
// Drives the REAL PersonChatMinigame methods on compiled stories.
// Run with: node test/js/person-chat-tag-gaps.test.mjs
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
const { forgetShownText, closedByExit } = await imp('minigames/person-chat/person-chat-reopen.js');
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
    const dir = mkdtempSync(join(tmpdir(), 'tag-gaps-'));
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


const count = (events, name) => events.filter(e => e[0] === name).length;

test('tags alone (#set_global #exit_conversation) then DONE: tags run once, chat closes, no end message', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        const events = world();
        forgetShownText();
        const json = inkFrom('VAR x = false\n-> start\n=== start ===\n#set_global:x:true #exit_conversation\n-> DONE\n');
        const { mg, shown, over } = await chat(json, 'start', 'tg_exit');
        const closed = [];
        mg.complete = (v) => closed.push(v);
        mg.showCurrentDialogue();
        await settle();
        assert.equal(count(events, 'global_variable_changed:x'), 1, `set_global once (events: ${JSON.stringify(events)})`);
        assert.equal(window.gameState.globalVariables.x, true);
        assert.deepEqual(closed, [true], 'closed through complete(true)');
        assert.equal(over.length, 0, 'no end message');
        assert.equal(shown.length, 0);
        assert.equal(closedByExit('tg_exit'), true, 'marked closed by exit');
    } finally { mock.timers.reset(); }
});

test('tags alone (#set_global) then END: tags run once, end message shown', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        const events = world();
        forgetShownText();
        const json = inkFrom('VAR x = false\n-> start\n=== start ===\n#set_global:x:true\n-> END\n');
        const { mg, over } = await chat(json, 'start', 'tg_end');
        const closed = [];
        mg.complete = (v) => closed.push(v);
        mg.showCurrentDialogue();
        await settle();
        assert.equal(count(events, 'global_variable_changed:x'), 1, `set_global once (events: ${JSON.stringify(events)})`);
        assert.equal(over.length, 1, 'end message once');
        assert.deepEqual(closed, [], 'not closed');
        assert.equal(closedByExit('tg_end'), false);
    } finally { mock.timers.reset(); }
});

test('a reopen of a spent story still runs its tags exactly once', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        const events = world();
        forgetShownText();
        const json = inkFrom([
            'VAR x = false', '-> start', '=== start ===', 'Dana Price: Hello.',
            '* [Bye] -> bye', '=== bye ===', 'Dana Price: Right then.', '#set_global:x:true #exit_conversation', '-> DONE', ''
        ].join('\n'));
        const npcId = 'tg_spent';
        const first = await chat(json, 'start', npcId);
        let r;
        do { r = first.conv.continue(); } while (!r.choices?.length && !r.hasEnded);
        assert.ok(first.conv.makeChoice(0).text.trim(), 'reply line read, tag line unread');
        const saved = first.conv.saveState();

        const { mg, conv, over } = await chat(json, 'start', npcId);
        assert.equal(conv.restoreState(saved), true);
        assert.equal(conv.engine.story.canContinue, true, 'precondition: the tag line is unread');
        mg.isResumedConversation = true;
        mg.npc.restartOnRetalk = false;
        const closed = [];
        mg.complete = (v) => closed.push(v);
        mg.showCurrentDialogue();
        await settle();
        assert.equal(count(events, 'global_variable_changed:x'), 1, `exactly once (events: ${JSON.stringify(events)})`);
        assert.equal(over.length, 0, 'no end message: the spent exit closes the chat (chat-close cluster, line 84)');
        assert.deepEqual(closed, [true]);
    } finally { mock.timers.reset(); }
});

test('guard (no gap): the all-blocks exit close already marks the NPC closed by exit', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    try {
        world();
        forgetShownText();
        const json = inkFrom([
            '-> start', '=== start ===', 'Dana Price: Mind how you go. #exit_conversation',
            '-> hub', '=== hub ===', '* [Ask again] -> hub', ''
        ].join('\n'));
        const { mg, conv, shown } = await chat(json, 'start', 'tg_blocks');
        const closed = [];
        mg.complete = (v) => closed.push(v);
        mg.showCurrentDialogue();
        await settle();
        assert.ok(shown.some(t => /Mind how you go/.test(t)), 'the line was shown');
        assert.deepEqual(closed, [true], 'closed via the all-blocks exit path');
        assert.equal(conv.engine.story.currentChoices.length > 0 || conv.engine.story.canContinue, true, 'story left resting past the exit');
        assert.equal(closedByExit('tg_blocks'), true, 'already set, so start() will not treat the saved choices as a reopen');
    } finally { mock.timers.reset(); }
});
