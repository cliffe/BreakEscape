// `holdInVmContext` timers (Derek's launch countdown, m01) stand still in the VM view: none of the time there
// counts, in play, in a save or across a reload, and a forced call overlapping the stint is not counted twice.
// Run with: node test/js/timer-hold-in-vm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let vm = false;
const listeners = { window: {}, document: {} };
const target = (bag) => ({
    addEventListener(t, h) { (bag[t] ||= []).push(h); },
    removeEventListener(t, h) { bag[t] = (bag[t] || []).filter(x => x !== h); }
});
globalThis.window = {
    ...target(listeners.window),
    gameState: { globalVariables: {} },
    eventDispatcher: { on() {}, off() {}, emit() {} },
    isVmContextActive: () => vm,
    MinigameFramework: { isOpen: () => false, currentMinigame: null }
};
globalThis.document = { ...target(listeners.document), hidden: false, querySelector: () => null };

const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const realNow = Date.now;
let clock = 0;
const timers = [{ id: 'launch', delayMs: 300000, startOnGlobal: 'go', holdInVmContext: true, holdWhileForced: true, setGlobal: { out: true } }];

/** A countdown that has just started at clock = 1 000 000. */
function make(opts) {
    vm = false;
    document.hidden = false;
    listeners.window = {}; listeners.document = {};
    Object.assign(window, target(listeners.window));
    Object.assign(document, target(listeners.document));
    window.MinigameFramework.currentMinigame = null;
    window.breakEscapeSessionOverlayShowing = false;
    window.gameState.globalVariables = { go: true };
    clock = 1_000_000;
    Date.now = () => clock;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers }, opts));
    d.fired = [];
    d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    return d;
}
const run = (d, ms) => { clock += ms; quiet(() => d.update(clock)); };
const ran = (d) => d.exportState(clock).started.launch;
const emit = (bag, type) => (bag[type] || []).forEach(h => h());
const hide = () => { vm = true; document.hidden = true; emit(listeners.document, 'visibilitychange'); };
const show = () => { vm = false; document.hidden = false; };
const forcedCall = (on) => {
    window.MinigameFramework.currentMinigame = on ? { params: { disableClose: true }, container: { querySelectorAll: () => [] } } : null;
};

test.after(() => { Date.now = realNow; });

test('the run time is the same before and after a hidden stretch with no frames', () => {
    const d = make();
    run(d, 0);
    run(d, 40000);
    assert.equal(ran(d), 40000);
    hide();
    clock += 600000;                        // no frames while hidden
    assert.equal(ran(d), 40000, 'a save from the hidden tab counts none of the stint');
    show();
    run(d, 0);
    run(d, 2000);
    assert.equal(ran(d), 40000);
    assert.deepEqual(d.fired, []);
    run(d, 259000);
    assert.deepEqual(d.fired, []);
    run(d, 2000);
    assert.deepEqual(d.fired, ['out'], 'it runs on from where it was');
});

test('frames in the VM view neither count nor fire it', () => {
    const d = make();
    run(d, 0);
    run(d, 299000);
    vm = true;
    run(d, 0);
    run(d, 100000);
    assert.deepEqual(d.fired, []);
    assert.equal(ran(d), 299000);
    assert.equal(d.isHeldInVm(timers[0]), true);
    vm = false;
    run(d, 0);
    run(d, 2000);
    assert.equal(ran(d), 299000);
});

test('a reload restores the same remaining time', () => {
    const d = make();
    run(d, 0);
    run(d, 90000);
    hide();
    clock += 120000;
    const saved = d.exportState(clock);
    const next = make({ saved });
    assert.equal(ran(next), 90000);
});

test('a blur to a console stamps the stint; focus moving into the page does not', () => {
    const d = make();
    run(d, 0);
    run(d, 10000);
    const timeouts = [];
    const real = globalThis.setTimeout;
    globalThis.setTimeout = (fn) => timeouts.push(fn);
    try {
        emit(listeners.window, 'blur');     // into an iframe: not a VM view
        timeouts.shift()();
        assert.equal(d._vmHoldFrom, null);
        emit(listeners.window, 'blur');
        vm = true;
        clock += 5;
        timeouts.shift()();
    } finally { globalThis.setTimeout = real; }
    clock += 50000;
    vm = false;
    run(d, 0);
    run(d, 2000);
    assert.equal(ran(d), 10000);
    quiet(() => d.destroy());
    assert.deepEqual(listeners.window.blur, []);
    assert.deepEqual(listeners.document.visibilitychange, []);
});

test('a forced call during the stint leaves the remaining time unchanged', () => {
    const d = make();
    run(d, 0);
    run(d, 20000);
    forcedCall(true);
    run(d, 16);                             // a held frame before the stint
    const before = ran(d);
    vm = true;
    run(d, 16);
    run(d, 30000);
    vm = false;
    run(d, 0);
    run(d, 1000);
    forcedCall(false);                      // the call ends in the linger
    run(d, 16);
    run(d, 984);
    assert.equal(ran(d), before + 16, 'only the frame the player left on');
});

test('a forced call after the stint does not add time', () => {
    const d = make();
    run(d, 0);
    run(d, 20000);
    forcedCall(true);
    run(d, 16);
    const before = ran(d);
    hide();
    clock += 60000;
    show();
    run(d, 0);                              // release, the forced call still up
    run(d, 1000);
    run(d, 1000);                           // the linger ends
    assert.equal(ran(d), before, 'the gap is not taken off a second time');
    run(d, 1000);
    assert.equal(ran(d), before);
});

test('a load overlay closing mid-stint keeps the earlier part of the stint', () => {
    const d = make();
    run(d, 0);
    run(d, 50000);
    hide();
    clock += 30000;                         // hidden before the overlay
    show(); vm = true;
    window.breakEscapeSessionOverlayShowing = true;
    run(d, 0);
    run(d, 40000);                          // overlay up
    window.breakEscapeSessionOverlayShowing = false;
    run(d, 10000);                          // closes, still in the VM view
    assert.equal(ran(d), 50000);
    clock += 25000;
    vm = false;
    run(d, 0);
    run(d, 2000);
    assert.equal(ran(d), 50000);
});

test('a timer without the key runs on through the VM view', () => {
    vm = false;
    window.gameState.globalVariables = { go: true };
    clock = 1_000_000;
    Date.now = () => clock;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: [{ id: 'p', delayMs: 300000, startOnGlobal: 'go' }] }));
    vm = true;
    run(d, 0);
    run(d, 60000);
    vm = false;
    run(d, 0);
    assert.equal(d.exportState(clock).started.p, 60000);
    assert.deepEqual(d._vmListeners, []);
});

test('a forced-call timer without the key is held through a hidden stint beside one with it', () => {
    make();
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: [...timers,
        { id: 'other', delayMs: 300000, startOnGlobal: 'go', holdWhileForced: true }] }));
    const other = () => d.exportState(clock).started.other;
    run(d, 0);
    run(d, 20000);
    forcedCall(true);
    run(d, 16);
    const before = [ran(d), other()];
    hide();
    clock += 60000;
    show();
    run(d, 0);
    run(d, 2000);
    assert.deepEqual([ran(d), other()], before, 'no run time gained by either');
});

test('1.5 s left: it does not fire while PAUSED shows, and fires 1.5 s after it ends', () => {
    const d = make();
    run(d, 0);
    run(d, 298500);
    vm = true;
    run(d, 0);
    run(d, 5000);
    vm = false;
    run(d, 0);
    run(d, 1999);
    assert.equal(d.isHeldInVm(timers[0]), true);
    assert.deepEqual(d.fired, []);
    run(d, 1);
    assert.equal(d.isHeldInVm(timers[0]), false);
    assert.equal(ran(d), 298500);
    run(d, 1499);
    assert.deepEqual(d.fired, []);
    run(d, 1);
    assert.deepEqual(d.fired, ['out']);
});

for (const [how, leave] of [['with frames', (d) => { vm = true; run(d, 0); }], ['with no frames', () => hide()]]) {
    test(`back in the VM view inside the linger (${how}): the same stint carries on`, () => {
        const d = make();
        run(d, 0);
        run(d, 40000);
        vm = true;
        run(d, 0);
        run(d, 10000);
        vm = false;
        run(d, 0);
        run(d, 1000);
        leave(d);
        clock += 60000;
        show();
        run(d, 0);
        run(d, 1999);
        assert.equal(d.isHeldInVm(timers[0]), true);
        run(d, 1);
        assert.equal(ran(d), 40000, 'nothing counted, nothing taken off twice');
        run(d, 1000);
        assert.equal(ran(d), 41000);
    });
}

test('a linger that ran out with no frame ends at its end before the next stint', () => {
    const d = make();
    run(d, 0);
    run(d, 40000);
    vm = true;
    run(d, 0);
    vm = false;
    run(d, 0);
    clock += 5000;                          // 3 s of run time past the linger, no frame
    hide();
    clock += 60000;
    show();
    run(d, 0);
    run(d, 2000);
    assert.equal(ran(d), 43000);
});

test('a cancel inside the linger applies at once', () => {
    make();                                 // resets the stubs
    const handlers = {};
    window.eventDispatcher.on = (e, h) => { handlers[e] = h; };
    const c = quiet(() => new ScenarioTimerDispatcher({ timers: [{ ...timers[0], cancelOnGlobal: 'stop' }] }));
    window.eventDispatcher.on = () => {};
    vm = true;
    run(c, 0);
    vm = false;
    run(c, 0);
    run(c, 500);
    quiet(() => handlers['global_variable_changed:stop']({ value: true }));
    assert.equal(c.isDone('launch'), true);
    assert.equal(c.isHeldInVm(timers[0]), false);
});

test('a save inside the linger counts none of it', () => {
    const d = make();
    run(d, 0);
    run(d, 40000);
    vm = true;
    run(d, 0);
    run(d, 10000);
    vm = false;
    run(d, 0);
    run(d, 1500);
    assert.equal(ran(d), 40000);
    assert.equal(ran(make({ saved: d.exportState(clock) })), 40000);
});

test('a stint and a reload through forGame with a game clock lose and refill nothing', () => {
    make();                                 // resets the stubs
    window.gameState.globalVariables = {};
    const gameClock = { startTime: clock };
    let started;
    window.eventDispatcher.on = (e, h) => { if (e === 'global_variable_changed:go') started = h; };
    const d = quiet(() => ScenarioTimerDispatcher.forGame({ timers }, gameClock, null));
    window.eventDispatcher.on = () => {};
    run(d, 100000);
    window.gameState.globalVariables.go = true;
    quiet(() => started({ value: true }));
    run(d, 60000);
    vm = true;
    run(d, 0);
    run(d, 90000);
    const saved = d.exportState(clock);
    const elapsed = clock - gameClock.startTime;    // the game clock runs on in the VM view
    clock += 20000;                                 // the new page loads
    vm = false;
    const next = quiet(() => ScenarioTimerDispatcher.forGame({ timers }, { startTime: clock - elapsed }, saved, elapsed));
    assert.equal(clock - next.getTimerStartTime(timers[0]), 60000);
});

test('the HUD flag stays on for 2 s after release', () => {
    const d = make();
    run(d, 0);
    vm = true;
    run(d, 1000);
    vm = false;
    run(d, 0);
    run(d, 1999);
    assert.equal(d.isHeldInVm(timers[0]), true);
    run(d, 1);
    assert.equal(d.isHeldInVm(timers[0]), false);
});
