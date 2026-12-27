// A warning already on screen when a read-only popup opens (the lodge's "Case file" first-punch notice, then
// a tap on the body opens an examine) goes only where it covers none of the popup's title and text. On a
// phone held sideways the examine leaves no such place: the toast waits, countdown paused, and shows once
// the popup closes. One raised while the popup is up keeps the old fallback. jsdom has no layout: boxes
// are given by hand, a toast's height is its data-h attribute. The lanes' body observer runs (startHudLanes):
// it stamps when the popup opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyLanes, startHudLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

function rig(vw, vh) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    if (this._r) { const r = this._r; return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] }; }
    if (this.classList?.contains('notification') && this.dataset.h) {
      const w = parseFloat(this.style.width) || 300;
      const h = Number(this.dataset.h);
      return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
    }
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  };
  const doc = win.document;
  const add = (tag, cls, r, parent = doc.body) => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (r) el._r = r;
    parent.appendChild(el);
    return el;
  };
  const container = add('div', '', null);
  container.id = 'notification-container';
  const toast = (type, shownAt, h = 80) => {
    const el = add('div', `notification ${type} show`, null, container);
    el.dataset.h = String(h);
    el._toast = { type, shownAt, duration: 10000 };
    el.yields = [];
    el._onLaneYield = (on) => el.yields.push(on);
    return el;
  };
  // The examine popup as it lays out (shots/15-bodytap.png at 844x390): picture and caption fill the frame
  const lanes = startHudLanes(doc, win);
  const tick = () => new Promise((res) => setTimeout(res, 5));
  const examine = async (d) => {
    const ov = add('div', 'game-confirm-overlay game-display-overlay', [0, 0, vw, vh]);
    add('button', 'game-modal-close', d.x, ov);
    add('div', 'game-display-title', d.title, ov);
    add('div', 'game-display-body', d.body, ov);
    await tick();   // the observer sees it added
    return ov;
  };
  return { win, doc, container, toast, examine, tick, stop: () => lanes.stop() };
}

const px = (v) => parseInt(v, 10);
const touches = (a, r) => a.left < r[2] && r[0] < a.right && a.top < r[3] && r[1] < a.bottom;
const held = (t) => t.classList.contains('hud-lane-yield');

const SIDEWAYS = { x: [608, 45, 636, 73], title: [215, 300, 625, 335], body: [200, 85, 640, 298] };

test('844x390: a warning up before the examine opened waits, countdown paused, and shows once it closes', async () => {
  const r = rig(844, 390);
  const t = r.toast('warning', Date.now());
  await r.tick();
  const ov = await r.examine(SIDEWAYS);
  applyLanes(r.doc, r.win);
  assert.ok(held(t), 'held, not over the picture and caption');
  assert.deepEqual(t.yields, [true], 'its countdown paused');
  ov.remove();
  applyLanes(r.doc, r.win);
  assert.ok(!held(t), 'shown again once the examine closes');
  assert.deepEqual(t.yields, [true, false]);
  r.stop();
});

test('844x390: a warning raised while the examine is up still shows over it', async () => {
  const r = rig(844, 390);
  await r.examine(SIDEWAYS);
  const t = r.toast('warning', Date.now());
  applyLanes(r.doc, r.win);
  assert.ok(!held(t));
  assert.deepEqual(t.yields, []);
  r.stop();
});

test('844x390: of an older and a newer warning, the newer shows and the older waits', async () => {
  const r = rig(844, 390);
  const old = r.toast('warning', Date.now());
  await r.tick();
  await r.examine(SIDEWAYS);
  const fresh = r.toast('warning', Date.now());
  applyLanes(r.doc, r.win);
  assert.ok(held(old));
  assert.ok(!held(fresh));
  r.stop();
});

test('1280x720: with room beside the examine the warning up before it shows, clear of title and text', async () => {
  const r = rig(1280, 720);
  const d = { x: [880, 100, 910, 130], title: [380, 112, 860, 142], body: [380, 160, 900, 640] };
  const t = r.toast('warning', Date.now());
  await r.tick();
  await r.examine(d);
  applyLanes(r.doc, r.win);
  assert.ok(!held(t));
  const c = r.container;
  const n = r.win.__hudLanes.lanes.notify;
  const box = r.win.__hudLanes.notifyAway
    ? { left: px(c.style.left), top: px(c.style.top), right: px(c.style.left) + px(c.style.width), bottom: px(c.style.top) + 80 }
    : { left: n.left, top: n.top, right: n.left + n.width, bottom: n.top + 80 };
  for (const b of [d.x, d.title, d.body]) assert.ok(!touches(box, b), `${JSON.stringify(box)} over ${b}`);
  r.stop();
});

test('844x390: a popup set aside for a call and restored is not covered by a warning raised during the call', async () => {
  const r = rig(844, 390);
  globalThis.window = r.win;
  globalThis.document = r.doc;
  try {
    // loaded here: the module wants a window as it loads
    const { gameDisplay } = await import('../../public/break_escape/js/systems/notifications.js');
    const closed = gameDisplay('Body text', 'Case file');
    const ov = r.doc.querySelector('.game-display-overlay');
    ov._r = [0, 0, 844, 390];
    ov.querySelector('.game-modal-close')._r = SIDEWAYS.x;
    ov.querySelector('.game-display-title')._r = SIDEWAYS.title;
    ov.querySelector('.game-display-body')._r = SIDEWAYS.body;
    await r.tick();
    assert.ok(ov._gameDisplayAside());
    await r.tick();
    const t = r.toast('warning', Date.now());
    applyLanes(r.doc, r.win);
    assert.ok(!held(t), 'shown during the call');
    await r.tick();
    assert.ok(ov._gameDisplayRestore());
    applyLanes(r.doc, r.win);
    assert.ok(held(t), 'held once the popup is back, not over its title and text');
    ov._gameDisplayClose();
    await closed;
  } finally {
    r.stop();
    delete globalThis.window;
    delete globalThis.document;
  }
});

// Urgent toasts never wait (review item 2): errors, warnings raised with `immediate` and toasts raised with
// `neverWait` keep the placing from before the wait rule. A plain warning still waits.
for (const [name, type, extra] of [
  ['an error', 'error', {}],
  ['a warning raised with immediate', 'warning', { immediate: true }],
  ['a warning raised with neverWait', 'warning', { neverWait: true }]
]) {
  test(`844x390: ${name} up before the examine opened never waits`, async () => {
    const r = rig(844, 390);
    const t = r.toast(type, Date.now());
    Object.assign(t._toast, extra);
    await r.tick();
    await r.examine(SIDEWAYS);
    applyLanes(r.doc, r.win);
    assert.ok(!held(t), 'not held');
    assert.deepEqual(t.yields, []);
    r.stop();
  });
}
