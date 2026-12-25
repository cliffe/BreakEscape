// A warning or error raised while a confirm or read-only popup is up stays at full brightness: the
// toast container goes above the popup (CSS), and hud-lanes places it clear of the dialog's buttons
// and X. jsdom has no layout: boxes are given by hand, a toast's height is its data-h attribute.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { applyLanes, failOpenToasts } from '../../public/break_escape/js/ui/hud-lanes.js';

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

// ---- Several toasts (review R1 M1, m1, m3) ----

// Buttons of a long confirm, near the bottom of the screen
const LONG = { '667x375': [[135, 315, 330, 357], [344, 315, 530, 357]], '390x844': [[40, 700, 350, 742], [40, 756, 350, 798]] };

function longConfirm(size) {
  const [vw, vh] = size.split('x').map(Number);
  const r = rig(vw, vh);
  r.ov = r.add('div', 'game-confirm-overlay', [0, 0, vw, vh]);
  for (const b of LONG[size]) r.add('button', '', b, r.ov);
  let clock = 1000;
  const toast = r.toast;
  r.toast = (type, h) => { const el = toast(type, h); el._toast.shownAt = clock++; return el; };
  const up = (t) => !t.classList.contains('hud-lane-yield') && (t.classList.contains('warning') || t.classList.contains('error'));
  // Each shown toast's height as the page would lay it out: cut at an inline maxHeight
  r.blockHeight = () => [...r.container.children].filter(up)
    .reduce((h, t, i) => h + Math.min(Number(t.dataset.h), px(t.style.maxHeight) || Infinity) + (i ? 10 : 0), 0);
  r.up = up;
  r.check = () => {
    const box = boxOfBlock(r.container, r.blockHeight());
    assert.ok(box.left >= 0 && box.right <= vw && box.top >= 0 && box.bottom <= vh, `on screen: ${JSON.stringify(box)}`);
    for (const b of LONG[size]) assert.ok(!touches(box, b), `${JSON.stringify(box)} over ${b}`);
  };
  return r;
}

test('one warning and two newer info toasts over a long confirm: the info ones take no room', () => {
  const r = longConfirm('667x375');
  const w = r.toast('warning', 200);   // fits alone, not with either of the others
  r.toast('info', 110);
  r.toast('success', 110);
  applyLanes(r.doc, r.win);
  assert.ok(r.up(w), 'the warning is not held behind an info toast nobody sees');
  assert.equal(w.style.maxHeight, '');
  r.check();
});

test('three warnings at 667x375: the newest shows, the others wait and come in turn, all back on close', () => {
  const r = longConfirm('667x375');
  const told = [];
  const list = [0, 1, 2].map((i) => {
    const t = r.toast('warning', 170);
    t._onLaneYield = (hidden) => { told[i] = hidden; };
    return t;
  });
  applyLanes(r.doc, r.win);
  assert.deepEqual(list.map(r.up), [false, false, true]);
  assert.deepEqual(told, [true, true]);
  r.check();
  list[2].remove();
  applyLanes(r.doc, r.win);
  assert.deepEqual(list.slice(0, 2).map(r.up), [false, true]);
  assert.equal(told[1], false, 'its countdown runs again');
  r.check();
  r.ov.remove();
  applyLanes(r.doc, r.win);
  assert.equal(told[0], false);
});

test('four tall toasts at 390x844: none lands on a button or runs off the screen', () => {
  const r = longConfirm('390x844');
  const list = ['warning', 'error', 'warning', 'warning'].map((type) => r.toast(type, 190));
  applyLanes(r.doc, r.win);
  assert.ok(r.up(list[3]), 'the newest shows');
  assert.ok(list.filter(r.up).length < 4);
  r.check();
  applyLanes(r.doc, r.win);
  r.check();
});

test('a toast too tall for any free place is cut to it inside its own frame, and restored on close', () => {
  const r = longConfirm('667x375');
  const t = r.toast('error', 340);
  applyLanes(r.doc, r.win);
  assert.equal(t.style.maxHeight, '303px', 'from the top edge to just above the buttons');
  r.check();
  r.ov.remove();
  applyLanes(r.doc, r.win);
  assert.equal(t.style.maxHeight, '');
});

// A panel filled with controls (none over half the screen, or it counts as a backdrop): no clear place
function panelUnderConfirm() {
  const r = rig(1280, 800);
  r.win.MinigameFramework = { currentMinigame: {} };
  const mg = r.add('div', 'minigame-container', [0, 0, 1280, 800]);
  for (let y = 0; y < 800; y += 200) for (const x of [0, 640]) r.add('button', '', [x, y, x + 640, y + 200], mg);
  r.ov = r.add('div', 'game-confirm-overlay', [0, 0, 1280, 800]);
  r.add('button', '', CONFIRM['1280x800'].buttons[0], r.ov);
  return r;
}

test('a panel under the popup decides nothing: the older warning is not superseded, a waiting one stacks', () => {
  const r = panelUnderConfirm();
  const answers = [];
  const superseded = [];
  const older = r.toast('warning', 100);
  const newer = r.toast('warning', 100);
  for (const t of [older, newer]) t._onSupersede = (on) => superseded.push(on);
  const waiting = r.toast('warning', 100);
  waiting.classList.add('toast-pending');
  waiting._onReplace = (a) => answers.push(a);
  applyLanes(r.doc, r.win);
  assert.deepEqual(answers, ['stack']);
  assert.deepEqual(superseded, [false, false]);
});

test('a popup over a panel with only an info toast up: the pass raises no fault', (t) => {
  const r = panelUnderConfirm();
  const faults = t.mock.method(console, 'debug', () => {});
  r.toast('info', 100);
  applyLanes(r.doc, r.win);
  assert.equal(faults.mock.callCount(), 0);
});

test('a dock pass-through left from a short screen ends when a popup opens', () => {
  const r = longConfirm('667x375');
  const t = r.toast('warning', 110);
  const x = r.add('button', 'notification-close', null, t);
  // As setDockOverlap leaves it
  r.container.dataset.dockOverlap = '1';
  t.classList.add('toast-dock-overlap');
  x.dataset.dockPassthrough = '1';
  for (const el of [r.container, t, x]) el.style.pointerEvents = 'none';
  applyLanes(r.doc, r.win);
  assert.deepEqual([r.container, t, x].map((el) => el.style.pointerEvents), ['', '', '']);
});

test('a relayout fault gives a cut toast its full height back', () => {
  const r = longConfirm('667x375');
  const t = r.toast('error', 340);
  applyLanes(r.doc, r.win);
  assert.notEqual(t.style.maxHeight, '');
  failOpenToasts(r.doc, r.win);
  assert.deepEqual([t.style.maxHeight, t.style.boxSizing, t.dataset.hudClipped], ['', '', undefined]);
});

test('CSS: only warnings and errors show above the popup', () => {
  assert.match(css, /body:has\(\.game-confirm-overlay:not\(\.ending-check-overlay\)\) #notification-container \.notification:not\(\.warning\):not\(\.error\)\s*\{\s*display:\s*none !important/);
});

// The "quick tutorial?" prompt: a warning is never delayed, but goes clear of it when there is room.
// At 844x390 the prompt nearly fills the height, as seen live, with the HUD's top row above the lane.
const PROMPT = {
  '844x390': { h2: [146, 45, 700, 85], p: [146, 95, 700, 150], buttons: [[310, 210, 534, 265], [245, 285, 599, 340]] },
  '390x844': { h2: [16, 330, 374, 380], p: [16, 392, 374, 450], buttons: [[30, 466, 180, 510], [190, 466, 360, 510]] }
};
function promptRig(size) {
  const [vw, vh] = size.split('x').map(Number);
  const r = rig(vw, vh);
  const d = PROMPT[size];
  const ov = r.add('div', 'tutorial-prompt-overlay', [0, 0, vw, vh]);
  const modal = r.add('div', 'tutorial-prompt-modal', [d.h2[0] - 5, d.h2[1] - 5, d.h2[2] + 5, d.buttons[0][3] + 5], ov);
  r.add('h2', '', d.h2, modal);
  r.add('p', '', d.p, modal);
  for (const b of d.buttons) r.add('button', '', b, modal);
  return { ...r, d, vw, vh };
}
for (const size of Object.keys(PROMPT)) {
  test(`${size}: a warning over the tutorial prompt shows at once, clear of its words and buttons`, () => {
    const r = promptRig(size);
    r.add('div', 'objectives-panel', [22, 16, Math.min(497, r.vw - 16), 68]);
    const t = r.toast('warning', 80);
    applyLanes(r.doc, r.win);
    assert.ok(!t.classList.contains('hud-lane-yield') && !t.classList.contains('toast-pending'), 'not delayed');
    const n = r.win.__hudLanes.lanes.notify;
    const box = r.win.__hudLanes.notifyAway ? boxOfBlock(r.container, 80) : { left: n.left, top: n.top, right: n.left + n.width, bottom: n.top + 80 };
    assert.ok(box.left >= 0 && box.right <= r.vw && box.top >= 0 && box.bottom <= r.vh, `on screen: ${JSON.stringify(box)}`);
    for (const b of [r.d.h2, r.d.p, ...r.d.buttons]) assert.ok(!touches(box, b), `${JSON.stringify(box)} over ${b}`);
    r.doc.querySelector('.tutorial-prompt-overlay').remove();
    applyLanes(r.doc, r.win);
    assert.ok(!r.win.__hudLanes.notifyAway, 'back in its lane once the prompt is answered');
  });
}

// Ordinary and brief toasts are not hidden over the prompt (only over a popup), so they keep the lanes' rules
for (const kind of ['info', 'info brief']) {
  test(`844x390: an ${kind} toast with the tutorial prompt up stays in its lane, alone or beside a warning`, () => {
    for (const withWarning of [false, true]) {
      const r = promptRig('844x390');
      const t = r.toast(kind, 60);
      if (withWarning) r.toast('warning', 60);
      applyLanes(r.doc, r.win);
      assert.ok(!r.win.__hudLanes.notifyAway, 'not placed as over a popup');
      if (!withWarning || kind.includes('brief')) assert.ok(!t.classList.contains('hud-lane-yield'), 'shown');
    }
  });
}

test('a toast already stepped aside comes back, countdown resumed, once the tutorial prompt closes', () => {
  const r = promptRig('844x390');
  const ov = r.doc.querySelector('.tutorial-prompt-overlay');
  ov.remove();
  const t = r.toast('info', 60);
  const calls = [];
  t._onLaneYield = hide => calls.push(hide);
  const brief = r.toast('info brief', 400);
  applyLanes(r.doc, r.win);
  assert.ok(t.classList.contains('hud-lane-yield'), 'stepped aside for the brief line');
  brief.remove();
  const w = r.toast('warning', 400);
  r.doc.body.appendChild(ov);
  applyLanes(r.doc, r.win);
  w.remove();
  ov.remove();
  applyLanes(r.doc, r.win);
  assert.ok(!t.classList.contains('hud-lane-yield'), 'back');
  assert.deepEqual([calls[0], calls.at(-1)], [true, false], 'paused, then resumed');
});

test('a confirm over the tutorial prompt decides alone where a warning goes', () => {
  const place = (withPrompt) => {
    const r = withPrompt ? promptRig('390x844') : rig(390, 844);
    const ov = r.add('div', 'game-confirm-overlay', [0, 0, 390, 844]);
    r.add('div', 'game-confirm-message', [40, 60, 350, 200], ov);
    r.add('button', '', [40, 220, 350, 262], ov);
    r.toast('warning', 80);
    applyLanes(r.doc, r.win);
    return [r.win.__hudLanes.notifyAway, r.container.style.left, r.container.style.top, r.container.style.width];
  };
  assert.deepEqual(place(true), place(false));
});
