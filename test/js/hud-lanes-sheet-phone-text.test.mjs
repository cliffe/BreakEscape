// A phone held sideways with the objectives sheet open (ph07, m04): the lane under the sheet clipped HaX's
// four-line text mid-line, and the countdown beside the sheet covered the music and menu buttons. Now the
// text shows whole lines (--sheet-text-lines), the sheet gives way for two (--sheet-max-h), and the
// countdown stands under the buttons. jsdom has no layout: the fake boxes follow the two vars as the CSS
// (css/npc-barks.css, css/objectives.css) does. HUD_LANES_FILE points it at another copy (to prove it fails on the old code).
// Run with: node test/js/hud-lanes-sheet-phone-text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const target = process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(here, '../../public/break_escape/js/ui/hud-lanes.js')).href;
const lanes = await import(target);
const { applyLanes } = lanes;

const LINE = 25.2;      // 18px GNF at line-height 1.4
const FRAME = 12;       // compact padding 4px top and bottom, 2px border
const FACE = 36;        // the 32px face and its 2px border: the row's floor
const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Sizes: the sheet's natural bottom (50vh below a 14px top), the dock's top and the buttons' box, as at
// 844x390 (ph07: Block and Punch at about 292), 667x375 and 568x320
const SIZES = {
  '844x390': { vw: 844, vh: 390, sheetBottom: 209, dockTop: 292, buttons: [700, 4, 836, 44] },
  '667x375': { vw: 667, vh: 375, sheetBottom: 201, dockTop: 280, buttons: [540, 4, 659, 44] },
  '568x320': { vw: 568, vh: 320, sheetBottom: 174, dockTop: 212, buttons: [440, 4, 560, 40] },
};

// zoom: the HUD zoom (--hud-zoom on a dpr-2 phone: 1, 1.25 Larger/Largest, 1.5 Largest/Largest), applied to
// the sheet, the texts, the buttons and the dock as the CSS zoom does. clockHeight 0: no countdown; r.clock.h
// changes the countdown's height between passes. dockTop overrides the size's (screen px).
function scene(size, { lines = 4, clockHeight = 84, fight = false, zoom = 1, dockTop: dockAt = null } = {}) {
  const { vw, vh } = SIZES[size];
  const z = zoom;
  const sheetBottom = 14 + (SIZES[size].sheetBottom - 14) * z;
  const dockTop = dockAt ?? Math.round(vh - (vh - SIZES[size].dockTop) * z);
  const [bl, bt, br, bb] = SIZES[size].buttons;
  const buttons = [bl, bt, br, bt + (bb - bt) * z];
  const clock = { h: clockHeight };
  const win = new JSDOM('<!doctype html><html><body class="hud-compact"></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const doc = win.document;
  if (fight) doc.body.classList.add('hud-fight');
  const realGcs = win.getComputedStyle.bind(win);
  let zoomed = [];
  win.getComputedStyle = (el, p) => {
    const cs = realGcs(el, p);
    if (z === 1 || !zoomed.includes(el)) return cs;
    return new Proxy(cs, { get(t, k) {
      if (k === 'zoom') return String(z);
      const v = Reflect.get(t, k);
      return typeof v === 'function' ? v.bind(t) : v;
    } });
  };
  const rect = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
  const sheetOpen = () => !!doc.querySelector('.objectives-panel.objectives-sheet');
  // The words: all their lines, or the clamp's when the sheet is open (two without the var)
  const shownLines = () => {
    if (!sheetOpen() || doc.body.classList.contains('hud-fight')) return lines;
    return Math.min(lines, parseInt(doc.body.style.getPropertyValue('--sheet-text-lines'), 10) || 2);
  };
  win.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'scenario-timer-display') {
      const w = Math.min(170, parseFloat(this.style.maxWidth) || Infinity);
      const left = this.style.left ? parseFloat(this.style.left) : (vw - w) / 2;
      const top = this.style.top ? parseFloat(this.style.top) : 92;
      return clock.h ? rect(left, top, left + w, top + clock.h) : rect(0, 0, 0, 0);
    }
    if (this.classList.contains('objectives-sheet')) {
      const room = parseFloat(this.style.getPropertyValue('--sheet-clock-room')) || 0;
      const max = parseFloat(this.style.getPropertyValue('--sheet-max-h'));
      const bottom = Number.isFinite(max) ? Math.min(sheetBottom, 14 + max * z) : sheetBottom;
      // The margins and the room for the countdown are CSS px inside the sheet's zoom
      return rect(16 * z, 14, vw - (16 + room) * z, bottom);
    }
    if (this.classList.contains('npc-bark')) {
      const top = (parseFloat(this.parentElement.style.top) || 0) * z;   // the lane writes CSS px inside the zoom
      return rect(16, top, vw - 16, top + (FRAME + Math.max(FACE, shownLines() * LINE)) * z);
    }
    if (this.classList.contains('npc-bark-text')) return rect(80, 0, 600, shownLines() * LINE * z);
    if (this.classList.contains('npc-bark-avatar')) return rect(30, 0, 30 + FACE * z, FACE * z);
    if (this.classList.contains('npc-bark-open')) return rect(620, 0, 680, 26 * z);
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
  const timer = add('<div id="scenario-timer-display"></div>');
  if (!clockHeight) timer.classList.add('hidden');
  const menu = add('<div id="toggle-buttons-container"></div>', buttons);
  const panel = add('<div class="objectives-panel objectives-sheet"></div>');
  add('<div id="inventory-container"></div>', [200, dockTop, 450, vh]);
  add('<div id="notification-container"></div>');
  const host = add('<div id="npc-bark-container"></div>');
  zoomed = [panel, host];
  const text = () => add(`<div class="npc-bark npc-bark--phone" style="padding-top:4px;padding-bottom:4px;border-top-width:2px;border-bottom-width:2px;border-style:solid">
      <img class="npc-bark-avatar"><div class="npc-bark-text" style="line-height:${LINE}px">Agent HaX: ...</div><button class="npc-bark-open">Open</button></div>`, null, host);
  // The words' whole height, whatever the clamp shows
  Object.defineProperty(win.HTMLElement.prototype, 'scrollHeight', { configurable: true,
    get() { return this.classList.contains('npc-bark-text') ? lines * LINE : 0; } });
  return { win, doc, timer, menu, panel, host, text, clock, dockTop, z };
}

// The card shows whole and its last line is whole: its height is the frame and n lines (or the face row)
function assertWhole(r, label) {
  const card = r.host.querySelector('.npc-bark:not(.hud-lane-yield)');
  assert.ok(card, `${label}: the text shows`);
  const h = card.getBoundingClientRect().height;
  const max = parseFloat(r.host.style.maxHeight) * (r.z || 1);   // CSS px inside the zoom
  assert.ok(h <= max, `${label}: card ${h}px is cut by the lane's ${max}px`);
  return h;
}

for (const size of Object.keys(SIZES)) {
  test(`${size}: a four-line text under the open sheet shows whole, at two lines or more`, () => {
    const r = scene(size);
    r.text();
    applyLanes(r.doc, r.win);
    applyLanes(r.doc, r.win);   // the observers' next pass, after the sheet gave way
    const h = assertWhole(r, size);
    // 568x320: the countdown under the buttons ends at 132, so the lane holds one line (the sheet gave way to it)
    const want = size === '568x320' ? 1 : 2;
    assert.ok(h >= FRAME + Math.max(FACE, want * LINE) - 0.01, `${size}: at least ${want} lines (${h}px)`);
    r.win.close();
  });

  test(`${size}: the countdown beside the sheet stays under the music and menu buttons`, () => {
    const r = scene(size);
    r.text();
    applyLanes(r.doc, r.win);
    const c = r.timer.getBoundingClientRect();
    const b = r.menu.getBoundingClientRect();
    assert.equal(r.timer.getAttribute('data-hud-away'), 'sheet');
    assert.ok(!meets(c, b), `${size}: countdown ${JSON.stringify(c)} covers the buttons ${JSON.stringify(b)}`);
    assert.ok(!meets(c, r.panel.getBoundingClientRect()), `${size}: countdown covers the sheet`);
    assert.equal(r.timer.style.pointerEvents, '', 'taps are not caught over the game');
    assert.ok(c.bottom < SIZES[size].dockTop, `${size}: above the dock`);
    r.win.close();
  });

  test(`${size}: steady: another pass writes nothing on the sheet or body`, async () => {
    const r = scene(size);
    r.text();
    applyLanes(r.doc, r.win);
    applyLanes(r.doc, r.win);
    let writes = 0;
    const mo = new r.win.MutationObserver((l) => { writes += l.length; });
    mo.observe(r.panel, { attributes: true, attributeFilter: ['style'] });
    mo.observe(r.doc.body, { attributes: true, attributeFilter: ['style'] });
    applyLanes(r.doc, r.win);
    applyLanes(r.doc, r.win);
    await new Promise(res => setTimeout(res, 20));
    assert.equal(writes, 0);
    mo.disconnect();
    r.win.close();
  });
}

test('a one-line text fits as it is: the sheet keeps its height', () => {
  const r = scene('844x390', { lines: 1 });
  r.text();
  applyLanes(r.doc, r.win);
  assertWhole(r, 'one line');
  assert.equal(r.panel.getBoundingClientRect().bottom, SIZES['844x390'].sheetBottom);
  r.win.close();
});

test('the text goes, or the sheet closes: the sheet\'s height and the line limit are removed', () => {
  for (const change of ['gone', 'closed']) {
    const r = scene('568x320');
    const card = r.text();
    applyLanes(r.doc, r.win);
    assert.ok(r.panel.style.getPropertyValue('--sheet-max-h'), `${change}: the sheet gave way`);
    if (change === 'gone') card.remove(); else r.panel.classList.remove('objectives-sheet');
    applyLanes(r.doc, r.win);
    assert.equal(r.panel.style.getPropertyValue('--sheet-max-h'), '', change);
    assert.equal(r.doc.body.style.getPropertyValue('--sheet-text-lines'), '', change);
    r.win.close();
  }
});

test('in a fight the column keeps its own limits: no sheet vars', () => {
  const r = scene('844x390', { fight: true });
  r.text();
  applyLanes(r.doc, r.win);
  assert.equal(r.panel.style.getPropertyValue('--sheet-max-h'), '');
  assert.equal(r.doc.body.style.getPropertyValue('--sheet-text-lines'), '');
  r.win.close();
});

test('sheetTextLines: the most whole lines within the budget, one at least', () => {
  const { sheetTextLines } = lanes;
  assert.equal(sheetTextLines({ budget: 75, frame: 12, floor: 36, lineH: 25.2 }), 2);
  assert.equal(sheetTextLines({ budget: 200, frame: 12, floor: 36, lineH: 25.2 }), 4);
  assert.equal(sheetTextLines({ budget: 30, frame: 12, floor: 36, lineH: 25.2 }), 1);
  assert.equal(sheetTextLines({ budget: 75, frame: 12, floor: 36, lineH: NaN }), null);
});

// M1 (phone R1): at 568x320 a countdown about 100px tall (a wrapped label, a second clock) or a HUD zoom above 1
// leaves the lane under the sheet less than one line. The line limit was 1 "when none fits", so the card showed
// cut, Open and X with it. Now it waits (stepped aside, countdown paused) and comes back when one line fits.
// The dock's top at 568x320: 212 at zoom 1, 185 at 1.25. At 1.5 a 108px dock would start at 158, above half
// height, where measureHud no longer counts it as the dock; 168 keeps it a dock (its real height is for the live check).
const dockAtZoom = (zoom) => (zoom === 1.5 ? 168 : null);
const hidden = (r) => !r.host.querySelector('.npc-bark:not(.hud-lane-yield)');
function assertSheetUsable(r, label) {
  const s = r.panel.getBoundingClientRect();
  assert.ok(s.height >= lanes.SHEET_MIN_HEIGHT - 0.01, `${label}: the sheet keeps its header and a row (${s.height}px)`);
  const c = r.timer.getBoundingClientRect();
  if (c.height) assert.ok(!meets(c, s), `${label}: the countdown covers the sheet`);
}
for (const [zoom, clockHeight] of [[1, 100], [1, 112], [1.25, 84 * 1.25], [1.5, 84 * 1.5]]) {
  test(`568x320, zoom ${zoom}, countdown ${clockHeight}px: no line fits, so the text waits whole and the sheet stays usable`, () => {
    const r = scene('568x320', { clockHeight, zoom, dockTop: dockAtZoom(zoom) });
    const card = r.text();
    for (let i = 0; i < 3; i++) applyLanes(r.doc, r.win);
    const shown = r.host.querySelector('.npc-bark:not(.hud-lane-yield)');
    if (shown) assertWhole(r, `zoom ${zoom}`);   // never shown cut
    assert.ok(hidden(r), `zoom ${zoom}, ${clockHeight}px: the text steps aside (lane ${r.host.style.maxHeight})`);
    assert.equal(card._sheetWait, true, 'no toast waits for a text the sheet holds back');
    assertSheetUsable(r, `zoom ${zoom}`);
    // The countdown goes: one line fits again and the text comes back whole
    r.clock.h = 0;
    r.timer.classList.add('hidden');
    for (let i = 0; i < 3; i++) applyLanes(r.doc, r.win);
    if (zoom === 1) {
      assert.ok(!card.classList.contains('hud-lane-yield'), `zoom ${zoom}: the text is back once the countdown went`);
      assertWhole(r, `zoom ${zoom}, no countdown`);
    }
    // The sheet closes: the text is back at any zoom
    r.panel.classList.remove('objectives-sheet');
    for (let i = 0; i < 3; i++) applyLanes(r.doc, r.win);
    assert.ok(!card.classList.contains('hud-lane-yield'), `zoom ${zoom}: the text is back once the sheet closed`);
    assert.equal(card._sheetWait, false);
    r.win.close();
  });
}

test('568x320: the countdown shrinks back to 84px: the waiting text returns at one line', () => {
  const r = scene('568x320', { clockHeight: 100 });
  const card = r.text();
  for (let i = 0; i < 3; i++) applyLanes(r.doc, r.win);
  assert.ok(card.classList.contains('hud-lane-yield'), 'waits at 100px');
  r.clock.h = 84;
  for (let i = 0; i < 3; i++) applyLanes(r.doc, r.win);
  assert.ok(!card.classList.contains('hud-lane-yield'), 'back at 84px');
  assertWhole(r, '84px');
  r.win.close();
});

test('a text that stepped aside at a taller height counts at the line limit\'s height, so it can come back', () => {
  const r = scene('568x320');
  const card = r.text();
  applyLanes(r.doc, r.win);
  // As after a speech line made it wait while it showed at more lines
  card.classList.add('hud-lane-yield');
  card._laneH = 200;
  for (let i = 0; i < 3; i++) applyLanes(r.doc, r.win);
  assert.ok(!card.classList.contains('hud-lane-yield'), `back (_laneH ${card._laneH})`);
  assertWhole(r, 'back');
  r.win.close();
});

test('568x320, zoom 1, 100px countdown: steady once the text waits (no writes on further passes)', async () => {
  const r = scene('568x320', { clockHeight: 100 });
  r.text();
  for (let i = 0; i < 3; i++) applyLanes(r.doc, r.win);
  let writes = 0;
  const mo = new r.win.MutationObserver((l) => { writes += l.length; });
  mo.observe(r.panel, { attributes: true, attributeFilter: ['style'] });
  mo.observe(r.doc.body, { attributes: true, attributeFilter: ['style'] });
  mo.observe(r.host, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
  applyLanes(r.doc, r.win);
  applyLanes(r.doc, r.win);
  await new Promise(res => setTimeout(res, 20));
  assert.equal(writes, 0);
  mo.disconnect();
  r.win.close();
});

// m1 (phone R1): beside the sheet the countdown went under the buttons whatever its height. At 568x320 and zoom
// 1.5 its 126px box reached about 192, over the dock (from 158). It rises back over the buttons only that far.
for (const zoom of [1, 1.25, 1.5]) {
  test(`568x320, zoom ${zoom}: the countdown beside the sheet ends above the dock`, () => {
    const r = scene('568x320', { clockHeight: 84 * zoom, zoom, dockTop: dockAtZoom(zoom) });
    r.text();
    applyLanes(r.doc, r.win);
    applyLanes(r.doc, r.win);
    const c = r.timer.getBoundingClientRect();
    assert.equal(r.timer.getAttribute('data-hud-away'), 'sheet');
    assert.ok(c.bottom <= r.dockTop - 8, `zoom ${zoom}: countdown ends ${c.bottom}, dock at ${r.dockTop}`);
    assert.ok(c.top >= r.panel.getBoundingClientRect().top, 'no higher than the sheet');
    if (zoom === 1) assert.ok(!meets(c, r.menu.getBoundingClientRect()), 'zoom 1: still under the buttons');
    r.win.close();
  });
}

// m2 (phone R1): the sheet's CSS cap is 50vh inside its zoom (195px x 1.25 on screen at 844x390). A wanted
// height between 195 and 243 was compared with the unzoomed 195 and not written, so the text got one line.
test('844x390, zoom 1.25: a wanted height above 50vh but under the zoomed cap is written', () => {
  const r = scene('844x390', { clockHeight: 0, zoom: 1.25, dockTop: 323 });
  r.text();
  for (let i = 0; i < 3; i++) applyLanes(r.doc, r.win);
  const max = parseFloat(r.panel.style.getPropertyValue('--sheet-max-h'));
  assert.ok(Number.isFinite(max), `--sheet-max-h is set ('${r.panel.style.getPropertyValue('--sheet-max-h')}')`);
  assert.ok(max * 1.25 > 390 / 2, `the wanted height (${max * 1.25}px on screen) is above 50vh`);
  const h = assertWhole(r, 'zoom 1.25');
  assert.ok(h >= (FRAME + 2 * LINE) * 1.25 - 0.01, `two lines show (${h}px)`);
  r.win.close();
});
