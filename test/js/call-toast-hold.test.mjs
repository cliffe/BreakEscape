// Toast plan P (reverses m09 F10): while a chat is open (chatOpen: a person-chat, a phone call or
// thread, or a child screen returning to one) info, success and objective toasts wait, and a
// phone line flush is a no-op. When the chat closes they show spaced: the earned Complete first,
// with immediate, the rest TOAST_STAGGER_MS apart through the waiting line (notBefore stamps).
// A task with "toastDuringCall": true still paints over a call or thread.
// Fake timers (setTimeout, setInterval, Date) for the whole file, so paint times are exact.
// Run with: node test/js/call-toast-hold.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

const START = 1_000_000;
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: START });
// Node 22.11 (the merge bot) keeps running a mocked interval that clears itself in its own callback, as
// the hold poll does, so a dead poll released later holds early. A cleared interval stays cleared here.
const mockSetInterval = globalThis.setInterval;
const mockClearInterval = globalThis.clearInterval;
const cleared = new WeakSet();
globalThis.setInterval = (fn, ms, ...args) => {
    const handle = mockSetInterval(() => { if (!cleared.has(handle)) fn(...args); }, ms);
    return handle;
};
globalThis.clearInterval = (handle) => {
    if (handle && typeof handle === 'object') cleared.add(handle);
    mockClearInterval(handle);
};
// node's mock tick(ms) moves Date.now() to the end of the tick before it runs anything, so a timer
// armed inside a callback is due after the tick and never fires in it (a spaced release arms the
// next toast from the one before). Step TICK_STEP_MS at a time so those run and paint times are
// exact to a step. bigTick is one late jump, as a tab throttled in the background gives.
const TICK_STEP_MS = 10;
const tick = (ms) => {
    for (let left = ms; left > 0; left -= TICK_STEP_MS) mock.timers.tick(Math.min(TICK_STEP_MS, left));
};
const bigTick = (ms) => mock.timers.tick(ms);

function stubDom() {
    const appended = [];
    const el = () => ({
        classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {},
        set innerHTML(v) { this.html = v; },
        querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} }),
        hasAttribute: () => false, remove() {}
    });
    globalThis.document = {
        getElementById: (id) => (id === 'notification-container' ? {
            appendChild: (n) => { n.paintedAt = Date.now(); appended.push(n); },
            querySelectorAll: () => appended,
            children: appended
        } : null),
        createElement: el, createTextNode: (text) => ({ text }),
        querySelector: () => null, querySelectorAll: () => []
    };
    return appended;
}

function loadNotifications() {
    const overlaySrc = read('utils/overlay-open.js');
    const notifSrc = read('systems/notifications.js')
        .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
        .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
        .split("'../utils/overlay-open.js'").join(`'${dataUrl(overlaySrc)}'`);
    return import(dataUrl(notifSrc));
}

globalThis.window = {};
const T = await loadNotifications();
const talkBusy = await import(dataUrl(read('systems/talk-busy.js')));
const titles = (appended) => appended.map((n) => n._toast?.title || n._toast?.message);

function open(sceneType, extra = {}) {
    const m = { _sceneType: sceneType, params: {}, ...extra };
    window.MinigameFramework = { currentMinigame: m, isOpen: (s) => s === sceneType };
    return m;
}
function closeAll() {
    window.MinigameFramework = { currentMinigame: null, isOpen: () => false };
}
const phoneList = () => ({ currentNPCId: null, ui: { getCurrentView: () => 'contact-list' } });
const phoneThread = (id = 'handler') => ({ currentNPCId: id, ui: { getCurrentView: () => 'conversation' } });
const phoneCall = (id = 'hax') => ({ currentNPCId: id, ui: { getCurrentView: () => 'conversation', isCallMode: true } });
// The thread opens from the list: what openConversation does (currentNPCId first, then the hold)
function openThreadFromList(m, id = 'handler') {
    Object.assign(m, phoneThread(id));
    return T.holdRecentNotifications();
}
function backToList(m) { Object.assign(m, phoneList()); }

test.afterEach(() => {
    closeAll();
    T.clearExpectedPanel();
    tick(600);
    T.clearWaitingToasts();
    tick(600);
});

// ---- chatOpen ----

test('1. chatOpen is true for a person-chat, a call, a thread and a child returning to either', () => {
    open('person-chat');
    assert.equal(T.chatOpen(), true, 'person-chat');
    open('phone-chat', phoneCall());
    assert.equal(T.chatOpen(), true, 'call');
    open('phone-chat', phoneThread());
    assert.equal(T.chatOpen(), true, 'thread');
    open('notes', { params: { returnTo: { sceneType: 'person-chat' } } });
    assert.equal(T.chatOpen(), true, 'child of a person-chat');
    open('notes', { params: { returnTo: { sceneType: 'phone-chat' } } });
    assert.equal(T.chatOpen(), true, 'child of a phone-chat');
});

test('2. chatOpen is false for the list, an ending minigame, notes, other minigames and none', () => {
    open('phone-chat', phoneList());
    assert.equal(T.chatOpen(), false, 'contact list');
    open('person-chat', { _ending: true });
    assert.equal(T.chatOpen(), false, 'ending person-chat');
    open('phone-chat', { ...phoneThread(), _ending: true });
    assert.equal(T.chatOpen(), false, 'ending phone');
    open('notes');
    assert.equal(T.chatOpen(), false, 'notes');
    open('pin');
    assert.equal(T.chatOpen(), false, 'another minigame');
    closeAll();
    assert.equal(T.chatOpen(), false, 'none');
});

test('3. chatOpen matches playerIsTalking for person-chat and its child; false where notes makes playerIsTalking true', () => {
    const rows = [
        { name: 'person-chat', scene: 'person-chat', extra: {}, chat: true, talking: true },
        { name: 'child of person-chat', scene: 'notes', extra: { params: { returnTo: { sceneType: 'person-chat' } } }, chat: true, talking: true },
        { name: 'notes', scene: 'notes', extra: {}, chat: false, talking: true },
        { name: 'child of notes', scene: 'pin', extra: { params: { returnTo: { sceneType: 'notes' } } }, chat: false, talking: true },
    ];
    for (const r of rows) {
        open(r.scene, r.extra);
        assert.equal(T.chatOpen(), r.chat, `${r.name}: chatOpen`);
        assert.equal(talkBusy.playerIsTalking(), r.talking, `${r.name}: playerIsTalking`);
    }
});

// ---- held during a call or thread ----

test('4. a Task Complete raised during a call stays held through flushHeldNotifications', () => {
    const appended = stubDom();
    open('phone-chat', phoneCall());
    assert.equal(T.showNotification('✓ Match the hand', 'success', 'Task Complete', 0), null);
    assert.equal(T.flushHeldNotifications(), 0);
    tick(1000);
    assert.equal(appended.length, 0);
});

test('5. a Task Complete raised in a thread stays held through flushHeldNotifications', () => {
    const appended = stubDom();
    open('phone-chat', phoneThread());
    assert.equal(T.showNotification('✓ Reply to HaX', 'success', 'Task Complete', 0), null);
    assert.equal(T.flushHeldNotifications(), 0);
    tick(1000);
    assert.equal(appended.length, 0);
});

test('6. an objective-type toast is held during a call', () => {
    const appended = stubDom();
    open('phone-chat', phoneCall());
    assert.equal(T.showNotification('New Objective: Pull the uplink', 'objective', '', 0), null);
    T.flushHeldNotifications();
    assert.equal(appended.length, 0);
});

test('7. toasts still paint over the contact list (guard)', () => {
    const appended = stubDom();
    open('phone-chat', phoneList());
    assert.notEqual(T.showNotification('Picked up keycard', 'info', 'Item', 0), null);
    tick(T.RECENT_TOAST_MS + 10);
    assert.deepEqual(titles(appended), ['Item']);
});

// ---- spaced close ----

test('8. three held, close: item 0 within 0.6 s, item 1 at about 1.5 s, item 2 at about 3 s', () => {
    const appended = stubDom();
    const m = open('phone-chat', phoneCall());
    T.showNotification('one', 'info', 'A', 0);
    T.showNotification('two', 'info', 'B', 0);
    T.showNotification('three', 'info', 'C', 0);
    tick(1000);
    assert.equal(appended.length, 0);
    m._ending = true;
    closeAll();
    const closedAt = Date.now();
    tick(5000);
    assert.deepEqual(titles(appended), ['A', 'B', 'C']);
    const at = appended.map((n) => n.paintedAt - closedAt);
    assert.ok(at[0] <= 600, `item 0 at ${at[0]} ms`);
    const poll = 300;
    assert.ok(Math.abs(at[1] - at[0] - T.TOAST_STAGGER_MS) <= poll, `item 1 ${at[1] - at[0]} ms after item 0`);
    assert.ok(Math.abs(at[2] - at[0] - 2 * T.TOAST_STAGGER_MS) <= poll, `item 2 ${at[2] - at[0]} ms after item 0`);
});

test('8 (m3). a stamped entry never re-enters the waiting line as a fresh entry', () => {
    const appended = stubDom();
    open('person-chat');
    T.showNotification('one', 'info', 'A', 5000);
    T.showNotification('two', 'info', 'B', 5000);
    T.showNotification('three', 'info', 'C', 5000);
    closeAll();
    tick(350);
    assert.equal(T.waitingToastCount(), 2, 'two stamped behind item 0');
    tick(T.TOAST_STAGGER_MS);
    assert.equal(T.waitingToastCount(), 1, 'item 1 left the line at its stamp, not re-queued');
    tick(T.TOAST_STAGGER_MS);
    assert.equal(T.waitingToastCount(), 0);
    assert.deepEqual(titles(appended), ['A', 'B', 'C'], 'each once');
});

test('8c. a background-tab stall past both stamps loses nothing: each shows once, in order, and the line empties', () => {
    const appended = stubDom();
    open('person-chat');
    T.showNotification('one', 'info', 'A', 0);
    T.showNotification('two', 'info', 'B', 0);
    T.showNotification('three', 'info', 'C', 0);
    closeAll();
    tick(400);
    assert.deepEqual(titles(appended), ['A']);
    assert.equal(T.waitingToastCount(), 2, 'B and C stamped');
    bigTick(10000);
    tick(T.TOAST_STAGGER_MS);
    assert.deepEqual(titles(appended), ['A', 'B', 'C']);
    assert.equal(T.waitingToastCount(), 0);
});

test('8d. stamped toasts on a full screen are not blocked for good, and an ordinary toast that joins behind them still shows', () => {
    const appended = stubDom();
    open('person-chat');
    T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 3000);
    T.showNotification('one', 'info', 'B', 3000);
    T.showNotification('two', 'info', 'C', 3000);
    closeAll();
    T.showNotification('x', 'info', 'X', 6000);
    T.showNotification('y', 'info', 'Y', 6000);
    tick(1000);
    assert.equal(T.shownToasts(document.getElementById('notification-container')).length, 2, 'the screen is full');
    assert.deepEqual(titles(appended), ['Task Complete', 'X']);
    assert.equal(T.waitingToastCount(), 3, 'Y, B and C wait');
    T.showNotification('later', 'info', 'D', 3000);
    tick(T.RECENT_TOAST_MS + 10);
    assert.equal(T.waitingToastCount(), 4, 'D joins behind the stamped ones');
    tick(20000);
    const order = titles(appended);
    assert.deepEqual(order.filter((t) => ['B', 'C', 'D'].includes(t)), ['B', 'C', 'D'], 'all shown, each once, D last');
    assert.equal(order.filter((t) => t === 'Y').length, 1, 'Y once');
    assert.equal(T.waitingToastCount(), 0);
});

test('8e. a warning or an error raised while stamped toasts wait shows at once', () => {
    const appended = stubDom();
    open('person-chat');
    T.showNotification('one', 'info', 'A', 0);
    T.showNotification('two', 'info', 'B', 0);
    T.showNotification('three', 'info', 'C', 0);
    closeAll();
    tick(400);
    assert.equal(T.waitingToastCount(), 2);
    T.showNotification('Careful', 'warning', 'Warning', 0);
    T.showNotification('Could not open it.', 'error', 'Error', 0);
    assert.deepEqual(titles(appended), ['A', 'Warning', 'Error'], 'not behind B and C');
    assert.equal(T.waitingToastCount(), 2, 'B and C keep their places');
    tick(2 * T.TOAST_STAGGER_MS);
    assert.deepEqual(titles(appended), ['A', 'Warning', 'Error', 'B', 'C']);
});

test('9. Updated, Updated, Complete held, then close: the Complete renders first, alone, with immediate', () => {
    const appended = stubDom();
    open('person-chat');
    T.showNotification('Mission updated', 'info', 'Mission Updated', 0);
    T.showNotification('Objective updated', 'info', 'Objective Updated', 0);
    T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 0);
    closeAll();
    tick(350);
    assert.deepEqual(titles(appended), ['Task Complete']);
    assert.equal(appended[0]._toast.immediate, true);
    tick(3500);
    assert.deepEqual(titles(appended), ['Task Complete', 'Mission Updated', 'Objective Updated']);
    assert.equal(appended[1]._toast.immediate, false, 'only item 0 gets immediate');
});

test('9b. Updated, then a "2 updates" batch carrying completes: true, close: the batch renders first with immediate', () => {
    const appended = stubDom();
    open('phone-chat', phoneCall());
    T.showNotification('Objective updated', 'info', 'Objective Updated', 0);
    T.showNotification('✓ compare the handwriting\n🏆 Find The Restricted Series', 'success', '2 updates', 0, { completes: true });
    closeAll();
    tick(350);
    assert.deepEqual(titles(appended), ['2 updates']);
    assert.equal(appended[0]._toast.immediate, true);
});

test('10. a spaced run started on the list stops, and holds in order, when a thread opens; shown spaced after that close', () => {
    const appended = stubDom();
    const m = open('phone-chat', phoneThread());
    T.showNotification('✓ Reply to HaX', 'success', 'Task Complete', 0);
    T.showNotification('one', 'info', 'B', 0);
    T.showNotification('two', 'info', 'C', 0);
    backToList(m);
    tick(350);
    assert.deepEqual(titles(appended), ['Task Complete'], 'item 0 on the list');
    tick(500);
    openThreadFromList(m, 'netherton');
    tick(T.TOAST_STAGGER_MS * 3);
    assert.deepEqual(titles(appended), ['Task Complete'], 'nothing paints over the thread');
    assert.equal(T.waitingToastCount(), 0, 'the stamped ones went into the hold');
    backToList(m);
    const closedAt = Date.now();
    tick(T.TOAST_STAGGER_MS * 3);
    assert.deepEqual(titles(appended), ['Task Complete', 'B', 'C'], 'in order, each once');
    assert.ok(appended[1].paintedAt - closedAt <= 600);
    assert.ok(Math.abs(appended[2].paintedAt - appended[1].paintedAt - T.TOAST_STAGGER_MS) <= 300, 're-spaced from that close');
});

test('11. a panel opening mid-run moves the rest back to the hold in order, stamps cleared; re-spaced from its close', () => {
    const appended = stubDom();
    open('person-chat');
    T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 0);
    T.showNotification('one', 'info', 'B', 0);
    T.showNotification('two', 'info', 'C', 0);
    closeAll();
    tick(350);
    assert.deepEqual(titles(appended), ['Task Complete']);
    open('pin');
    tick(T.TOAST_STAGGER_MS * 4);
    assert.deepEqual(titles(appended), ['Task Complete'], 'held behind the panel');
    assert.equal(T.waitingToastCount(), 0);
    tick(2000);
    closeAll();
    const closedAt = Date.now();
    tick(T.TOAST_STAGGER_MS * 3);
    assert.deepEqual(titles(appended), ['Task Complete', 'B', 'C']);
    const b = appended[1].paintedAt - closedAt;
    const c = appended[2].paintedAt - closedAt;
    assert.ok(b <= 600, `B at ${b} ms after the close`);
    assert.ok(Math.abs(c - b - T.TOAST_STAGGER_MS) <= 300, `C ${c - b} ms after B`);
});

test('12. a flush that runs while the phone is _ending releases spaced', () => {
    const appended = stubDom();
    const m = open('phone-chat', phoneCall());
    T.showNotification('one', 'info', 'A', 0);
    T.showNotification('two', 'info', 'B', 0);
    m._ending = true;
    assert.equal(T.flushHeldNotifications(), 2);
    assert.deepEqual(titles(appended), ['A'], 'item 0 at once');
    tick(T.TOAST_STAGGER_MS + 50);
    assert.deepEqual(titles(appended), ['A', 'B'], 'item 1 a stagger later');
});

// ---- toastDuringCall ----

test('13. toastDuringCall paints at once over a call and a thread, and a Notepad child does not pull it back', () => {
    let appended = stubDom();
    open('phone-chat', phoneCall());
    assert.notEqual(T.showNotification('✓ Match the hand', 'success', 'Task Complete', 0, { toastDuringCall: true }), null);
    assert.deepEqual(titles(appended), ['Task Complete'], 'painted with no deferral');
    assert.equal(T.showsDuringCall({ toastDuringCall: true }), true);
    open('notes', { params: { returnTo: { sceneType: 'phone-chat' } } });
    assert.equal(T.holdRecentNotifications(), 0, 'not pulled back');
    assert.equal(appended[0]._toast.pulled, undefined);
    appended = stubDom();
    open('phone-chat', phoneThread());
    assert.notEqual(T.showNotification('✓ Reply', 'success', 'Task Complete', 0, { toastDuringCall: true }), null);
    assert.equal(appended.length, 1, 'thread too');
});

test('14. toastDuringCall is still held over a person-chat, another minigame and a modal dialog (guard)', () => {
    const appended = stubDom();
    open('person-chat');
    assert.equal(T.showNotification('a', 'success', 'Task Complete', 0, { toastDuringCall: true }), null, 'person-chat');
    open('pin');
    assert.equal(T.showNotification('b', 'success', 'Task Complete', 0, { toastDuringCall: true }), null, 'pin');
    open('phone-chat', phoneCall());
    document.querySelector = (sel) => (sel === '.game-confirm-overlay' ? {} : null);
    assert.equal(T.showNotification('c', 'success', 'Task Complete', 0, { toastDuringCall: true }), null, 'modal over the call');
    document.querySelector = () => null;
    assert.equal(appended.length, 0);
});

test('15. warnings and errors show at once during a call (guard)', () => {
    const appended = stubDom();
    open('phone-chat', phoneCall());
    T.showNotification('Careful', 'warning', 'Warning', 0);
    T.showNotification('Could not take the note.', 'error', 'Item Not Received', 0);
    assert.deepEqual(titles(appended), ['Warning', 'Item Not Received']);
});

test('16. a verbatim and an action toast are held through a call and shown after (F: the line flush used to show them over the call)', () => {
    const appended = stubDom();
    const action = { label: 'Open', onPress() {} };
    open('phone-chat', phoneCall());
    assert.equal(T.showNotification('pa55 w0rd', 'info', 'Overheard', 0, { verbatim: true }), null);
    assert.equal(T.showNotification('Jake posted', 'info', 'New post', 0, { action }), null);
    T.flushHeldNotifications();
    assert.equal(appended.length, 0);
    closeAll();
    tick(T.TOAST_STAGGER_MS * 2 + 400);
    assert.deepEqual(titles(appended), ['Overheard', 'New post']);
    assert.equal(appended[1]._toast.action, action);
});

// ---- replay age ----

test('17. a replay pulled back at call open survives a 16 s call with no flush, and shows at the close', () => {
    const appended = stubDom();
    T.showNotification('filler one', 'info', 'Filler', 60000);
    T.showNotification('filler two', 'info', 'Filler', 60000);
    T.showNotification('Talk to Sorensen', 'info', 'New Task', 60000);
    tick(T.RECENT_TOAST_MS + 10);
    assert.deepEqual(titles(appended), ['Filler', 'Filler']);
    appended.slice().forEach((n) => T.removeNotification(n));
    for (let i = 0; i < 40 && !appended.some((n) => n._toast?.title === 'New Task'); i++) tick(50);
    const task = appended.find((n) => n._toast?.title === 'New Task');
    assert.ok(task, 'painted from the waiting line');
    tick(50);
    open('phone-chat', phoneCall());
    assert.equal(T.holdRecentNotifications(), 1, 'pulled back as the call opens');
    tick(16000);
    closeAll();
    tick(T.TOAST_STAGGER_MS * 2);
    assert.equal(appended.filter((n) => n._toast?.title === 'New Task' && !n._toast.pulled).length, 1, 'shown at the close');
});

test('17b. a replay released at a close, re-held when a thread opens from the list, 16 s more, then close: it still shows', () => {
    const appended = stubDom();
    const m = open('phone-chat', phoneCall());
    T.showNotification('✓ Match the hand', 'success', 'Task Complete', 0);
    T.asReplay(Date.now(), () => T.showNotification('Talk to Sorensen', 'info', 'New Task', 0));
    tick(16000);
    backToList(m);
    tick(350);
    assert.deepEqual(titles(appended), ['Task Complete'], 'the replay is item 1, stamped');
    openThreadFromList(m);
    assert.equal(appended[0]._toast.pulled, true, 'the Task Complete glimpse is pulled back too (M1)');
    tick(16000);
    assert.deepEqual(titles(appended), ['Task Complete'], 'held over the thread');
    backToList(m);
    tick(600 + T.TOAST_STAGGER_MS);
    const shown = appended.filter((n) => !n._toast.pulled);
    assert.deepEqual(titles(shown), ['Task Complete', 'New Task'], 'its age restarted at each close; the Complete replays first');
});

test('18. a replay held behind notes, or another panel, for 20 s is dropped at release (guard)', () => {
    for (const scene of ['notes', 'pin']) {
        const appended = stubDom();
        open(scene);
        T.asReplay(Date.now(), () => T.showNotification('Talk to Sorensen', 'info', 'New Task', 0));
        tick(20000);
        closeAll();
        tick(T.TOAST_STAGGER_MS * 2);
        assert.equal(appended.length, 0, `${scene}: dropped`);
    }
});

test('18b. a replay released at a call close and held again behind notes keeps its age: dropped 15 s after that close, shown inside it', () => {
    for (const [notesMs, shown] of [[20000, false], [10000, true]]) {
        const appended = stubDom();
        open('phone-chat', phoneCall());
        T.showNotification('✓ Match the hand', 'success', 'Task Complete', 0);
        T.asReplay(Date.now(), () => T.showNotification('Talk to Sorensen', 'info', 'New Task', 0));
        tick(16000);
        closeAll();
        tick(350);
        assert.deepEqual(titles(appended), ['Task Complete'], 'the replay is item 1, stamped');
        open('notes');   // before the stamp: the replay goes back into the hold
        T.holdRecentNotifications();
        tick(notesMs);
        closeAll();
        tick(T.TOAST_STAGGER_MS * 2 + 400);
        const replays = appended.filter((n) => n._toast?.title === 'New Task' && !n._toast.pulled);
        assert.equal(replays.length, shown ? 1 : 0, `notes ${notesMs / 1000} s: ${shown ? 'shown once' : 'dropped'}`);
        T.clearWaitingToasts();
    }
});

// ---- phone-chat opens a thread from the list ----

test('19. a thread opened from the list calls holdRecentNotifications before it shows the thread', async () => {
    const src = read('minigames/phone-chat/phone-chat-minigame.js');
    const start = src.indexOf('async openConversation(npcId) {');
    const stop = src.indexOf('this.ui.showConversation(npcId);', start);
    assert.ok(start > 0 && stop > start);
    const body = src.slice(src.indexOf('{', start) + 1, stop);
    assert.match(body, /const fromList = this\.ui\?\.getCurrentView\?\.\(\) === 'contact-list'/);
    assert.match(body, /this\.currentNPCId = npcId;\s*if \(fromList\) window\.holdRecentNotifications\?\.\(\)/);
    const calls = [];
    const win = { holdRecentNotifications: () => calls.push('hold') };
    const make = new Function('window', 'PhoneChatHistory', 'PhoneChatConversation',
        `return async function (npcId) {${body} this.ui.showConversation(npcId); };`);
    const run = make(win, function () {}, function () {});
    const stub = (view) => ({
        _resetSkip() {}, gameState: { isActive: true },
        npcManager: { getNPC: (id) => ({ id, displayName: id }) },
        ui: { getCurrentView: () => view, showConversation: () => calls.push('show') }
    });
    const quiet = console.log;
    console.log = () => {};
    try {
        await run.call(stub('contact-list'), 'hax');
        assert.deepEqual(calls, ['hold', 'show'], 'from the list: hold, then the thread');
        calls.length = 0;
        await run.call(stub('conversation'), 'hax');
        assert.deepEqual(calls, ['show'], 'not from the list: no hold');
    } finally {
        console.log = quiet;
    }
});
