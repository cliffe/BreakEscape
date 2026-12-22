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
// The close X keeps its click listener, so a test can press it; modalUp puts a dialog on the page
let modalUp = false;
const el = () => {
    const x = { style: {}, addEventListener(type, fn) { if (type === 'click') x.click = fn; }, appendChild() {} };
    return {
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, dataset: {}, x,
        set innerHTML(v) { this.html = v; },
        querySelector: (sel) => (sel === '.notification-close' ? x : { style: {}, addEventListener() {}, appendChild() {} }),
        hasAttribute: () => false, remove() {},
    };
};
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = {
    getElementById: (id) => (id === 'notification-container'
        ? { appendChild: (n) => { appended.push(n); }, querySelectorAll: () => appended, children: appended } : null),
    createElement: el, createTextNode: (text) => ({ text }),
    querySelector: (sel) => (modalUp && sel === '.game-confirm-overlay' ? {} : null),
    querySelectorAll: (sel) => (modalUp && sel === '.game-confirm-overlay' ? [{}] : []),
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
    if (modalUp) closeModal();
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

// PI1 batch glimpse (m09 "Same hand"): a batch painted after its 300 ms deferral and covered by a
// panel 313 to 414 ms after it was raised had been on screen 313 and 414 ms in the live runs, but its age
// counted from the raise, so the panel dismissed it and two updates were lost. A batch of more than one
// update covered within TOAST_MIN_READ_MS of its paint goes back into the hold and shows once more.
const twoUpdates = (m, x) => {
    if (x) m.queueTaskUnlockToast(x);
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Alpha' });
    if (!x) m.showTaskCompleteNotification({ taskId: 'b', title: 'Bravo' });
};
// The minigame framework holds recent toasts as a panel starts (minigame-manager.js)
const coverWithCall = () => { openCall(); return N.holdRecentNotifications(); };
const tickUntil = (pred, max = 5000) => { for (let t = 0; t < max && !pred(); t += 10) tick(10); };

for (const coverAt of [313, 414]) {
    test(`batch glimpse: covered by a call ${coverAt} ms after the raise, it returns once after the close`, async () => {
        twoUpdates(manager());
        await settle();
        tick(coverAt);
        assert.deepEqual(painted(), [['Task Complete', '✓ Alpha\n✓ Bravo']], 'painted after the deferral');
        assert.equal(coverWithCall(), 1, `covered at ${coverAt} ms: pulled back`);
        assert.deepEqual(painted(), []);
        tick(5000);
        closeAll();
        tick(20000);
        const shown = appended.filter((n) => n._toast?.title === 'Task Complete');
        assert.equal(shown.length, 2, 'the glimpse and one replay, no more');
        assert.equal(shown[1]._toast.seen, true, 'the replay counts as seen');
    });
}

test('batch glimpse: a batch on screen for TOAST_MIN_READ_MS or more is dismissed, not replayed', async () => {
    twoUpdates(manager());
    await settle();
    tick(N.RECENT_TOAST_MS + N.TOAST_MIN_READ_MS + 20);
    assert.equal(painted().length, 1);
    assert.equal(coverWithCall(), 0, 'read by now: not pulled back');
    assert.deepEqual(painted(), [], 'dismissed');
    tick(3000);
    closeAll();
    tick(20000);
    assert.equal(appended.length, 1, 'never painted again');
});

test('batch glimpse: a replayed batch covered again is not replayed a second time', async () => {
    twoUpdates(manager());
    await settle();
    tick(313);
    assert.equal(coverWithCall(), 1);
    tick(2000);
    closeAll();
    tickUntil(() => painted().length === 1);
    assert.deepEqual(painted(), [['Task Complete', '✓ Alpha\n✓ Bravo']], 'the replay paints');
    tick(50);
    assert.equal(coverWithCall(), 0, 'a replay is never pulled back');
    assert.deepEqual(painted(), [], 'dismissed under the second call');
    tick(2000);
    closeAll();
    tick(20000);
    assert.equal(appended.length, 2, 'the glimpse and one replay only');
});

test('batch glimpse: a single toast covered 313 ms after the raise is still dismissed (300 ms rule)', async () => {
    const m = manager();
    m.showTaskCompleteNotification({ taskId: 'a', title: 'Alpha' });
    await settle();
    tick(313);
    assert.deepEqual(painted(), [['Task Complete', '✓ Alpha']]);
    assert.equal(coverWithCall(), 0, 'a single toast is not pulled back');
    assert.deepEqual(painted(), []);
    tick(2000);
    closeAll();
    tick(20000);
    assert.equal(appended.length, 1, 'shown once only');
});

test('batch glimpse: a member gone stale while the call is open is left out of the replay', async () => {
    const x = unlockTask('x', 'Read the memo');
    twoUpdates(manager(), x);
    await settle();
    tick(313);
    assert.deepEqual(painted(), [['2 updates', '✓ Alpha\nNew Task: Read the memo']]);
    assert.equal(coverWithCall(), 1);
    tick(2000);
    x.status = 'completed';
    closeAll();
    tick(20000);
    assert.deepEqual(appended.slice(1).map((n) => [n._toast.title, n._toast.message]), [['Task Complete', '✓ Alpha']],
        'the replay is rebuilt from its live member, read as its own toast');
});

test('batch glimpse: a modal dialog (dismissStale: false) does not pull a glimpsed batch back; it stays and pauses', async () => {
    twoUpdates(manager());
    await settle();
    tick(313);
    assert.equal(N.holdRecentNotifications(Date.now(), { dismissStale: false }), 0);
    assert.equal(painted().length, 1, 'left on screen');
});

test('batch glimpse: pickRecentHoldable and pickStaleHoldable stay exact complements', () => {
    const now = 1_000_000;
    const entries = [];
    for (const type of ['info', 'success']) for (const seen of [false, true]) for (const batchCount of [null, 1, 2, 3])
        for (const raisedOff of [null, 0, 200, 400, 2000]) for (const shownOff of [0, 100, 299, 300, 1499, 1500, 3000]) {
            entries.push({ type, seen, batchCount, shownAt: now - shownOff, ...(raisedOff === null ? {} : { raisedAt: now - shownOff - raisedOff }) });
        }
    const recent = new Set(N.pickRecentHoldable(entries, now));
    const stale = new Set(N.pickStaleHoldable(entries, now));
    for (const e of entries) assert.equal(recent.has(e) !== stale.has(e), true, JSON.stringify(e));
    // single toasts keep the 300 ms rule, counted from the raise
    assert.ok(stale.has(entries.find((e) => !e.seen && e.batchCount === null && e.raisedAt === now - 100 - 200)));
    assert.ok(recent.has(entries.find((e) => !e.seen && e.batchCount === 2 && e.raisedAt === now - 100 - 200)));
});

const openModal = () => { modalUp = true; N.modalDialogOpened(); };
const closeModal = () => { modalUp = false; N.modalDialogClosed(); };
// raise a two-update batch and run to its paint
const paintBatch = async () => {
    twoUpdates(manager());
    await settle();
    tickUntil(() => painted().length === 1);
    assert.equal(painted().length, 1);
};

test('batch glimpse: a batch closed with X at 900 ms is not brought back by a panel at 1000 ms', async () => {
    await paintBatch();
    tick(900);
    appended[0].x.click();
    tick(100);   // still in the DOM, closing
    assert.equal(coverWithCall(), 0);
    tick(2000);
    closeAll();
    tick(20000);
    assert.equal(appended.length, 1, 'never painted again');
});

for (const panelOverModal of [false, true]) {
    test(`batch glimpse: 3 s under a modal is not reading time; a panel ${panelOverModal ? 'over it' : 'right after it'} brings the batch back once`, async () => {
        await paintBatch();
        tick(200);
        openModal();
        tick(1000);
        openModal();   // a repeated call must not restart the pause
        tick(2000);
        if (!panelOverModal) { closeModal(); closeModal(); }
        assert.equal(coverWithCall(), 1, 'pulled back');
        if (panelOverModal) closeModal();
        tick(5000);
        closeAll();
        tick(20000);
        assert.equal(appended.length, 2, 'the glimpse and one replay');
    });
}

test('batch glimpse: 1.6 s in clear view either side of a modal counts as read', async () => {
    await paintBatch();
    tick(200);
    openModal();
    tick(3000);
    closeModal();
    closeModal();
    tick(1400);
    assert.equal(coverWithCall(), 0);
    tick(2000);
    closeAll();
    tick(20000);
    assert.equal(appended.length, 1, 'never painted again');
});

test('batch glimpse: a repeated modal call keeps the first pause start', async () => {
    await paintBatch();
    tick(200);
    openModal();
    tick(2000);
    openModal();
    tick(2000);
    closeModal();
    tick(1000);   // 1.2 s in clear view; a restarted pause would make it 3.2 s
    assert.equal(coverWithCall(), 1, 'pulled back');
});

test('batch glimpse: the same batch raised again after a modal starts its reading time afresh', async () => {
    await paintBatch();
    tick(200);
    openModal();
    tick(3000);
    closeModal();
    twoUpdates(manager());
    await settle();
    tick(N.RECENT_TOAST_MS + 1600);   // 1.6 s from the repaint; a kept pause would hide it
    assert.equal(appended.length, 1, 'the toast on screen is reused');
    assert.equal(coverWithCall(), 0, 'read by now');
});

test('a held batch of three folds as three earlier updates', async (t) => {
    // the fold is low priority, so a long line may drop it unshown: the drop is logged with its text
    const debug = t.mock.method(console, 'debug', () => {});
    const m = manager();
    openCall();
    ['a', 'b', 'c'].forEach((id) => m.showTaskCompleteNotification({ taskId: id, title: id }));
    await settle();   // the batch is the oldest held completion, so it is the one that folds
    window.gameAlert('Kept', 'info', 'Kept', 5000, { keep: true });
    ['Four', 'Five', 'Six'].forEach((n) => window.gameAlert(n, 'success', 'Task Complete', 5000));
    tick(1000);
    closeAll();
    tick(60000);
    const texts = [...appended.map((n) => n._toast.message), ...debug.mock.calls.map((c) => c.arguments[1])];
    assert.deepEqual(texts.filter((x) => String(x).includes('earlier update')), ['+3 earlier updates (see Objectives)']);
});

test('batch glimpse: an unlock-only batch covered at 313 ms returns once', async () => {
    const m = manager();
    m.queueTaskUnlockToast(unlockTask('u1', 'One'));
    m.queueTaskUnlockToast(unlockTask('u2', 'Two'));
    await settle();
    tick(313);
    assert.deepEqual(painted(), [['Objective Updated', '2 new tasks: One, Two']]);
    assert.equal(coverWithCall(), 1);
    tick(2000);
    closeAll();
    tick(20000);
    assert.equal(appended.length, 2, 'the glimpse and one replay');
});
