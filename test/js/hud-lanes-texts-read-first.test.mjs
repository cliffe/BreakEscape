// Sideways phone (844x390): texts, toasts and spoken lines share one small space. A phone text being read (seen)
// keeps its place: an ordinary timed info or success toast that would crowd it waits, countdown paused, and comes
// back once the text has gone. Spoken lines, warnings, errors and finished-task (brief) or feedback (immediate)
// toasts still win: the seen text steps aside for them. Texts not seen yet wait newest first, so they come back
// oldest first. A confirm popup (measureDialog) switches this off. jsdom has no layout: boxes are given by hand,
// and a toast's or text's height is data-h. HUD_LANES_FILE points it at another copy (to prove it fails on the
// old code).
// Run with: node test/js/hud-lanes-texts-read-first.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const L = await import(process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(here, '../../public/break_escape/js/ui/hud-lanes.js')).href);
const { applyLanes } = L;

function rig(vw = 844, vh = 390) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
  // As the stylesheets do: a member that has stepped aside is display: none, so it takes no room
  const gone = (el) => el.classList?.contains('hud-lane-yield');
  const heightOfData = (el) => (gone(el) ? 0 : el.dataset?.h ? Number(el.dataset.h)
    : Array.from(el.children || []).reduce((a, c) => a + heightOfData(c), 0));
  win.Element.prototype.getBoundingClientRect = function () {
    if (gone(this)) return rect(0, 0, 0, 0);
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
  add('div', 'objectives-panel', [16, 14, 200, vw > vh ? 60 : 74]);
  add('div', '', [200, vh - (vw > vh ? 90 : 114), 450, vh]).id = 'inventory-container';
  const toasts = byId('notification-container');
  const phone = byId('npc-bark-container');
  const speech = byId('npc-speech-container');
  win.MinigameFramework = { currentMinigame: null };
  const bark = (h = 60) => {
    const el = add('div', 'npc-bark npc-bark--phone', null, phone);
    el.dataset.h = String(h);
    el.yields = [];
    el._onLaneYield = (hidden) => el.yields.push(hidden);
    return el;
  };
  // A toast as notifications.js makes it: type class, _toast record; `opts` are the record's options
  const toast = (h = 150, type = 'info', { cls = '', ...rec } = {}) => {
    const el = add('div', `notification ${type} show ${cls}`.trim(), null, toasts);
    el.dataset.h = String(h);
    el.yields = [];
    el._onLaneYield = (hidden) => el.yields.push(hidden);
    el._toast = { type, shownAt: Date.now(), duration: 5000, ...rec };
    return el;
  };
  const say = (h = 60) => {
    const el = add('div', 'npc-bark npc-bark--speech', null, speech);
    el.dataset.h = String(h);
    return el;
  };
  const run = () => { applyLanes(doc, win); applyLanes(doc, win); };
  const hidden = (el) => el.classList.contains('hud-lane-yield');
  return { win, doc, add, toasts, phone, speech, bark, toast, say, run, hidden };
}

// A text on screen through a pass (seen), then a two-line info toast that cannot share the lanes with it
function seenThenToast(type = 'info', rec = {}) {
  const r = rig();
  const text = r.bark(60);
  r.run();
  assert.equal(typeof text._seenAt, 'number', 'set-up: seen');
  const t = r.toast(150, type, rec);
  r.run();
  return { r, text, t };
}

test('an ordinary info toast waits for the text being read, and comes back when the text goes', () => {
  const { r, text, t } = seenThenToast();
  assert.ok(!r.hidden(text), 'the text being read stays');
  assert.deepEqual(text.yields, []);
  assert.ok(r.hidden(t), 'the toast waits');
  assert.deepEqual(t.yields, [true], 'countdown paused');
  r.run();
  assert.deepEqual(t.yields, [true], 'no flicker on later passes');
  text.remove();
  r.run();
  assert.ok(!r.hidden(t), 'back once the text has gone');
  assert.deepEqual(t.yields, [true, false]);
});

test('a success toast waits the same; one with an action or answering a tap does not', () => {
  assert.ok(seenThenToast('success').r.hidden(seenThenToast('success').t));
  for (const rec of [{ action: { label: 'Open' } }, { answersTap: true }, { kind: 'feedback' }, { duration: 0 }]) {
    const { r, text, t } = seenThenToast('info', rec);
    assert.ok(!r.hidden(t), JSON.stringify(rec));
    assert.ok(r.hidden(text), `the text steps aside for ${JSON.stringify(rec)}`);
  }
});

test('warnings, errors, brief and immediate toasts win: the seen text steps aside (no change)', () => {
  for (const [type, cls] of [['warning', ''], ['error', ''], ['success', 'brief'], ['info', 'immediate']]) {
    const { r, text, t } = seenThenToast(type, { cls });
    assert.ok(!r.hidden(t), `${type} ${cls} shows`);
    assert.ok(r.hidden(text), `the text steps aside for ${type} ${cls}`);
    assert.deepEqual(text.yields, [true]);
  }
});

test('a spoken line wins: the seen text steps aside, and the waiting toast does not come back over it', () => {
  const { r, text, t } = seenThenToast();
  r.say(150);
  r.run();
  assert.ok(r.hidden(text), 'speech wins over the seen text');
});

test('two texts not seen yet come back oldest first', () => {
  const r = rig();
  r.toast(100);
  const older = r.bark(60);
  const newer = r.bark(60);
  r.run();
  assert.ok(!r.hidden(older), 'the older shows');
  assert.ok(r.hidden(newer), 'the newer waits');
  older.remove();
  r.run();
  assert.ok(!r.hidden(newer));
});

test('"Saved" and "On my way." that fit both show (no change)', () => {
  const r = rig();
  const text = r.bark(60);
  r.run();
  const t = r.toast(40);
  r.run();
  assert.ok(!r.hidden(text) && !r.hidden(t));
});

test('a confirm popup (measureDialog) switches the wait off: the toast is not stepped aside', () => {
  const r = rig();
  const text = r.bark(60);
  r.run();
  const ov = r.add('div', 'game-confirm-overlay', [0, 0, 844, 390]);
  r.add('button', '', [600, 300, 700, 340], ov);
  const t = r.toast(150, 'info');
  r.run();
  assert.deepEqual(t.yields, [], 'not waiting for the text');
});

test('under a panel the wait is off: the phone contact list and a conversation, each on its own', () => {
  for (const type of ['phone-chat', 'person-chat']) {
    const r = rig();
    const text = r.bark(60);
    r.run();
    r.win.MinigameFramework = { currentMinigame: { _sceneType: type } };
    const mg = r.add('div', 'minigame-container', [0, 0, 844, 390]);
    r.add('div', '', [0, 0, 844, 390], mg).dataset.minigame = type;
    const t = r.toast(150, 'info');
    r.run();
    assert.deepEqual(t.yields, [], `${type}: the toast is not stepped aside for the text`);
  }
});

test('textsToHide: unseen newest first, then seen oldest first only when allowed, keeping `keep`', () => {
  const { textsToHide } = L;
  assert.deepEqual(textsToHide({ h: [60, 60], seen: [false, false], fixed: 0, keep: 1 }, 70), [false, true]);
  assert.deepEqual(textsToHide({ h: [60, 60], seen: [true, true], keep: 1 }, 70), [true, false], 'all seen: as before');
  assert.deepEqual(textsToHide({ h: [60, 60], seen: [true, false], fixed: 100, keep: 0, seenMayHide: false }, 100), [false, true]);
  assert.deepEqual(textsToHide({ h: [60, 60], seen: [true, true], fixed: 0, extra: 30 }, 1000), [false, false]);
});
