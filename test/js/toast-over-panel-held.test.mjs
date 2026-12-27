// A warning already on screen when a panel opens (the lodge's "Case file" first-accuse notice, then the player
// reads a note) goes only where it covers none of the panel's title, text or buttons. On a phone held sideways
// the note leaves no such place: the toast waits, countdown paused, and shows once the panel closes (and after
// a chain of panels). One raised while the panel is up keeps the old placing. jsdom has no layout: boxes are
// given by hand, a toast's height is its data-h attribute. The lanes' body observer runs (startHudLanes): it
// stamps when the panel's container was added.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyLanes, startHudLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

function rig(vw, vh) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  const size = (w, h) => {
    Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
  };
  size(vw, vh);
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
  const add = (tag, cls, r, parent = doc.body, text = '') => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (r) el._r = r;
    if (text) el.textContent = text;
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
  win.MinigameFramework = { currentMinigame: null };
  // The note as it lays out (shots/13-note-try4.png at 844x390): title, X, the note's lines
  const lanes = startHudLanes(doc, win);
  const tick = () => new Promise((res) => setTimeout(res, 5));
  const note = async (d) => {
    const mg = add('div', 'minigame-container', [0, 0, win.innerWidth, win.innerHeight]);
    add('button', 'minigame-close-button', d.x, mg);
    add('div', 'notes-minigame-title', d.title, mg, 'Forum printout');
    add('div', 'notes-minigame-text', d.text, mg, 'FORUM POST: the lines of the note');
    win.MinigameFramework.currentMinigame = {};
    await tick();   // the observer sees it added
    return mg;
  };
  const close = (mg) => { mg.remove(); win.MinigameFramework.currentMinigame = null; };
  return { win, doc, container, toast, note, close, size, stop: () => lanes.stop() };
}

const px = (v) => parseInt(v, 10);
const touches = (a, r) => a.left < r[2] && r[0] < a.right && a.top < r[3] && r[1] < a.bottom;
const held = (t) => t.classList.contains('hud-lane-yield');
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

const SIDEWAYS = { x: [584, 81, 612, 109], title: [310, 117, 532, 137], text: [200, 85, 640, 330] };
const WIDE = { x: [880, 100, 910, 130], title: [380, 112, 860, 142], text: [380, 160, 900, 640] };

function blockBox(r, h = 80) {
  const c = r.container;
  const n = r.win.__hudLanes.lanes.notify;
  return r.win.__hudLanes.notifyAway
    ? { left: px(c.style.left), top: px(c.style.top), right: px(c.style.left) + px(c.style.width), bottom: px(c.style.top) + h }
    : { left: n.left, top: n.top, right: n.left + n.width, bottom: n.top + h };
}

test('844x390: a warning up before the note opened waits, countdown paused, and shows once it closes', async () => {
  const r = rig(844, 390);
  const t = r.toast('warning', Date.now() - 2000);
  applyLanes(r.doc, r.win);
  await sleep(2);
  const mg = await r.note(SIDEWAYS);
  applyLanes(r.doc, r.win);
  assert.ok(held(t), 'held, not over the note');
  assert.deepEqual(t.yields, [true], 'its countdown paused');
  applyLanes(r.doc, r.win);
  assert.ok(held(t), 'still held on the next pass');
  r.close(mg);
  applyLanes(r.doc, r.win);
  assert.ok(!held(t), 'shown again once the note closes');
  assert.deepEqual(t.yields, [true, false]);
  r.stop();
});

test('844x390: a warning raised while the note is up still shows over it', async () => {
  const r = rig(844, 390);
  await r.note(SIDEWAYS);
  applyLanes(r.doc, r.win);
  await sleep(2);
  const t = r.toast('warning', Date.now());
  applyLanes(r.doc, r.win);
  assert.ok(!held(t));
  assert.deepEqual(t.yields, []);
  r.stop();
});

test('844x390: held through a chain of panels, shown after the last closes', async () => {
  const r = rig(844, 390);
  const t = r.toast('warning', Date.now() - 2000);
  const first = await r.note(SIDEWAYS);
  applyLanes(r.doc, r.win);
  assert.ok(held(t));
  // The note hands straight over to another panel, no pass between
  r.close(first);
  const second = await r.note(SIDEWAYS);
  applyLanes(r.doc, r.win);
  assert.ok(held(t), 'still held over the next panel');
  r.close(second);
  applyLanes(r.doc, r.win);
  assert.ok(!held(t));
  r.stop();
});

test('a held warning shows when turning the phone upright leaves a clear place', async () => {
  const r = rig(844, 390);
  const t = r.toast('warning', Date.now() - 2000);
  const mg = await r.note(SIDEWAYS);
  applyLanes(r.doc, r.win);
  assert.ok(held(t));
  r.size(390, 844);
  mg._r = [0, 0, 390, 844];
  mg.querySelector('.minigame-close-button')._r = [340, 300, 368, 328];
  mg.querySelector('.notes-minigame-title')._r = [40, 336, 340, 356];
  mg.querySelector('.notes-minigame-text')._r = [30, 370, 360, 560];
  applyLanes(r.doc, r.win);
  assert.ok(!held(t), 'shown upright');
  const box = blockBox(r);
  for (const b of [[340, 300, 368, 328], [40, 336, 340, 356], [30, 370, 360, 560]]) assert.ok(!touches(box, b), `${JSON.stringify(box)} over ${b}`);
  r.close(mg);
  r.stop();
});

test('1280x720: with room beside the note the warning up before it still shows, clear of title and text', async () => {
  const r = rig(1280, 720);
  const t = r.toast('warning', Date.now() - 2000);
  await r.note(WIDE);
  applyLanes(r.doc, r.win);
  assert.ok(!held(t), 'not held: there is room');
  assert.deepEqual(t.yields, []);
  const box = blockBox(r);
  for (const b of [WIDE.x, WIDE.title, WIDE.text]) assert.ok(!touches(box, b), `${JSON.stringify(box)} over ${b}`);
  r.stop();
});

test('1280x720: a warning raised over the note is placed as with no open time known (the old placing)', async () => {
  const place = async (stamp) => {
    const r = rig(1280, 720);
    const mg = await r.note(WIDE);
    if (!stamp) delete mg._hudOpenedAt;
    applyLanes(r.doc, r.win);
    await sleep(2);
    const t = r.toast('warning', Date.now());
    applyLanes(r.doc, r.win);
    assert.ok(!held(t));
    const box = blockBox(r);
    r.stop();
    return box;
  };
  assert.deepEqual(await place(true), await place(false));
});

// Urgent toasts never wait (review item 2): an error, a warning raised with `immediate` (a catch cue) and any toast
// raised with `neverWait` (attack advice: "Fight or run" is stale once the talk ends) keep the old placing.
// A plain warning (the lodge's "Case file" notice, raised with no options) still waits.
for (const [name, type, extra] of [
  ['an error', 'error', {}],
  ['a warning raised with immediate (a catch cue)', 'warning', { immediate: true }],
  ['a warning raised with neverWait (attack advice)', 'warning', { neverWait: true }],
  ['an info toast raised with neverWait', 'info', { neverWait: true }]
]) {
  test(`844x390: ${name} up before the note opened never waits`, async () => {
    const r = rig(844, 390);
    const t = r.toast(type, Date.now() - 2000);
    Object.assign(t._toast, extra);
    const mg = await r.note(SIDEWAYS);
    applyLanes(r.doc, r.win);
    assert.ok(!held(t), 'not held');
    assert.deepEqual(t.yields, [], 'its countdown runs on');
    r.close(mg);
    r.stop();
  });
}

test('844x390: a plain "Case file" warning up before the note still waits beside an urgent one that does not', async () => {
  const r = rig(844, 390);
  const caseFile = r.toast('warning', Date.now() - 3000, 40);
  const attack = r.toast('warning', Date.now() - 2000, 40);
  attack._toast.neverWait = true;
  const mg = await r.note(SIDEWAYS);
  applyLanes(r.doc, r.win);
  assert.ok(held(caseFile), 'the Case file warning waits');
  assert.ok(!held(attack), 'the attack advice shows');
  r.close(mg);
  applyLanes(r.doc, r.win);
  assert.ok(!held(caseFile));
  r.stop();
});
