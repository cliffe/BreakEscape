// Scenario timers: waitForScreens also holds while a panel is expected (the contents window that follows a lock),
// and the `quietMs` key opens a quiet moment when the timer fires (captions blank, info/success toasts held
// through expectPanelWithin, the combat hint waits). It ends early on a minigame or a knockout and never
// survives a reload. `holdCardsUntil` keeps bark cards held past it (scenarioCardsHeldMs). Run with: node test/js/timer-quiet-ms.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let expectedUntil = 0;
const expects = [];
let cleared = 0;
let downed = false;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: { on() {}, off() {}, emit() {} },
    MinigameFramework: { isOpen: () => false, currentMinigame: null },
    playerIsKnockedOut: () => downed,
    panelExpected: () => Date.now() < expectedUntil,
    expectPanelWithin: (ms, now = Date.now()) => { expects.push(ms); expectedUntil = Math.max(expectedUntil, now + ms); },
    clearExpectedPanel: () => { cleared++; expectedUntil = 0; }
};
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const load = (tag) => import(dataUrl(dSrc + `\n// ${tag}`));
const mod = await load('first');
const { ScenarioTimerDispatcher, scenarioQuietLeftMs, endScenarioQuiet, scenarioCardsHeldMs, endScenarioCardHold } = mod;
const hush = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const make = (timers) => {
    window.gameState.globalVariables = {};
    const d = hush(() => new ScenarioTimerDispatcher({ timers }));
    d.fired = [];
    d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    return d;
};
const reset = () => {
    endScenarioQuiet(); endScenarioCardHold(); expectedUntil = 0; expects.length = 0; cleared = 0; downed = false;
    window.MinigameFramework.currentMinigame = null;
};
const lock = () => { window.MinigameFramework.currentMinigame = { params: {} }; };
const T = (id, extra = {}) => ({ id, delayMs: 1000, waitUntilIdle: true, waitForScreens: true, setGlobal: { [id]: true }, ...extra });

test('waitForScreens: an expected panel (lock closed, contents window not open yet) holds it; settle counts from the real close', () => {
    reset(); lock();
    const d = make([T('a', { settleMs: 600 })]);
    hush(() => d.update(d.startTime + 1000));
    window.MinigameFramework.currentMinigame = null;   // the lock closes
    expectedUntil = Date.now() + 60000;                // the contents window is on its way
    hush(() => d.update(d.startTime + 2000));
    hush(() => d.update(d.startTime + 3100));
    assert.deepEqual(d.fired, [], 'held in the gap');
    lock();                                            // the contents window opens
    expectedUntil = 0;
    hush(() => d.update(d.startTime + 3200));
    window.MinigameFramework.currentMinigame = null;   // closed
    hush(() => d.update(d.startTime + 9000));
    hush(() => d.update(d.startTime + 9599));
    assert.deepEqual(d.fired, [], 'inside the settle beat');
    hush(() => d.update(d.startTime + 9600));
    assert.deepEqual(d.fired, ['a']);
});

test('waitForScreens: a panel that never opens does not hang it (the expectation lapses)', () => {
    reset(); lock();
    const d = make([T('a')]);
    hush(() => d.update(d.startTime + 1000));
    window.MinigameFramework.currentMinigame = null;
    expectedUntil = Date.now() + 60000;
    hush(() => d.update(d.startTime + 1500));
    assert.deepEqual(d.fired, []);
    expectedUntil = Date.now() - 1;                    // lapsed (or cleared: unlock-system clearExpectedPanel)
    hush(() => d.update(d.startTime + 1600));
    assert.deepEqual(d.fired, ['a']);
});

test('quietMs: opens a quiet moment when it fires, and holds toasts for that long', () => {
    reset();
    const d = make([T('a', { quietMs: 5700 })]);
    assert.equal(scenarioQuietLeftMs(), 0);
    hush(() => d.update(d.startTime + 1000));
    assert.deepEqual(d.fired, ['a']);
    assert.ok(scenarioQuietLeftMs() > 5000 && scenarioQuietLeftMs() <= 5700, String(scenarioQuietLeftMs()));
    assert.equal(expects.length, 1);
    assert.ok(expects[0] > 5000 && expects[0] <= 5700);
    assert.equal(window.scenarioQuietLeftMs, scenarioQuietLeftMs, 'readable through window');
});

test('quietMs: the scene\'s later waitForScreens timers still play inside it (its own expectation is ignored)', () => {
    reset();
    const d = make([T('line', { quietMs: 5700 }), T('lamp', { delayMs: 3200 })]);
    hush(() => d.update(d.startTime + 1000));
    assert.ok(window.panelExpected(), 'toasts held');
    hush(() => d.update(d.startTime + 3200));
    assert.deepEqual(d.fired, ['line', 'lamp']);
});

test('quietMs: a failed condition opens no quiet moment', () => {
    reset();
    const d = make([T('a', { quietMs: 5700, condition: 'globalVars.never === true' })]);
    hush(() => d.update(d.startTime + 1000));
    assert.equal(scenarioQuietLeftMs(), 0);
    assert.equal(expects.length, 0);
});

test('quietMs: clamped to 15 s', () => {
    reset();
    const d = make([T('a', { quietMs: 999999 })]);
    hush(() => d.update(d.startTime + 1000));
    assert.ok(scenarioQuietLeftMs() <= 15000 && scenarioQuietLeftMs() > 14000);
});

test('quietMs: ends early when a minigame opens', () => {
    reset();
    const d = make([T('a', { quietMs: 5700 }), T('b', { delayMs: 99999 })]);
    hush(() => d.update(d.startTime + 1000));
    assert.ok(scenarioQuietLeftMs() > 0);
    lock();
    hush(() => d.update(d.startTime + 1100));
    assert.equal(scenarioQuietLeftMs(), 0);
    assert.equal(cleared, 1, 'held toasts let go (the window holds its own)');
});

test('quietMs: ends early when the player is knocked out', () => {
    reset();
    const d = make([T('a', { quietMs: 5700 })]);
    hush(() => d.update(d.startTime + 1000));
    downed = true;
    hush(() => d.update(d.startTime + 1100));
    assert.equal(scenarioQuietLeftMs(), 0);
    assert.equal(cleared, 1);
});

test('quietMs: a reload starts with no quiet moment, and a fired timer does not reopen one', async () => {
    reset();
    const d = make([T('a', { quietMs: 5700 })]);
    hush(() => d.update(d.startTime + 1000));
    assert.ok(scenarioQuietLeftMs() > 0);
    const fresh = await load('reload');                 // a new page: module memory only
    assert.equal(fresh.scenarioQuietLeftMs(), 0);
    const d2 = hush(() => new fresh.ScenarioTimerDispatcher({ timers: [T('a', { quietMs: 5700 })] }, { saved: { elapsedMs: 5000, fired: ['a'] } }));
    hush(() => d2.update(d2.startTime + 6000));
    assert.equal(fresh.scenarioQuietLeftMs(), 0);
});

test('quietMs: toasts already on screen are pulled back once, after the hold is in place', () => {
    reset();
    const calls = [];
    window.holdRecentNotifications = () => { calls.push(window.panelExpected()); };
    const d = make([T('a', { quietMs: 5700 }), T('b', { delayMs: 1200 })]);
    hush(() => d.update(d.startTime + 1000));
    hush(() => d.update(d.startTime + 1200));
    assert.deepEqual(d.fired, ['a', 'b']);
    assert.deepEqual(calls, [true], 'once, for the quiet timer only, with toasts already held');
    delete window.holdRecentNotifications;
});

// holdCardsUntil: bark cards stay held past the quiet moment until a global, a knockout or maxMs
const HOLD = { quietMs: 5700, holdCardsUntil: { global: 'foe_ko', maxMs: 60000 } };
const fireHold = (extra = HOLD) => {
    const d = make([T('a', extra), T('b', { delayMs: 999999 })]);
    const t0 = Date.now();
    hush(() => d.update(d.startTime + 1000));
    return { d, t0 };
};

test('holdCardsUntil: cards stay held past the quiet moment; the quiet moment itself (captions, combat hint) is unchanged', () => {
    reset();
    const { t0 } = fireHold();
    assert.ok(scenarioCardsHeldMs(t0 + 1000) > 50000);
    const quietEnd = t0 + 5800;
    assert.equal(scenarioQuietLeftMs(quietEnd), 0, 'the quiet moment ends on time: the combat hint is not delayed');
    assert.ok(scenarioCardsHeldMs(quietEnd) > 50000, 'cards still held');
    assert.equal(typeof window.scenarioCardsHeldMs, 'function', 'readable through window (a later load replaces it)');
});

test('holdCardsUntil: released when its global is set', () => {
    reset();
    const { t0 } = fireHold();
    assert.ok(scenarioCardsHeldMs(t0 + 10000) > 0);
    window.gameState.globalVariables.foe_ko = true;
    assert.equal(scenarioCardsHeldMs(t0 + 10000), 0);
    window.gameState.globalVariables.foe_ko = false;
    assert.equal(scenarioCardsHeldMs(t0 + 10000), 0, 'a released hold stays released');
});

test('holdCardsUntil: released when the player goes down, or Respawn is under way', () => {
    reset();
    let { t0 } = fireHold();
    downed = true;
    assert.equal(scenarioCardsHeldMs(t0 + 10000), 0);
    reset();
    ({ t0 } = fireHold());
    window.breakEscapeRespawning = true;
    assert.equal(scenarioCardsHeldMs(t0 + 10000), 0);
    delete window.breakEscapeRespawning;
});

test('holdCardsUntil: released at maxMs, counted from the opening, clamped to 60 s', () => {
    reset();
    let { t0 } = fireHold({ quietMs: 5700, holdCardsUntil: { global: 'foe_ko', maxMs: 20000 } });
    assert.ok(scenarioCardsHeldMs(t0 + 19000) > 0);
    assert.equal(scenarioCardsHeldMs(t0 + 20100), 0);
    reset();
    ({ t0 } = fireHold({ quietMs: 5700, holdCardsUntil: { global: 'foe_ko', maxMs: 999999 } }));
    assert.ok(scenarioCardsHeldMs(t0 + 59000) > 0);
    assert.equal(scenarioCardsHeldMs(t0 + 60100), 0);
    reset();
    ({ t0 } = fireHold({ quietMs: 5700, holdCardsUntil: { global: 'foe_ko' } }));
    assert.ok(scenarioCardsHeldMs(t0 + 59000) > 0, 'maxMs left out: 60 s');
    reset();
    ({ t0 } = fireHold({ quietMs: 5700, holdCardsUntil: { global: 'foe_ko', maxMs: 0 } }));
    assert.equal(scenarioCardsHeldMs(t0 + 5800), 0, 'maxMs 0: no hold past the quiet moment');
});

test('holdCardsUntil: a minigame ends the quiet moment but not the card hold', () => {
    reset();
    const { d, t0 } = fireHold();
    lock();
    hush(() => d.update(d.startTime + 1100));
    assert.equal(scenarioQuietLeftMs(), 0);
    assert.ok(scenarioCardsHeldMs(t0 + 2000) > 0);
});

test('holdCardsUntil: absent, or its global already set, cards are held for the quiet moment only', () => {
    reset();
    let { t0 } = fireHold({ quietMs: 5700 });
    assert.ok(scenarioCardsHeldMs(t0 + 1000) > 0 && scenarioCardsHeldMs(t0 + 1000) <= 5700);
    assert.equal(scenarioCardsHeldMs(t0 + 5800), 0);
    reset();
    const d = make([T('a', HOLD)]);
    window.gameState.globalVariables.foe_ko = true;
    t0 = Date.now();
    hush(() => d.update(d.startTime + 1000));
    assert.equal(scenarioCardsHeldMs(t0 + 5800), 0);
});

test('holdCardsUntil: opens only with its quiet moment (a failed condition opens neither), and never survives a reload', async () => {
    reset();
    const d = make([T('a', { ...HOLD, condition: 'globalVars.never === true' })]);
    hush(() => d.update(d.startTime + 1000));
    assert.equal(scenarioCardsHeldMs(), 0);
    reset();
    fireHold();
    assert.ok(scenarioCardsHeldMs() > 0);
    const fresh = await load('reload-hold');
    assert.equal(fresh.scenarioCardsHeldMs(), 0);
});

test('holdCardsUntil: info toasts stay held after the quiet moment, and go soon after the global is set', () => {
    reset();
    const { d, t0 } = fireHold();
    const real = Date.now;
    try {
        Date.now = () => t0 + 10000;                       // past the quiet moment
        hush(() => d.update(d.startTime + 10000));
        assert.equal(scenarioQuietLeftMs(), 0);
        assert.ok(expectedUntil > t0 + 10000, 'renewed each tick');
        assert.ok(expectedUntil <= t0 + 11000, 'only a moment ahead');
        assert.equal(d._panelExpected(), false, 'its own expectation does not hold the scene\'s other timers');
        window.gameState.globalVariables.foe_ko = true;
        const until = expectedUntil;
        Date.now = () => t0 + 10100;
        hush(() => d.update(d.startTime + 10100));
        assert.equal(expectedUntil, until, 'not renewed once the foe is down');
    } finally { Date.now = real; }
});
