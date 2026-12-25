// Sideways phone (844x390): a phone text that stepped aside for a toast and was never on screen does not run out
// behind a panel the player opens. It waits, countdown paused, until the panel closes, however it closes (its X,
// game code ending the minigame, a panel replaced by another), and counts as seen on the first pass that shows it.
// A text already seen is left alone (as before). Wide screens: the phone's chat leaves the texts in view, so
// nothing waits for it. jsdom has no layout: boxes are given by hand, and a toast's or text's height is data-h.
// HUD_LANES_FILE points it at another copy (to prove it fails on the old code).
// Run with: node test/js/hud-lanes-texts-behind-panel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const lanesFile = process.env.HUD_LANES_FILE || join(here, '../../public/break_escape/js/ui/hud-lanes.js');
const { applyLanes } = await import(pathToFileURL(lanesFile).href);
// The file before this work has no seen mark: asserts on the mark itself are skipped there, so each test
// fails or passes on the old copy by behaviour alone
const MARKS_SEEN = readFileSync(lanesFile, 'utf8').includes('_seenAt');
const seenIs = (el, want) => { if (MARKS_SEEN) assert.equal(typeof el._seenAt === 'number', want, want ? 'seen' : 'not seen'); };

function rig(vw = 844, vh = 390) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
  const heightOfData = (el) => el.dataset?.h ? Number(el.dataset.h)
    : Array.from(el.children || []).reduce((a, c) => a + heightOfData(c), 0);
  win.Element.prototype.getBoundingClientRect = function () {
    if (this.classList.contains('hud-lane-yield')) return rect(0, 0, 0, 0);
    if (this._r) return rect(this._r[0], this._r[1], this._r[2] - this._r[0], this._r[3] - this._r[1]);
    const h = heightOfData(this);
    return h ? rect(0, 0, parseFloat(this.style.width) || 300, h) : rect(0, 0, 0, 0);
  };
  Object.defineProperty(win.Element.prototype, 'scrollHeight', { get() { return heightOfData(this); }, configurable: true });
  const doc = win.document;
  const add = (tag, cls, r, parent = doc.body) => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (r) el._r = r;
    parent.appendChild(el);
    return el;
  };
  const byId = (id) => { const el = add('div', ''); el.id = id; return el; };
  // The top bar and the dock, as in hud-lanes-under-ring.test.mjs
  add('div', 'objectives-panel', [16, 14, 200, vw > vh ? 60 : 74]);
  add('div', '', [200, vh - (vw > vh ? 90 : 114), 450, vh]).id = 'inventory-container';
  const toasts = byId('notification-container');
  const phone = byId('npc-bark-container');
  byId('npc-speech-container');
  // A minigame panel over the whole screen; phone-chat marks it as the phone's own chat
  const open = (type = 'notes') => {
    win.MinigameFramework = { currentMinigame: { _sceneType: type } };
    const mg = add('div', 'minigame-container', [0, 0, vw, vh]);
    const inner = add('div', '', [0, 0, vw, vh], mg);
    inner.dataset.minigame = type;
    return mg;
  };
  const closeByX = () => {
    win.MinigameFramework = { currentMinigame: null };
    doc.querySelectorAll('.minigame-container').forEach(el => el.remove());
  };
  const bark = (h = 60) => {
    const el = add('div', 'npc-bark npc-bark--phone', null, phone);
    el.dataset.h = String(h);
    el.yields = [];
    el._onLaneYield = (hidden) => el.yields.push(hidden);
    return el;
  };
  const toast = (h = 150, type = 'info', cls = '') => {
    const el = add('div', `notification ${type} show ${cls}`.trim(), null, toasts);
    el.dataset.h = String(h);
    el.yields = [];
    el._onLaneYield = (hidden) => el.yields.push(hidden);
    el._toast = { type, shownAt: Date.now(), duration: 5000 };
    return el;
  };
  const run = () => { applyLanes(doc, win); applyLanes(doc, win); };
  const hidden = (el) => el.classList.contains('hud-lane-yield');
  return { win, doc, add, toasts, phone, open, closeByX, bark, toast, run, hidden };
}

// A text that stepped aside for a tall toast and was never on screen
function unseenBehindToast() {
  const r = rig();
  const t = r.toast(150);
  const text = r.bark(60);
  r.run();
  assert.ok(r.hidden(text), 'set-up: the text steps aside for the toast');
  seenIs(text, false);
  return { r, t, text };
}

test('a text shown on a pass counts as seen; one stepped aside does not', () => {
  const r = rig();
  const text = r.bark(60);
  r.run();
  assert.ok(!r.hidden(text));
  seenIs(text, true);
  const u = unseenBehindToast();
  seenIs(u.text, false);
});

test('unseen, it waits behind an opened panel after the toast goes, and shows when the X closes it', () => {
  const { r, t, text } = unseenBehindToast();
  r.open('notes');
  t.remove();
  r.run();
  assert.ok(r.hidden(text), 'not let go behind the panel');
  assert.deepEqual(text.yields, [true], 'its countdown stays paused');
  assert.equal(text._sheetWait, true, 'no toast waits for it meanwhile');
  seenIs(text, false);
  r.closeByX();
  r.run();
  assert.ok(!r.hidden(text), 'shown when the panel closes');
  assert.deepEqual(text.yields, [true, false], 'and its countdown runs on');
  seenIs(text, true);
  assert.equal(text._sheetWait, false);
});

test('closed by game code (the minigame ending, its container still there): it shows', () => {
  const { r, t, text } = unseenBehindToast();
  r.open('notes');
  t.remove();
  r.run();
  assert.deepEqual(text.yields, [true]);
  r.win.MinigameFramework.currentMinigame._ending = true;
  r.run();
  assert.deepEqual(text.yields, [true, false]);
});

test('a panel replaced by another keeps it waiting; it shows at the end', () => {
  const { r, t, text } = unseenBehindToast();
  r.open('notes');
  t.remove();
  r.run();
  r.closeByX();
  r.open('pin');
  r.run();
  assert.deepEqual(text.yields, [true], 'still waiting behind the second panel');
  r.closeByX();
  r.run();
  assert.deepEqual(text.yields, [true, false]);
});

test('the toast still up when the panel opens: the text waits behind the panel all the same', () => {
  const { r, text } = unseenBehindToast();
  r.open('notes');
  r.run();
  r.run();
  assert.deepEqual(text.yields, [true]);
  assert.equal(text._sheetWait, true);
});

test('a text already seen is left as it was: no pause under a panel (no change)', () => {
  const r = rig();
  const text = r.bark(60);
  r.run();
  r.open('notes');
  r.run();
  assert.ok(!r.hidden(text));
  assert.deepEqual(text.yields, []);
});

test('the phone\'s own chat: sideways it covers the texts and an unseen one waits; on a wide screen it does not', () => {
  const r = rig();
  const t = r.toast(150);
  const text = r.bark(60);
  r.run();
  r.open('phone-chat');
  t.remove();
  r.run();
  assert.deepEqual(text.yields, [true], 'sideways: waits');
  const w = rig(1400, 1000);
  const text2 = w.bark(60);
  w.open('phone-chat');
  w.run();
  assert.ok(!w.hidden(text2), 'wide: in view beside the chat');
  assert.deepEqual(text2.yields, []);
  seenIs(text2, true);
});

test('upright and desktop with no toast: a text shows and is seen as before', () => {
  for (const [vw, vh] of [[390, 844], [1400, 1000]]) {
    const r = rig(vw, vh);
    const text = r.bark(60);
    r.run();
    assert.ok(!r.hidden(text), `${vw}x${vh}`);
    assert.deepEqual(text.yields, []);
  }
});
