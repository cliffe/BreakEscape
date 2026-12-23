// A landscape phone, no panel: a toast that fits above the dock but is taller than the notify lane's
// share (LANE_BUDGET.short of the room) was cut mid-line by the container's max-height and never moved
// (pi1 fight view, layout item 3; PX m01 picture p2-40). Now it shows whole in the lane when clear there.
// jsdom has no layout: every box is given by hand, a toast's height is its data-h and the container's
// scrollHeight is the sum of its toasts.
// HUD_LANES_FILE points the tests at another copy of hud-lanes.js (used to prove they fail on the old code).
// Run with: node test/js/toast-lane-cut.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const target = process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(here, '../../public/break_escape/js/ui/hud-lanes.js')).href;
const { applyLanes } = await import(target);

function rig(vw, vh, boxes) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    if (this._r) { const r = this._r; return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] }; }
    if (this.classList?.contains('notification') && this.dataset.h) {
      const w = parseFloat(this.style.width) || vw - 32;
      const h = Number(this.dataset.h);
      return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
    }
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  };
  const doc = win.document;
  for (const [id, cls, r] of boxes) {
    const el = doc.createElement('div');
    if (id) el.id = id;
    if (cls) el.className = cls;
    el._r = r;
    doc.body.appendChild(el);
  }
  const container = doc.createElement('div');
  container.id = 'notification-container';
  doc.body.appendChild(container);
  Object.defineProperty(container, 'scrollHeight', { configurable: true,
    get: () => Array.from(container.querySelectorAll('.notification')).reduce((a, t) => a + Number(t.dataset.h || 0), 0) });
  let clock = 1000;
  const toast = (h) => {
    const el = doc.createElement('div');
    el.className = 'notification info show';
    el.dataset.h = String(h);
    el._toast = { type: 'info', shownAt: clock++, duration: 5000 };
    container.appendChild(el);
    return el;
  };
  return { win, doc, container, toast };
}

// 844x390: the lane runs from 84 (top bar 76 plus 8) to the dock top 282 less 8, a room of 190
const LANDSCAPE = [
  [null, 'objectives-panel', [16, 16, 496, 68]],
  ['toggle-buttons-container', '', [700, 16, 830, 76]],
  ['inventory-container', '', [290, 282, 420, 370]],
  ['player-hud-buttons', '', [640, 282, 830, 370]]
];

test('a toast taller than the lane share but shorter than the room is shown whole, not cut', () => {
  const r = rig(844, 390, LANDSCAPE);
  const t = r.toast(186);   // budget floor(190 * 0.95) = 180 < 186 <= 190
  applyLanes(r.doc, r.win);
  const lane = r.win.__hudLanes.lanes.notify;
  assert.ok(lane.maxHeight < 186, `the lane share (${lane.maxHeight}) is shorter than the toast`);
  assert.equal(r.container.style.maxHeight, 'none', 'the container no longer cuts it');
  assert.equal(r.container.style.top, '84px', 'still in the lane');
  assert.equal(t.classList.contains('hud-lane-yield'), false);
  assert.equal(r.container.dataset.dockOverlap, undefined, 'it fits above the dock: no pass-through');
  r.win.close();
});

test('a toast that fits the lane share keeps the lane max-height (unchanged)', () => {
  const r = rig(844, 390, LANDSCAPE);
  r.toast(60);
  applyLanes(r.doc, r.win);
  assert.notEqual(r.container.style.maxHeight, 'none');
  assert.ok(parseFloat(r.container.style.maxHeight) >= 60);
  r.win.close();
});

test('two toasts over the lane share with a speech line below: the older is held, the newest shows whole', () => {
  const r = rig(844, 390, [...LANDSCAPE, ['npc-speech-container', '', [16, 200, 828, 274]]]);
  const older = r.toast(90);
  const newer = r.toast(90);   // 90 + 10 + 90 = 190 > the lane share: the speech line at 200 leaves no clear place for both
  applyLanes(r.doc, r.win);
  assert.equal(newer.classList.contains('hud-lane-yield'), false, 'the newest shows');
  assert.equal(older.classList.contains('toast-short-held'), true, 'the older waits');
  r.win.close();
});

test('under a clue card: a toast that fits above the dock stays in the lane, whole', () => {
  const r = rig(844, 390, LANDSCAPE);
  const layer = r.doc.createElement('div');
  layer.id = 'clue-popup-layer';
  const card = r.doc.createElement('div');
  card._r = [16, 84, 828, 144];
  Object.defineProperty(card, 'offsetHeight', { value: 60, configurable: true });
  layer.appendChild(card);
  r.doc.body.insertBefore(layer, r.container);
  r.toast(120);   // under the card at 84 + 60 + 8 = 152: 152 + 120 = 272 <= 274, over the lane share
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, false, 'not moved');
  assert.equal(r.container.style.top, '152px', 'under the card');
  assert.equal(r.container.style.maxHeight, 'none', 'and not cut');
  r.win.close();
});
