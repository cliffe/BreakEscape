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
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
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
