// A countdown text (.npc-bark--over-minigame) over an open lock is placed with the toast block,
// never steps aside, and the panel is watched for it. jsdom has no layout: boxes are given by
// hand, and a toast's or text's height is its data-h attribute.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyLanes, startHudLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

const px = (v) => parseInt(v, 10);
const touches = (a, r) => a.left < r[2] && r[0] < a.right && a.top < r[3] && r[1] < a.bottom;

function rig(vw = 667, vh = 375) {
  const win = new JSDOM('<!doctype html><body class="minigame-holds-barks"></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
  const heightOfData = (el) => el.dataset?.h ? Number(el.dataset.h)
    : Array.from(el.children || []).reduce((a, c) => a + heightOfData(c), 0);
  win.Element.prototype.getBoundingClientRect = function () {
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
  const byId = (id, parent) => { const el = add('div', '', null, parent); el.id = id; return el; };
  const toasts = byId('notification-container');
  const phone = byId('npc-bark-container');
  const speech = byId('npc-speech-container');

  const lock = (controls = []) => {
    win.MinigameFramework = { currentMinigame: {} };
    const mg = add('div', 'minigame-container', [0, 0, vw, vh]);
    for (const c of controls) add('button', '', c, mg);
    return mg;
  };
  const bark = (over = true, h = 90) => {
    const el = add('div', `npc-bark npc-bark--phone${over ? ' npc-bark--over-minigame' : ''}`, null, phone);
    el.dataset.h = String(h);
    el.yields = [];
    el._onLaneYield = (hidden) => el.yields.push(hidden);
    return el;
  };
  const toast = (h = 100) => {
    const el = add('div', 'notification info show', null, toasts);
    el.dataset.h = String(h);
    el._toast = { type: 'info', shownAt: Date.now(), duration: 5000 };
    return el;
  };
  const speak = (h = 80) => { add('div', 'npc-bark npc-bark--speech', null, speech).dataset.h = String(h); };
  const lanes = () => win.__hudLanes.lanes.notify;
  return { win, doc, add, toasts, phone, lock, bark, toast, speak, lanes };
}

// A lock button where the notify lane starts, at the top right
const IN_LANE = [347, 0, 667, 150];

const atLane = (el, n) => px(el.style.left) === Math.round(n.left) && px(el.style.top) === Math.round(n.top) && px(el.style.width) === Math.round(n.width);

test('the countdown text is given the spot toastSpot returns, not the lane', () => {
  const r = rig();
  r.lock([IN_LANE]);
  r.bark();
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.notifySpot;
  assert.notEqual(spot.name, 'lane');
  assert.equal(r.win.__hudLanes.notifyAway, true);
  assert.deepEqual([px(r.phone.style.left), px(r.phone.style.top), px(r.phone.style.width)], [spot.left, spot.top, spot.width]);
  assert.equal(r.phone.style.maxHeight, 'none');
  assert.ok(!touches({ left: spot.left, top: spot.top, right: spot.left + spot.width, bottom: spot.top + 90 }, IN_LANE));
});

test('with a toast, the text goes under it in the block', () => {
  const r = rig();
  r.lock([IN_LANE]);
  r.bark();
  r.toast(60);
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.notifySpot;
  assert.equal(px(r.phone.style.left), spot.left);
  assert.equal(px(r.phone.style.top), spot.top + 60 + 10);
});

test('left in the lane, the text is not clipped by a clue card above it', () => {
  const r = rig(1280, 720);
  r.lock();
  r.bark();
  const layer = r.add('div', '', null);
  layer.id = 'clue-popup-layer';
  Object.defineProperty(r.add('div', '', null, layer), 'offsetHeight', { value: 200 });
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifySpot.name, 'lane');
  assert.equal(r.phone.style.maxHeight, 'none');
});

test('once away, the text counts for nothing in the lane sums', () => {
  const r = rig();
  r.lock([IN_LANE]);
  r.bark();
  applyLanes(r.doc, r.win);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, true);
  assert.equal(r.win.__hudLanes.measured.notifyContent, 0);
});

for (const [where, controls] of [['moved', [IN_LANE]], ['in the lane', []]]) {
  test(`667x375, toast then speech up: the text never steps aside (${where})`, () => {
    const r = rig();
    r.lock(controls);
    r.toast(150);
    applyLanes(r.doc, r.win);
    r.speak(120);
    applyLanes(r.doc, r.win);
    const b = r.bark(true, 120);
    for (let pass = 0; pass < 3; pass++) {   // the arrival pass, then later ones
      applyLanes(r.doc, r.win);
      assert.ok(!b.classList.contains('hud-lane-yield'), `pass ${pass}`);
    }
    assert.deepEqual(b.yields, [], 'its countdown was never paused');
  });
}

test('an older text that had stepped aside stays paused while a countdown text hides it', () => {
  const r = rig();
  r.toast(150);
  r.speak(120);
  const older = r.bark(false, 120);
  applyLanes(r.doc, r.win);
  assert.deepEqual(older.yields, [true], 'set-up: it steps aside');
  r.lock([IN_LANE]);
  const over = r.bark(true, 120);
  applyLanes(r.doc, r.win);
  applyLanes(r.doc, r.win);
  assert.deepEqual(older.yields, [true], 'its countdown was not restarted while hidden');
  over._removing = true;
  Array.from(r.toasts.children).forEach(t => t.remove());
  applyLanes(r.doc, r.win);
  // Never seen, it waits under the lock still open (bl1 sideways texts) and comes back when it closes
  assert.deepEqual(older.yields, [true], 'not let go behind the open lock');
  r.win.MinigameFramework.currentMinigame = null;
  r.doc.querySelector('.minigame-container').remove();
  applyLanes(r.doc, r.win);
  assert.deepEqual(older.yields, [true, false], 'it comes back once there is room');
});

test('the panel is watched for a countdown text with no toast, banner or clock up', () => {
  const r = rig();
  const mg = r.lock([IN_LANE]);
  r.bark();
  const seen = [];
  r.win.MutationObserver = class { observe(el) { seen.push(el); } disconnect() {} };
  r.win.ResizeObserver = class { observe() {} disconnect() {} };
  const frames = [];
  r.win.requestAnimationFrame = (f) => frames.push(f);
  const lanes = startHudLanes(r.doc, r.win);
  frames.shift()();
  assert.ok(seen.includes(mg));
  lanes.stop();
});

// No countdown text over a minigame: the phone texts stay in their lane, under the block's rules
const WITHOUT = {
  'an ordinary text': (r) => r.bark(false),
  'a text that is leaving': (r) => { r.bark()._removing = true; },
  'a chat or forced scene covering texts': (r) => { r.bark(); r.doc.body.classList.add('minigame-covers-texts'); },
  'a minigame that holds no barks': (r) => { r.bark(); r.doc.body.classList.remove('minigame-holds-barks'); },
  'no minigame open': (r) => { r.bark(); r.win.MinigameFramework.currentMinigame = null; }
};
for (const [name, setUp] of Object.entries(WITHOUT)) {
  test(`${name}: the phone container stays in the lane`, () => {
    const r = rig();
    r.lock([IN_LANE]);
    r.toast(60);
    setUp(r);
    applyLanes(r.doc, r.win);
    applyLanes(r.doc, r.win);
    const n = r.lanes();
    assert.equal(px(r.phone.style.left), Math.round(n.left));
    assert.equal(px(r.phone.style.width), Math.round(n.width));
    assert.notEqual(r.phone.style.maxHeight, 'none');
  });
}
