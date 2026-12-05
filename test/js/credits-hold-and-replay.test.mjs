// The credits hold their last frame after the roll until the player closes the screen, and a
// REPLAY control beside the close button rolls them again (m02 credits probe, 5 Dec 2026: the
// overlay faded and the roll could not be seen again).
// Run with: node --test test/js/credits-hold-and-replay.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = readFileSync(join(here, '../../public/break_escape/css/bond-visualiser.css'), 'utf8');
const url = (p) => pathToFileURL(join(js, p)).href;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
Object.assign(globalThis, { window: dom.window, document: dom.window.document });
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

// The real module, with the neighbours it needs from the game stubbed out
const src = readFileSync(join(js, 'music/bond-visualiser.js'), 'utf8')
  .replace("import MusicController from './music-controller.js';",
    "const MusicController = { isLeader: true, requestLeadership() {}, getState: () => ({}), skip() {}, pause() {}, resume() {}, stopAfterCurrentTrack() {} };")
  .replace(/import \{ silenceBackgroundForEnding, AUDIO_HOLD_TEXT \} from '\.\/ending-audio\.js';/, "const silenceBackgroundForEnding = () => {}; const AUDIO_HOLD_TEXT = 'HOLD';")
  .replace("'../utils/display-dashes.js'", `'${url('utils/display-dashes.js')}'`)
  .replace("'./credits-theme.js'", `'${url('music/credits-theme.js')}'`)
  .replace("'./closing-sequence.js'", `'${url('music/closing-sequence.js')}'`)
  .replace("import { returnToMissions } from '../ui/success-screen.js';", "const returnToMissions = () => { globalThis.__exited = true; };")
  .replace("import { cctvFeeds } from './cctv-feeds.js';", "const cctvFeeds = () => [];")
  .replace("import { ASSETS_PATH } from '../config.js';", "const ASSETS_PATH = '';");
const { BondVisualiser } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

const tick = (ms) => new Promise((r) => setTimeout(r, ms));
const label = () => document.getElementById('bv-cr-label');
const overlay = () => document.getElementById('bv-credits-overlay');
const replay = () => document.getElementById('bv-replay-btn');
const lines = [{ text: 'MISSION COMPLETE' }, { text: 'SCORE 93 / 100' }];

test('the replay control sits next to the close button, hidden until the roll ends', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  const close = document.getElementById('bv-close-btn');
  assert.equal(replay().nextElementSibling, close);
  assert.equal(replay().hidden, true, 'hidden while rolling');
});

test('after the last line the credits stay up, with the final frame and a REPLAY button', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  for (let i = 0; i < 12; i++) t.mock.timers.tick(1000);
  assert.equal(label().textContent, 'SCORE 93 / 100');
  assert.equal(replay().hidden, false);
  for (let i = 0; i < 30; i++) t.mock.timers.tick(1000);   // a long wait: nothing fades or hides
  assert.notEqual(overlay().style.display, 'none');
  assert.equal(overlay().style.opacity, '1');
  assert.equal(label().textContent, 'SCORE 93 / 100');
  assert.equal(replay().hidden, false);
});

test('REPLAY rolls the lines again from the first, then holds the last frame again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  for (let i = 0; i < 12; i++) t.mock.timers.tick(1000);
  replay().click();
  assert.equal(replay().hidden, true, 'hidden again while it rolls');
  t.mock.timers.tick(500);
  assert.equal(label().textContent, 'MISSION COMPLETE');
  for (let i = 0; i < 12; i++) t.mock.timers.tick(1000);
  assert.equal(label().textContent, 'SCORE 93 / 100');
  assert.equal(replay().hidden, false);
});

test('a mission-over screen has no way back into the game: EXIT MISSION still leaves', () => {
  document.getElementById('bv-close-btn').click();
  assert.equal(globalThis.__exited, true);
});

test('the control is pixel UI: 2px border, pixel font, no radius', () => {
  const rule = css.slice(css.indexOf('.bv-replay-btn {'), css.indexOf('}', css.indexOf('.bv-replay-btn {')));
  assert.match(rule, /border: 2px solid/);
  assert.match(rule, /Press Start 2P/);
  assert.doesNotMatch(rule, /radius/);
});
