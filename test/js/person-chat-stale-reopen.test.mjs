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
const { processGameActionTags } = await imp('minigames/helpers/chat-helpers.js');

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
const heldTasks = new Set(); // named tasks a chat's own tags completed: they stay completed
function setTasksDone(n) {
    tasksDone = n;
    const taskIndex = {};
    for (let i = 0; i < 5; i++) taskIndex[`t${i}`] = { taskId: `t${i}`, status: i < n ? 'completed' : 'active' };
    for (const id of heldTasks) taskIndex[id] = { taskId: id, status: 'completed' };
    window.objectivesManager = { taskIndex };
}

/** A PersonChatMinigame, as the framework builds it, that records what it shows. */
function chat(id, npc) {
    const shown = { lines: [], choices: [], over: [], tags: [] };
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
        displayAccumulatedDialogue: (r) => { reopen.rememberShownText(id, r.text, r.tags); shown.lines.push(r.text); shown.tags.push(...(r.tags || [])); },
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
    reopen.rememberShownText('h', 'A: one.\nA: two.\n', ['delivery: calm']);
    const ended = { text: 'A: two.\n', tags: ['delivery: calm'], hasEnded: true, choices: [] };
    const base = { isReopen: true, result: ended, npcId: 'h', enteredKnot: null, nextKnot: 'start' };
    assert.equal(reopen.staleEndOnReopen(base), true);
    // A state tag on a re-set knot is a new pass, due again: never skipped, even when shown with it before
    reopen.rememberShownText('h', 'A: two.\n', ['give_item:pass']);
    assert.equal(reopen.staleEndOnReopen({ ...base, result: { ...ended, tags: ['give_item:pass'] } }), false, 'give_item is due again');
    reopen.rememberShownText('h', 'A: two.\n', ['complete_task:x']);
    assert.equal(reopen.staleEndOnReopen({ ...base, result: { ...ended, tags: ['complete_task:x'] } }), false, 'complete_task is due again');
    assert.equal(reopen.staleEndOnReopen({ ...base, isReopen: false }), false);
    assert.equal(reopen.staleEndOnReopen({ ...base, restartOnRetalk: false }), false);
    assert.equal(reopen.staleEndOnReopen({ ...base, result: { ...ended, hasEnded: false } }), false);
    assert.equal(reopen.staleEndOnReopen({ ...base, result: { ...ended, tags: ['delivery: loud'] } }), true, 'a different delivery is still the same line');
    assert.equal(reopen.staleEndOnReopen({ ...base, result: { ...ended, tags: ['delivery: calm', 'exit_conversation'] } }), false);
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
    assert.equal(reopen.freshVisitForStaleRest({ npcId: 'tagged', npc: {}, story, count: 1 }), null);
});

// Choice kinds (helpers/choice-kinds.js): `#kind:<name>` inside a choice's brackets picks an icon and
// changes no state, so a resting menu that carries one is treated as the untagged menu is.
test('helper: a #kind tag on a resting choice is not a state tag (fresh visit as untagged)', () => {
    const visit = (id, kindTag) => {
        setGlobals({});
        const json = inkFrom(['-> start', '=== start ===', 'K: Hi.', '-> hub', '=== hub ===',
            `+ [Where were you?${kindTag}]`, '  K: Out.', '  -> hub', `+ [Bye${kindTag ? ' #kind:leave' : ''}]`, '  -> END']);
        const story = new globalThis.inkjs.Story(json);
        while (story.canContinue) story.Continue();
        reopen.forgetChatLeft(id);
        reopen.noteChatLeft(id, 0);
        return { story, r: reopen.freshVisitForStaleRest({ npcId: id, npc: {}, story, startKnot: 'start', count: 1 }) };
    };
    const plain = visit('kind_plain', '');
    const tagged = visit('kind_tagged', ' #kind:ask');
    assert.deepEqual(tagged.story.currentChoices[0].tags, ['kind:ask'], 'the ink choice carries the kind tag');
    assert.ok(plain.r, 'the untagged menu gets a fresh visit');
    assert.ok(tagged.r, 'the tagged menu gets a fresh visit too');
    assert.equal(tagged.r.text, plain.r.text);
    assert.deepEqual(tagged.r.tags, plain.r.tags);
    assert.deepEqual(tagged.r.choices.map(c => c.text), plain.r.choices.map(c => c.text));
    assert.equal(reopen.hasStateTag(['kind:ask']), false);
    assert.equal(reopen.isPresentationTag('kind:leave'), true);
});

test('cleanup notes when the chat was left', () => {
    const src = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
    assert.match(src, /noteChatLeft\(this\.npcId\)/);
});

// ---- Engine review 2: paid once only. The reviewer's proofs (farm.mjs, give.mjs), then a chat
// closed with X and reopened after (a) a task, (b) an item given, (c) trust changed, (d) a reload ----

const FARM = inkFrom([
    'VAR trust = 0',
    '-> reveal',
    '=== reveal ===',
    '~ trust += 30',
    'V: I will tell you one thing. #give_item:badge',
    '- (opts)',
    '+ [Take the key] V: Here. #give_item:key',
    '  ~ trust += 5',
    '  -> opts',
    '+ [Ask more] V: Not now.',
    '  -> opts',
    '+ [Bye] V: Go. #exit_conversation',
    '  -> reveal'
]);

/** Talk 1 at `reveal` (trust 30, badge), optionally take the key (trust 35, key), close with X. */
async function farmLeftAtChoices(id, npc, { takeKey = false } = {}) {
    manager.clearNPCState(id);
    reopen.forgetShownText(id);
    reopen.forgetNpcLine(id);
    reopen.forgetChatLeft(id);
    const first = chat(id, npc);
    await first.mg.startConversation();
    const story = first.mg.inkEngine.story;
    assert.equal(story.variablesState.trust, 30);
    assert.deepEqual(first.shown.tags, ['give_item:badge']);
    reopen.rememberNpcLine(id, { text: 'I will tell you one thing.', speaker: id }); // as the real display does
    if (takeKey) {
        story.ChooseChoiceIndex(0);
        const r = first.mg.conversation.continue();
        while (story.canContinue) first.mg.conversation.continue();
        assert.deepEqual(r.tags, ['give_item:key']);
        reopen.rememberShownText(id, r.text, r.tags);
        reopen.rememberNpcLine(id, { text: 'Here.', speaker: id });
        assert.equal(story.variablesState.trust, 35);
    }
    manager.saveNPCState(id, story);
    reopen.noteChatLeft(id); // closed with X at the choices
    return first;
}

async function reopenChat(id, npc) {
    const c = chat(id, npc);
    await c.mg.startConversation();
    return c;
}

test('paid once (a, farm proof): a task done since: a knot that pays is no greeting, trust and the badge are not paid again', async () => {
    setGlobals({});
    let reminder;
    for (const taskSince of [false, true]) {
        setTasksDone(1);
        const id = `vance_farm_${taskSince}`;
        const npc = { id, currentKnot: 'reveal', storyJSON: FARM };
        await farmLeftAtChoices(id, npc);
        if (taskSince) setTasksDone(2);
        const second = await reopenChat(id, npc);
        assert.equal(second.mg.inkEngine.story.variablesState.trust, 30, `task since=${taskSince}: trust is not farmed`);
        assert.deepEqual(second.shown.tags, [], `task since=${taskSince}: the badge is not given twice`);
        assert.equal(second.mg.inkEngine.story.currentChoices.length, 3, 'still resting on the saved choices');
        if (!taskSince) reminder = text(second.shown);
        assert.match(text(second.shown), /I will tell you one thing/);
        assert.equal(text(second.shown), reminder, 'a knot that pays is no greeting: main\'s reminder');
        // and a second close and reopen after another task pays nothing either
        manager.saveNPCState(id, second.mg.inkEngine.story);
        reopen.noteChatLeft(id);
        setTasksDone(3);
        const third = await reopenChat(id, npc);
        assert.equal(third.mg.inkEngine.story.variablesState.trust, 30, 'third open: trust unchanged');
        assert.deepEqual(third.shown.tags, [], 'third open: nothing given');
    }
});

test('paid once (b): an item given in the chat, closed with X, a task done: the key and its trust are not paid again', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'vance_item';
    const npc = { id, currentKnot: 'reveal', storyJSON: FARM };
    await farmLeftAtChoices(id, npc, { takeKey: true });
    const untouched = await reopenChat(id, npc); // no task since: what main shows
    manager.saveNPCState(id, untouched.mg.inkEngine.story);
    reopen.noteChatLeft(id);
    setTasksDone(2);
    const second = await reopenChat(id, npc);
    assert.equal(second.mg.inkEngine.story.variablesState.trust, 35);
    assert.deepEqual(second.shown.tags, [], 'neither the badge nor the key is given again');
    assert.equal(text(second.shown), 'Here.', 'a knot that pays is no greeting: the reminder');
    assert.equal(text(untouched.shown), 'Here.');
});

test('paid once (c): trust changed elsewhere since the close, a task done: trust keeps the new value, nothing is added', async () => {
    setGlobals({ trust: 0 });
    setTasksDone(1);
    const id = 'vance_trust';
    const npc = { id, currentKnot: 'reveal', storyJSON: FARM };
    await farmLeftAtChoices(id, npc);
    window.gameState.globalVariables.trust = 50; // another NPC moved it
    setTasksDone(2);
    const second = await reopenChat(id, npc);
    assert.equal(second.mg.inkEngine.story.variablesState.trust, 50, 'the synced value, not 50 + 30');
    assert.equal(window.gameState.globalVariables.trust, 50);
    assert.deepEqual(second.shown.tags, []);
});

test('paid once (d): a page reload since the close (nothing known): the reminder stays, nothing is paid again', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'vance_reload';
    const npc = { id, currentKnot: 'reveal', storyJSON: FARM };
    await farmLeftAtChoices(id, npc, { takeKey: true });
    reopen.forgetChatLeft(id); // a reload: per-page-load notes are gone
    reopen.forgetShownText(id);
    setTasksDone(3);
    const second = await reopenChat(id, npc);
    assert.equal(second.mg.inkEngine.story.variablesState.trust, 35);
    assert.deepEqual(second.shown.tags, [], 'nothing given again');
    // after a reload the knot top may be shown display only (refreshReopenedChoices, unchanged): never paid
});

test('Maya guard (review 2, give proof): a re-set knot whose line gives an item gives it again on the second pass', async () => {
    const json = inkFrom(['-> start', '=== start ===', 'Q: Need anything?', '+ [No] -> END',
        '=== another ===', 'Q: Here is another visitor pass. #give_item:pass', '-> END']);
    setGlobals({});
    setTasksDone(0);
    const id = 'quinn_give';
    const npc = { id, currentKnot: 'another', storyJSON: json };
    manager.clearNPCState(id);
    reopen.forgetShownText(id);
    reopen.forgetNpcLine(id);
    const first = await reopenChat(id, npc);
    assert.deepEqual(first.shown.tags, ['give_item:pass'], 'talk 1: the mapping set the knot');
    manager.saveNPCState(id, first.mg.inkEngine.story);
    const second = await reopenChat(id, npc);
    assert.match(text(second.shown), /Need anything/, 'talk 2: restarted at start');
    manager.saveNPCState(id, second.mg.inkEngine.story);
    npc.currentKnot = 'another'; // the mapping fires again: a second pass is due
    const third = await reopenChat(id, npc);
    assert.match(text(third.shown), /another visitor pass/, `talk 3: the line is shown: ${text(third.shown)}`);
    assert.deepEqual(third.shown.tags, ['give_item:pass'], 'talk 3: the pass is given again');
});

// ---- Engine review 3: the greeting never claims what would not happen ----
const HUB = ['=== hub ===', '+ [Ask] K: Sure.', '  -> hub', '+ [Bye] K: See you. #exit_conversation', '  -> END'];

/** Talk once, close with X at the hub's choices, a task done, reopen. */
async function leftAtHubThenReopen(id, lines, { currentKnot = 'start', globals = {}, later = {} } = {}) {
    setGlobals(globals);
    setTasksDone(1);
    const npc = { id, currentKnot, storyJSON: inkFrom([...lines, ...HUB]) };
    manager.clearNPCState(id);
    reopen.forgetShownText(id);
    reopen.forgetNpcLine(id);
    reopen.forgetChatLeft(id);
    const first = await reopenChat(id, npc);
    while (first.mg.inkEngine.story.canContinue) first.mg.conversation.continue();
    manager.saveNPCState(id, first.mg.inkEngine.story);
    reopen.noteChatLeft(id);
    Object.assign(window.gameState.globalVariables, later);
    setTasksDone(2);
    const emitted = [];
    window.eventDispatcher = { emit: (e) => emitted.push(e), on() {}, off() {} };
    const completed = [];
    window.objectivesManager.completeTask = async (t) => completed.push(t);
    const second = chat(id, npc);
    const said = [];
    second.mg.ui.showDialogue = (t, speaker) => { second.shown.lines.push(t); said.push(speaker); };
    second.mg.characters = { maya: { id: 'maya', displayName: 'Maya' }, [id]: { id, displayName: 'K' } };
    await second.mg.startConversation();
    delete window.eventDispatcher;
    return { ...second, said, emitted, completed };
}

test('review 3 B: a greeting branch new since the close gives an item: refused, and its task is not completed', async () => {
    const r = await leftAtHubThenReopen('b_reward', [
        'VAR reward_ready = false', '-> start', '=== start ===',
        '{ reward_ready:',
        '  K: Here is your reward. #give_item:reward #complete_task:collect_reward',
        '- else:',
        '  K: Hi.',
        '}',
        '-> hub'
    ], { globals: { reward_ready: false }, later: { reward_ready: true } });
    assert.doesNotMatch(text(r.shown), /your reward/, text(r.shown));
    assert.deepEqual(r.shown.tags, []);
    assert.deepEqual(r.completed, [], 'complete_task did not run');
    assert.ok(!r.emitted.includes('task_completed_by_npc'), r.emitted.join());
});

test('review 3: a greeting branch new since the close writes a variable: refused', async () => {
    const r = await leftAtHubThenReopen('b_write', [
        'VAR ready = false', 'VAR paid = 0', '-> start', '=== start ===',
        '{ ready:',
        '  ~ paid += 10',
        '  K: I have paid you.',
        '- else:',
        '  K: Hi.',
        '}',
        '-> hub'
    ], { globals: { ready: false }, later: { ready: true } });
    assert.doesNotMatch(text(r.shown), /paid you/, text(r.shown));
    assert.equal(r.mg.inkEngine.story.variablesState.paid, 0);
});

test('review 3: set_global in a greeting is allowed only when the global already holds that value', async () => {
    const lines = ['-> start', '=== start ===', 'K: Hello again. #set_global:met_k:true', '-> hub'];
    const held = await leftAtHubThenReopen('set_held', lines, { globals: { met_k: false }, later: { met_k: true } });
    assert.match(text(held.shown), /Hello again/);
    const not = await leftAtHubThenReopen('set_not', lines, { globals: { met_k: false }, later: { met_k: false } });
    assert.doesNotMatch(text(not.shown), /Hello again/, text(not.shown));
});

test('review 3 C: a co-speaker line before the greeting is not shown under one speaker', async () => {
    const r = await leftAtHubThenReopen('c_co', ['-> start', '=== start ===',
        'The auditor is back. #speaker:npc:maya', 'Hi again. What do you need?', '-> hub']);
    assert.equal(r.shown.lines.at(-1), 'Hi again. What do you need?');
    assert.notEqual(r.said.at(-1), 'maya');
});

test('review 3 D: the fallback greeting is the start knot, not a mapping scene already played', async () => {
    for (const [id, scene] of [
        ['d_timer', ['~ briefed = true', 'K: The server room is on fire! #start_timer:fire']],
        ['d_plain', ['K: The server room is on fire!']]
    ]) {
        const r = await leftAtHubThenReopen(id, ['VAR briefed = false', '-> start', '=== start ===', 'K: Hey.', '-> hub',
            '=== briefing ===', ...scene, '-> hub'], { currentKnot: 'briefing' });
        assert.doesNotMatch(text(r.shown), /on fire/, `${id}: ${text(r.shown)}`);
        assert.match(text(r.shown), /Hey\./, `${id}: ${text(r.shown)}`);
    }
});

// ---- Engine review 4: a greeting runs nothing ----
/** The helper alone: one visit to the hub, `later` set, a task done since. */
function helperAfterChange(id, lines, { globals = {}, later = {}, held = {}, bind = {} } = {}) {
    setGlobals(globals);
    setTasksDone(0);
    const engine = new InkEngine(id);
    engine.loadStory(inkFrom([...lines, ...HUB]));
    for (const [name, fn] of Object.entries(bind)) engine.bindExternalFunction(name, fn);
    const story = engine.story;
    const sync = values => { for (const [k, v] of Object.entries(values)) story.variablesState[k] = v; };
    sync(globals);
    story.ChoosePathString('start');
    while (story.canContinue) story.Continue();
    Object.assign(window.gameState.globalVariables, later);
    sync(later);
    Object.assign(window.gameState.globalVariables, held); // game globals only, the story does not read them
    reopen.forgetChatLeft(id);
    reopen.noteChatLeft(id, 0);
    return reopen.freshVisitForStaleRest({ npcId: id, npc: {}, story, engine, startKnot: 'start', count: 1 });
}

test('review 4 F: a new branch with complete_task for a task not yet done: refused', () => {
    const lines = ['VAR cleaned = false', '-> start', '=== start ===',
        '{ cleaned:', '  K: The server is clean. #complete_task:clean_server', '}', 'K: Anything else?', '-> hub'];
    assert.equal(helperAfterChange('f_task', lines, { globals: { cleaned: false }, later: { cleaned: true } }), null);
});

test('review 4 F2: complete_task on a branch a stubbed external decided: refused', () => {
    const r = helperAfterChange('f2_stub', ['EXTERNAL se_influence(x)', '-> start', '=== start ===',
        '{ se_influence(0) == 0: K: Report logged. #complete_task:log_report }', 'K: Hi.', '-> hub'],
    { bind: { se_influence: () => 5 } });
    assert.equal(r, null);
});

test('review 4 R4-3: a greeting that calls an effectful external is refused, and the real one never runs', () => {
    let calls = 0;
    const r = helperAfterChange('i_stub', ['EXTERNAL se_influence(x)', 'VAR ok = false', '-> start', '=== start ===',
        '{ ok:', '  ~ se_influence(5)', '  K: I have put in a good word for you.', '- else:', '  K: Hi.', '}', '-> hub'],
    { globals: { ok: false }, later: { ok: true }, bind: { se_influence: () => { calls++; return 1; } } });
    assert.equal(r, null);
    assert.equal(calls, 0);
});

test('review 4 R4-2: set tags are compared as the handler would write them', () => {
    const greets = (tag, held) => !!helperAfterChange('g_set', ['-> start', '=== start ===', `K: Hello. #${tag}`, '-> hub'], { held: { x: held } });
    assert.equal(greets('set_global:x:5', 5), true);
    assert.equal(greets('set_global:x:true', true), true);
    assert.equal(greets('set_variable:x', true), true);
    assert.equal(greets('set_global:x:5', '5'), false, 'the handler writes the number');
    assert.equal(greets('set_global:x:', ''), false, 'the handler writes 0');
    assert.equal(greets('set_global:x:a:b', 'a:b'), false, 'the handler writes a');
    assert.equal(greets('set_global:x:null', null), false, 'the handler writes the string');
});

// ---- The real m01 Kevin (compiled ink: loaded, never printed) ----
const M01_KEVIN = JSON.parse(readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_npc_kevin.json'), 'utf8').replace(/^\uFEFF/, ''));

/** Pick the choice whose text matches, then run on to the next rest; returns the text shown. */
function pick(mg, re) {
    const story = mg.inkEngine.story;
    while (story.canContinue) mg.conversation.continue();
    const i = story.currentChoices.findIndex(c => re.test(c.text));
    assert.ok(i >= 0, `no choice ${re} in ${story.currentChoices.map(c => c.text).join(' | ')}`);
    story.ChooseChoiceIndex(i);
    const out = [];
    while (story.canContinue) out.push(mg.conversation.continue().text || '');
    return out.join('');
}

async function realKevinLeftAtHub(id, npc) {
    manager.clearNPCState(id);
    reopen.forgetShownText(id);
    reopen.forgetNpcLine(id);
    reopen.forgetChatLeft(id);
    heldTasks.clear();
    setTasksDone(tasksDone);
    const first = await reopenChat(id, npc);
    assert.match(text(first.shown), /I'm Kevin/, 'first meeting');
    // the harness does not run tags: put the first visit's set and task tags through the real handler
    window.eventDispatcher = { emit: (e, d) => { if (e === 'task_completed_by_npc') heldTasks.add(d.taskId); }, on() {}, off() {} };
    window.NPCGameBridge = {}; // the handler does nothing without it
    await processGameActionTags(first.shown.tags.filter(t => /^\s*(set_global|set_variable|complete_task)\b/.test(t)), first.mg.ui);
    delete window.NPCGameBridge;
    delete window.eventDispatcher;
    setTasksDone(tasksDone);
    pick(first.mg, /access to secure areas/);
    const said = pick(first.mg, /Just the keycard/);
    assert.match(said, /Let me know if you need anything else/);
    reopen.rememberShownText(id, said, []);
    reopen.rememberNpcLine(id, { text: 'Sure. Let me know if you need anything else.', speaker: id });
    manager.saveNPCState(id, first.mg.inkEngine.story);
    reopen.noteChatLeft(id); // closed with X at the hub's choices
    return first.mg.inkEngine.story;
}

const varsOf = story => Object.fromEntries([...story.variablesState._defaultGlobalVariables.keys()].map(k => [k, story.variablesState[k]]));

test('real m01 Kevin: closed with X at the hub, a task done since: he greets afresh, and nothing is written or given', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'kevin_m01_real';
    const npc = { id, currentKnot: 'start', storyJSON: M01_KEVIN };
    const before = varsOf(await realKevinLeftAtHub(id, npc));
    setTasksDone(2);
    const second = await reopenChat(id, npc);
    assert.doesNotMatch(text(second.shown), /Let me know if you need anything else/, text(second.shown));
    assert.match(text(second.shown), /Found anything interesting yet\?/, `his greeting: ${text(second.shown)}`);
    assert.deepEqual(second.shown.tags, [], 'no give_item or other state tag ran');
    assert.deepEqual(varsOf(second.mg.inkEngine.story), before, 'no ink variable changed');
    const choices = second.shown.choices[second.shown.choices.length - 1] || [];
    assert.ok(choices.some(t => /keep investigating/i.test(t)), `the hub's choices: ${choices.join(' | ')}`);
});

test('real m01 Kevin guard: no task done since: the reminder stays', async () => {
    setGlobals({});
    setTasksDone(1);
    const id = 'kevin_m01_same';
    const npc = { id, currentKnot: 'start', storyJSON: M01_KEVIN };
    await realKevinLeftAtHub(id, npc);
    const second = await reopenChat(id, npc);
    assert.match(text(second.shown), /Let me know if you need anything else/);
});
