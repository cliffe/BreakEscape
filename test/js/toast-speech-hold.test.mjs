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
  const toastH = (t, w) => Math.ceil(Number(t.dataset.a) / w) + 40;
  const shownToasts = () => Array.from(container.querySelectorAll('.notification'))
    .filter(t => !t.classList.contains('hud-lane-yield'));
  const contW = () => px(container.style.width) || vw - 32;
  win.Element.prototype.getBoundingClientRect = function () {
    const box = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
    if (this._r) return box(...this._r);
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
      return box(left, bottom - Math.min(SPEECH_H, mh), left + (px(speech.style.width) || vw - 32), bottom);
    }
    if (this.classList?.contains('notification')) {
      const w = px(this.style.width) || contW();
      return box(0, 0, w, toastH(this, w));
    }
    return box(0, 0, 0, 0);
  };
  Object.defineProperty(container, 'scrollHeight', { configurable: true,
    get: () => shownToasts().reduce((a, t) => a + toastH(t, contW()), 0) });
  Object.defineProperty(speech, 'scrollHeight', { configurable: true, get: () => (speech.dataset.on ? SPEECH_H : 0) });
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
  const say = (on = true) => { if (on) speech.dataset.on = '1'; else delete speech.dataset.on; };
  const run = (n = 4) => { for (let i = 0; i < n; i++) applyLanes(doc, win); };
  const held = (t) => t.classList.contains('toast-short-held');
  return { win, doc, container, speech, toast, say, run, held, pauses, timers };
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
for (const [vw, vh, h, w, want] of [[390, 844, 460, 358, { top: 82, maxHeight: '432px' }], [1280, 720, 399, 600, { top: 86, maxHeight: '364px' }]]) {
  test(`F10: ${vw}x${vh} keeps origin/main's placing: a long toast with a speech line up is cut at the share, not held`, () => {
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

test.after(() => { Date.now = realNow; });
