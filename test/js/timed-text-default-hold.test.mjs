// The default hold for timed texts, driven through the real NPCManager, talk-busy.js, timed-text-hold.js
// and npc-barks.js (with its real release policy): a due text waits while the player is in a chat
// (no cap) or busy (120 s cap); `urgent` behaves as before; holdTimedTexts: false opts a scenario out.
// Cases are numbered as in the build plan. BE_JS_DIR points the test at another copy of the engine,
// to show which cases fail without the change.
// Run with: node test/js/timed-text-default-hold.test.mjs
import test, { after } from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = process.env.BE_JS_DIR ? resolve(process.env.BE_JS_DIR) : join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = window.requestAnimationFrame = (f) => setTimeout(f, 0);
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
// npc-barks.js pulls in the music controller, which builds an audio context on import
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const { default: NPCManager } = await import(pathToFileURL(join(js, 'systems/npc-manager.js')).href);
const { default: NPCBarkSystem } = await import(pathToFileURL(join(js, 'systems/npc-barks.js')).href);

const realNow = Date.now;
after(() => { Date.now = realNow; });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// --- what the player has open ---
function screen(sceneType, cur = {}) {
  window.currentConversationMinigameType = sceneType === 'person-chat' ? 'person-chat' : null;
  const current = sceneType ? { _sceneType: sceneType, params: {}, ...cur } : null;
  window.MinigameFramework = {
    currentMinigame: current,
    isOpen: (s) => s === sceneType,
    holdsBarks: () => !!sceneType && sceneType !== 'phone-chat'
  };
}
const chat = () => screen('person-chat');
const lock = () => screen('lockpicking');
const close = () => screen(null);
function connectedCall(npcId) {
  window.phoneRinger = { callActive: () => true, stateOf: (id) => (id === npcId ? 'connected' : 'idle'), current: () => null, queueLength: () => 0 };
}

function world({ scenario = {}, clock = { t: 1_000_000 } } = {}) {
  Date.now = () => clock.t;
  document.body.innerHTML = '';
  delete window.phoneRinger; delete window.breakEscapeSessionOverlayShowing; delete window.missionBriefPending;
  window.npcWorldBubbles = null;
  window.gameScenario = scenario;
  window.gameState = { globalVariables: {} };
  close();
  const start = clock.t;
  const barks = new NPCBarkSystem(null);
  barks.init();
  barks.playBarkSound = () => {};
  const toasts = [];
  barks._renderBark = async (p) => { toasts.push(p.message || p.text); return null; };
  const payloads = [];
  const showBark = barks.showBark.bind(barks);
  barks.showBark = (p) => { payloads.push(p); return showBark(p); };
  const mgr = new NPCManager({ on() {}, off() {}, emit() {} }, barks);
  window.npcManager = barks.npcManager = mgr;
  mgr.gameStartTime = start;
  for (const id of ['x', 'y']) mgr.registerNPC(id, { displayName: id, npcType: 'phone', phoneId: 'player_phone' });
  const run = (seconds) => { for (let i = 0; i < seconds; i++) { clock.t += 1000; mgr._checkTimedMessages(); } };
  const rows = (id = 'x') => mgr.getConversationHistory(id).map((m) => m.text);
  // delaySeconds counts from now
  const send = (text, delaySeconds, extra = {}, npcId = 'x', config = {}) => {
    mgr._handleEventMapping(npcId, `ev:${text}`, {
      handlerIndex: 0, ...config, sendTimedMessage: { message: text, delay: delaySeconds * 1000, ...extra }
    }, {});
  };
  const message = (text) => mgr.timedMessages.find((m) => m.text === text);
  // The player closes the screen and the bark system releases what it held
  const closeAndDrain = async () => { close(); await barks.drainDeferredBarks(); await wait(10); };
  return { mgr, barks, toasts, payloads, run, rows, send, message, clock, closeAndDrain };
}
/** A new page over the same clock: export, then restore into a fresh manager. */
function reload(w, scenario = {}) {
  const saved = JSON.parse(JSON.stringify(w.mgr.exportTimedMessages()));
  const b = world({ scenario, clock: w.clock });
  b.mgr.restoreTimedMessages(saved);
  return { ...b, saved };
}
/** Run `fn` with timers cut short, so the release's real 4.5 s gaps between barks do not slow the test. */
async function quickTimers(fn) {
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...a) => real(f, Math.min(ms || 0, 2), ...a);
  try { return await fn(); } finally { globalThis.setTimeout = real; }
}

test('1: a due text waits while a person-chat is open, past 120 s too', () => {
  const w = world();
  chat();
  w.send('A', 1);
  w.run(300);
  assert.deepEqual(w.rows(), []);
  close();
  w.run(4);
  assert.deepEqual(w.rows(), ['A']);
});

test('2: a lock holds a text until 120 s past due; maxWaitMs counts only with waitUntilIdle', () => {
  const w = world();
  lock();
  w.send('default', 1);
  w.send('short', 1, { waitUntilIdle: true, maxWaitMs: 30000 }, 'y');
  w.send('ignored', 1, { maxWaitMs: 30000 });
  w.run(30);
  assert.deepEqual([...w.rows(), ...w.rows('y')], []);
  w.run(2);
  assert.deepEqual(w.rows('y'), ['short']);
  w.run(87);   // 119 s: just short of 120 s past due
  assert.deepEqual(w.rows(), []);
  w.run(10);   // the second goes one text gap after the first
  assert.deepEqual(w.rows(), ['default', 'ignored']);
});

test('2a: a text released by the cap under a lock is toasted once when the lock closes', async () => {
  const w = world();
  lock();
  w.send('capped', 1);
  w.run(122);
  assert.deepEqual(w.rows(), ['capped']);
  assert.equal(w.payloads[0].heldPastCap, true);
  assert.deepEqual(w.toasts, [], 'deferred while the lock is open');
  w.clock.t += 20000;   // the lock stays open well over the 8 s age limit
  // three newer barks of other phone contacts, each with a thread copy: the cap rule drops the oldest beyond three
  for (const id of ['p', 'q', 'r']) {
    w.mgr.registerNPC(id, { displayName: id, npcType: 'phone', phoneId: 'player_phone' });
    w.mgr.addMessage(id, 'npc', `bark ${id}`);
    w.barks.showBark({ npcId: id, npcName: id, message: `bark ${id}`, channel: 'phone' });
  }
  await quickTimers(() => w.closeAndDrain());
  assert.deepEqual(w.toasts.filter((t) => t === 'capped'), ['capped']);
  await quickTimers(() => w.closeAndDrain());
  assert.equal(w.toasts.filter((t) => t === 'capped').length, 1);
  assert.deepEqual(w.rows(), ['capped'], 'one row');
});

test('2a: held under a lock, reloaded, then capped: delivered once; a further reload does not resend it', async () => {
  const a = world();
  lock();
  a.send('capped', 1);
  a.run(60);
  const b = reload(a);
  assert.equal(b.saved.pending[0].remainingMs, 0);
  lock();
  b.run(119);
  assert.deepEqual(b.rows(), [], 'the cap counts again from the restored due time');
  b.run(3);
  assert.deepEqual(b.rows(), ['capped']);
  assert.equal(b.payloads[0].heldPastCap, true);
  b.clock.t += 20000;
  await b.closeAndDrain();
  assert.deepEqual(b.toasts, ['capped']);
  const c = reload(b);
  assert.deepEqual(c.saved.pending, []);
  c.run(200);
  assert.deepEqual(c.payloads, []);
});

test('3: release waits 1.5 s of idle after a busy spell, and for a queued scripted scene', () => {
  const w = world();
  chat();
  w.send('A', 1);
  w.run(5);
  close();
  w.run(2);   // first idle tick, then 1 s of idle
  assert.deepEqual(w.rows(), []);
  w.run(1);
  assert.deepEqual(w.rows(), ['A']);

  const q = world();
  chat();
  q.send('B', 1);
  q.run(5);
  close();
  q.mgr._scriptedCallQueue.push({ npcId: 'y' });
  q.run(10);
  assert.deepEqual(q.rows(), []);
  q.mgr._scriptedCallQueue.length = 0;
  q.run(1);
  assert.deepEqual(q.rows(), ['B']);
});

test('3: a never-busy game delivers on the first due tick', () => {
  const w = world();
  w.send('A', 1);
  w.run(1);
  assert.deepEqual(w.rows(), ['A']);
});

test('3: a scripted queue that never drains releases at 120 s past due', () => {
  const w = world();
  w.mgr._scriptedCallQueue.push({ npcId: 'y' });
  w.send('A', 1);
  w.run(120);
  assert.deepEqual(w.rows(), []);
  w.run(2);
  assert.deepEqual(w.rows(), ['A']);
});

for (const [name, flag] of [['4: urgent', { urgent: true }], ['5: deliverWhileTalking', { deliverWhileTalking: true }]]) {
  test(`${name} writes its row on time in a chat, a lock and its own contact's call`, async () => {
    const w = world();
    let badges = 0;
    window.updatePhoneBadge = () => { badges++; };
    chat();
    w.send('in chat', 1, flag);
    w.run(1);
    assert.deepEqual(w.rows(), ['in chat']);
    assert.equal(badges, 1);
    assert.equal(w.barks.deferredBarkQueue.length, 1, 'toast deferred over the chat');
    assert.deepEqual(w.toasts, []);
    w.clock.t += 9000;
    await w.closeAndDrain();
    assert.deepEqual(w.toasts, [], 'dropped as too old, as before');

    lock();
    w.send('at lock', 1, flag);
    w.run(5);
    assert.deepEqual(w.rows(), ['in chat', 'at lock']);
    close();
    connectedCall('x');
    w.send('in call', 1, flag);
    w.run(5);
    assert.deepEqual(w.rows(), ['in chat', 'at lock', 'in call']);
    delete window.updatePhoneBadge;
  });
}

test('6: an urgent text puts its contact\'s earlier held texts in the thread first, and no one else\'s', () => {
  const w = world();
  chat();
  w.send('first', 2);
  w.send('second', 3);
  w.send('other', 2, {}, 'y');
  w.send('stale', 2, { skipIfGlobal: 'done' });
  w.send('knot', 4, { targetKnot: 'elsewhere' });
  w.send('jammed', 2, {}, 'x', { holdWhileGlobal: 'jam' });
  w.mgr.scheduleTimedMessage({ id: 'ghost', npcId: 'z_unregistered', text: 'ghost', triggerTime: 2000 });
  w.send('urgent', 6, { urgent: true });
  window.gameState.globalVariables.done = true;
  window.gameState.globalVariables.jam = true;
  w.run(5);
  assert.deepEqual(w.rows(), []);
  w.run(1);
  assert.deepEqual(w.rows(), ['first', 'second', 'knot', 'urgent']);
  assert.deepEqual(w.rows('y'), []);
  assert.deepEqual(w.payloads.map((p) => p.message), ['knot', 'urgent'], 'a toast only where it is the way into a knot');
  assert.equal(w.message('stale').delivered, true);
  assert.deepEqual(w.mgr.exportTimedMessages().pending.map((p) => p.text).sort(), ['ghost', 'jammed', 'other']);
});

test('6: a text held for its contact\'s connected call is pulled by that contact\'s urgent text', () => {
  const w = world();
  connectedCall('x');
  w.send('held for call', 1);
  w.run(5);
  assert.deepEqual(w.rows(), []);
  w.send('urgent', 1, { urgent: true });
  w.run(2);
  assert.deepEqual(w.rows(), ['held for call', 'urgent']);
});

test('7: held texts release in trigger order, one per text gap', () => {
  const w = world();
  chat();
  w.send('c', 3);
  w.send('a', 1);
  w.send('b', 2);
  w.run(10);
  close();
  const at = [];
  for (let s = 0; s < 20; s++) { w.run(1); while (at.length < w.rows().length) at.push(s); }
  assert.deepEqual(w.rows(), ['a', 'b', 'c']);
  assert.ok(at[1] - at[0] >= 4 && at[2] - at[1] >= 4, `released at ${at}`);
});

test('8: a text made stale during the hold drops without taking a pacing slot', () => {
  const w = world();
  chat();
  w.send('stale', 1, { skipIfGlobal: 'done' });
  w.send('next', 2);
  w.run(5);
  window.gameState.globalVariables.done = true;
  close();
  w.run(3);
  assert.deepEqual(w.rows(), ['next']);
});

test('9: holdTimedTexts: false delivers on time mid-chat and mid-lock, and flags nothing', () => {
  const w = world({ scenario: { holdTimedTexts: false } });
  chat();
  w.send('mid-chat', 1);
  w.run(1);
  assert.deepEqual(w.rows(), ['mid-chat']);
  lock();
  w.send('waits', 1, { waitUntilIdle: true, maxWaitMs: 10000 });
  w.run(9);
  assert.deepEqual(w.rows(), ['mid-chat']);
  w.run(3);
  assert.deepEqual(w.rows(), ['mid-chat', 'waits']);
  assert.equal(w.payloads.some((p) => p.heldPastCap), false);
});

test('9: holdTimedTexts: false keeps holdTimedTextsWhileTalking and does not flush', () => {
  const w = world({ scenario: { holdTimedTexts: false, holdTimedTextsWhileTalking: true } });
  chat();
  w.send('held', 1);
  w.send('exempt', 2, { urgent: true });
  w.run(200);
  assert.deepEqual(w.rows(), ['exempt']);
  close();
  w.run(1);   // no settle
  assert.deepEqual(w.rows(), ['exempt', 'held']);
});

test('10: a held text survives a reload, is held again and delivered once; urgent stays urgent', () => {
  const a = world();
  chat();
  a.send('held', 1);
  a.send('later', 100, { urgent: true }, 'y');
  a.run(10);
  const b = reload(a);
  assert.equal(b.saved.pending.find((p) => p.text === 'held').remainingMs, 0);
  chat();
  b.run(50);
  assert.deepEqual(b.rows(), []);
  b.run(50);
  assert.deepEqual(b.rows('y'), ['later'], 'urgent goes mid-chat after the reload');
  close();
  b.run(10);
  assert.deepEqual(b.rows(), ['held']);
  assert.equal(b.payloads.filter((p) => p.message === 'held').length, 1);
});

test('11: a holdWhileGlobal text released while a chat is open waits for the chat', () => {
  const w = world();
  w.send('jammed', 1, {}, 'x', { holdWhileGlobal: 'jam' });
  window.gameState.globalVariables.jam = true;
  w.run(5);
  chat();
  window.gameState.globalVariables.jam = false;
  w.run(200);
  assert.deepEqual(w.rows(), []);
  close();
  w.run(5);
  assert.deepEqual(w.rows(), ['jammed']);
});

test('11: a holdWhileGlobal text released by the cap under a lock keeps its toast', () => {
  const w = world();
  w.send('jammed', 1, {}, 'x', { holdWhileGlobal: 'jam' });
  window.gameState.globalVariables.jam = true;
  w.run(130);
  lock();
  window.gameState.globalVariables.jam = false;
  w.run(120);   // the cap counts from when the lock first held it, not from its due time
  assert.deepEqual(w.rows(), []);
  w.run(3);
  assert.deepEqual(w.rows(), ['jammed']);
  assert.equal(w.payloads[0].heldPastCap, true);
});

test('12: an idle phone does not hold; an exchange in progress does', () => {
  const w = world();
  const phone = (view) => screen('phone-chat', { ui: { getCurrentView: () => view }, _handlingChoice: true });
  phone('contacts');
  w.send('idle', 1);
  w.run(1);
  assert.deepEqual(w.rows(), ['idle']);
  phone('conversation');
  w.send('busy', 1);
  w.run(200);
  assert.deepEqual(w.rows(), ['idle']);
  close();
  w.run(5);
  assert.deepEqual(w.rows(), ['idle', 'busy']);
});

test('13: another contact\'s text waits out a connected call, with no cap, then lands once', async () => {
  const w = world();
  connectedCall('x');
  screen('phone-chat', { ui: { getCurrentView: () => 'conversation' } });   // a call between lines, at rest
  w.send('from y', 1, {}, 'y');
  w.run(300);
  assert.deepEqual(w.rows('y'), []);
  w.send('urgent y', 1, { urgent: true }, 'y');
  w.run(1);
  assert.deepEqual(w.rows('y'), ['from y', 'urgent y'], 'urgent lands on time, the earlier one above it');
  w.send('after', 1, {}, 'y');
  w.run(150);
  assert.equal(w.rows('y').length, 2);
  delete window.phoneRinger;
  close();
  w.run(5);
  assert.deepEqual(w.rows('y'), ['from y', 'urgent y', 'after']);
  await quickTimers(() => w.closeAndDrain());
  assert.equal(w.toasts.filter((t) => t === 'after').length, 1);
});

test('14: the Resume overlay and the Mission Brief notes hold with no cap', () => {
  for (const [on, off] of [
    [() => { window.breakEscapeSessionOverlayShowing = true; }, () => { window.breakEscapeSessionOverlayShowing = false; }],
    [() => screen('notes'), close]
  ]) {
    const w = world();
    on();
    w.send('A', 1);
    w.run(300);
    assert.deepEqual(w.rows(), []);
    off();
    w.run(4);
    assert.deepEqual(w.rows(), ['A']);
  }
});

test('14: a Mission Brief about to open holds up to 120 s, and the settle follows it', () => {
  const w = world();
  window.missionBriefPending = true;
  w.send('A', 1);
  w.run(30);
  assert.deepEqual(w.rows(), []);
  window.missionBriefPending = false;
  w.run(2);
  assert.deepEqual(w.rows(), []);
  w.run(1);
  assert.deepEqual(w.rows(), ['A']);
  window.missionBriefPending = true;
  w.send('B', 1);
  w.run(120);
  assert.equal(w.rows().length, 1);
  w.run(2);
  assert.deepEqual(w.rows(), ['A', 'B']);
});

// --- a phone open on one contact's thread, at rest on its choices ---
function threadOn(npcId, { phone: over = {}, ui: uiOver = {}, story = {} } = {}) {
  const drawn = [];
  screen('phone-chat', {
    currentNPCId: npcId,
    conversation: { engine: { story: { canContinue: false, ...story } } },
    ui: { getCurrentView: () => 'conversation', _choicesUp: () => true, isTypewriting: () => false,
      addMessage: (type, text) => { drawn.push(text); }, ...uiOver },
    ...over
  });
  return drawn;
}

test('R1 M1: the thread on screen at rest takes its contact\'s text on the first due tick, drawn and unheld; others wait', () => {
  const w = world();
  const drawn = threadOn('x');
  w.send('for x', 1);
  w.send('for y', 1, {}, 'y');
  w.run(1);
  assert.deepEqual(w.rows(), ['for x']);
  assert.deepEqual(drawn, ['for x']);
  assert.deepEqual(w.toasts, []);
  w.run(300);
  assert.deepEqual(w.rows('y'), []);
});

test('R1 M1: it goes at once after a chat, with no settle, and a waitUntilIdle text goes too', () => {
  const w = world();
  chat();
  w.send('A', 1);
  w.run(5);
  threadOn('x');
  w.run(1);
  assert.deepEqual(w.rows(), ['A']);
  w.send('idle', 6, { waitUntilIdle: true });
  w.run(6);
  assert.deepEqual(w.rows(), ['A', 'idle']);
});

for (const [name, opts, extra] of [
  ['a line typing', { ui: { isTypewriting: () => true } }],
  ['a choice in flight', { phone: { _handlingChoice: true } }],
  ['an ending question', { phone: { _endingAsking: true } }],
  ['lines still to read', { story: { canContinue: true } }],
  ['queued messages', { phone: { _pendingNpcMessages: ['next'] } }],
  ['the call screen', { ui: { isCallMode: true } }],
  ['a voiced line playing', { ui: { _clipPlaying: true } }],
  ['a voiced call clip', { phone: { _callVoice: { active: true } } }],
  ['a phone opened from a chat', { phone: { params: { returnTo: { sceneType: 'person-chat' } } } }],
  ['a connected call', {}, () => connectedCall('x')],
  ['the Resume overlay', {}, () => { window.breakEscapeSessionOverlayShowing = true; }]
]) {
  test(`R1 M1: ${name} still holds the thread contact's text`, () => {
    const w = world();
    threadOn('x', opts);
    extra?.();
    w.send('A', 1);
    w.run(200);
    assert.deepEqual(w.rows(), []);
  });
}

test('R1 M1: a modal over the thread holds up to the cap', () => {
  const w = world();
  threadOn('x');
  window.openModalCount = () => 1;
  w.send('A', 1);
  w.run(100);
  assert.deepEqual(w.rows(), []);
  w.run(22);
  assert.deepEqual(w.rows(), ['A']);
  delete window.openModalCount;
});

test('R1 M1: two texts for the thread on screen keep the text gap', () => {
  const w = world();
  threadOn('x');
  w.send('one', 1);
  w.send('two', 1);
  w.run(1);
  assert.deepEqual(w.rows(), ['one']);
  w.run(4);
  assert.deepEqual(w.rows(), ['one']);
  w.run(1);
  assert.deepEqual(w.rows(), ['one', 'two']);
});

test('R1 m1: after a long chat the text still waits out the settle', () => {
  const w = world();
  chat();
  w.send('A', 1);
  w.run(200);
  close();
  w.run(2);   // first idle tick, then 1 s of idle
  assert.deepEqual(w.rows(), []);
  w.run(1);
  assert.deepEqual(w.rows(), ['A']);
});

test('R1 m1: time held by a global does not use up the busy cap', () => {
  const w = world();
  w.send('A', 1, {}, 'x', { holdWhileGlobal: 'jam' });
  window.gameState.globalVariables.jam = true;
  lock();
  w.run(200);
  window.gameState.globalVariables.jam = false;
  w.run(120);
  assert.deepEqual(w.rows(), [], 'held under the lock');
  w.run(3);
  assert.deepEqual(w.rows(), ['A']);
});

test('R1 m1: a scripted queue that never drains still releases after a chat', () => {
  const w = world();
  chat();
  w.send('A', 1);
  w.run(200);
  close();
  w.mgr._scriptedCallQueue.push({ npcId: 'y' });
  w.run(120);
  assert.deepEqual(w.rows(), []);
  w.run(2);
  assert.deepEqual(w.rows(), ['A']);
});

test('R1 m4: a waitUntilIdle text with maxWaitMs waits out a longer chat, then the settle', () => {
  const w = world();
  chat();
  w.send('A', 1, { waitUntilIdle: true, maxWaitMs: 30000 });
  w.run(60);
  assert.deepEqual(w.rows(), []);
  close();
  w.run(2);
  assert.deepEqual(w.rows(), []);
  w.run(1);
  assert.deepEqual(w.rows(), ['A']);
});

test('R1 m4: holdTimedTextsWhileTalking changes nothing while the default hold is on', () => {
  const [plain, keyed] = [{}, { holdTimedTextsWhileTalking: true }].map((scenario) => {
    const w = world({ scenario });
    const seen = [];
    const step = (n) => { w.run(n); seen.push(w.rows().join()); };
    chat(); w.send('A', 1); step(200);
    close(); step(2); step(1);
    lock(); w.send('B', 1); step(100); step(25);
    return seen;
  });
  assert.deepEqual(keyed, plain);
  assert.deepEqual(plain, ['', '', 'A', 'A', 'A,B']);
});

test('R1 m5: an urgent text in the settle flushes its contact\'s held text with a toast', () => {
  const w = world();
  chat();
  w.send('pointer', 1);
  w.run(5);
  close();
  w.send('urgent', 1, { urgent: true });
  w.run(1);
  assert.deepEqual(w.rows(), ['pointer', 'urgent']);
  assert.deepEqual(w.payloads.map((p) => p.message), ['pointer', 'urgent']);
});
