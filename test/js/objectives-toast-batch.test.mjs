// P part B: objective toasts raised in one synchronous run show as ONE desktop toast (plan P,
// section 2 and the R3 resolution). Members wait one microtask outside episodes; completions come
// first, then New Objective, then New Task; at most four lines. Tests 20 to 33 of the plan.
// Run with: node test/js/objectives-toast-batch.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = {
    querySelector: () => null, getElementById: () => null, querySelectorAll: () => [],
    createElement: () => ({ classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {}, remove() {} }),
};
const toasts = [];
const sounds = [];
const removed = [];

const { ObjectivesManager } = await import(dataUrl(shimAim(read('systems/objectives-manager.js'))));
// The real notifications module: it puts window.chatOpen on window when it loads (tests 29 and 33
// read chat state through it, never through a stub).
const N = await import(dataUrl(read('systems/notifications.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(read('utils/overlay-open.js'))}'`)));

// The module sets its own gameAlert and removeNotification on window: put the capturing stubs back
window.gameAlert = (message, type, title, duration, options) => { toasts.push({ message, type, title, options }); return { style: {} }; };
window.playUISound = (name) => sounds.push(name);
window.removeNotification = (el) => removed.push(el);

// setImmediate is not mocked: it lets the batch microtask run between steps
const tick = () => new Promise((r) => setImmediate(r));
const P = ObjectivesManager.prototype;

const scene = async (fn) => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    toasts.length = 0; sounds.length = 0; removed.length = 0;
    try {
        await fn(new ObjectivesManager({ on() {}, emit() {} }));
    } finally {
        mock.timers.reset();
        delete window.gameScenario; delete window.objectivesPanel; delete window.scenarioTimerUI;
        delete window.MinigameFramework; delete window.objectivesManager;
        window.gameState.globalVariables = {};
    }
};

const task = (id, title, extra = {}) => ({ taskId: id, title, ...extra });
const unlockTask = (id, title) => ({ taskId: id, title, status: 'active', aimId: 'a9' });
const doneAim = (id, title) => ({ aimId: id, title, status: 'completed', tasks: [{ taskId: `${id}-t`, status: 'completed' }] });
const newAim = (id, title) => ({ aimId: id, title, status: 'active', tasks: [{ taskId: `${id}-t`, status: 'active' }] });
const shape = () => toasts.map((t) => [t.title, t.message]);

const openCall = () => {
    window.MinigameFramework = {
        currentMinigame: { _sceneType: 'phone-chat', params: {}, currentNPCId: 'handler', ui: { getCurrentView: () => 'conversation' } },
        isOpen: (s) => s === 'phone-chat',
    };
};

// 20
test('20: Task Complete, Objective Complete, New Objective and New Task in one run: one "4 updates" toast, m4 line order, one chime', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'Open the vault'));
    m.showAimCompleteNotification(doneAim('a1', 'Break in'));
    m.showAimUnlockedNotification(newAim('a2', 'Leave quietly'));
    m.queueTaskUnlockToast(unlockTask('u1', 'Wipe the logs'));
    assert.equal(toasts.length, 0, 'nothing paints inside the run');
    await tick();
    mock.timers.tick(60000);
    assert.deepEqual(shape(), [['4 updates', '✓ Open the vault\n🏆 Break in\nNew Objective: Leave quietly\nNew Task: Wipe the logs']]);
    assert.equal(toasts[0].type, 'success');
    assert.deepEqual(sounds, ['objective_complete'], 'one chime');
}));

test('20 (raised out of order): completions still first in raise order, then New Objective, then New Task', () => scene(async (m) => {
    m.queueTaskUnlockToast(unlockTask('u1', 'Wipe the logs'));
    m.showAimUnlockedNotification(newAim('a2', 'Leave quietly'));
    m.showAimCompleteNotification(doneAim('a1', 'Break in'));
    m.showTaskCompleteNotification(task('t1', 'Open the vault'));
    await tick();
    mock.timers.tick(60000);
    assert.equal(toasts.length, 1, shape().join(' | '));
    assert.equal(toasts[0].title, '4 updates');
    assert.equal(toasts[0].message, '🏆 Break in\n✓ Open the vault\nNew Objective: Leave quietly\nNew Task: Wipe the logs');
}));

// 20b
test('20b: an unlock raised before a completion in the same run gives one toast with both lines', () => scene(async (m) => {
    m.queueTaskUnlockToast(unlockTask('u1', 'Wipe the logs'));
    m.showTaskCompleteNotification(task('t1', 'Open the vault'));
    assert.equal(toasts.length, 0, 'the unlock is not flushed alone');
    await tick();
    mock.timers.tick(60000);
    assert.deepEqual(shape(), [['2 updates', '✓ Open the vault\nNew Task: Wipe the logs']]);
    assert.deepEqual(sounds, ['objective_complete']);
}));

// 21
test('21: two Task Completes in one run give the title "Task Complete" and two lines', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    mock.timers.tick(60000);
    assert.deepEqual(shape(), [['Task Complete', '✓ One\n✓ Two']]);
    assert.deepEqual(sounds, ['objective_complete']);
}));

// 22
test('22: a lone member shows exactly as before', async () => {
    await scene(async (m) => {
        m.showTaskCompleteNotification(task('t1', 'Solo'));
        await tick();
        assert.deepEqual(shape(), [['Task Complete', '✓ Solo']]);
        assert.deepEqual(sounds, ['objective_complete']);
    });
    await scene(async (m) => {
        m.queueTaskUnlockToast(unlockTask('u1', 'Solo unlock'));
        await tick();
        assert.deepEqual(shape(), [['Objective Updated', 'New Task: Solo unlock']]);
        assert.deepEqual(sounds, []);
    });
    await scene(async (m) => {
        m.showAimUnlockedNotification(newAim('a1', 'Solo aim'));
        await tick();
        assert.deepEqual(shape(), [['Mission Updated', 'New Objective: Solo aim']]);
    });
    await scene(async (m) => {
        m.showAimCompleteNotification(doneAim('a1', 'Solo aim'));
        await tick();
        assert.deepEqual(shape(), [['Objective Complete!', '🏆 Solo aim']]);
        assert.deepEqual(sounds, ['objective_complete']);
    });
});

// 23
test('23: the same raises give one toast in one run and two toasts when split across two microtasks', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    mock.timers.tick(60000);
    const inOneRun = toasts.length;
    toasts.length = 0;
    const split = new ObjectivesManager({ on() {}, emit() {} });
    split.showTaskCompleteNotification(task('t1', 'One'));
    await Promise.resolve();
    await Promise.resolve();
    split.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    mock.timers.tick(60000);
    assert.deepEqual([inOneRun, toasts.length], [1, 2], 'one run: one toast; split runs: two');
}));

// 24
test('24: more than four lines become four plus "+N more (see Objectives)", with no `whole`', () => scene(async (m) => {
    for (let i = 1; i <= 6; i++) m.showTaskCompleteNotification(task(`t${i}`, `Step ${i}`));
    await tick();
    mock.timers.tick(60000);
    assert.equal(toasts.length, 1, shape().join(' | '));
    assert.equal(toasts[0].message, '✓ Step 1\n✓ Step 2\n✓ Step 3\n✓ Step 4\n+2 more (see Objectives)');
    assert.equal(toasts[0].title, 'Task Complete');
    assert.ok(!('whole' in (toasts[0].options || {})), 'a batch stays foldable');
}));

// 25
test('25 (options): a batch toast carries no whole, verbatim, hint or keep option, so dropAgedFeedback ages its replay (the pull-back: objectives-batch-held-refresh)', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    mock.timers.tick(60000);
    assert.equal(toasts.length, 1);
    const { options, message, type, title } = toasts[0];
    for (const k of ['whole', 'verbatim', 'hint', 'keep']) assert.ok(!(k in options), `no ${k}`);
    const now = 5_000_000;
    // the pulled-back entry is [message, type, title, duration, seen, options]
    const q = [[message, type, title, 5000, true, { ...options, originAt: now - 16000 }]];
    assert.equal(N.dropAgedFeedback(q, now), 1, 'over 15 s old: dropped');
    assert.equal(q.length, 0);
    const fresh = [[message, type, title, 5000, true, { ...options, originAt: now - 10000 }]];
    assert.equal(N.dropAgedFeedback(fresh, now), 0, 'inside 15 s: kept');
}));

// 26
test('26: CA episodes and phone fold lines are not batched', async () => {
    await scene(async (m) => {
        window.gameScenario = { social: { awarenessEpisode: { id: 'ep1' } } };
        m.showTaskCompleteNotification(task('t1', 'One'));
        m.showTaskCompleteNotification(task('t2', 'Two'));
        assert.equal(toasts.length, 1, 'the first paints at once, no microtask wait');
        assert.ok(!m._toastBatch, 'no batch opened');
        mock.timers.tick(60000);
        assert.deepEqual(shape(), [['Task Complete', '✓ One'], ['Task Complete', '✓ Two']]);
    });
    await scene(async (m) => {
        const folds = [];
        window.objectivesPanel = { foldToast: (kind, text) => { folds.push([kind, text]); return true; } };
        m.showTaskCompleteNotification(task('t1', 'One'));
        m.showAimCompleteNotification(doneAim('a1', 'Aim'));
        m.showAimUnlockedNotification(newAim('a2', 'Next'));
        assert.equal(folds.length, 3, 'each folds on its own, at once');
        assert.deepEqual(toasts.map((t) => t.options?.brief), [true, true]);
        await tick();
        mock.timers.tick(60000);
        assert.equal(toasts.length, 2, 'nothing batched afterwards');
        assert.ok(!toasts.some((t) => /updates/.test(t.title)));
    });
});

// 27
test('27: a cut batch toast replays once, as one toast; _doneToastKept needs every member kept', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    assert.equal(toasts.length, 1);
    const cur = m._doneToasts.current;
    assert.equal(cur.members?.length, 2, 'the entry on screen keeps its members');
    m.taskIndex = { t1: { status: 'completed' }, t2: { status: 'active' } };
    assert.equal(m._doneToastKept(cur), false, 'one member not on the panel yet');
    m.taskIndex.t2.status = 'completed';
    assert.equal(m._doneToastKept(cur), true, 'every member kept');
    m.taskIndex.t2.status = 'active';
    m.taskIndex = { t1: { status: 'active' }, t2: { status: 'active' } };   // the panel holds neither: the whole batch replays
    m._cutCurrentDoneToast();
    assert.equal(m._doneToasts.replays.length, 1, 'one replay');
    assert.equal(removed.length, 1);
    m._flushReplaysAfterWave(null);
    m._pumpDoneToasts();
    assert.equal(toasts.length, 2, 'the replay is one toast');
    assert.equal(toasts[1].message, toasts[0].message);
    assert.equal(toasts[1].title, toasts[0].title);
    // the replay is never queued again
    m._cutCurrentDoneToast();
    assert.equal(m._doneToasts.replays.length, 0, 'one toast, one replay');
}));

test('27 (kept): a cut batch whose members are all on the panel is not replayed', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('t1', 'One'));
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    m.taskIndex = { t1: { status: 'completed' }, t2: { status: 'completed' } };
    m._cutCurrentDoneToast();
    assert.equal(m._doneToasts.replays.length, 0);
}));

// 28
test('28: two members shown inside one batch; a re-raise of either adds no toast and no second batch', () => scene(async (m) => {
    const t1 = task('t1', 'One');
    const t2 = task('t2', 'Two');
    m.showTaskCompleteNotification(t1);
    m.showTaskCompleteNotification(t1);   // repeat inside the run
    m.showTaskCompleteNotification(t2);
    await tick();
    mock.timers.tick(60000);
    assert.deepEqual(shape(), [['Task Complete', '✓ One\n✓ Two']], 'the repeat is not a third line');
    m.showTaskCompleteNotification(t1);   // later re-raises
    m.showTaskCompleteNotification(t2);
    assert.ok(!m._toastBatch, 'no second batch opened');
    await tick();
    mock.timers.tick(60000);
    assert.equal(toasts.length, 1, 'no new toast');
}));

// 29
test('29: toastDuringCall sets the option and the duringCall meta, not playerAction, and is never batched', () => scene(async (m) => {
    assert.equal(typeof window.chatOpen, 'function', 'notifications.js exposes window.chatOpen');
    assert.equal(window.chatOpen, N.chatOpen, 'the real module, not a stub');
    openCall();
    assert.equal(window.chatOpen(), true);
    const metas = [];
    const real = P.showDesktopToast;
    P.showDesktopToast = function (show, alwaysQueue, meta) { metas.push(meta); return real.call(this, show, alwaysQueue, meta); };
    try {
        m.showTaskCompleteNotification(task('t1', 'Ticked', { toastDuringCall: true }));
        m.showTaskCompleteNotification(task('t2', 'Ordinary'));
        assert.equal(toasts.length, 1, 'the flagged toast paints at once, inside the run');
        assert.equal(toasts[0].message, '✓ Ticked');
        assert.equal(toasts[0].options.toastDuringCall, true);
        assert.equal(N.showsDuringCall(toasts[0].options), true, 'the notification layer lets it paint over the call');
        const flagged = metas.find((x) => x.id === 't1');
        assert.ok(flagged, 'went through showDesktopToast on its own');
        assert.equal(flagged.duringCall, true);
        assert.notEqual(flagged.playerAction, true);
        assert.notEqual(flagged.kind, 'batch');
        await tick();
        mock.timers.tick(60000);
        assert.deepEqual(shape(), [['Task Complete', '✓ Ticked'], ['Task Complete', '✓ Ordinary']], 'the ordinary one is its own toast, not merged');
    } finally { P.showDesktopToast = real; }
}));

// 30
test('30: with a busy done queue the held entry\'s chime plays when its turn comes, not at raise (documented lag)', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('t0', 'First'));
    await tick();
    assert.deepEqual(sounds, ['objective_complete']);
    m.showTaskCompleteNotification(task('t1', 'One'));
    m.showTaskCompleteNotification(task('t2', 'Two'));
    await tick();
    assert.equal(toasts.length, 1, 'waiting behind the first');
    assert.deepEqual(sounds, ['objective_complete'], 'no chime at raise');
    mock.timers.tick(5399);
    assert.deepEqual(sounds, ['objective_complete']);
    mock.timers.tick(1);
    assert.equal(toasts.length, 2);
    assert.deepEqual(sounds, ['objective_complete', 'objective_complete'], 'chime with its turn');
}));

// 31
test('31: a #491 holdToasts clock merges a batch holding a task with another entry: "N updates" chimes, keeps every member', () => scene(async (m) => {
    const clock = { running: true };
    window.scenarioTimerUI = { hasToastHoldingClock: () => clock.running };
    m.showTaskCompleteNotification(task('a', 'Alpha'));
    m.queueTaskUnlockToast(unlockTask('u', 'Unlocked'));   // one batch: a task member and an unlock
    await tick();
    m.showTaskCompleteNotification(task('c', 'Charlie'));
    await tick();
    mock.timers.tick(20000);
    assert.equal(toasts.length, 0, 'held while the clock runs');
    clock.running = false;
    m.onToastClockEnd({});
    mock.timers.tick(1000);
    assert.equal(toasts.length, 1, shape().join(' | '));
    assert.equal(toasts[0].title, '3 updates');
    assert.equal(toasts[0].type, 'success');
    assert.equal(toasts[0].message, '✓ Alpha\n✓ Charlie\nNew Task: Unlocked', 'the merged body is the union of the members');
    assert.deepEqual(sounds, ['objective_complete'], 'hasTask: the chime plays');
    const cur = m._doneToasts.current;
    assert.equal(cur.members?.length, 3, 'the merged entry keeps all members');
    m.taskIndex = { a: { status: 'completed' }, c: { status: 'active' }, u: { status: 'active' } };
    assert.equal(m._doneToastKept(cur), false, 'one member not kept');
    m.taskIndex.c.status = 'completed';
    assert.equal(m._doneToastKept(cur), true, 'every member kept');
    m.taskIndex = { a: { status: 'active' }, c: { status: 'active' }, u: { status: 'locked' } };   // the panel holds none of them
    m._cutCurrentDoneToast();
    assert.equal(m._doneToasts.replays.length, 1, 'cut: replays once');
    assert.equal(m._doneToasts.replays[0].members?.length, 3, 'with all its members');
}));

// failedWhenGlobal: a restore that is reinfected 30 s after it was ticked
const restore = (id = 'r') => task(id, 'Restore', { status: 'completed', failedWhenGlobal: 'reinfected', titleWhenGlobal: { reinfected: 'Restore failed' } });

test('31b: a task ticked and then failed shows its failure once, after the tick, with no second chime', () => scene(async (m) => {
    m.showTaskCompleteNotification(restore());
    await tick();
    mock.timers.tick(30000);
    window.gameState.globalVariables.reinfected = true;
    m.showTaskCompleteNotification(restore());
    m.showTaskCompleteNotification(restore());
    await tick();
    mock.timers.tick(30000);
    assert.deepEqual(shape(), [['Task Complete', '✓ Restore'], ['Task Failed', '✗ Restore failed']]);
    assert.deepEqual(sounds, ['objective_complete']);
}));

test('31c: failed tasks merged by a holdToasts clock are not green and do not chime, plain or batched', async () => {
    for (const batched of [false, true]) {
        await scene(async (m) => {
            const clock = { running: true };
            window.scenarioTimerUI = { hasToastHoldingClock: () => clock.running };
            window.gameState.globalVariables.reinfected = true;
            m.showTaskCompleteNotification(restore('r1'));
            if (batched) m.queueTaskUnlockToast(unlockTask('u', 'Unlocked'));
            await tick();
            m.showTaskCompleteNotification(restore('r2'));
            await tick();
            clock.running = false;
            m.onToastClockEnd({});
            mock.timers.tick(1000);
            assert.equal(toasts.length, 1, shape().join(' | '));
            assert.match(toasts[0].title, /^[23] updates$/);
            assert.equal(toasts[0].type, 'info');
            assert.deepEqual(sounds, []);
        });
    }
});

// 32
test('32b: a batch waiting in the done queue is shown without a member that went stale (held through a call: objectives-batch-held-refresh)', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('z', 'Zero'));
    await tick();
    assert.equal(toasts.length, 1);
    const x = unlockTask('x', 'Gone by then');
    m.queueTaskUnlockToast(x);
    m.showTaskCompleteNotification(task('y1', 'Why one'));
    m.showTaskCompleteNotification(task('y2', 'Why two'));
    await tick();
    assert.equal(toasts.length, 1, 'the batch waits its turn');
    x.status = 'completed';   // X completed while the batch waited
    mock.timers.tick(5400);
    assert.equal(toasts.length, 2, shape().join(' | '));
    assert.equal(toasts[1].title, 'Task Complete');
    assert.equal(toasts[1].message, '✓ Why one\n✓ Why two', 'no "New Task: X" line');
    assert.ok(!toasts.some((t) => /Gone by then/.test(t.message)));
}));

test('32b (all stale): a batch waiting in the done queue whose members are all stale shows nothing', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('z', 'Zero'));
    await tick();
    m.showTaskCompleteNotification(task('w', 'Waiting'));   // so the unlocks queue behind it
    await tick();
    const x1 = unlockTask('x1', 'One');
    const x2 = unlockTask('x2', 'Two');
    m.queueTaskUnlockToast(x1);
    m.queueTaskUnlockToast(x2);
    await tick();
    x1.status = 'completed';
    x2.status = 'completed';
    mock.timers.tick(60000);
    assert.deepEqual(shape(), [['Task Complete', '✓ Zero'], ['Task Complete', '✓ Waiting']]);
}));

// 33
test('33: a toastDuringCall task completed during a call paints at once; the queue\'s next entry keeps its own due time', () => scene(async (m) => {
    m.showTaskCompleteNotification(task('a', 'A'));
    await tick();
    m.showTaskCompleteNotification(task('b', 'B'));
    await tick();
    m.showTaskCompleteNotification(task('c', 'C'));
    await tick();
    const q = m._doneToasts;
    assert.equal(toasts.length, 1);
    assert.equal(q.waiting.length, 2, 'two waiting entries');
    const shownAt = q.shownAt;
    const current = q.current;
    assert.equal(window.chatOpen?.(), false, 'no call yet, chatOpen from the real module');
    openCall();
    assert.equal(window.chatOpen(), true);
    m.showTaskCompleteNotification(task('d', 'D', { toastDuringCall: true }));
    assert.equal(toasts.length, 2, 'painted at once, no tick');
    assert.equal(toasts[1].message, '✓ D');
    assert.equal(q.waiting.length, 2, 'it took no queue slot');
    assert.equal(q.shownAt, shownAt, 'the 5.4 s gap was not reset');
    assert.equal(q.current, current);
    mock.timers.tick(5399);
    assert.equal(toasts.length, 2, 'B not early');
    mock.timers.tick(1);
    assert.equal(toasts.length, 3);
    assert.equal(toasts[2].message, '✓ B', 'B at its own due time');
    mock.timers.tick(5399);
    assert.equal(toasts.length, 3);
    mock.timers.tick(1);
    assert.equal(toasts[3].message, '✓ C');
}));
