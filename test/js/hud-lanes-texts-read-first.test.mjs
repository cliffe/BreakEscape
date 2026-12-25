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
import { readFileSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const lanesFile = process.env.HUD_LANES_FILE || join(here, '../../public/break_escape/js/ui/hud-lanes.js');
const L = await import(pathToFileURL(lanesFile).href);
const { applyLanes } = L;
// The file before this work has no seen mark: the set-up asserts on it are skipped there, so the
// "no change" tests check behaviour alone on both copies
const MARKS_SEEN = readFileSync(lanesFile, 'utf8').includes('_seenAt');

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
  if (MARKS_SEEN) assert.equal(typeof text._seenAt, 'number', 'set-up: seen');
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

// Several passes in a row (the ResizeObserver queues one per change): the answer must settle, never swap a text
// and a toast back and forth (review MAJOR 1). Texts seen at 60 px rewrap to 110 px (rotation, zoom), then one
// or two ordinary toasts arrive.
function settles(nTexts, nToasts, { grow = 110, toastH = 40 } = {}) {
  const r = rig();
  const texts = Array.from({ length: nTexts }, () => r.bark(60));
  r.run();
  for (const el of texts) el.dataset.h = String(grow);
  r.run();
  const ts = Array.from({ length: nToasts }, () => r.toast(toastH));
  const all = [...texts, ...ts];
  const states = [];
  for (let i = 0; i < 8; i++) {
    applyLanes(r.doc, r.win);
    states.push(all.map(el => (r.hidden(el) ? 'H' : 's')).join(''));
  }
  const yieldsAt4 = all.map(el => el.yields.length);
  for (let i = 0; i < 4; i++) applyLanes(r.doc, r.win);
  return { r, texts, ts, states, yieldsAt4, yieldsEnd: all.map(el => el.yields.length) };
}

test('after a rewrap, texts and ordinary toasts settle: 1, 2 and 3 texts with one and two toasts', () => {
  for (const nTexts of [1, 2, 3]) {
    for (const nToasts of [1, 2]) {
      for (const toastH of [40, 90]) {
        const { states, yieldsAt4, yieldsEnd } = settles(nTexts, nToasts, { toastH });
        const label = `${nTexts} text(s), ${nToasts} toast(s) of ${toastH}: ${states.join(' ')}`;
        assert.ok(states.slice(3).every(x => x === states[3]), `settled by the fourth pass: ${label}`);
        assert.deepEqual(yieldsEnd, yieldsAt4, `no countdown paused and resumed after that: ${label}`);
      }
    }
  }
});

test('two seen texts rewrapped, an ordinary toast arrives: the one stepped aside stays aside', () => {
  const { r, texts: [a, b], ts: [t] } = settles(2, 1);
  assert.ok(r.hidden(a), 'the older, already aside, stays aside');
  assert.ok(!r.hidden(b), 'the one being read stays');
  assert.deepEqual(a.yields, [true]);
  assert.deepEqual(b.yields, []);
  assert.ok(t.yields.length <= 1, 'the toast moves at most once');
});

test('after a spoken line ends, a toast already on screen stays; the texts that stepped aside for the line wait', () => {
  const r = rig();
  const a = r.bark(80);
  const b = r.bark(80);
  r.run();
  const sp = r.say(60);
  r.run();
  const t = r.toast(60);
  r.run();
  assert.ok(!r.hidden(t), 'set-up: the toast shows during the line');
  sp.remove();
  for (let i = 0; i < 6; i++) applyLanes(r.doc, r.win);
  assert.ok(!r.hidden(t), 'the toast on screen keeps its place');
  assert.deepEqual(t.yields, [], 'its countdown never paused');
  assert.ok(!r.hidden(a) || r.hidden(b), 'texts come back oldest first');
});

test('a text under a confirm popup is not counted as seen: it waits, and shows once the popup goes', () => {
  const r = rig();
  const ov = r.add('div', 'game-confirm-overlay', [0, 0, 844, 390]);
  r.add('button', '', [600, 300, 700, 340], ov);
  const text = r.bark(60);
  r.run();
  assert.equal(text._seenAt, undefined, 'not seen under the popup');
  assert.ok(r.hidden(text), 'waits under the popup');
  assert.deepEqual(text.yields, [true], 'countdown paused');
  ov.remove();
  r.run();
  assert.ok(!r.hidden(text), 'shows once the popup is gone');
  assert.deepEqual(text.yields, [true, false]);
  assert.equal(typeof text._seenAt, 'number');
  // Set aside for a call (class removed, hidden) counts as gone too: never stuck
  const r2 = rig();
  const ov2 = r2.add('div', 'game-confirm-overlay', [0, 0, 844, 390]);
  const text2 = r2.bark(60);
  r2.run();
  assert.ok(r2.hidden(text2));
  ov2.classList.remove('game-confirm-overlay');
  ov2.style.display = 'none';
  r2.run();
  assert.ok(!r2.hidden(text2), 'shows when the popup is set aside');
});

test('a text under the end-of-episode question waits too, while a toast shows over the question as before', () => {
  const r = rig();
  const ov = r.add('div', 'game-confirm-overlay ending-check-overlay', [0, 0, 844, 390]);
  r.add('button', '', [600, 300, 700, 340], ov);
  const text = r.bark(60);
  r.run();
  assert.equal(text._seenAt, undefined, 'not seen under the question');
  assert.ok(r.hidden(text), 'waits under the question');
  assert.deepEqual(text.yields, [true], 'countdown paused');
  const t = r.toast(60, 'info');
  r.run();
  assert.ok(!r.hidden(t), 'the toast is not held by the question');
  t.remove();
  ov.remove();
  r.run();
  assert.ok(!r.hidden(text), 'shows once the question is answered');
  assert.equal(typeof text._seenAt, 'number');
});

test('a text seen before a confirm popup opens is left as it was (no change)', () => {
  const r = rig();
  const text = r.bark(60);
  r.run();
  const ov = r.add('div', 'game-confirm-overlay', [0, 0, 844, 390]);
  r.add('button', '', [600, 300, 700, 340], ov);
  r.run();
  assert.ok(!r.hidden(text));
  assert.deepEqual(text.yields, []);
});

test('a text with no height yet is not counted as seen, so two waiting texts still come back oldest first', () => {
  const r = rig();
  const t = r.toast(110, 'info');
  r.run();
  const arrive = (h) => {
    const el = r.bark(0);   // in the page, not laid out yet
    applyLanes(r.doc, r.win);
    assert.equal(el._seenAt, undefined, 'nothing to read yet');
    el.dataset.h = String(h);
    r.run();
    return el;
  };
  const older = arrive(130);
  const newer = arrive(130);
  assert.ok(r.hidden(older) && r.hidden(newer), 'set-up: both wait for the toast');
  t.remove();
  r.run();
  assert.ok(!r.hidden(older), 'the older shows first');
  assert.ok(r.hidden(newer), 'the newer waits its turn');
  older.remove();
  r.run();
  assert.ok(!r.hidden(newer));
});
