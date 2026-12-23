// pi1 fight view, layout item 2: in a fight on a phone held sideways (body.hud-fight, set by ui/hud.js)
// the speech line, caption, toasts and phone texts go in a column at the left, so the middle of the
// screen, where the camera keeps both fighters, stays clear. A toast block too tall for the column
// with a speech line below it goes to the mirrored column at the right, or waits (countdown paused)
// until the line ends; it never covers the speech line or the fighters, and is never dropped.
// Upright phones, an open panel, a confirm overlay and no fight keep today's full-width lanes.
// jsdom has no layout: boxes are given by hand. A toast's height is area / width plus a 40 px
// frame and button row; the speech line is two lines, 56 px; containers are where their inline styles say.
// HUD_LANES_FILE points the tests at another copy of hud-lanes.js (used to prove they fail on the old code).
// Run with: node test/js/hud-fight-column.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const file = process.env.HUD_LANES_FILE || join(here, '../../public/break_escape/js/ui/hud-lanes.js');
const lanes = await import(pathToFileURL(file).href);
const { applyLanes, computeLanes } = lanes;

const SPEECH_H = 56;
const px = (v) => parseFloat(v);

// Pill at 16, two menu buttons (menuLeft = vw - 144, bottom 74), Block/Punch at the bottom right
// (dock top vh - 98), the item tray at the bottom left
function rig(vw, vh, { fight = true } = {}) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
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
      // a clone measured at a width (cloneHeightAt), or a toast in the container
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
  const lanePauses = [];
  const toast = (area) => {
    const el = doc.createElement('div');
    el.className = 'notification info show';
    el.dataset.a = String(area);
    el._toast = { type: 'info', shownAt: clock++, duration: 5000 };
    el._onLaneYield = (hide) => lanePauses.push(hide);
    container.appendChild(el);
    return el;
  };
  const caption = () => {
    const c = add('hud-info-label', 'visible', [16, vh - 140, 300, vh - 106]);
    Object.defineProperty(c, 'scrollHeight', { value: 34, configurable: true });
    return c;
  };
  const say = (on = true) => { if (on) speech.dataset.on = '1'; else delete speech.dataset.on; };
  // a few passes, as the observers would run them while the lanes settle
  const run = (n = 4) => { for (let i = 0; i < n; i++) applyLanes(doc, win); };
  return { win, doc, container, speech, toast, caption, say, run, lanePauses };
}

const rect = (el) => el.getBoundingClientRect();
const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const middle = (vw, vh) => ({ left: vw / 2 - 64, right: vw / 2 + 64, top: vh / 2 - 80, bottom: vh / 2 + 64 });

test('fightColumnWidth and computeLanes: the column per size; no fight is unchanged', () => {
  const { fightColumnWidth } = lanes;
  assert.equal(typeof fightColumnWidth, 'function');
  const want = { 844: 294, 800: 272, 740: 242, 667: 205, 568: 200 };
  for (const [vw, w] of Object.entries(want)) assert.equal(fightColumnWidth(Number(vw)), w, `${vw} wide`);
  assert.equal(fightColumnWidth(1280), 340, 'capped at the caption column');
  assert.equal(fightColumnWidth(568, 1.5), 300, 'the floor scales with the zoom');
  const base = { vw: 844, vh: 390, compact: true, topBarBottom: 74, dockTop: 292 };
  const off = computeLanes(base);
  assert.deepEqual([off.notify.left, off.notify.width, off.message.left, off.message.width], [16, 812, 62, 720]);
  const on = computeLanes({ ...base, fightColumn: 294 });
  assert.deepEqual([on.notify.left, on.notify.width, on.message.left, on.message.width], [16, 294, 16, 294]);
  assert.equal(on.notify.top, off.notify.top);
  assert.equal(on.message.bottom, off.message.bottom);
  // a wide screen never takes it
  const wide = computeLanes({ vw: 1280, vh: 720, compact: false, fightColumn: 294 });
  assert.notEqual(wide.notify.width, 294);
});

test('844x390 in a fight: toasts, speech and caption in the column; off again when the fight ends', () => {
  const r = rig(844, 390);
  r.toast(3000);
  r.say();
  const cap = r.caption();
  r.run();
  assert.equal(r.win.__hudLanes.fightColumn, 294);
  for (const el of [r.container, r.speech]) {
    assert.equal(el.style.left, '16px', el.id);
    assert.equal(el.style.width, '294px', el.id);
  }
  assert.equal(cap.style.maxWidth, '294px', 'the caption is the column wide');
  r.doc.body.classList.remove('hud-fight');
  r.run();
  assert.equal(r.win.__hudLanes.fightColumn, 0);
  assert.equal(r.container.style.width, '812px');
  assert.equal(r.speech.style.width, '720px');
  assert.equal(cap.style.maxWidth, '', 'back to the stylesheet');
  r.win.close();
});

test('the class changes nothing upright, with a panel open, or under a confirm overlay', () => {
  const up = rig(390, 844);
  up.say();
  up.run();
  assert.equal(up.win.__hudLanes.fightColumn, 0, 'upright');
  assert.equal(up.speech.style.width, '358px');
  up.win.close();

  const panel = rig(844, 390);
  panel.say();
  panel.win.MinigameFramework = { currentMinigame: {} };
  panel.run(1);
  assert.equal(panel.win.__hudLanes.fightColumn, 0, 'a panel is open');
  assert.equal(panel.speech.style.width, '720px');
  panel.win.close();

  const confirm = rig(844, 390);
  confirm.say();
  const ov = confirm.doc.createElement('div');
  ov.className = 'game-confirm-overlay';
  confirm.doc.body.appendChild(ov);
  confirm.run();
  assert.equal(confirm.win.__hudLanes.fightColumn, 0, 'a confirm overlay shows');
  assert.equal(confirm.speech.style.width, '720px');
  ov.remove();
  confirm.run();
  assert.equal(confirm.speech.style.width, '294px', 'and back in the column when it closes');
  confirm.win.close();
});

test('a too-tall caption steps aside in a fight; it never goes full width over the fighters', () => {
  const r = rig(568, 320);
  r.say();
  r.toast(12000);
  const cap = r.caption();
  Object.defineProperty(cap, 'scrollHeight', { value: 120, configurable: true });
  cap._r = [16, 100, 216, 220];
  r.run();
  assert.equal(cap.classList.contains('hud-caption-wide'), false);
  r.win.close();
});

// The long toast and a two-line speech line at every size: never on each other or on the fighters'
// middle; the toast shows (left or right column) or waits whole, and shows once the line ends
for (const [vw, vh] of [[844, 390], [800, 360], [740, 360], [667, 375], [568, 320]]) {
  test(`${vw}x${vh}: a long toast and a two-line speech line never overlap; the toast is not lost`, () => {
    const r = rig(vw, vh);
    r.say();
    const t = r.toast(30000);
    r.run();
    const sp = rect(r.speech);
    assert.equal(sp.height, SPEECH_H, 'the speech line shows whole');
    const held = t.classList.contains('toast-short-held');
    if (!held) {
      const tb = rect(r.container);
      assert.ok(tb.height > 0, 'the toast shows');
      assert.equal(hit(tb, sp), false, `toast ${JSON.stringify(tb)} clear of speech ${JSON.stringify(sp)}`);
      assert.equal(hit(tb, lanes.fightBox({ vw, vh, column: r.win.__hudLanes.fightColumn })), false, 'clear of the fighters');
      assert.ok(tb.bottom <= vh - 98 - 8, 'above Block and Punch');
    } else {
      assert.ok(t.isConnected, 'held, still there');
      assert.equal(r.lanePauses.at(-1), true, 'its countdown is paused');
    }
    // the line ends: the toast shows, in the column, and the speech lane is empty
    r.say(false);
    r.run();
    assert.equal(t.classList.contains('toast-short-held'), false, 'shows when the line ends');
    if (held) assert.equal(r.lanePauses.at(-1), false, 'its countdown runs again');
    const tb = rect(r.container);
    assert.ok(tb.height > 0);
    assert.equal(hit(tb, middle(vw, vh)), false, 'never over the fighters\' bodies');
    r.win.close();
  });
}

test('844x390: the block that cannot sit above the speech line goes to the right column, then home after the fight', () => {
  const r = rig(844, 390);
  r.say();
  r.toast(34000);   // 156 tall at 294: from 80 (the highest clear top) to 236, and the line starts at 228
  r.run();
  assert.equal(r.win.__hudLanes.notifyAway, true, 'moved');
  assert.equal(r.container.style.left, '534px', 'the mirrored column, 16 from the right edge');
  assert.equal(r.container.style.width, '294px');
  r.doc.body.classList.remove('hud-fight');
  r.run();
  assert.equal(r.win.__hudLanes.notifyAway, false, 'back in the lane after the fight');
  assert.equal(r.container.style.left, '16px');
  assert.equal(r.container.style.width, '812px');
  r.win.close();
});

test('P136: the toast never covers the "Tap Punch" hint; it waits no longer than the speech hold, and moves once the hint goes', () => {
  const r = rig(844, 390);
  r.say();
  const t = r.toast(34000);   // would go to the right column, 534..828 from 80 down to 236
  const hint = r.doc.createElement('div');
  hint.id = 'combat-hint';
  hint._r = [600, 200, 828, 240];   // above Block and Punch, in that column
  r.doc.body.appendChild(hint);
  r.run();
  assert.ok(t.isConnected && t.classList.contains('toast-short-held'), 'held, not lost');
  assert.equal(r.win.__hudLanes.notifyAway, false, 'no clear place: it waits');
  assert.equal(r.lanePauses.at(-1), true, 'its countdown is paused');
  // the hold's cap still applies: past SPEECH_HOLD_MAX_MS it shows
  const r2 = rig(844, 390);
  r2.say();
  const t2 = r2.toast(34000);
  const h2 = r2.doc.createElement('div');
  h2.id = 'combat-hint';
  h2._r = [600, 200, 828, 240];
  r2.doc.body.appendChild(h2);
  r2.run();
  assert.ok(r2.container._speechHold, 'waiting on the speech hold');
  r2.container._speechHold.since -= lanes.SPEECH_HOLD_MAX_MS + 1;
  r2.run();
  assert.equal(t2.classList.contains('toast-short-held'), false, 'shown at the cap');
  r2.win.close();
  // the hint goes: the block moves to the right column
  hint.remove();
  r.run();
  assert.equal(t.classList.contains('toast-short-held'), false, 'shows once the hint has gone');
  assert.equal(r.win.__hudLanes.notifyAway, true);
  assert.equal(r.container.style.left, '534px');
  r.win.close();
});

test('the hold does not churn: a held toast is paused once, not released and held each pass', () => {
  const r = rig(568, 320);
  r.say();
  r.toast(30000);
  r.run(6);
  assert.deepEqual(r.lanePauses, [true]);
  r.win.close();
});

// Phone texts in the column (live proof, 23 Dec): one at a time, the older ones paused
const texts = (r, n, h = 50) => {
  const box = r.doc.createElement('div');
  box.id = 'npc-bark-container';
  const pauses = [];
  const els = Array.from({ length: n }, (_, i) => {
    const e = r.doc.createElement('div');
    e.className = 'npc-bark npc-bark--phone';
    const mine = [16, 80, 216, 80 + h];
    Object.defineProperty(e, '_r', { get: () => (e.classList.contains('hud-lane-yield') ? [0, 0, 0, 0] : mine) });
    e._onLaneYield = (hide) => pauses.push([i, hide]);
    box.appendChild(e);
    return e;
  });
  r.doc.body.appendChild(box);
  return { els, pauses, shown: () => els.map((e, i) => (e.classList.contains('hud-lane-yield') ? null : i)).filter((i) => i !== null) };
};

test('two texts in a fight: only the newest shows, the older one waits once and comes back after', () => {
  const r = rig(844, 390);
  const t = texts(r, 2);
  r.run();
  assert.deepEqual(t.shown(), [1]);
  assert.deepEqual(t.pauses, [[0, true]], 'paused once, no churn');
  r.doc.body.classList.remove('hud-fight');
  r.run();
  assert.deepEqual(t.shown(), [0, 1], 'both after the fight');
  assert.deepEqual(t.pauses.at(-1), [0, false], 'its countdown runs again');
  r.win.close();
});

test('a caption that fits beside the newest text stays, however many older texts wait', () => {
  const r = rig(844, 390);
  const cap = r.caption();
  cap._r = [16, 250, 200, 274];
  const t = texts(r, 3);
  r.run();
  assert.deepEqual(t.shown(), [2]);
  assert.equal(cap.classList.contains('hud-lane-yield'), false);
  r.win.close();
});

test('568x320: a text taller than the lane waits, paused once, and shows after the fight; one that fits shows', () => {
  const r = rig(568, 320);
  const t = texts(r, 1, 150);
  r.run();
  assert.deepEqual(t.shown(), []);
  assert.deepEqual(t.pauses, [[0, true]]);
  r.doc.body.classList.remove('hud-fight');
  r.run();
  assert.deepEqual(t.shown(), [0]);
  r.win.close();
  const ok = rig(568, 320);
  const fits = texts(ok, 1, 97);
  ok.run();
  assert.deepEqual(fits.shown(), [0]);
  ok.win.close();
});

test('a text added to a clipped lane lays the lanes out again, with no size change to report', async () => {
  const r = rig(568, 320);
  const t = texts(r, 1);
  r.win.ResizeObserver = undefined;
  const { stop } = lanes.startHudLanes(r.doc, r.win);
  const settle = () => new Promise((res) => setTimeout(res, 120));
  await settle();
  assert.deepEqual(t.shown(), [0]);
  const box = r.doc.getElementById('npc-bark-container');
  const e = r.doc.createElement('div');
  e.className = 'npc-bark npc-bark--phone';
  e._r = [16, 138, 216, 188];
  box.appendChild(e);
  await settle();
  assert.deepEqual(t.shown(), [], 'the older text made way');
  assert.equal(e.classList.contains('hud-lane-yield'), false, 'the new one shows');
  stop();
  r.win.close();
});

test('P134/P135 fightLineLimit: whole lines that fit the budget with the frame, rounded down, never over', () => {
  const { fightLineLimit } = lanes;
  assert.equal(typeof fightLineLimit, 'function');
  assert.equal(fightLineLimit({ budget: 180, chrome: 55, lineH: 25 }), 4, '55 + 125 = 180 leaves no spare px: four');
  assert.equal(fightLineLimit({ budget: 181, chrome: 55, lineH: 25 }), 5);
  assert.equal(fightLineLimit({ budget: 152, chrome: 24, lineH: 16.8 }), 7, '24 + 117.6 = 141.6');
  assert.equal(fightLineLimit({ budget: 100, chrome: 24, lineH: 16.8 }), 4);
  assert.equal(fightLineLimit({ budget: 40, chrome: 55, lineH: 25 }), 1, 'never below one (the card then waits)');
  assert.equal(fightLineLimit({ budget: 2000, chrome: 24, lineH: 16.8 }), 10, 'capped');
  assert.equal(fightLineLimit({ budget: 180, chrome: 55, lineH: 0 }), null);
  assert.equal(fightLineLimit({ budget: 180, chrome: NaN, lineH: 25 }), null);
  // never a card taller than the budget, at any budget the column has
  for (let budget = 60; budget <= 400; budget++) {
    for (const [chrome, lineH] of [[55, 25], [55.4, 24.6], [24, 16.8], [30, 19.2]]) {
      const n = fightLineLimit({ budget, chrome, lineH });
      if (chrome + Math.ceil(lineH) > budget - 1) { assert.equal(n, 1, 'not even one line: one'); continue; }
      assert.ok(chrome + Math.ceil(n * lineH) <= budget - 1, `${budget} ${chrome} ${lineH}: ${n}`);
      assert.ok(chrome + Math.ceil((n + 1) * lineH) > budget - 1 || n === 10, 'and the most that fit');
    }
  }
});

test('P134/P135: in a fight the limits go on body from the lane budget and the cards, and come off after', () => {
  const r = rig(844, 390);   // notify top 82, lanes' bottom 284: budget floor(202 * 0.95) = 191
  const box = r.doc.createElement('div');
  box.id = 'npc-bark-container';
  const card = r.doc.createElement('div');
  card.className = 'npc-bark npc-bark--phone';
  card._r = [16, 82, 310, 212];   // 130 tall: three lines of 25 and 55 of frame and buttons
  const words = r.doc.createElement('span');
  words.className = 'npc-bark-text';
  words.style.lineHeight = '25px';
  words._r = [24, 90, 302, 165];
  card.appendChild(words);
  box.appendChild(card);
  r.doc.body.appendChild(box);
  const line = r.doc.createElement('div');
  line.className = 'npc-bark npc-bark--speech';
  line._r = [16, 200, 310, 284];   // 84 tall: 60 of words at 16.8 and 24 of frame
  const said = r.doc.createElement('span');
  said.className = 'npc-bark-text';
  said.style.lineHeight = '16.8px';
  said._r = [28, 212, 298, 272];
  line.appendChild(said);
  r.speech.appendChild(line);
  r.run();
  const body = r.doc.body.style;
  assert.equal(body.getPropertyValue('--fight-text-lines'), '5', '55 + 125 = 180 <= 190');
  assert.equal(body.getPropertyValue('--fight-speech-lines'), '9', '24 + 152 = 176 <= 190');
  // the text steps aside: its limit is kept for this screen size
  card.classList.add('hud-lane-yield');
  card._r = [0, 0, 0, 0];
  words._r = [0, 0, 0, 0];
  r.run();
  assert.equal(body.getPropertyValue('--fight-text-lines'), '5');
  r.doc.body.classList.remove('hud-fight');
  r.run();
  assert.equal(body.getPropertyValue('--fight-text-lines'), '', 'off after the fight');
  assert.equal(body.getPropertyValue('--fight-speech-lines'), '');
  r.win.close();
});

// One phone text with its words; heights in screen px, as the rects give them under the container's zoom.
// The computed clamp is css/npc-barks.css's (jsdom has none of its own): the property from 381px high, else
// three lines, two up to 340px.
function fightText(r, { chrome, lineH, lines, zoom = 1 }) {
  const box = r.doc.createElement('div');
  box.id = 'npc-bark-container';
  box.dataset.zoom = String(zoom);   // jsdom has no zoom: given through getComputedStyle below
  const card = r.doc.createElement('div');
  card.className = 'npc-bark npc-bark--phone';
  const words = r.doc.createElement('span');
  words.className = 'npc-bark-text';
  words.style.lineHeight = `${lineH}px`;
  const clamp = () => (r.win.innerHeight <= 340 ? 2 : r.win.innerHeight <= 380 ? 3
    : Number(r.doc.body.style.getPropertyValue('--fight-text-lines')) || 4);
  const tall = () => Math.min(lines, clamp()) * lineH * Number(box.dataset.zoom);
  const gone = () => card.classList.contains('hud-lane-yield');
  Object.defineProperty(card, '_r', { get: () => (gone() ? [0, 0, 0, 0]
    : [16, 82, 310, 82 + chrome * Number(box.dataset.zoom) + tall()]) });
  Object.defineProperty(words, '_r', { get: () => (gone() ? [0, 0, 0, 0] : [24, 90, 302, 90 + tall()]) });
  const real = r.win.getComputedStyle.bind(r.win);
  r.win.getComputedStyle = (el, ...a) => {
    const cs = real(el, ...a);
    if (el === box) Object.defineProperty(cs, 'zoom', { value: box.dataset.zoom, configurable: true });
    if (el === words) Object.defineProperty(cs, 'webkitLineClamp', { value: String(clamp()), configurable: true });
    return cs;
  };
  card.appendChild(words);
  box.appendChild(card);
  r.doc.body.appendChild(box);
  const resize = (vw, vh) => {
    Object.defineProperty(r.win, 'innerWidth', { value: vw, configurable: true });
    Object.defineProperty(r.win, 'innerHeight', { value: vh, configurable: true });
    r.doc.getElementById('combat-buttons')._r = [vw - 200, vh - 98, vw - 16, vh - 16];
    r.doc.getElementById('inventory-container')._r = [16, vh - 80, 300, vh - 8];
  };
  const limit = () => r.doc.body.style.getPropertyValue('--fight-text-lines');
  return { box, card, words, gone, resize, limit, height: () => chrome * Number(box.dataset.zoom) + tall() };
}

for (const zoom of [1.25, 1.5]) {
  const lines = zoom === 1.25 ? 4 : 3;
  test(`P134: under a HUD zoom of ${zoom} the line height is zoomed like the card (932 wide, budget 200)`, () => {
    const r = rig(932, 399);
    // frame and buttons 55, lines of 21.6, both before the zoom
    const t = fightText(r, { chrome: 55, lineH: 21.6, lines: 12, zoom });
    r.run();
    const L = r.win.__hudLanes.lanes;
    assert.equal(Math.floor((399 - L.message.bottom - L.notify.top) * 0.95), 200, 'the budget');
    assert.equal(t.limit(), String(lines));
    assert.ok(t.height() <= 200, `${t.height()} in 200`);
    assert.equal(t.gone(), false, 'the text shows');
    r.win.close();
  });
}

test('P134: a text that stepped aside comes back after the screen gets shorter', () => {
  const r = rig(932, 430);
  const t = fightText(r, { chrome: 55, lineH: 25, lines: 12 });
  r.run();
  const before = t.height();
  assert.equal(t.gone(), false);
  r.say();
  const toast = r.toast(60000);
  r.run();
  // it makes way, its height saved at this size
  assert.equal(t.gone(), true);
  assert.equal(t.card._laneH, before);
  t.resize(932, 370);
  r.run();
  toast.remove();
  r.say(false);
  r.run();
  assert.equal(t.gone(), false, `back, saved ${t.card._laneH}`);
  assert.ok(t.height() < before, 'shorter than before');
  // but not one truly taller than the budget: here not one line fits
  t.card._laneH = t.height();
  t.card.classList.add('hud-lane-yield');
  t.resize(568, 200);
  r.run();
  assert.equal(t.gone(), true);
  r.win.close();
});

test('P134: a text that stepped aside before the fight, at the other layout\'s height, shows once it has the lane', () => {
  const r = rig(844, 390, { fight: false });
  const t = fightText(r, { chrome: 55, lineH: 21.6, lines: 12 });
  r.run();
  // as yieldable left it out of a fight: beside the face, unclamped, taller than the column's lane
  t.card._laneH = 230;
  t.card.classList.add('hud-lane-yield');
  r.doc.body.classList.add('hud-fight');
  r.say();
  r.run();
  assert.equal(t.gone(), true, 'not while a speech line is up');
  r.say(false);
  r.run();
  assert.equal(t.gone(), false, 'back');
  assert.equal(t.limit(), '5');
  assert.equal(t.card._laneH, t.height(), 'at the height measured in the fight');
  r.win.close();
});

test('P134: a hidden text\'s line height given as a plain number does not bring it back early', () => {
  const r = rig(932, 430);
  const t = fightText(r, { chrome: 55, lineH: 25, lines: 12 });
  r.run();
  t.words.style.lineHeight = '1.2';
  t.card._laneH = 260;
  t.card.classList.add('hud-lane-yield');
  r.say();
  const toast = r.toast(60000);
  for (let i = 1; i <= 4; i++) { r.run(1); assert.equal(t.gone(), true, `still aside on pass ${i}`); }
  assert.equal(t.card._laneH, 55 + 5 * 25, 'capped with the line height measured when it showed');
  toast.remove();
  r.win.close();
});

test('P134: a text that stepped aside comes back after the zoom drops', () => {
  const r = rig(932, 430);
  const t = fightText(r, { chrome: 55, lineH: 25, lines: 12, zoom: 1.5 });
  r.run();
  // as yieldable left it, under a much larger zoom than the screen now has room for
  t.card._laneH = 260;
  t.card.classList.add('hud-lane-yield');
  t.box.dataset.zoom = '1';
  t.resize(900, 430);   // the lane's width changes with the zoom
  r.run();
  assert.equal(t.gone(), false);
  r.win.close();
});

test('P134: a phone text shows five lines at most; a speech line keeps the higher cap', () => {
  assert.equal(lanes.FIGHT_TEXT_LINES_MAX, 5);
  const r = rig(932, 430);
  const t = fightText(r, { chrome: 55, lineH: 21.6, lines: 8 });
  const line = r.doc.createElement('div');
  line.className = 'npc-bark npc-bark--speech';
  line._r = [16, 200, 310, 284];
  const said = r.doc.createElement('span');
  said.className = 'npc-bark-text';
  said.style.lineHeight = '16.8px';
  said._r = [28, 212, 298, 272];
  line.appendChild(said);
  r.speech.appendChild(line);
  r.run();
  assert.equal(t.limit(), '5');
  assert.ok(Number(r.doc.body.style.getPropertyValue('--fight-speech-lines')) > 5);
  r.win.close();
});

test('lanes.sideways, read by player-damage-interrupt.js: short sideways phones only', () => {
  for (const [vw, vh, want] of [[568, 320, true], [844, 390, true], [390, 844, false], [1280, 720, false]]) {
    const r = rig(vw, vh);
    r.run(1);
    assert.equal(r.win.__hudLanes.lanes.sideways, want, `${vw}x${vh}`);
    r.win.close();
  }
});

test('css: a whole toast runs under the X in the column only without a title', () => {
  const css = readFileSync(new URL('../../public/break_escape/css/notifications.css', import.meta.url), 'utf8');
  const sels = css.match(/body\.hud-compact\.hud-fight \.notification\.whole[^{]*\{/g) || [];
  assert.equal(sels.length, 2);
  for (const s of sels) assert.match(s, /:not\(\.placed-over-panel\):not\(:has\(\.notification-title\)\)/);
});

test('css: in the column a toast\'s words are 14px, six lines at most (four at 568x320); a whole, brief or copied one is never cut', () => {
  const css = readFileSync(new URL('../../public/break_escape/css/notifications.css', import.meta.url), 'utf8');
  const col = 'body.hud-compact.hud-fight .notification:not(.placed-over-panel)';
  const start = css.indexOf(`${col} .notification-message {`);
  assert.ok(start > css.indexOf('@media (orientation: landscape) and (max-height: 500px)'));
  assert.match(css.slice(start, start + 200), /font-size: 14px;/);
  const cut = `${col}:not(.verbatim):not(.whole):not(.brief) .notification-message {`;
  const short = css.indexOf('@media (orientation: landscape) and (max-height: 340px)');
  const first = css.indexOf(cut);
  assert.ok(first > start && first < short);
  assert.match(css.slice(first, short), /\n\s*line-clamp: 8;/);
  assert.match(css.slice(css.indexOf(cut, short)), /^[^}]*\n\s*line-clamp: 4;/);
});

test('css: in the column a text\'s words take the whole width, buttons under them, only on a short sideways phone', () => {
  const css = readFileSync(new URL('../../public/break_escape/css/npc-barks.css', import.meta.url), 'utf8');
  const start = css.indexOf('body.hud-compact.hud-fight .npc-bark--phone {');
  assert.ok(start > 0);
  assert.match(css.slice(0, start), /@media \(orientation: landscape\) and \(max-height: 500px\) \{\s*$/);
  const block = css.slice(start, start + 900);
  assert.match(block, /flex-wrap: wrap;/);
  assert.match(block, /\.npc-bark-avatar \{\s*display: none;/);
  assert.match(block, /\.npc-bark-text \{\s*order: -1;\s*flex: 1 0 100%;/);
  assert.match(block, /line-clamp: 3;/);
});

test('css: in the column a speech line drops the face, the arrow and the wide frame, the lane\'s line limit (six, four at 568x320, without it)', () => {
  const css = readFileSync(new URL('../../public/break_escape/css/npc-barks.css', import.meta.url), 'utf8');
  const start = css.indexOf('body.hud-compact.hud-fight .npc-bark--speech {');
  assert.ok(start > css.indexOf('@media (orientation: landscape) and (max-height: 500px)'));
  const short = css.indexOf('@media (orientation: landscape) and (max-height: 340px)');
  const block = css.slice(start, short);
  assert.match(block, /border-width: var\(--ui-square-px, 2px\);/);
  assert.match(block, /:is\(\.npc-bark-avatar, \.npc-bark-arrow\) \{\s*display: none;/);
  // P135: as many lines as fit the lane budget (ui/hud-lanes.js sets the property)
  assert.match(block, /-webkit-line-clamp: var\(--fight-speech-lines, 6\);\s*line-clamp: var\(--fight-speech-lines, 6\);\s*font-size: 14px;/);
  assert.match(css.slice(short), /\.npc-bark--speech \.npc-bark-text \{\s*-webkit-line-clamp: var\(--fight-speech-lines, 4\);\s*line-clamp: var\(--fight-speech-lines, 4\);/);
});
