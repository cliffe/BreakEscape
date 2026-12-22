// The real notifications.js over a confirm or read-only popup (review R1 m1, m2, m4): info timers
// wait and run again on close, a press on a toast's X leaves focus in the dialog, and setting a
// read-only popup aside for a call and restoring it both place the toasts again.
// Run with: node test/js/toast-popup-hold-focus.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const N = await import(dataUrl(readFileSync(join(js, 'systems/notifications.js'), 'utf8')
  .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
  .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
  .split("'../utils/overlay-open.js'").join(`'${dataUrl('export const fullScreenPanelOpen = () => false;')}'`)));

const container = document.getElementById('notification-container');
const reset = () => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 2_000_000 });
  document.querySelectorAll('.game-confirm-overlay, .game-display-overlay').forEach((el) => el.remove());
  N.modalDialogClosed();
  N.clearWaitingToasts();
  container.innerHTML = '';
};
const press = (el) => {
  const e = new dom.window.MouseEvent('mousedown', { bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e.defaultPrevented;
};

test('a press on the X or the action over a popup is stopped from taking focus, and only then', () => {
  reset();
  const toast = N.showNotification('careful', 'warning', '', 60000, { action: { label: 'Go', onPress: () => {} } });
  const x = toast.querySelector('.notification-close');
  const action = toast.querySelector('.notification-action');
  assert.equal(press(x), false, 'no popup: the browser default stands');
  N.gameConfirm('Switch it off?', 'Switch off', 'Leave it');
  const focused = document.activeElement;
  assert.equal(press(x), true);
  assert.equal(press(action), true);
  x.click();
  assert.equal(document.activeElement, focused);
});

test('an info toast that shows while a popup is up waits, and runs again when it closes', () => {
  reset();
  const overlay = document.createElement('div');
  overlay.className = 'game-confirm-overlay';
  document.body.appendChild(overlay);
  // Raised while the popup is up: painted a moment later, under the popup
  N.showNotification('raised under it', 'info', '', 5000);
  mock.timers.tick(1000);
  const toast = container.querySelector('.notification');
  assert.ok(toast, 'painted');
  mock.timers.tick(20000);
  assert.ok(toast.isConnected && !toast._toast.closing, 'not expired while hidden');
  overlay.remove();
  N.modalDialogClosed();
  mock.timers.tick(7000);
  assert.ok(!toast.isConnected, 'runs out after the popup');
});

test('a read-only popup set aside for a call and restored places the toasts again', () => {
  reset();
  let passes = 0;
  window.hudLanesRelayout = () => { passes++; };
  N.gameDisplay('A note', 'Rota');
  const overlay = document.querySelector('.game-display-overlay');
  passes = 0;
  assert.equal(overlay._gameDisplayAside(), true);
  assert.equal(passes, 1);
  assert.equal(overlay._gameDisplayRestore(), true);
  assert.equal(passes, 2);
  delete window.hudLanesRelayout;
});
