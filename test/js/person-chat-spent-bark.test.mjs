// A spent one-shot NPC (restartOnRetalk: false) used to answer a re-talk with silence (the
// chat closed at once) or the "Tap Close or press Space." end screen. A scenario may now give
// the NPC a `spentBark`: on such a re-talk the chat closes and the NPC says that line as a
// bark (voiced from the scenario file like any event bark). No spentBark: as before.
// Backlog line from #409 (BE0, 21 Dec).
// The paths run the real PersonChatMinigame.showCurrentDialogue over the compiled ink of m01 Fatima.
// Run with: node test/js/person-chat-spent-bark.test.mjs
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

const { PersonChatMinigame, END_PROMPT } = await imp('minigames/person-chat/person-chat-minigame.js');
const { spentBarkFor } = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const src = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');

const fatimaJson = JSON.parse(readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_npc_fatima_begum.json'), 'utf8').replace(/^﻿/, ''));

async function conversation(id, npc) {
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const conv = new PhoneChatConversation(id, mgr, new InkEngine(id));
    assert.equal(await conv.loadStory(fatimaJson), true);
    return conv;
}

/** Talk, read the first line, pick choice 0, and save before the reply's tag line is read. */
async function savedBeforeTheTagIsRead(npc) {
    const conv = await conversation(npc.id, npc);
    conv.goToKnot('start');
    let r;
    do { r = conv.continue(); } while (!r.choices?.length && !r.hasEnded);
    const reply = conv.makeChoice(0);
    assert.ok(reply.text.trim(), 'the reply line was read');
    return conv.saveState();
}

/** A PersonChatMinigame at the point a reopen first calls showCurrentDialogue. */
function reopenedChat({ conv, npc }) {
    const shown = { over: [], accumulated: [], closed: [] };
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId: npc.id,
        npc: { ...npc, restartOnRetalk: false }, isResumedConversation: true, _resumedMidKnot: true,
        characters: {}, isConversationActive: true,
        ui: { showChoices: () => {}, showDialogue: () => {} },
        displayAccumulatedDialogue: (r) => shown.accumulated.push(r.text),
        showConversationOverMessage: (m) => shown.over.push(m),
        endConversation: () => {},
        complete: (v) => shown.closed.push(v),
        _flushPendingReply() { this._pendingReply = null; },
        _settle: () => {}, _settleNow: () => {}
    });
    return { mg, shown };
}

const barks = [];
window.barkSystem = { showBark: (p) => barks.push(p) };

const fatima = (extra = {}) => ({
    id: 'fatima_begum', currentKnot: 'start', lastEnteredKnot: 'start', npcType: 'person',
    voice: { name: 'x' }, displayName: 'Fatima', ...extra
});

/** First re-talk (exit-tag path, tags unread), then restore into a new chat for the second re-talk (END path). */
async function secondRetalk(npc) {
    const conv = await conversation(npc.id, npc);
    conv.restoreState(await savedBeforeTheTagIsRead(npc));
    const first = reopenedChat({ conv, npc });
    first.mg.showCurrentDialogue();
    const conv2 = await conversation(npc.id, npc);
    conv2.restoreState(conv.saveState());
    return { first, second: reopenedChat({ conv: conv2, npc }) };
}

test('spentBarkFor: only a one-shot NPC with a non-blank string spentBark', () => {
  assert.equal(spentBarkFor({ restartOnRetalk: false, spentBark: ' Not now. ' }), 'Not now.');
  assert.equal(spentBarkFor({ restartOnRetalk: false }), '', 'no field');
  assert.equal(spentBarkFor({ restartOnRetalk: false, spentBark: '   ' }), '', 'blank');
  assert.equal(spentBarkFor({ restartOnRetalk: false, spentBark: 42 }), '', 'not a string');
  assert.equal(spentBarkFor({ spentBark: 'Not now.' }), '', 'restarting NPC never spends its story');
  assert.equal(spentBarkFor({ restartOnRetalk: true, spentBark: 'Not now.' }), '');
  assert.equal(spentBarkFor(null), '');
  assert.equal(spentBarkFor(undefined), '');
});

test('spentBarkFor: first spentBarks entry whose condition holds, else spentBark, else empty', () => {
  const lost = (c) => c === 'globalVars.fight_lost === true';
  const npc = {
    restartOnRetalk: false, spentBark: ' Plain. ',
    spentBarks: [
      { condition: 'globalVars.never === true', text: 'Never.' },
      { condition: 'globalVars.fight_lost === true', text: ' Take it. ' },
      { condition: 'globalVars.fight_lost === true', text: 'Second match.' }
    ]
  };
  assert.equal(spentBarkFor(npc, lost), 'Take it.', 'the variant whose condition holds, first match wins');
  assert.equal(spentBarkFor(npc, () => false), 'Plain.', 'none holds: spentBark');
  assert.equal(spentBarkFor(npc), 'Plain.', 'no evaluator: spentBark');
  assert.equal(spentBarkFor({ ...npc, spentBark: undefined }, () => false), '', 'neither');
  assert.equal(spentBarkFor({ restartOnRetalk: false, spentBarks: [{ condition: 'x', text: 'Hi.' }] }, () => true), 'Hi.', 'variant with no spentBark');
  assert.equal(spentBarkFor({ ...npc, restartOnRetalk: true }, lost), '', 'restarting NPC never spends its story');
  assert.equal(spentBarkFor({ ...npc, spentBarks: 'nope' }, lost), 'Plain.', 'not an array');
  const odd = { restartOnRetalk: false, spentBark: 'Plain.', spentBarks: [null, 7, { text: 'No cond.' }, { condition: '  ', text: 'Blank cond.' }, { condition: 'c', text: '  ' }, { condition: 'c', text: 5 }] };
  assert.equal(spentBarkFor(odd, () => true), 'Plain.', 'malformed, blank and non-string entries are ignored');
  assert.equal(spentBarkFor(npc, () => { throw new Error('boom'); }), 'Plain.', 'an evaluator that throws does not hold');
});

test('the chat says the variant when its global holds, through the real condition evaluator', async () => {
  const npc = fatima({ spentBark: 'Plain.', spentBarks: [{ condition: 'globalVars.fight_lost === true', text: 'Take it.' }] });
  for (const [vars, want] of [[{ fight_lost: true }, 'Take it.'], [{ fight_lost: false }, 'Plain.']]) {
    window.gameState = { globalVariables: vars };
    barks.length = 0;
    const { first } = await secondRetalk(npc);
    assert.deepEqual(first.shown.closed, [true]);
    assert.equal(barks[0].message, want);
  }
  delete window.gameState;
});

test('the minigame imports spentBarkFor from person-chat-reopen', () => {
  assert.match(src, /import \{[^}]*\bspentBarkFor\b[^}]*\} from '\.\/person-chat-reopen\.js'/);
});

test('first re-talk (exit-tag path) then a later one (END path): one bark each, closed, no end screen', async () => {
  barks.length = 0;
  const npc = fatima({ spentBark: 'Not now.' });
  const { first, second } = await secondRetalk(npc);
  assert.deepEqual(first.shown.closed, [true]);
  assert.deepEqual(first.shown.over, []);
  assert.equal(barks.length, 1);
  assert.equal(barks[0].message, 'Not now.');
  assert.equal(barks[0].useTTS, true, 'a voiced person is voiced');

  second.mg.showCurrentDialogue();
  assert.deepEqual(second.shown.closed, [true]);
  assert.deepEqual(second.shown.over, [], 'no end screen to tap');
  assert.deepEqual(second.shown.accumulated, []);
  assert.equal(barks.length, 2, 'one bark for the second re-talk');
  second.mg.showCurrentDialogue();
  assert.equal(barks.length, 2, 'once per chat');
});

test('without spentBark the END path still shows the end screen and says nothing', async () => {
  barks.length = 0;
  const { second } = await secondRetalk(fatima());
  second.mg.showCurrentDialogue();
  assert.deepEqual(second.shown.over, [END_PROMPT]);
  assert.equal(barks.length, 0);
});

test('an END reached after the chat opened does not bark', async () => {
  const { second } = await secondRetalk(fatima({ spentBark: 'Not now.' }));
  barks.length = 0; // the first re-talk barked; only the second chat is under test
  second.mg._firstDisplayDone = true; // a knot jump or auto-advance landed here mid-chat
  second.mg.showCurrentDialogue();
  assert.equal(barks.length, 0);
  assert.deepEqual(second.shown.over, [END_PROMPT]);
});

test('the bark is dropped if the NPC has been knocked out by the time it is due', async () => {
  barks.length = 0;
  const { first } = await secondRetalk(fatima({ spentBark: 'Not now.' }));
  assert.equal(first.shown.closed.length, 1);
  const bark = barks[0];
  assert.equal(typeof bark.stillValid, 'function');
  delete window.npcHostileSystem;
  assert.equal(bark.stillValid(), true);
  window.npcHostileSystem = { isNPCKO: (id) => id === 'fatima_begum' };
  assert.equal(bark.stillValid(), false);
  delete window.npcHostileSystem;
});

// Engine-sweep F (PX postland464, m01 Derek after a lost fight): the panel flashed empty for
// ~100 ms before the spent re-talk closed. A spentBark NPC's panel is now held hidden until the
// first display decides; a spent re-talk closes without it ever showing.
const HELD = 'pc-await-first-display';
function withContainer(chat) {
    chat.mg.container = document.createElement('div');
    chat.mg.container.className = 'minigame-container';
    return chat;
}

test('F: a spent re-talk keeps the held panel hidden through its close', async () => {
  barks.length = 0;
  const { second } = await secondRetalk(fatima({ spentBark: 'Not now.' }));
  withContainer(second);
  second.mg._holdPanelForFirstDisplay();
  assert.equal(second.mg.container.classList.contains(HELD), true, 'held at start');
  second.mg.showCurrentDialogue();
  assert.deepEqual(second.shown.closed, [true]);
  assert.equal(second.mg.container.classList.contains(HELD), true, 'never shown before the close');
  second.mg._revealPanel(); // clear the failsafe timer
});

test('F: a spentBark NPC whose story is not spent shows the panel with its first line', async () => {
  const npc = fatima({ spentBark: 'Not now.' });
  const conv = await conversation(npc.id, npc);
  conv.goToKnot('start');
  const chat = withContainer(reopenedChat({ conv, npc }));
  chat.mg.isResumedConversation = false; chat.mg._resumedMidKnot = false;
  chat.mg._holdPanelForFirstDisplay();
  chat.mg.showCurrentDialogue();
  assert.equal(chat.shown.closed.length, 0, 'not closed');
  assert.ok(chat.shown.accumulated.length > 0, 'a line was shown');
  assert.equal(chat.mg.container.classList.contains(HELD), false, 'revealed on the first display');
  assert.equal(chat.mg._panelHoldTimer, null, 'failsafe cleared');
});

test('F: no spentBark, no hold; the failsafe reveals a held panel on its own', async () => {
  const plain = withContainer(reopenedChat({ conv: await conversation('fatima_begum', fatima()), npc: fatima() }));
  plain.mg._holdPanelForFirstDisplay();
  assert.equal(plain.mg.container.classList.contains(HELD), false);
  assert.equal(plain.mg._panelHoldTimer, undefined);

  const npc = fatima({ spentBarks: [{ condition: 'globalVars.x === true', text: 'Hm.' }] });
  const held = withContainer(reopenedChat({ conv: await conversation(npc.id, npc), npc }));
  held.mg._panelHoldFailsafeMs = 30;
  held.mg._holdPanelForFirstDisplay();
  assert.equal(held.mg.container.classList.contains(HELD), true, 'spentBarks alone holds too');
  await new Promise(r => setTimeout(r, 60));
  assert.equal(held.mg.container.classList.contains(HELD), false, 'failsafe revealed it');
});

test('F: the hold CSS hides by visibility only', () => {
  const css = readFileSync(join(root, 'public/break_escape/css/person-chat-minigame.css'), 'utf8');
  assert.match(css, /\.minigame-container\.pc-await-first-display\s*\{\s*visibility:\s*hidden;\s*\}/);
});

test('F: the first re-talk after a reload (exit-tag spent path) also closes unseen', async () => {
  barks.length = 0;
  const npc = fatima({ spentBark: 'Not now.' });
  const conv = await conversation(npc.id, npc);
  conv.restoreState(await savedBeforeTheTagIsRead(npc));
  const first = withContainer(reopenedChat({ conv, npc }));
  first.mg._holdPanelForFirstDisplay();
  first.mg.showCurrentDialogue();
  assert.equal(barks.length, 1, 'barked');
  assert.deepEqual(first.shown.closed, [true], 'closed');
  assert.equal(first.mg.container.classList.contains(HELD), true, 'never shown before the close');
  first.mg._revealPanel(); // clear the failsafe timer
});

test('F: a restarting NPC with a stray spentBark is not held', async () => {
  const npc = fatima({ spentBark: 'Not now.' });
  const chat = withContainer(reopenedChat({ conv: await conversation(npc.id, npc), npc }));
  chat.mg.npc = { ...chat.mg.npc, restartOnRetalk: true };
  chat.mg._holdPanelForFirstDisplay();
  assert.equal(chat.mg.container.classList.contains(HELD), false);
});
