// The cyber theme's ambient filler log (logMessages, e.g. "> EVIDENCE PRESERVED") is paused while
// logCredits credit lines are rolling, so the filler does not read as part of the scenario's report
// (sis02 release-gate playtest, 12 Dec). It resumes once the roll has ended. A theme without
// logCredits keeps its filler throughout.
// Run with: node test/js/credits-ticker-pause.test.mjs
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

// The filler tick reads performance.now(), which mock.timers does not move: drive it from the same clock
let clock = 1e6;
globalThis.performance.now = () => clock;
const tick = (n) => { for (let i = 0; i < n; i++) { clock += 1000; mock.timers.tick(1000); } };

const logText = () => [...document.querySelectorAll('#bv-log-scroll .bv-log-line')].map(e => e.textContent);
const filler = (theme) => {
  const m = { cyber: /^> (TIMELINE RECONSTRUCTED|EVIDENCE PRESERVED|LOGS RETAINED FOR REVIEW|CONTROLS UNDER REVIEW|LESSONS LEARNED RECORDED|MONITORING RESTORED)$/ };
  return logText().filter(t => (m[theme] || /^$/).test(t)).length;
};
const credits = Array.from({ length: 6 }, (_, i) => ({ text: `CREDIT LINE ${i + 1}` }));

test('cyber theme: no filler log lines while the credits roll; filler resumes after the roll', () => {
  window.gameScenario = { creditsTheme: 'cyber' };
  BondVisualiser.open({ credits, headerText: 'INCIDENT REVIEW' });
  const before = filler('cyber');
  // Six lines at ~3.45 s each: ~21 s of roll, about seven filler ticks at 2.8 s if unpaused
  tick(18);
  assert.ok(logText().some(t => t.includes('CREDIT LINE 3')), 'credit lines are echoed in the log');
  assert.equal(filler('cyber') - before, 0, 'no filler while the credits roll');
  tick(20);
  assert.ok(logText().some(t => t.includes('CREDIT LINE 6')), 'the roll finished');
  assert.ok(filler('cyber') - before >= 1, 'filler resumes after the roll');
  BondVisualiser.close?.();
});

test('a theme without logCredits keeps its filler during the roll', () => {
  window.gameScenario = {};
  BondVisualiser.open({ credits, headerText: 'CREDITS' });
  const n0 = logText().length;
  tick(12);
  assert.ok(logText().length - n0 >= 2, 'ambient log lines keep coming');
  BondVisualiser.close?.();
});
