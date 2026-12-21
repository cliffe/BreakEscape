// A toast too tall for the room between the notify lane and the dock (a landscape phone, the lane
// starting under the centred countdown, backlog 56) moves to a clear place instead of being cut off
// at the dock. No panel is open. jsdom has no layout: every box is given by hand, and a toast's height
// is its data-h at the lane width, growing as the block narrows (more wrapped lines).
// HUD_LANES_FILE points the tests at another copy of hud-lanes.js (used to prove they fail on the old code).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const target = process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(here, '../../public/break_escape/js/ui/hud-lanes.js')).href;
const { applyLanes, toastSpot } = await import(target);

const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function rig(vw, vh, boxes) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const laneW = vw - 32;
  win.Element.prototype.getBoundingClientRect = function () {
    if (this._r) { const r = this._r; return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] }; }
    if (this.classList?.contains('notification') && this.dataset.h) {
      const w = parseFloat(this.style.width) || laneW;
      const h = Number(this.dataset.h) + Math.max(0, Math.round((laneW - w) * 0.1));
      return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
    }
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  };
  const doc = win.document;
  const add = (id, cls, r, parent = doc.body) => {
    const el = doc.createElement('div');
    if (id) el.id = id;
    if (cls) el.className = cls;
    if (r) el._r = r;
    parent.appendChild(el);
    return el;
  };
  for (const [id, cls, r] of boxes) add(id, cls, r);
  const container = add('notification-container', '', null);
  const toast = (h) => {
    const el = doc.createElement('div');
    el.className = 'notification success show';
    el.dataset.h = String(h);
    el._toast = { type: 'success', shownAt: Date.now(), duration: 5000 };
    container.appendChild(el);
    return el;
  };
  return { win, doc, container, toast };
}

// 844x390 as live: the objectives pill and menu buttons across the top, the countdown (170x84) centred
// under them, so the notify lane starts at 184; the dock's top is 282
const LANDSCAPE = [
  [null, 'objectives-panel', [22, 16, 498, 68]],
  ['toggle-buttons-container', '', [700, 16, 830, 72]],
  ['scenario-timer-display', '', [337, 92, 507, 176]],
  ['inventory-container', '', [290, 282, 420, 370]],
  ['player-hud-buttons', '', [640, 282, 830, 370]]
];
const px = v => parseFloat(v);
const blockBox = (c, h) => ({ left: px(c.style.left), top: px(c.style.top), right: px(c.style.left) + px(c.style.width), bottom: px(c.style.top) + h });

test('landscape phone, no panel: a 115 px aim toast the lane would clip moves clear of the countdown, the top bar and the dock', () => {
  const r = rig(844, 390, LANDSCAPE);
  r.toast(115);
  applyLanes(r.doc, r.win);
  const hl = r.win.__hudLanes;
  assert.equal(hl.lanes.notify.top, 184, 'the lane starts under the countdown');
  assert.equal(hl.measured.dockTop, 282);
  assert.equal(hl.notifyAway, true, 'the block left the lane');
  const w = px(r.container.style.width);
  const h = 115 + Math.max(0, Math.round((812 - w) * 0.1));
  const box = blockBox(r.container, h);
  assert.ok(box.bottom <= 282 - 8, `whole above the dock: ${JSON.stringify(box)}`);
  assert.ok(box.top >= 8 && box.left >= 0 && box.right <= 844, JSON.stringify(box));
  for (const [id, cls, rect] of LANDSCAPE.slice(0, 5)) {
    const b = { left: rect[0], top: rect[1], right: rect[2], bottom: rect[3] };
    assert.ok(!meets(box, b), `${id || cls} ${JSON.stringify(b)} covered by ${JSON.stringify(box)}`);
  }
  assert.ok(r.container.querySelector('.notification').classList.contains('placed-over-panel'));
  r.win.close();
});

test('landscape phone, no panel: a toast that fits the room stays in the lane', () => {
  const r = rig(844, 390, LANDSCAPE);
  r.toast(60);   // 184 + 60 = 244, under the dock's 274
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, false);
  assert.equal(px(r.container.style.top), r.win.__hudLanes.lanes.notify.top, 'at the lane top');
  assert.equal(r.container.querySelector('.notification').classList.contains('placed-over-panel'), false);
  r.win.close();
});

test('wide screen, no panel: the same 115 px toast has room, so the lane is untouched', () => {
  const r = rig(1280, 800, [
    ['scenario-timer-display', '', [550, 20, 730, 80]],
    ['inventory-container', '', [300, 700, 700, 790]],
    ['player-hud-buttons', '', [1000, 700, 1260, 790]]
  ]);
  r.toast(115);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, false);
  assert.equal(px(r.container.style.top), r.win.__hudLanes.lanes.notify.top, 'at the lane top');
  r.win.close();
});

test('portrait phone, no panel: 390x844 with room to spare stays in the lane', () => {
  const r = rig(390, 844, [
    [null, 'objectives-panel', [8, 16, 300, 68]],
    ['scenario-timer-display', '', [110, 92, 280, 176]],
    ['inventory-container', '', [60, 760, 330, 836]]
  ]);
  r.toast(115);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, false);
  assert.equal(px(r.container.style.top), r.win.__hudLanes.lanes.notify.top, 'at the lane top');
  r.win.close();
});

test('landscape phone, no clear place anywhere: the block stays in the lane as before', () => {
  const r = rig(844, 390, [...LANDSCAPE, ['hud-info-label', 'visible', [8, 76, 836, 270]]]);
  r.toast(115);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, false);
  assert.equal(px(r.container.style.top), r.win.__hudLanes.lanes.notify.top, 'at the lane top');
  r.win.close();
});

test('toastSpot: bottom limits where a place may reach, and null keeps the viewport', () => {
  const args = { vw: 844, vh: 390, lane: { top: 184, left: 16, width: 812 }, heightAt: () => 115, xs: [{ left: 0, top: 0, right: 844, bottom: 180 }], clearOnly: true };
  assert.ok(toastSpot(args), 'room to the viewport bottom (184 to 299)');
  assert.equal(toastSpot({ ...args, bottom: 274 }), null, 'nothing fits above 274');
});

// The clue card (#clue-popup-layer, first member of the notify lane) sits at the lane top with the
// toasts under it; jsdom has no layout, so its box and offsetHeight are given by hand.
function withCard(r, h) {
  const layer = r.doc.createElement('div');
  layer.id = 'clue-popup-layer';
  const card = r.doc.createElement('div');
  card._r = [16, 184, 828, 184 + h];
  Object.defineProperty(card, 'offsetHeight', { value: h, configurable: true });
  layer.appendChild(card);
  r.doc.body.insertBefore(layer, r.container);
  return { left: 16, top: 184, right: 828, bottom: 184 + h };
}

test('clue card at the lane top: a toast that fits the room but not the room under the card moves, off the card', () => {
  const r = rig(844, 390, LANDSCAPE);
  const card = withCard(r, 60);
  r.toast(40);   // room 184 to 274 is 90: 40 fits alone, under the 60 card (30 left) it does not
  applyLanes(r.doc, r.win);
  const hl = r.win.__hudLanes;
  assert.equal(hl.lanes.notify.top, 184);
  assert.equal(hl.notifyAway, true, 'the block left the lane');
  const w = px(r.container.style.width);
  const box = blockBox(r.container, 40 + Math.max(0, Math.round((812 - w) * 0.1)));
  assert.ok(box.bottom <= 282 - 8, `whole above the dock: ${JSON.stringify(box)}`);
  assert.ok(!meets(box, card), `card ${JSON.stringify(card)} covered by ${JSON.stringify(box)}`);
  r.win.close();
});

test('clue card at the lane top: a moved block never overlaps the card, and a toast that fits under it stays', () => {
  const r = rig(844, 390, LANDSCAPE);
  const card = withCard(r, 50);
  r.toast(42);   // 40 is left under the card, so 42 does not fit there
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, true);
  const w = px(r.container.style.width);
  const box = blockBox(r.container, 42 + Math.max(0, Math.round((812 - w) * 0.1)));
  assert.ok(!meets(box, card), `card ${JSON.stringify(card)} covered by ${JSON.stringify(box)}`);
  r.win.close();
  const s = rig(844, 390, LANDSCAPE);
  withCard(s, 30);
  s.toast(50);   // 184 + 30 + 50 = 264, under the dock's 274
  applyLanes(s.doc, s.win);
  assert.equal(s.win.__hudLanes.notifyAway, false, 'fits under the card: stays in the lane');
  s.win.close();
});
