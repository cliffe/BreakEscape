// A global that changes while the phone thread is open and resting on choices must reach the
// choices (m06 game 127: HaX's hub was drawn with ready_to_extract false, a mapping set it, and
// "I'm done here. Bring me in." showed only after the phone was closed and reopened).
//
// The LIVE ordering matters: global-writer.js writeGlobal({openChat:true}) writes the new value into
// the open story BEFORE it emits global_variable_changed, so the story never looks out of date.
// Staleness is judged against what the drawn choices were evaluated under (conversation
// recordChoiceGlobals). These tests drive the real writeGlobal, the real m06 HaX ink, the real
// PhoneChatConversation and the real PhoneChatMinigame methods; only the UI and the ink engine
// wrapper are stubs. test/js/fixtures/phone_live_refresh.ink holds the shapes m06 does not have
// (nested menu behind a gather, a prelude counter, a read-out, a knot-top guard).
// Run with: node --test test/js/phone-chat-live-global-refresh.test.mjs
// Red run on the first attempt: MINIGAME_SRC=<path to feef849ad8's phone-chat-minigame.js>.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const chat = join(root, 'public/break_escape/js/minigames/phone-chat');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const readInk = (p) => readFileSync(join(root, p), 'utf8').replace(/^﻿/, '');
const m06Json = readInk('scenarios/m06_follow_the_money/ink/m06_phone_agent_0x99.json');
const fixtureJson = readInk('test/js/fixtures/phone_live_refresh.json');
console.log = () => {};
console.warn = () => {};

const dir = mkdtempSync(join(tmpdir(), 'phone-live-global-refresh-'));
for (const f of ['phone-chat-speaker', 'phone-chat-conversation']) {
    let s = readFileSync(join(chat, `${f}.js`), 'utf8');
    s = s.replace(/'\.\/phone-chat-speaker\.js'/g, "'./phone-chat-speaker.mjs'");
    writeFileSync(join(dir, `${f}.mjs`), s);
}
writeFileSync(join(dir, 'global-writer.mjs'), readFileSync(join(root, 'public/break_escape/js/systems/global-writer.js'), 'utf8'));
const PhoneChatConversation = (await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href)).default;
const { writeGlobal } = await import(pathToFileURL(join(dir, 'global-writer.mjs')).href);

const header = `
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {} class PhoneChatConversation {}
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}), classifyPhoneLine = () => ({}),
  displayPhoneLine = () => ({}), phoneStepLines = (t) => (t && t.trim() ? [t] : []), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => false,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = (npc) => String(npc?.homeKnot || 'start'), deliveryFromTags = () => null,
  resolvePhoneApp = () => ({}), npcDmFields = () => ({}), profileLaunch = () => ({}),
  menuShouldLapse = () => false, KEEP_OPEN_TAG = 'keep_open', isKeepOpenTag = () => false;
function noop() {}
`;
const src = readFileSync(process.env.MINIGAME_SRC || join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import('data:text/javascript;base64,' + Buffer.from(header + src).toString('base64'));

const EXIT = "I'm done here. Bring me in.";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const choiceTexts = (story) => story.currentChoices.map((c) => c.text);
const visits = (story) => JSON.stringify(JSON.parse(story.state.ToJson()).visitCounts);

/** A real PhoneChatConversation over a real story resting on `path` (window must already be set up). */
function buildConv(json, path, npcManager) {
    const story = new Story(json);
    const engine = {
        story,
        get currentChoices() { return story.currentChoices; },
        continue() {
            const text = story.canContinue ? story.Continue() : '';
            return { text, tags: [...(story.currentTags || [])], choices: story.currentChoices.map((c) => ({ text: c.text, index: c.index })), canContinue: story.canContinue };
        },
        choose(i) { story.ChooseChoiceIndex(i); },
    };
    window.MinigameFramework = { currentMinigame: { inkEngine: engine, currentNPCId: 'hax' } };
    const conv = Object.create(PhoneChatConversation.prototype);
    Object.assign(conv, { npcId: 'hax', npcManager, storyLoaded: true, storyEnded: false, engine });
    const tagsProcessed = [];
    const realProcessTags = conv.processTags.bind(conv);
    conv.processTags = (t) => { tagsProcessed.push(...t); return realProcessTags(t); };
    story.ChoosePathString(path);
    do { conv.continue(); } while (story.canContinue);
    tagsProcessed.length = 0;
    return { story, engine, conv, tagsProcessed };
}

/**
 * A phone resting on `path` of `json`, the story and conversation real, the UI a stub.
 * Resting uses conversation.continue() as the minigame does, so the choice-globals snapshot is
 * recorded by the real code.
 */
function setup({ json = m06Json, path = 'hub', globals = { ready_to_extract: false }, buttons = true } = {}) {
    const handlers = {};
    const emitted = [];
    globalThis.window = {
        gameState: { globalVariables: globals },
        npcConversationStateManager: {
            isGlobalVariable: () => true,
            syncGlobalVariablesToStory(story) {
                for (const [k, v] of Object.entries(globals)) {
                    if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
                }
            },
        },
        eventDispatcher: {
            on: (n, f) => { handlers[n] = f; },
            off: (n, f) => { if (handlers[n] === f) delete handlers[n]; },
            emit: (n, data) => { emitted.push(n); handlers['global_variable_changed:*']?.(data, n); },
        },
    };
    const npc = { id: 'hax', homeKnot: 'hub', currentKnot: path, lastEnteredKnot: path };
    const npcManager = { getNPC: () => npc, getConversationHistory: () => [] };
    const { story, engine, conv, tagsProcessed } = buildConv(json, path, npcManager);

    const drawn = [];
    const btnList = [];
    const inst = Object.create(PhoneChatMinigame.prototype);
    Object.assign(inst, { params: {}, currentNPCId: 'hax', isConversationActive: true, npcManager, conversation: conv, saves: 0,
        gameState: { isActive: true } });
    inst.saveStoryState = () => { inst.saves++; };
    inst.ui = {
        elements: { choicesContainer: {
            querySelector: () => (buttons ? (btnList[0] || {}) : null),
            querySelectorAll: () => btnList,
        } },
        clearChoices: () => { drawn.push('clear'); },
        addChoices: (c) => {
            drawn.push(c.map((x) => x.text));
            btnList.length = 0;
            c.forEach((x) => btnList.push({ dataset: { text: x.text }, hidden: false }));
        },
    };
    inst.ui.addChoices(story.currentChoices.map((c) => ({ text: c.text })));
    drawn.length = 0;
    inst._watchChoiceGlobals();
    return { inst, conv, story, globals, drawn, btnList, handlers, emitted, tagsProcessed, npc, npcManager };
}

/** The live ordering: story written first (writeGlobal openChat), then the event. */
const writeLive = (name, value) => writeGlobal(name, value, { openChat: true });

test('the hub drawn before ready_to_extract does not offer the exit', () => {
    const t = setup();
    assert.ok(!choiceTexts(t.story).includes(EXIT));
});

test('LIVE ordering: writeGlobal puts the story first, then the event; the exit is redrawn at once', async () => {
    const t = setup();
    const v0 = visits(t.story);
    writeLive('ready_to_extract', true);
    assert.equal(t.story.variablesState.ready_to_extract, true, 'writeGlobal wrote the open story before the event');
    await sleep(15);
    assert.equal(t.drawn.length, 1, 'one redraw');
    assert.equal(t.drawn[0][0], EXIT, 'the exit leads the hub');
    assert.ok(choiceTexts(t.story).includes(EXIT), 'the story rests on the new choice set');
    assert.equal(t.inst.saves, 1);
    assert.equal(visits(t.story), v0, 'the re-entry counted as no visit');
    assert.deepEqual(t.tagsProcessed, [], 'no tag re-fired');
    assert.ok(t.story.currentChoices[0].sourcePath.startsWith('hub'), 'still in the hub');
});

test('a direct writer (gameState + emit, story untouched) is refreshed too', async () => {
    const t = setup();
    t.globals.ready_to_extract = true;
    window.eventDispatcher.emit('global_variable_changed:ready_to_extract', { name: 'ready_to_extract', value: true });
    await sleep(15);
    assert.equal(t.drawn.length, 1);
    assert.equal(t.drawn[0][0], EXIT);
});

test('choosing the exit after the redraw takes the exit (indexes line up with the story)', async () => {
    const t = setup();
    writeLive('ready_to_extract', true);
    await sleep(15);
    t.story.ChooseChoiceIndex(0);
    const lines = [];
    while (t.story.canContinue) lines.push(t.story.Continue());
    assert.deepEqual(t.story.currentTags, ['place_call:extract_call']);
});

test('a burst of changes redraws once', async () => {
    const t = setup();
    writeLive('flag1_submitted', true);
    writeLive('ready_to_extract', true);
    writeLive('flag2_submitted', true);
    await sleep(15);
    assert.equal(t.drawn.length, 1);
    assert.equal(t.drawn[0][0], EXIT);
});

test('nothing the choices read changed: no redraw, and a second event does no more work', async () => {
    const t = setup({ globals: { ready_to_extract: false, sweep_1_lost: false } });
    writeLive('sweep_1_lost', true);
    await sleep(15);
    assert.deepEqual(t.drawn, []);
    let copies = 0;
    const toJson = t.story.state.ToJson.bind(t.story.state);
    t.story.state.ToJson = () => { copies++; return toJson(); };
    writeLive('sweep_1_lost', false);
    await sleep(15);
    assert.deepEqual(t.drawn, []);
    assert.ok(copies > 0, 'a real change is evaluated once');
    copies = 0;
    writeLive('sweep_1_lost', false);
    window.eventDispatcher.emit('global_variable_changed:sweep_1_lost', { name: 'sweep_1_lost', value: false });
    await sleep(15);
    assert.equal(copies, 0, 'a change that matches what the choices were evaluated under copies nothing');
});

test('m1: a global the story does not declare, or no change from the snapshot, copies no story state', async () => {
    const t = setup({ globals: { ready_to_extract: false, not_in_ink: 0 } });
    let copies = 0;
    const toJson = t.story.state.ToJson.bind(t.story.state);
    t.story.state.ToJson = () => { copies++; return toJson(); };
    writeLive('not_in_ink', 1);
    window.eventDispatcher.emit('global_variable_changed:ready_to_extract', { name: 'ready_to_extract', value: false });
    await sleep(15);
    assert.equal(copies, 0);
    assert.deepEqual(t.drawn, []);
});

test('M1: a change while a choice is in flight waits, then refreshes when the thread is at rest', async () => {
    const t = setup();
    t.inst._handlingChoice = true;
    writeLive('ready_to_extract', true);
    await sleep(15);
    assert.deepEqual(t.drawn, []);
    assert.equal(t.inst._choiceRefreshPending, true);
    t.inst._handlingChoice = false;
    await sleep(450);
    assert.equal(t.drawn.length, 1);
    assert.equal(t.drawn[0][0], EXIT);
    assert.equal(t.inst._choiceRefreshPending, false);
});

test('M1: the change lands inside a choice (tag path); _chooseOnce flushes it when the choice is done', async () => {
    const t = setup();
    t.inst.handleChoice = async () => { writeLive('ready_to_extract', true); await sleep(15); };
    await t.inst._chooseOnce(0);
    await sleep(15);
    assert.equal(t.drawn.length, 1);
    assert.equal(t.drawn[0][0], EXIT);
});

test('M1: an ending question and a typing line are busy too, and retried', async () => {
    for (const [label, on, off] of [
        ['ending question', (t) => { t.inst._endingAsking = true; }, (t) => { t.inst._endingAsking = false; }],
        ['typing line', (t) => { t.inst.ui.isTypewriting = () => true; }, (t) => { t.inst.ui.isTypewriting = () => false; }],
        ['no buttons yet (reply being presented)', (t) => { t.inst.ui.elements.choicesContainer.querySelector = () => null; },
            (t) => { t.inst.ui.elements.choicesContainer.querySelector = () => ({}); }],
    ]) {
        const t = setup();
        on(t);
        writeLive('ready_to_extract', true);
        await sleep(15);
        assert.deepEqual(t.drawn, [], label);
        assert.equal(t.inst._choiceRefreshPending, true, label);
        off(t);
        await sleep(450);
        assert.equal(t.drawn.length, 1, label);
        assert.equal(t.drawn[0][0], EXIT, label);
    }
});

test('a change that is undone before the thread is at rest leaves nothing pending', async () => {
    const t = setup();
    t.inst._handlingChoice = true;
    writeLive('ready_to_extract', true);
    await sleep(15);
    writeLive('ready_to_extract', false);
    t.inst._handlingChoice = false;
    await sleep(450);
    assert.deepEqual(t.drawn, []);
    assert.equal(t.inst._choiceRefreshPending, false);
});

test('M2 topic knot (m06): a menu inside a topic knot is re-read in place, never pulled out to the hub', async () => {
    const t = setup({ path: 'on_network_choices', globals: { ready_to_extract: false, satoshi_confronted: false } });
    assert.deepEqual(choiceTexts(t.story), ["What about the wallet?", "I'm going in."]);
    writeLive('ready_to_extract', true);
    await sleep(15);
    assert.deepEqual(t.drawn, [], 'ready_to_extract is not read by this menu: left alone');
    writeLive('satoshi_confronted', true);
    await sleep(15);
    assert.equal(t.drawn.length, 1);
    assert.deepEqual(t.drawn[0], ["What about the wallet?", 'Understood.']);
    assert.ok(t.story.currentChoices.every((c) => c.sourcePath.startsWith('on_network_choices')), 'still in the topic knot');
    assert.ok(!choiceTexts(t.story).includes(EXIT), 'the hub exit is not injected into a topic menu');
    assert.deepEqual(t.tagsProcessed, []);
});

test('M2 fixture topic knot with text of its own: re-read in place, its line not replayed', async () => {
    const t = setup({ json: fixtureJson, path: 'topic', globals: { gate: false } });
    assert.deepEqual(choiceTexts(t.story), ['Back']);
    const v0 = visits(t.story);
    writeLive('gate', true);
    await sleep(15);
    assert.deepEqual(t.drawn, [['Bonus', 'Back']]);
    assert.ok(t.story.currentChoices.every((c) => c.sourcePath.startsWith('topic')));
    assert.equal(visits(t.story), v0);
});

test('M2 nested menu behind a gather: no entry reproduces it, so nothing is done (no home-knot jump)', async () => {
    const t = setup({ json: fixtureJson, path: 'nested', globals: { gate: false } });
    t.story.ChooseChoiceIndex(0);
    while (t.story.canContinue) t.story.Continue();
    t.conv.recordChoiceGlobals();
    assert.deepEqual(choiceTexts(t.story), ['Done']);
    const before = t.story.state.ToJson();
    writeLive('gate', true);
    await sleep(15);
    assert.deepEqual(t.drawn, []);
    assert.deepEqual(choiceTexts(t.story), ['Done'], 'the question the player was answering stays');
    assert.equal(JSON.parse(t.story.state.ToJson()).currentFlowName, JSON.parse(before).currentFlowName);
});

test('M2 knot-top guard that now diverts: the menu stays, the phone is not closed or moved', async () => {
    const t = setup({ json: fixtureJson, path: 'guarded', globals: { gate: false } });
    assert.deepEqual(choiceTexts(t.story), ['G1']);
    writeLive('gate', true);
    await sleep(15);
    assert.deepEqual(t.drawn, []);
    assert.deepEqual(choiceTexts(t.story), ['G1']);
    assert.equal(t.inst.isConversationActive, true);
});

test('M2 no ~ counter change: a prelude that counts is never re-run live', async () => {
    const t = setup({ json: fixtureJson, path: 'counted', globals: { gate: false } });
    const counter = t.story.variablesState.counter;
    assert.equal(counter, 1);
    writeLive('gate', true);
    await sleep(15);
    assert.deepEqual(t.drawn, []);
    assert.equal(t.story.variablesState.counter, counter, 'the counter did not move');
    assert.deepEqual(choiceTexts(t.story), ['Cstay'], 'and the old menu stays rather than a wrong one');
});

test('M2 no tag replay: a knot whose re-run would print and tag something new is left alone', async () => {
    const t = setup({ json: fixtureJson, path: 'readout', globals: { gate: false } });
    writeLive('gate', true);
    await sleep(15);
    assert.deepEqual(t.drawn, []);
    assert.deepEqual(t.tagsProcessed, []);
    assert.deepEqual(choiceTexts(t.story), ['Rstay']);
});

test('fixture hub: the exit tag does not fire on a refresh', async () => {
    const t = setup({ json: fixtureJson, path: 'hub', globals: { gate: false } });
    writeLive('gate', true);
    await sleep(15);
    assert.deepEqual(t.drawn, [['Exit', 'Topic', 'Stay']]);
    assert.deepEqual(t.tagsProcessed, []);
});

test('call mode and ringer calls are left alone', async () => {
    for (const [label, tweak] of [
        ['call mode', (t) => { t.inst.ui.isCallMode = true; }],
        ['ringer call', (t) => { t.inst.params = { ringerCall: true }; }],
    ]) {
        const t = setup();
        tweak(t);
        writeLive('ready_to_extract', true);
        await sleep(15);
        assert.deepEqual(t.drawn, [], label);
        assert.equal(t.inst._choiceRefreshPending, false, label);
        assert.ok(!choiceTexts(t.story).includes(EXIT) || t.story.variablesState.ready_to_extract === true, label);
    }
});

test('m2: "Keep going" stays hidden across a redraw, by choice text', async () => {
    const t = setup({ path: 'on_network_choices', globals: { satoshi_confronted: false } });
    t.btnList[1].hidden = true;
    writeLive('satoshi_confronted', true);
    await sleep(15);
    assert.equal(t.drawn.length, 1);
    assert.deepEqual(t.btnList.map((b) => b.hidden), [false, false], 'the hidden "I\'m going in." is not in the new set');
    const t2 = setup();
    t2.btnList[0].hidden = true;       // a hidden choice that is still in the new set
    const hiddenText = t2.btnList[0].dataset.text;
    writeLive('ready_to_extract', true);
    await sleep(15);
    assert.equal(t2.drawn.length, 1);
    const again = t2.btnList.find((b) => b.dataset.text === hiddenText);
    assert.equal(again.hidden, true, 'hidden by text, wherever it now sits');
});

test('m2: an unchanged choice set is not redrawn, so a pending tap keeps its index', async () => {
    const t = setup({ json: fixtureJson, path: 'topic', globals: { gate: false, counter: 0 } });
    writeLive('counter', 5);          // declared in the story, not read by the menu
    await sleep(15);
    assert.deepEqual(t.drawn, []);
});

test('a text arriving in the open thread re-reads a menu that does not lapse', async () => {
    const t = setup();
    t.inst.lapseStaleMenu = () => false;
    t.globals.ready_to_extract = true;
    assert.equal(t.inst.onNewThreadMessage(), true);
    assert.equal(t.drawn[0][0], EXIT);
});

test('listener: one per phone, removed at cleanup with its timer; a late event does nothing', async () => {
    const t = setup();
    const fire = t.handlers['global_variable_changed:*'];
    assert.equal(typeof fire, 'function');
    t.inst._watchChoiceGlobals();
    assert.equal(t.inst._choiceWatch, fire, 'one listener');
    t.globals.ready_to_extract = true;
    fire({ name: 'ready_to_extract' }, 'global_variable_changed:ready_to_extract');
    assert.ok(t.inst._choiceWatchTimer, 'timer pending');
    t.inst._unwatchChoiceGlobals();
    assert.equal(t.handlers['global_variable_changed:*'], undefined, 'listener off');
    assert.equal(t.inst._choiceWatchTimer, null);
    await sleep(15);
    assert.deepEqual(t.drawn, []);
});

test('contact switch: the refresh reads the conversation the phone holds now; no conversation is a no-op', async () => {
    const t = setup({ globals: { ready_to_extract: false, gate: false } });
    const second = buildConv(fixtureJson, 'hub', t.npcManager);
    t.inst.conversation = second.conv;
    writeLive('gate', true);
    await sleep(15);
    assert.deepEqual(t.drawn, [['Exit', 'Topic', 'Stay']], "the second contact's story was re-read");
    assert.equal(Object.keys(t.handlers).length, 1, 'still one listener');
    t.inst.conversation = null;
    writeLive('gate', false);
    await sleep(15);
    assert.equal(t.drawn.length, 1, 'back at the contact list: nothing happens');
});

test('the snapshot is dropped by restoreState, and recorded again by a reopen', () => {
    const t = setup();
    assert.ok(t.conv._choiceGlobals);
    t.conv.restoreState(t.story.state.ToJson());
    assert.equal(t.conv._choiceGlobals, null);
    t.globals.ready_to_extract = true;
    const r = t.conv.reopenWithCurrentGlobals((s) => { s.variablesState.ready_to_extract = true; });
    assert.equal(r.renavigated, true);
    assert.deepEqual(r.messages, [], 'the reopen replays nothing for the hub either');
    assert.equal(t.conv._choiceGlobals.ready_to_extract, true);
});

test('m1: leaving the thread clears a pending refresh; the retry timer ends', async () => {
    const t = setup();
    t.inst._handlingChoice = true;
    writeLive('ready_to_extract', true);
    await sleep(15);
    assert.equal(t.inst._choiceRefreshPending, true);
    t.inst.isConversationActive = false;       // back to the contact list
    await sleep(700);
    assert.equal(t.inst._choiceRefreshPending, false);
    assert.equal(t.inst._choiceWatchTimer, null, 'no timer left re-arming');
});

test('m1: a menu that is never at rest stops retrying after the cap', async () => {
    const t = setup();
    t.inst._choiceRetryLimit = 2;
    t.inst._handlingChoice = true;
    writeLive('ready_to_extract', true);
    await sleep(1200);
    assert.equal(t.inst._choiceRefreshPending, false);
    assert.equal(t.inst._choiceWatchTimer, null);
});

test('m2: an ink-owned VAR that shares a name with a gameState key is not a change', () => {
    const t = setup();
    window.npcConversationStateManager.isGlobalVariable = (n) => n !== 'ready_to_extract';
    t.globals.ready_to_extract = true;
    assert.deepEqual(t.conv.choiceGlobalsChanged(), []);
    window.npcConversationStateManager.isGlobalVariable = () => true;
    assert.deepEqual(t.conv.choiceGlobalsChanged(), ['ready_to_extract']);
});

test('m3: same choice text under different gates is redrawn, not "unchanged"', async () => {
    const t = setup({ json: fixtureJson, path: 'samegate', globals: { gate: false } });
    assert.deepEqual(choiceTexts(t.story), ['Okay']);
    writeLive('gate', true);
    await sleep(15);
    assert.equal(t.drawn.length, 1, 'redrawn');
    const picked = t.story.currentChoices[0];
    assert.equal(picked.targetPath.toString().split('.')[0], 'samegate');
    t.story.ChooseChoiceIndex(0);
    while (t.story.canContinue) t.story.Continue();
    assert.deepEqual(choiceTexts(t.story).includes('Exit'), true, 'took the {gate} branch to hub');
});

test('m4: a redraw keeps keyboard focus on the choices', async () => {
    const t = setup();
    const box = t.inst.ui.elements.choicesContainer;
    const btn = { dataset: { text: 'x' }, hidden: false };
    box.contains = (el) => el === btn;
    globalThis.document = { activeElement: btn };
    try {
        writeLive('ready_to_extract', true);
        await sleep(15);
        assert.equal(t.drawn.length, 1);
        assert.equal(t.inst.ui._refocusChoices, true);
    } finally { delete globalThis.document; }
});
