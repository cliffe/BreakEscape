// With no panel open: message cards and toasts start under a ringing call's banner, never over its
// Answer and Decline (m07 upright, three games of three; m03 sideways with a countdown). On a wide screen too: a
// countdown pushes the banner down beside the cards (m07 at 1400x1000, the call went to voicemail). A text with no room
// left waits whole, its countdown paused, until the call goes. jsdom has no layout, so boxes are given by hand.
// HUD_LANES_FILE points it at another copy (to prove it fails on the old code).
// Run with: node test/js/hud-lanes-under-ring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const { applyLanes } = await import(process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(here, '../../public/break_escape/js/ui/hud-lanes.js')).href);

// Upright the banner stacks its buttons (120px); sideways it starts at 4px and the countdown pushes it down
const SIZES = {
  upright: { vw: 390, vh: 844, dockTop: 730, banner: [16, 12, 374, 132], topBar: [16, 14, 200, 74] },
  sideways: { vw: 844, vh: 390, dockTop: 300, banner: [202, 4, 642, 76], topBar: [16, 14, 200, 60], timer: [337, 10, 507, 70] },
  tablet: { vw: 768, vh: 1024, dockTop: 920, banner: [204, 12, 564, 84], topBar: [16, 14, 200, 74] },
  desktop: { vw: 1400, vh: 1000, dockTop: 900, banner: [520, 12, 880, 104], topBar: [16, 14, 200, 74], timer: [590, 22, 810, 102] },
  laptop: { vw: 1366, vh: 768, dockTop: 670, banner: [503, 12, 863, 104], topBar: [16, 14, 200, 74], timer: [573, 22, 793, 102] },
  wide: { vw: 1920, vh: 1080, dockTop: 980, banner: [780, 12, 1140, 104], topBar: [16, 14, 200, 74], timer: [850, 22, 1070, 102] }
};

function scene(size, { cardH = 56, timer = false, hold = false } = {}) {
  const S = SIZES[size];
  const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: S.vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: S.vh, configurable: true });
  const doc = win.document;
  const rect = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
  win.Element.prototype.getBoundingClientRect = function () {
    if (this.classList.contains('hud-lane-yield')) return rect(0, 0, 0, 0);
    if (this.id === 'phone-ring-layer') {
      const [l, t, r, b] = S.banner;
      const top = this.style.top ? parseFloat(this.style.top) : t;
      return rect(l, top, r, top + b - t);
    }
    if (this.classList.contains('npc-bark')) {
      const c = this.parentElement.style;
      const top = parseFloat(c.top) || 0;
      const left = parseFloat(c.left) || 0;
      return rect(left, top, left + (parseFloat(c.width) || 300), top + (this._h || cardH));
    }
    if (this._r) return rect(...this._r);
    return rect(0, 0, 0, 0);
  };
  const add = (html, r, parent = doc.body) => {
    const t = doc.createElement('template');
    t.innerHTML = html;
    const el = t.content.firstElementChild;
    if (r) el._r = r;
    parent.appendChild(el);
    return el;
  };
  add('<div class="objectives-panel"></div>', S.topBar);
  if (timer) add('<div id="scenario-timer-display">10:00</div>', S.timer);
  add('<div id="inventory-container"></div>', [200, S.dockTop, 450, S.vh]);
  const toasts = add('<div id="notification-container"></div>');
  const host = add('<div id="npc-bark-container"></div>');
  const layer = add('<div id="phone-ring-layer"></div>');
  const call = add(`<div class="incoming-call${hold ? ' incoming-call-hold' : ''}"><button>Answer</button><button>Decline</button></div>`, S.banner, layer);
  const card = add('<div class="npc-bark npc-bark--phone">Agent HaX: ...</div>', null, host);
  card.yields = [];
  card._onLaneYield = (h) => card.yields.push(h);
  const run = () => { applyLanes(doc, win); applyLanes(doc, win); };
  const banner = () => layer.getBoundingClientRect();
  return { win, doc, host, toasts, layer, call, card, run, banner, add, S };
}
const top = (el) => parseFloat(el.style.top);

for (const [size, opts] of [['upright', {}], ['sideways', {}], ['sideways', { timer: true }], ['tablet', {}],
  ['desktop', { cardH: 127 }], ['desktop', { timer: true, cardH: 127 }], ['laptop', { cardH: 127 }], ['laptop', { timer: true, cardH: 127 }]]) {
  test(`${size}${opts.timer ? ' with a countdown' : ''}: the card starts under the ringing banner and goes back when the call does`, () => {
    const r = scene(size, opts);
    r.run();
    const b = r.banner();
    if (opts.timer) assert.ok(b.top >= SIZES[size].timer[3], 'the banner itself is under the countdown');
    const cardBox = r.card.getBoundingClientRect();
    assert.ok(cardBox.height > 0, 'the card shows');
    assert.ok(cardBox.top >= b.bottom, `card top ${cardBox.top} over the banner's bottom ${b.bottom}`);
    assert.ok(cardBox.bottom <= r.S.dockTop, 'and above the dock');
    assert.ok(top(r.toasts) >= b.bottom, 'the toasts start there too');
    const ringing = top(r.host);
    r.call.remove();
    r.run();
    assert.ok(top(r.host) < ringing, 'the lane goes back up');
    r.win.close();
  });
}

test('sideways with a countdown: a text with no room under the banner waits whole, and shows after the call', () => {
  const r = scene('sideways', { timer: true, cardH: 150 });
  r.run();
  assert.ok(r.card.classList.contains('hud-lane-yield'), 'not shown cut');
  assert.deepEqual(r.card.yields, [true], 'its countdown pauses, once');
  assert.equal(r.card._sheetWait, true, 'no toast waits for it');
  r.call.remove();
  r.run();
  assert.ok(!r.card.classList.contains('hud-lane-yield'));
  assert.deepEqual(r.card.yields, [true, false], 'and runs on when it shows');
  assert.equal(r.card._sheetWait, false);
  r.win.close();
});

test('answered: the text that waited stays held until the call\'s panel closes, then runs its whole time', () => {
  const r = scene('sideways', { timer: true, cardH: 150 });
  r.run();
  assert.deepEqual(r.card.yields, [true]);
  // Answer tapped: the banner goes and the panel opens a moment later
  let active = true;
  r.win.phoneRinger = { callActive: () => active };
  r.call.remove();
  r.run();
  assert.deepEqual(r.card.yields, [true], 'no blink before the panel opens');
  r.win.MinigameFramework = { currentMinigame: { _sceneType: 'phone-chat' } };
  const panel = r.add('<div class="minigame-container"><div data-minigame="phone-chat"></div></div>', [0, 0, 844, 390]);
  panel.firstElementChild._r = [0, 0, 844, 390];
  r.run();
  r.run();
  assert.deepEqual(r.card.yields, [true], 'not released behind the call');
  assert.equal(r.card._sheetWait, true, 'no toast waits for it');
  active = false;
  r.win.MinigameFramework = { currentMinigame: null };
  panel.remove();
  r.run();
  assert.ok(!r.card.classList.contains('hud-lane-yield'), 'shown once the call is over');
  assert.deepEqual(r.card.yields, [true, false]);
  assert.equal(r.card._ringWait, false);
  r.win.close();
});

test('a shorter text arriving during the ring does not free the one that waits', () => {
  const r = scene('sideways', { timer: true, cardH: 150 });
  r.run();
  const newer = r.add('<div class="npc-bark npc-bark--phone">Agent HaX: ok</div>', null, r.host);
  newer._h = 56;
  newer.yields = [];
  newer._onLaneYield = (h) => newer.yields.push(h);
  r.run();
  assert.deepEqual([r.card.yields, newer.yields], [[true], []], 'the newer one shows, the older waits');
  let active = true;
  r.win.phoneRinger = { callActive: () => active };
  r.call.remove();
  r.run();
  r.win.MinigameFramework = { currentMinigame: { _sceneType: 'phone-chat' } };
  const panel = r.add('<div class="minigame-container"><div data-minigame="phone-chat"></div></div>', [0, 0, 844, 390]);
  panel.firstElementChild._r = [0, 0, 844, 390];
  newer.remove();   // read out its time
  r.run();
  r.run();
  assert.deepEqual(r.card.yields, [true], 'still waiting behind the call');
  panel.remove();
  active = false;
  r.win.MinigameFramework = { currentMinigame: null };
  r.run();
  assert.deepEqual(r.card.yields, [true, false]);
  r.win.close();
});

test('answered but refused: with the call on hold and nothing open the text shows', () => {
  const r = scene('sideways', { timer: true, cardH: 150 });
  r.run();
  let active = true;
  r.win.phoneRinger = { callActive: () => active };
  r.call.remove();
  r.run();
  active = false;
  r.add('<div class="incoming-call incoming-call-hold"></div>', null, r.layer);
  r.run();
  assert.deepEqual(r.card.yields, [true, false]);
  r.win.close();
});

test('a text that showed under the banner is not held when the call opens', () => {
  const r = scene('upright');
  r.run();
  r.win.phoneRinger = { callActive: () => true };
  r.call.remove();
  r.run();
  assert.deepEqual(r.card.yields, []);
  r.win.close();
});

test('the placing is steady: more passes change nothing', () => {
  const r = scene('sideways', { timer: true });
  r.run();
  const was = [r.host.style.cssText, r.toasts.style.cssText, r.layer.style.cssText];
  r.run();
  assert.deepEqual([r.host.style.cssText, r.toasts.style.cssText, r.layer.style.cssText], was);
  r.win.close();
});

test('a call on hold, a screen wide enough for both side by side and an open panel keep the lane where it was', () => {
  for (const [size, opts, panel] of [['upright', { hold: true }], ['desktop', { hold: true }], ['wide', { timer: true }], ['upright', {}, true]]) {
    const at = (withCall) => {
      const r = scene(size, opts);
      if (!withCall) r.call.remove();
      if (panel) {
        r.win.MinigameFramework = { currentMinigame: { _sceneType: 'notes' } };
        r.add('<div class="minigame-container"></div>', [0, 0, 390, 844]);
      }
      r.run();
      const t = r.win.__hudLanes.lanes.notify.top;
      r.win.close();
      return t;
    };
    assert.equal(at(true), at(false), `${size} ${JSON.stringify(opts)} panel ${!!panel}`);
  }
});

test('the boss bar\'s short layout keeps its own lane', () => {
  const at = (withCall) => {
    const r = scene('sideways', {});
    r.add('<div id="boss-bar" class="boss-bar--on"></div>', [16, 70, 600, 90]);
    if (!withCall) r.call.remove();
    r.run();
    assert.ok(r.win.__hudLanes.boss?.short, 'the short boss layout is on');
    const t = r.win.__hudLanes.lanes.notify.top;
    r.win.close();
    return t;
  };
  assert.equal(at(true), at(false));
});

test('over an open read-only note the banner sits at the foot of the screen: the lane keeps its place', () => {
  for (const size of ['upright', 'sideways']) {
    const at = (withCall) => {
      const r = scene(size);
      if (!withCall) r.call.remove();
      const { vw, vh } = r.S;
      const ov = r.add('<div class="game-confirm-overlay game-display-overlay"><div class="game-display-title">Note</div>'
        + '<button class="game-modal-close">X</button></div>', [0, 0, vw, vh]);
      ov.querySelector('.game-display-title')._r = [60, 40, vw - 60, 80];
      ov.querySelector('.game-modal-close')._r = [vw - 50, 40, vw - 10, 80];
      r.run();
      if (withCall) assert.ok(r.banner().top > vh / 2, `${size}: the banner is at the foot`);
      const t = r.win.__hudLanes.lanes.notify.top;
      r.win.close();
      return t;
    };
    assert.equal(at(true), at(false), size);
  }
});
