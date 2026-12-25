// End credits people can read (crypto4 play): each item holds by its words, PAUSE holds the
// cards as well as the music, an autoClose screen waits for the credits to finish, and a card
// that scrolls says there is more below.
// Run with: node test/js/credits-reading-time.test.mjs
// Against older code: BV_SRC=<bond-visualiser.js> CS_SRC=<closing-sequence.js> node ...
import test, { after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const moduleSrc = process.env.BV_SRC || join(js, 'music/bond-visualiser.js');
const csPath = process.env.CS_SRC || join(js, 'music/closing-sequence.js');
const url = (p) => pathToFileURL(join(js, p)).href;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
Object.assign(globalThis, { window: dom.window, document: dom.window.document });
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
dom.window.HTMLElement.prototype.getBoundingClientRect = () => ({ width: 100, height: 0, top: 0, bottom: 0, left: 0, right: 100 });
globalThis.requestAnimationFrame = (f) => dom.window.requestAnimationFrame(f);
globalThis.cancelAnimationFrame = (id) => dom.window.cancelAnimationFrame(id);
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
after(() => { mock.timers.reset(); dom.window.close(); });
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

// A music controller that keeps its own state and reports it, as the real one does
const music = { playing: true, paused: false, pauses: 0, resumes: 0 };
globalThis.__music = music;
globalThis.__musicState = () => window.dispatchEvent(new window.CustomEvent('musiccontroller:statechange', {
  detail: { playing: music.playing, paused: music.paused, isLeader: true } }));
const stub = `const MusicController = { isLeader: true, requestLeadership() {},
  getState: () => ({ playing: globalThis.__music.playing, paused: globalThis.__music.paused, isLeader: true }),
  skip() {}, stopAfterCurrentTrack() {},
  pause() { const m = globalThis.__music; m.pauses++; if (!m.playing || m.paused) return; m.paused = true; m.playing = false; globalThis.__musicState(); },
  resume() { const m = globalThis.__music; m.resumes++; if (!m.paused) return; m.paused = false;
    // As the real one: paused clears at once, but it plays and reports only once the track has loaded
    setTimeout(() => { if (m.paused) return; m.playing = true; globalThis.__musicState(); }, LOAD_MS); } };
const LOAD_MS = 200;`;
const src = readFileSync(moduleSrc, 'utf8')
  .replace("import MusicController from './music-controller.js';", stub)
  .replace(/import \{ silenceBackgroundForEnding, AUDIO_HOLD_TEXT \} from '\.\/ending-audio\.js';/, "const silenceBackgroundForEnding = () => {}; const AUDIO_HOLD_TEXT = 'HOLD';")
  .replace("'../utils/display-dashes.js'", `'${url('utils/display-dashes.js')}'`)
  .replace("'./credits-theme.js'", `'${url('music/credits-theme.js')}'`)
  .replace("'./closing-sequence.js'", `'${pathToFileURL(csPath).href}'`)
  .replace("import { returnToMissions } from '../ui/success-screen.js';", "const returnToMissions = () => {};")
  .replace("import { cctvFeeds } from './cctv-feeds.js';", "const cctvFeeds = () => [];")
  .replace("import { ASSETS_PATH } from '../config.js';", "const ASSETS_PATH = '';");
const { BondVisualiser: BV } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const CS = await import(pathToFileURL(csPath).href);

const $ = (id) => document.getElementById(id);
const label = () => $('bv-cr-label');
const pauseBtn = () => $('bv-pause-btn');
const cue = () => $('bv-cr-more');
const tick = (ms) => { for (let t = 0; t < ms; t += 50) mock.timers.tick(Math.min(50, ms - t)); };
const click = (el) => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: 10, clientY: 10 }));
function tap(el) {
  el.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10 }));
  click(el);
}
const esc = () => document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
const paused = () => pauseBtn().textContent.includes('RESUME');
const reset = () => { Object.assign(music, { playing: true, paused: false, pauses: 0, resumes: 0 }); globalThis.__musicState(); };

// Three short items: each drawn 450 ms after the last one's 3000 ms hold
const SHORT = [{ text: 'FIRST' }, { text: 'SECOND' }, { text: 'THIRD' }];
const T1 = 450, T2 = T1 + 3000 + 450, T3 = T2 + 3000 + 450;

// ── 1. Hold by words ─────────────────────────────────────────────────────────
test('word times: 0 and 10 words keep 3000 ms, then 350 ms a word, capped at 30 s', () => {
  assert.equal(CS.creditHoldMs({ text: '' }), 3000);
  assert.equal(CS.creditHoldMs({ text: words(10) }), 3000);
  assert.equal(CS.creditHoldMs({ text: words(11) }), 3350);
  assert.equal(CS.creditHoldMs({ text: words(23) }), 3000 + 13 * 350);
  assert.equal(CS.creditHoldMs({ text: words(50) }), 3000 + 40 * 350);
  assert.equal(CS.creditHoldMs({ text: words(500) }), 30000);
});

test('words: hyphens, numbers, apostrophes and dashes count sensibly', () => {
  assert.equal(CS.countWords('SAFETYNET-approved'), 1);
  assert.equal(CS.countWords("don't panic"), 2);
  assert.equal(CS.countWords('SCORE 93 / 100'), 3);
  assert.equal(CS.countWords('-- IN THIS OPERATION --'), 3);
  assert.equal(CS.countWords('Hash — not encryption — 1,200 times'), 5);
  assert.equal(CS.countWords('   '), 0);
  assert.equal(CS.countWords(undefined), 0);
});

test('cards: the longer of the line count and the words, and never shorter than today', () => {
  for (const n of [1, 2, 5, 20]) {
    const lines = Array.from({ length: n }, () => 'short');
    assert.equal(CS.creditHoldMs({ lines }), CS.cardHoldMs(n), `${n} short lines keep cardHoldMs`);
  }
  const wordy = [words(30), words(30)];   // 60 words: 20500 ms beats 5500 ms
  assert.equal(CS.creditHoldMs({ lines: wordy }), 3000 + 50 * 350);
  // 20 lines is past the cap by line count: the old time stands
  assert.equal(CS.creditHoldMs({ lines: Array.from({ length: 20 }, () => words(5)) }), CS.cardHoldMs(20));
});

test('a card that scrolls gets 3000 ms more, within the cap', () => {
  assert.equal(CS.creditHoldMs({ text: 'short' }, { scrolls: true }), 6000);
  assert.equal(CS.creditHoldMs({ lines: ['a', 'b'] }, { scrolls: true }), CS.cardHoldMs(2) + 3000);
  assert.equal(CS.creditHoldMs({ text: words(500) }, { scrolls: true }), 30000);
  assert.equal(CS.creditHoldMs({ lines: Array.from({ length: 20 }, () => 'x') }, { scrolls: true }), CS.cardHoldMs(20));
});

test('the roll holds a long line by its words; short lines keep 3000 ms', () => {
  reset();
  const long = words(23);   // 7550 ms
  BV.open({ credits: [{ text: long }, { text: 'NEXT' }], headerText: 'CREDITS' });
  tick(T1);
  assert.equal(label().textContent, long);
  tick(7500);
  assert.equal(label().textContent, long, 'still up after 7.5 s');
  tick(50 + 450);
  assert.equal(label().textContent, 'NEXT');
  BV.close();
});

// ── 2. PAUSE holds the cards ─────────────────────────────────────────────────
test('PAUSE holds the card with its time left; RESUME carries on with the same card', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T1 + 1000);
  assert.equal(label().textContent, 'FIRST');
  click(pauseBtn());
  assert.ok(paused(), 'label says RESUME');
  assert.equal(music.paused, true, 'the music paused too');
  tick(20000);
  assert.equal(label().textContent, 'FIRST', 'held');
  click(pauseBtn());
  assert.ok(!paused(), 'label says PAUSE');
  assert.equal(music.paused, false, 'the music resumed');
  tick(1950);
  assert.equal(label().textContent, 'FIRST', 'the remaining 2000 ms, not a restart');
  assert.equal(label().style.opacity, '1');
  tick(50 + 450);
  assert.equal(label().textContent, 'SECOND');
  BV.close();
});

test('PAUSE in the fade gap shows the card still in the label; RESUME finishes the gap', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T1 + 3000 + 200);
  assert.equal(label().style.opacity, '0', 'in the gap');
  click(pauseBtn());
  assert.equal(label().style.opacity, '1', 'the card is back while paused');
  assert.equal(label().textContent, 'FIRST');
  tick(10000);
  assert.equal(label().textContent, 'FIRST');
  click(pauseBtn());
  assert.equal(label().style.opacity, '0', 'fading again');
  tick(250);
  assert.equal(label().textContent, 'SECOND');
  BV.close();
});

test('a quick double press leaves the roll running with its time intact', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T1 + 1000);
  click(pauseBtn());
  click(pauseBtn());
  assert.ok(!paused());
  tick(1950);
  assert.equal(label().textContent, 'FIRST');
  tick(500);
  assert.equal(label().textContent, 'SECOND');
  BV.close();
});

test('PAUSE after the track has ended still holds the credits', () => {
  reset();
  music.playing = false;
  globalThis.__musicState();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T1 + 500);
  click(pauseBtn());
  assert.ok(paused(), 'RESUME, though no music plays');
  assert.equal(music.pauses, 0, 'nothing to pause in the music');
  tick(20000);
  assert.equal(label().textContent, 'FIRST');
  click(pauseBtn());
  assert.equal(music.resumes, 0, 'no music started by RESUME');
  tick(2500 + 450);
  assert.equal(label().textContent, 'SECOND');
  BV.close();
});

test('outside the credits PAUSE is the music control, as before', () => {
  reset();
  BV.open({ credits: [{ text: 'ONLY' }], headerText: 'CREDITS' });
  tick(T1 + 3100);   // finished: the last frame is held
  assert.equal($('bv-replay-btn').hidden, false);
  click(pauseBtn());
  assert.equal(music.paused, true);
  assert.ok(paused(), 'RESUME from the music state');
  click(pauseBtn());
  assert.equal(music.paused, false);
  tick(200);   // the track has loaded and reported
  assert.ok(!paused());
  BV.close();
});

test('close while paused: no old step fires, and a reopen rolls unpaused', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T1 + 500);
  click(pauseBtn());
  BV.close();
  assert.ok(!paused(), 'no stale RESUME');
  assert.equal(music.paused, false, 'the music the pause stopped is back');
  const before = label().textContent;
  tick(20000);
  assert.equal(label().textContent, before, 'nothing rolls after the close');
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T2);
  assert.equal(label().textContent, 'SECOND', 'the new roll is not held');
  BV.close();
});

test('Esc closes a paused closable screen and leaves no timer', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T1 + 500);
  click(pauseBtn());
  esc();
  assert.equal(BV.isOpen(), false);
  assert.ok(!paused());
  tick(20000);
  assert.equal(label().textContent, 'FIRST');
});

// ── 3. The track ends before the credits ─────────────────────────────────────
const trackEnded = () => window.dispatchEvent(new window.CustomEvent('musiccontroller:trackended', { detail: {} }));

test('autoClose: the track ends mid-credits, the screen waits for them to finish', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS', autoClose: true });
  tick(T1 + 100);
  trackEnded();
  tick(6000);
  assert.equal(BV.isOpen(), true, 'still open after the old 5 s');
  tick(T3 + 3000 - (T1 + 100) - 6000 + 50);   // the roll finishes
  assert.equal($('bv-replay-btn').hidden, false);
  assert.equal(BV.isOpen(), true);
  tick(4900);
  assert.equal(BV.isOpen(), true);
  tick(200);
  assert.equal(BV.isOpen(), false, 'closed 5 s after the credits');
});

test('autoClose: paused credits are never closed under the reader', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS', autoClose: true });
  tick(T1 + 100);
  click(pauseBtn());
  trackEnded();
  tick(60000);
  assert.equal(BV.isOpen(), true);
  assert.equal(label().textContent, 'FIRST');
  click(pauseBtn());
  tick(T3 + 3000 + 5100);
  assert.equal(BV.isOpen(), false);
});

test('autoClose: the track ends after the credits, closing as before (3 s)', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS', autoClose: true });
  tick(T3 + 3100);
  trackEnded();
  tick(2900);
  assert.equal(BV.isOpen(), true);
  tick(200);
  assert.equal(BV.isOpen(), false);
});

// ── 4. More to read ──────────────────────────────────────────────────────────
// jsdom does no layout: give the label a height and a content height
function fakeOverflow(el, { content, view }) {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => content() });
  Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => view });
}

test('a card that scrolls shows MORE BELOW, gone at the bottom, and holds 3 s longer', () => {
  reset();
  BV.open({ credits: [{ text: 'warm up' }, { text: 'TALL' }, { text: 'SHORT' }, { text: 'END' }], headerText: 'CREDITS' });
  let content = 100;
  fakeOverflow(label(), { content: () => content, view: 100 });
  tick(T1 + 3000 + 100);   // in the gap before TALL
  content = 300;
  tick(400);
  assert.equal(label().textContent, 'TALL', 'the cue is not in the label text');
  assert.ok(cue(), 'cue made');
  assert.equal(cue().hidden, false);
  assert.equal(cue().style.visibility, 'visible');
  assert.equal(cue().textContent, 'MORE BELOW');
  assert.equal(cue().getAttribute('aria-hidden'), 'true');
  assert.ok(label().classList.contains('bv-cr-scrolls'));
  assert.ok($('bv-credits-overlay').classList.contains('bv-cr-more-shown'));
  label().scrollTop = 200;
  label().dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(cue().style.visibility, 'hidden', 'gone at the bottom');
  tick(5900);
  assert.equal(label().textContent, 'TALL', 'scrolling card holds 6000 ms');
  content = 100;
  tick(600);
  assert.equal(label().textContent, 'SHORT');
  assert.equal(cue().hidden, true, 'no cue when the card fits');
  assert.equal($('bv-credits-overlay').classList.contains('bv-cr-more-shown'), false);
  BV.close();
});

test('a press on MORE BELOW scrolls the card and does not skip the credits', () => {
  reset();
  BV.open({ credits: [{ text: 'warm up' }, { text: 'TALL' }, { text: 'END' }], headerText: 'CREDITS' });
  let content = 100;
  fakeOverflow(label(), { content: () => content, view: 100 });
  tick(T1 + 3000 + 100);
  content = 300;
  tick(400);
  assert.equal(BV.isCreditsSkippable(), true, 'a tap elsewhere would skip now');
  const scrolls = [];
  label().scrollBy = (o) => scrolls.push(o.top);
  tap(cue());
  assert.deepEqual(scrolls, [67]);
  assert.equal(label().textContent, 'TALL');
  assert.equal(BV.isCreditsSkippable(), true, 'not skipped');
  for (const p of ['scrollHeight', 'clientHeight', 'scrollBy']) delete label()[p];
  BV.close();
});

// ── Review fixes ─────────────────────────────────────────────────────────────
test('a re-measure keeps a reader at the bottom of a tall card there, with no MORE BELOW', () => {
  reset();
  BV.open({ credits: [{ text: 'TALL' }], headerText: 'CREDITS' });
  const l = label();
  // Layout as a browser does it: the cue's room takes 32px, and a layout read clamps scrollTop
  const view = () => ($('bv-credits-overlay').classList.contains('bv-cr-more-shown') ? 68 : 100);
  let top = 0;
  const layout = () => { top = Math.min(top, 300 - view()); };
  Object.defineProperty(l, 'scrollHeight', { configurable: true, get: () => { layout(); return 300; } });
  Object.defineProperty(l, 'clientHeight', { configurable: true, get: view });
  Object.defineProperty(l, 'scrollTop', { configurable: true, get: () => top, set: (v) => { top = v; layout(); } });
  tick(T1 + 100);
  l.scrollTop = 232;
  l.dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(cue().style.visibility, 'hidden');
  tick(6000);   // the roll finishes on this card and the band is measured again
  assert.equal($('bv-replay-btn').hidden, false);
  assert.equal(l.scrollTop, 232, 'still at the bottom');
  assert.equal(cue().style.visibility, 'hidden', 'MORE BELOW did not come back');
  for (const p of ['scrollHeight', 'clientHeight', 'scrollTop']) delete l[p];
  BV.close();
});

test('a skip while paused says PAUSE at once, before the resumed track reports', () => {
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T2 + 500);
  click(pauseBtn());
  tap(document.querySelector('.bv-stage') || $('bond-vis-overlay'));
  assert.equal(label().textContent, 'THIRD');
  assert.equal(music.playing, false, 'the track is still loading');
  assert.ok(!paused(), 'no stale RESUME');
  tick(200);
  assert.ok(!paused());
  BV.close();
});

test('RESUME during the credits restarts music paused before they began', () => {
  reset();
  Object.assign(music, { playing: false, paused: true });
  globalThis.__musicState();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T1 + 500);
  assert.equal(music.resumes, 0, 'the roll alone leaves it paused');
  click(pauseBtn());
  click(pauseBtn());
  assert.equal(music.resumes, 1);
  assert.equal(music.paused, false);
  tick(200);
  assert.equal(music.playing, true);
  BV.close();
});

const skippable = () => BV.isCreditsSkippable();

test('a long first item can be skipped after its old time and stays up for the new one', () => {
  for (const [first, oldMs] of [[{ text: words(23) }, 3000], [{ lines: [words(12), words(11)] }, CS.cardHoldMs(2)]]) {
    reset();
    BV.open({ credits: [first, { text: 'NEXT' }], headerText: 'CREDITS' });
    tick(T1 + oldMs - 50);
    assert.equal(skippable(), false);
    tick(100);
    assert.equal(skippable(), true, `skippable after ${oldMs} ms`);
    tick(CS.creditHoldMs(first) - oldMs - 100);
    assert.notEqual(label().textContent, 'NEXT', 'still up');
    tick(50 + 450);
    assert.equal(label().textContent, 'NEXT');
    BV.close();
  }
  // A short first item: locked until its hold ends, as before
  reset();
  BV.open({ credits: SHORT, headerText: 'CREDITS' });
  tick(T1 + 2950);
  assert.equal(skippable(), false);
  tick(100);
  assert.equal(skippable(), true);
  BV.close();
});

test('PAUSE before the unlock holds the unlock too', () => {
  reset();
  BV.open({ credits: [{ text: words(23) }, { text: 'NEXT' }], headerText: 'CREDITS' });
  tick(T1 + 1000);
  click(pauseBtn());
  tick(20000);
  assert.equal(skippable(), false, 'held');
  click(pauseBtn());
  tick(1950);
  assert.equal(skippable(), false, 'the remaining 2000 ms');
  tick(100);
  assert.equal(skippable(), true);
  tick(4500 - 100);
  assert.notEqual(label().textContent, 'NEXT');
  tick(150 + 450);
  assert.equal(label().textContent, 'NEXT');
  BV.close();
});

test('close before the unlock: the old unlock never fires, the next roll has its own', () => {
  reset();
  const credits = [{ text: words(23) }, { text: 'NEXT' }];
  BV.open({ credits, headerText: 'CREDITS' });
  tick(T1 + 2000);
  BV.close();
  BV.open({ credits, headerText: 'CREDITS' });
  tick(1500);   // past when the closed roll would have unlocked
  assert.equal(skippable(), false);
  tick(T1 + 3000 - 1500 + 50);
  assert.equal(skippable(), true);
  BV.close();
});

// ── Skip paths (missionOver is never unset, so these run last) ────────────────
test('tap to skip while paused skips and ends the pause; the PAUSE press itself never skips', () => {
  reset();
  BV.open({ credits: SHORT, missionOver: true, headerText: 'MISSION COMPLETE' });
  tick(T2 + 500);   // past the first item: skippable
  assert.equal(BV.isCreditsSkippable(), true);
  tap(pauseBtn());
  assert.equal(label().textContent, 'SECOND', 'the PAUSE press did not skip');
  assert.ok(paused());
  tap(document.querySelector('.bv-stage') || $('bond-vis-overlay'));
  assert.equal(label().textContent, 'THIRD', 'skipped to the end');
  assert.ok(!paused(), 'no stale pause');
  assert.equal(music.paused, false, 'the music the pause stopped plays again');
  assert.equal($('bv-replay-btn').hidden, false);
  tick(20000);
  assert.equal(label().textContent, 'THIRD');
});

test('Esc while paused skips a forced screen; REPLAY rolls unpaused and can be paused again', () => {
  reset();
  // REPLAY's rolls can be skipped at once; pause one, then Esc
  click($('bv-replay-btn'));
  tick(T1 + 500);
  assert.equal(label().textContent, 'FIRST');
  assert.ok(!paused());
  click(pauseBtn());
  tick(10000);
  assert.equal(label().textContent, 'FIRST', 'a replay pauses too');
  esc();
  assert.equal(label().textContent, 'THIRD');
  assert.ok(!paused());
  tick(20000);
  assert.equal(label().textContent, 'THIRD', 'no old step fires');
  tick(700);
  click($('bv-replay-btn'));
  tick(T2);
  assert.equal(label().textContent, 'SECOND', 'the next replay is not held');
});

test('the first drag on a scrolling card scrolls it and does not skip; a tap on the cue does not skip', () => {
  reset();
  click($('bv-replay-btn'));
  tick(T3 + 3100);
  click($('bv-replay-btn'));
  let content = 100;
  fakeOverflow(label(), { content: () => content, view: 100 });
  content = 300;
  tick(T1 + 10);
  assert.equal(label().textContent, 'FIRST');
  assert.equal(BV.isCreditsSkippable(), true);
  const l = label();
  l.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 50 }));
  l.scrollTop = 40;
  l.dispatchEvent(new dom.window.Event('scroll'));
  l.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, clientX: 10, clientY: 50 }));
  assert.equal(label().textContent, 'FIRST', 'a drag is not a skip');
  tick(700);
  tap(cue());
  assert.equal(label().textContent, 'FIRST', 'the cue scrolls, it does not skip');
  assert.ok(l.scrollTop > 40, 'the cue tap scrolled the card on');
});

test('a card too tall for its gap drops to smaller type before it scrolls, and gets its size back', () => {
  reset();
  BV.open({ credits: [{ text: 'ONE' }, { text: 'TWO' }], headerText: 'CREDITS' });
  const l = label();
  const has = (c) => l.classList.contains(c);
  // Heights at the normal size, 22px and 16px, in a gap of 100
  let sizes = [90, 80, 70];
  fakeOverflow(l, { content: () => sizes[has('bv-cr-tighter') ? 2 : has('bv-cr-tight') ? 1 : 0], view: 100 });
  const resize = (s) => { sizes = s; window.dispatchEvent(new window.Event('resize')); };
  const look = () => [has('bv-cr-tight'), has('bv-cr-tighter'), has('bv-cr-scrolls'), !!cue() && !cue().hidden];
  tick(T1 + 10);
  assert.deepEqual(look(), [false, false, false, false], 'a card that fits keeps its size');
  sizes = [300, 95, 60];
  tick(3000 + 450);
  assert.equal(l.textContent, 'TWO');
  assert.deepEqual(look(), [true, false, false, false], '22px is enough');
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (f) => { f(); return 0; };
  try {
    resize([400, 200, 95]);
    assert.deepEqual(look(), [false, true, false, false], '16px is enough');
    resize([500, 300, 200]);
    assert.deepEqual(look(), [false, true, true, true], 'still too tall: it scrolls, with MORE BELOW');
    resize([90, 80, 70]);
    assert.deepEqual(look(), [false, false, false, false], 'room again: its own size');
  } finally { globalThis.requestAnimationFrame = raf; }
  BV.close();
});

test('MORE BELOW goes once only a few px of padding are left', () => {
  reset();
  BV.open({ credits: [{ text: 'TALL' }], headerText: 'CREDITS' });
  fakeOverflow(label(), { content: () => 300, view: 100 });
  tick(T1 + 10);
  label().scrollTop = 190;
  label().dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(cue().style.visibility, 'visible');
  label().scrollTop = 196;
  label().dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(cue().style.visibility, 'hidden');
  BV.close();
});
