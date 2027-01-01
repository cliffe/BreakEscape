// pi1 fight view review R1 (F5, F6, F10): on a short phone held sideways, a toast that shown alone would
// run down into the speech line (or the caption) waits, its countdown paused, until the line ends or the
// hold has lasted SPEECH_HOLD_MAX_MS. The cap is for the whole hold: a second line straight after the
// first does not start it again, and a toast shown after waiting is not hidden by the next line. Feedback
// toasts (immediate) never wait. In a fight the newest alone first tries the mirrored right column.
// Upright phones and wide screens keep the placing origin/main has: no hold, the toast cut at the lane share.
// jsdom has no layout: boxes are given by hand. A toast's height is area / width plus a 40 px frame and
// button row; the speech line is two lines, 56 px; containers are where their inline styles say.
// Date.now and the window's timers are stubbed, so no test waits in real time.
// HUD_LANES_FILE points the tests at another copy of hud-lanes.js (used to prove they fail on the old code).
// Run with: node test/js/toast-speech-hold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const file = process.env.HUD_LANES_FILE || join(here, '../../public/break_escape/js/ui/hud-lanes.js');
const lanes = await import(pathToFileURL(file).href);
const { applyLanes } = lanes;
const CAP = lanes.SPEECH_HOLD_MAX_MS ?? 6000;

const SPEECH_H = 56;
const px = (v) => parseFloat(v);
const realNow = Date.now;
let now = 0;
Date.now = () => now;

// Pill at 16, two menu buttons (menuLeft = vw - 144, bottom 74), Block/Punch at the bottom right
// (dock top vh - 98), the item tray at the bottom left. The same rig as hud-fight-column.test.mjs.
function rig(vw, vh, { fight = false } = {}) {
  now = 100000;
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const timers = { set: [], cleared: [], relayouts: 0 };
  win.setTimeout = (fn, ms) => { timers.set.push({ fn, ms }); return timers.set.length; };
  win.clearTimeout = (id) => { timers.cleared.push(id); };
  win.hudLanesRelayout = () => { timers.relayouts++; };
  const doc = win.document;
  const container = doc.createElement('div');
  container.id = 'notification-container';
  const speech = doc.createElement('div');
  speech.id = 'npc-speech-container';
  const speechH = () => Number(speech.dataset.h) || SPEECH_H;
  const toastH = (t, w) => Math.ceil(Number(t.dataset.a) / w) + 40;
  const shownToasts = () => Array.from(container.querySelectorAll('.notification'))
    .filter(t => !t.classList.contains('hud-lane-yield'));
  const contW = () => px(container.style.width) || vw - 32;
  win.Element.prototype.getBoundingClientRect = function () {
    const box = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
    if (this._r) return box(...(typeof this._r === 'function' ? this._r() : this._r));
    if (this === container) {
      const h = shownToasts().reduce((a, t) => a + toastH(t, contW()), 0);
      if (!h) return box(0, 0, 0, 0);
      const mh = container.style.maxHeight && container.style.maxHeight !== 'none' ? px(container.style.maxHeight) : Infinity;
      const top = px(container.style.top) || 0;
      const left = px(container.style.left) || 0;
      return box(left, top, left + contW(), top + Math.min(h, mh));
    }
    if (this === speech) {
      if (!speech.dataset.on) return box(0, 0, 0, 0);
      const mh = speech.style.maxHeight ? px(speech.style.maxHeight) : Infinity;
      const bottom = vh - (px(speech.style.bottom) || 0);
      const left = px(speech.style.left) || 0;
      return box(left, bottom - Math.min(speechH(), mh), left + (px(speech.style.width) || vw - 32), bottom);
    }
    if (this.classList?.contains('notification')) {
      const w = px(this.style.width) || contW();
      return box(0, 0, w, toastH(this, w));
    }
    return box(0, 0, 0, 0);
  };
  Object.defineProperty(container, 'scrollHeight', { configurable: true,
    get: () => shownToasts().reduce((a, t) => a + toastH(t, contW()), 0) });
  Object.defineProperty(speech, 'scrollHeight', { configurable: true, get: () => (speech.dataset.on ? speechH() : 0) });
  const add = (id, cls, r) => { const e = doc.createElement('div'); if (id) e.id = id; if (cls) e.className = cls; e._r = r; doc.body.appendChild(e); return e; };
  add(null, 'objectives-panel collapsed', [16, 16, Math.min(496, vw - 152), 68]);
  add('toggle-buttons-container', '', [vw - 144, 16, vw - 16, 74]);
  add('combat-buttons', '', [vw - 200, vh - 98, vw - 16, vh - 16]);
  add('inventory-container', '', [16, vh - 80, 300, vh - 8]);
  doc.body.append(container, speech);
  if (fight) doc.body.classList.add('hud-fight');
  let clock = 1000;
  const pauses = new Map();
  const toast = (area, cls = '') => {
    const el = doc.createElement('div');
    el.className = `notification info show ${cls}`.trim();
    el.dataset.a = String(area);
    el._toast = { type: 'info', shownAt: clock++, duration: 5000 };
    pauses.set(el, []);
    el._onLaneYield = (hide) => pauses.get(el).push(hide);
    container.appendChild(el);
    return el;
  };
  const say = (on = true, h = SPEECH_H) => { if (on) { speech.dataset.on = '1'; speech.dataset.h = String(h); } else delete speech.dataset.on; };
  // A clue card h tall at the top of the notify lane (where the lanes put the layer)
  const card = (h) => {
    const layer = doc.createElement('div'); layer.id = 'clue-popup-layer';
    const c = doc.createElement('div'); c.className = 'clue-popup';
    Object.defineProperty(c, 'offsetHeight', { configurable: true, get: () => h });
    c._r = () => { const top = px(layer.style.top) || 82; const left = px(layer.style.left) || 16; return [left, top, left + (px(layer.style.width) || vw - 32), top + h]; };
    layer.append(c); doc.body.append(layer);
    return c;
  };
  const run = (n = 4) => { for (let i = 0; i < n; i++) applyLanes(doc, win); };
  const held = (t) => t.classList.contains('toast-short-held');
  return { win, doc, container, speech, toast, say, card, run, held, pauses, timers };
}

const rect = (el) => el.getBoundingClientRect();
const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// 568x320 in a fight: a long toast that neither column can take beside the speech line
test('F5: in a fight the hold ends after SPEECH_HOLD_MAX_MS while the line stays; one timer, cleared at the end', () => {
  assert.equal(lanes.SPEECH_HOLD_MAX_MS, 6000);
  const r = rig(568, 320, { fight: true });
  r.say();
  const t = r.toast(30000);
  r.run();
  assert.equal(r.held(t), true, 'waits for the line');
  assert.deepEqual(r.pauses.get(t), [true], 'countdown paused once');
  assert.equal(r.timers.set.length, 1, 'one relayout timer for the hold');
  assert.ok(r.timers.set[0].ms >= CAP && r.timers.set[0].ms <= CAP + 50, `fires at the cap: ${r.timers.set[0].ms}`);
  now += CAP - 100;
  r.run();
  assert.equal(r.held(t), true, 'still waiting just before the cap');
  assert.equal(r.timers.set.length, 1, 'no new timer on later passes');
  now += 100;
  r.timers.set[0].fn();
  assert.equal(r.timers.relayouts, 1, 'the timer asks the lanes to place again');
  r.run();
  assert.equal(r.held(t), false, 'shown at the cap, the line still up');
  assert.deepEqual(r.pauses.get(t), [true, false], 'its countdown runs again: not lost unseen');
  assert.ok(rect(r.container).height > 0, 'the toast shows');
  assert.deepEqual(r.timers.cleared, [1], 'the hold\'s timer is cleared when it ends');
  r.run();
  assert.equal(r.held(t), false, 'not held again while the same line plays');
  r.win.close();
});

test('a toast shown over the line at the cap: the line steps aside, and is back when the toast goes', () => {
  const r = rig(568, 320, { fight: true });
  const covered = () => r.speech.classList.contains('speech-covered');
  r.say();
  const t = r.toast(30000);
  r.run();
  assert.equal(covered(), false, 'the toast waits: the line shows');
  now += CAP;
  r.run();
  assert.equal(r.held(t), false, 'shown at the cap');
  assert.equal(covered(), true, 'never two boxes one on the other');
  r.run();
  assert.equal(covered(), true, 'steady on later passes');
  t.remove();
  r.run();
  assert.equal(covered(), false, 'the line is back');
  r.win.close();
});

test('a toast clear of the line leaves it alone (right column in a fight, or no short sideways phone)', () => {
  for (const [vw, vh, area] of [[844, 390, 9000], [390, 844, 30000], [1280, 720, 30000]]) {
    const r = rig(vw, vh, { fight: true });
    r.say();
    r.toast(area);
    r.run();
    now += CAP;
    r.run();
    assert.equal(r.speech.classList.contains('speech-covered'), false, `${vw}x${vh}`);
    r.win.close();
  }
});

test('F5: back-to-back speech lines do not restart the cap', () => {
  const r = rig(568, 320, { fight: true });
  r.say();
  const t = r.toast(30000);
  r.run();
  assert.equal(r.held(t), true);
  now += 3000;
  r.speech.textContent = 'a second line';   // the next line, the container never empties
  r.run();
  assert.equal(r.held(t), true);
  now += CAP - 3000;
  r.run();
  assert.equal(r.held(t), false, 'shown 6 s after the hold began, not 6 s after the second line');
  assert.equal(r.timers.set.length, 1, 'one timer for the whole hold');
  r.win.close();
});

test('F5: a gap between lines shows the toast, and the next line does not hide it again', () => {
  const r = rig(568, 320, { fight: true });
  r.say();
  const t = r.toast(30000);
  r.run();
  assert.equal(r.held(t), true);
  now += 1500;
  r.say(false);
  r.run();
  assert.equal(r.held(t), false, 'the line ended: shown');
  assert.deepEqual(r.timers.cleared, [1], 'the timer goes with the hold');
  now += 200;
  r.say();
  r.run();
  assert.equal(r.held(t), false, 'the next line does not hide it again');
  assert.deepEqual(r.pauses.get(t), [true, false]);
  assert.equal(r.timers.set.length, 1, 'no second hold');
  r.win.close();
});

test('F5: an immediate toast never waits for the speech line', () => {
  const r = rig(568, 320, { fight: true });
  r.say();
  const t = r.toast(30000, 'immediate');
  r.run();
  assert.equal(r.held(t), false, 'shown at once');
  assert.deepEqual(r.pauses.get(t), [], 'never paused');
  assert.equal(r.timers.set.length, 0, 'no hold, no timer');
  r.win.close();
});

test('F6: an older toast and a new one: the newest alone goes to the mirrored right column, the older waits', () => {
  const r = rig(844, 390, { fight: true });
  r.say();
  const older = r.toast(20000);   // 109 tall at 294
  const newer = r.toast(34000);   // 156 tall: reaches the line in the left column, fits the right one alone
  r.run();
  assert.equal(r.held(newer), false, 'the newest shows');
  assert.equal(r.held(older), true, 'the older waits');
  assert.equal(r.container.style.left, '534px', 'in the mirrored column');
  assert.equal(r.container.style.width, '294px');
  const tb = rect(r.container);
  assert.equal(hit(tb, rect(r.speech)), false, 'clear of the speech line');
  assert.equal(hit(tb, lanes.fightBox({ vw: 844, vh: 390, column: 294 })), false, 'clear of the fighters');
  assert.ok(tb.bottom <= 390 - 98 - 8, 'above Block and Punch');
  r.win.close();
});

// 844x390, no fight: a 150 px toast in a 128 px lane share, the speech line starting at 220
const LONG = (150 - 40) * 812;
test('F10: sideways and short, no fight: a whole toast that would reach the speech line waits, then shows whole', () => {
  const r = rig(844, 390);
  r.say();
  const t = r.toast(LONG);
  r.run();
  const sp = rect(r.speech);
  assert.equal(r.held(t), true, 'waits rather than covering the line');
  assert.deepEqual(r.pauses.get(t), [true]);
  r.say(false);
  r.run();
  assert.equal(r.held(t), false, 'shown when the line ends');
  assert.equal(rect(r.container).height, 150, 'whole, not cut mid-line');
  assert.deepEqual(r.pauses.get(t), [true, false]);
  // A second toast and a line that runs on: shown whole at the cap
  const u = r.toast(LONG);
  r.say();
  r.run();
  assert.equal(r.held(u), true);
  now += CAP;
  r.run();
  assert.equal(r.held(u), false, 'shown at the cap');
  assert.equal(r.container.style.maxHeight, 'none', 'whole');
  assert.ok(sp.top > 0);
  r.win.close();
});

// The caption steps aside for a toast over the lanes' budget (laneYields), so it is rarely the one waited for
test('F10: sideways and short, no fight: an immediate toast does not wait for the speech line', () => {
  const r = rig(844, 390);
  r.say();
  const i = r.toast(LONG, 'immediate');
  r.run();
  assert.equal(r.held(i), false, 'shown at once');
  assert.deepEqual(r.pauses.get(i), []);
  assert.equal(r.timers.set.length, 0, 'no hold, no timer');
  r.win.close();
});

// What origin/main does on these screens: the block stays in the lane, cut at the lane's share,
// nothing held, no timer (checked against git show origin/main:public/break_escape/js/ui/hud-lanes.js)
// (the stage 1 "whole" placing is for the short sideways phone only). Each toast is taller than the share.
// On the wide screen the speech line is at the top centre now (hud-speech-top.test.mjs), so it is not in
// the message lane's sum and the toast's share is larger.
for (const [vw, vh, h, w, want] of [[390, 844, 460, 358, { top: 82, maxHeight: '432px' }], [1280, 720, 469, 600, { top: 86, maxHeight: '422px' }]]) {
  const how = vw > 1000 ? 'speech at the top, the toast cut at the share' : "origin/main's placing, the toast cut at the share";
  test(`F10: ${vw}x${vh} ${how}, a long toast with a speech line up is not held`, () => {
    const r = rig(vw, vh);
    r.say();
    const t = r.toast((h - 40) * w);
    r.run();
    assert.equal(r.held(t), false, 'never held');
    assert.deepEqual(r.pauses.get(t), []);
    assert.equal(r.timers.set.length, 0);
    assert.equal(r.container.style.maxHeight, want.maxHeight, 'cut at the lane share');
    assert.equal(r.container.style.top, `${want.top}px`);
    r.win.close();
  });
}

// Review R2-1: the speech line counts wherever it starts. A clue card above pushes the toast down past
// the line's top, or a tall line starts above the toast's top: the toast still waits instead of covering it.
for (const fight of [false, true]) {
  for (const [label, speechH, cardH] of [['a clue card above and a speech line up', 56, 70], ['a 140 px speech line, no card', 140, 0]]) {
    test(`R2-1: 568x320${fight ? ' in a fight' : ''}, ${label}: the toast waits, not drawn over the line`, () => {
      const r = rig(568, 320, { fight });
      if (cardH) r.card(cardH);
      r.say(true, speechH);
      const t = r.toast(fight ? 30000 : (96 - 40) * 536);
      r.run();
      const tb = rect(r.container);
      assert.equal(r.held(t), true, `waits (toast ${tb.top}-${tb.bottom}, speech ${rect(r.speech).top}-${rect(r.speech).bottom})`);
      r.say(false);
      r.run();
      assert.equal(r.held(t), false, 'shown once the line ends');
      r.win.close();
    });
  }
}

// Review R2-3: a newer toast that shows (immediate here) ends the hold, but the older one still held
// behind it is not marked done: when the newer goes, the older waits again for the line.
test('R2-3: 568x320 in a fight: an immediate toast over a waiting one; when it goes the older still waits', () => {
  const r = rig(568, 320, { fight: true });
  r.say();
  const old = r.toast(30000);
  r.run();
  assert.equal(r.held(old), true, 'the long one waits');
  now += 500;
  const imm = r.toast(4000, 'immediate');
  r.run();
  assert.equal(r.held(imm), false, 'the immediate one shows');
  assert.equal(r.held(old), true, 'the older stays held behind it');
  imm.remove();
  now += 1000;
  r.run();
  assert.equal(r.held(old), true, 'still waiting for the line, not drawn over it');
  r.say(false);
  r.run();
  assert.equal(r.held(old), false, 'shown when the line ends');
  r.win.close();
});

// Review R2-3: once the cap has fired every toast is marked done, so none waits again
test('R2-3: after the cap, an older toast left behind a newer one is not held for the line again', () => {
  const r = rig(568, 320, { fight: true });
  r.say();
  const old = r.toast(30000);
  r.run();
  now += CAP;
  const nw = r.toast(30000);
  r.run();
  assert.equal(r.held(nw), false, 'the newest shows at the cap');
  nw.remove();
  r.run();
  assert.equal(r.held(old), false, 'the older shows next, no second wait');
  r.win.close();
});

// R2-2 hand-off: a toast that waits from its first pass is marked for notifications.js; one shown first is not
test('R2-2: a toast waiting unseen is marked _speechWaiting, cleared when it shows; a toast already shown is never marked', () => {
  const r = rig(568, 320, { fight: true });
  r.say();
  const t = r.toast(30000);
  r.run();
  assert.equal(t._speechWaiting, true);
  r.say(false);
  r.run();
  assert.equal(r.held(t), false);
  assert.equal(t._speechWaiting, false, 'shown: no longer marked');
  const s2 = rig(568, 320, { fight: true });
  const u = s2.toast(30000);
  s2.run();
  assert.equal(s2.held(u), false, 'shown with no line up');
  s2.say();
  s2.run();
  assert.notEqual(u._speechWaiting, true, 'it was on screen: not marked, a panel dismisses it as read');
  r.win.close(); s2.win.close();
});

test.after(() => { Date.now = realNow; });

test('568x320: an action button over the dock takes its tap in a fight (proof 4), and passes it through with no fight', () => {
  for (const fight of [true, false]) {
    const r = rig(568, 320, { fight });
    const t = r.toast(60000, 'warning');
    const mk = (cls, box) => { const b = r.doc.createElement('button'); b.className = cls; b._r = box; t.appendChild(b); return b; };
    const action = mk('notification-action', [38, 250, 160, 290]);   // over the inventory (16,240 to 300,312)
    const close = mk('notification-close', [170, 250, 200, 280]);
    applyLanes(r.doc, r.win);
    assert.equal(t.dataset.dockOverlap ?? t.parentElement.dataset.dockOverlap, '1', `the toast runs over the dock, fight ${fight}`);
    assert.equal(action.style.pointerEvents, fight ? '' : 'none', `action button, fight ${fight}`);
    assert.equal(close.style.pointerEvents, 'none', 'an X over the dock still passes the tap');
  }
});
