// Review HUD_LANES_CENTRE m2: --hud-pill-room narrows the objectives pill on a phone to clear the
// menu buttons. When the buttons go, the property is cleared so the pill gets its CSS width back.
// jsdom has no layout, so boxes are given by hand.
// Run with: node test/js/hud-lanes-pill-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createRequire } from 'node:module';
const require_ = createRequire(import.meta.url);
import { applyLanes, measureHud, pillRowTwo, pillRowTwoSpot, PILL_ROW2_BUTTONS, PILL_ROW1_MIN } from '../../public/break_escape/js/ui/hud-lanes.js';

test('--hud-pill-room is set while the menu buttons show and cleared once they go', () => {
  const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: 390, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: 844, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    const r = this._r || [0, 0, 0, 0];
    return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] };
  };
  const doc = win.document;
  const pill = doc.createElement('div'); pill.className = 'objectives-panel collapsed'; pill._r = [14, 14, 160, 50];
  const menu = doc.createElement('div'); menu.id = 'music-widget-btn-anchor'; menu._r = [220, 14, 376, 76];
  doc.body.append(pill, menu);
  const room = () => doc.documentElement.style.getPropertyValue('--hud-pill-room');
  applyLanes(doc, win);
  assert.equal(room(), '198px', 'up to 8px short of the buttons at 220');
  menu.remove();
  applyLanes(doc, win);
  assert.equal(room(), '', 'cleared when the buttons are gone');
  win.close();
});

// Held sideways, the call banner sits over the pill's end: the pill stops 8px short of it.
function page(vw, vh) {
  const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    const r = this._r || [0, 0, 0, 0];
    return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] };
  };
  const doc = win.document;
  const el = (tag, props, r) => { const e = doc.createElement(tag); Object.assign(e, props); e._r = r; return e; };
  const pill = el('div', { className: 'objectives-panel collapsed' }, [22, 16, 210, 66]);
  const menu = el('div', { id: 'music-widget-btn-anchor' }, [700, 16, 828, 74]);
  const layer = el('div', { id: 'phone-ring-layer' }, [202, 4, 642, 64]);
  doc.body.append(pill, menu, layer);
  const card = el('div', { className: 'incoming-call' }, [202, 4, 642, 64]);
  return { win, doc, layer, card, room: () => doc.documentElement.style.getPropertyValue('--hud-pill-room') };
}

test('844x390: the pill stops 8px short of the ringing card and gets its width back', () => {
  const { win, doc, layer, card, room } = page(844, 390);
  applyLanes(doc, win);
  assert.equal(room(), '670px', 'no card: up to the menu buttons');
  layer.append(card);
  applyLanes(doc, win);
  assert.equal(room(), '172px', '8px short of the card at 202');
  card.remove();
  applyLanes(doc, win);
  assert.equal(room(), '670px', 'given back');
  win.close();
});

test('1280x720 (not compact): the card does not set the pill width', () => {
  const { win, doc, layer, card, room } = page(1280, 720);
  layer.append(card);
  applyLanes(doc, win);
  assert.equal(room(), '');
  win.close();
});

// Five buttons: at 390 the torch is on a second row (css/hud.css), so row one is VM, music, Techniques, Menu
test('the pill stops short of the buttons at 390x844 and 844x390; the second-row torch counts in the top bar', () => {
  for (const [vw, vh, left, torch] of [[390, 844, 120, [318, 80, 376, 138]], [844, 390, 508, [706, 14, 764, 72]]]) {
    const { win, doc, room } = page(vw, vh);
    doc.body.innerHTML = '';
    const el = (props, r) => { const e = doc.createElement('div'); Object.assign(e, props); e._r = r; doc.body.append(e); return e; };
    el({ className: 'objectives-panel collapsed' }, [20, 14, 140, 64]);
    el({ id: 'music-widget-btn-anchor' }, [left, 14, vw - 14, 72]);
    el({ id: 'hud-torch-button' }, torch);
    applyLanes(doc, win);
    const end = 20 + parseInt(room(), 10);
    // Upright, 92 px beside the buttons is under PILL_ROW1_MIN: the pill takes row two, beside the torch
    const rowTwo = doc.body.classList.contains('hud-pill-row2');
    assert.equal(rowTwo, vh > vw);
    if (rowTwo) assert.ok(end <= torch[0] - 8, `row two: pill ends at ${end}, torch at ${torch[0]}`);
    else assert.ok(end <= left - 8, `pill ends at ${end}, buttons start at ${left}`);
    assert.ok(end < torch[0], 'clear of the torch');
    assert.equal(measureHud(doc, win).topBarBottom, Math.max(72, torch[3]), 'lanes start below the torch');
    win.close();
  }
});

test('pill row two: portrait phones with four or more top buttons only; beside the torch, under the row', () => {
  assert.equal(PILL_ROW2_BUTTONS, 4);
  assert.equal(pillRowTwo({ compact: true, vw: 390, vh: 844, rowButtons: 4 }), true);
  assert.equal(pillRowTwo({ compact: true, vw: 390, vh: 844, rowButtons: 3 }), false);
  assert.equal(pillRowTwo({ compact: true, vw: 844, vh: 390, rowButtons: 5 }), false);
  assert.equal(pillRowTwo({ compact: false, vw: 800, vh: 1200, rowButtons: 5 }), false);
  // Fewer buttons that still leave the pill too narrow for a word ("Rea d..." at 360 with VM, music, Menu)
  assert.equal(PILL_ROW1_MIN, 180);
  assert.equal(pillRowTwo({ compact: true, vw: 360, vh: 640, rowButtons: 3, room: 60 }), true);
  assert.equal(pillRowTwo({ compact: true, vw: 390, vh: 844, rowButtons: 3, room: 90 }), true);
  // Two buttons: room enough stays on row one; 122 px at 360 does not
  assert.equal(pillRowTwo({ compact: true, vw: 390, vh: 844, rowButtons: 2, room: 188 }), false);
  assert.equal(pillRowTwo({ compact: true, vw: 360, vh: 640, rowButtons: 2, room: 122 }), true);
  assert.equal(pillRowTwo({ compact: true, vw: 844, vh: 390, rowButtons: 3, room: 60 }), false);
  // VM, music, techniques, menu at right 14: row x 120-376, y 14-72; torch under Menu at y 80
  const row = { left: 120, right: 376, top: 14, bottom: 72 };
  const torch = { left: 318, right: 376, top: 80, bottom: 138 };
  const spot = pillRowTwoSpot({ vw: 390, row, torch });
  assert.deepEqual(spot, { top: 80, right: 310 });
  // Pill from left 20 to 310: 290 px of words, no overlap with the torch or the row
  assert.ok(20 + (spot.right - 20) <= torch.left - 8);
  assert.ok(spot.top >= row.bottom + 8);
  // No torch below the row: the pill runs to the gutter
  assert.deepEqual(pillRowTwoSpot({ vw: 390, row, torch: null }), { top: 80, right: 374 });
});

test('pill row two: the CSS moves the folded pill and the clock under it, leaving the doom strip its own say', () => {
  const fs = require_('fs');
  const root = new URL('../../public/break_escape/css/', import.meta.url);
  const obj = fs.readFileSync(new URL('objectives.css', root), 'utf8');
  const hud = fs.readFileSync(new URL('hud.css', root), 'utf8');
  assert.match(obj, /body\.hud-pill-row2 \.objectives-panel\.collapsed \{\s*top: var\(--hud-pill-top, 80px\);/);
  assert.match(hud, /body\.hud-pill-row2:not\(\.has-doom-top\) #scenario-timer-display \{\s*top: calc\(var\(--hud-pill-foot, calc\(var\(--hud-pill-top, 80px\) \+ 48px\)\) \+ 8px\);/);
});
