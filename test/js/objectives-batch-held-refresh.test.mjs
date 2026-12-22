// P R1 fix (T1): a batch of objective updates held in notifications.js (over a call, behind Notes)
// is rebuilt from its live members just before it shows (options.refresh), so it never shows a
// member that went stale meanwhile and never repeats what a later toast says. A lone survivor reads
// exactly as that member's own toast; nothing left, no toast. The same rebuild covers a cut batch
// replay and a #491 clock merge. Plan tests 25 and 32 live here: both need the real hold.
// Real notifications.js and objectives-manager.js; fake setTimeout, setInterval and Date.
// Run with: node test/js/objectives-batch-held-refresh.test.mjs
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

mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 });
// Small steps, so timers armed inside callbacks run within the tick (see call-toast-hold.test.mjs)
const tick = (ms) => { for (let l = ms; l > 0; l -= 10) mock.timers.tick(Math.min(10, l)); };
// setImmediate is not mocked: it lets the batch microtask run
const settle = () => new Promise((r) => setImmediate(r));

const appended = [];
const el = () => ({
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, dataset: {},
    set innerHTML(v) { this.html = v; },
    querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} }),
    hasAttribute: () => false, remove() {},
});
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = {
    getElementById: (id) => (id === 'notification-container'
        ? { appendChild: (n) => { appended.push(n); }, querySelectorAll: () => appended, children: appended } : null),
    createElement: el, createTextNode: (text) => ({ text }), querySelector: () => null, querySelectorAll: () => [],
};
const N = await import(dataUrl(read('systems/notifications.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(read('utils/overlay-open.js'))}'`)));
const { ObjectivesManager } = await import(dataUrl(shimAim(read('systems/objectives-manager.js'))));

// Every gameAlert is recorded as raised, then goes through the real notifications module
const alerts = [];
window.gameAlert = (message, type, title, duration, options) => {
    alerts.push({ message, type, title, options });
    return N.showNotification(message, type, title, duration, options);
};
window.playUISound = () => {};
window.removeNotification = (node) => N.removeNotification(node);

const call = { _sceneType: 'phone-chat', params: {}, currentNPCId: 'hax', ui: { getCurrentView: () => 'conversation' } };
const openScene = (m) => { window.MinigameFramework = { currentMinigame: m, isOpen: (s) => s === m._sceneType }; };
const openCall = () => openScene(call);
const openNotes = () => openScene({ _sceneType: 'notes', params: {} });
const closeAll = () => { window.MinigameFramework = { currentMinigame: null, isOpen: () => false }; };
const painted = () => appended.filter((n) => !n._toast?.pulled).map((n) => [n._toast?.title, n._toast?.message]);

const manager = () => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.aimIndex = { a1: { aimId: 'a1', title: 'Aim', status: 'active' } };
    return m;
};
const unlockTask = (id, title) => ({ taskId: id, title, status: 'active', aimId: 'a1' });

test.beforeEach(() => { appended.length = 0; alerts.length = 0; closeAll(); });
test.afterEach(() => {
    closeAll();
    tick(20000);
    N.clearWaitingToasts();
    appended.splice(0).forEach((n) => { if (n._toast) n._toast.pulled = true; });
    delete window.scenarioTimerUI;
});

test('T1: unlock X and complete A in one run during a call, X completes later in the call: A alone, then X, no stale or repeated line', async () => {
    const m = manager();
    openCall();
    const x = unlockTask('x', 'Read the memo');
    m.queueTaskUnlockToast(x);
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Hear the call' });
    await settle();
    tick(20000);
    x.status = 'completed';
    m.showTaskCompleteNotification(x);
    await settle();
    tick(20000);
    assert.equal(painted().length, 0, 'nothing paints over the call');
    closeAll();
    tick(10000);
    assert.deepEqual(painted(), [['Task Complete', '✓ Hear the call'], ['Task Complete', '✓ Read the memo']],
        'the held batch is rebuilt at the close: its lone live member reads as a plain Task Complete');
});

test('32: a batch with "New Task: X" held through a 20 s call while X completes shows without the X line', async () => {
    const m = manager();
    openCall();
    const x = unlockTask('x', 'Gone by then');
    m.queueTaskUnlockToast(x);
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Alpha' });
    m.showTaskCompleteNotification({ taskId: 'b', title: 'Bravo' });
    await settle();
    assert.equal(alerts.length, 1, 'one batch raised');
    assert.equal(alerts[0].message, '✓ Alpha\n✓ Bravo\nNew Task: Gone by then');
    tick(20000);
    x.status = 'completed';
    closeAll();
    tick(5000);
    assert.deepEqual(painted(), [['Task Complete', '✓ Alpha\n✓ Bravo']], 'the stale New Task line is left out, the shared title follows');
});

test('32 (all stale): a batch whose members all went stale during the call shows nothing', async () => {
    const m = manager();
    openCall();
    const x1 = unlockTask('x1', 'One');
    const x2 = unlockTask('x2', 'Two');
    m.queueTaskUnlockToast(x1);
    m.queueTaskUnlockToast(x2);
    await settle();
    assert.equal(alerts.length, 1, 'one merged unlock toast raised');
    tick(20000);
    x1.status = 'completed';
    tick(1000);
    x2.status = 'completed';
    closeAll();
    tick(5000);
    assert.deepEqual(painted(), []);
});

test('32 (one of three unlocks stale): the merged unlock wording is rebuilt for the two left', async () => {
    const m = manager();
    openCall();
    const ts = [unlockTask('u1', 'One'), unlockTask('u2', 'Two'), unlockTask('u3', 'Three')];
    ts.forEach((t) => m.queueTaskUnlockToast(t));
    await settle();
    assert.equal(alerts[0].message, '3 new tasks: One, Two, Three');
    ts[1].status = 'completed';
    closeAll();
    tick(5000);
    assert.deepEqual(painted(), [['Objective Updated', '2 new tasks: One, Three']]);
});

test('a batch behind Notes: a member gone stale before Notes closes is left out', async () => {
    const m = manager();
    openNotes();
    const x = unlockTask('x', 'Read the memo');
    m.queueTaskUnlockToast(x);
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Hear the call' });
    await settle();
    tick(5000);
    x.status = 'completed';
    closeAll();
    tick(5000);
    assert.deepEqual(painted(), [['Task Complete', '✓ Hear the call']]);
});

test('25: a batch released at a call close and pulled back by Notes at once ages out after 15 s; inside 15 s it shows once', async () => {
    for (const [notesMs, shown] of [[16000, false], [10000, true]]) {
        appended.length = 0; alerts.length = 0;
        const m = manager();
        openCall();
        m.showTaskCompleteNotification({ taskId: 'a', title: 'Alpha' });
        m.showTaskCompleteNotification({ taskId: 'b', title: 'Bravo' });
        await settle();
        const opts = alerts[0].options;
        for (const k of ['whole', 'verbatim', 'hint', 'keep']) assert.ok(!(k in opts), `no ${k}`);
        tick(1000);
        closeAll();
        tick(300);   // the hold poll sees the close and paints the batch (item 0)
        assert.deepEqual(painted(), [['Task Complete', '✓ Alpha\n✓ Bravo']], 'painted at the close');
        openNotes();
        assert.equal(N.holdRecentNotifications(), 1, 'a glimpse: pulled back as Notes opens');
        assert.deepEqual(painted(), []);
        tick(notesMs);
        closeAll();
        tick(3000);
        assert.deepEqual(painted(), shown ? [['Task Complete', '✓ Alpha\n✓ Bravo']] : [],
            `Notes open ${notesMs / 1000} s: ${shown ? 'replayed once' : 'dropped, over 15 s old'}`);
        tick(20000);
        N.clearWaitingToasts();
        appended.splice(0).forEach((n) => { if (n._toast) n._toast.pulled = true; });
    }
});

test('a cut batch replay carries the same rebuild: a member gone stale is left out of the replay', async () => {
    const m = manager();
    const x = unlockTask('x', 'Read the memo');
    m.queueTaskUnlockToast(x);
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Alpha' });
    await settle();
    m.taskIndex = { a: { status: 'active' }, x: { status: 'locked' } };   // the panel holds neither
    tick(400);   // it paints first: only a painted toast is cut
    m._cutCurrentDoneToast();
    const replay = m._doneToasts.replays[0];
    assert.equal(replay.members.length, 2);
    alerts.length = 0;
    openNotes();   // the replay is held, so its text is asked again at the close
    replay.show();
    assert.equal(alerts[0].message, '✓ Alpha\nNew Task: Read the memo');
    assert.equal(typeof alerts[0].options.refresh, 'function');
    x.status = 'completed';
    closeAll();
    tick(3000);
    assert.deepEqual(painted().slice(-1), [['Task Complete', '✓ Alpha']]);
});

test('a #491 clock merge is rebuilt too; a closed aim reads "Objective Closed: <aim>" inside it', async () => {
    const m = manager();
    const clock = { running: true };
    window.scenarioTimerUI = { hasToastHoldingClock: () => clock.running };
    const x = unlockTask('x', 'Read the memo');
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Alpha' });
    m.queueTaskUnlockToast(x);
    await settle();
    m.showTaskCompleteNotification({ taskId: 'c', title: 'Charlie' });
    await settle();
    // a plain closed-aim entry in a merged run is a member whose line carries its title's prefix,
    // and alone it reads as its own toast
    const closed = m._entryAsToastMember({ kind: 'aim', id: 'z', text: 'Zulu', title: 'Objective Closed' });
    assert.equal(closed.line, 'Objective Closed: Zulu');
    assert.deepEqual(closed.meta, { text: 'Zulu', title: 'Objective Closed' });
    tick(5000);
    assert.equal(alerts.length, 0, 'held while the clock runs');
    clock.running = false;
    openNotes();   // held, so the merged toast is asked again at the close
    m.onToastClockEnd({});
    tick(1000);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].title, '3 updates');
    assert.equal(typeof alerts[0].options.refresh, 'function');
    x.status = 'completed';
    closeAll();
    tick(3000);
    assert.deepEqual(painted(), [['2 updates', '✓ Alpha\n✓ Charlie']]);
});

// The rebuild is asked again at every later moment a toast can paint, not only at the hold's release
test('a batch raised with no panel: a member gone stale in the 300 ms before the first paint is left out', async () => {
    const m = manager();
    const x = unlockTask('x', 'Read the memo');
    m.queueTaskUnlockToast(x);
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Alpha' });
    await settle();
    assert.equal(alerts[0].message, '✓ Alpha\nNew Task: Read the memo');
    assert.deepEqual(painted(), [], 'the first paint waits RECENT_TOAST_MS');
    x.status = 'completed';
    tick(N.RECENT_TOAST_MS + 10);
    assert.deepEqual(painted(), [['Task Complete', '✓ Alpha']]);
});

test('a batch stamped at a call close: a member gone stale while it waits its turn is left out', async () => {
    const m = manager();
    openCall();
    // the first earned Complete is released first; the rest keep their order behind it
    window.gameAlert('✓ First', 'success', 'Task Complete', 5000);
    window.gameAlert('Two', 'info', 'Second', 5000);
    const x = unlockTask('x', 'Read the memo');
    m.queueTaskUnlockToast(x);
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Alpha' });
    await settle();
    assert.equal(alerts.length, 3, 'the batch is raised into the hold before X completes');
    tick(1000);
    closeAll();
    tick(1000);
    assert.deepEqual(painted(), [['Task Complete', '✓ First']], 'released, spaced: the batch is still in the line');
    x.status = 'completed';
    tick(12000);
    assert.deepEqual(painted(), [['Task Complete', '✓ First'], ['Second', 'Two'], ['Task Complete', '✓ Alpha']]);
});

test('a toast stamped at a call close whose staleIf turns true while it waits its turn is dropped', () => {
    let stale = false;
    openCall();
    window.gameAlert('One', 'info', 'First', 5000);
    window.gameAlert('Two', 'info', 'Second', 5000);
    window.gameAlert('Three', 'info', 'Third', 5000, { staleIf: () => stale });
    tick(1000);
    closeAll();
    tick(1000);
    assert.deepEqual(painted(), [['First', 'One']], 'released, spaced: the third is still in the line');
    stale = true;
    tick(12000);
    assert.deepEqual(painted(), [['First', 'One'], ['Second', 'Two']]);
});
