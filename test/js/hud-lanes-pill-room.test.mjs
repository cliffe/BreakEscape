// Review HUD_LANES_CENTRE m2: --hud-pill-room narrows the objectives pill on a phone to clear the
// menu buttons. When the buttons go, the property is cleared so the pill gets its CSS width back.
// jsdom has no layout, so boxes are given by hand.
// Run with: node test/js/hud-lanes-pill-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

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
  const menu = doc.createElement('div'); menu.id = 'music-widget-btn-anchor'; menu._r = [174, 14, 376, 76];
  doc.body.append(pill, menu);
  const room = () => doc.documentElement.style.getPropertyValue('--hud-pill-room');
  applyLanes(doc, win);
  assert.equal(room(), '152px', 'up to 8px short of the buttons at 174');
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
