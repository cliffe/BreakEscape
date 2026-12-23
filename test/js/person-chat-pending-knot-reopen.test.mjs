// ca06 R7/R8 Major (persona game 17530, repro game 17571): talk to Zainab, close with X at
// "See you later." (full story state saved at `bye`), read the parking notice, talk again:
// her old line and "See you later." came back and the permit question never played, although
// the request bark had set her currentKnot to ca06_notice. A saved mid-conversation story was
// resumed at its old choices; only a finished story honoured a knot set since the last visit.
// Now a knot set on the NPC since the conversation last entered one (currentKnot differs from
// lastEnteredKnot) wins over resuming (pendingKnotOnReopen), and Zainab's `bye` asks the
// question itself while the beat is live, which covers a reopen before the bark has fired.
// Drives the real PersonChatMinigame.startConversation with the real state manager and the
// compiled _office_kit Zainab ink.
// Run with: node test/js/person-chat-pending-knot-reopen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
    apply: () => anything(),
    construct: () => anything()
});
const FakeAudio = function () { return anything(); };
globalThis.AudioContext = window.AudioContext = FakeAudio;
globalThis.Audio = window.Audio = FakeAudio;
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { pendingKnotOnReopen } = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: manager } = await imp('systems/npc-conversation-state.js');

const zainabJson = JSON.parse(readFileSync(join(root, 'scenarios/_office_kit/ink/zainab_hussain_ambient.json'), 'utf8').replace(/^﻿/, ''));
const ID = 'kit_zainab_hussain';
const QUESTION = /This one says my parking permit needs renewing\. Is it one of ours\?/;
const OLD_LINE = /I scanned that permit notice in the end|That permit notice is still on the wall/;
const REACT = /A code on a proper-looking notice/;

// The ca06 globals Zainab's ink reads (scenario globalVariables), after the defend stage
function setGlobals(values) {
    const g = { kit_defend_done: true, kit_ep: 'ca06', kit_key_caught: false, kit_ca06_out: false, kit_ca06_asked: false,
        kit_ca06_notice_choice: '', kit_ca06_done: false, kit_ca06_debriefed: false, kit_ca02_moved: false, ...values };
    window.gameState = { globalVariables: { ...g } };
    window.gameScenario = { globalVariables: { ...g } };
    manager.declaredGlobalNames = null;
}

/** A PersonChatMinigame, as the framework builds it, that records what it shows. One NPC record per test. */
function chat(npc) {
    const shown = { lines: [], choices: [], over: [] };
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        npcId: ID, npc, params: {}, characters: {}, gameState: { isActive: true },
        inkEngine: new InkEngine(ID),
        npcManager: { getNPC: () => npc, getConversationHistory: () => [] },
        ui: {
            hideChoices: () => {},
            showChoices: (c) => shown.choices.push(c.map(x => x.text)),
            showDialogue: (t) => shown.lines.push(t)
        },
        displayAccumulatedDialogue: (r) => shown.lines.push(r.text),
        showConversationOverMessage: (m) => shown.over.push(m),
        endConversation: () => {},
        showError: (m) => { throw new Error(m); }
    });
    return { mg, shown };
}

const text = (shown) => shown.lines.join('\n');
const toChoices = (story) => { while (story.canContinue) story.Continue(); return story.currentChoices.map(c => c.text); };

/** First talk after the defend stage, closed with X at "See you later." (a full mid-story save). */
async function talkThenCloseWithX(npc) {
    manager.clearNPCState(ID);
    const first = chat(npc);
    await first.mg.startConversation();
    assert.match(text(first.shown), OLD_LINE, text(first.shown));
    const story = first.mg.inkEngine.story;
    assert.deepEqual(toChoices(story), ['See you later.']);
    manager.saveNPCState(ID, story);
    assert.ok(manager.getNPCState(ID).storyState, 'a full story state was saved');
    assert.equal(npc.lastEnteredKnot, 'start', 'the talk recorded the knot it entered');
}

test('helper: a knot set since the last entered one is pending only on a full-state reopen', () => {
    const atBye = { currentChoices: [{ sourcePath: 'bye.0.c-0' }] };
    const npc = { currentKnot: 'ca06_notice', lastEnteredKnot: 'start' };
    assert.equal(pendingKnotOnReopen({ stateRestored: true, npc, story: atBye }), 'ca06_notice');
    assert.equal(pendingKnotOnReopen({ stateRestored: 'variables-only', npc, story: atBye }), null, 'finished: restartAfterEnd owns it');
    assert.equal(pendingKnotOnReopen({ stateRestored: false, npc, story: atBye }), null);
    assert.equal(pendingKnotOnReopen({ stateRestored: true, npc: { currentKnot: 'start', lastEnteredKnot: 'start' }, story: atBye }), null, 'nothing set since');
    assert.equal(pendingKnotOnReopen({ stateRestored: true, npc: { currentKnot: 'ca06_notice' }, story: atBye }), null, 'no entry recorded: resume as before');
    const atNotice = { currentChoices: [{ sourcePath: 'ca06_notice.0.c-1' }] };
    assert.equal(pendingKnotOnReopen({ stateRestored: true, npc, story: atNotice }), null, 'already resting on that knot');
});

test('ca06 Major: closed with X before the notice, bark set ca06_notice, the reopen asks the permit question', async () => {
    setGlobals({});
    const npc = { id: ID, currentKnot: 'start', storyJSON: zainabJson };
    await talkThenCloseWithX(npc);
    // Step away, notice read, Zainab walks over, the request bark sets her knot and the marker sets asked
    setGlobals({ kit_ca06_out: true, kit_ca06_asked: true });
    npc.currentKnot = 'ca06_notice';
    const second = chat(npc);
    await second.mg.startConversation();
    assert.deepEqual(second.shown.over, []);
    assert.match(text(second.shown), QUESTION, text(second.shown));
    assert.doesNotMatch(text(second.shown), OLD_LINE, 'not the old line again');
    const choices = toChoices(second.mg.inkEngine.story);
    assert.equal(choices.length, 3, JSON.stringify(choices));
    assert.ok(choices.some(c => /Check it with Facilities/.test(c)));
    assert.equal(second.mg.inkEngine.story.variablesState.$('kit_ca06_notice_choice'), 'asked');
});

test('ca06 pre-bark window: closed with X, notice read, talked before the bark (knot still start): the question', async () => {
    setGlobals({});
    const npc = { id: ID, currentKnot: 'start', storyJSON: zainabJson };
    await talkThenCloseWithX(npc);
    // the key message caught: the slip scene (ca06_visit) is skipped, so the question comes first
    setGlobals({ kit_ca06_out: true, kit_key_caught: true });
    const second = chat(npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), QUESTION, text(second.shown));
    assert.equal(toChoices(second.mg.inkEngine.story).length, 3);
});

test('engine: a knot a mapping set since the last visit wins over a saved mid-story position (ca06 defend ca06_react)', async () => {
    // ca06_texts_and_qr_defend sets targetKnot ca06_react. Zainab's `bye` guard is off here
    // (no permit beat), so only the engine decides what this reopen shows.
    setGlobals({});
    const npc = { id: ID, currentKnot: 'start', storyJSON: zainabJson };
    await talkThenCloseWithX(npc);
    npc.currentKnot = 'ca06_react';
    const second = chat(npc);
    await second.mg.startConversation();
    assert.match(text(second.shown), REACT, text(second.shown));
    assert.equal(npc.lastEnteredKnot, 'ca06_react', 'entering it records it, so the next reopen resumes');
});

test('engine: with nothing set since, a reopen still resumes the saved choices (no replay)', async () => {
    setGlobals({});
    const npc = { id: ID, currentKnot: 'start', storyJSON: zainabJson };
    await talkThenCloseWithX(npc);
    const second = chat(npc);
    await second.mg.startConversation();
    assert.doesNotMatch(text(second.shown), REACT);
    assert.deepEqual(toChoices(second.mg.inkEngine.story), ['See you later.']);
});

test('engine: entered at ca06_react, X-closed at bye, reopened with nothing changed: resumes, no react replay (m1)', async () => {
    // currentKnot is an event knot that diverted into the hub: not `start`, but also not pending,
    // because the conversation itself entered it (lastEnteredKnot). A naive "currentKnot !== start" would replay it.
    setGlobals({});
    const npc = { id: ID, currentKnot: 'ca06_react', storyJSON: zainabJson };
    manager.clearNPCState(ID);
    const first = chat(npc);
    await first.mg.startConversation();
    assert.match(text(first.shown), REACT, text(first.shown));
    assert.equal(npc.lastEnteredKnot, 'ca06_react');
    const story = first.mg.inkEngine.story;
    assert.deepEqual(toChoices(story), ['See you later.']);
    manager.saveNPCState(ID, story);
    const second = chat(npc);
    await second.mg.startConversation();
    assert.doesNotMatch(text(second.shown), REACT, 'the react line is not replayed');
    assert.deepEqual(toChoices(second.mg.inkEngine.story), ['See you later.']);
});

test('engine: owner guard: a story resting on the knot\'s own choices is not re-entered (question not replayed) (m1)', async () => {
    // Saved at the ca06_notice choices (lastEnteredKnot start, as when the bye guard diverted there
    // from start): currentKnot is now ca06_notice, but the story already rests on that knot's choices.
    setGlobals({ kit_ca06_out: true, kit_ca06_asked: true, kit_key_caught: true });
    const npc = { id: ID, currentKnot: 'start', storyJSON: zainabJson };
    manager.clearNPCState(ID);
    const first = chat(npc);
    await first.mg.startConversation();
    assert.match(text(first.shown), QUESTION, text(first.shown));
    const story = first.mg.inkEngine.story;
    assert.equal(toChoices(story).length, 3);
    manager.saveNPCState(ID, story);
    npc.currentKnot = 'ca06_notice';
    npc.lastEnteredKnot = 'start';
    const second = chat(npc);
    await second.mg.startConversation();
    // The resume re-shows her last line (showCurrentDialogue), so the text cannot tell a resume from
    // a re-entry. goToKnot records the knot it enters: it stays `start` when the story is resumed.
    assert.equal(npc.lastEnteredKnot, 'start', 'the knot was not re-entered');
    assert.equal(toChoices(second.mg.inkEngine.story).length, 3, 'the choices are back');
});

test('m2: restartOnRetalk false and nothing left in the restored story: a pending knot is not entered', () => {
    const npc = { currentKnot: 'ca06_notice', lastEnteredKnot: 'start' };
    const spent = { canContinue: false, currentChoices: [] };
    assert.equal(pendingKnotOnReopen({ stateRestored: true, npc, story: spent, restartOnRetalk: false }), null);
    assert.equal(pendingKnotOnReopen({ stateRestored: true, npc, story: spent, restartOnRetalk: true }), 'ca06_notice', 'default: unchanged');
    const open = { canContinue: false, currentChoices: [{ sourcePath: 'bye.0.c-0' }] };
    assert.equal(pendingKnotOnReopen({ stateRestored: true, npc, story: open, restartOnRetalk: false }), 'ca06_notice', 'a story with choices left still takes it');
});

test('m2 engine: restartOnRetalk false, story spent: the reopen stays closed, no knot entered', async () => {
    setGlobals({ kit_ca06_out: false });
    const npc = { id: ID, currentKnot: 'start', storyJSON: zainabJson, restartOnRetalk: false };
    manager.clearNPCState(ID);
    const first = chat(npc);
    await first.mg.startConversation();
    const story = first.mg.inkEngine.story;
    toChoices(story);
    story.ChooseChoiceIndex(0);
    while (story.canContinue) story.Continue();   // ran to its end
    assert.equal(story.currentChoices.length, 0);
    manager.saveNPCState(ID, story);
    npc.currentKnot = 'ca06_react';
    const second = chat(npc);
    await second.mg.startConversation();
    assert.doesNotMatch(text(second.shown), REACT, 'the one-shot scene stays closed');
    assert.equal(npc.lastEnteredKnot, 'start');
});

test('ca06: a final answer is not re-asked by a reopen at bye (no ca06_notice -> ca06 -> bye loop)', async () => {
    setGlobals({ kit_ca06_out: true, kit_ca06_asked: true, kit_ca06_notice_choice: 'silent' });
    const npc = { id: ID, currentKnot: 'start', storyJSON: zainabJson };
    manager.clearNPCState(ID);
    const first = chat(npc);
    await first.mg.startConversation();
    assert.doesNotMatch(text(first.shown), QUESTION);
    assert.deepEqual(toChoices(first.mg.inkEngine.story), ['See you later.']);
});

// sis01 Sarah (reload check, 22 Dec): an event mapping had moved her to `arrival_briefing`, the player closed
// at her hub and reloaded. The rebuilt record starts at the scenario's knot again, so the first talk jumped to
// `start` and asked a different question. The saved knot must be put back (homeKnot: registerNPC's copy).
/** The NPC record as a page load rebuilds it, with the saved knots the server gave back. */
function afterReload(k, c, moved) {
    const npc = { id: ID, homeKnot: 'start', storyJSON: zainabJson, ...moved };
    manager.getNPCState(ID).seededRestore = { k, c, x: false };
    return npc;
}

for (const [name, record] of [['named in the scenario', { currentKnot: 'start' }], ['left out of the scenario', {}]]) {
    test(`reload: entered at a mapping's knot, closed at the choices: resumes there, not at start (opening knot ${name})`, async () => {
        setGlobals({});
        const npc = { id: ID, currentKnot: 'ca06_react', storyJSON: zainabJson };
        manager.clearNPCState(ID);
        const first = chat(npc);
        await first.mg.startConversation();
        assert.deepEqual(toChoices(first.mg.inkEngine.story), ['See you later.']);
        manager.saveNPCState(ID, first.mg.inkEngine.story);
        const reloaded = afterReload('ca06_react', 'ca06_react', record);
        const second = chat(reloaded);
        await second.mg.startConversation();
        assert.equal(reloaded.currentKnot, 'ca06_react');
        assert.equal(reloaded.lastEnteredKnot, 'ca06_react', 'start was not entered');
        assert.doesNotMatch(text(second.shown), REACT, 'the react line is not replayed');
        assert.deepEqual(toChoices(second.mg.inkEngine.story), ['See you later.']);
    });
}

test('reload: a knot a mapping set before the reload and not yet visited is entered on the next talk', async () => {
    setGlobals({});
    await talkThenCloseWithX({ id: ID, currentKnot: 'start', storyJSON: zainabJson });
    const reloaded = afterReload('start', 'ca06_react', { currentKnot: 'start' });
    const second = chat(reloaded);
    await second.mg.startConversation();
    assert.match(text(second.shown), REACT, text(second.shown));
});

test('reload: a knot set since the reload wins over the saved one', async () => {
    setGlobals({});
    await talkThenCloseWithX({ id: ID, currentKnot: 'start', storyJSON: zainabJson });
    const reloaded = afterReload('start', 'start', { currentKnot: 'ca06_react' });
    const second = chat(reloaded);
    await second.mg.startConversation();
    assert.equal(reloaded.currentKnot, 'ca06_react');
    assert.match(text(second.shown), REACT, text(second.shown));
});

// The same through the real pieces: registerNPC keeps homeKnot, exportNpcStoryStates writes what the server holds,
// importNpcStoryStates seeds the next page. The second home knot is not `start` (as m10's Nightshade records).
const { default: NPCManager } = await imp('systems/npc-manager.js');
for (const home of ['start', 'ca02']) {
    for (const [name, moved] of [['kept by the talk', false], ['set by a mapping after the talk', true]]) {
        test(`reload, real records: home knot ${home}, a knot ${name} is put back`, async () => {
            setGlobals({});
            const record = { id: ID, npcType: 'person', storyJSON: zainabJson, currentKnot: home };
            const page = () => {
                const npcs = new NPCManager({ on() {}, off() {}, emit() {} });
                npcs.registerNPC({ ...record });
                window.npcManager = npcs;
                return npcs.getNPC(ID);
            };
            manager.clearNPCState(ID);
            const npc = page();
            assert.equal(npc.homeKnot, home);
            if (!moved) npc.currentKnot = 'ca06_react';
            const first = chat(npc);
            await first.mg.startConversation();
            const story = first.mg.inkEngine.story;
            assert.deepEqual(toChoices(story), ['See you later.']);
            manager.settleNPCState(ID, story, { k: npc.lastEnteredKnot, c: npc.currentKnot });
            if (moved) npc.currentKnot = 'ca06_react';
            const saved = JSON.parse(JSON.stringify(manager.exportNpcStoryStates()));
            assert.equal(saved[ID].c, 'ca06_react');

            manager.clearNPCState(ID);
            const reloaded = page();
            assert.equal(reloaded.currentKnot, home, 'the page load rebuilds the scenario record');
            assert.equal(manager.importNpcStoryStates(saved), 1);
            const second = chat(reloaded);
            await second.mg.startConversation();
            assert.equal(reloaded.currentKnot, 'ca06_react');
            assert.equal(REACT.test(text(second.shown)), moved, 'heard once: replayed only if not heard before');
            delete window.npcManager;
        });
    }
}
