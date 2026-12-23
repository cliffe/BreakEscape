// A phone held sideways (844x390): a speech card the message lane has no room for waits, unseen and
// with its countdown paused, instead of being clipped while its reading time runs (seen after a boss
// KO: the second long card was a sliver). The real bark system and lanes run against jsdom, which has
// no layout: a card's height is given by hand.
// Run with: node test/js/bark-speech-wait.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
globalThis.window = win;
globalThis.document = win.document;
globalThis.requestAnimationFrame = win.requestAnimationFrame = (f) => setTimeout(f, 0);
win.gameState = { globalVariables: {} };
win.__hudLanesDisabled = true;   // started by hand below
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = win.AudioContext = function AudioContext() { return inert(); };

let CARD = 200;   // two do not fit the 390 px lane together
const heightOf = (el) => el.style.display === 'none' ? 0
  : el.classList.contains('npc-bark') ? CARD
  : el.classList.contains('notification') ? 280
  : Array.from(el.children).reduce((a, c) => a + heightOf(c), 0);
win.Element.prototype.getBoundingClientRect = function () {
  const h = heightOf(this);
  const w = h ? 800 : 0;
  return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
};
Object.defineProperty(win.Element.prototype, 'scrollHeight', { get() { return heightOf(this); }, configurable: true });

const NPCBarkSystem = (await import('../../public/break_escape/js/systems/npc-barks.js')).default;
const { barkLifetimeMs } = await import('../../public/break_escape/js/systems/bark-lifetime.js');
const { startHudLanes } = await import('../../public/break_escape/js/ui/hud-lanes.js');

const size = (w, h) => {
  Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
};
const LINE = 'Stay where you are. I have called security and they are on their way up the stairs right now. '
  + 'You should have walked away when you had the chance. Nobody is going to believe a word you say.';

async function rig(t, w, h) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  t.mock.timers.tick(1000);   // a time of 0 would read as "never added"
  CARD = 200;
  document.body.innerHTML = '';
  size(w, h);
  win.MinigameFramework = { currentMinigame: null };
  const sys = new NPCBarkSystem({ getNPC: (id) => ({ id, displayName: id, npcType: 'person' }), getConversationHistory: () => [] });
  sys.init();
  sys.playBarkSound = () => {};
  // Lets mutation records arrive and the queued frames run
  const settle = async () => { for (let i = 0; i < 4; i++) { await Promise.resolve(); t.mock.timers.tick(1); } };
  const lanes = startHudLanes(document, win);
  t.after(() => { lanes.stop(); delete win.__hudLanes; });
  const say = async (message, extra = {}) => { await sys._renderBark({ npcId: 'boss', npcName: 'Boss', message, ...extra }); await settle(); };
  const cards = () => [...document.querySelectorAll('#npc-speech-container .npc-bark')];
  const pass = async (ms) => { t.mock.timers.tick(ms); await settle(); };
  return { sys, say, cards, pass, settle, lanes };
}

const seen = (el) => el.isConnected && !el.classList.contains('speech-waiting');

test('sideways: the second card waits, then gets its whole reading time, and both go', async (t) => {
  const r = await rig(t, 844, 390);
  await r.say(LINE);
  await r.say(`${LINE} Again.`);
  const [first, second] = r.cards();
  assert.ok(first && second, 'neither is closed early to make room');
  assert.ok(seen(first));
  assert.equal(second.classList.contains('speech-waiting'), true);
  assert.equal(second._autoClosePaused, true, 'no countdown while unseen');
  const full = barkLifetimeMs(second.querySelector('.npc-bark-text').textContent);
  await r.pass(barkLifetimeMs(first.querySelector('.npc-bark-text').textContent));
  await r.pass(300);                       // the first card's fade
  assert.equal(first.isConnected, false);
  assert.ok(seen(second), 'shown once the first has gone');
  await r.pass(full - 1000);
  assert.ok(second.isConnected && !second._removing, 'still up near the end of its reading time');
  await r.pass(1000);
  await r.pass(300);
  assert.equal(second.isConnected, false, 'and it does not stay for ever');
});

test('turned upright, a waiting card is let go', async (t) => {
  const r = await rig(t, 844, 390);
  await r.say(LINE);
  await r.say(LINE);
  const second = r.cards()[1];
  assert.equal(second.classList.contains('speech-waiting'), true);
  size(390, 844);
  win.dispatchEvent(new win.Event('resize'));
  await r.settle();
  assert.ok(seen(second));
  assert.equal(second._autoClosePaused, false);
});

test('sideways: the card ahead removed early, the waiting one shows', async (t) => {
  const r = await rig(t, 844, 390);
  await r.say(LINE);
  await r.say(LINE);
  const [first, second] = r.cards();
  r.sys.dismissBarksFrom('boss');
  assert.equal(first._removing, true);
  assert.equal(second._removing, true, 'a dismissed speaker takes its waiting card too');
  await r.pass(400);
  assert.equal(r.cards().length, 0);

  await r.say(LINE);
  await r.say(LINE);
  const [a, b] = r.cards();
  r.sys._removeBark(a);
  await r.pass(400);
  assert.ok(seen(b));
  assert.equal(b._autoClosePaused, false);
});

// #800: a line steps aside (.speech-covered) for a toast shown over it
async function coveredBy(t, duration, readMs = 0) {
  const r = await rig(t, 844, 390);
  const toasts = document.createElement('div');
  toasts.id = 'notification-container';
  document.body.appendChild(toasts);
  // Block and Punch: the lanes place a tall toast only where they know where the dock is
  const dock = document.createElement('div');
  dock.id = 'combat-buttons';
  dock.getBoundingClientRect = () => ({ left: 644, top: 292, right: 828, bottom: 374, width: 184, height: 82 });
  document.body.appendChild(dock);
  const toast = document.createElement('div');
  toast.className = 'notification immediate';   // feedback never waits for the line
  toast._toast = { duration, shownAt: 0 };
  await r.say(LINE);
  const [card] = r.cards();
  if (readMs) await r.pass(readMs);
  toasts.appendChild(toast);
  win.hudLanesRelayout();
  await r.settle();
  assert.equal(document.getElementById('npc-speech-container').classList.contains('speech-covered'), true, 'the line steps aside');
  return { r, card, toast, toasts };
}

test('sideways: a line covered by a timed toast is paused, then finishes its reading time', async (t) => {
  const { r, card, toast } = await coveredBy(t, 5000);
  assert.equal(card._autoClosePaused, true);
  await r.pass(20000);   // longer than its reading time, short of stale
  assert.ok(card.isConnected && !card._removing);
  toast.remove();
  await r.settle();
  await r.settle();
  assert.equal(card._autoClosePaused, false);
  await r.pass(barkLifetimeMs(card.querySelector('.npc-bark-text').textContent));
  await r.pass(300);
  assert.equal(card.isConnected, false);
});

test('sideways: under a toast that stays until closed the line still counts down', async (t) => {
  const { r, card } = await coveredBy(t, 0);
  assert.equal(card._autoClosePaused ?? false, false);
  await r.pass(barkLifetimeMs(card.querySelector('.npc-bark-text').textContent));
  await r.pass(300);
  assert.equal(card.isConnected, false);
});

for (const [name, w, h] of [['desktop', 1280, 720], ['portrait', 390, 844]]) {
  test(`${name}: no card is held`, async (t) => {
    const r = await rig(t, w, h);
    await r.say(LINE);
    await r.say(LINE);
    assert.equal(r.cards().filter(c => c.classList.contains('speech-waiting') || c._autoClosePaused).length, 0);
    assert.equal(document.getElementById('npc-speech-container').dataset.waits, undefined);
  });
}

// R1 M1: a queue is kept to three cards, and nothing comes out stale
const LONG = `${LINE} ${LINE}`;   // the longest reading time, 20 s
const numberOf = (card) => Number(card.querySelector('.npc-bark-text').textContent.match(/#(\d)/)[1]);

test('sideways: six lines a second apart keep three cards, and none comes out over 30 s old', async (t) => {
  const r = await rig(t, 844, 390);
  const added = {};
  const firstSeen = {};
  const look = () => {
    for (const c of r.cards()) {
      if (seen(c) && !c._removing) firstSeen[numberOf(c)] ??= Date.now() - added[numberOf(c)];
    }
  };
  for (let n = 1; n <= 6; n++) {
    added[n] = Date.now();
    await r.say(`#${n} ${LONG}`);
    look();
    assert.ok(r.cards().length <= 3, `${r.cards().length} cards after line ${n}`);
    await r.pass(1000);
  }
  assert.deepEqual(r.cards().map(numberOf), [1, 5, 6], 'the card being read stays, the oldest waiting ones go');
  for (let ms = 0; ms < 90000; ms += 500) { await r.pass(500); look(); }
  assert.deepEqual(Object.keys(firstSeen).map(Number), [1, 5], 'the last would have been over 30 s old');
  for (const [n, age] of Object.entries(firstSeen)) assert.ok(age <= 30000, `line ${n} first shown ${age} ms old`);
  assert.equal(r.cards().length, 0);
});

test('sideways: of four short cards that all fit three show and the last waits, none closed early', async (t) => {
  const r = await rig(t, 844, 390);
  CARD = 40;
  for (let n = 1; n <= 4; n++) await r.say(`#${n} ${LINE}`);
  await r.pass(400);
  assert.deepEqual(r.cards().map(numberOf), [1, 2, 3, 4]);
  assert.deepEqual(r.cards().map(seen), [true, true, true, false]);
  const life = barkLifetimeMs(r.cards()[0].querySelector('.npc-bark-text').textContent);
  await r.pass(life);
  await r.pass(300);
  assert.deepEqual(r.cards().map(numberOf), [4]);
  assert.ok(seen(r.cards()[0]));
  await r.pass(life);
  await r.pass(300);
  assert.equal(r.cards().length, 0);
});

test('sideways: the newest line is never the one closed, even with only hints before it', async (t) => {
  const r = await rig(t, 844, 390);
  CARD = 40;   // all fit
  await r.say(`#1 ${LINE}`);
  await r.say(`#2 ${LINE}`, { hintOnly: true });
  await r.say(`#3 ${LINE}`, { hintOnly: true });
  await r.say(`#4 ${LINE}`);
  await r.pass(400);
  assert.deepEqual(r.cards().map(numberOf), [1, 2, 3, 4]);
  assert.ok(!seen(r.cards()[3]));
});

test('sideways: more room, as when a toast leaves, never makes a waiting line close one being read', async (t) => {
  const r = await rig(t, 844, 390);
  CARD = 100;   // three fit
  for (let n = 1; n <= 4; n++) await r.say(`#${n} ${LINE}`);
  CARD = 40;    // now all four would
  win.dispatchEvent(new win.Event('resize'));
  await r.settle();
  await r.pass(400);
  assert.deepEqual(r.cards().map(numberOf), [1, 2, 3, 4]);
  assert.deepEqual(r.cards().map(seen), [true, true, true, false]);
});

test('sideways: with three cards on screen the newest line waits its turn, and is read', async (t) => {
  const r = await rig(t, 844, 390);
  CARD = 100;   // three fit, a fourth does not
  for (let n = 1; n <= 5; n++) await r.say(`#${n} ${LINE}`);
  await r.pass(400);
  assert.deepEqual(r.cards().map(numberOf), [1, 2, 3, 5], 'none being read is closed, nor the newest');
  const last = r.cards()[3];
  assert.ok(!seen(last) && last._autoClosePaused);
  await r.pass(barkLifetimeMs(last.querySelector('.npc-bark-text').textContent));
  await r.pass(300);
  assert.deepEqual(r.cards().map(numberOf), [5]);
  assert.ok(seen(last) && !last._autoClosePaused);
});

test('sideways: waiting hints never cost the card being read, and have a limit too', async (t) => {
  const r = await rig(t, 844, 390);
  CARD = 150;   // two fit
  await r.say(`#1 ${LINE}`);
  await r.say(`#2 ${LINE}`);
  await r.say(`#3 ${LINE}`, { hintOnly: true });
  await r.say(`#4 ${LINE}`, { hintOnly: true });
  await r.pass(400);
  assert.deepEqual(r.cards().map(numberOf), [1, 2, 3, 4]);
  await r.say(`#5 ${LINE}`, { hintOnly: true });
  await r.say(`#6 ${LINE}`, { hintOnly: true });
  await r.pass(400);
  assert.deepEqual(r.cards().map(numberOf), [1, 2, 4, 5, 6]);
});

test('sideways: past 30 s a card never seen is closed, a partly read one resumes, a hint is kept', async (t) => {
  const { r, card, toast } = await coveredBy(t, 5000, 3000);
  CARD = 40;   // all fit, so all are let go together
  await r.say(`${LINE} Never seen.`);
  await r.say(`${LINE} A hint.`, { hintOnly: true });
  const [, unseen, hint] = r.cards();
  await r.pass(31000);
  assert.ok(card.isConnected && unseen.isConnected && hint.isConnected, 'held, not yet due to be let go');
  toast.remove();
  await r.settle();
  await r.settle();
  assert.equal(unseen.isConnected, false, 'never seen and stale: closed');
  assert.ok(seen(hint) && !hint._removing, 'a hint is kept whatever its age');
  assert.equal(hint._autoClosePaused, false);
  assert.ok(card.isConnected && !card._removing, 'partly read: kept');
  assert.equal(card._autoClosePaused, false);
  const rest = barkLifetimeMs(card.querySelector('.npc-bark-text').textContent) - 3000;
  await r.pass(rest - 500);
  assert.ok(card.isConnected && !card._removing, 'the rest of its reading time');
  await r.pass(500);
  await r.pass(300);
  assert.equal(card.isConnected, false, 'and no more than the rest');
});

// R2 m2: age counts from when the line was asked for, not from when it was drawn
for (const stamp of ['_queuedAt', 'heldAt']) {
  test(`sideways: a card already 29 s old when drawn (${stamp}) is not shown after waiting`, async (t) => {
    const r = await rig(t, 844, 390);
    t.mock.timers.tick(60000);   // so that 29 s ago is still a positive time
    await r.say(LINE);
    await r.say(`${LINE} Old.`, { [stamp]: Date.now() - 29000 });
    const [first, second] = r.cards();
    assert.equal(second.classList.contains('speech-waiting'), true);
    await r.pass(barkLifetimeMs(first.querySelector('.npc-bark-text').textContent));
    await r.pass(300);
    await r.pass(300);
    assert.equal(second.isConnected, false);
  });
}

// R2 m1: the three-card limit closes ordinary lines before ones something rides on
for (const [name, extra] of [['a hint', { hintOnly: true }], ['a follow-up', { followUp: 'Try the desk.' }],
  ['applyOnShow', { applyOnShow: true }], ['a pending reaction', { dueReaction: { settled: false, settle() {} } }]]) {
  test(`sideways: the card limit keeps a waiting card with ${name}`, async (t) => {
    const r = await rig(t, 844, 390);
    await r.say(`#1 ${LINE}`);
    await r.say(`#2 ${LINE}`, extra);
    await r.say(`#3 ${LINE}`);
    await r.say(`#4 ${LINE}`);
    await r.pass(400);
    assert.deepEqual(r.cards().map(numberOf), [1, 2, 4]);
  });
}

test('sideways: a failed lane pass lets every held card go', async (t) => {
  const r = await rig(t, 844, 390);
  const toasts = document.createElement('div');
  toasts.id = 'notification-container';
  document.body.appendChild(toasts);
  await r.say(LINE);
  await r.say(LINE);
  const second = r.cards()[1];
  assert.equal(second._autoClosePaused, true);
  Object.defineProperty(toasts, 'scrollHeight', { get() { throw new Error('lane pass fault'); } });
  win.hudLanesRelayout();
  await r.settle();
  assert.ok(seen(second));
  assert.equal(second._autoClosePaused, false);
  assert.equal(document.getElementById('npc-speech-container').dataset.waits, undefined);
});

// R2 M1: the box sits on the bottom and the showing card is at its top, the waiting ones under it
for (const lines of [2, 3]) {
  test(`sideways: toasts keep off where the showing line is, with ${lines - 1} waiting`, async (t) => {
    const r = await rig(t, 844, 390);
    for (let n = 1; n <= lines; n++) await r.say(`#${n} ${LINE}`);
    assert.equal(r.cards().filter(c => c.classList.contains('speech-waiting')).length, lines - 1);
    const host = document.getElementById('npc-speech-container');
    const bottom = 390 - parseFloat(host.style.bottom);
    const boxTop = bottom - Math.min(lines * CARD, parseFloat(host.style.maxHeight));
    const box = win.__hudLanes.lanes.speech;
    assert.equal(box.top, Math.round(boxTop), 'starts where the showing card starts');
    // The stub's scrollHeight has no flex gap, so each waiting card's 8 px gap comes off too
    assert.equal(box.bottom - box.top, CARD - (lines - 1) * 8, 'and is its height only');
  });
}

// On a sideways phone the boss bar is the short layout: speech hangs from the top, so the showing card
// is at the top of its box whatever waits under it, and the toasts are held by height, not by place
test('sideways with the boss bar: the speech box hangs from the top, the showing card first', async (t) => {
  const r = await rig(t, 844, 390);
  const boss = document.createElement('div');
  boss.id = 'boss-bar';
  boss.className = 'boss-bar--on';
  document.body.appendChild(boss);
  for (let n = 1; n <= 3; n++) await r.say(`#${n} ${LINE}`);
  const host = document.getElementById('npc-speech-container');
  assert.ok(parseFloat(host.style.top) > 0);
  assert.equal(host.style.bottom, 'auto');
  assert.equal(win.__hudLanes.lanes.speech, null);
  const [first, ...rest] = r.cards();
  assert.ok(seen(first));
  for (const c of rest) assert.equal(c.classList.contains('speech-waiting'), true);
});

test('sideways: a voiced card whose voice ends while it waits still gets its reading time', async (t) => {
  const r = await rig(t, 844, 390);
  await r.say(LINE);
  await r.say(`${LINE} Again.`);
  const [first, second] = r.cards();
  const audio = new win.EventTarget();
  r.sys.ttsManagers.set('boss', { audio });
  r.sys._voicePlaying = () => true;
  assert.equal(r.sys._holdToastForVoice(second, 'boss'), true);
  audio.dispatchEvent(new win.Event('ended'));
  await r.pass(barkLifetimeMs(first.querySelector('.npc-bark-text').textContent));
  await r.pass(300);
  assert.ok(seen(second));
  await r.pass(barkLifetimeMs(second.querySelector('.npc-bark-text').textContent) - 1000);
  assert.ok(second.isConnected && !second._removing);
  await r.pass(1000);
  await r.pass(300);
  assert.equal(second.isConnected, false);
});

test('sideways: cards hidden behind a line over a minigame stay paused', async (t) => {
  const r = await rig(t, 844, 390);
  await r.say(LINE);
  await r.say(LINE);
  const hidden = r.cards();
  // What css/npc-barks.css does while the over-minigame line is up
  hidden.forEach(c => { c.style.display = 'none'; });
  await r.say('Over here.', { overMinigame: true });
  await r.pass(20000);
  for (const c of hidden) {
    assert.ok(c.isConnected && !c._removing);
    assert.equal(c._autoClosePaused, true);
  }
  assert.equal(hidden[1].classList.contains('speech-waiting'), true);
  hidden.forEach(c => { c.style.display = ''; });
  win.hudLanesRelayout();
  await r.settle();
  assert.equal(hidden[0]._autoClosePaused, false);
  assert.ok(seen(hidden[0]));
});
