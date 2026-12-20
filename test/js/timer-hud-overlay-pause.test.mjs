// Scenario timer HUD under a load overlay (m09 S4 leg C, 16 Dec): the dispatcher pauses the race under the
// "RESUME SESSION?" dialog and the "Continue?" title card, but the HUD read live Date.now() and ran to 00:00 behind
// them, then jumped back when the card closed. The HUD now reads the dispatcher's overlay start, so it holds still
// and agrees with the time the timer fires at.
// Run with: node --test test/js/timer-hud-overlay-pause.test.mjs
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
globalThis.document = {
    getElementById: () => null,
    createElement: () => ({ style: {}, textContent: '', classList: { add() {}, remove() {} }, appendChild() {} }),
    body: { appendChild() {} }
};

const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
const uSrc = readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerUI } = await import(dataUrl(uSrc));
await import(join(js, 'utils/global-condition.js'));

const realNow = Date.now;
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
let clock = 1_000_000;
const setup = () => {
    openScene = null;
    window.breakEscapeSessionOverlayShowing = false;
    window.gameState.globalVariables = {};
    Date.now = () => clock;
    const timers = [{ id: 'wipe', label: 'TOMB BETA WIPE', delayMs: 90000, showCountdown: true, setGlobal: { wiped: true } }];
    const d = quiet(() => new ScenarioTimerDispatcher({ timers }));
    d.fired = [];
    d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    window.scenarioTimerDispatcher = d;
    const ui = quiet(() => new ScenarioTimerUI(null, { timers }));
    clearInterval(ui.tickInterval);
    d.startTime = clock;
    ui.startTime = clock;
    return { d, ui };
};
const step = (d, ui, ms) => { clock += ms; quiet(() => d.update(clock)); quiet(() => ui._tick()); return ui.clockElement.textContent; };

test.after(() => { Date.now = realNow; });

test('the HUD holds still while the RESUME SESSION dialog is up', () => {
    const { d, ui } = setup();
    assert.equal(step(d, ui, 20000), '01:10');
    window.breakEscapeSessionOverlayShowing = true;
    assert.equal(step(d, ui, 100), '01:10', 'first frame under the dialog');
    assert.equal(step(d, ui, 30000), '01:10', 'half a minute choosing: no movement');
    assert.equal(step(d, ui, 120000), '01:10', 'two more minutes: still frozen, not 00:00');
    assert.deepEqual(d.fired, []);
});

test('after the dialog and the Continue? card close, HUD and fire time agree within 1 s', () => {
    const { d, ui } = setup();
    step(d, ui, 20000);                                   // 70 s left
    window.breakEscapeSessionOverlayShowing = true;
    step(d, ui, 100);
    step(d, ui, 15000);
    window.breakEscapeSessionOverlayShowing = false;      // Resume
    openScene = 'title-screen';                           // Continue? card comes up
    assert.equal(step(d, ui, 50), '01:10', 'card up: HUD still on the paused value');
    assert.equal(step(d, ui, 20000), '01:10');
    openScene = null;                                     // Enter on the card
    const afterClose = step(d, ui, 20);
    assert.match(afterClose, /^01:(09|10)$/, `no jump on close, got ${afterClose}`);
    // Run on: the last reading before the timer fires is within 1 s of nought
    let lastText = null, firedAt = null;
    const t0 = clock;
    for (let i = 0; i < 800 && firedAt === null; i++) {
        const text = step(d, ui, 100);
        if (d.fired.length) firedAt = clock; else lastText = text;
    }
    assert.ok(firedAt !== null, 'the timer fired');
    assert.ok(firedAt - t0 > 67000 && firedAt - t0 < 71000, `about 70 s left after resuming, was ${(firedAt - t0) / 1000}`);
    assert.match(lastText, /^00:0[01]$/, `HUD read ${lastText} on the frame before the fire`);
});

test('with no overlay the HUD reads live time, as before', () => {
    const { d, ui } = setup();
    assert.equal(step(d, ui, 30000), '01:00');
    assert.equal(step(d, ui, 30000), '00:30');
});

test('the KO-screen clock lines freeze under an overlay too', () => {
    const { d, ui } = setup();
    step(d, ui, 20000);
    window.breakEscapeSessionOverlayShowing = true;
    step(d, ui, 100);
    step(d, ui, 40000);
    assert.match(ui.runningClockLines()[0], /01:10$/);
});
