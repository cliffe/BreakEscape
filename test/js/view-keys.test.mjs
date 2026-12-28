// Esc and Tab in the full-screen music views (the visualiser and the Night Sea): Esc closes the
// view and never reaches the Paused menu, Tab stays inside, focus comes back. End credits are left alone.
// Run with: node test/js/view-keys.test.mjs
import test, { after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const moduleSrc = process.env.BV_SRC || join(js, 'music/bond-visualiser.js');
const url = (p) => pathToFileURL(join(js, p)).href;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
Object.assign(globalThis, { window: dom.window, document: dom.window.document });
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
// missionEndState (test bridge) needs a laid-out overlay; zero height keeps the band maths at 0
dom.window.HTMLElement.prototype.getBoundingClientRect = () => ({ width: 100, height: 0, top: 0, bottom: 0, left: 0, right: 100 });
globalThis.requestAnimationFrame = (f) => dom.window.requestAnimationFrame(f);
globalThis.cancelAnimationFrame = (id) => dom.window.cancelAnimationFrame(id);
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
after(() => { mock.timers.reset(); dom.window.close(); });
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

// Anything that would conclude, save or leave counts here; a skip must call none of them.
const calls = [];
globalThis.fetch = (...a) => { calls.push(['fetch', a[0]]); return Promise.resolve({ ok: true, json: async () => ({}) }); };
for (const name of ['concludeMission', 'saveGameState', 'saveProgress', 'exitMission', 'returnToMissions']) {
  window[name] = () => calls.push([name]);
}

const src = readFileSync(moduleSrc, 'utf8')
  .replace("import MusicController from './music-controller.js';",
    "const MusicController = { isLeader: true, requestLeadership() {}, getState: () => ({ playing: true, isLeader: true }), skip() { globalThis.__trackSkips = (globalThis.__trackSkips || 0) + 1; }, pause() { globalThis.__paused = (globalThis.__paused || 0) + 1; }, resume() {}, stopAfterCurrentTrack() {} };")
  .replace(/import \{ silenceBackgroundForEnding, AUDIO_HOLD_TEXT \} from '\.\/ending-audio\.js';/, "const silenceBackgroundForEnding = () => {}; const AUDIO_HOLD_TEXT = 'HOLD';")
  .replace("'../utils/display-dashes.js'", `'${url('utils/display-dashes.js')}'`)
  .replace("'./credits-theme.js'", `'${url('music/credits-theme.js')}'`)
  .replace("'./closing-sequence.js'", `'${url('music/closing-sequence.js')}'`)
  .replace("import { returnToMissions } from '../ui/success-screen.js';", "const returnToMissions = () => { globalThis.__exited = (globalThis.__exited || 0) + 1; };")
  .replace("import { cctvFeeds } from './cctv-feeds.js';", "const cctvFeeds = () => [];")
  .replace("import { ASSETS_PATH } from '../config.js';", "const ASSETS_PATH = '';");
const { BondVisualiser: BV } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));


// A stand-in for the game menu, registered as ui/game-menu.js _bindKeys does (window: a
// capture listener that decides, a bubble listener that opens), before any view opens.
let paused = 0, mayOpen = false;
window.addEventListener('keydown', e => { if (e.key === 'Escape') mayOpen = true; }, true);
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.repeat && mayOpen) paused++; });

// Count the window keydown capture listeners added after the stand-in's
const live = new Set();
const add = window.addEventListener.bind(window), remove = window.removeEventListener.bind(window);
window.addEventListener = (type, fn, capture) => { if (type === 'keydown' && capture === true) live.add(fn); add(type, fn, capture); };
window.removeEventListener = (type, fn, capture) => { if (type === 'keydown' && capture === true) live.delete(fn); remove(type, fn, capture); };

// Two game controls behind the view
document.body.innerHTML = '<button id="hud-a">a</button><button id="hud-b">b</button>';

const $ = (id) => document.getElementById(id);
const isOpen = () => $('bond-vis-overlay').classList.contains('bv-open');
function key(name, init = {}) {
  const e = new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  (document.activeElement || document.body).dispatchEvent(e);
  return e;
}
const inView = () => $('bond-vis-overlay').contains(document.activeElement);

for (const view of ['vis', 'sea']) {
  // jsdom loads no stylesheet, so both views offer every control here
  const open = () => { BV.open({ view }); };

  test(`${view}: Esc closes the view and the pause listener is not called; after that Esc reaches it`, () => {
    paused = 0;
    open();
    const e = key('Escape');
    assert.equal(isOpen(), false);
    assert.equal(paused, 0, 'the Paused menu stayed shut');
    assert.equal(e.defaultPrevented, true);
    assert.equal(live.size, 0);
    key('Escape');
    assert.equal(paused, 1);
  });

  test(`${view}: Tab and Shift+Tab wrap inside the view`, () => {
    $('hud-a').focus();
    open();
    const seen = [];
    for (let i = 0; i < 60; i++) {
      assert.equal(key('Tab').defaultPrevented, true);
      assert.ok(inView(), `Tab ${i} left the view`);
      if (seen.includes(document.activeElement)) break;
      seen.push(document.activeElement);
    }
    assert.ok(seen.length > 1);
    assert.equal(document.activeElement, seen[0], 'last wraps to first');
    key('Tab', { shiftKey: true });
    assert.equal(document.activeElement, seen.at(-1), 'first wraps back to last');
    BV.close();
  });

  for (const [how, close] of [['Esc', () => key('Escape')], ['the close button', () => $('bv-close-btn').click()]]) {
    test(`${view}: closing by ${how} puts focus back and leaves no listener`, () => {
      $('hud-b').focus();
      open();
      key('Tab');
      assert.ok(inView());
      close();
      assert.equal(isOpen(), false);
      assert.equal(document.activeElement, $('hud-b'));
      assert.equal(live.size, 0);
    });
  }
}

test('focus that was nowhere does not stay on a hidden view control', () => {
  document.activeElement.blur();
  BV.open();
  key('Tab');
  assert.ok(inView());
  key('Escape');
  assert.equal(document.activeElement, document.body);
});

for (const [name, extra] of [['credits that can be closed', {}], ['a forced ending', { disableClose: true }]]) {
  test(`${name} taking over an open view: no listener or trap is left, Esc and Tab as for credits`, () => {
    $('hud-a').focus();
    BV.open();
    key('Tab');
    assert.equal(live.size, 1, 'the view had the keys');
    const at = document.activeElement;
    BV.open({ credits: [{ text: 'MISSION COMPLETE', style: 'title' }], ...extra });
    assert.equal(live.size, 0);
    assert.equal(document.activeElement, at, 'focus is not moved');
    assert.equal(key('Tab').defaultPrevented, false, 'Tab is free');
    assert.equal(document.querySelectorAll('[inert]').length, 0);
    paused = 0;
    key('Escape');
    // As before this change: a forced ending swallows Esc; credits with a way out close and pass it on
    assert.equal(isOpen(), !!extra.disableClose);
    assert.equal(paused, extra.disableClose ? 0 : 1);
  });
}
