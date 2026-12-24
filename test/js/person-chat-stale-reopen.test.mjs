// m01 touch item 4a: reopening a chat replayed an out-of-date line.
// Maya: the first tap after the arrest gave an old line and the end prompt; only the second tap
// gave the new conversation. Now a reopen whose first output is a line already shown, then the
// end, skips it and restarts at once (staleEndOnReopen).
// Kevin: the chat resumed on a reminder line first said minutes earlier, after the mission had
// moved on. Now a task done since the chat was left starts a fresh visit (freshVisitForStaleRest).
// Drives the real PersonChatMinigame.startConversation with made-up ink compiled by bin/inklecate.
// Run with: node test/js/person-chat-stale-reopen.test.mjs
import test from 'node:test';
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
const reopen = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: manager } = await imp('systems/npc-conversation-state.js');

function inkFrom(lines) {
    const dir = mkdtempSync(join(tmpdir(), 'stale-reopen-'));
    writeFileSync(join(dir, 's.ink'), lines.join('\n') + '\n');
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^\uFEFF/, ''));
}

function setGlobals(values) {
    window.gameState = { globalVariables: { ...values } };
    window.gameScenario = { globalVariables: { ...values } };
    manager.declaredGlobalNames = null;
}

let tasksDone = 0;
function setTasksDone(n) {
    tasksDone = n;
    const taskIndex = {};
    for (let i = 0; i < 5; i++) taskIndex[`t${i}`] = { taskId: `t${i}`, status: i < n ? 'completed' : 'active' };
    window.objectivesManager = { taskIndex };
}

/** A PersonChatMinigame, as the framework builds it, that records what it shows. */
function chat(id, npc) {
    const shown = { lines: [], choices: [], over: [] };
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        npcId: id, npc, params: {}, characters: {}, gameState: { isActive: true },
        inkEngine: new InkEngine(id),
        npcManager: { getNPC: () => npc, getConversationHistory: () => [] },
        ui: {
            hideChoices: () => {},
            showChoices: (c) => shown.choices.push(c.map(x => x.text)),
            showDialogue: (t) => shown.lines.push(t)
        },
        displayAccumulatedDialogue: (r) => { reopen.rememberShownText(id, r.text, r.tags); shown.lines.push(r.text); },
        showConversationOverMessage: (m) => shown.over.push(m),
        endConversation: () => {},
        showError: (m) => { throw new Error(m); }
    });
    return { mg, shown };
}
const text = (shown) => shown.lines.join('\n');

// ---- Maya: an already-shown line then END on the first display of a reopen ----
const MAYA = inkFrom([
    'VAR arrested = false',
    '-> start',
    '=== start ===',
    '{ arrested: -> after }',
    'Maya: Keep looking around.',
    '+ [Ask about Derek] Maya: He spends a lot of time in the server room.',
    '  -> start',
    '=== thanks ===',
    'Maya: Good luck out there.',
    '-> END',
    '=== after ===',
    'Maya: Derek has been arrested. Well done.',
    '+ [Thanks] -> END'
]);
const OLD = /Good luck out there/;
const NEW = /Derek has been arrested/;

/** The engine's own path to the two-tap replay. Talk 1 enters `thanks` (a knot an event mapping
 *  set): its line, then the end. Talk 2 restarts at 'start' and is closed with X at its choices.
 *  Then the mapping sets `thanks` again: currentKnot differs from lastEnteredKnot, so the next
 *  open enters it first (pendingKnotOnReopen) and only the open after that reaches 'start'.
 *  Each close saves as cleanup does. */
async function mayaPendingOldKnot(id, npc) {
    manager.clearNPCState(id);
    reopen.forgetShownText(id);
    reopen.forgetNpcLine(id);
    const first = chat(id, npc);
    await first.mg.startConversation();
    assert.match(text(first.shown), OLD, 'talk 1: the knot the mapping set');
    manager.saveNPCState(id, first.mg.inkEngine.story);
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), /Keep looking around/, `talk 2: restarted at start: ${text(second.shown)}`);
    manager.saveNPCState(id, second.mg.inkEngine.story);
    assert.equal(npc.lastEnteredKnot, 'start');
    npc.currentKnot = 'thanks'; // the mapping fires again
}

test('Maya: a reopen whose first line was already shown, then END, goes straight to the waiting conversation', async () => {
    setGlobals({ arrested: false });
    const id = 'maya_stale';
    const npc = { id, currentKnot: 'thanks', storyJSON: MAYA };
    await mayaPendingOldKnot(id, npc);
    setGlobals({ arrested: true });
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.doesNotMatch(text(second.shown), OLD, `the old line is not shown again: ${text(second.shown)}`);
    assert.deepEqual(second.shown.over, [], 'no end prompt on the first tap');
    assert.match(text(second.shown), NEW, text(second.shown));
});

test('Maya guard: a last line never shown before is still shown, then the end prompt', async () => {
    setGlobals({ arrested: false });
    const id = 'maya_new_line';
    const npc = { id, currentKnot: 'thanks', storyJSON: MAYA };
    await mayaPendingOldKnot(id, npc);
    reopen.forgetShownText(id); // e.g. a pending reaction knot the player has never heard
    setGlobals({ arrested: true });
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), OLD);
    assert.equal(second.shown.lines.length, 1, 'shown once, then the end as today');
});

test('Maya guard: a step with tags that never ran with that line is shown (its tags run)', async () => {
    setGlobals({ arrested: false });
    const id = 'maya_tags';
    const npc = { id, currentKnot: 'thanks', storyJSON: MAYA };
    await mayaPendingOldKnot(id, npc);
    reopen.forgetShownText(id);
    reopen.rememberShownText(id, 'Maya: Good luck out there.\n', ['set_global:x:true']); // shown with other tags
    setGlobals({ arrested: true });
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), OLD);
});

test('Maya guard: restartOnRetalk:false keeps today\'s behaviour', async () => {
    setGlobals({ arrested: false });
    const id = 'maya_oneshot';
    const npc = { id, currentKnot: 'thanks', storyJSON: MAYA };
    await mayaPendingOldKnot(id, npc);
    npc.restartOnRetalk = false;
    setGlobals({ arrested: true });
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), OLD);
});

test('Maya guard: a one-line start knot re-talked is shown again, not skipped into a loop', async () => {
    setGlobals({});
    const id = 'dana_one_line';
    const json = inkFrom(['-> start', '=== start ===', 'Dana: Just doing my rounds.', '-> END']);
    const npc = { id, currentKnot: 'start', storyJSON: json };
    manager.clearNPCState(id);
    reopen.forgetShownText(id);
    const first = chat(id, npc);
    await first.mg.startConversation();
    assert.match(text(first.shown), /doing my rounds/, 'first showing of a one-line story');
    manager.saveNPCState(id, first.mg.inkEngine.story);
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), /doing my rounds/, 'still said on a re-talk');
    assert.equal(second.shown.lines.length, 1);
});

test('helper: staleEndOnReopen needs a reopen, an ended step, every line shown with its tags, and a different restart knot', () => {
    reopen.forgetShownText('h');
    reopen.rememberShownText('h', 'A: one.\nA: two.\n', ['complete_task:x']);
    const ended = { text: 'A: two.\n', tags: ['complete_task:x'], hasEnded: true, choices: [] };
    const base = { isReopen: true, result: ended, npcId: 'h', enteredKnot: null, nextKnot: 'start' };
    assert.equal(reopen.staleEndOnReopen(base), true);
    assert.equal(reopen.staleEndOnReopen({ ...base, isReopen: false }), false);
    assert.equal(reopen.staleEndOnReopen({ ...base, restartOnRetalk: false }), false);
    assert.equal(reopen.staleEndOnReopen({ ...base, result: { ...ended, hasEnded: false } }), false);
    assert.equal(reopen.staleEndOnReopen({ ...base, result: { ...ended, tags: [] } }), false, 'tags differ');
    assert.equal(reopen.staleEndOnReopen({ ...base, result: { ...ended, tags: ['complete_task:x', 'exit_conversation'] } }), false);
    assert.equal(reopen.staleEndOnReopen({ ...base, enteredKnot: 'start' }), false, 'restart would replay it');
    assert.equal(reopen.staleEndOnReopen({ ...base, enteredKnot: 'bark_knot' }), true);
    assert.equal(reopen.staleEndOnReopen({ ...base, nextKnot: null }), false);
});

test('restartKnot names the knot restartAfterEnd enters: a pending one, else start', async () => {
    const npc = { id: 'rk', currentKnot: 'thanks', storyJSON: MAYA };
    manager.clearNPCState('rk');
    const c = chat('rk', npc);
    await c.mg.startConversation();
    const conv = c.mg.conversation;
    npc.lastEnteredKnot = 'start';
    assert.equal(conv.restartKnot(), 'thanks');
    npc.currentKnot = 'start';
    assert.equal(conv.restartKnot(), 'start');
    npc.currentKnot = 'no_such_knot';
    assert.equal(conv.restartKnot(), 'start', 'a missing pending knot is skipped');
});

// ---- Kevin: a reminder line above resting choices after a task was done ----
const KEVIN = inkFrom([
    '-> start',
    '=== start ===',
    'Kevin: Hi again. What do you need?',
    '- (opts)',
    '+ [Where is the server room?] Kevin: The server room is down the hall.',
    '  -> opts',
    '+ [Bye] Kevin: See you. #exit_conversation',
    '  -> start'
]);
const REMINDER = /server room is down the hall/;
const GREETING = /Hi again\. What do you need\?/;

/** First talk: asks about the server room, closes with X at the choices (not an exit). */
async function kevinLeftAtChoices(id, npc, { selfTask = false } = {}) {
    manager.clearNPCState(id);
    reopen.forgetShownText(id);
    reopen.forgetNpcLine(id);
    reopen.forgetChatLeft(id);
    const first = chat(id, npc);
    await first.mg.startConversation();
    assert.match(text(first.shown), GREETING);
    const story = first.mg.inkEngine.story;
    story.ChooseChoiceIndex(0);
    const r = first.mg.conversation.continue();
    while (first.mg.inkEngine.story.canContinue) first.mg.conversation.continue();
    assert.match(r.text, REMINDER);
    reopen.rememberShownText(id, r.text, r.tags);
    reopen.rememberNpcLine(id, { text: 'The server room is down the hall.', speaker: id });
    if (selfTask) setTasksDone(tasksDone + 1); // the chat's own complete_task, before it closed
    manager.saveNPCState(id, story);
    reopen.noteChatLeft(id); // the close, as cleanup does it
}

test('Kevin: a task done since the chat was left: the reopen starts a fresh visit, not the old reminder', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'kevin_stale';
    const npc = { id, currentKnot: 'start', storyJSON: KEVIN };
    await kevinLeftAtChoices(id, npc);
    setTasksDone(2);
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.doesNotMatch(text(second.shown), REMINDER, text(second.shown));
    assert.match(text(second.shown), GREETING);
    // Block display (stubbed here) shows the choices after the line: the story rests on them
    assert.ok(second.mg.inkEngine.story.currentChoices.length >= 1, 'resting on choices');
});

test('Kevin guard: no task done since: the reminder stays', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'kevin_same';
    const npc = { id, currentKnot: 'start', storyJSON: KEVIN };
    await kevinLeftAtChoices(id, npc);
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), REMINDER);
});

test('Kevin guard: a task the chat itself did before it closed does not count', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'kevin_self';
    const npc = { id, currentKnot: 'start', storyJSON: KEVIN };
    await kevinLeftAtChoices(id, npc, { selfTask: true });
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), REMINDER);
});

test('Kevin guard: unknown after a reload (no note): the reminder stays', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'kevin_reload';
    const npc = { id, currentKnot: 'start', storyJSON: KEVIN };
    await kevinLeftAtChoices(id, npc);
    reopen.forgetChatLeft(id);
    setTasksDone(3);
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), REMINDER);
});

test('Kevin guard: restartOnRetalk:false keeps the reminder', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'kevin_oneshot';
    const npc = { id, currentKnot: 'start', storyJSON: KEVIN, restartOnRetalk: false };
    await kevinLeftAtChoices(id, npc);
    setTasksDone(2);
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), REMINDER);
});

test('Kevin guard: a fresh visit that would strand the player keeps the reminder', async () => {
    // once-only choices all used, and a hub that prints nothing on entry
    const json = inkFrom([
        '-> start',
        '=== start ===',
        '- (opts)',
        '* [Where is the server room?] Kevin: The server room is down the hall.',
        '  -> opts',
        '+ [Bye] Kevin: See you. #exit_conversation',
        '  -> start'
    ]);
    setGlobals({});
    setTasksDone(1);
    const id = 'kevin_silent_hub';
    const npc = { id, currentKnot: 'start', storyJSON: json };
    manager.clearNPCState(id);
    reopen.forgetShownText(id);
    reopen.forgetChatLeft(id);
    const first = chat(id, npc);
    await first.mg.startConversation();
    first.mg.inkEngine.story.ChooseChoiceIndex(0);
    const r = first.mg.conversation.continue();
    reopen.rememberShownText(id, r.text, r.tags);
    reopen.rememberNpcLine(id, { text: 'The server room is down the hall.', speaker: id });
    manager.saveNPCState(id, first.mg.inkEngine.story);
    reopen.noteChatLeft(id);
    setTasksDone(2);
    const second = chat(id, npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), REMINDER, 'the start knot prints nothing: keep the reminder');
});

test('helper: freshVisitForStaleRest refuses a resting choice that carries a state tag', () => {
    const json = inkFrom(['-> start', '=== start ===', 'K: Hi.', '+ [Take it #give_item:key]', '  K: Here.', '  -> start']);
    const story = new globalThis.inkjs.Story(json);
    while (story.canContinue) story.Continue();
    reopen.forgetChatLeft('tagged');
    reopen.noteChatLeft('tagged', 0);
    assert.equal(story.currentChoices[0].tags?.length > 0, true, 'the ink choice carries a tag');
    assert.equal(reopen.freshVisitForStaleRest({ npcId: 'tagged', npc: {}, story, count: 1 }), false);
});

test('cleanup notes when the chat was left', () => {
    const src = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
    assert.match(src, /noteChatLeft\(this\.npcId\)/);
});
