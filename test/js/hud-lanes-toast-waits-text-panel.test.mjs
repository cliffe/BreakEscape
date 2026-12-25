// Sideways phone (844x390): a phone text is being read, and an ordinary info toast ("Picked up keycard") that
// arrives then waits for it, never on screen yet. The player opens a panel a second later. The toast must come
// back after the close, not be dismissed as read (it was never shown). Drives the real hud-lanes.js (applyLanes)
// and the real notifications.js and MinigameFramework in one jsdom page; heights are data-h, as jsdom has no
// layout. HUD_LANES_FILE points it at another copy of hud-lanes.js (to prove it fails on the old code).
// Run with: node test/js/hud-lanes-toast-waits-text-panel.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
Object.defineProperty(win, 'innerWidth', { value: 844, configurable: true });
Object.defineProperty(win, 'innerHeight', { value: 390, configurable: true });
const doc = win.document;
globalThis.window = win;
globalThis.document = doc;
for (const k of ['HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  if (!(k in globalThis) && win[k]) globalThis[k] = typeof win[k] === 'function' && k.startsWith('get') ? win[k].bind(win) : win[k];
}

const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
const gone = (el) => el.classList?.contains('hud-lane-yield');
const heightOfData = (el) => (gone(el) ? 0 : el.dataset?.h ? Number(el.dataset.h)
  : Array.from(el.children || []).reduce((a, c) => a + heightOfData(c), 0));
win.Element.prototype.getBoundingClientRect = function () {
  if (gone(this)) return rect(0, 0, 0, 0);
  if (this._r) return rect(this._r[0], this._r[1], this._r[2] - this._r[0], this._r[3] - this._r[1]);
  const h = heightOfData(this);
  return h ? rect(0, 0, parseFloat(this.style.width) || 300, h) : rect(0, 0, 0, 0);
};
Object.defineProperty(win.Element.prototype, 'scrollHeight', { get() { return heightOfData(this); }, configurable: true });

const add = (tag, cls, r, parent = doc.body) => {
  const el = doc.createElement(tag);
  el.className = cls;
  if (r) el._r = r;
  parent.appendChild(el);
  return el;
};
add('div', 'objectives-panel', [16, 14, 200, 60]);
add('div', '', [200, 300, 450, 390]).id = 'inventory-container';
const toasts = add('div', '');
toasts.id = 'notification-container';
const phone = add('div', '');
phone.id = 'npc-bark-container';
add('div', '').id = 'npc-speech-container';

const L = await import(process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(js, 'ui/hud-lanes.js')).href);
const overlaySrc = read('utils/overlay-open.js');
const notifSrc = read('systems/notifications.js')
  .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
  .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
  .split("'../utils/overlay-open.js'").join(`'${dataUrl(overlaySrc)}'`);
const T = await import(dataUrl(notifSrc));
const mgrSrc = read('minigames/framework/minigame-manager.js')
  .split("'./base-minigame.js'").join(`'${dataUrl('export class MinigameScene {}')}'`);
const { MinigameFramework: MF } = await import(dataUrl(mgrSrc));
win.MinigameFramework = MF;
win.resumeKeyboardInput = () => {};
class Panel {
  constructor(container, params) { this.container = container; this.params = params; }
  init() {}
  start() {}
  cleanup() {}
}
MF.registeredScenes.panel = Panel;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const run = () => { L.applyLanes(doc, win); L.applyLanes(doc, win); };
const hidden = (el) => el.classList.contains('hud-lane-yield');
const toastsOf = (msg) => Array.from(toasts.querySelectorAll('.notification')).filter(el => el._toast?.message === msg);

test('a toast waiting for the text being read, never on screen, comes back after a panel the player opens', async () => {
  const text = add('div', 'npc-bark npc-bark--phone', null, phone);
  text.dataset.h = '60';
  text._onLaneYield = () => {};
  run();
  assert.ok(!hidden(text), 'set-up: the text shows');
  T.showNotification('Picked up keycard', 'info', 'Item added', 5000);
  await wait(T.RECENT_TOAST_MS + 100);
  const first = toastsOf('Picked up keycard')[0];
  assert.ok(first, 'painted by notifications.js');
  first.dataset.h = '150';   // two lines: it cannot share the lanes with the text
  run();
  assert.ok(hidden(first), 'set-up: the toast waits for the text');
  assert.ok(!hidden(text), 'set-up: the text keeps its place');
  await wait(1000);
  MF.startMinigame('panel', null, {});
  await wait(300);
  assert.ok(!first.isConnected, 'taken off while the panel is up');
  text.remove();   // the text ran its time meanwhile (or was read)
  MF.endMinigame(true, null);
  await wait(1500);
  const after = toastsOf('Picked up keycard');
  assert.equal(after.length, 1, 'drawn again after the panel closes, not lost');
  assert.notEqual(after[0], first);
  assert.equal(after[0]._toast.seen, false, 'never on screen: still unseen');
  T.clearWaitingToasts?.();
});

test('a toast that waited for a text but was then shown by a boss fight starting is not replayed after a panel', async () => {
  // The first test's toast must be gone, or this one queues behind it
  for (let i = 0; i < 80 && toasts.querySelector('.notification'); i++) await wait(100);
  assert.ok(!toasts.querySelector('.notification'), 'set-up: no toast left over');
  const text = add('div', 'npc-bark npc-bark--phone', null, phone);
  text.dataset.h = '60';
  text._onLaneYield = () => {};
  run();
  T.showNotification('Picked up torch', 'info', 'Item added', 8000);
  await wait(T.RECENT_TOAST_MS + 100);
  const first = toastsOf('Picked up torch')[0];
  first.dataset.h = '150';
  run();
  assert.ok(hidden(first) && first._textWaiting, 'set-up: the toast waits for the text');
  const boss = add('div', 'boss-bar--on', [200, 14, 640, 40]);
  boss.id = 'boss-bar';
  doc.body.classList.add('hud-boss-short');
  run();
  assert.ok(!hidden(first), 'set-up: the boss layout shows it');
  assert.ok(!first._speechWaiting && !first._textWaiting, 'on screen: no longer counted as unseen');
  await wait(T.TOAST_MIN_READ_MS + 200);
  boss.remove();
  doc.body.classList.remove('hud-boss-short');
  text.remove();
  run();
  MF.startMinigame('panel', null, {});
  await wait(300);
  MF.endMinigame(true, null);
  await wait(1500);
  assert.equal(toastsOf('Picked up torch').filter(el => el !== first).length, 0, 'it was read: not shown a second time');
  T.clearWaitingToasts?.();
});

test('the caption of an object the player stands beside does not keep a waiting toast off for good', async () => {
  for (let i = 0; i < 80 && toasts.querySelector('.notification'); i++) await wait(100);
  assert.ok(!toasts.querySelector('.notification'), 'set-up: no toast left over');
  const caption = add('div', 'visible');
  caption.id = 'hud-info-label';
  caption.textContent = 'Test Monitor';
  caption.dataset.h = '60';
  const text = add('div', 'npc-bark npc-bark--phone', null, phone);
  text.dataset.h = '60';
  text._onLaneYield = () => {};
  run();
  T.showNotification('Picked up lamp', 'info', 'Item added', 5000);
  await wait(T.RECENT_TOAST_MS + 100);
  const toast = toastsOf('Picked up lamp')[0];
  toast.dataset.h = '150';
  run();
  assert.ok(hidden(toast) && !hidden(text), 'set-up: the toast waits for the text');
  text.remove();
  run();
  assert.ok(!hidden(toast), 'the text has gone: the toast shows');
  assert.ok(hidden(caption), 'and the caption steps aside for it');
  for (let i = 0; i < 4; i++) {
    L.applyLanes(doc, win);
    assert.ok(!hidden(toast) && hidden(caption), `pass ${i + 1}: nothing swaps back`);
  }
  toast.remove();
  run();
  assert.ok(!hidden(caption), 'the caption comes back after the toast');
  caption.remove();
  T.clearWaitingToasts?.();
});
