// Task-complete toasts show one at a time (m09 blind run: tasks completed one per event stacked
// on top of each other). The first shows at once; each next one waits for the gap after it.
// Run with: bin/test-js test/js/objectives-done-toast-queue.test.mjs
import test, { mock } from 'node:test';
import { shimAim } from './helpers/aim-shim.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/systems/objectives-manager.js'), 'utf8');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const toasts = [];
window.gameAlert = (message, type, title) => { toasts.push({ message, type, title }); return { style: {} }; };
const { ObjectivesManager } = await import(dataUrl(shimAim(src)));
const jsDir = join(here, '../../public/break_escape/js');
const timerSrc = readFileSync(join(jsDir, 'ui/scenario-timer.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(jsDir, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerUI } = await import(dataUrl(timerSrc));
// Objective toasts raised in one synchronous run are one batch, flushed a microtask later (P plan
// section 2). These tests raise in separate macrotasks to test the queue itself; `tick` lets the
// batch flush (setImmediate is not mocked).
const tick = () => new Promise((r) => setImmediate(r));

test('three tasks done in separate runs: one toast now, the rest one gap apart, in order', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.showTaskCompleteNotification({ title: 'One' });
        await tick();
        m.showTaskCompleteNotification({ title: 'Two' });
        await tick();
        m.showTaskCompleteNotification({ title: 'Three' });
        await tick();
        assert.equal(toasts.length, 1);
        assert.match(toasts[0].message, /One/);
        mock.timers.tick(5399);
        assert.equal(toasts.length, 1, 'still the first toast\'s turn');
        mock.timers.tick(1);
        assert.equal(toasts.length, 2);
        assert.match(toasts[1].message, /Two/);
        mock.timers.tick(5400);
        assert.equal(toasts.length, 3);
        assert.match(toasts[2].message, /Three/);
        mock.timers.tick(5400);
        // the line is free again: a later task shows at once
        m.showTaskCompleteNotification({ title: 'Four' });
        await tick();
        assert.equal(toasts.length, 4);
    } finally { mock.timers.reset(); }
});

test('the same three tasks done in one run are one batch toast', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.showTaskCompleteNotification({ title: 'One' });
        m.showTaskCompleteNotification({ title: 'Two' });
        m.showTaskCompleteNotification({ title: 'Three' });
        await tick();
        mock.timers.tick(60000);
        assert.deepEqual(toasts.map((t) => [t.title, t.message]), [['Task Complete', '✓ One\n✓ Two\n✓ Three']]);
    } finally { mock.timers.reset(); }
});

test('a bare `this` still works (callers invoke it that way)', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        ObjectivesManager.prototype.showTaskCompleteNotification.call({}, { title: 'Bare' });
        assert.equal(toasts.length, 1);
    } finally { mock.timers.reset(); }
});

// One objective toast per event (MS2, engine-sweep C): a kind:id toast shows once per manager.
const settle = async (fn) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m._doneToastGapMs = 0;
        await fn(m);
        await tick();
        mock.timers.tick(60000);
        return toasts.map((t) => t.message);
    } finally { mock.timers.reset(); }
};
const newAim = () => ({ aimId: 'a1', title: 'Take the server', status: 'active', tasks: [] });
const doneTask = () => ({ taskId: 't1', aimId: 'a1', title: 'Get into the tape room', status: 'completed' });

test('the same newAim raised twice shows one toast', async () => {
    const aim = newAim();
    const out = await settle((m) => { m.showAimUnlockedNotification(aim); m.showAimUnlockedNotification(aim); });
    assert.equal(out.length, 1, out.join(' | '));
});

test('the same task-complete raised twice shows one toast', async () => {
    const task = doneTask();
    const out = await settle((m) => { m.showTaskCompleteNotification(task); m.showTaskCompleteNotification(task); });
    assert.equal(out.length, 1, out.join(' | '));
});

test('a repeat raised after the first toast has been and gone is dropped', async () => {
    const task = doneTask();
    const out = await settle(async (m) => {
        m.showTaskCompleteNotification(task);
        await tick();
        mock.timers.tick(30000);
        m.showTaskCompleteNotification(task);
    });
    assert.equal(out.length, 1, out.join(' | '));
});

test('a different id of the same kind still shows', async () => {
    const out = await settle(async (m) => {
        m.showTaskCompleteNotification(doneTask());
        await tick();
        m.showTaskCompleteNotification({ ...doneTask(), taskId: 't2', title: 'Other' });
    });
    assert.equal(out.length, 2, out.join(' | '));
});

test('a toast with no id is never deduplicated', async () => {
    const out = await settle(async (m) => { m.showTaskCompleteNotification({ title: 'Same' }); await tick(); m.showTaskCompleteNotification({ title: 'Same' }); });
    assert.equal(out.length, 2, out.join(' | '));
});

test('a cut toast still replays after the pickup wave', async () => {
    const out = await settle(async (m) => {
        m.showTaskCompleteNotification(doneTask());
        await tick();
        m._cutCurrentDoneToast();
        assert.equal(m._doneToasts.replays.length, 1);
        m._flushReplaysAfterWave(null);
        m._pumpDoneToasts();
    });
    assert.equal(out.length, 2, out.join(' | '));
});

const aimGraph = () => {
    const t1 = { taskId: 't1', aimId: 'a1', title: 'First', status: 'active', type: 'manual' };
    const aim = { aimId: 'a1', title: 'Take the server', status: 'locked', tasks: [t1] };
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m._doneToastGapMs = 0;
    m.aimIndex = { a1: aim };
    m.taskIndex = { t1 };
    m.initialized = true;
    m.isStoryGated = () => false;
    m.persistUnlock = () => {};
    m._reconcileUnlocked = () => {};
    m.notifyListeners = () => {};
    return { m, aim, t1 };
};

test('revealAimForTask then unlockAim for one aim shows one New Objective', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const { m } = aimGraph();
        m.revealAimForTask(m.taskIndex.t1);
        m.unlockAim('a1');
        await tick();
        mock.timers.tick(60000);
        assert.equal(toasts.filter((t) => /New Objective/.test(t.message)).length, 1, toasts.map((t) => t.message).join(' | '));
    } finally { mock.timers.reset(); }
});

test('handleFlagTasksUpdated while the task is completing, then the local completion: one toast, one completion', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const { m, t1 } = aimGraph();
        m.aimIndex.a1.status = 'active';
        t1.status = 'completing';
        let processed = 0;
        m.processTaskCompletion = () => { processed++; };
        m.checkAimCompletion = () => {};
        m.eventDispatcher = { emit() {} };
        m.handleFlagTasksUpdated({ completedTasks: ['t1'] });
        m._completeTaskLocally(t1, 't1');
        await tick();
        mock.timers.tick(60000);
        assert.equal(toasts.filter((t) => /Task Complete|First/.test(t.message + t.title)).length, 1, toasts.map((t) => t.message).join(' | '));
        assert.equal(processed, 1, 'onComplete ran once');
    } finally { mock.timers.reset(); }
});

// R1 S2: the guard leaves the finish to the in-flight POST. When that POST is refused or throws,
// the task must still complete once, run onComplete once and show one toast.
for (const outcome of ['refused', 'rejected']) {
    test(`flag_tasks_updated during an in-flight POST that is ${outcome}: one completion, one toast`, async () => {
        toasts.length = 0;
        const { m, t1 } = aimGraph();
        m.aimIndex.a1.status = 'active';
        let processed = 0;
        m.processTaskCompletion = () => { processed++; };
        m.checkAimCompletion = () => {};
        m.eventDispatcher = { emit() {} };
        m.safeSyncOnce = async () => {};
        m.drainRetryQueue = async () => {};
        m._pruneRetryQueue = () => {};
        m.serverCompleteTask = async () => ({ success: false });
        m.serverCompleteTaskWithRetry = async () => {
            m.handleFlagTasksUpdated({ completedTasks: ['t1'] });   // the server answers the flag first
            if (outcome === 'rejected') throw new Error('network down');
            return { success: false };
        };
        const errs = mock.method(console, 'error', () => {});
        try { await m.completeTask('t1'); } finally { errs.mock.restore(); }
        await new Promise((r) => setTimeout(r, 0));
        assert.equal(t1.status, 'completed');
        assert.equal(processed, 1, 'onComplete ran once');
        assert.equal(toasts.filter((t) => /First/.test(t.message + t.title)).length, 1, toasts.map((t) => t.message).join(' | '));
    });
}

test('initialize and reset clear the claimed toasts', () => {
    const { m } = aimGraph();
    m._claimToast({ kind: 'task', id: 't1' });
    m.reset();
    assert.equal(m._claimToast({ kind: 'task', id: 't1' }), true, 'reset frees the claim');
    m.initialize([]);
    assert.equal(m._claimToast({ kind: 'task', id: 't1' }), true, 'initialize frees the claim');
});

// Only a timer with "holdToasts": true holds task and unlock toasts (MS2, m02 R4 m13).
const sounds = [];
const removed = [];
window.playUISound = (name) => sounds.push(name);
window.removeNotification = (el) => removed.push(el);
const withClock = async (fn, { running = true } = {}) => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const state = { running };
    window.scenarioTimerUI = { hasToastHoldingClock: () => state.running };
    try {
        toasts.length = 0; sounds.length = 0; removed.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        await fn(m, state);
    } finally { mock.timers.reset(); delete window.scenarioTimerUI; delete window.objectivesManager; delete window.scenarioTimerDispatcher; delete window.gameState.globalVariables.mission_failed; delete window.gameState.globalVariables.live; }
};
const task = (id, title) => ({ taskId: id, title });
const unlock = (id, title, status = 'active') => ({ taskId: id, title, status });
// the clock ends: the stub stops, and the timer UI would tell the manager on its next tick
const endClock = (m, clock, info) => { clock.running = false; m.onToastClockEnd(info); };

test('a holding clock holds task toasts; on release one shows as normal', () => withClock(async (m, clock) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    mock.timers.tick(30000);
    assert.equal(toasts.length, 0, 'held while the clock runs');
    clock.running = false;
    mock.timers.tick(1000);
    assert.equal(toasts.length, 1);
    assert.match(toasts[0].message, /One/);
    assert.equal(toasts[0].title, 'Task Complete');
}));

test('several held task toasts show as one "N updates" toast with the last text and the chime', () => withClock(async (m, clock) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    m.showTaskCompleteNotification(task('t3', 'Three'));
    await tick();
    mock.timers.tick(20000);
    assert.equal(toasts.length, 0);
    endClock(m, clock);
    mock.timers.tick(20000);
    assert.equal(toasts.length, 1, toasts.map((t) => t.message).join(' | '));
    assert.equal(toasts[0].title, '3 updates');
    assert.equal(toasts[0].type, 'success');
    assert.match(toasts[0].message, /Three/);
    assert.deepEqual(sounds, ['objective_complete']);
}));

test('a collapsed run of unlocks only is info with no chime', () => withClock(async (m, clock) => {
    m.showTaskUnlockedNotification(unlock('u1', 'U1'));
    await tick();
    m.showTaskUnlockedNotification(unlock('u2', 'U2'));
    await tick();
    mock.timers.tick(10000);
    assert.equal(toasts.length, 0);
    endClock(m, clock);
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].type, 'info');
    assert.equal(toasts[0].title, '2 updates');
    assert.deepEqual(sounds, [], 'no objective chime for unlocks');
}));

test('the collapse drops an unlock whose task moved on during the hold', () => withClock(async (m, clock) => {
    const u1 = unlock('u1', 'U1');
    const u2 = unlock('u2', 'U2');
    m.showTaskUnlockedNotification(u1);
    await tick();
    m.showTaskUnlockedNotification(u2);
    await tick();
    mock.timers.tick(10000);
    u2.status = 'completed';
    endClock(m, clock);
    assert.equal(toasts.length, 1);
    assert.match(toasts[0].message, /New Task: U1/, 'the one left shows as a lone toast, not "2 updates"');
    assert.equal(toasts[0].title, 'Objective Updated');
    mock.timers.tick(10000);
    assert.equal(toasts.length, 1, 'the stale unlock never shows');
}));

test('an unlock through the real microtask path is held and released', () => withClock(async (m, clock) => {
    m.queueTaskUnlockToast(unlock('u1', 'Unlock one'));
    await Promise.resolve();
    await Promise.resolve();
    mock.timers.tick(30000);
    assert.equal(toasts.length, 0, 'held');
    endClock(m, clock);
    assert.equal(toasts.length, 1);
    assert.match(toasts[0].message, /New Task: Unlock one/);
}));

test('an aim toast passes through while a clock runs and nothing is held', () => withClock(async (m) => {
    m.showAimUnlockedNotification({ aimId: 'a1', title: 'Take the server', status: 'active', tasks: [] });
    await tick();
    assert.equal(toasts.length, 1);
}));

test('an aim queued behind a held task ends the hold: task, then aim, clock still running', () => withClock(async (m, clock) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    mock.timers.tick(3000);
    assert.equal(toasts.length, 0, 'held');
    m.showAimUnlockedNotification({ aimId: 'a1', title: 'Take the server', status: 'active', tasks: [] });
    await tick();
    assert.equal(toasts.length, 1, 'the task shows at once, collapsed from the hold');
    assert.equal(toasts[0].title, 'Task Complete');
    mock.timers.tick(5400);
    assert.equal(toasts.length, 2);
    assert.equal(toasts[1].title, 'Mission Updated', 'the next step follows after the normal gap');
    assert.equal(clock.running, true);
}));

test('the hold ends after 60 s even if the clock never stops', () => withClock(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    mock.timers.tick(59000);
    assert.equal(toasts.length, 0);
    mock.timers.tick(2000);
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].title, '2 updates');
}));

test('a second clock holds again after the first ran into the cap', () => withClock(async (m, clock) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    mock.timers.tick(61000);
    mock.timers.tick(6000);
    assert.equal(toasts.length, 1, 'released at the cap');
    endClock(m, clock);
    clock.running = true;   // clock B starts
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    mock.timers.tick(30000);
    assert.equal(toasts.length, 1, 'clock B holds its task toast');
}));

test('a pickup task during a hold does not cut the toast on screen', () => withClock(async (m, clock) => {
    clock.running = false;
    m.showTaskCompleteNotification(task('t1', 'One'));   // on screen
    await tick();
    clock.running = true;
    m._pickupToastWave = true;
    m.showTaskCompleteNotification(task('t2', 'Two'));   // a pickup: promoted, but it would only be held
    await tick();
    m._pickupToastWave = false;
    mock.timers.tick(2000);
    assert.equal(removed.length, 0, 'not cut for a toast that is then held');
    mock.timers.tick(4000);
    assert.equal(toasts.length, 1, 'held');
    endClock(m, clock);
    assert.equal(toasts.length, 2);
}));

test('a hold clock that ran out drops the held entries the panel keeps', () => withClock(async (m, clock) => {
    m.taskIndex = { t1: { status: 'completed' } };
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    mock.timers.tick(5000);
    endClock(m, clock, { failed: true });
    mock.timers.tick(30000);
    assert.equal(toasts.length, 0);
}));

test('a hold clock that was cancelled still shows the held entries', () => withClock(async (m, clock) => {
    m.taskIndex = { t1: { status: 'completed' } };
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    mock.timers.tick(5000);
    endClock(m, clock, { failed: false });
    assert.equal(toasts.length, 1);
}));

test('mission_failed drops held entries the panel keeps; others still show', () => withClock(async (m, clock) => {
    m.taskIndex = { t1: { status: 'completed' } };
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    mock.timers.tick(5000);
    window.gameState.globalVariables.mission_failed = 'time_up';
    clock.running = false;
    mock.timers.tick(1000);
    assert.equal(toasts.length, 1);
    assert.match(toasts[0].message, /Two/);
}));

test('the hold stops polling once the mission is over', () => withClock(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    mock.timers.tick(5000);
    window.gameState.globalVariables.mission_failed = 'time_up';
    mock.timers.tick(1000);
    assert.equal(toasts.length, 1, 'shown (the panel does not keep it) and the poll is not left running');
    mock.timers.tick(30000);
    assert.equal(toasts.length, 1);
}));

test('with no clock running a task toast shows at once, as before', () => withClock(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    assert.equal(toasts.length, 1);
}, { running: false }));

// The real ScenarioTimerUI: opt-in, startOnGlobal, condition, and how a clock ends.
const withRealClock = async (timers, fn) => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const saved = globalThis.document;
    globalThis.document = {
        querySelector: () => null,
        getElementById: () => null,
        createElement: () => ({ style: {}, textContent: '', classList: { add() {}, remove() {} }, appendChild() {} }),
        body: { appendChild() {} },
    };
    let ui;
    try {
        toasts.length = 0; sounds.length = 0; removed.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        window.objectivesManager = m;
        ui = new ScenarioTimerUI(null, { timers });
        clearInterval(ui.tickInterval);
        window.scenarioTimerUI = ui;
        await fn(m, ui);
    } finally {
        mock.timers.reset();
        globalThis.document = saved;
        delete window.scenarioTimerUI; delete window.objectivesManager; delete window.scenarioTimerDispatcher;
        delete window.gameState.globalVariables.live; delete window.gameState.globalVariables.go;
    }
};
const wardClock = (extra = {}) => ({ id: 'w', label: 'WARD', delayMs: 180000, startOnGlobal: 'go', condition: 'globalVars.live', showCountdown: true, holdToasts: true, ...extra });

test('real timer UI: a long visible clock without holdToasts holds nothing', () => withRealClock(
    [{ id: 'long', label: 'ICO', delayMs: 2700000, showCountdown: true }],
    async (m) => {
        m.showTaskCompleteNotification(task('t1', 'One'));
        await tick();
        assert.equal(toasts.length, 1);
    }));

test('real timer UI: a dormant startOnGlobal holdToasts timer holds nothing until its trigger', () => withRealClock([wardClock()], async (m, ui) => {
    window.gameState.globalVariables.live = true;
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    assert.equal(toasts.length, 1, 'dormant');
    ui._timerStartTimes.set('w', Date.now());
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    mock.timers.tick(10000);
    assert.equal(toasts.length, 1, 'running: held');
}));

test('real timer UI: the condition going false releases at the next tick, not the next poll', () => withRealClock([wardClock()], async (m, ui) => {
    window.gameState.globalVariables.go = true;
    window.gameState.globalVariables.live = true;
    ui._timerStartTimes.set('w', Date.now());
    m.showTaskCompleteNotification(task('t1', 'One'));
    await tick();
    ui._tick();
    mock.timers.tick(3000);
    assert.equal(toasts.length, 0, 'held');
    window.gameState.globalVariables.live = false;   // the player reset the pump
    ui._tick();
    assert.equal(toasts.length, 1, 'released on the clock\'s own end');
}));

test('real timer UI: a clock that fires counts as a fail; a cancelled one does not', () => {
    const run = (cancelled) => withRealClock([wardClock()], async (m, ui) => {
        window.gameState.globalVariables.live = true;
        ui._timerStartTimes.set('w', Date.now());
        window.scenarioTimerDispatcher = { isDone: (id) => ui.firedTimers.has(id), _cancelledTimers: new Set(cancelled ? ['w'] : []) };
        m.taskIndex = { t1: { status: 'completed' } };
        m.showTaskCompleteNotification(task('t1', 'One'));
        await tick();
        ui._tick();
        mock.timers.tick(3000);
        ui.markFired('w');
        ui._tick();
        mock.timers.tick(10000);
        return toasts.length;
    }).then(() => toasts.length);
    return run(false).then((fired) => {
        assert.equal(fired, 0, 'fired: the held toast the panel keeps is dropped');
        return run(true);
    }).then((cancelledCount) => assert.equal(cancelledCount, 1, 'cancelled: shown'));
});
