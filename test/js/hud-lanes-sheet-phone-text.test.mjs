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

function scene(size, { lines = 4, clockHeight = 84, fight = false } = {}) {
  const { vw, vh, sheetBottom, dockTop, buttons } = SIZES[size];
  const win = new JSDOM('<!doctype html><html><body class="hud-compact"></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const doc = win.document;
  if (fight) doc.body.classList.add('hud-fight');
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
      return rect(left, top, left + w, top + clockHeight);
    }
    if (this.classList.contains('objectives-sheet')) {
      const room = parseFloat(this.style.getPropertyValue('--sheet-clock-room')) || 0;
      const max = parseFloat(this.style.getPropertyValue('--sheet-max-h'));
      const bottom = Number.isFinite(max) ? Math.min(sheetBottom, 14 + max) : sheetBottom;
      return rect(16, 14, vw - 16 - room, bottom);
    }
    if (this.classList.contains('npc-bark')) {
      const top = parseFloat(this.parentElement.style.top) || 0;
      return rect(16, top, vw - 16, top + FRAME + Math.max(FACE, shownLines() * LINE));
    }
    if (this.classList.contains('npc-bark-text')) return rect(80, 0, 600, shownLines() * LINE);
    if (this.classList.contains('npc-bark-avatar')) return rect(30, 0, 66, FACE);
    if (this.classList.contains('npc-bark-open')) return rect(620, 0, 680, 26);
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
  const menu = add('<div id="toggle-buttons-container"></div>', buttons);
  const panel = add('<div class="objectives-panel objectives-sheet"></div>');
  add('<div id="inventory-container"></div>', [200, dockTop, 450, vh]);
  add('<div id="notification-container"></div>');
  const host = add('<div id="npc-bark-container"></div>');
  const text = () => add(`<div class="npc-bark npc-bark--phone" style="padding-top:4px;padding-bottom:4px;border-top-width:2px;border-bottom-width:2px;border-style:solid">
      <img class="npc-bark-avatar"><div class="npc-bark-text" style="line-height:${LINE}px">Agent HaX: ...</div><button class="npc-bark-open">Open</button></div>`, null, host);
  // The words' whole height, whatever the clamp shows
  Object.defineProperty(win.HTMLElement.prototype, 'scrollHeight', { configurable: true,
    get() { return this.classList.contains('npc-bark-text') ? lines * LINE : 0; } });
  return { win, doc, timer, menu, panel, host, text };
}

// The card shows whole and its last line is whole: its height is the frame and n lines (or the face row)
function assertWhole(r, label) {
  const card = r.host.querySelector('.npc-bark:not(.hud-lane-yield)');
  assert.ok(card, `${label}: the text shows`);
  const h = card.getBoundingClientRect().height;
  const max = parseFloat(r.host.style.maxHeight);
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
