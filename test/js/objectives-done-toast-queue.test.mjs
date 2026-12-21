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

test('three tasks done together: one toast now, the rest one gap apart, in order', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.showTaskCompleteNotification({ title: 'One' });
        m.showTaskCompleteNotification({ title: 'Two' });
        m.showTaskCompleteNotification({ title: 'Three' });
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
        assert.equal(toasts.length, 4);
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
const settle = (fn) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m._doneToastGapMs = 0;
        fn(m);
        mock.timers.tick(60000);
        return toasts.map((t) => t.message);
    } finally { mock.timers.reset(); }
};
const newAim = () => ({ aimId: 'a1', title: 'Take the server', status: 'active', tasks: [] });
const doneTask = () => ({ taskId: 't1', aimId: 'a1', title: 'Get into the tape room', status: 'completed' });

test('the same newAim raised twice shows one toast', () => {
    const aim = newAim();
    const out = settle((m) => { m.showAimUnlockedNotification(aim); m.showAimUnlockedNotification(aim); });
    assert.equal(out.length, 1, out.join(' | '));
});

test('the same task-complete raised twice shows one toast', () => {
    const task = doneTask();
    const out = settle((m) => { m.showTaskCompleteNotification(task); m.showTaskCompleteNotification(task); });
    assert.equal(out.length, 1, out.join(' | '));
});

test('a repeat raised after the first toast has been and gone is dropped', () => {
    const task = doneTask();
    const out = settle((m) => {
        m.showTaskCompleteNotification(task);
        mock.timers.tick(30000);
        m.showTaskCompleteNotification(task);
    });
    assert.equal(out.length, 1, out.join(' | '));
});

test('a different id of the same kind still shows', () => {
    const out = settle((m) => {
        m.showTaskCompleteNotification(doneTask());
        m.showTaskCompleteNotification({ ...doneTask(), taskId: 't2', title: 'Other' });
    });
    assert.equal(out.length, 2, out.join(' | '));
});

test('a toast with no id is never deduplicated', () => {
    const out = settle((m) => { m.showTaskCompleteNotification({ title: 'Same' }); m.showTaskCompleteNotification({ title: 'Same' }); });
    assert.equal(out.length, 2, out.join(' | '));
});

test('a cut toast still replays after the pickup wave', () => {
    const out = settle((m) => {
        m.showTaskCompleteNotification(doneTask());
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

test('revealAimForTask then unlockAim for one aim shows one New Objective', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const { m } = aimGraph();
        m.revealAimForTask(m.taskIndex.t1);
        m.unlockAim('a1');
        mock.timers.tick(60000);
        assert.equal(toasts.filter((t) => /New Objective/.test(t.message)).length, 1, toasts.map((t) => t.message).join(' | '));
    } finally { mock.timers.reset(); }
});

test('handleFlagTasksUpdated while the task is completing, then the local completion: one toast, one completion', () => {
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

// A running scenario clock holds task and unlock toasts (MS2, m02 R4 m13).
const withClock = (fn, { running = true } = {}) => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const state = { running };
    window.scenarioTimerUI = { hasRunningClock: () => state.running };
    try {
        toasts.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        fn(m, state);
    } finally { mock.timers.reset(); delete window.scenarioTimerUI; delete window.gameState.globalVariables.mission_failed; }
};
const task = (id, title) => ({ taskId: id, title });

test('a running clock holds task toasts; on release one shows as normal', () => withClock((m, clock) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    mock.timers.tick(30000);
    assert.equal(toasts.length, 0, 'held while the clock runs');
    clock.running = false;
    mock.timers.tick(1000);
    assert.equal(toasts.length, 1);
    assert.match(toasts[0].message, /One/);
    assert.equal(toasts[0].title, 'Task Complete');
}));

test('several held toasts show as one "N updates" toast with the last text', () => withClock((m, clock) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    m.showTaskCompleteNotification(task('t2', 'Two'));
    m.showTaskCompleteNotification(task('t3', 'Three'));
    mock.timers.tick(20000);
    assert.equal(toasts.length, 0);
    clock.running = false;
    mock.timers.tick(1000);
    mock.timers.tick(20000);
    assert.equal(toasts.length, 1, toasts.map((t) => t.message).join(' | '));
    assert.equal(toasts[0].title, '3 updates');
    assert.match(toasts[0].message, /Three/);
}));

test('an aim toast passes through while a clock runs', () => withClock((m) => {
    m.showAimUnlockedNotification({ aimId: 'a1', title: 'Take the server', status: 'active', tasks: [] });
    assert.equal(toasts.length, 1);
}));

test('an urgent task toast passes through while a clock runs', () => withClock((m) => {
    m.showDesktopToast(() => { toasts.push({ message: 'urgent', title: 'x' }); return {}; }, true,
        { kind: 'task', id: 'u1', text: 'urgent', urgent: true });
    assert.equal(toasts.length, 1);
}));

test('a failed mission drops held entries the panel keeps', () => withClock((m, clock) => {
    m.taskIndex = { t1: { status: 'completed' } };
    m.showTaskCompleteNotification(task('t1', 'One'));
    mock.timers.tick(5000);
    window.gameState.globalVariables.mission_failed = 'time_up';
    clock.running = false;
    mock.timers.tick(30000);
    assert.equal(toasts.length, 0);
}));

test('a failed mission still shows a held entry the panel does not keep', () => withClock((m, clock) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    window.gameState.globalVariables.mission_failed = 'time_up';
    clock.running = false;
    mock.timers.tick(1000);
    assert.equal(toasts.length, 1);
}));

test('the hold ends after 60 s even if the clock never stops', () => withClock((m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    m.showTaskCompleteNotification(task('t2', 'Two'));
    mock.timers.tick(59000);
    assert.equal(toasts.length, 0);
    mock.timers.tick(2000);
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].title, '2 updates');
}));

test('with no clock running a task toast shows at once, as before', () => withClock((m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    assert.equal(toasts.length, 1);
}, { running: false }));
