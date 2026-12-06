// The credits hold their last frame after the roll until the player closes the screen, and a
// REPLAY control in the bottom controls bar rolls them again (m02 credits probe, 5 Dec 2026: the
// overlay faded and the roll could not be seen again).
// Run with: node --test test/js/credits-hold-and-replay.test.mjs
import test, { after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const moduleSrc = process.env.BV_SRC || join(js, 'music/bond-visualiser.js');
const css = readFileSync(join(here, '../../public/break_escape/css/bond-visualiser.css'), 'utf8');
const url = (p) => pathToFileURL(join(js, p)).href;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
Object.assign(globalThis, { window: dom.window, document: dom.window.document });
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
// The visualiser starts intervals and animation-frame loops; leave nothing running when the tests end.
globalThis.requestAnimationFrame = (f) => dom.window.requestAnimationFrame(f);
globalThis.cancelAnimationFrame = (id) => dom.window.cancelAnimationFrame(id);
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
after(() => { mock.timers.reset(); dom.window.close(); });
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

// The real module, with the neighbours it needs from the game stubbed out
const src = readFileSync(moduleSrc, 'utf8')
  .replace("import MusicController from './music-controller.js';",
    "const MusicController = { isLeader: true, requestLeadership() {}, getState: () => ({ playing: globalThis.__playing, isLeader: globalThis.__leader }), skip() {}, pause() {}, resume() {}, stopAfterCurrentTrack() { globalThis.__stopAfter++; } };")
  .replace(/import \{ silenceBackgroundForEnding, AUDIO_HOLD_TEXT \} from '\.\/ending-audio\.js';/, "const silenceBackgroundForEnding = () => {}; const AUDIO_HOLD_TEXT = 'HOLD';")
  .replace("'../utils/display-dashes.js'", `'${url('utils/display-dashes.js')}'`)
  .replace("'./credits-theme.js'", `'${url('music/credits-theme.js')}'`)
  .replace("'./closing-sequence.js'", `'${url('music/closing-sequence.js')}'`)
  .replace("import { returnToMissions } from '../ui/success-screen.js';", "const returnToMissions = () => { globalThis.__exited = true; };")
  .replace("import { cctvFeeds } from './cctv-feeds.js';", "const cctvFeeds = () => [];")
  .replace("import { ASSETS_PATH } from '../config.js';", "const ASSETS_PATH = '';");
const { BondVisualiser } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

const label = () => document.getElementById('bv-cr-label');
const overlay = () => document.getElementById('bv-credits-overlay');
const replay = () => document.getElementById('bv-replay-btn');
const close = () => document.getElementById('bv-close-btn');
const lines = [{ text: 'MISSION COMPLETE' }, { text: 'SCORE 93 / 100' }];
const roll = (n = 12) => { for (let i = 0; i < n; i++) mock.timers.tick(1000); };
const press = (el) => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
globalThis.__playing = true;
globalThis.__leader = true;
globalThis.__stopAfter = 0;
let musicStarts = 0;
window.startEndingReplayMusic = () => { musicStarts++; return { autoStop: true }; };

// The plain-screen tests run first on purpose: _missionOver is never reset once set.
test('on a plain credits screen the X still closes it, hiding the credits and REPLAY', () => {
  BondVisualiser.open({ credits: lines, headerText: 'CREDITS' });
  mock.timers.tick(500);
  assert.equal(replay().hidden, true, 'hidden during the roll');
  roll();
  assert.equal(replay().hidden, false, 'shown after the roll');
  close().click();
  assert.equal(document.getElementById('bond-vis-overlay').classList.contains('bv-open'), false);
  assert.equal(overlay().style.display, 'none');
  assert.equal(replay().hidden, true);
});

test('Escape and X during a replay stop it: no line changes afterwards', () => {
  for (const closer of [() => close().click(), () => document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }))]) {
    BondVisualiser.open({ credits: lines, headerText: 'CREDITS' });
    roll();
    press(replay());
    mock.timers.tick(500);
    assert.equal(label().textContent, 'MISSION COMPLETE', 'replay is rolling');
    closer();
    assert.equal(overlay().style.display, 'none');
    const after = label().textContent;
    roll(30);
    assert.equal(label().textContent, after, 'nothing rolls after the close');
    assert.equal(replay().hidden, true);
  }
});

test('the replay control sits in the controls bar, not the header, hidden until the roll ends', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  assert.ok(replay().closest('.bv-controls'), 'in the controls bar');
  assert.equal(replay().closest('.bv-header'), null, 'the header never changes');
  assert.equal(replay().hidden, true, 'hidden while rolling');
  mock.timers.tick(500);
  assert.equal(replay().hidden, true, 'still hidden mid-roll');
});

test('after the last line the credits stay up, with the final frame and a REPLAY button', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  roll();
  assert.equal(label().textContent, 'SCORE 93 / 100');
  assert.equal(replay().hidden, false);
  roll(30);   // a long wait: nothing fades or hides
  assert.notEqual(overlay().style.display, 'none');
  assert.equal(overlay().style.opacity, '1');
  assert.equal(label().textContent, 'SCORE 93 / 100');
  assert.equal(replay().hidden, false);
});

test('REPLAY rolls the lines again from the first, then holds the last frame again', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  roll();
  press(replay());
  assert.equal(replay().hidden, true, 'hidden again while it rolls');
  mock.timers.tick(500);
  assert.equal(label().textContent, 'MISSION COMPLETE');
  roll();
  assert.equal(label().textContent, 'SCORE 93 / 100');
  assert.equal(replay().hidden, false);
});

test('a double-click on REPLAY starts one roll, not two', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  roll();
  press(replay());
  press(replay());
  mock.timers.tick(500);
  assert.equal(label().textContent, 'MISSION COMPLETE');
  roll(6);   // one roll: line 2 is up by now
  assert.equal(label().textContent, 'SCORE 93 / 100');
  roll();
  assert.equal(label().textContent, 'SCORE 93 / 100');
  assert.equal(replay().hidden, false);
});

test('keyboard focus lands on the close control after REPLAY hides itself', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  roll();
  replay().focus();
  press(replay());
  assert.equal(document.activeElement, close());
});

test('new credits arriving while the last frame is held hide REPLAY and roll the new lines', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  roll();
  assert.equal(replay().hidden, false);
  BondVisualiser.open({ credits: [{ text: 'NEW ONE' }, { text: 'NEW TWO' }], missionOver: true });
  assert.equal(replay().hidden, true);
  mock.timers.tick(500);
  assert.equal(label().textContent, 'NEW ONE');
  roll();
  assert.equal(label().textContent, 'NEW TWO');
  press(replay());
  mock.timers.tick(500);
  assert.equal(label().textContent, 'NEW ONE', 'REPLAY rolls the new lines, not the old');
});

test('REPLAY restarts the ending track when nothing is playing, and leaves a playing one alone', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  roll();
  const before = musicStarts, stops = globalThis.__stopAfter;
  globalThis.__playing = true;
  press(replay());
  assert.equal(musicStarts, before, 'still playing: untouched');
  roll();
  globalThis.__playing = false;
  press(replay());
  assert.equal(musicStarts, before + 1, 'track ended: restarted once');
  assert.equal(globalThis.__stopAfter, stops + 1, 'autoStop honoured again');
  globalThis.__playing = true;
});

test('a follower tab never restarts the ending track on REPLAY (it would take the music from the leader)', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  roll();
  const before = musicStarts, stops = globalThis.__stopAfter;
  globalThis.__playing = false;
  globalThis.__leader = false;
  try {
    press(replay());
    assert.equal(musicStarts, before, 'follower: not restarted');
    assert.equal(globalThis.__stopAfter, stops, 'follower: no stop flag');
    mock.timers.tick(500);
    assert.equal(label().textContent, 'MISSION COMPLETE', 'the roll itself still replays');
  } finally {
    globalThis.__leader = true;
    globalThis.__playing = true;
  }
});

test('REPLAY does not echo the credit lines into the review log a second time', () => {
  const had = window.gameScenario;
  window.gameScenario = { creditsTheme: 'cyber' };   // the theme that logs credits
  try {
    const logged = () => [...document.querySelectorAll('#bv-log-scroll .bv-log-line')].filter(e => /MISSION COMPLETE|SCORE 93/.test(e.textContent)).length;
    BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
    roll();
    const first = logged();
    assert.ok(first >= 1, 'the first roll logs the credit lines');
    press(replay());
    roll();
    assert.equal(logged(), first, 'the replay adds no log lines');
  } finally {
    window.gameScenario = had;
  }
});

test('showing REPLAY re-fits the credits band (the controls bar may wrap)', () => {
  BondVisualiser.open({ credits: lines, missionOver: true, headerText: 'MISSION COMPLETE' });
  mock.timers.tick(500);
  const bar = document.querySelector('#bond-vis-overlay .bv-controls');
  let measured = 0;
  bar.getBoundingClientRect = () => { measured++; return { top: 0, bottom: 0, height: 0 }; };
  for (let i = 0; i < 30 && label().textContent !== 'SCORE 93 / 100'; i++) mock.timers.tick(1000);
  assert.equal(replay().hidden, true, 'the last line is up, REPLAY not yet');
  measured = 0;                 // only the step that ends the roll counts
  for (let i = 0; i < 30 && replay().hidden; i++) mock.timers.tick(1000);
  assert.equal(replay().hidden, false);
  assert.ok(measured > 0, 'the controls bar was measured when REPLAY appeared');
  measured = 0;
  press(replay());              // REPLAY hides again
  assert.ok(measured > 0, 'and again when it hid');
  delete bar.getBoundingClientRect;
});

test('a mission-over screen has no way back into the game: EXIT MISSION still leaves', () => {
  close().click();
  assert.equal(globalThis.__exited, true);
});

test('the control is pixel UI: 2px border, pixel font, no radius', () => {
  const rule = css.slice(css.indexOf('#bond-vis-overlay .bv-btn {'), css.indexOf('}', css.indexOf('#bond-vis-overlay .bv-btn {')));
  assert.match(rule, /border: 2px solid/);
  assert.match(rule, /Press Start 2P/);
  assert.doesNotMatch(rule, /radius/);
  assert.match(css, /#bond-vis-overlay \.bv-replay-btn\[hidden\]/);
  assert.match(src, /class="bv-btn gold bv-replay-btn"/);
});
