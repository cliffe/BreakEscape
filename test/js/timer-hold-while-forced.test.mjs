// Scenario timer field `holdWhileForced`: a startOnGlobal timer's clock stands still while a forced
// minigame (params.disableClose, no X or Esc) is on screen, and runs as normal otherwise. m07's 120 s
// breaker clock uses it so the Architect's forced sign-off call cannot eat the clock.
// Run with: node --test test/js/timer-hold-while-forced.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario } from './helpers/mapping-sim.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let current = null;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: { on() {}, off() {}, emit() {} },
    isVmContextActive: () => false,
    MinigameFramework: { isOpen: () => false, get currentMinigame() { return current; } }
};
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const T0 = 1_000_000;
const make = (extra = {}) => {
    window.gameState.globalVariables = {};
    current = null;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: [
        { id: 'clock', delayMs: 90000, startOnGlobal: 'go', setGlobal: { lost: true }, ...extra }
    ] }, { startTime: T0 }));
    d.fired = [];
    d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    d._timerStartTimes.set('clock', T0); // started at T0
    return d;
};
const tick = (d, t) => quiet(() => d.update(t));
const forced = { _ending: false, params: { disableClose: true } };
const ordinary = { _ending: false, params: {} };
// A forced call whose choice buttons are on screen: the player can answer, so the clock must run.
const choiceEl = { offsetParent: {} };
const forcedWithChoice = {
    _ending: false,
    params: { disableClose: true },
    container: { querySelectorAll: (sel) => (sel === '.choice-button' ? [choiceEl] : []) }
};

test('a forced call stops the clock and it resumes with the same time left', () => {
    const d = make({ holdWhileForced: true });
    tick(d, T0 + 30000);                       // 30 s run
    current = forced;
    for (let t = 30000; t <= 130000; t += 1000) tick(d, T0 + t); // 100 s in the forced call
    assert.deepEqual(d.fired, [], 'did not fire during the call');
    current = null;
    tick(d, T0 + 131000);
    assert.deepEqual(d.fired, [], 'about 31 s of the 90 s used, not 131 s');
    tick(d, T0 + 131000 + 58000);              // 31 + 58 = 89 s run
    assert.deepEqual(d.fired, []);
    tick(d, T0 + 131000 + 60000);              // 91 s run
    assert.deepEqual(d.fired, ['lost']);
});

test('the clock the HUD reads is moved on by the call length', () => {
    const d = make({ holdWhileForced: true });
    tick(d, T0 + 10000);
    current = forced;
    tick(d, T0 + 11000); tick(d, T0 + 21000);
    assert.equal(d.getTimerStartTime({ id: 'clock', startOnGlobal: 'go' }), T0 + 10000);
    assert.equal(d.exportState(T0 + 21000).started.clock, 11000, 'a save inside the call holds the run time');
});

test('without the field a forced call does not hold the clock (unchanged behaviour)', () => {
    const d = make();
    current = forced;
    for (let t = 0; t <= 95000; t += 5000) tick(d, T0 + t);
    assert.deepEqual(d.fired, ['lost']);
});

test('an ordinary chat the player can close does not hold the clock', () => {
    const d = make({ holdWhileForced: true });
    current = ordinary;
    for (let t = 0; t <= 95000; t += 5000) tick(d, T0 + t);
    assert.deepEqual(d.fired, ['lost']);
});

test('a forced minigame that is already ending does not hold it', () => {
    const d = make({ holdWhileForced: true });
    current = { _ending: true, params: { disableClose: true } };
    for (let t = 0; t <= 95000; t += 5000) tick(d, T0 + t);
    assert.deepEqual(d.fired, ['lost']);
});

test('a forced call waiting on a player choice does NOT hold the clock (m07 stall fix)', () => {
    const d = make({ holdWhileForced: true });
    current = forcedWithChoice;                 // forced, but its choice buttons are on screen
    for (let t = 0; t <= 95000; t += 5000) tick(d, T0 + t);
    assert.deepEqual(d.fired, ['lost'], 'the clock keeps running while a choice is on screen');
});

test('a forced call holds while lines play and runs again while a choice is up', () => {
    const d = make({ holdWhileForced: true });
    tick(d, T0 + 10000);                         // 10 s in the world
    current = forced;                            // call opens, lines playing: held
    for (let t = 10000; t <= 40000; t += 1000) tick(d, T0 + t); // 30 s of lines, held
    current = forcedWithChoice;                  // a choice appears: the clock runs again
    for (let t = 40000; t <= 125000; t += 1000) tick(d, T0 + t);
    // 10 s (world) + 0 s (held lines) + 80 s (on the choice) reaches the 90 s mark.
    assert.deepEqual(d.fired, ['lost'], 'held during the lines, ran out while the choice waited');
});

test('m07: the breaker clock holds while the forced sign-off call is up', () => {
    const { scenario, error } = renderScenario('m07_architects_gambit');
    if (error) return;
    const clock = scenario.timers.find((t) => t.id === 'mercer_breakers');
    assert.equal(clock.holdWhileForced, true);
    assert.equal(clock.delayMs, 120000, 'the breaker clock is 120 s');
    assert.equal(clock.startOnGlobal, 'mercer_sabotage_started');
    assert.equal(clock.idleForMs, 15000, 'a chat open at zero gets a 15 s grace after it closes');
    const forcedRows = JSON.stringify(scenario).match(/"targetKnot":"sign_off","ring":\{"withheld":true\},"disableClose":true/g) || [];
    assert.equal(forcedRows.length, 2, 'the sign-off call is still forced (completed and failed rows)');
});
