// Objectives: unlocks raised in the same tick show ONE toast ("3 new optional tasks"); one
// unlock still shows today's toast exactly; unlocks apart in time stay separate. Only the toast
// is batched: status, persistence and listeners are untouched.
// Run with: node test/js/objectives-unlock-toast-batch.test.mjs
// OBJ_MANAGER_SRC=<path> runs the same tests against another copy of objectives-manager.js
// (used to show the new tests fail on the pre-change code).
import test from 'node:test';
import { shimAim } from './helpers/aim-shim.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const toasts = [];
window.gameAlert = (message, type, title) => { toasts.push({ message, type, title }); };

const src = process.env.OBJ_MANAGER_SRC || join(root, 'public/break_escape/js/systems/objectives-manager.js');
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(src, 'utf8'))));

const tick = () => new Promise((r) => setImmediate(r));
const macrotask = () => new Promise((r) => setTimeout(r, 0));
const unlockToasts = () => toasts.filter((t) => t.title === 'Objective Updated');

function manager(aims) {
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    window.objectivesPanel = undefined;
    toasts.length = 0;
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(JSON.parse(JSON.stringify(aims)));
    return m;
}

const t = (taskId, extra = {}) => ({ taskId, title: `Title ${taskId}`, type: 'manual', status: 'locked', ...extra });
const aims = () => [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [
    t('first', { status: 'active' }),
    t('o1', { optional: true }), t('o2', { optional: true }), t('o3', { optional: true }),
    t('o4', { optional: true }), t('c1')] }];

test('one unlock gives exactly the usual toast', async () => {
    const m = manager(aims());
    m.unlockTask('o1');
    await tick();
    assert.deepEqual(toasts, [{ message: 'New Task: Title o1', type: 'info', title: 'Objective Updated' }]);
    assert.equal(m.taskIndex.o1.status, 'active');
});

test('three optional unlocks in one tick give one merged toast', async () => {
    const m = manager(aims());
    m.unlockTask('o1'); m.unlockTask('o2'); m.unlockTask('o3');
    assert.equal(m.taskIndex.o3.status, 'active', 'the unlock itself is immediate');
    await tick();
    assert.deepEqual(toasts, [{ message: '3 new optional tasks: Title o1, Title o2, Title o3', type: 'info', title: 'Objective Updated' }]);
});

test('a long list is capped at three names', async () => {
    const m = manager(aims());
    ['o1', 'o2', 'o3', 'o4'].forEach((id) => m.unlockTask(id));
    await tick();
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].message, '4 new optional tasks: Title o1, Title o2, Title o3 and 1 more');
});

test('a title ending in a full stop loses it before a comma or "and N more", never "., "', async () => {
    const dotted = (n) => [{ aimId: 'a', title: 'Aim A', status: 'active', order: 0, tasks: [
        t('first', { status: 'active' }),
        ...Array.from({ length: n }, (_, i) => t(`o${i + 1}`, { optional: true, title: `Task ${i + 1}. Ruth credits it.` }))] }];
    let m = manager(dotted(2));
    m.unlockTask('o1'); m.unlockTask('o2');
    await tick();
    assert.equal(toasts[0].message, '2 new optional tasks: Task 1. Ruth credits it, Task 2. Ruth credits it.');
    m = manager(dotted(4));
    ['o1', 'o2', 'o3', 'o4'].forEach((id) => m.unlockTask(id));
    await tick();
    assert.equal(toasts[0].message, '4 new optional tasks: Task 1. Ruth credits it, Task 2. Ruth credits it, Task 3. Ruth credits it and 1 more');
    assert.doesNotMatch(toasts[0].message, /\.,/);
});

test('a mix of optional and core says "N new tasks"', async () => {
    const m = manager(aims());
    m.unlockTask('o1'); m.unlockTask('c1');
    await tick();
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].message, '2 new tasks: Title o1, Title c1');
});

test('unlocks in separate ticks stay separate', async () => {
    const m = manager(aims());
    m.unlockTask('o1');
    await macrotask();
    m.unlockTask('o2');
    await tick();
    assert.deepEqual(toasts.map((x) => x.message), ['New Task: Title o1', 'New Task: Title o2']);
});

test('a repeat unlock of an active task adds nothing', async () => {
    const m = manager(aims());
    m.unlockTask('o1'); m.unlockTask('o1');
    await tick();
    assert.deepEqual(toasts.map((x) => x.message), ['New Task: Title o1']);
});

test('on a phone the merged unlock pulses the pill once and raises no toast', async () => {
    const m = manager(aims());
    const folds = [];
    window.objectivesPanel = { foldToast: (title, message) => { folds.push([title, message]); return true; } };
    m.unlockTask('o1'); m.unlockTask('o2');
    await tick();
    assert.equal(toasts.length, 0);
    assert.deepEqual(folds, [['New tasks', '2 new optional tasks']]);
});

// P (R3 M2, m4): unlocks and a completion raised in one run are one batch, the completion first.
test('unlocks and a task completing in the same run are one batch, completion first', async () => {
    const m = manager(aims());
    m.unlockTask('o1'); m.unlockTask('o2');
    m.showTaskCompleteNotification({ title: 'Done one' });
    await tick();
    assert.deepEqual(toasts, [{ message: '✓ Done one\nNew Task: Title o1\nNew Task: Title o2', type: 'success', title: '3 updates' }]);
});

test('toast order is kept: a task completing in a later run shows after the unlocks', async () => {
    const m = manager(aims());
    m.unlockTask('o1'); m.unlockTask('o2');
    await tick();
    m.showTaskCompleteNotification({ title: 'Done one' });
    await tick();
    assert.equal(toasts.length, 2);
    assert.match(toasts[0].message, /^2 new optional tasks/);
    assert.match(toasts[1].message, /Done one/);
});

test('phone: a single unlock makes one foldToast call as before the batch and no toast', async () => {
    const m = manager(aims());
    const folds = [];
    window.objectivesPanel = { foldToast: (...args) => { folds.push(args); return true; } };
    m.unlockTask('o1');
    await tick();
    assert.deepEqual(folds, [['New task', 'Title o1']]);
    assert.equal(toasts.length, 0);
});

test('phone: mixed optional and core unlocks make one foldToast with the "N new tasks" headline', async () => {
    const m = manager(aims());
    const folds = [];
    window.objectivesPanel = { foldToast: (...args) => { folds.push(args); return true; } };
    m.unlockTask('o1'); m.unlockTask('c1');
    await tick();
    assert.deepEqual(folds, [['New tasks', '2 new tasks']]);
    assert.equal(toasts.length, 0);
});

// P (m4): one batch, new aims before new tasks. The aim is active: a batch member's own staleIf
// (aim not active) drops it at paint (F5), as notifications.js already dropped a stale lone toast.
test('an unlock and an aim unlocked in the same run are one batch, the new aim first', async () => {
    const m = manager(aims());
    m.unlockTask('o1');
    m.showAimUnlockedNotification({ aimId: 'b', title: 'Aim B', status: 'active', tasks: [] });
    await tick();
    assert.deepEqual(toasts, [{ message: 'New Objective: Aim B\nNew Task: Title o1', type: 'info', title: '2 updates' }]);
});

test('an unlock and an aim completing in the same run are one batch, the completion first', async () => {
    const m = manager(aims());
    m.unlockTask('o1');
    m.showAimCompleteNotification({ title: 'Aim B' });
    await tick();
    assert.deepEqual(toasts, [{ message: '🏆 Aim B\nNew Task: Title o1', type: 'success', title: '2 updates' }]);
});

// ---- real scenarios, rendered by the validator's ERB path ----
const render = (rel) => {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(render_erb_to_json(${JSON.stringify(join(root, rel))}))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    if (r.status !== 0) return null;
    return JSON.parse(r.stdout.trim().split('\n').pop());
};
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

test('m01 real objectives: one onComplete unlock shows the single usual toast', { skip }, async () => {
    const sc = render('scenarios/m01_first_contact/scenario.json.erb');
    assert.ok(sc, 'm01 rendered');
    const m = manager(sc.objectives);
    const target = Object.values(m.taskIndex).find((tk) => tk.status === 'locked'
        && JSON.stringify(sc.objectives).includes(`"unlockTask":"${tk.taskId}"`));
    assert.ok(target, 'a locked task that an onComplete unlocks');
    const aim = m.aimIndex[target.aimId];
    const aimWasHidden = aim.status === 'locked';
    m.unlockTask(target.taskId);
    await tick();
    // A task in a still-hidden aim also reveals that aim. P (m4): both are raised in one run, so they
    // show as one batch, the new aim first; a task in a visible aim is the single usual toast.
    if (aimWasHidden) {
        assert.deepEqual(toasts, [{ message: `New Objective: ${aim.title}\nNew Task: ${target.title}`, type: 'info', title: '2 updates' }]);
    } else {
        assert.deepEqual(unlockToasts(), [{ message: `New Task: ${target.title}`, type: 'info', title: 'Objective Updated' }]);
        assert.ok(toasts.every((x) => x.title === 'Objective Updated'));
    }
});

test('lab_physical_pentest: several unlocks in one mapping give one toast', { skip }, async () => {
    const sc = render('scenarios/lab_physical_pentest/scenario.json.erb');
    assert.ok(sc, 'lab rendered');
    const objectives = JSON.parse(JSON.stringify(sc.objectives));
    // The lab's optional tasks may not be locked on this branch: lock a few for the fixture
    const lockedIds = [];
    for (const aim of objectives) for (const tk of aim.tasks) {
        if (tk.optional === true && lockedIds.length < 4) { tk.status = 'locked'; lockedIds.push(tk.taskId); }
    }
    assert.equal(lockedIds.length, 4);
    const m = manager(objectives);
    const mapping = { unlockTask: lockedIds };   // what an eventMapping hands the manager
    mapping.unlockTask.forEach((id) => m.unlockTask(id));
    await tick();
    assert.equal(unlockToasts().length, 1);
    assert.match(unlockToasts()[0].message, /^4 new optional tasks: /);
    assert.match(unlockToasts()[0].message, / and 1 more$/);
    assert.doesNotMatch(unlockToasts()[0].message, /Optional:/, 'the "Optional: " prefix is dropped from the list');
});
