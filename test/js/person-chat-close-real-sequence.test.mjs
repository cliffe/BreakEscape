// Drives the REAL PersonChatMinigame methods (no regex-lifted copies, no hand-set flags)
// through the real sequence: handleChoice -> reply timer -> displayAccumulatedDialogue ->
// displayDialogueBlocksSequentially -> cleanup(). m02 Val's "I'll get you something" prints
// a reply, then `#set_global:val_argument_heard:true / #exit_conversation` as a tags-only
// step. Before the fix a close at the reply left that step unread, so the global was set
// seconds later from a closed chat. Also covers B1 (the close-time look-ahead leaked ink
// global writes), M2 (a reload at the reply: the re-talk runs the dropped tags once) and
// #ending_check (never run during teardown).
// Run with: node test/js/person-chat-close-real-sequence.test.mjs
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

const inkJson = (rel) => JSON.parse(readFileSync(join(root, rel), 'utf8').replace(/^﻿/, ''));
const val = inkJson('scenarios/m02_ransomed_trust/ink/m02_npc_security_guard.json');

function world() {
    const events = [];
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d?.value]), on: () => () => {}, off: () => {} };
    window.currentConversationNPCId = null;
    window.NPCGameBridge = {};
    window.npcConversationStateManager = stateManager;
    return events;
}

async function chat(json, knot, npcId = 'security_guard_patrol', advance = true) {
    const npc = { id: npcId, currentKnot: knot, lastEnteredKnot: knot };
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const conv = new PhoneChatConversation(npcId, mgr, new InkEngine(npcId));
    assert.equal(await conv.loadStory(json), true);
    // the real observer, as the game attaches it
    stateManager.observeGlobalVariableChanges(conv.engine.story, npcId);
    conv.goToKnot(knot);
    const shown = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId, npc, characters: {},
        isConversationActive: true, isClickThroughMode: false, _eventListeners: [], gameState: { isActive: true },
        ui: new Proxy({ showDialogue: (t) => shown.push(t), showChoices: () => {}, hideChoices: () => {} }, {
            get: (t, k) => (k in t ? t[k] : () => {})
        })
    });
    mg._tagOptions = () => ({});
    if (advance) {
        let r;
        do { r = conv.continue(); } while (!r.choices?.length && !r.hasEnded);
        mg.lastResult = r;
    }
    return { mg, conv, shown };
}

test('real sequence: a close at the reply sets the global once, at the close, nothing later', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const events = world();
        const { mg, conv, shown } = await chat(val, 'the_argument');
        const countHeard = () => events.filter(e => e[0] === 'global_variable_changed:val_argument_heard').length;
        mg.handleChoice(0);
        assert.equal(countHeard(), 0, 'nothing yet: the reply waits on its 1.5 s timer');
        mock.timers.tick(1500);               // the reply is displayed
        await Promise.resolve(); await Promise.resolve();
        assert.ok(shown.some(t => /corridor/.test(t)), 'the reply line is on screen');
        assert.equal(conv.engine.story.canContinue, true, 'the tags-only step is still unread');
        assert.equal(countHeard(), 0, 'the display has not reached the tags');
        mg.cleanup();                         // the player closes the chat
        assert.equal(window.gameState.globalVariables.val_argument_heard, true, 'set at the close');
        assert.equal(countHeard(), 1);
        assert.equal(conv.engine.story.canContinue, false, 'the save is past the tags');
        mock.timers.tick(20000);
        for (let i = 0; i < 20; i++) await Promise.resolve();
        assert.equal(countHeard(), 1, 'nothing fires afterwards');
    } finally { mock.timers.reset(); }
});

// A tiny story: line / ~ g = g + 1 / line
async function growStory(extra = '') {
    const dir = mkdtempSync(join(tmpdir(), 'retalk-ink-'));
    writeFileSync(join(dir, 's.ink'), `VAR g = 0\n-> start\n=== start ===\nOne.\n~ g = g + 1\nTwo.${extra}\n-> DONE\n`);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^\uFEFF/, ''));
}

test('B1: the look-ahead leaks nothing; a re-talk applies the write exactly once', async () => {
    const events = world();
    window.gameState.globalVariables.g = 0;
    const json = await growStory();
    const { mg, conv } = await chat(json, 'start', 'grow_npc', false);
    conv.continue();                                   // One.
    mg._displayInFlight = { tags: [], choices: [], hasEnded: false, text: 'One.' };
    assert.equal(conv.engine.story.canContinue, true);
    const before = conv.engine.story.state.ToJson();
    mg._flushTrailingTags();
    assert.equal(window.gameState.globalVariables.g, 0, 'gameState unchanged');
    assert.deepEqual(events.filter(e => e[0].startsWith('global_variable_changed')), [], 'no event');
    assert.equal(conv.engine.story.variablesState.g, 0);
    assert.equal(conv.engine.story.state.ToJson(), before, 'story put back');
    // the observer is still attached and works for the real step
    const step = conv.continue();
    assert.match(step.text, /Two/);
    assert.equal(window.gameState.globalVariables.g, 1, 'exactly +1 once the player reaches it');
    assert.equal(events.filter(e => e[0] === 'global_variable_changed:g').length, 1);
});

test('B1 phone: restoredStoryHasOnlyTheEnd leaks no global write', async () => {
    const events = world();
    window.gameState.globalVariables.g = 0;
    const { conv } = await chat(await growStory(), 'start', 'grow_npc2', false);
    conv.continue();                                   // One.
    assert.equal(conv.restoredStoryHasOnlyTheEnd(), false);
    assert.equal(window.gameState.globalVariables.g, 0);
    assert.deepEqual(events.filter(e => e[0].startsWith('global_variable_changed')), []);
    conv.continue();
    assert.equal(window.gameState.globalVariables.g, 1);
});

test('M2: a reload at the reply; the re-talk runs the dropped tags once and restarts', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const events = world();
        const first = await chat(val, 'the_argument');
        first.mg.handleChoice(0);                       // saves past the reply, tags unread; then the page goes away
        const saved = first.conv.saveState();
        const second = await chat(val, 'the_argument');
        assert.equal(second.conv.restoreState(saved), true);
        second.mg.isResumedConversation = true;
        second.mg._resumedMidKnot = true;
        second.mg.npc = { ...second.mg.npc, restartOnRetalk: true };
        const accumulated = [];
        second.mg.displayAccumulatedDialogue = (r) => accumulated.push(r.text);
        second.mg.showCurrentDialogue();
        const heard = () => events.filter(e => e[0] === 'global_variable_changed:val_argument_heard').length;
        assert.equal(window.gameState.globalVariables.val_argument_heard, true);
        assert.equal(heard(), 1, 'ran once');
        assert.equal(accumulated.length, 1, 'and the knot restarted');
    } finally { mock.timers.reset(); }
});

test('M2: after a close flush the re-talk finds nothing left to run (no double fire)', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const events = world();
        const first = await chat(val, 'the_argument');
        first.mg.handleChoice(0);
        mock.timers.tick(1500);
        await Promise.resolve(); await Promise.resolve();
        first.mg.cleanup();
        const saved = first.conv.saveState();
        const second = await chat(val, 'the_argument');
        second.conv.restoreState(saved);
        second.mg.isResumedConversation = true;
        second.mg.npc = { ...second.mg.npc, restartOnRetalk: true };
        second.mg.displayAccumulatedDialogue = () => {};
        second.mg.showConversationOverMessage = () => {};
        second.mg.showCurrentDialogue();
        assert.equal(events.filter(e => e[0] === 'global_variable_changed:val_argument_heard').length, 1);
    } finally { mock.timers.reset(); }
});

test('#ending_check in the trailing step is not run during teardown, and the step stays unread', async () => {
    const events = world();
    const json = await growStory('\n#ending_check\n#set_global:g:5');
    const { mg, conv } = await chat(json, 'start', 'gate_npc', false);
    window.gameState.globalVariables.g = 0;
    conv.continue();                                   // One.
    const applied = [];
    window.endingCheck = { confirm: async () => { applied.push('asked'); return false; } };
    mg._displayInFlight = { tags: [], choices: [], hasEnded: false, text: 'x' };
    // step to the line before the gate: Two. carries the tags, so probe from there
    conv.continue();
    mg._displayInFlight = { tags: ['ending_check', 'set_global:g:5'], choices: [], hasEnded: false, text: 'Two.' };
    mg._pendingReply = { tags: ['ending_check', 'set_global:g:5'] };
    mg._flushPendingReply();
    mg._flushTrailingTags();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    assert.deepEqual(applied, [], 'no confirm dialog during teardown');
    assert.equal(window.gameState.globalVariables.g, 1, 'the gated set_global did not run');
    assert.equal(mg._pendingReply === null, true);
    delete window.endingCheck;
});

// ---- R2 minors -------------------------------------------------------------------------

async function inkFrom(source) {
    const dir = mkdtempSync(join(tmpdir(), 'retalk-ink-'));
    writeFileSync(join(dir, 's.ink'), source);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^\uFEFF/, ''));
}

test('m1: two reloads at the reply run the dropped tags once (the first re-talk saves past them)', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const events = world();
        stateManager.conversationStates.delete('security_guard_patrol');
        const first = await chat(val, 'the_argument');
        first.mg.handleChoice(0);                       // saves with the tag line unread, then the page goes away
        const heard = () => events.filter(e => e[0] === 'global_variable_changed:val_argument_heard').length;
        for (let reload = 0; reload < 2; reload++) {
            const next = await chat(val, 'the_argument', 'security_guard_patrol', false);
            const restored = stateManager.restoreNPCState('security_guard_patrol', next.conv.engine.story);
            assert.ok(restored, `reload ${reload + 1} restores`);
            if (restored === 'variables-only') next.conv.goToKnot('the_argument');
            next.mg.isResumedConversation = true;
            next.mg._resumedMidKnot = restored !== 'variables-only';
            next.mg.npc = { ...next.mg.npc, restartOnRetalk: true };
            next.mg.displayAccumulatedDialogue = () => {};
            next.mg.showConversationOverMessage = () => {};
            next.mg.showCurrentDialogue();                 // the player closes before the restarted line is read
        }
        assert.equal(heard(), 1, 'one event over two reloads');
    } finally { mock.timers.reset(); }
});

test('m2: a restartOnRetalk:false NPC still runs the dropped tags on a reload, and is not restarted', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const events = world();
        const first = await chat(val, 'the_argument');
        first.mg.handleChoice(0);
        const saved = first.conv.saveState();
        const second = await chat(val, 'the_argument');
        assert.equal(second.conv.restoreState(saved), true);
        second.mg.isResumedConversation = true;
        second.mg._resumedMidKnot = true;
        second.mg.npc = { ...second.mg.npc, restartOnRetalk: false };
        const accumulated = [];
        second.mg.displayAccumulatedDialogue = (r) => accumulated.push(r.text);
        second.mg.showConversationOverMessage = () => {};
        second.mg.showCurrentDialogue();
        assert.equal(window.gameState.globalVariables.val_argument_heard, true, 'the tag ran');
        assert.equal(events.filter(e => e[0] === 'global_variable_changed:val_argument_heard').length, 1);
        assert.equal(accumulated.length, 0, 'no restart for a one-shot NPC');
    } finally { mock.timers.reset(); }
});

const EXTERNAL_INK = `EXTERNAL se_influence(x)
VAR g = 0
-> start
=== start ===
One.
~ se_influence(1)
~ g = 1
-> DONE
`;

test('m3: an effectful external between two lines fires once (the real step), not also in the probe', async () => {
    world();
    const json = await inkFrom(EXTERNAL_INK);
    const { mg, conv } = await chat(json, 'start', 'ext_npc', false);
    let calls = 0;
    conv.engine.bindExternalFunction('se_influence', () => { calls++; return null; });
    conv.continue();                                   // One.
    mg._displayInFlight = { tags: [], choices: [], hasEnded: false, text: 'One.' };
    mg._flushTrailingTags();                           // probe (stubbed), then the empty step runs for real
    assert.equal(calls, 1, 'one call over probe plus the real step');
    assert.equal(conv.engine.story.canContinue, false, 'the step was run for real');
});

test('m3 phone: restoredStoryHasOnlyTheEnd does not call an effectful external in its probe', async () => {
    world();
    const json = await inkFrom(EXTERNAL_INK);
    const { conv } = await chat(json, 'start', 'ext_npc2', false);
    let calls = 0;
    conv.engine.bindExternalFunction('se_influence', () => { calls++; return null; });
    conv.continue();                                   // One.
    assert.equal(conv.restoredStoryHasOnlyTheEnd(), true, 'the rest is spent');
    assert.equal(calls, 1, 'once, at the commit, not also in the probe');
});

test('m4: #ending_check in a genuine tags-only trailing step leaves the step unread', async () => {
    const events = world();
    window.gameState.globalVariables.g = 0;
    const json = await inkFrom(`VAR g = 0
-> start
=== start ===
One.
* [Go]
  {g == 0:
    Two.
  - else:
    Three.
  }
  #ending_check
  #set_global:g:5
  -> DONE
`);
    const { mg, conv } = await chat(json, 'start', 'gate_npc2', false);
    let r;
    do { r = conv.continue(); } while (!r.choices?.length && !r.hasEnded);
    const shown = conv.makeChoice(0);
    assert.match(shown.text, /Two/);
    mg._displayInFlight = shown;
    window.endingCheck = { confirm: async () => { throw new Error('asked during teardown'); } };
    assert.equal(conv.engine.story.canContinue, true, 'the tags-only step is pending');
    mg._flushTrailingTags();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    assert.equal(conv.engine.story.canContinue, true, 'the gated step stays unread for the re-talk');
    assert.equal(window.gameState.globalVariables.g, 0, 'its tags did not run');
    assert.deepEqual(events.filter(e => e[0].startsWith('global_variable_changed')), []);
    delete window.endingCheck;
});

// ---- hand-in and chat close (be0/handin-close) ----------------------------------------------------------------------
// The real display, tag and cleanup methods; only the deduction runtime is a stub (its own tests are in
// social-deduction-runtime.test.mjs). A hand-in choice whose reply line carries #quest; the line after reads the outcome.
const QUEST_INK = `VAR pq_q_npc_refused = "unset"
-> start
=== start ===
Did you bring it?
* [Hand it over] Here you are. #quest
  {pq_q_npc_refused == "": Thank you. Take this.|{pq_q_npc_refused == "kept": Keep it, then.|Not now.}}
  -> DONE
`;
/** A stub runtime: doQuest waits on `answer` (or resolves 'closed' on the chat's close before the yes). */
function questRuntime() {
    const rt = { calls: [], sent: false, yes: null, signal: null };
    rt.answer = null;
    const gate = deferred();
    rt.doQuest = (s, { signal } = {}) => {
        rt.calls.push(s);
        rt.signal = signal;
        return new Promise((resolve) => {
            signal?.addEventListener('abort', () => { if (!rt.sent) resolve({ ok: false, error: 'closed' }); }, { once: true });
            gate.p.then((r) => resolve(r));
        });
    };
    rt.questHandInSent = () => rt.sent;
    rt.finish = (r) => gate.resolve(r);
    window.deductionRuntime = rt;
    return rt;
}
function deferred() { let resolve; const p = new Promise((r) => { resolve = r; }); return { p, resolve }; }
const flushMicro = async (n = 30) => { for (let i = 0; i < n; i++) await Promise.resolve(); };

/** Open the quest chat at its choice rest (settled there, as the game does), then click the hand-in. */
async function questChatClicked() {
    world();
    stateManager.conversationStates.delete('q_npc');
    const json = await inkFrom(QUEST_INK);
    const c = await chat(json, 'start', 'q_npc');
    delete c.mg._tagOptions; // the real one: it carries the chat's close signal
    c.mg._atChoiceRest = true;
    c.mg._restId = 7;
    stateManager.saveNPCState('q_npc', c.conv.engine.story);
    c.mg._settleNow({ rest: 7 });
    const before = stateManager.conversationStates.get('q_npc').settled.s;
    c.mg.handleChoice(0);
    mock.timers.tick(1500); // the reply is displayed and its #quest runs
    await flushMicro();
    return { ...c, json, before };
}
/** A later talk: a new chat restored from the in-memory store (what the next talk, or a reload's seed, resumes). */
async function retalk(json) {
    const next = await chat(json, 'start', 'q_npc', false);
    delete next.mg._tagOptions;
    const restored = stateManager.restoreNPCState('q_npc', next.conv.engine.story);
    return { ...next, restored };
}

test('handin-close: closed before the yes, the popup is dropped, no refusal is written and the offer is there again', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const rt = questRuntime();
        const { mg, json, before, shown } = await questChatClicked();
        assert.deepEqual(rt.calls, ['q_npc'], 'the #quest ran');
        assert.ok(shown.some(t => /Here you are/.test(t)));
        assert.equal(rt.signal?.aborted, false);
        mg.cleanup(); // the player closes with the popup up
        assert.equal(rt.signal.aborted, true, 'the close reaches the popup');
        await flushMicro();
        assert.equal(window.gameState.globalVariables.pq_q_npc_refused, undefined, 'no refusal the player did not choose');
        const entry = stateManager.conversationStates.get('q_npc');
        assert.equal(entry.settled.s, before, 'nothing past the line was settled');
        assert.equal(entry.settled.rest, 7);
        assert.equal(entry.storyState, before, 'the story went back to the rest the click came from');
        const next = await retalk(json);
        assert.ok(next.restored);
        assert.deepEqual(next.conv.engine.story.currentChoices.map(c => c.text), ['Hand it over'], 'the offer is there');
    } finally { mock.timers.reset(); delete window.deductionRuntime; }
});

for (const [name, answer, line] of [['lands', { ok: true }, /Thank you/], ['fails', { ok: false, error: 'request' }, /Not now/]]) {
    test(`handin-close: after the yes, closed (past the 15 s tag limit), the answer ${name}; the next talk waits and reads it`, async () => {
        mock.timers.enable({ apis: ['setTimeout'] });
        try {
            const rt = questRuntime();
            const { mg, json, before } = await questChatClicked();
            rt.sent = true; // the player said yes; the request is out
            mock.timers.tick(16000); // the batch drops out of the in-flight count; the hand-in is still held
            await flushMicro();
            mg.cleanup();
            await flushMicro();
            const entry = stateManager.conversationStates.get('q_npc');
            assert.equal(entry.settled.s, before, 'the server only ever gets the rest before the click (a reload replays)');
            assert.notEqual(entry.storyState, before, 'in memory the story stays past the line');
            assert.equal(window.gameState.globalVariables.pq_q_npc_refused, undefined, 'no outcome yet');
            const next = await retalk(json);
            let waited = false;
            const wait = next.mg._awaitQuestAnswerOnReopen().then((ok) => { waited = ok; });
            await flushMicro();
            assert.equal(waited, false, 'the next talk waits for the answer');
            rt.finish(answer);
            await wait;
            assert.equal(waited, true);
            assert.equal(window.gameState.globalVariables.pq_q_npc_refused, answer.ok ? '' : 'request');
            assert.match(next.conv.continue().text, line, 'the line after reads the real outcome');
        } finally { mock.timers.reset(); delete window.deductionRuntime; }
    });
}

test('handin-close: left again while the reopened chat waits, the server still has only the rest before the click', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const rt = questRuntime();
        const { mg, json, before } = await questChatClicked();
        rt.sent = true;
        mg.cleanup();
        await flushMicro();
        const next = await retalk(json);
        next.mg._tagsInFlight = 0;
        const wait = next.mg._awaitQuestAnswerOnReopen();
        await flushMicro();
        next.mg.cleanup(); // "You can leave and come back."
        await flushMicro();
        assert.equal(stateManager.conversationStates.get('q_npc').settled.s, before, 'nothing past the line was settled');
        const third = await retalk(json);
        const again = third.mg._awaitQuestAnswerOnReopen();
        rt.finish({ ok: true });
        assert.equal(await wait, false, 'the chat that closed shows nothing');
        assert.equal(await again, true);
        assert.equal(third.mg._questTagLine, third.mg._lineSeq, 'closing before the first line of the answer is not seeing it');
        assert.match(third.conv.continue().text, /Thank you/);
        assert.equal(third.mg._questHeld(), false, 'the hold is gone once the answer is in');
    } finally { mock.timers.reset(); delete window.deductionRuntime; }
});

test('handin-close: with no hand-in out, a reopen does not wait; a chat with no #quest settles at the close as before', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        questRuntime();
        world();
        stateManager.conversationStates.delete('grow_plain');
        const { mg } = await chat(await growStory(), 'start', 'grow_plain');
        assert.equal(await mg._awaitQuestAnswerOnReopen(), true);
        mg._atChoiceRest = false;
        mg._tagsInFlight = 0; // (no constructor in this harness)
        mg.cleanup();
        assert.ok(stateManager.conversationStates.get('grow_plain')?.settled, 'the close settled as before');
    } finally { mock.timers.reset(); delete window.deductionRuntime; }
});
