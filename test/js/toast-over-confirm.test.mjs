// A warning or error raised while a confirm or read-only popup is up stays at full brightness: the
// toast container goes above the popup (CSS), and hud-lanes places it clear of the dialog's buttons
// and X. jsdom has no layout: boxes are given by hand, a toast's height is its data-h attribute.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { applyLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

const css = readFileSync(new URL('../../public/break_escape/css/notifications.css', import.meta.url), 'utf8');

test('CSS: the container goes above a confirm or read-only popup, and only then', () => {
  const m = css.match(/body:has\(\.game-confirm-overlay:not\(\.ending-check-overlay\)\) #notification-container\s*\{\s*z-index:\s*(\d+)/);
  assert.ok(m, 'no lifted z-index rule');
  const zOf = (sel) => Number(css.match(new RegExp(`^${sel}\\s*\\{[^}]*?z-index:\\s*(\\d+)`, 'm'))[1]);
  assert.ok(Number(m[1]) > zOf('\\.game-confirm-overlay'), 'above the popup');
  assert.equal(zOf('#notification-container'), 2001, 'unchanged with no popup: under the ring banner, pause menu and rite screen');
  const ring = readFileSync(new URL('../../public/break_escape/css/phone-ring.css', import.meta.url), 'utf8');
  assert.ok(Number(m[1]) < Number(ring.match(/:not\(\[data-call-aside\]\)\)[^{]*#phone-ring-layer\s*\{\s*z-index:\s*(\d+)/)[1]), 'under the ringing banner over a note');
});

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
  const toast = (type, h = 100) => {
    const el = add('div', `notification ${type} show`, null, container);
    el.dataset.h = String(h);
    el._toast = { type, shownAt: Date.now(), duration: 5000 };
    return el;
  };
  return { win, doc, add, container, toast };
}

const px = (v) => parseInt(v, 10);
const boxOfBlock = (c, h) => ({ left: px(c.style.left), top: px(c.style.top), right: px(c.style.left) + px(c.style.width), bottom: px(c.style.top) + h });
const touches = (a, r) => a.left < r[2] && r[0] < a.right && a.top < r[3] && r[1] < a.bottom;

// Dialog boxes as they lay out at each size (approximate): [overlay, soft boxes, buttons]
const CONFIRM = {
  '667x375': { text: [137, 110, 530, 200], buttons: [[300, 220, 390, 262], [404, 220, 530, 262]] },
  '390x844': { text: [40, 340, 350, 420], buttons: [[40, 440, 350, 482], [40, 496, 350, 538]] },
  '1280x800': { text: [442, 330, 838, 420], buttons: [[610, 445, 700, 487], [714, 445, 838, 487]] }
};
const DISPLAY = {
  '667x375': { title: [66, 66, 560, 96], text: [66, 110, 600, 320], buttons: [[592, 48, 622, 78]] },
  '390x844': { title: [44, 150, 300, 200], text: [44, 215, 346, 690], buttons: [[332, 130, 362, 160]] },
  '1280x800': { title: [318, 112, 900, 142], text: [318, 160, 962, 690], buttons: [[940, 100, 970, 130]] }
};

for (const size of Object.keys(CONFIRM)) {
  for (const [kind, boxes] of [['confirm', CONFIRM], ['read-only popup', DISPLAY]]) {
    for (const type of ['warning', 'error']) {
      test(`${size}: ${type} over the ${kind} keeps off its buttons`, () => {
        const [vw, vh] = size.split('x').map(Number);
        const r = rig(vw, vh);
        const d = boxes[size];
        const ov = r.add('div', 'game-confirm-overlay', [0, 0, vw, vh]);
        r.add('div', 'game-confirm-message', d.text, ov);
        if (d.title) r.add('div', 'game-display-title', d.title, ov);
        for (const b of d.buttons) r.add('button', '', b, ov);
        r.toast(type, 100);
        applyLanes(r.doc, r.win);
        const n = r.win.__hudLanes.lanes.notify;
        const box = r.win.__hudLanes.notifyAway ? boxOfBlock(r.container, 100) : { left: n.left, top: n.top, right: n.left + n.width, bottom: n.top + 100 };
        assert.ok(box.left >= 0 && box.right <= vw && box.top >= 0 && box.bottom <= vh, `on screen: ${JSON.stringify(box)}`);
        // At 667x375 the read-only popup fills the height, so the toast may lie over its title or text
                const keep = [...d.buttons, ...(d.title && size !== '667x375' ? [d.title] : [])];
                for (const b of keep) assert.ok(!touches(box, b), `${JSON.stringify(box)} over ${b}`);
      });
    }
  }
}

test('closing the popup puts the block back in the lane; the ending check does not move it', () => {
  const r = rig(667, 375);
  const ov = r.add('div', 'game-confirm-overlay', [0, 0, 667, 375]);
  r.add('button', '', [20, 60, 640, 200], ov);
  r.toast('warning', 80);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, true);
  ov.remove();
  applyLanes(r.doc, r.win);
  const n = r.win.__hudLanes.lanes.notify;
  assert.equal(r.win.__hudLanes.notifyAway, false);
  assert.equal(px(r.container.style.top), Math.round(n.top));
  const end = r.add('div', 'game-confirm-overlay ending-check-overlay', [0, 0, 667, 375]);
  r.add('button', '', [20, 60, 640, 200], end);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, false);
});

test('a tall warning that would reach a confirm\'s buttons from the lane is moved beside them', () => {
  const r = rig(667, 375);
  const ov = r.add('div', 'game-confirm-overlay', [0, 0, 667, 375]);
  const buttons = CONFIRM['667x375'].buttons;
  r.add('div', 'game-confirm-message', CONFIRM['667x375'].text, ov);
  for (const b of buttons) r.add('button', '', b, ov);
  r.toast('warning', 240);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.notifyAway, true);
  for (const b of buttons) assert.ok(!touches(boxOfBlock(r.container, 240), b), `over ${b}`);
});
