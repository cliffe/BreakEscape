// Short viewport, no panel, a toast block too tall for the room above the dock and no clear place for it
// (follow-up to toast-dock-clip.test.mjs, backlog 56): only the newest toast shows. The older ones are held
// through the lanes' own yield (class hud-lane-yield, el._onLaneYield pauses the countdown) and show again
// when the newer one goes. A newest toast that is itself too tall overlaps the dock with pointer-events none.
// jsdom has no layout: every box is given by hand and a toast's height is its data-h.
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
const { applyLanes } = await import(target);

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
  const add = (id, cls, r) => {
    const el = doc.createElement('div');
    if (id) el.id = id;
    if (cls) el.className = cls;
    if (r) el._r = r;
    doc.body.appendChild(el);
    return el;
  };
  for (const [id, cls, r] of boxes) add(id, cls, r);
  const container = add('notification-container', '', null);
  let clock = 1000;
  const toast = (h) => {
    const el = doc.createElement('div');
    el.className = 'notification success show';
    el.dataset.h = String(h);
    el._toast = { type: 'success', shownAt: clock++, duration: 5000 };
    el.yields = [];   // what notifications.js would be told: true pauses the countdown, false gives the time back
    el._onLaneYield = (hidden) => el.yields.push(hidden);
    container.appendChild(el);
    return el;
  };
  const close = (el) => { el._toast.closing = true; el.remove(); };
  return { win, doc, container, toast, close, add };
}

// 844x390 as live (see toast-dock-clip.test.mjs). The caption fills the space between the top bar and the
// dock, so there is no clear place for the block: it stays in the lane, 184 to 274 (90 px) above the dock.
const LANDSCAPE = [
  [null, 'objectives-panel', [22, 16, 498, 68]],
  ['toggle-buttons-container', '', [700, 16, 830, 72]],
  ['scenario-timer-display', '', [337, 92, 507, 176]],
  ['inventory-container', '', [290, 282, 420, 370]],
  ['player-hud-buttons', '', [640, 282, 830, 370]]
];
const CAPTION = ['hud-info-label', 'visible', [8, 76, 836, 270]];
const shown = (t) => !t.classList.contains('hud-lane-yield');

test('(a) no clear place: only the newest of two toasts shows, the older is held and shows again when the newest goes', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const older = r.toast(50);
  const newer = r.toast(50);   // 50 + 10 + 50 = 110 > 90
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, false, 'no clear place: the block stays in the lane');
  assert.equal(shown(newer), true, 'the newest shows');
  assert.equal(shown(older), false, 'the older is held');
  assert.equal(older.classList.contains('toast-short-held'), true);
  assert.deepEqual(older.yields, [true], 'its countdown was told to pause once');
  assert.deepEqual(newer.yields, [], 'the newest was never touched');
  applyLanes(r.doc, r.win);
  applyLanes(r.doc, r.win);
  assert.equal(shown(older), false, 'later passes keep it held (the lanes do not bring it back on their own)');
  assert.deepEqual(older.yields, [true], 'and do not pause it again');
  assert.equal(r.container.dataset.dockOverlap, undefined, 'the newest fits alone: no pass-through');
  r.close(newer);
  applyLanes(r.doc, r.win);
  assert.equal(shown(older), true, 'the older shows again');
  assert.equal(older.classList.contains('toast-short-held'), false);
  assert.deepEqual(older.yields, [true, false], 'its countdown was told to carry on');
  r.win.close();
});

test('(a) three toasts: the newest shows, then the next newest of those held, nothing dropped', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const [a, b, c] = [r.toast(50), r.toast(50), r.toast(50)];
  applyLanes(r.doc, r.win);
  assert.deepEqual([a, b, c].map(shown), [false, false, true]);
  r.close(c);
  applyLanes(r.doc, r.win);
  assert.deepEqual([a, b].map(shown), [false, true], 'two do not fit together: the newer of the held shows');
  r.close(b);
  applyLanes(r.doc, r.win);
  assert.equal(shown(a), true);
  assert.deepEqual(a.yields, [true, false]);
  r.win.close();
});

test('(b) a single toast taller than the room overlaps the dock and passes taps through', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const t = r.toast(115);   // room is 90
  applyLanes(r.doc, r.win);
  assert.equal(r.container.style.pointerEvents, 'none', 'the container passes taps');
  assert.equal(t.style.pointerEvents, 'none', 'and so does the toast');
  assert.equal(t.classList.contains('toast-dock-overlap'), true);
  assert.equal(r.container.style.maxHeight, 'none', 'not cut off at the dock, and no scrolling');
  assert.equal(shown(t), true);
  assert.deepEqual(t.yields, [], 'a lone toast is never held');
  r.win.close();
});

test('(b) two toasts, the newest alone too tall: the newest overlaps the dock with pointer-events none, the older is held', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const older = r.toast(50);
  const newer = r.toast(115);
  applyLanes(r.doc, r.win);
  assert.equal(shown(older), false);
  assert.equal(newer.style.pointerEvents, 'none');
  assert.equal(r.container.style.pointerEvents, 'none');
  r.win.close();
});

test('(c) 1280x800 and 390x844: two toasts both show, nothing is held, no pass-through', () => {
  const wide = rig(1280, 800, [
    ['scenario-timer-display', '', [550, 20, 730, 80]],
    ['inventory-container', '', [300, 700, 700, 790]],
    ['player-hud-buttons', '', [1000, 700, 1260, 790]]
  ]);
  const portrait = rig(390, 844, [
    [null, 'objectives-panel', [8, 16, 300, 68]],
    ['scenario-timer-display', '', [110, 92, 280, 176]],
    ['inventory-container', '', [60, 760, 330, 836]]
  ]);
  for (const r of [wide, portrait]) {
    const ts = [r.toast(115), r.toast(115)];
    applyLanes(r.doc, r.win);
    applyLanes(r.doc, r.win);
    assert.deepEqual(ts.map(shown), [true, true]);
    assert.equal(r.container.querySelectorAll('.toast-short-held, .toast-dock-overlap').length, 0);
    assert.equal(r.container.style.pointerEvents, '');
    assert.equal(r.container.dataset.dockOverlap, undefined);
    assert.deepEqual(ts.map(t => t.yields), [[], []]);
    r.win.close();
  }
});

test('(c) 844x390 where a clear place exists: the block moves as before, nothing held', () => {
  const r = rig(844, 390, LANDSCAPE);
  const ts = [r.toast(115)];   // taller than the 90 px room, and a place beside the countdown fits it
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, true, 'moved to a clear place');
  assert.deepEqual(ts.map(shown), [true]);
  assert.equal(r.container.querySelectorAll('.toast-short-held').length, 0);
  assert.equal(r.container.style.pointerEvents, '');
  r.win.close();
});

test('(d) the hold clears when the block later fits (the newest goes)', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const older = r.toast(50);
  const newer = r.toast(115);
  applyLanes(r.doc, r.win);
  assert.equal(shown(older), false);
  assert.equal(r.container.style.pointerEvents, 'none');
  r.close(newer);
  applyLanes(r.doc, r.win);
  assert.equal(shown(older), true);
  assert.equal(older.classList.contains('toast-short-held'), false);
  assert.equal(r.container.style.pointerEvents, '', 'the container takes events again');
  assert.equal(r.container.dataset.dockOverlap, undefined);
  assert.equal(r.container.querySelectorAll('.toast-dock-overlap').length, 0);
  assert.equal(older.style.pointerEvents, '');
  r.win.close();
});

test('(d) the hold clears when the held toast itself closes: nothing is left held', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const older = r.toast(50);
  const newer = r.toast(50);
  applyLanes(r.doc, r.win);
  assert.equal(shown(older), false);
  r.close(older);
  applyLanes(r.doc, r.win);
  assert.equal(shown(newer), true);
  assert.equal(r.container.querySelectorAll('.toast-short-held').length, 0);
  r.win.close();
});

// The stylesheet gives .notification-action and .notification-close pointer-events: auto, so only an
// inline none on a button over a dock button lets the tap through. jsdom has no stylesheet: the
// buttons start with no inline value and their boxes are given by hand.
function withButtons(t) {
  const mk = (cls, r) => {
    const b = t.ownerDocument.createElement('button');
    b.className = cls;
    b._r = r;
    t.appendChild(b);
    return b;
  };
  return {
    action: mk('notification-action', [300, 290, 380, 310]),   // over the inventory (290,282 to 420,370)
    close: mk('notification-close', [800, 190, 820, 210])      // above the dock
  };
}

test('(e) overlap: an action button over the dock passes taps, a close button above it stays tappable, both restored after', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const t = r.toast(115);
  const { action, close } = withButtons(t);
  applyLanes(r.doc, r.win);
  assert.equal(t.style.pointerEvents, 'none');
  assert.equal(action.style.pointerEvents, 'none', 'the button over the dock lets the tap through');
  assert.equal(close.style.pointerEvents, '', 'the close button above the dock keeps its value');
  applyLanes(r.doc, r.win);
  assert.equal(action.style.pointerEvents, 'none', 'and keeps it on later passes');
  t.dataset.h = '50';   // the block fits again
  t._hudLaneH = null;
  applyLanes(r.doc, r.win);
  assert.equal(action.style.pointerEvents, '', 'restored once the overlap ends');
  assert.equal(action.dataset.dockPassthrough, undefined);
  assert.equal(close.style.pointerEvents, '');
  r.win.close();
});

test('(e) leaving the overlap does not undo the none a toast being removed was given', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const t = r.toast(115);
  const { action } = withButtons(t);
  applyLanes(r.doc, r.win);
  assert.equal(action.style.pointerEvents, 'none');
  t._toast.closing = true;   // removeNotification: closing, and none on the toast and its buttons
  t.style.pointerEvents = 'none';
  r.toast(50);
  applyLanes(r.doc, r.win);
  assert.equal(t.style.pointerEvents, 'none');
  assert.equal(action.style.pointerEvents, 'none');
  r.win.close();
});

test('(f) a finished-task toast is shown instead of a newer ordinary one, which is held', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const brief = r.toast(50);
  brief.classList.add('brief');
  const ordinary = r.toast(50);
  applyLanes(r.doc, r.win);
  assert.deepEqual([brief, ordinary].map(shown), [true, false]);
  assert.deepEqual(ordinary.yields, [true]);
  r.close(brief);
  applyLanes(r.doc, r.win);
  assert.equal(shown(ordinary), true, 'the ordinary one shows once the task line has gone');
  r.win.close();
});

test('(d) a toast that stops overlapping the dock gets its taps back while the block still needs the hold', () => {
  const r = rig(844, 390, [...LANDSCAPE, CAPTION]);
  const a = r.toast(50);
  const big = r.toast(115);
  applyLanes(r.doc, r.win);
  assert.equal(big.style.pointerEvents, 'none');
  const small = r.toast(50);   // newest now: it fits alone, so the big one is held and nothing overlaps
  applyLanes(r.doc, r.win);
  assert.deepEqual([a, big, small].map(shown), [false, false, true]);
  assert.equal(r.container.style.pointerEvents, '');
  assert.equal(big.style.pointerEvents, '');
  r.win.close();
});
