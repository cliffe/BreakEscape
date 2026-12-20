// CA kit follow-up 12: a page-load overlay (the session-resume dialog after a reload, the title screen)
// pauses scenario timers, idle ones included. Before, the clock ran under the dialog, so a kit idle timer
// came due while the player was still choosing Resume and lapsed a moment after the brief closed.
// Run with: node test/js/timer-load-overlay-pause.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let openScene = null;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: { on() {}, off() {}, emit() {} },
    gameClock: { startTime: 0, _exportedMs: 0 },
    isVmContextActive: () => false,
    MinigameFramework: { isOpen: (name) => openScene === name }
};
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
await import(join(js, 'utils/global-condition.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const timer = (o = {}) => ({ id: 'a', delayMs: 1000, idleForMs: 5000, setGlobal: { a: true }, ...o });
const make = (timers, opts) => {
    window.gameState.globalVariables = {};
    const d = quiet(() => new ScenarioTimerDispatcher({ timers }, opts));
    d.fired = [];
    d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    return d;
};
const at = (d, t) => quiet(() => d.update(t));
const reset = () => { openScene = null; window.breakEscapeSessionOverlayShowing = false; };

test('the session-resume dialog holds a due idle timer, and the wait restarts from its close', () => {
    reset();
    window.breakEscapeSessionOverlayShowing = true;       // set by the page before the game boots
    const d = make([timer()]);
    const t0 = d.startTime;
    at(d, t0 + 100);                                       // first frame under the dialog
    at(d, t0 + 60000);                                     // a minute deciding: way past delay + idle
    assert.deepEqual(d.fired, [], 'nothing fires under the dialog');
    window.breakEscapeSessionOverlayShowing = false;       // Resume
    const close = t0 + 60000;
    at(d, close + 10);
    at(d, close + 4000);
    assert.deepEqual(d.fired, [], 'the minute under the dialog counted as neither delay nor idle time');
    at(d, close + 5010);
    assert.deepEqual(d.fired, ['a']);
});

test('a plain timer keeps its remaining delay across the dialog', () => {
    reset();
    window.breakEscapeSessionOverlayShowing = true;
    const d = make([timer({ id: 'p', idleForMs: undefined, delayMs: 10000, setGlobal: { p: true } })]);
    const t0 = d.startTime;
    at(d, t0 + 500);
    window.breakEscapeSessionOverlayShowing = false;
    const close = t0 + 30000;                              // 30 s under the dialog, up from boot
    at(d, close);
    at(d, close + 9900);
    assert.deepEqual(d.fired, [], 'the whole 10 s still to run: none of it ran under the dialog');
    at(d, close + 10100);
    assert.deepEqual(d.fired, ['p']);
});

test('the title screen pauses timers the same way', () => {
    reset();
    const d = make([timer({ id: 'p', idleForMs: undefined, delayMs: 2000, setGlobal: { p: true } })]);
    const t0 = d.startTime;
    openScene = 'title-screen';
    at(d, t0 + 100);
    at(d, t0 + 20000);
    assert.deepEqual(d.fired, []);
    openScene = null;
    at(d, t0 + 20000);
    at(d, t0 + 21000);
    assert.deepEqual(d.fired, [], 'the 20 s under the title screen is not game time');
    at(d, t0 + 22200);
    assert.deepEqual(d.fired, ['p']);
});

test('with no overlay, timers run exactly as before', () => {
    reset();
    const d = make([timer({ id: 'p', idleForMs: undefined, delayMs: 2000, setGlobal: { p: true } })]);
    const t0 = d.startTime;
    at(d, t0 + 1999);
    assert.deepEqual(d.fired, []);
    at(d, t0 + 2000);
    assert.deepEqual(d.fired, ['p']);
});

test('the page sets the flag the dispatcher reads (games/show.html.erb)', () => {
    const erb = readFileSync(join(js, '../../../app/views/break_escape/games/show.html.erb'), 'utf8');
    assert.match(erb, /window\.breakEscapeSessionOverlayShowing = true/);
});

// Review R1 m1: a save made under the overlay (state-sync interval, pagehide) must not save the overlay's length.
test('exportState under the overlay measures at the moment it came up (started timers and elapsed)', () => {
    reset();
    const d = make([timer({ id: 's', startOnGlobal: 'go', idleForMs: undefined, delayMs: 100000, setGlobal: { s: true } })]);
    const t0 = d.startTime;
    d._timerStartTimes.set('s', t0 + 1000);
    at(d, t0 + 3000);                                      // running, no overlay
    window.breakEscapeSessionOverlayShowing = true;        // the dialog comes up (second reload pattern)
    at(d, t0 + 4000);                                      // first frame under it: _overlayFrom = t0 + 4000
    assert.equal(d._overlayFrom, t0 + 4000);
    const under = d.exportState(t0 + 44000);               // a save 40 s into the dialog
    assert.equal(under.started.s, 3000, 'measured at the overlay start, not 40 s later');
    assert.equal(under.elapsedMs, 4000);
    assert.deepEqual(d.exportState(t0 + 4000), d.exportState(d._overlayFrom), 'same as measuring at the overlay start');
    window.breakEscapeSessionOverlayShowing = false;
    at(d, t0 + 44000);                                     // Resume
    assert.equal(d.exportState(t0 + 45000).started.s, 4000, 'after Resume it counts again from where it stopped');
});

test('exportState with no overlay measures at now, as before', () => {
    reset();
    const d = make([timer()]);
    assert.equal(d.exportState(d.startTime + 7000).elapsedMs, 7000);
});

// Review R1 m3: only the scenario timers wait; the world kept running, so the game clock is not moved.
test('closing the overlay does not shift window.gameClock', () => {
    reset();
    window.gameClock = { startTime: 5000, _exportedMs: 900 };
    window.breakEscapeSessionOverlayShowing = true;
    const d = make([timer({ id: 'p', idleForMs: undefined, delayMs: 10000, setGlobal: { p: true } })]);
    const t0 = d.startTime;
    at(d, t0 + 100);
    at(d, t0 + 30000);
    window.breakEscapeSessionOverlayShowing = false;
    at(d, t0 + 30000);
    assert.equal(window.gameClock.startTime, 5000, 'game clock start unchanged');
    assert.equal(window.gameClock._exportedMs, 900);
    assert.ok(d.startTime > t0, 'the dispatcher own start did move');
});

test('a modal pause still shifts the game clock with the timers (shiftTimers default)', () => {
    reset();
    window.gameClock = { startTime: 5000, _exportedMs: 900 };
    const d = make([timer()]);
    d.shiftTimers(1000);
    assert.equal(window.gameClock.startTime, 6000);
    assert.equal(window.gameClock._exportedMs, 0);
});
