// Objectives (S2, CA shared engine pass, R1205): in a cyber awareness episode a task that closes its
// aim in the same tick is ONE toast (one chime, one phone fold line), not "Task Complete" then
// "Objective Complete!". Completions and unlocks flush in one microtask, in the order raised.
// Every other mission (no social.awarenessEpisode) batches the toasts one run raises (P); its phone fold lines are unchanged.
// Run with: node --test test/js/objectives-complete-fold.test.mjs
// OBJ_MANAGER_SRC=<path> runs the same tests against another copy (to show they fail on main).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const src = process.env.OBJ_MANAGER_SRC || join(root, 'public/break_escape/js/systems/objectives-manager.js');
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(src, 'utf8'))));

const toasts = [];
const folds = [];
const sounds = [];
const tick = () => new Promise((r) => setImmediate(r));
const CA = { social: { awarenessEpisode: { id: 'ca_test' } }, closedToastOnSkip: true };

const task = (taskId, extra = {}) => ({ taskId, title: `Do ${taskId}`, type: 'manual', status: 'active', ...extra });

function manager({ ca = true, phone = false, aims } = {}) {
    toasts.length = 0; folds.length = 0; sounds.length = 0;
    window.gameScenario = ca ? JSON.parse(JSON.stringify(CA)) : { closedToastOnSkip: true };
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    window.gameAlert = (message, type, title, ms, opts) => toasts.push({ message, type, title, opts });
    window.playUISound = (n) => sounds.push(n);
    window.objectivesPanel = phone ? { foldToast: (title, text) => { folds.push({ title, text }); return true; } } : undefined;
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(JSON.parse(JSON.stringify(aims || [
        { aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1'), task('t2')] },
        { aimId: 'b', title: 'Aim B', status: 'locked', order: 1, unlockCondition: { aimCompleted: 'a' }, tasks: [task('t3', { status: 'locked' })] }
    ])));
    return m;
}
const server = (m, ids) => m.handleFlagTasksUpdated({ flagId: 'f', completedTasks: ids, updatedTasks: [] });

test('CA: the last task of an aim, same tick: one desktop toast and one chime', async () => {
    const m = manager({ aims: [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1'), task('t2')] }] });
    server(m, ['t1']); await tick(); toasts.length = 0; sounds.length = 0;
    server(m, ['t2']);
    assert.equal(toasts.length, 0, 'queued, not shown synchronously');
    await tick();
    const done = toasts.filter((t) => /Complete|Closed/.test(t.title));
    assert.equal(done.length, 1, JSON.stringify(toasts));
    assert.equal(done[0].title, 'Objective Complete!');
    assert.equal(done[0].message, '✓ Do t2\n🏆 Aim A');
    assert.equal(sounds.length, 1, 'one chime for the merged toast');
    assert.ok(!toasts.some((t) => t.title === 'Task Complete'));
});

test('CA phone: one fold line for task plus aim', async () => {
    const m = manager({ phone: true });
    server(m, ['t1']); await tick(); folds.length = 0; toasts.length = 0;
    server(m, ['t2']); await tick();
    const aimFolds = folds.filter((f) => f.title === 'Aim complete');
    assert.equal(aimFolds.length, 1, JSON.stringify(folds));
    assert.ok(!folds.some((f) => f.title === 'Done'), 'no separate task line');
    assert.match(aimFolds[0].text, /Do t2.*Aim A/);
    assert.equal(toasts.filter((t) => t.opts?.brief).length, 1);
});

test('CA: task and aim on separate ticks stay two toasts', async () => {
    const m = manager();
    server(m, ['t1']); await tick();
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete']);
    server(m, ['t2']); await tick();
    // t2 closes the aim in its own tick: that is the merged case. Separate ticks need the aim to close later.
    toasts.length = 0; sounds.length = 0;
    const m2 = manager({ aims: [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1')] }] });
    m2.getTask('t1').status = 'completed';
    m2.raiseToast('task', m2.getTask('t1')); await tick();
    m2.checkAimCompletion('a'); await tick();
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete', 'Objective Complete!']);
    assert.equal(sounds.length, 2);
});

test('CA: several tasks of one aim in one tick: earlier ones alone, the last folds with the aim', async () => {
    const m = manager();
    server(m, ['t1', 't2']); await tick();
    assert.deepEqual(toasts.map((t) => [t.title, t.message]), [
        ['Task Complete', '✓ Do t1'],
        ['Objective Complete!', '✓ Do t2\n🏆 Aim A'],
        ['Mission Updated', 'New Objective: Aim B'],
    ]);
    assert.equal(sounds.length, 2, 'N tasks closing an aim: N chimes, the aim adds none of its own');
});

test('CA: a skip-closed aim keeps its own "Objective Closed" toast', async () => {
    const m = manager({ aims: [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1'), task('t2')] }] });
    server(m, ['t1']); await tick(); toasts.length = 0; sounds.length = 0;
    await m.skipTask('t2'); await tick();
    assert.ok(toasts.some((t) => t.title === 'Objective Closed'), JSON.stringify(toasts));
    assert.ok(!toasts.some((t) => t.title === 'Objective Complete!'));
});

test('CA: a skip-closed aim right after a task completion is not folded into it', async () => {
    const m = manager({ aims: [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1'), task('t2')] }] });
    server(m, ['t1']);
    await m.skipTask('t2'); await tick();
    const titles = toasts.map((t) => t.title);
    assert.ok(titles.includes('Task Complete') && titles.includes('Objective Closed'), JSON.stringify(titles));
    assert.ok(!titles.includes('Objective Complete!'));
});

test('CA: an unlock raised between a completion and its aim keeps its order', async () => {
    const m = manager({ aims: [
        { aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1')] },
        { aimId: 'c', title: 'Aim C', status: 'active', order: 1, tasks: [task('u1', { status: 'locked' })] },
    ] });
    const t1 = m.getTask('t1');
    t1.status = 'completed';
    m.raiseToast('task', t1);
    m.unlockTask('u1');
    m.checkAimCompletion('a');
    await tick();
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete', 'Objective Updated', 'Objective Complete!']);
    assert.equal(sounds.length, 2);
});

test('CA: completion, the aim it closes and the aim it opens show in that order', async () => {
    const m = manager();
    server(m, ['t1']); await tick(); toasts.length = 0;
    server(m, ['t2']); await tick();
    assert.deepEqual(toasts.map((t) => t.title), ['Objective Complete!', 'Mission Updated']);
});

test('CA: unlocks raised in a row still merge into one toast', async () => {
    const m = manager({ aims: [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0,
        tasks: [task('t1'), task('o1', { status: 'locked' }), task('o2', { status: 'locked' })] }] });
    m.unlockTask('o1'); m.unlockTask('o2'); await tick();
    assert.equal(toasts.length, 1);
    assert.match(toasts[0].message, /^2 new tasks/);
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// P (R3 M2): outside episodes every objective toast waits one microtask, and the toasts one run
// raises show as one batch (completions first, then new aims, then new tasks; one chime). t1 is
// raised in its own run so the queue is busy when t2's run comes.
test('non-CA (m01-m10): a run waits behind a busy queue, then shows as one batch with one chime', async () => {
    const m = manager({ ca: false });
    m._doneToastGapMs = 5;
    server(m, ['t1']); await tick();
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete'], 't1 shows on its own');
    toasts.length = 0; sounds.length = 0;
    server(m, ['t2']);
    assert.deepEqual(toasts.map((t) => t.title), [], 'the queue is busy with t1, so t2 waits its turn');
    await wait(60);
    assert.deepEqual(toasts.map((t) => t.title), ['3 updates'], 'one toast for the run');
    assert.equal(toasts[0].message, '✓ Do t2\n🏆 Aim A\nNew Objective: Aim B', 'never the aim before its task');
    assert.equal(toasts[0].type, 'success');
    assert.equal(toasts[0].opts.completes, true);
    assert.equal(sounds.length, 1, 'one chime for the batch');
});

test('non-CA: an idle queue shows the first toast one microtask later, as before', async () => {
    const m = manager({ ca: false });
    server(m, ['t1']);
    assert.deepEqual(toasts.map((t) => t.title), [], 'waits for the rest of the run');
    await tick();
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete']);
    assert.equal(toasts[0].message, '✓ Do t1');
    assert.equal(sounds.length, 1);
});

test('non-CA: a waiting task toast keeps a later aim toast behind it, chimes as each shows', async () => {
    const m = manager({ ca: false, aims: [
        { aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1'), task('t2')] },
    ] });
    m._doneToastGapMs = 30;
    server(m, ['t1']); await tick();         // shows now, queue busy for 30 ms
    toasts.length = 0; sounds.length = 0;
    // Task and aim toasts raised in separate runs (one run would be one batch): the aim must queue behind
    m.showTaskCompleteNotification(m.taskIndex.t2); await tick();
    m.showAimCompleteNotification(m.aimIndex.a); await tick();
    assert.deepEqual(toasts.map((t) => t.title), []);
    assert.equal(sounds.length, 0, 'no chime until the toast shows');
    await wait(45);
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete'], 'the aim has not jumped the queue');
    assert.equal(sounds.length, 1);
    await wait(40);
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete', 'Objective Complete!']);
    assert.equal(sounds.length, 2);
});

test('non-CA: the last task and its aim in one run are one batch behind a busy queue', async () => {
    const m = manager({ ca: false, aims: [
        { aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1'), task('t2')] },
    ] });
    m._doneToastGapMs = 30;
    server(m, ['t1']); await tick();
    toasts.length = 0; sounds.length = 0;
    server(m, ['t2']);
    await wait(45);
    assert.deepEqual(toasts.map((t) => t.title), ['2 updates']);
    assert.equal(toasts[0].message, '✓ Do t2\n🏆 Aim A');
    assert.equal(sounds.length, 1);
    await wait(40);
    assert.equal(toasts.length, 1, 'nothing else follows');
});

test('non-CA phone: two fold lines as before', async () => {
    const m = manager({ ca: false, phone: true });
    server(m, ['t1']); folds.length = 0;
    server(m, ['t2']);
    assert.deepEqual(folds.map((f) => f.title), ['Done', 'Aim complete', 'New aim']);
});

test('the show* methods stay synchronous with a bare this', () => {
    toasts.length = 0; window.gameScenario = JSON.parse(JSON.stringify(CA)); delete window.objectivesPanel;
    window.gameAlert = (message, type, title) => toasts.push({ message, title });
    ObjectivesManager.prototype.showTaskCompleteNotification.call({}, { title: 'X' });
    ObjectivesManager.prototype.showAimCompleteNotification.call({}, { title: 'Y', tasks: [] });
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete', 'Objective Complete!']);
});

test('the queue is local: nothing is written to synced state', async () => {
    const m = manager();
    const before = JSON.stringify(window.gameState.globalVariables);
    server(m, ['t1', 't2']); await tick();
    assert.equal(JSON.stringify(window.gameState.globalVariables), before);
    assert.ok(!('toastQueue' in window.gameState));
    assert.deepEqual(m._toastQueue, []);
});

test('CA: a task toast is not folded into a different aim that closed next to it', async () => {
    const m = manager({ aims: [
        { aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1'), task('t2')] },
        { aimId: 'c', title: 'Aim C', status: 'completed', order: 1, tasks: [task('c1', { status: 'completed' })] },
    ] });
    m.getTask('t1').status = 'completed';
    m.raiseToast('task', m.getTask('t1'));
    m.raiseToast('aim', m.aimIndex.c);
    await tick();
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete', 'Objective Complete!']);
    assert.equal(toasts[1].message, '🏆 Aim C');
});

test('CA: a one-task aim that shares the task title says it once', async () => {
    const m = manager({ aims: [{ aimId: 'a', title: 'Sort it', status: 'active', order: 0, tasks: [task('t1', { title: 'Sort it' })] }] });
    server(m, ['t1']); await tick();
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].message, '🏆 Sort it');
});

test('CA phone: the fold line joins task text and aim title with " · ", exact string', async () => {
    const m = manager({ phone: true });
    server(m, ['t1']); await tick(); folds.length = 0; toasts.length = 0;
    server(m, ['t2']); await tick();
    assert.deepEqual(folds.filter((f) => f.title === 'Aim complete'), [{ title: 'Aim complete', text: 'Do t2 · Aim A' }]);
    assert.equal(toasts.find((t) => t.opts?.brief).message, '🏆 Do t2 · Aim A');
});

test('CA: a flush in the middle of a tick (unlockAim between task and aim) shows them separately, in order', async () => {
    const m = manager({ aims: [
        { aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [task('t1')] },
        { aimId: 'c', title: 'Aim C', status: 'locked', order: 1, tasks: [task('u1', { status: 'locked' })] },
    ] });
    const t1 = m.getTask('t1');
    t1.status = 'completed';
    m.raiseToast('task', t1);
    m.unlockAim('c');            // showAimUnlockedNotification flushes the queue: the task shows now, alone
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete', 'Mission Updated']);
    m.checkAimCompletion('a');
    await tick();
    assert.deepEqual(toasts.map((t) => t.title), ['Task Complete', 'Mission Updated', 'Objective Complete!']);
    assert.equal(toasts[2].message, '🏆 Aim A');
    assert.equal(sounds.length, 2, 'one chime per toast, none lost or doubled');
});

test('CA: the merged toast uses the task completionText', async () => {
    const m = manager({ aims: [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0,
        tasks: [task('t1', { completionText: 'You did the thing.' })] }] });
    server(m, ['t1']); await tick();
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].title, 'Objective Complete!');
    assert.equal(toasts[0].message, '✓ You did the thing.\n🏆 Aim A');
});

test('CA phone: the merged fold line uses the task completionText', async () => {
    const m = manager({ phone: true, aims: [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0,
        tasks: [task('t1', { completionText: 'You did the thing.' })] }] });
    server(m, ['t1']); await tick();
    assert.deepEqual(folds, [{ title: 'Aim complete', text: 'You did the thing. · Aim A' }]);
});
