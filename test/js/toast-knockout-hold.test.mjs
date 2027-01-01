// Toasts wait while the player is knocked out and survive the Respawn reload.
// Fake timers and clock; jsdom; the real notifications.js. Run with: node test/js/toast-knockout-hold.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
let down = false;
window.playerHealth = { isKO: () => down };
window.breakEscapeConfig = { gameId: 7 };

// A fresh module each call, as the page Respawn reloads has
let loads = 0;
const load = () => import(dataUrl(`// ${++loads}\n` + readFileSync(join(js, 'systems/notifications.js'), 'utf8')
  .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
  .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
  .split("'../utils/overlay-open.js'").join(`'${dataUrl('export const fullScreenPanelOpen = () => false;')}'`)));

const container = document.getElementById('notification-container');
const shown = () => [...container.querySelectorAll('.notification')].filter((t) => !t._toast.closing)
  .map((t) => t.querySelector('.notification-message').textContent);
function start() {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 2_000_000 });
  container.innerHTML = '';
  window.sessionStorage.clear();
  window.breakEscapeRespawning = false;
  down = false;
}
const DUR = 5000;

test('a toast up at the knockout and ones raised after wait, then come back after Respawn in order', async () => {
  start();
  const before = await load();
  before.gameAlert('Already up', 'info', '', DUR);
  mock.timers.tick(before.RECENT_TOAST_MS + 1000);
  down = true;
  before.holdToastsForKnockout();
  before.gameAlert('What the fight cost', 'warning', '', DUR);
  before.gameAlert('Task done', 'success', '', DUR);
  mock.timers.tick(60000);
  assert.deepEqual(shown(), ['Already up'], 'the one that was up waits; nothing new paints');
  // Respawn: health reset, then the save, then the reload
  window.breakEscapeRespawning = true;
  down = false;
  mock.timers.tick(2000);
  assert.deepEqual(shown(), ['Already up']);
  before.saveKnockoutToasts();

  container.innerHTML = '';
  window.breakEscapeRespawning = false;
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 2_100_000 });
  const after = await load();
  assert.equal(after.restoreKnockoutToasts(), 3);
  mock.timers.tick(400);
  assert.deepEqual(shown(), ['Already up', 'What the fight cost'], 'two show at once; the third waits its turn');
  mock.timers.tick(DUR + 1000);
  assert.ok(shown().includes('Task done'));
  assert.equal(after.restoreKnockoutToasts(), 0, 'restored once only');
});

test('words raised again just after the reload are read once, not twice', async () => {
  start();
  const before = await load();
  down = true;
  before.holdToastsForKnockout();
  before.gameAlert('Sent again', 'warning', 'Case', DUR);
  before.gameAlert('Only carried', 'info', '', DUR);
  before.saveKnockoutToasts();
  down = false;
  // The reload: the old page's timers go with it
  container.innerHTML = '';
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 2_100_000 });
  const after = await load();
  after.restoreKnockoutToasts();
  // The Mission Brief keeps the carried copies waiting, while a warning paints at once and times out
  window.missionBriefPending = true;
  after.gameAlert('Sent again', 'warning', 'Case', DUR);
  const seen = [];
  for (let i = 0; i < 80; i++) {
    if (i === 30) window.missionBriefPending = false;
    mock.timers.tick(500);
    container.querySelectorAll('.notification').forEach((t) => { if (!seen.includes(t)) seen.push(t); });
  }
  const words = seen.map((t) => t.querySelector('.notification-message').textContent).sort();
  assert.deepEqual(words, ['Only carried', 'Sent again']);
});

test('another game does not get the saved toasts', async () => {
  start();
  const N = await load();
  down = true;
  N.holdToastsForKnockout();
  N.gameAlert('Mine', 'info', '', DUR);
  N.saveKnockoutToasts();
  window.breakEscapeConfig.gameId = 8;
  assert.equal((await load()).restoreKnockoutToasts(), 0);
  window.breakEscapeConfig.gameId = 7;
});

test('if the screen goes with no reload, held toasts show for their full time', async () => {
  start();
  const N = await load();
  N.gameAlert('Up', 'info', '', DUR);
  mock.timers.tick(N.RECENT_TOAST_MS + 100);
  down = true;
  N.holdToastsForKnockout();
  const box = document.getElementById('notification-container');
  assert.equal(box.style.visibility, 'hidden', 'nothing sits across the KNOCKED OUT title');
  N.gameAlert('Held', 'error', '', DUR);
  mock.timers.tick(60000);
  down = false;
  mock.timers.tick(400);
  assert.equal(box.style.visibility, '', 'shown again once the screen has gone');
  assert.deepEqual(shown().sort(), ['Held', 'Up']);
  mock.timers.tick(DUR - 1000);
  assert.ok(shown().includes('Held'), 'its time started at the release');
});

test('the KO screen tells the toasts at the knockout and saves them at Respawn', () => {
  const src = readFileSync(join(js, 'ui/game-over-screen.js'), 'utf8');
  assert.match(src, /PLAYER_KO[\s\S]{0,600}holdToastsForKnockout/);
  assert.match(src, /stateSync\.sync\(\)[\s\S]*saveKnockoutToasts[\s\S]*window\.location\.href = url/);
  assert.match(readFileSync(join(js, 'core/game.js'), 'utf8'), /restoreKnockoutToasts\?\.\(\)/);
});
