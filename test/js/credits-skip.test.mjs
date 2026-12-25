// Credits skip: after the first card a tap, click or Esc jumps the credits to their final
// screen (REPLAY and EXIT), and that screen is the same as the one a player who watched gets.
// m10's credits held the player about two minutes with nothing they could do.
// A finger skips only on "Tap to skip" itself: a stray tap lost the outcome and the lessons.
// Run with: node test/js/credits-skip.test.mjs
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

// The test bridge's credits report, run on this DOM
const stateSrc = readFileSync(join(js, 'systems/test-bridge/state.js'), 'utf8');
const missionEndState = new Function('successScreenState',
  `${stateSrc.match(/function missionEndState\(\) \{[\s\S]*?\n\}\n/)[0]}; return missionEndState();`).bind(null, () => null);

const $ = (id) => document.getElementById(id);
const label = () => $('bv-cr-label');
const hint = () => $('bv-skip-hint');
const isOpen = () => $('bond-vis-overlay').classList.contains('bv-open');
const logLines = () => [...$('bv-log-scroll').children].map(n => n.textContent);
const clearLog = () => { $('bv-log-scroll').innerHTML = ''; };

// A two-line closing card (2.5 s + 1.5 s a line = 5.5 s), then three credits
const LINES = [
  { lines: ['The grid stayed up.', 'Nobody outside the room will hear.'] },
  { text: 'MISSION COMPLETE', style: 'title' },
  { text: '-- IN THIS OPERATION --', style: 'section-header' },
  { text: 'AGENT HAX: On the line to the end.', style: 'warning' },
];
const CARD_END = 450 + 5500;        // the card's hold ends here; skipping starts
// Small steps: a timer set while another fires runs on a later step
const tick = (ms) => { for (let t = 0; t < ms; t += 50) mock.timers.tick(Math.min(50, ms - t)); };
const watch = () => { for (let i = 0; i < 40; i++) tick(1000); };

function tap(el, { x = 10, y = 10, toX = x, toY = y, detail = 1 } = {}) {
  el.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
  if (toX !== x || toY !== y) el.dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true, clientX: toX, clientY: toY }));
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, clientX: toX, clientY: toY, detail }));
}
const stage = () => document.querySelector('.bv-stage');
function esc(target = document.body, init = {}) {
  const e = new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
}

/** Everything the final screen shows, for comparing a skipped roll with a watched one. */
function snapshot({ withLog = false } = {}) {
  const l = label();
  const end = missionEndState();
  return {
    text: l.textContent,
    className: l.className,
    look: [l.style.color, l.style.fontSize, l.style.fontFamily, l.style.opacity],
    rows: l.querySelectorAll('.bv-cr-card-line').length,
    replayHidden: $('bv-replay-btn').hidden,
    closeShown: $('bv-close-btn').style.display !== 'none',
    closeText: $('bv-close-btn').textContent,
    status: $('bv-status-val')?.textContent,
    hintHidden: hint().hidden,
    skippable: BV.isCreditsSkippable(),
    open: isOpen(),
    end: end && { kind: end.kind, closable: end.closable, exitMission: end.exitMission, skippable: end.skippable },
    ...(withLog ? { log: logLines() } : {}),
  };
}

/** Roll `opts` once watched and once skipped just after the card; return both final screens. */
function watchedAndSkipped(opts, { withLog = false, skipWith = () => tap(stage()) } = {}) {
  BV.open(opts); if (withLog) clearLog();
  watch();
  const watched = snapshot({ withLog });
  BV.open(opts); if (withLog) clearLog();
  tick(CARD_END + 10);
  assert.equal(BV.isCreditsSkippable(), true, 'skippable once the card has had its time');
  skipWith();
  const skipped = snapshot({ withLog });
  tick(1000);   // nothing changes after a skip
  assert.deepEqual(snapshot({ withLog }), skipped);
  return { watched, skipped };
}

// Plain (closable) screens first: _missionOver is never unset once set.
test('a tap during the first card does nothing; after it the roll jumps to the last line', () => {
  BV.open({ credits: LINES, headerText: 'CREDITS' });
  tick(500);
  assert.match(label().textContent, /The grid stayed up\./);
  assert.equal(hint().hidden, true, 'no hint before skipping works');
  tap(stage());
  esc(document.body, {});   // closable: Esc closes, as before
  assert.equal(isOpen(), false, 'Esc on a closable credits screen still closes it');

  BV.open({ credits: LINES, headerText: 'CREDITS' });
  tick(CARD_END - 100);
  tap(stage());
  assert.match(label().textContent, /The grid stayed up\./, 'card still up');
  assert.equal(BV.isCreditsSkippable(), false);
  tick(200);
  assert.equal(BV.isCreditsSkippable(), true);
  assert.equal(hint().hidden, false, 'hint shows once skipping works');
  assert.equal(hint().textContent, 'Click or press Esc to skip');
  assert.equal(missionEndState().skippable, true, 'test bridge reports it');
  tap(stage());
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.');
  assert.equal(label().style.opacity, '1');
  assert.equal($('bv-replay-btn').hidden, false);
  assert.equal(hint().hidden, true, 'hint gone on the final screen');
  assert.equal(missionEndState().skippable, false);
  BV.close();
});

test('touch screens get "Tap to skip"', () => {
  window.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
  BV.open({ credits: LINES });
  tick(CARD_END + 10);
  assert.equal(hint().textContent, 'Tap to skip');
  delete window.matchMedia;
  BV.close();
});

// A finger: pointerdown says 'touch', and the page says coarse pointer
function finger(el, opts) {
  const mark = (e) => Object.defineProperty(e, 'pointerType', { value: 'touch', configurable: true });
  dom.window.addEventListener('pointerdown', mark, { capture: true, once: true });
  tap(el, opts);
}
const NUDGE = 'bv-skip-hint-nudge';
const inView = (seen = true) => {
  hint().getBoundingClientRect = () => (seen
    ? { width: 90, height: 44, top: 700, bottom: 744, left: 10, right: 100 }
    : { width: 90, height: 44, top: 5000, bottom: 5044, left: 10, right: 100 });
};
function onPhone(fn) {
  window.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
  const size = [window.innerWidth, window.innerHeight];
  Object.assign(window, { innerWidth: 390, innerHeight: 844 });
  try { fn(); } finally {
    delete window.matchMedia;
    Object.assign(window, { innerWidth: size[0], innerHeight: size[1] });
    if (hint()) delete hint().getBoundingClientRect;
    BV.close();
  }
}

test('touch: only "Tap to skip" skips; a tap elsewhere makes it stand out for a moment', () => onPhone(() => {
  BV.open({ credits: LINES });
  inView();
  tick(CARD_END + 10);
  for (const el of [stage(), label(), $('bv-log-scroll')]) {
    finger(el);
    assert.equal(BV.isCreditsSkippable(), true, 'not skipped');
    assert.equal(hint().classList.contains(NUDGE), true, 'the hint stands out');
    tick(1300);
    assert.equal(hint().classList.contains(NUDGE), false, 'for a moment');
  }
  finger(stage(), { toY: 60 });
  assert.equal(hint().classList.contains(NUDGE), false, 'a drag is not a tap');
  finger($('bv-pause-btn'));
  assert.equal(hint().classList.contains(NUDGE), false, 'PAUSE keeps its own action');
  finger($('bv-pause-btn'));
  finger(stage());
  finger(hint());
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.', '"Tap to skip" skips');
  assert.equal(hint().classList.contains(NUDGE), false);
}));

test('touch: a tap during the first card brings "Tap to skip" up, and a quick second tap does not skip', () => onPhone(() => {
  BV.open({ credits: LINES });
  inView();
  tick(1000);
  assert.equal(hint().hidden, true);
  finger(stage());
  assert.equal(hint().hidden, false, 'the tap is answered');
  assert.equal(hint().classList.contains(NUDGE), true);
  assert.match(label().textContent, /The grid stayed up/, 'and the card stays');
  finger(hint());
  assert.match(label().textContent, /The grid stayed up/, 'the hint came up under the finger');
  tick(700);
  finger(hint());
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.');
}));

test('touch: when "Tap to skip" cannot be seen, a tap still skips', () => onPhone(() => {
  BV.open({ credits: LINES });
  inView(false);
  tick(CARD_END + 10);
  finger(stage());
  assert.equal(BV.isCreditsSkippable(), false);
}));

test('touch: a double tap on the first card does not skip, even when "Tap to skip" cannot be seen', () => onPhone(() => {
  BV.open({ credits: LINES });
  inView(false);
  tick(1000);
  finger(stage());
  tick(100);
  finger(stage());
  assert.equal(BV.isCreditsSkippable(), true, 'still rolling');
  tick(700);
  finger(stage());
  assert.equal(BV.isCreditsSkippable(), false, 'a later tap skips');
}));

test('a finger on a screen with a mouse, whose hint says to click, skips anywhere as before', () => {
  BV.open({ credits: LINES });
  tick(1000);
  finger(stage());
  assert.equal(BV.isCreditsSkippable(), false);
  assert.equal(hint().hidden, true, 'nothing new during the first card');
  tick(CARD_END);
  assert.equal(hint().textContent, 'Click or press Esc to skip');
  finger(stage());
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.');
  BV.close();
});

test('a mouse click on a touch screen skips anywhere, as before', () => onPhone(() => {
  BV.open({ credits: LINES });
  inView();
  tick(CARD_END + 10);
  tap(stage());
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.');
}));

test('closable credits: skipped final screen equals watched', () => {
  const { watched, skipped } = watchedAndSkipped({ credits: LINES, headerText: 'CREDITS' });
  assert.deepEqual(skipped, watched);
  BV.close();
});

test('controls keep their own action; a drag or a scroll is not a tap; a plain tap on the log is', () => {
  BV.open({ credits: LINES });
  tick(CARD_END + 10);
  const before = globalThis.__paused || 0;
  tap($('bv-pause-btn'));
  assert.equal(globalThis.__paused, before + 1, 'PAUSE pressed');
  assert.equal(BV.isCreditsSkippable(), true, 'and the credits did not skip');
  tap($('bv-mode-group').querySelector('[data-mode="wave"]'));
  assert.equal(BV.isCreditsSkippable(), true);
  tap($('bv-log-scroll'), { x: 10, y: 10, toX: 10, toY: 60 });
  assert.equal(BV.isCreditsSkippable(), true, 'drag on the log');
  $('bv-log-scroll').dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
  $('bv-log-scroll').dispatchEvent(new dom.window.Event('scroll'));
  $('bv-log-scroll').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, clientX: 5, clientY: 5, detail: 1 }));
  assert.equal(BV.isCreditsSkippable(), true, 'a press that scrolled the log');
  tap(stage());
  assert.equal(BV.isCreditsSkippable(), false, 'a plain tap on the screen skips');
  BV.open({ credits: LINES });
  tick(CARD_END + 10);
  stage().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, button: 2, detail: 1 }));
  assert.equal(BV.isCreditsSkippable(), true, 'right button');
  tap($('bv-log-scroll'));
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.', 'a plain tap on the log skips');
  BV.close();
});

test('a tap on the scrolling credits label skips; a drag on it does not', () => {
  BV.open({ credits: LINES });
  tick(CARD_END + 10);
  tap(label(), { x: 0, y: 0, toX: 0, toY: 40 });
  assert.equal(BV.isCreditsSkippable(), true);
  tap(label());
  assert.equal(BV.isCreditsSkippable(), false);
  assert.equal($('bv-replay-btn').hidden, false);
  BV.close();
});

// What elementFromPoint finds at the centre of the window (jsdom has none of its own)
const onTop = (el) => { document.elementFromPoint = () => el; };
const noHitTest = () => { delete document.elementFromPoint; };
const skippableRoll = (opts = { credits: LINES, disableClose: true }) => { BV.open(opts); tick(CARD_END + 10); };

test('a minigame or dialog left open under the credits does not block a tap or Esc', () => {
  window.MinigameFramework = { currentMinigame: {} };
  window.openModalCount = () => 1;
  const dlg = document.createElement('div');
  dlg.setAttribute('role', 'dialog');
  document.body.appendChild(dlg);
  for (const top of [() => stage(), () => label(), () => null]) {
    for (const skip of [() => tap(stage()), () => esc()]) {
      skippableRoll();
      onTop(top());
      skip();
      assert.equal(BV.isCreditsSkippable(), false);
    }
  }
  noHitTest();
  dlg.remove();
  delete window.MinigameFramework;
  delete window.openModalCount;
});

test('with something on top at the centre, Esc is refused', () => {
  const cover = document.createElement('div');
  document.body.appendChild(cover);
  skippableRoll();
  onTop(cover);
  const e = esc();
  assert.equal(BV.isCreditsSkippable(), true);
  assert.equal(e.defaultPrevented, false, 'left for whatever is on top');
  noHitTest();
  esc();
  assert.equal(BV.isCreditsSkippable(), false);
  cover.remove();
});

test('SKIP skips the credits while they can be skipped, and the track when they cannot', () => {
  const tracks = () => globalThis.__trackSkips || 0;
  BV.open({ credits: LINES, disableClose: true });
  tick(1000);
  let before = tracks();
  tap($('bv-skip-btn'));
  assert.equal(tracks(), before + 1, 'during the first card: the track');
  tick(CARD_END);
  before = tracks();
  tap($('bv-skip-btn'));
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.', 'the credits');
  assert.equal(tracks(), before, 'not the track');
  tap($('bv-skip-btn'));
  assert.equal(tracks(), before, 'the second tap of a double tap does not skip the ending\'s track');
  tick(700);
  tap($('bv-skip-btn'));
  assert.equal(tracks(), before + 1, 'on the final screen: the track again');
});

test('a scroll counts as a drag only when it moves what was pressed', () => {
  const press = (el) => el.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
  const scroll = (el) => el.dispatchEvent(new dom.window.Event('scroll'));
  const click = (el) => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, clientX: 5, clientY: 5, detail: 1 }));
  skippableRoll();
  press($('bv-log-scroll')); scroll($('bv-log-scroll')); click($('bv-log-scroll'));
  assert.equal(BV.isCreditsSkippable(), true, 'the pressed element scrolled');
  press(stage()); scroll($('bv-log-scroll')); click(stage());
  assert.equal(BV.isCreditsSkippable(), false, 'the log scrolled during a press elsewhere');
});

test('a repeated Esc does not close a closable visualiser', () => {
  BV.open({ credits: LINES });
  tick(1000);
  esc(document.body, { repeat: true });
  assert.equal(isOpen(), true);
  esc();
  assert.equal(isOpen(), false);
});

test('disableClose ending: Esc skips, never closes; final screen equals watched', () => {
  const opts = { credits: LINES, disableClose: true, headerText: 'CREDITS' };
  const { watched, skipped } = watchedAndSkipped(opts, { skipWith: () => esc() });
  assert.deepEqual(skipped, watched);
  assert.equal(skipped.open, true, 'Esc skipped and did not close');
  assert.equal(skipped.closeShown, true, 'close control back, as on a watched run');
  // Esc before the card is done does nothing here
  BV.open(opts);
  tick(1000);
  esc();
  assert.equal(isOpen(), true);
  assert.match(label().textContent, /The grid stayed up/);
  // A held Esc that skipped does not then close the screen
  tick(CARD_END);
  esc();
  esc(document.body, { repeat: true });
  assert.equal(isOpen(), true);
  BV.close();
});

test('logCredits theme: a skip logs every remaining line once, in order, as a watched run does', () => {
  window.gameScenario = { creditsTheme: 'cyber' };
  BV.open({ credits: LINES, disableClose: true }); watch();   // applies the theme
  const opts = { credits: LINES, disableClose: true };
  const { watched, skipped } = watchedAndSkipped(opts, { withLog: true });
  assert.deepEqual(skipped, watched);
  assert.deepEqual(skipped.log, ['> The grid stayed up.', '> Nobody outside the room will hear.',
    '> MISSION COMPLETE', '> IN THIS OPERATION', '> AGENT HAX: On the line to the end.']);
  // Skipping in the fade before the second line: that line was not yet logged, and is logged once
  BV.open(opts); clearLog();
  tick(CARD_END + 100);
  tap(stage());
  assert.deepEqual(logLines(), watched.log);
  // Skipping while the last line is up logs nothing more
  BV.open(opts); clearLog();
  watch();
  const n = logLines().length;
  tap(stage());
  assert.equal(logLines().length, n);
  BV.close();
  delete window.gameScenario;
});

test('a second open during skippable credits, a close, and a held start leave nothing behind', async () => {
  BV.open({ credits: LINES });
  tick(CARD_END + 10);
  assert.equal(hint().hidden, false);
  BV.open({ credits: LINES });    // a second open restarts the roll: not skippable during its card
  assert.equal(BV.isCreditsSkippable(), false);
  assert.equal(hint().hidden, true);
  tick(1000);
  tap(stage());
  assert.match(label().textContent, /The grid stayed up/);
  tick(CARD_END);
  BV.close();
  assert.equal(BV.isCreditsSkippable(), false);
  assert.equal(hint().hidden, true);
  watch();
  assert.equal($('bv-replay-btn').hidden, true, 'no roll carried on after the close');
  BV.open({});                    // reopen with no credits: nothing to skip
  tap(stage()); esc();
  assert.equal(hint().hidden, true);
  BV.close();
  // Credits held for the music are not skippable until they start
  let release;
  BV.open({ credits: LINES, disableClose: true, creditsAfter: new Promise(r => { release = r; }) });
  watch();
  assert.equal(label().textContent, 'HOLD');
  assert.equal(BV.isCreditsSkippable(), false);
  tap(stage()); esc();
  assert.equal(label().textContent, 'HOLD');
  release(); await Promise.resolve(); await Promise.resolve();
  tick(500);
  assert.match(label().textContent, /The grid stayed up/);
  assert.equal(BV.isCreditsSkippable(), false, 'its first card still gets its time');
  tick(CARD_END);
  assert.equal(BV.isCreditsSkippable(), true);
  esc();
  assert.equal(BV.isCreditsSkippable(), false);
});

// From here the mission is over (missionOver never resets)
// First use of missionOver in this file: the wait applies once, when the mission ends.
test('an ending that opens under a finger: EXIT MISSION ignores a stray tap, then works', () => {
  globalThis.__exited = 0;
  BV.open({ missionOver: true });
  tick(1300);   // the last tap on the chat lands here
  tap($('bv-close-btn'));
  assert.equal(globalThis.__exited, 0, 'a tap meant for the chat does not leave the game');
  tap($('bv-close-btn'), { detail: 0 });
  assert.equal(globalThis.__exited, 1, 'a keyboard press is never held back');
  tick(250);
  tap($('bv-close-btn'));
  assert.equal(globalThis.__exited, 2, 'EXIT MISSION works once the wait has passed');
  globalThis.__exited = 0;
});

test('missionOver ending: skip equals watched, Esc does not exit, end note in STATUS', () => {
  const opts = { credits: LINES, missionOver: true, headerText: 'MISSION COMPLETE', endNote: 'SCORE 90 / 100' };
  for (const skipWith of [() => tap(stage()), () => esc()]) {
    const { watched, skipped } = watchedAndSkipped(opts, { skipWith });
    assert.deepEqual(skipped, watched);
    assert.equal(skipped.closeText, 'EXIT MISSION');
    assert.match(skipped.status, /SCORE 90 \/ 100/);
    assert.deepEqual(skipped.end, { kind: 'credits', closable: false, exitMission: true, skippable: false });
  }
  assert.equal(isOpen(), true);
  assert.equal(globalThis.__exited || 0, 0, 'Esc never left the mission');
});

test('Esc on an ending that cannot be closed never reaches the game menu behind it', () => {
  let reached = 0;
  const menu = (e) => { if (e.key === 'Escape') reached++; };   // the menu listens on window
  dom.window.addEventListener('keydown', menu);
  try {
    BV.open({ credits: LINES, missionOver: true });
    tick(500);
    esc();                 // during the card
    tick(CARD_END);
    esc();                 // skips
    tick(700);
    esc();                 // on the final screen
    assert.equal(reached, 0);
    assert.equal(isOpen(), true);
    assert.equal(label().textContent, 'AGENT HAX: On the line to the end.');
  } finally { dom.window.removeEventListener('keydown', menu); }
});

test('double tap: the second tap does not press REPLAY or EXIT that just appeared', () => {
  BV.open({ credits: LINES, missionOver: true });
  tick(CARD_END + 10);
  tap(stage());
  tap($('bv-replay-btn'));
  tap($('bv-close-btn'));
  assert.equal($('bv-replay-btn').hidden, false, 'still on the final screen');
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.');
  assert.equal(globalThis.__exited || 0, 0, 'EXIT not pressed');
  tap(stage());   // a tap on the final screen does nothing
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.');
  // Enter on a focused control (a keyboard click, detail 0) is never held back
  tick(700);
  tap($('bv-replay-btn'), { detail: 1 });
  assert.equal($('bv-replay-btn').hidden, true, 'REPLAY works once the double-tap window has passed');
});

test('replay: skippable at once (but not by the second tap of the REPLAY press); equals watched', () => {
  BV.open({ credits: LINES, missionOver: true, endNote: 'SCORE 90 / 100' });
  watch();
  tap($('bv-replay-btn'));
  assert.equal(BV.isCreditsSkippable(), true, 'a replay can be skipped at once');
  tap(stage());
  assert.equal(BV.isCreditsSkippable(), true, 'the second tap of a double tap on REPLAY did not skip it');
  watch();
  const watched = snapshot();
  tap($('bv-replay-btn'));
  tick(700);
  tap(stage());
  assert.deepEqual(snapshot(), watched);
  tick(700);
  tap($('bv-replay-btn'));
  tick(200);
  const e = esc();
  assert.equal(e.defaultPrevented, true);
  assert.deepEqual(snapshot(), watched);
});

test('touch on a replay: a tap elsewhere points to "Tap to skip", which skips; the final screen ignores taps', () => onPhone(() => {
  BV.open({ credits: LINES, missionOver: true });
  inView();
  watch();
  finger(stage());
  assert.equal(hint().hidden, true, 'the final screen has REPLAY and EXIT, no hint');
  finger($('bv-replay-btn'));
  tick(700);
  finger(stage());
  assert.equal(BV.isCreditsSkippable(), true);
  assert.equal(hint().classList.contains(NUDGE), true);
  finger(hint());
  assert.equal(label().textContent, 'AGENT HAX: On the line to the end.');
  assert.equal($('bv-replay-btn').hidden, false);
}));

test('the skip path calls no conclude, save or exit function', () => {
  const vis = readFileSync(moduleSrc, 'utf8');
  const body = (a, b) => vis.slice(vis.indexOf(a), vis.indexOf(b, vis.indexOf(a)));
  for (const fn of [body('_creditsSkipNow = () =>', '_setCreditsSkippable(isReplay)'), body('function _finishCredits', 'function _startCredits'),
    body('function _onCreditsClick', 'function _guardRevealedControls')]) {
    const code = fn.replace(/\/\/[^\n]*/g, '');   // comments may name the controls
    assert.doesNotMatch(code, /conclude|save|returnToMissions|fetch|exit/i);
  }
  assert.deepEqual(calls, [], 'nothing reached the server or the exit');
  assert.equal(globalThis.__exited || 0, 0);
});
