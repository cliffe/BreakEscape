// Scenario timer field `waitUntilIdle` (E1c) and the two-clock HUD (E1d).
// A due waitUntilIdle timer holds while the VM context is active or a person-chat,
// phone-chat or notes minigame is open, and fires on the first idle frame. The recovery
// console ('backup-recovery') does not hold it. The HUD lists up to two pending visible
// timers, soonest first.
// Run with: node --test test/js/timer-wait-until-idle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario } from './helpers/mapping-sim.mjs';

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
const uSrc = readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerUI } = await import(dataUrl(uSrc));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const make = (timers) => {
    window.gameState.globalVariables = {};
    const d = quiet(() => new ScenarioTimerDispatcher({ timers }));
    d.fired = [];
    d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    return d;
};
const idle = () => { vmActive = false; openScene = null; };

test('a due waitUntilIdle timer fires at once when the player is idle', () => {
    idle();
    const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } }]);
    quiet(() => d.update(d.startTime + 999));
    assert.deepEqual(d.fired, [], 'not due yet');
    quiet(() => d.update(d.startTime + 1000));
    assert.deepEqual(d.fired, ['a']);
});

test('it holds while the VM context is active and fires on the first idle frame', () => {
    idle(); vmActive = true;
    const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } }]);
    quiet(() => { for (let i = 0; i < 50; i++) d.update(d.startTime + 1000 + i * 1000); });
    assert.deepEqual(d.fired, [], 'held far past its delay');
    assert.ok(!d.isDone('a'));
    vmActive = false;
    quiet(() => d.update(d.startTime + 90000));
    assert.deepEqual(d.fired, ['a']);
    quiet(() => d.update(d.startTime + 91000));
    assert.equal(d.fired.length, 1, 'once only');
    idle();
});

for (const scene of ['person-chat', 'phone-chat', 'notes']) {
    test(`it holds while ${scene} is open and fires when it closes`, () => {
        idle(); openScene = scene;
        const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } }]);
        quiet(() => d.update(d.startTime + 5000));
        assert.deepEqual(d.fired, []);
        openScene = null;
        quiet(() => d.update(d.startTime + 5016));
        assert.deepEqual(d.fired, ['a']);
    });
}

test('the recovery console (backup-recovery) and other minigames do not hold it', () => {
    for (const scene of ['backup-recovery', 'lockpicking', 'bluetooth']) {
        idle(); openScene = scene;
        const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } }]);
        quiet(() => d.update(d.startTime + 1000));
        assert.deepEqual(d.fired, ['a'], scene);
    }
    idle();
});

test('a timer without waitUntilIdle ignores busy state', () => {
    idle(); vmActive = true; openScene = 'person-chat';
    const d = make([{ id: 'a', delayMs: 1000, setGlobal: { a: true } }]);
    quiet(() => d.update(d.startTime + 1000));
    assert.deepEqual(d.fired, ['a']);
    idle();
});

test('a held startOnGlobal timer fires after the hold, counted from its start', () => {
    idle();
    window.gameState.globalVariables = { go: true };
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: [{ id: 'arm', delayMs: 5000, startOnGlobal: 'go', waitUntilIdle: true, condition: '!globalVars.stop', setGlobal: { armed: true } }] }));
    d.fired = []; d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    const t0 = d.getTimerStartTime(d.timers[0]);
    openScene = 'notes';
    quiet(() => d.update(t0 + 4000));
    quiet(() => d.update(t0 + 20000));
    assert.deepEqual(d.fired, []);
    openScene = null;
    quiet(() => d.update(t0 + 20016));
    assert.deepEqual(d.fired, ['armed']);
});

test('the condition is checked when the held timer fires, not before', () => {
    idle(); openScene = 'person-chat';
    const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, condition: '!globalVars.stop', setGlobal: { a: true } }]);
    quiet(() => d.update(d.startTime + 2000));
    window.gameState.globalVariables.stop = true;
    openScene = null;
    quiet(() => d.update(d.startTime + 3000));
    assert.deepEqual(d.fired, [], 'condition false at fire time: skipped');
    assert.ok(d.isDone('a'));
});

test('a reload resumes the hold: a fresh dispatcher on the same clock holds then fires', () => {
    idle();
    const d1 = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } }]);
    const saved = d1.exportState(d1.startTime + 8000);
    openScene = 'phone-chat';
    window.gameState.globalVariables = {};
    const d2 = quiet(() => ScenarioTimerDispatcher.forGame({ timers: d1.timers }, { startTime: d1.startTime }, saved, 8000));
    d2.fired = []; d2._executeSetGlobal = (g) => d2.fired.push(Object.keys(g)[0]);
    quiet(() => d2.update(d1.startTime + 9000));
    assert.deepEqual(d2.fired, []);
    openScene = null;
    quiet(() => d2.update(d1.startTime + 9100));
    assert.deepEqual(d2.fired, ['a']);
});

test('a child minigame opened from a chat (returnTo names the chat) still counts as busy', () => {
    idle();
    window.MinigameFramework.currentMinigame = { params: { returnTo: { sceneType: 'phone-chat' } } };
    const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } }]);
    quiet(() => d.update(d.startTime + 5000));
    assert.deepEqual(d.fired, [], 'held inside the child');
    window.MinigameFramework.currentMinigame = { params: { returnTo: { sceneType: 'lockpicking' } } };
    quiet(() => d.update(d.startTime + 5100));
    assert.deepEqual(d.fired, ['a'], 'a child of a non-chat scene does not hold');
    delete window.MinigameFramework.currentMinigame;
});

test('cancelOnGlobal while held: the timer never fires after the hold ends', () => {
    idle();
    const subs = {};
    const saved = window.eventDispatcher;
    window.eventDispatcher = { on(e, h) { (subs[e] ||= []).push(h); }, off() {}, emit(e, p) { (subs[e] || []).forEach(h => h(p)); } };
    try {
        const d = make([
            { id: 'a', delayMs: 1000, waitUntilIdle: true, cancelOnGlobal: 'abort', setGlobal: { a: true } },
            { id: 'b', delayMs: 1000, waitUntilIdle: true, setGlobal: { b: true } }
        ]);
        openScene = 'person-chat';
        quiet(() => d.update(d.startTime + 2000));
        window.gameState.globalVariables.abort = true;
        window.eventDispatcher.emit('global_variable_changed:abort', { value: true });
        openScene = null;
        quiet(() => d.update(d.startTime + 2100));
        assert.deepEqual(d.fired, ['b'], 'a is cancelled, b still fires');
        assert.ok(d.isDone('a'));
    } finally { window.eventDispatcher = saved; idle(); }
});

// m01's own launch countdown, due with a chat open.
function m01Countdown() {
    const { scenario, error } = renderScenario('m01_first_contact');
    assert.ok(scenario, `m01 renders: ${error}`);
    return scenario.timers.find((t) => t.id === 'm01_launch_countdown');
}
function armM01(subs) {
    window.eventDispatcher = { on(e, h) { (subs[e] ||= []).push(h); }, off() {}, emit(e, p) { (subs[e] || []).forEach(h => h(p)); } };
    window.gameState.globalVariables = { m01_derek_code_in: true };
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: [m01Countdown()] }));
    d.fired = []; d._executeSetGlobal = (g) => d.fired.push(g);
    return d;
}

test('m01 countdown due while a chat is open holds until it closes', () => {
    idle();
    const saved = window.eventDispatcher;
    try {
        const d = armM01({});
        const t0 = d.getTimerStartTime(d.timers[0]);
        openScene = 'person-chat';
        quiet(() => d.update(t0 + 299000));
        quiet(() => d.update(t0 + 330000));
        assert.deepEqual(d.fired, [], 'zero does not land inside the chat');
        assert.ok(!d.isDone('m01_launch_countdown'));
        openScene = null;
        quiet(() => d.update(t0 + 330016));
        assert.deepEqual(d.fired, [{ launch_timed_out: true, player_launched_attack: true }]);
    } finally { window.eventDispatcher = saved; idle(); }
});

test('m01 countdown held past zero: ready_for_debrief cancels it, so it never fires', () => {
    idle();
    const saved = window.eventDispatcher;
    try {
        const subs = {};
        const d = armM01(subs);
        const t0 = d.getTimerStartTime(d.timers[0]);
        openScene = 'person-chat';
        quiet(() => d.update(t0 + 330000));
        window.gameState.globalVariables.ready_for_debrief = true;
        quiet(() => window.eventDispatcher.emit('global_variable_changed:ready_for_debrief', { value: true }));
        openScene = null;
        quiet(() => d.update(t0 + 330016));
        quiet(() => d.update(t0 + 900000));
        assert.deepEqual(d.fired, []);
        assert.ok(d.isDone('m01_launch_countdown'), 'cancelled, not waiting');
    } finally { window.eventDispatcher = saved; idle(); }
});

test('several held timers fire in list order on the first idle frame', () => {
    idle(); openScene = 'notes';
    const d = make([
        { id: 'a', delayMs: 3000, waitUntilIdle: true, setGlobal: { a: true } },
        { id: 'b', delayMs: 1000, waitUntilIdle: true, setGlobal: { b: true } },
        { id: 'c', delayMs: 2000, waitUntilIdle: true, setGlobal: { c: true } }
    ]);
    quiet(() => d.update(d.startTime + 10000));
    assert.deepEqual(d.fired, []);
    openScene = null;
    quiet(() => d.update(d.startTime + 10016));
    assert.deepEqual(d.fired, ['a', 'b', 'c']);
});

test('a chat opened by the first timer keeps the next one held', () => {
    idle(); openScene = 'notes';
    const d = make([
        { id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } },
        { id: 'b', delayMs: 1000, waitUntilIdle: true, setGlobal: { b: true } }
    ]);
    const exec = d._executeSetGlobal;
    d._executeSetGlobal = (g) => { exec(g); if (g.a) openScene = 'person-chat'; };
    quiet(() => d.update(d.startTime + 2000));
    openScene = null;
    quiet(() => d.update(d.startTime + 2100));
    assert.deepEqual(d.fired, ['a'], 'b waits behind the chat a opened');
    openScene = null;
    quiet(() => d.update(d.startTime + 2200));
    assert.deepEqual(d.fired, ['a', 'b']);
});

// ---- E1d: two-clock HUD ----
const TWO = { timerHud: { maxClocks: 2 } };
const hud = (timers, opts = TWO) => {
    const mk = () => ({ style: {}, textContent: '', className: '', classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, has(c) { return this._s.has(c); } }, appendChild() {} });
    globalThis.document = { getElementById: () => null, createElement: mk, body: { appendChild() {} } };
    window.gameState.globalVariables = {};
    const ui = quiet(() => new ScenarioTimerUI(null, { timers, ...(opts || {}) }));
    clearInterval(ui.tickInterval);
    return ui;
};

test('the HUD shows two pending visible timers, soonest first', () => {
    const ui = hud([
        { id: 'late', label: 'Late', delayMs: 600000, showCountdown: true },
        { id: 'soon', label: 'Soon', delayMs: 120000, showCountdown: true },
        { id: 'mid', label: 'Mid', delayMs: 300000, showCountdown: true },
        { id: 'hidden', label: 'Hidden', delayMs: 1000, showCountdown: false }
    ]);
    quiet(() => ui._tick());
    assert.equal(ui.labelElement.textContent, 'Soon');
    assert.match(ui.clockElement.textContent, /^0[12]:\d\d$/);
    assert.equal(ui.label2Element.textContent, 'Mid');
    assert.match(ui.clock2Element.textContent, /^0[45]:\d\d$/);
    assert.equal(ui.row2Element.style.display, 'block');
    ui.markFired('soon');
    quiet(() => ui._tick());
    assert.equal(ui.labelElement.textContent, 'Mid');
    assert.equal(ui.label2Element.textContent, 'Late');
    ui.markFired('mid');
    quiet(() => ui._tick());
    assert.equal(ui.labelElement.textContent, 'Late');
    assert.equal(ui.row2Element.style.display, 'none', 'one pending: no second clock');
    assert.equal(ui.label2Element.textContent, '');
    delete globalThis.document;
});

test('the default is one clock: no second row without the timerHud opt-in', () => {
    const timers = [
        { id: 'a', label: 'A', delayMs: 60000, showCountdown: true },
        { id: 'b', label: 'B', delayMs: 120000, showCountdown: true }
    ];
    for (const opts of [null, {}, { timerHud: {} }, { timerHud: { maxClocks: 1 } }]) {
        const ui = hud(timers, opts);
        quiet(() => ui._tick());
        assert.equal(ui.labelElement.textContent, 'A');
        assert.equal(ui.row2Element.style.display, 'none', JSON.stringify(opts));
        assert.equal(ui.label2Element.textContent, '');
    }
    const on = hud(timers, TWO);
    quiet(() => on._tick());
    assert.equal(on.label2Element.textContent, 'B');
    delete globalThis.document;
});

test('the HUD skips dormant startOnGlobal timers and same-label stages (sis01 Patient Deterioration)', () => {
    const ui = hud([
        { id: 'd1', label: 'Patient Deterioration', delayMs: 480000, showCountdown: true },
        { id: 'd2', label: 'Patient Deterioration', delayMs: 900000, showCountdown: true },
        { id: 'dormant', label: 'Dormant', delayMs: 1000, startOnGlobal: 'never', showCountdown: true },
        { id: 'ico', label: 'ICO deadline', delayMs: 2700000, countdownHours: 63, showCountdown: true }
    ]);
    quiet(() => ui._tick());
    assert.equal(ui.labelElement.textContent, 'Patient Deterioration');
    assert.match(ui.clockElement.textContent, /^0[78]:\d\d$/);
    assert.equal(ui.label2Element.textContent, 'ICO deadline');
    assert.equal(ui.clock2Element.textContent, '63 h left');
    ui.markFired('d1');
    quiet(() => ui._tick());
    assert.match(ui.clockElement.textContent, /^1[45]:\d\d$/, 'the next stage replaces the fired one');
    delete globalThis.document;
});

test('the box colour follows the soonest clock and the second row has its own', () => {
    const ui = hud([
        { id: 'a', label: 'A', delayMs: 30000, showCountdown: true },
        { id: 'b', label: 'B', delayMs: 200000, showCountdown: true }
    ]);
    quiet(() => ui._tick());
    assert.ok(ui.displayElement.classList.has('scenario-timer--red'));
    assert.ok(ui.row2Element.classList.has('scenario-timer--amber'));
    delete globalThis.document;
});

test('default HUD matches main: the first pending timer in list order, no sort, no collapse', () => {
    const timers = [
        { id: 'redirect', label: 'Redirect', delayMs: 2400000, showCountdown: true },
        { id: 'cascade', label: 'Cascade', delayMs: 900000, showCountdown: true },
        { id: 'redirect2', label: 'Redirect', delayMs: 100000, showCountdown: true }
    ];
    for (const opts of [null, {}, { timerHud: { maxClocks: 1 } }]) {
        const ui = hud(timers, opts);
        quiet(() => ui._tick());
        assert.equal(ui.labelElement.textContent, 'Redirect', JSON.stringify(opts));
        assert.match(ui.clockElement.textContent, /^40:00|39:5\d$/);
        assert.equal(ui._getNextPendingTimer().id, 'redirect');
    }
    const two = hud(timers, TWO);
    quiet(() => two._tick());
    assert.equal(two.label2Element.textContent, 'Cascade', 'opt-in sorts: soonest Redirect collapse, then Cascade');
    delete globalThis.document;
});

test('a due waitUntilIdle visible timer reads WAITING with no urgency colour', () => {
    for (const opts of [null, TWO]) {
        const ui = hud([{ id: 'v', label: 'Strike', delayMs: 1, showCountdown: true, waitUntilIdle: true }], opts);
        ui.startTime -= 5000;
        quiet(() => ui._tick());
        assert.equal(ui.clockElement.textContent, '00:00', 'no one-frame WAITING flash');
        ui._heldSince.set('v', Date.now() - 600);
        quiet(() => ui._tick());
        assert.equal(ui.clockElement.textContent, 'WAITING');
        assert.ok(ui.clockElement.classList.has('scenario-timer-clock--held'));
        assert.ok(!ui.displayElement.classList.has('scenario-timer--red'));
        assert.ok(!ui.displayElement.classList.has('scenario-timer--amber'));
    }
    const plain = hud([{ id: 'p', label: 'P', delayMs: 1, showCountdown: true }], null);
    plain.startTime -= 5000;
    quiet(() => plain._tick());
    assert.equal(plain.clockElement.textContent, '00:00', 'a plain timer is unchanged');
    delete globalThis.document;
});

test.after(() => setTimeout(() => process.exit(process.exitCode || 0), 50).unref?.());

test('a timer held by a knockout or a reload reads 00:00 while down and WAITING once up', () => {
    const ui = hud([{ id: 'k', label: 'Strike', delayMs: 1, showCountdown: true }], null);
    ui.startTime -= 5000;
    let down = true;
    window.scenarioTimerDispatcher = { _heldForKo: new Set(['k']), _playerDown: () => down, isDone: () => false, timers: [] };
    ui._heldSince.set('k', Date.now() - 5000);
    quiet(() => ui._tick());
    assert.equal(ui.clockElement.textContent, '00:00', 'under the KO card');
    down = false;
    ui._heldSince.set('k', Date.now() - 600);
    quiet(() => ui._tick());
    assert.equal(ui.clockElement.textContent, 'WAITING');
    assert.ok(!ui.displayElement.classList.has('scenario-timer--red'));
    delete window.scenarioTimerDispatcher;
    delete globalThis.document;
});

test('WAITING is not shown while the timer is still settling a give_item (in flight)', () => {
    const ui = hud([{ id: 'v', label: 'Strike', delayMs: 1, showCountdown: true, waitUntilIdle: true }], null);
    ui.startTime -= 5000;
    window.scenarioTimerDispatcher = { _inFlight: new Set(['v']), isDone: () => false, timers: [] };
    ui._heldSince.set('v', Date.now() - 5000);
    quiet(() => ui._tick());
    assert.equal(ui.clockElement.textContent, '00:00');
    delete window.scenarioTimerDispatcher;
    delete globalThis.document;
});

test('a minigame that is mid-close (_ending) does not hold a waitUntilIdle timer', () => {
    idle();
    const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } }]);
    openScene = 'person-chat';
    window.MinigameFramework.currentMinigame = { _ending: true, params: {} };
    quiet(() => d.update(d.startTime + 2000));
    assert.deepEqual(d.fired, ['a'], 'ending chat is not busy');
    const d2 = make([{ id: 'b', delayMs: 1000, waitUntilIdle: true, setGlobal: { b: true } }]);
    window.MinigameFramework.currentMinigame = { params: {} };
    quiet(() => d2.update(d2.startTime + 2000));
    assert.deepEqual(d2.fired, [], 'a live chat still holds');
    delete window.MinigameFramework.currentMinigame;
    idle();
});

test('the rite screen holds a waitUntilIdle timer until it closes', () => {
    idle();
    let riteUp = true;
    globalThis.document = { querySelector: (sel) => (sel === '.rite-overlay' && riteUp ? {} : null) };
    const d = make([{ id: 'r', delayMs: 1000, waitUntilIdle: true, setGlobal: { r: true } }]);
    quiet(() => d.update(d.startTime + 2000));
    assert.deepEqual(d.fired, [], 'held under the rite screen');
    riteUp = false;
    quiet(() => d.update(d.startTime + 3000));
    assert.deepEqual(d.fired, ['r']);
    delete globalThis.document;
});

test('shiftTimers pushes every start time on, so paused time never counts towards a timer', () => {
    idle();
    const d = make([{ id: 'late', delayMs: 1000, setGlobal: { late: true } },
        { id: 'bell', delayMs: 1000, startOnGlobal: 'go', setGlobal: { bell: true } }]);
    const t0 = d.startTime;
    d._timerStartTimes.set('bell', t0);
    quiet(() => d.update(t0 + 600));
    d.shiftTimers(600); // 600 ms spent under a paused modal
    quiet(() => d.update(t0 + 1100));
    assert.deepEqual(d.fired, [], 'the pause is not counted: only 500 ms have run');
    quiet(() => d.update(t0 + 1700));
    assert.deepEqual(d.fired.sort(), ['bell', 'late']);
    d.shiftTimers(-5); d.shiftTimers(NaN); // nothing
    assert.equal(d.exportState(t0 + 1700).elapsedMs, 1100);
});

test('shiftTimers lowers the saved high-water mark and the game clock\'s, so a save during a pause does not restore ahead', () => {
    idle();
    const d = make([]);
    const t0 = d.startTime;
    const clock = { startTime: t0, _exportedMs: 4000 };
    globalThis.window = { ...(globalThis.window || {}), gameClock: clock };
    try {
        assert.equal(d.exportState(t0 + 5000).elapsedMs, 5000, 'a save while the rite is up');
        d.shiftTimers(3000);
        assert.equal(d.exportState(t0 + 5000).elapsedMs, 2000, 'the pause is off the saved mark');
        assert.equal(clock._exportedMs, 1000, 'and off the clock\'s');
        assert.equal(clock.startTime, t0 + 3000);
    } finally { delete globalThis.window.gameClock; }
});

// Tide events slice 1: `waitOutCombat: true` holds a due timer while window.playerInFight() is true
test('waitOutCombat: holds while the player is in a fight and fires once it ends', () => {
    idle();
    let fighting = true;
    window.playerInFight = () => fighting;
    const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, waitOutCombat: true, setGlobal: { a: true } }]);
    quiet(() => { for (let i = 0; i < 20; i++) d.update(d.startTime + 1000 + i * 1000); });
    assert.deepEqual(d.fired, [], 'held through the fight');
    fighting = false;
    quiet(() => d.update(d.startTime + 30000));
    assert.deepEqual(d.fired, ['a']);
    delete window.playerInFight;
});

test('waitOutCombat: a timer without it fires in a fight; a missing or throwing playerInFight never holds', () => {
    idle();
    window.playerInFight = () => true;
    const plain = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, setGlobal: { a: true } }]);
    quiet(() => plain.update(plain.startTime + 1000));
    assert.deepEqual(plain.fired, ['a']);
    window.playerInFight = () => { throw new Error('boom'); };
    const thrown = make([{ id: 'b', delayMs: 1000, waitOutCombat: true, setGlobal: { b: true } }]);
    quiet(() => thrown.update(thrown.startTime + 1000));
    assert.deepEqual(thrown.fired, ['b']);
    delete window.playerInFight;
    const missing = make([{ id: 'c', delayMs: 1000, waitOutCombat: true, setGlobal: { c: true } }]);
    quiet(() => missing.update(missing.startTime + 1000));
    assert.deepEqual(missing.fired, ['c']);
});

// Tide events slice 9: `holdWhileGlobal` holds a due timer (not drops it) while the named global is true
test('holdWhileGlobal: holds while the global is true and fires once it is not; other values never hold', () => {
    idle();
    const d = make([{ id: 'a', delayMs: 1000, waitUntilIdle: true, holdWhileGlobal: 'deep_up', setGlobal: { a: true } }]);
    window.gameState.globalVariables.deep_up = true;
    quiet(() => { for (let i = 0; i < 20; i++) d.update(d.startTime + 1000 + i * 1000); });
    assert.deepEqual(d.fired, [], 'held while the other creature is up');
    window.gameState.globalVariables.deep_up = false;
    quiet(() => d.update(d.startTime + 30000));
    assert.deepEqual(d.fired, ['a']);
    const s = make([{ id: 'b', delayMs: 1000, holdWhileGlobal: 'deep_up', setGlobal: { b: true } }]);
    window.gameState.globalVariables.deep_up = 'yes';
    quiet(() => s.update(s.startTime + 1000));
    assert.deepEqual(s.fired, ['b'], 'only true holds');
    delete window.gameState.globalVariables.deep_up;
    const m = make([{ id: 'c', delayMs: 1000, holdWhileGlobal: 'never_declared', setGlobal: { c: true } }]);
    quiet(() => m.update(m.startTime + 1000));
    assert.deepEqual(m.fired, ['c'], 'a missing global never holds');
});

test('holdWhileGlobal array: holds while ANY is true, releases when the last clears, survives a reload', () => {
    idle();
    const cfg = [{ id: 'a', delayMs: 1000, holdWhileGlobal: ['deep_up', 'beast_up'], setGlobal: { a: true } }];
    const d = make(cfg);
    const G = window.gameState.globalVariables;
    Object.assign(G, { deep_up: true, beast_up: true });
    quiet(() => d.update(d.startTime + 2000));
    G.deep_up = false;
    quiet(() => d.update(d.startTime + 3000));
    assert.deepEqual(d.fired, [], 'the second still holds');
    const again = quiet(() => new ScenarioTimerDispatcher({ timers: cfg }, { saved: d.exportState() }));
    const fired = [];
    again._executeSetGlobal = (u) => fired.push(Object.keys(u)[0]);
    quiet(() => again.update(Date.now() + 5000));
    assert.deepEqual(fired, [], 'held after a reload');
    G.beast_up = false;
    quiet(() => again.update(Date.now() + 6000));
    assert.deepEqual(fired, ['a']);
});
