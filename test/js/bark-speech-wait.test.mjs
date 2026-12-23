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

const CARD = 200;   // two do not fit the 390 px lane together
const heightOf = (el) => el.classList.contains('npc-bark') ? CARD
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
  const say = async (message) => { await sys._renderBark({ npcId: 'boss', npcName: 'Boss', message }); await settle(); };
  const cards = () => [...document.querySelectorAll('#npc-speech-container .npc-bark')];
  const pass = async (ms) => { t.mock.timers.tick(ms); await settle(); };
  return { sys, say, cards, pass, settle };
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
async function coveredBy(t, duration) {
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
  toasts.appendChild(toast);
  win.hudLanesRelayout();
  await r.settle();
  assert.equal(document.getElementById('npc-speech-container').classList.contains('speech-covered'), true, 'the line steps aside');
  return { r, card, toast };
}

test('sideways: a line covered by a timed toast is paused, then finishes its reading time', async (t) => {
  const { r, card, toast } = await coveredBy(t, 5000);
  assert.equal(card._autoClosePaused, true);
  await r.pass(60000);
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
