// Scenario timer field `idleForMs`: a due timer also waits until the player has been idle that long since a chat last closed.
// Run with: node test/js/timer-idle-for.test.mjs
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
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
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
const idle = () => { vmActive = false; openScene = null; };


const T = (d, ms) => quiet(() => d.update(d.startTime + ms));
const timer = (o = {}) => ({ id: 'a', delayMs: 1000, idleForMs: 5000, setGlobal: { a: true }, ...o });

test('with no busy spell a due timer fires once the idle run has lasted idleForMs', () => {
    idle();
    const d = make([timer()]);
    T(d, 1000);
    assert.deepEqual(d.fired, [], 'due, but the idle run only began at the first frame');
    T(d, 5999);
    assert.deepEqual(d.fired, []);
    T(d, 6000);
    assert.deepEqual(d.fired, ['a']);
});

test('a chat open when the timer is due holds it, and the wait counts from the close', () => {
    idle();
    const d = make([timer()]);
    T(d, 0);
    openScene = 'person-chat';
    T(d, 20000);
    T(d, 90000);
    assert.deepEqual(d.fired, [], 'held far past the delay and the idle length');
    openScene = null;
    T(d, 90016);
    T(d, 94999);
    assert.deepEqual(d.fired, [], 'not within idleForMs of the close');
    T(d, 95016);
    assert.deepEqual(d.fired, ['a']);
});

test('a chat that closes before the timer is due still restarts the wait', () => {
    idle();
    const d = make([timer({ delayMs: 10000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 8000);
    openScene = null; T(d, 9000);
    T(d, 10500);
    assert.deepEqual(d.fired, [], 'due at 10 s but the chat closed at 9 s');
    T(d, 13999);
    assert.deepEqual(d.fired, []);
    T(d, 14000);
    assert.deepEqual(d.fired, ['a']);
});

test('reopening the chat inside the wait starts it again from the second close', () => {
    idle();
    const d = make([timer()]);
    T(d, 0); T(d, 2000);
    openScene = 'person-chat'; T(d, 2500);
    openScene = null; T(d, 3000);
    openScene = 'person-chat'; T(d, 6000);
    openScene = null; T(d, 7000);
    T(d, 11999);
    assert.deepEqual(d.fired, [], 'the first close was long enough ago but the second was not');
    T(d, 12000);
    assert.deepEqual(d.fired, ['a']);
});

test('the VM context and the notes screen count as busy', () => {
    idle();
    const d = make([timer()]);
    T(d, 0); vmActive = true; T(d, 3000);
    vmActive = false; T(d, 4000);
    T(d, 8999);
    assert.deepEqual(d.fired, []);
    T(d, 9000);
    assert.deepEqual(d.fired, ['a']);
    idle();
});

test('a timer without idleForMs is untouched, and the condition is read when it finally fires', () => {
    idle();
    const d = make([timer({ id: 'plain', idleForMs: undefined, setGlobal: { plain: true } }), timer({ id: 'cond', condition: 'globalVars.x === true', setGlobal: { cond: true } })]);
    T(d, 0); T(d, 1000);
    assert.deepEqual(d.fired, ['plain']);
    window.gameState.globalVariables.x = true;
    T(d, 6000);
    assert.deepEqual(d.fired, ['plain', 'cond']);
});

test('shiftTimers moves the idle run too, so a paused modal is not idle time', () => {
    idle();
    const d = make([timer()]);
    T(d, 0); T(d, 100);
    d.shiftTimers(10000);   // startTime moves on too, so T() counts from the shifted start
    T(d, 4000);
    assert.deepEqual(d.fired, [], 'the 10 s pause is not idle time');
    T(d, 5000);
    assert.deepEqual(d.fired, ['a']);
});
