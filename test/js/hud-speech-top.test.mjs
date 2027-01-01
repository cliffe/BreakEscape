// Passing speech on a wide screen: a stack at the top centre, between the objectives panel and the
// menu buttons, two lines at most, with the toasts under it. Phones keep the message lane.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

const rect = (l, t, w, h) => [l, t, l + w, t + h];

function page(w, h, cards) {
  const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    const r = this._r || [0, 0, 0, 0];
    return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] };
  };
  const doc = win.document;
  const add = (tag, props) => Object.assign(doc.body.appendChild(doc.createElement(tag)), props);
  add('div', { className: 'objectives-panel', _r: rect(24, 14, 400, 100) });
  add('div', { id: 'toggle-buttons-container', _r: rect(w - 214, 16, 198, 58) });
  add('div', { id: 'inventory-container', _r: rect(0, h - 100, w, 100) });
  const toasts = add('div', { id: 'notification-container' });
  const speech = add('div', { id: 'npc-speech-container' });
  Object.defineProperty(speech, 'scrollHeight', { get: () => speech.children.length * 72 });
  const dropped = [];
  for (let i = 0; i < cards; i++) {
    const card = doc.createElement('div');
    card.className = 'npc-bark npc-bark--speech';
    card._r = rect(0, 0, 600, 64);
    card._laneDrop = () => { dropped.push(i); card.remove(); };
    speech.appendChild(card);
  }
  return { win, doc, toasts, speech, dropped };
}
const px = (el, p) => parseFloat(el.style[p]);

test('1280x800: the stack is at the top, between the objectives panel and the buttons', () => {
  const { win, speech, toasts } = page(1280, 800, 2);
  applyLanes(win.document, win);
  assert.ok(px(speech, 'top') <= 20, `top ${speech.style.top}`);
  assert.ok(px(speech, 'left') >= 424, 'right of the objectives panel');
  assert.ok(px(speech, 'left') + px(speech, 'width') <= 1280 - 214, 'left of the buttons');
  assert.ok(px(toasts, 'top') >= px(speech, 'top') + 144, 'toasts start under the stack');
  win.close();
});

test('at most two show: the third waits, none is closed', () => {
  const { win, dropped, speech } = page(1280, 800, 3);
  applyLanes(win.document, win);
  assert.deepEqual(dropped, []);
  assert.deepEqual([...speech.children].map(c => c.classList.contains('speech-waiting')), [false, false, true]);
  win.close();
});

test('a countdown at top centre: the stack starts below it', () => {
  const { win, doc, speech } = page(1280, 800, 1);
  const timer = doc.body.appendChild(doc.createElement('div'));
  timer.id = 'scenario-timer-display';
  timer._r = rect(540, 20, 200, 60);
  applyLanes(doc, win);
  assert.ok(px(speech, 'top') >= 80, speech.style.top);
  win.close();
});

test('a phone keeps the stack above the dock', () => {
  const { win, speech, dropped } = page(390, 844, 3);
  applyLanes(win.document, win);
  assert.equal(speech.style.top, 'auto');
  assert.deepEqual(dropped, []);
  win.close();
});

const strip = (doc, r) => {
  const o = doc.body.appendChild(doc.createElement('div'));
  o.className = 'tutorial-overlay tutorial-compact';
  const p = o.appendChild(doc.createElement('div'));
  p.className = 'tutorial-panel';
  p._r = r;
};

test('950x800: the tutorial strip at the top centre, the stack starts below it', () => {
  const { win, doc, speech, toasts } = page(950, 800, 1);
  strip(doc, rect(155, 4, 640, 96));
  applyLanes(doc, win);
  assert.ok(px(speech, 'top') >= 100, speech.style.top);
  assert.ok(px(toasts, 'top') >= px(speech, 'top') + 72, 'toasts under both');
  win.close();
});

test('1280x800: the tutorial strip at the bottom left leaves the stack at the top', () => {
  const { win, doc, speech } = page(1280, 800, 1);
  strip(doc, rect(8, 590, 560, 98));
  applyLanes(doc, win);
  assert.ok(px(speech, 'top') <= 20, speech.style.top);
  win.close();
});

test("the fight's call-out at the top centre: the stack starts below it", () => {
  const { win, doc, speech } = page(1280, 800, 1);
  const callout = doc.body.appendChild(doc.createElement('div'));
  callout.id = 'cthulhu-callout';
  callout._r = rect(360, 8, 560, 36);
  applyLanes(doc, win);
  assert.ok(px(speech, 'top') >= 44, speech.style.top);
  win.close();
});

test('a voice-held line and a kept line are not closed by a third', () => {
  const { win, speech, dropped } = page(1280, 800, 3);
  speech.children[0]._voiceHold = true;
  speech.children[1]._laneKeep = () => true;
  applyLanes(win.document, win);
  assert.deepEqual(dropped, []);
  assert.deepEqual([...speech.children].map(c => c.classList.contains('speech-waiting')), [false, false, true]);
  win.close();
});

test('too narrow a gap at the top: the stack stays above the dock and holds nothing', () => {
  const { win, doc, speech } = page(950, 800, 3);
  doc.querySelector('.objectives-panel')._r = rect(24, 14, 600, 100);
  applyLanes(doc, win);
  assert.equal(speech.style.top, 'auto');
  assert.equal(speech.querySelectorAll('.speech-waiting').length, 0);
  win.close();
});

test('a ringing call at the top: the stack starts below it, the toasts below the stack', () => {
  const { win, doc, speech, toasts } = page(1280, 800, 1);
  const layer = doc.body.appendChild(doc.createElement('div'));
  layer.id = 'phone-ring-layer';
  const call = layer.appendChild(doc.createElement('div'));
  call.className = 'incoming-call';
  call._r = rect(440, 8, 400, 90);
  applyLanes(doc, win);
  assert.ok(px(speech, 'top') >= 98, speech.style.top);
  assert.ok(px(toasts, 'top') >= px(speech, 'top') + 72, toasts.style.top);
  win.close();
});

test('resized to compact and back: the line let go there waits again; none is closed', () => {
  const { win, speech, dropped } = page(1280, 800, 3);
  const size = (w, h) => {
    Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
    applyLanes(win.document, win);
  };
  const waiting = () => speech.querySelectorAll('.speech-waiting').length;
  size(1280, 800);
  assert.equal(waiting(), 1);
  size(390, 844);
  assert.equal(speech.style.top, 'auto');
  assert.equal(waiting(), 0);
  size(1280, 800);
  assert.ok(px(speech, 'top') <= 20, speech.style.top);
  assert.equal(waiting(), 1, 'the two shown at the top stay; the one seen only on the narrow screen waits');
  assert.deepEqual(dropped, []);
  win.close();
});
