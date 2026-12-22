// m06 PX leg 4: after Irina hands over the password list, the task-done toast arrived
// about 5 s later. The meet_irina completion (and the aim it opens) held the desktop
// toast queue. A pickup the player just made should not wait the full 5400 ms gap.
// Run with: bin/test-js test/js/objectives-pickup-toast-timing.test.mjs
import test, { mock } from 'node:test';
import { shimAim } from './helpers/aim-shim.mjs';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const src = readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const erb = readFileSync(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'), 'utf8');

globalThis.window = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>').window;
globalThis.document = window.document;
const N = await import(dataUrl(readFileSync(join(js, 'systems/notifications.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl('export const fullScreenPanelOpen = () => false;')}'`)));

const toasts = [];
let chimes = 0;
const innerAlert = window.gameAlert;
window.gameAlert = (message, type, title, duration, options) => {
    const el = innerAlert(message, type, title, duration, options);
    toasts.push({ message, type, title, el, at: Date.now() });
    return el;
};
window.playUISound = () => { chimes++; };

const { ObjectivesManager } = await import(dataUrl(shimAim(src)));

function shownNodes() {
    return N.shownToasts(document.getElementById('notification-container'));
}

// Real m06 titles and ids from scenario.json.erb objectives (establish_cover, access_backend_systems).
function m06Aims() {
    assert.match(erb, /"taskId": "meet_irina"/);
    assert.match(erb, /"taskId": "obtain_access_tools"/);
    assert.match(erb, /"targetItemIds": \["m06_password_dictionary", "relayed_password_dictionary"\]/);
    assert.match(erb, /"onComplete": \{ "unlockAim": "access_backend_systems" \}/);
    return [
        {
            aimId: 'establish_cover',
            title: 'Establish Cover',
            status: 'active',
            order: 0,
            tasks: [
                { taskId: 'receive_briefing', title: "Take Agent HaX's mission briefing", type: 'custom', status: 'completed' },
                { taskId: 'meet_irina', title: 'Introduce yourself to Dr. Irina Volkova on the trading floor',
                    type: 'npc_conversation', targetNPC: 'irina_volkova', status: 'active',
                    onComplete: { unlockAim: 'access_backend_systems' } },
            ],
        },
        {
            aimId: 'access_backend_systems',
            title: 'Work The Floor',
            status: 'locked',
            unlockCondition: { aimCompleted: 'establish_cover' },
            order: 1,
            tasks: [
                { taskId: 'obtain_access_tools', title: "Get Irina's password dictionary list",
                    type: 'collect_items', targetItemIds: ['m06_password_dictionary', 'relayed_password_dictionary'],
                    targetCount: 1, currentCount: 0, status: 'active', optional: true },
            ],
        },
    ];
}

function resetDom() {
    toasts.length = 0;
    chimes = 0;
    const box = document.getElementById('notification-container');
    if (box) box.replaceChildren();
    N.clearWaitingToasts();
}

function manager() {
    resetDom();
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    window.gameScenario = {};
    window.objectivesPanel = {
        content: { textContent: 'Establish Cover Introduce yourself to Dr. Irina Volkova on the trading floor Work The Floor Get Irina\'s password dictionary list' },
        foldToast: () => false,
    };
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(m06Aims());
    m.initialized = true;
    return m;
}

const tick = () => new Promise((r) => setImmediate(r));
// The read time counts from the paint, read off Date.now() when the cut is scheduled, so these
// waits move the mock clock in small steps (one big jump shows the callbacks the end of the jump).
const advance = (ms, step = 25) => { for (let t = 0; t < ms; t += step) mock.timers.tick(Math.min(step, ms - t)); };

test('notifications.js puts removeNotification on window', () => {
    assert.equal(typeof window.removeNotification, 'function');
    assert.equal(window.removeNotification, N.removeNotification);
});

test('m06 wordlist pickup: the pickup toast jumps the backlog and shows after 1.5 s', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const m = manager();
        await m.completeTask('meet_irina');
        await tick();
        assert.ok(toasts.length >= 1, 'meet_irina raises at least its task toast');
        const beforePickup = toasts.length;
        const started = Date.now();
        m.handleItemPickup({
            itemType: 'text_file',
            itemId: 'm06_password_dictionary',
            itemName: 'Password Dictionary List',
        });
        await tick();
        await tick();
        assert.equal(m.taskIndex.obtain_access_tools.status, 'completed');
        assert.equal(toasts.length, beforePickup, 'pickup toast waits: queue still busy');
        advance(1799);
        assert.equal(toasts.length, beforePickup, 'current toast still has its 1.5 s read, counted from its paint');
        advance(1);
        assert.ok(toasts.some((t) => /password dictionary list/i.test(t.message)),
            'pickup toast shows once the current toast has had 1.5 s');
        const pickup = toasts.find((t) => /password dictionary list/i.test(t.message));
        assert.ok(pickup.at - started <= 1800, 'pickup toast lands within 1.8 s of the action (1.5 s read from the paint, 0.3 s after the raise)');
        assert.ok(shownNodes().length <= N.MAX_SHOWN_TOASTS, 'cut toast left the shown count');
    } finally {
        mock.timers.reset();
    }
});

// P (R3 M2): toasts raised in one synchronous run are one batch, so the gap is tested on
// raises in separate runs, and the one-run case asserts the batch.
test('m09 burst: three task toasts in one run are one batch', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        resetDom();
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.showTaskCompleteNotification({ title: 'One' });
        m.showTaskCompleteNotification({ title: 'Two' });
        m.showTaskCompleteNotification({ title: 'Three' });
        await tick();
        assert.equal(toasts.length, 1);
        assert.equal(toasts[0].title, 'Task Complete');
        assert.equal(toasts[0].message, '✓ One\n✓ Two\n✓ Three');
        assert.equal(chimes, 1, 'one chime for the batch');
        for (let i = 0; i < 4; i++) mock.timers.tick(5400);
        assert.equal(toasts.length, 1, 'no member shows again on its own');
    } finally {
        mock.timers.reset();
    }
});

test('m09 burst: three task toasts in separate runs still keep the 5400 ms gap', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        resetDom();
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.showTaskCompleteNotification({ title: 'One' });
        await tick();
        m.showTaskCompleteNotification({ title: 'Two' });
        await tick();
        m.showTaskCompleteNotification({ title: 'Three' });
        await tick();
        assert.equal(toasts.length, 1);
        mock.timers.tick(5399);
        assert.equal(toasts.length, 1);
        mock.timers.tick(1);
        assert.equal(toasts.length, 2);
    } finally {
        mock.timers.reset();
    }
});

test('a cut toast whose id is not kept in the manager is shown again after the pickup wave', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const m = manager();
        m.showTaskCompleteNotification({ title: 'A clue the panel does not hold' });
        await tick();
        assert.equal(toasts.length, 1);
        m.handleItemPickup({
            itemType: 'text_file',
            itemId: 'm06_password_dictionary',
            itemName: 'Password Dictionary List',
        });
        await tick();
        await tick();
        advance(1800);
        const messages = toasts.map((t) => t.message);
        assert.ok(messages.some((t) => /password dictionary list/i.test(t)), 'pickup toast shown');
        for (let i = 0; i < 6; i++) mock.timers.tick(5400);
        assert.ok(toasts.filter((t) => /A clue the panel does not hold/.test(t.message)).length >= 2,
            'the cut toast is replayed because it has no kept id');
        assert.ok(shownNodes().every((el) => el._toast?.closing !== true), 'cut used the real remove path');
    } finally {
        mock.timers.reset();
    }
});

test('a cut task-done toast whose id is completed in the manager is not replayed', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const m = manager();
        await m.completeTask('meet_irina');
        await tick();
        const meetLines = toasts.filter((t) => /Introduce yourself to Dr. Irina Volkova/i.test(t.message)).length;
        assert.ok(meetLines >= 1);
        m.handleItemPickup({
            itemType: 'text_file',
            itemId: 'm06_password_dictionary',
            itemName: 'Password Dictionary List',
        });
        await tick();
        await tick();
        advance(1800);
        for (let i = 0; i < 8; i++) mock.timers.tick(5400);
        assert.equal(
            toasts.filter((t) => /Introduce yourself to Dr. Irina Volkova/i.test(t.message)).length,
            meetLines,
            'kept task-done toast is not replayed',
        );
    } finally {
        mock.timers.reset();
    }
});

// P (R3 M2): each backlog toast is raised in its own run, so they stay four queued toasts.
test('repro backlog: pickup jumps four queued toasts, no duplicate lines, no duplicate chimes', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        resetDom();
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.taskIndex = {
            task_a: { taskId: 'task_a', title: 'Task A', status: 'completed' },
            task_b: { taskId: 'task_b', title: 'Task B', status: 'completed' },
            pick: { taskId: 'pick', title: 'Pick it up', status: 'completed' },
        };
        m.aimIndex = {
            aim_one: { aimId: 'aim_one', title: 'Aim One', status: 'completed' },
            aim_two: { aimId: 'aim_two', title: 'Aim Two', status: 'active' },
        };
        m.showTaskCompleteNotification({ taskId: 'task_a', title: 'Task A' });
        await tick();
        m.showTaskCompleteNotification({ taskId: 'task_b', title: 'Task B' });
        await tick();
        m.showAimCompleteNotification({ aimId: 'aim_one', title: 'Aim One', tasks: [] });
        await tick();
        m.showAimUnlockedNotification({ aimId: 'aim_two', title: 'Aim Two', status: 'active', tasks: [] });
        await tick();
        assert.equal(toasts.length, 1, 'Task A shows, three wait');
        const started = Date.now();
        m._pickupWaveId = 1;
        m._pickupToastWave = true;
        m.showTaskCompleteNotification({ taskId: 'pick', title: 'Pick it up' });
        m._pickupToastWave = false;
        await tick();
        advance(1800);
        const pickup = toasts.find((t) => /Pick it up/.test(t.message));
        assert.ok(pickup, 'pickup toast shown');
        assert.ok(pickup.at - started <= 1800, 'pickup toast within 1.8 s of a backlog of 4');
        for (let i = 0; i < 12; i++) mock.timers.tick(5400);
        const messages = toasts.map((t) => t.message);
        assert.equal(messages.filter((t) => /Task A/.test(t)).length, 1, 'Task A once');
        assert.equal(messages.filter((t) => /Task B/.test(t)).length, 1, 'Task B once');
        assert.equal(messages.filter((t) => /Aim One/.test(t)).length, 1, 'Aim One once');
        assert.equal(messages.filter((t) => /Aim Two/.test(t)).length, 1, 'Aim Two once');
        assert.equal(messages.filter((t) => /Pick it up/.test(t)).length, 1, 'pickup once');
        // Task A, Task B, Aim One and the pickup each chime once. New Objective does not chime.
        assert.equal(chimes, 4, 'no duplicate chimes');
        const pickupAt = messages.findIndex((t) => /Pick it up/.test(t));
        const taskBAt = messages.findIndex((t) => /Task B/.test(t));
        assert.ok(pickupAt < taskBAt, 'pickup wave jumps ahead of older waiting toasts');
        assert.ok(taskBAt < messages.findIndex((t) => /Aim One/.test(t)), 'older waiting toasts keep their order');
    } finally {
        mock.timers.reset();
    }
});

// P (R3 M2): a wave's task and aim raised in one run are one batch; the cut rule is tested on
// the same wave raised over two runs.
test('a pickup wave raised in one run is one batch, and nothing cuts it', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        resetDom();
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m._pickupWaveId = 1;
        m._pickupToastWave = true;
        m.showTaskCompleteNotification({ taskId: 'pick', title: 'Pick it up' });
        m.showAimCompleteNotification({ aimId: 'aim_pick', title: 'Pickup Aim', tasks: [] });
        m._pickupToastWave = false;
        await tick();
        assert.equal(toasts.length, 1);
        assert.equal(toasts[0].title, '2 updates');
        assert.equal(toasts[0].message, '✓ Pick it up\n🏆 Pickup Aim');
        for (let i = 0; i < 4; i++) mock.timers.tick(5400);
        assert.equal(toasts.length, 1, 'not cut, not replayed');
    } finally {
        mock.timers.reset();
    }
});

test('a pickup wave does not cut its own later toast at 1.5 s', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        resetDom();
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m._pickupWaveId = 1;
        m._pickupToastWave = true;
        m.showTaskCompleteNotification({ taskId: 'pick', title: 'Pick it up' });
        await tick();
        m.showAimCompleteNotification({ aimId: 'aim_pick', title: 'Pickup Aim', tasks: [] });
        await tick();
        m._pickupToastWave = false;
        assert.equal(toasts.length, 1);
        advance(1800);
        assert.equal(toasts.length, 1, 'own aim-complete does not cut the pickup task toast');
        mock.timers.tick(3900);
        assert.equal(toasts.length, 2);
        assert.match(toasts[1].message, /Pickup Aim/);
    } finally {
        mock.timers.reset();
    }
});

test('completeTask clears a pickup mark on an early return', async () => {
    const m = manager();
    m._pickupCompleteIds = new Set(['meet_irina']);
    m.taskIndex.meet_irina.status = 'completed';
    await m.completeTask('meet_irina');
    assert.equal(m._pickupCompleteIds.has('meet_irina'), false);
});

test('two pickups 1 s apart keep each wave in order and drop nothing', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        resetDom();
        window.gameState = { globalVariables: {}, objectives: null };
        window.breakEscapeConfig = {};
        window.gameScenario = {};
        window.objectivesPanel = { foldToast: () => false };
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.initialize([
            {
                aimId: 'run_errands',
                title: 'Run Errands',
                status: 'active',
                order: 0,
                tasks: [
                    { taskId: 'pick_first', title: 'Pick up the first parcel', type: 'collect_items',
                        targetItemIds: ['parcel_one'], targetCount: 1, currentCount: 0, status: 'active' },
                    { taskId: 'pick_second', title: 'Pick up the second parcel', type: 'collect_items',
                        targetItemIds: ['parcel_two'], targetCount: 1, currentCount: 0, status: 'active' },
                    { taskId: 'still_open', title: 'Sign the ledger', type: 'manual', status: 'active' },
                ],
            },
        ]);
        m.initialized = true;
        m.taskIndex.backlog_a = { taskId: 'backlog_a', title: 'Backlog A', status: 'completed' };
        m.taskIndex.backlog_b = { taskId: 'backlog_b', title: 'Backlog B', status: 'completed' };
        m.showTaskCompleteNotification(m.taskIndex.backlog_a);
        await tick();
        m.showTaskCompleteNotification(m.taskIndex.backlog_b);
        await tick();
        assert.equal(toasts.length, 1, 'backlog toast is showing');
        m.handleItemPickup({ itemType: 'parcel', itemId: 'parcel_one', itemName: 'First Parcel' });
        await tick();
        await tick();
        mock.timers.tick(1000);
        m.handleItemPickup({ itemType: 'parcel', itemId: 'parcel_two', itemName: 'Second Parcel' });
        await tick();
        await tick();
        for (let i = 0; i < 10; i++) mock.timers.tick(5400);
        const messages = toasts.map((t) => t.message);
        const firstAt = messages.findIndex((t) => /Pick up the first parcel/.test(t));
        const secondAt = messages.findIndex((t) => /Pick up the second parcel/.test(t));
        const backlogAAt = messages.findIndex((t) => /Backlog A/.test(t));
        const backlogBAt = messages.findIndex((t) => /Backlog B/.test(t));
        assert.ok(firstAt >= 0, 'first pickup toast shown');
        assert.ok(secondAt >= 0, 'second pickup toast shown');
        assert.ok(backlogAAt >= 0, 'showing backlog toast shown');
        assert.ok(backlogBAt >= 0, 'waiting backlog toast shown');
        assert.ok(backlogAAt < firstAt, 'pickup waves jump the older toast that was showing');
        assert.ok(firstAt < secondAt, 'wave 2 waits behind wave 1');
        assert.ok(secondAt < backlogBAt, 'pickup waves jump the waiting non-pickup backlog');
        assert.equal(messages.filter((t) => /Pick up the first parcel/.test(t)).length, 1);
        assert.equal(messages.filter((t) => /Pick up the second parcel/.test(t)).length, 1);
        assert.equal(messages.filter((t) => /Backlog A/.test(t)).length, 1);
        assert.equal(messages.filter((t) => /Backlog B/.test(t)).length, 1);
        assert.equal(m.taskIndex.pick_first.status, 'completed');
        assert.equal(m.taskIndex.pick_second.status, 'completed');
    } finally {
        mock.timers.reset();
    }
});

// P (R3 M2): each raise in its own run, so the unlock is its own toast and not part of a batch.
async function queueUnlockAsCurrent(m, task) {
    m.taskIndex.hold_a = { taskId: 'hold_a', title: 'Hold A', status: 'completed' };
    m.taskIndex.hold_b = { taskId: 'hold_b', title: 'Hold B', status: 'completed' };
    m.showTaskCompleteNotification(m.taskIndex.hold_a);
    await tick();
    m.showTaskCompleteNotification(m.taskIndex.hold_b);
    await tick();
    m.showTaskUnlockedNotification(task);
    await tick();
    mock.timers.tick(5400);
    mock.timers.tick(5400);
}

test('an unlock toast cut by a pickup is shown exactly once when the task is on the panel', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const m = manager();
        m.taskIndex.find_ledger = { taskId: 'find_ledger', title: 'Find the ledger', status: 'active' };
        await queueUnlockAsCurrent(m, m.taskIndex.find_ledger);
        assert.equal(toasts.filter((t) => /Find the ledger/.test(t.message)).length, 1);
        m.handleItemPickup({
            itemType: 'text_file',
            itemId: 'm06_password_dictionary',
            itemName: 'Password Dictionary List',
        });
        await tick();
        await tick();
        advance(1800);
        for (let i = 0; i < 8; i++) mock.timers.tick(5400);
        assert.equal(
            toasts.filter((t) => /New Task: Find the ledger/.test(t.message)).length,
            1,
            'kept unlock toast is not replayed',
        );
        assert.ok(toasts.some((t) => /password dictionary list/i.test(t.message)), 'pickup toast shown');
    } finally {
        mock.timers.reset();
    }
});

test('an unlock toast cut before it was readable is replayed once', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const m = manager();
        await queueUnlockAsCurrent(m, { taskId: 'unread_unlock', title: 'A task the panel does not hold', status: 'active' });
        assert.equal(toasts.filter((t) => /A task the panel does not hold/.test(t.message)).length, 1);
        m.handleItemPickup({
            itemType: 'text_file',
            itemId: 'm06_password_dictionary',
            itemName: 'Password Dictionary List',
        });
        await tick();
        await tick();
        advance(1800);
        for (let i = 0; i < 8; i++) mock.timers.tick(5400);
        assert.equal(
            toasts.filter((t) => /A task the panel does not hold/.test(t.message)).length,
            2,
            'unread unlock is replayed once',
        );
    } finally {
        mock.timers.reset();
    }
});

// P: a cut batch replays once, and only with the members the panel does not hold. On 3840588e41
// the kept task's own toast was cut and not replayed, so its tick must not come back in the batch.
test('a cut batch replays once with only its unkept members', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const m = manager();
        m.taskIndex.done_here = { taskId: 'done_here', title: 'Finish the kept task', status: 'completed' };
        m.showTaskCompleteNotification(m.taskIndex.done_here);
        m.showTaskUnlockedNotification({ taskId: 'not_on_panel', title: 'A task the panel lacks', status: 'active' });
        await tick();
        assert.equal(toasts.length, 1);
        assert.equal(toasts[0].message, '✓ Finish the kept task\nNew Task: A task the panel lacks');
        m.handleItemPickup({
            itemType: 'text_file',
            itemId: 'm06_password_dictionary',
            itemName: 'Password Dictionary List',
        });
        await tick();
        await tick();
        mock.timers.tick(1500);
        for (let i = 0; i < 8; i++) mock.timers.tick(5400);
        const messages = toasts.map((t) => t.message);
        assert.equal(messages.filter((t) => /Finish the kept task/.test(t)).length, 1, 'kept tick not replayed');
        const replays = toasts.filter((t) => /A task the panel lacks/.test(t.message));
        assert.equal(replays.length, 2, 'the unkept member is replayed once');
        assert.equal(replays[1].message, 'New Task: A task the panel lacks');
        assert.equal(replays[1].title, 'Objective Updated', 'a lone survivor shows as its own toast');
        assert.ok(messages.indexOf(replays[1].message, 1) > messages.findIndex((t) => /password dictionary list/i.test(t)),
            'the replay follows the pickup wave');
    } finally {
        mock.timers.reset();
    }
});
