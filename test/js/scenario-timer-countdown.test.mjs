// Scenario timer HUD: the opt-in "countdownHours" display (sis01 blind playtest,
// 2026-10-03). sis01's ICO deadline is 45 minutes of play standing for the 63 hours
// left of a 72-hour window, so the HUD shows "<n> h left". Every other timer, in
// every other mission, keeps the plain mm:ss it always had.
// Run with: node test/js/scenario-timer-countdown.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };

let src = readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8');
src = src.split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { formatTimerCountdown, ScenarioTimerUI } = await import(dataUrl(src));

test('timers without countdownHours still show mm:ss', () => {
    const timer = { id: 't', delayMs: 2700000 };
    assert.equal(formatTimerCountdown(timer, 2700000), '45:00');
    assert.equal(formatTimerCountdown(timer, 61000), '01:01');
    assert.equal(formatTimerCountdown(timer, 60001), '01:01', 'rounds up to the next second, as before');
    assert.equal(formatTimerCountdown(timer, 0), '00:00');
    assert.equal(formatTimerCountdown(timer, -500), '00:00');
});

test('countdownHours maps the whole delay onto that many hours, rounded up', () => {
    const ico = { id: 'ico_deadline', delayMs: 2700000, countdownHours: 63 };
    assert.equal(formatTimerCountdown(ico, 2700000), '63 h left', 'full window at the start');
    assert.equal(formatTimerCountdown(ico, 1350000), '32 h left', 'half the delay is 31.5 hours, shown as 32');
    assert.equal(formatTimerCountdown(ico, 1), '1 h left', 'never shows 0 while time is left');
    assert.equal(formatTimerCountdown(ico, 0), '0 h left');
    // 45 minutes for 63 hours: an hour passes about every 43 seconds of play
    assert.equal(formatTimerCountdown(ico, 2700000 - 42000), '63 h left');
    assert.equal(formatTimerCountdown(ico, 2700000 - 43000), '62 h left');
});

test('a missing or invalid countdownHours falls back to mm:ss', () => {
    assert.equal(formatTimerCountdown({ delayMs: 600000, countdownHours: 0 }, 300000), '05:00');
    assert.equal(formatTimerCountdown({ delayMs: 600000, countdownHours: 'x' }, 300000), '05:00');
    assert.equal(formatTimerCountdown({ delayMs: 0, countdownHours: 63 }, 300000), '05:00');
});

test('the HUD widget uses the hours display for a countdownHours timer only', () => {
    const made = [];
    globalThis.document = {
        getElementById: () => null,
        createElement: () => {
            const el = { style: {}, textContent: '', classList: { add() {}, remove() {} }, appendChild() {} };
            made.push(el);
            return el;
        },
        body: { appendChild() {} }
    };
    const scenario = {
        timers: [
            { id: 'ico', label: 'ICO deadline', delayMs: 2700000, countdownHours: 63, showCountdown: true }
        ]
    };
    const ui = new ScenarioTimerUI(null, scenario);
    clearInterval(ui.tickInterval);
    ui._tick();
    assert.equal(ui.clockElement.textContent, '63 h left');
    assert.equal(ui.labelElement.textContent, 'ICO deadline');

    const plain = new ScenarioTimerUI(null, { timers: [{ id: 'x', label: 'Next', delayMs: 120000, showCountdown: true }] });
    clearInterval(plain.tickInterval);
    plain._tick();
    assert.match(plain.clockElement.textContent, /^0[12]:\d\d$/, 'an ordinary timer still reads mm:ss');
    delete globalThis.document;
});

test('hasToastHoldingClock is true only while a visible holdToasts timer is pending', () => {
    const ui = Object.create(ScenarioTimerUI.prototype);
    ui.firedTimers = new Set();
    ui.startTime = Date.now();
    ui._nowMs = () => Date.now();
    ui.timers = [];
    assert.equal(ui.hasToastHoldingClock(), false, 'no timers');
    ui.timers = [{ id: 'a', delayMs: 60000, showCountdown: true, holdToasts: true }];
    assert.equal(ui.hasToastHoldingClock(), true);
    ui.timers = [{ id: 'a', delayMs: 60000, showCountdown: false, holdToasts: true }];
    assert.equal(ui.hasToastHoldingClock(), false, 'a hidden timer is not a clock');
    ui.timers = [{ id: 'a', delayMs: 2700000, showCountdown: true }];
    assert.equal(ui.hasToastHoldingClock(), false, 'a visible clock without the flag holds nothing');
    ui.timers = [{ id: 'a', delayMs: 60000, showCountdown: true }, { id: 'b', delayMs: 60000, showCountdown: true, holdToasts: true }];
    assert.equal(ui.hasToastHoldingClock(), true, 'a flagged timer later in the list still counts');
    ui.firedTimers.add('b');
    assert.equal(ui.hasToastHoldingClock(), false, 'fired');
});

test('a timer held in the VM view reads PAUSED at once, and for 2 s after', () => {
    globalThis.document = {
        getElementById: () => null,
        createElement: () => ({ style: {}, textContent: '', classList: { add() {}, remove() {} }, appendChild() {} }),
        body: { appendChild() {} }
    };
    const timer = { id: 'launch', label: 'SHATTER LAUNCH', delayMs: 300000, showCountdown: true, holdInVmContext: true };
    let held = false;
    window.scenarioTimerDispatcher = { isHeldInVm: (t) => t === timer && held };
    const ui = new ScenarioTimerUI(null, { timers: [timer] });
    clearInterval(ui.tickInterval);
    ui._tick();
    assert.equal(ui.clockElement.textContent, '05:00');
    held = true;                       // isHeldInVm covers the stint and its 2 s tail (timer-hold-in-vm.test.mjs)
    ui._tick();
    assert.equal(ui.clockElement.textContent, 'PAUSED');
    held = false;
    ui._tick();
    assert.equal(ui.clockElement.textContent, '05:00');
    delete window.scenarioTimerDispatcher;
    delete globalThis.document;
});
