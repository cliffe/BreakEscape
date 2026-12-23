// Scenario timer key `waitForScreens: true` (with waitUntilIdle): a due timer also holds while ANY minigame
// (lock, container, reader) is open and not mid-close, then `settleMs` (clamped 0-10 s) after it closes.
// Without the key a lock or container window does not hold a waitUntilIdle timer (unchanged).
// Run with: node test/js/timer-wait-for-screens.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let vmActive = false;
let openScene = null;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: { on() {}, off() {}, emit() {} },
    isVmContextActive: () => vmActive,
    MinigameFramework: { isOpen: (name) => openScene === name }
};
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
await import(join(js, 'utils/global-condition.js'));
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const make = (timers) => {
    window.gameState.globalVariables = {};
    const d = quiet(() => new ScenarioTimerDispatcher({ timers }));
    d.fired = [];
    d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    return d;
};
let downed = false;
window.playerIsKnockedOut = () => downed;
const lock = () => { window.MinigameFramework.currentMinigame = { params: { sceneType: 'lockpicking' } }; };
const idle = () => { vmActive = false; openScene = null; downed = false; window.MinigameFramework.currentMinigame = null; };
const T = (extra = {}) => ({ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true }, ...extra });

test('no key: a waitUntilIdle timer fires under an open lock window (unchanged)', () => {
    idle(); lock();
    const d = make([T()]);
    quiet(() => d.update(d.startTime + 1000));
    assert.deepEqual(d.fired, ['a']);
});

test('waitForScreens: holds while a lock or container window is open, fires on the frame it closes', () => {
    idle(); lock();
    const d = make([T({ waitForScreens: true })]);
    quiet(() => { for (let i = 0; i < 20; i++) d.update(d.startTime + 1000 + i * 500); });
    assert.deepEqual(d.fired, [], 'held while the window is open');
    window.MinigameFramework.currentMinigame._ending = true;   // mid-close no longer counts
    quiet(() => d.update(d.startTime + 12000));
    assert.deepEqual(d.fired, ['a']);
});

test('waitForScreens with settleMs: waits that long after the window closes', () => {
    idle(); lock();
    const d = make([T({ waitForScreens: true, settleMs: 600 })]);
    quiet(() => d.update(d.startTime + 1000));
    window.MinigameFramework.currentMinigame = null;
    quiet(() => d.update(d.startTime + 2000));   // closed here
    quiet(() => d.update(d.startTime + 2500));
    assert.deepEqual(d.fired, [], 'inside the settle beat');
    quiet(() => d.update(d.startTime + 2600));
    assert.deepEqual(d.fired, ['a']);
});

test('waitForScreens: settleMs is clamped to 10 s', () => {
    idle(); lock();
    const d = make([T({ waitForScreens: true, settleMs: 999999 })]);
    quiet(() => d.update(d.startTime + 1000));
    window.MinigameFramework.currentMinigame = null;
    quiet(() => d.update(d.startTime + 2000));
    quiet(() => d.update(d.startTime + 11999));
    assert.deepEqual(d.fired, []);
    quiet(() => d.update(d.startTime + 12000));
    assert.deepEqual(d.fired, ['a']);
});

test('waitForScreens: no screen ever opened fires when due, settle or not', () => {
    idle();
    const d = make([T({ waitForScreens: true, settleMs: 2000 })]);
    quiet(() => d.update(d.startTime + 1000));
    assert.deepEqual(d.fired, ['a']);
});

test('waitForScreens without waitUntilIdle does nothing (the validator refuses it)', () => {
    idle(); lock();
    const d = make([{ id: 'a', delayMs: 1000, waitForScreens: true, setGlobal: { a: true } }]);
    quiet(() => d.update(d.startTime + 1000));
    assert.deepEqual(d.fired, ['a']);
});

test('waitForScreens: knocked out holds as every timer does, then the open window holds it', () => {
    idle(); downed = true;
    const d = make([T({ waitForScreens: true })]);
    quiet(() => d.update(d.startTime + 1000));
    assert.deepEqual(d.fired, [], 'held while down');
    downed = false; lock();
    quiet(() => d.update(d.startTime + 2000));
    assert.deepEqual(d.fired, [], 'then held by the window');
    window.MinigameFramework.currentMinigame = null;
    quiet(() => d.update(d.startTime + 3000));
    assert.deepEqual(d.fired, ['a']);
});

test('waitForScreens: a pause during the settle beat does not count towards it', () => {
    idle(); lock();
    const d = make([T({ waitForScreens: true, settleMs: 600 })]);
    quiet(() => d.update(d.startTime + 1000));
    window.MinigameFramework.currentMinigame = null;
    quiet(() => d.update(d.startTime + 2000));
    d.shiftTimers(5000);   // pause menu: startTime moves with it
    const paused = d.startTime;   // now 5000 later than the game's first start
    quiet(() => d.update(paused + 2599));
    assert.deepEqual(d.fired, []);
    quiet(() => d.update(paused + 2600));
    assert.deepEqual(d.fired, ['a']);
});
