// The objectives pill on its own second row (portrait phones, four or more top buttons): the doom bar,
// the countdown and the toast lane all go below it. jsdom has no layout, so the boxes follow the CSS rules
// by hand (css/objectives.css and css/hud.css hud-pill-row2, css/doom-bar.css has-doom-top).
// Run with: node test/js/hud-lanes-pill-row2-stack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyLanes, PILL_ROW2_CLASS, PILL_ROW1_MIN } from '../../public/break_escape/js/ui/hud-lanes.js';
import { planLayout } from '../../public/break_escape/js/ui/doom-bar-ui.js';

function page(vw, vh, { doom, timer, buttons = null }) {
  const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const doc = win.document;
  const rect = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
  const px = (el, prop, dflt) => parseFloat(el.style.getPropertyValue(prop)) || dflt;
  const row2 = () => doc.body.classList.contains(PILL_ROW2_CLASS);
  const add = (parent, props, box) => {
    const el = doc.createElement('div');
    Object.assign(el, props);
    el.getBoundingClientRect = box;
    parent.appendChild(el);
    return el;
  };
  const pill = add(doc.body, { className: 'objectives-panel collapsed' }, () => {
    const top = row2() ? px(doc.documentElement, '--hud-pill-top', 80) : 14;
    const w = px(doc.documentElement, '--hud-pill-room', 150);
    return rect(14, top, 14 + w, top + (buttons !== null && w < 260 ? 62 : 48));
  });
  const inRow = buttons === null ? 4 : Math.max(1, buttons - 1);
  const left = vw - 14 - (inRow * 52 - 6);
  const anchor = add(doc.body, { id: 'music-widget-btn-anchor' }, () => rect(left, 14, vw - 14, 62));
  for (let i = 0; i < inRow; i++) add(anchor, {}, () => rect(left + i * 52, 14, left + i * 52 + 46, 62));
  if (buttons > 1) add(doc.body, { id: 'hud-torch-button' }, () => rect(vw - 60, 70, vw - 14, 118));
  let clock = null;
  if (timer) {
    clock = add(doc.body, { id: 'scenario-timer-display' }, () => {
      let top = 92;   // every size here is compact
      if (row2()) top = px(doc.documentElement, '--hud-pill-foot', 128) + 8;
      if (doc.body.classList.contains('has-doom-top')) top = px(doc.body, '--doom-top-clear', 46);
      return rect(vw / 2 - 90, top, vw / 2 + 90, top + 60);
    });
  }
  let bar = null;
  let box = null;
  // What doom-bar-ui.js place() does with planLayout's answer, on a phone
  const placeDoom = () => {
    const as = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
    doc.body.classList.remove('has-doom-top');
    const a = as(anchor);
    const torch = doc.querySelector('#hud-torch-button');
    if (torch) a.b = Math.max(a.b, torch.getBoundingClientRect().bottom);
    const plan = planLayout({ vw, vh, compact: true, anchor: a, objectives: as(pill), timer: as(clock), dockTop: vh - 90 });
    box = plan.box;
    if (plan.moveTimer && clock) {
      doc.body.style.setProperty('--doom-top-clear', `${box.b + 6}px`);
      doc.body.classList.add('has-doom-top');
    }
  };
  if (doom) {
    bar = add(doc.body, { id: 'doom-bar', className: 'doom-bar--on doom-bar--h doom-bar--strip' },
      () => rect(box.l, box.t, box.r, box.b));
    placeDoom();   // first placed with the pill still on the top row
    win.addEventListener('be:pill-moved', placeDoom);
  }
  return { win, doc, pill, clock, bar };
}

const meet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

for (const [vw, vh] of [[360, 640], [390, 844], [844, 390]]) {
  for (const doom of [false, true]) {
    for (const timer of [false, true]) {
      test(`${vw}x${vh}${doom ? ' with the doom bar' : ''}${timer ? ' with the timer' : ''}: nothing overlaps the pill`, () => {
        const p = page(vw, vh, { doom, timer });
        applyLanes(p.doc, p.win);
        assert.equal(p.doc.body.classList.contains(PILL_ROW2_CLASS), vh > vw, 'second row on portrait only');
        const boxes = [p.pill, p.bar, p.clock].filter(Boolean).map(el => [el.id || el.className, el.getBoundingClientRect()]);
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) assert.ok(!meet(boxes[i][1], boxes[j][1]), `${boxes[i][0]} meets ${boxes[j][0]}`);
        }
        // One call is enough: the toast lane starts under everything in the top bar, the pill's new place too
        const top = p.win.__hudLanes.lanes.notify.top;
        for (const [name, r] of boxes) assert.ok(top >= r.bottom, `toasts at ${top} are under ${name} (${r.bottom})`);
        p.win.close();
      });
    }
  }
}

// Upright phones, one to five buttons (the torch counts as one and sits under Menu). The pill wraps to two
// lines (62 px) when it is narrower than 260 px, as a long task does.
for (const vw of [320, 360, 390]) {
  for (const buttons of [1, 2, 3, 4, 5]) {
    for (const doom of [false, true]) {
      test(`${vw} wide, ${buttons} buttons${doom ? ', tide bar' : ''}: the pill is wide enough and covers nothing`, () => {
        const p = page(vw, 720, { doom, timer: true, buttons });
        applyLanes(p.doc, p.win);
        const pill = p.pill.getBoundingClientRect();
        assert.ok(pill.width >= PILL_ROW1_MIN, `pill is ${pill.width} px wide`);
        const others = [p.doc.querySelector('#music-widget-btn-anchor'), p.doc.querySelector('#hud-torch-button'), p.bar, p.clock];
        for (const el of others.filter(Boolean)) {
          const r = el.getBoundingClientRect();
          if (r.width) assert.ok(!meet(pill, r), `pill meets ${el.id}`);
        }
        if (p.bar) assert.ok(!meet(p.bar.getBoundingClientRect(), p.clock.getBoundingClientRect()), 'bar meets the clock');
        const row = p.doc.body.classList.contains(PILL_ROW2_CLASS);
        applyLanes(p.doc, p.win);
        assert.equal(p.doc.body.classList.contains(PILL_ROW2_CLASS), row, 'stays in its row');
        p.win.close();
      });
    }
  }
}
