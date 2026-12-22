// Hold HUD toasts while a chat is open (chatOpen: a person-chat, a phone call or thread), then
// show them spaced when it closes: the earned Complete first, the rest TOAST_STAGGER_MS apart.
// A line flush must not dump "Note Added" over the open person-chat (m02 Sarah Kim,
// #give_item:notes:kim_statement), nor a Task Complete over a call (toast plan P, reversing m09 F10).
// Run with: bin/test-js test/js/chat-toast-hold.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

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
            appendChild: (n) => appended.push(n),
            querySelectorAll: () => appended.filter((n) => n.parentNode !== null || true),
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
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// info/success toasts defer their first paint by RECENT_TOAST_MS
const paint = () => wait(T.RECENT_TOAST_MS + 30);
const titles = (appended) => appended.map((n) => n._toast?.title || n._toast?.message);

function openChat(sceneType = 'person-chat', extra = {}) {
    window.MinigameFramework = {
        currentMinigame: { _sceneType: sceneType, params: {}, ...extra },
        isOpen: (s) => s === sceneType
    };
}

function closeChat() {
    window.MinigameFramework = { currentMinigame: null, isOpen: () => false };
}

test.afterEach(async () => {
    closeChat();
    T.clearExpectedPanel?.();
    await wait(450);
    // a spaced release leaves stamped toasts in the waiting line: none may leak into the next test
    T.clearWaitingToasts();
});
// One stagger of a spaced release, plus the hold poll
const stagger = () => wait(T.TOAST_STAGGER_MS + 350);

// The phone open on its contact list (no thread showing) is not a conversation: toasts show there
// (EH proof m1, 21 Dec: held toasts waited until the whole phone closed after a call ended).
const phoneList = () => ({ currentNPCId: null, ui: { getCurrentView: () => 'contact-list' } });
const phoneThread = (id = 'handler') => ({ currentNPCId: id, ui: { getCurrentView: () => 'conversation' } });

// Since the first-paint deferral, "shows" means it paints after the usual 300 ms, not held for the phone
test('phone list: a toast raised while the phone shows its contact list shows, not held', async () => {
    const appended = stubDom();
    openChat('phone-chat', phoneList());
    assert.notEqual(T.showNotification('Picked up keycard', 'info', 'Item', 0), null);
    await paint();
    assert.deepEqual(titles(appended), ['Item']);
});

test('phone list: toasts held during a phone thread show once the player goes back to the contact list, phone still open', async () => {
    const appended = stubDom();
    openChat('phone-chat', phoneThread());
    assert.equal(T.showNotification('Oduya and Wrona have both left the bar.', 'info', 'Handler', 0, { hint: true }), null);
    assert.equal(T.showNotification('Jake Brooks posted on Friendface', 'info', 'New post', 0, { verbatim: true, untilClose: true }), null);
    await wait(450);
    assert.equal(appended.length, 0, 'still held while the thread is open');
    const m = window.MinigameFramework.currentMinigame;
    Object.assign(m, phoneList());
    await wait(450);
    assert.deepEqual(titles(appended), ['Handler'], 'released on the contact list, spaced: the first now');
    await stagger();
    assert.deepEqual(titles(appended), ['Handler', 'New post'], 'the second a stagger later');
});

test('phone list: a CyberChef popup open over the list still holds toasts until it closes', async () => {
    const appended = stubDom();
    const popup = { style: { display: 'block' } };
    const base = document.getElementById;
    document.getElementById = (id) => (id === 'laptop-popup' ? popup : base(id));
    openChat('phone-chat', { currentNPCId: null, ui: { getCurrentView: () => 'contact-list' } });
    T.showNotification('Note added', 'info', 'Notes', 0);
    assert.equal(appended.length, 0, 'held while the popup covers the screen');
    popup.style.display = 'none';
    await wait(450);
    assert.equal(appended.length, 1, 'shown once the popup closes, phone still on its list');
});

test('phone list: the open-time hold, before init() builds the UI, does not pull back for a phone that will open on its list', async () => {
    const appended = stubDom();
    T.showNotification('Picked up keycard', 'info', 'Item', 0);
    openChat('phone-chat', { currentNPCId: null, ui: null, gameState: { isActive: false } });
    assert.equal(T.holdRecentNotifications(), 0);
    await wait(450);
    assert.equal(appended.length, 1, 'shown once, no replay');
});

test('phone list: a phone opened straight on a thread still pulls back a recent toast before start() runs', () => {
    const appended = stubDom();
    T.showNotification('Picked up keycard', 'info', 'Item', 0);
    // before start(): no UI yet, but the minigame already names the contact (code review R1 N3)
    openChat('phone-chat', { currentNPCId: 'handler', ui: null, gameState: { isActive: false } });
    assert.equal(T.holdRecentNotifications(Date.now(), { dismissStale: false }), 1);
    assert.equal(T.showNotification('Picked up badge', 'info', 'Item', 0), null, 'and holds new ones');
});

// Since the first-paint deferral a toast "just shown" is one still inside its 300 ms deferral: the dialog
// opening then takes it into the hold unpainted. Once painted it is older than the glimpse window, so it
// is not pulled back (it counts its age from raisedAt).
test('phone list: once the list is built, a confirm dialog opening over it still pulls back a toast just shown (code review R1 m1)', async () => {
    const appended = stubDom();
    openChat('phone-chat', phoneList());
    T.showNotification('Picked up keycard', 'info', 'Item', 0);
    assert.equal(T.holdRecentNotifications(Date.now(), { dismissStale: false }), 1);
    assert.equal(appended.length, 0, 'not painted over the dialog');
    await wait(450);
    assert.equal(appended.length, 1, 'then shown once, not twice');
});

test('phone list: a confirm dialog over the list holds new toasts until it closes', async () => {
    const appended = stubDom();
    let overlay = true;
    document.querySelector = (sel) => (sel === '.game-confirm-overlay' && overlay ? {} : null);
    openChat('phone-chat', phoneList());
    T.showNotification('Note added', 'info', 'Notes', 0);
    assert.equal(appended.length, 0, 'held under the dialog');
    overlay = false;
    await wait(450);
    assert.equal(appended.length, 1, 'shown once the dialog closes');
});

test('phone list: an ended ringer call (no contact, thread still showing "Call ended") holds toasts', () => {
    const appended = stubDom();
    openChat('phone-chat', { currentNPCId: null, ui: { getCurrentView: () => 'conversation' } });
    T.showNotification('Task complete', 'success', 'Task', 0);
    assert.equal(appended.length, 0);
});

test('phone list: a closing phone (_ending), even one not yet started, is never the list: the hold pulls back as before', () => {
    stubDom();
    T.showNotification('Picked up keycard', 'info', 'Item', 0);
    openChat('phone-chat', { currentNPCId: null, ui: null, gameState: { isActive: false }, _ending: true });
    assert.equal(T.holdRecentNotifications(Date.now(), { dismissStale: false }), 1);
});

test('notes return reopens the phone on its thread, not the list then the thread (code review R1 m2)', () => {
    const src = read('minigames/phone-chat/phone-chat-minigame.js');
    const fn = src.slice(src.indexOf('export function returnToPhoneAfterNotes'));
    assert.match(fn, /params\.npcId = phoneState\.returnToNPC/);
    assert.doesNotMatch(fn, /params\.onInit\s*=/, 'no delayed openConversation callback');
    assert.match(fn, /delete params\.onInit/, 'the first open\'s onInit is not re-run');
});

test('queued while talking: note, item, task and objective toasts stay off the open person-chat', () => {
    const appended = stubDom();
    openChat('person-chat');
    assert.equal(T.showNotification('Added "Kim statement" to your notes.', 'info', 'Note Added', 0), null);
    assert.equal(T.showNotification('Picked up keycard', 'info', '', 0), null);
    assert.equal(T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 0), null);
    assert.equal(T.showNotification('New Objective: Access IT', 'objective', '', 0), null);
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'line flush does not paint over the person-chat');
    assert.equal(T.conversationHoldsToasts(), true);
});

test('released spaced on close: the earned Complete first, the rest in order a stagger apart', async () => {
    const appended = stubDom();
    openChat('person-chat');
    T.showNotification('Added "Kim statement" to your notes.', 'info', 'Note Added', 0);
    T.showNotification('Picked up keycard', 'info', 'Item', 0);
    T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 0);
    closeChat();
    await wait(450);
    assert.deepEqual(titles(appended), ['Task Complete'], 'item 0 now');
    assert.equal(T.waitingToastCount(), 2, 'the other two wait their stamps');
    await stagger();
    assert.deepEqual(titles(appended), ['Task Complete', 'Note Added']);
    await stagger();
    assert.deepEqual(titles(appended), ['Task Complete', 'Note Added', 'Item']);
});

test('nothing held when not talking', async () => {
    const appended = stubDom();
    closeChat();
    T.showNotification('Added "Memo" to your notes.', 'info', 'Note Added', 0);
    await paint();
    assert.equal(appended.length, 1, 'shows (after the deferred first paint), not held');
    assert.equal(T.conversationHoldsToasts(), false);
});

test('phone-chat line flush leaves a held Task Complete held until the call closes', async () => {
    const appended = stubDom();
    openChat('phone-chat');
    assert.equal(T.chatOpen(), true, 'a call is a chat');
    assert.equal(T.showNotification('✓ Match the hand', 'success', 'Task Complete', 0), null);
    T.showNotification('Could not take the note.', 'error', 'Item Not Received', 0);
    assert.equal(appended.length, 1, 'the error shows at once; the completion is held');
    assert.equal(appended[0]._toast.type, 'error');
    assert.equal(T.flushHeldNotifications(), 0);
    assert.equal(appended.length, 1, 'the line flush paints nothing over the call');
    closeChat();
    await wait(450);
    assert.equal(appended.length, 2, 'shown once the call closes');
    assert.equal(appended[1]._toast.title, 'Task Complete');
});

test('person-chat holds a Task Complete through a line flush, then shows it on close', async () => {
    const appended = stubDom();
    openChat('person-chat');
    assert.equal(T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 0), null);
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'flush is a no-op while person-chat is open');
    closeChat();
    await wait(450);
    assert.equal(appended.length, 1, 'the toast is shown once the chat has closed');
    assert.equal(appended[0]._toast.title, 'Task Complete');
});

test('chat UI toasts and overChat feedback are left alone', () => {
    const personUi = read('minigames/person-chat/person-chat-ui.js');
    const phoneUi = read('minigames/phone-chat/phone-chat-ui.js');
    assert.match(personUi, /showNotification\(message, type = 'info', duration = 2000\)/);
    assert.match(phoneUi, /phone-notification/);
    const appended = stubDom();
    openChat('person-chat');
    window.pendingConversationReturn = true;
    const shown = T.showNotification('Card copied', 'success', 'Card copied', 0, { overChat: true });
    assert.ok(shown, 'RFID overChat still shows over the chat');
    window.pendingConversationReturn = undefined;
    assert.equal(appended.length, 1);
});

test('no loss or duplicate when person-chats open back to back', async () => {
    const appended = stubDom();
    openChat('person-chat');
    T.showNotification('first', 'info', 'Note Added', 0);
    T.showNotification('second', 'success', 'Task Complete', 0);
    // Close then open the next person-chat at once, as a handover does
    closeChat();
    openChat('person-chat');
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'still held while the next person-chat is open');
    closeChat();
    await wait(450);
    assert.deepEqual(titles(appended), ['Task Complete'], 'spaced release: the Complete first');
    await stagger();
    assert.deepEqual(titles(appended), ['Task Complete', 'Note Added']);
    assert.equal(appended.length, 2, 'each toast once');
});

test('person-chat close then a phone call: the call\'s line flush is a no-op, all shown spaced after the call', async () => {
    const appended = stubDom();
    openChat('person-chat');
    T.showNotification('first', 'info', 'Note Added', 0);
    T.showNotification('second', 'success', 'Task Complete', 0);
    closeChat();
    openChat('phone-chat');
    assert.equal(T.flushHeldNotifications(), 0);
    assert.equal(appended.length, 0, 'nothing over the call');
    closeChat();
    await wait(450);
    assert.deepEqual(titles(appended), ['Task Complete']);
    await stagger();
    assert.deepEqual(titles(appended), ['Task Complete', 'Note Added']);
});

test('a minigame start during a hold does not drop the queue', async () => {
    const appended = stubDom();
    openChat('person-chat');
    T.showNotification('held gift', 'info', 'Note Added', 0);
    window.MinigameFramework = {
        currentMinigame: { _sceneType: 'backup-recovery', params: {} },
        isOpen: (s) => s === 'backup-recovery'
    };
    T.holdRecentNotifications(Date.now(), { dismissStale: false });
    assert.equal(appended.length, 0, 'still held behind the new minigame');
    closeChat();
    await wait(450);
    assert.equal(appended.length, 1);
    assert.equal(appended[0]._toast.title, 'Note Added');
});

test('a game reload drops the in-memory queue; the reward is already in state so the toast is not needed', async () => {
    stubDom();
    openChat('person-chat');
    T.showNotification('Added "Kim statement" to your notes.', 'info', 'Note Added', 0);
    assert.equal(T.toastsAreHeld(), true);
    // A reload loads a fresh module: the hold queue is not persisted. A distinct
    // data: URL is required; the same source would reuse the cached module.
    const overlaySrc = read('utils/overlay-open.js');
    const notifSrc = read('systems/notifications.js')
        .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
        .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
        .split("'../utils/overlay-open.js'").join(`'${dataUrl(overlaySrc)}'`) + '\n// reload\n';
    const reloaded = await import(dataUrl(notifSrc));
    closeChat();
    assert.equal(reloaded.toastsAreHeld(), false, 'fresh page has an empty hold');
    const src = read('systems/npc-game-bridge.js');
    assert.match(src, /_receiveNote\(item\)/, 'give_item notes land in the notepad before the toast');
});

test('objective type is held while a chat (person-chat, call or thread) is open, not over other minigames', () => {
    const appended = stubDom();
    closeChat();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'pin' }, isOpen: () => true };
    const shown = T.showNotification('New Objective: elsewhere', 'objective', '', 0);
    assert.ok(shown, 'no conversation: objective toast still shows over another minigame');
    assert.equal(appended.length, 1);
    const fresh = stubDom();
    openChat('phone-chat');
    assert.equal(T.showNotification('New Objective: on a call', 'objective', '', 0), null, 'phone call: held');
    assert.equal(fresh.length, 0);
});

test('person-chat close lets a Complete toast skip the waiting line', async () => {
    const appended = stubDom();
    openChat('person-chat');
    T.showNotification('Mission updated', 'info', 'Mission Updated', 5000);
    T.showNotification('Objective updated', 'info', 'Objective Updated', 5000);
    T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 5000);
    closeChat();
    await wait(450);
    const complete = appended.find((n) => n._toast?.title === 'Task Complete');
    assert.ok(complete, 'Task Complete is shown on close');
    assert.equal(complete._toast.immediate, true, 'Complete skips the waiting line');
    assert.equal(appended[0], complete, 'and is shown first');
});

test('Note Added held through a 20 s person-chat is still shown on close', async () => {
    const appended = stubDom();
    const start = Date.now();
    const realNow = Date.now;
    Date.now = () => start;
    try {
        openChat('person-chat');
        assert.equal(T.showNotification('Added "Memo" to your notes.', 'info', 'Note Added', 3000), null);
        Date.now = () => start + 20000;
        closeChat();
        await wait(450);
        assert.equal(appended.length, 1, 'Note Added is a reward, not aged-out feedback');
        assert.equal(appended[0]._toast.title, 'Note Added');
    } finally {
        Date.now = realNow;
    }
});

test('other feedback held 20 s is still dropped on close', async () => {
    const appended = stubDom();
    const start = Date.now();
    const realNow = Date.now;
    Date.now = () => start;
    try {
        openChat('person-chat');
        assert.equal(T.showNotification('PIN accepted', 'success', 'PIN Accepted', 4000, { kind: 'feedback' }), null);
        Date.now = () => start + 20000;
        closeChat();
        await wait(450);
        assert.equal(appended.length, 0, 'PIN Accepted keeps kind:feedback and ages out');
    } finally {
        Date.now = realNow;
    }
});

test('an untilClose toast and an ordinary toast both stay held through phone-chat line flushes and show once the call closes', async () => {
    const appended = stubDom();
    openChat('phone-chat');
    assert.equal(T.showNotification('Jake Brooks posted on Friendface', 'info', 'New post', 0, { verbatim: true, untilClose: true }), null);
    assert.equal(T.showNotification('✓ Match the hand', 'success', 'Task Complete', 0), null);
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'nothing flushes with the line');
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'nor with a second line');
    closeChat();
    await wait(450);
    assert.deepEqual(titles(appended), ['Task Complete'], 'the earned Complete first');
    await stagger();
    assert.deepEqual(titles(appended), ['Task Complete', 'New post'], 'the post toast a stagger later');
});

test('a hint toast (a trigger hint such as the Handler\'s bar report) stays held through phone-chat line flushes and shows once the call closes (EH proof2 m1)', async () => {
    const appended = stubDom();
    openChat('phone-chat');
    assert.equal(T.showNotification('Oduya and Wrona have both left the bar.', 'info', 'Handler', 0, { hint: true }), null);
    assert.equal(T.showNotification('✓ Match the hand', 'success', 'Task Complete', 0), null);
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'neither flushes with the line');
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'nor with a second line');
    closeChat();
    await wait(450);
    assert.deepEqual(titles(appended), ['Task Complete'], 'the earned Complete first');
    await stagger();
    assert.deepEqual(titles(appended), ['Task Complete', 'Handler'], 'the hint a stagger later');
});

test('a hint toast pulled back by a phone chat opening stays held through the line flush', async () => {
    const appended = stubDom();
    T.showNotification('Oduya and Wrona have both left the bar.', 'info', 'Handler', 0, { hint: true });
    assert.equal(appended.length, 0, 'not painted yet: the call opens inside the first-paint deferral');
    openChat('phone-chat');
    assert.equal(T.holdRecentNotifications(Date.now(), { dismissStale: false }), 1, 'pulled back as the call opens');
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'the line flush leaves the pulled hint held');
    closeChat();
    await wait(450);
    assert.equal(appended.length, 1, 'shown once the call closes');
    assert.equal(appended.at(-1)._toast.title, 'Handler');
});

test('a warning hint is not held over a phone chat: it shows at once and is not queued', async () => {
    const appended = stubDom();
    openChat('phone-chat');
    T.showNotification('The restore failed.', 'warning', 'Handler', 0, { hint: true });
    assert.deepEqual(titles(appended), ['Handler'], 'a warning is feedback the player must see now');
    T.flushHeldNotifications();
    closeChat();
    await wait(450);
    assert.equal(appended.length, 1, 'nothing was queued: no second copy after a line flush or the close');
});

// R2 M1: the test below pulls a toast still in the first-paint deferral, which never reaches the option
// copy in holdRecentNotifications. This one paints from the waiting line (no raisedAt) and is pulled after.
test('an untilClose toast painted from the waiting line and then pulled back is still held through the call until it closes (R2 M1)', async () => {
    const appended = stubDom();
    T.showNotification('filler one', 'info', 'Filler', 60000);
    T.showNotification('filler two', 'info', 'Filler', 60000);
    T.showNotification('Jake Brooks posted on Friendface', 'info', 'New post', 60000, { verbatim: true, untilClose: true });
    await paint();
    assert.deepEqual(titles(appended), ['Filler', 'Filler'], 'the post toast waits for a place');
    appended.slice().forEach((n) => T.removeNotification(n));
    for (let i = 0; i < 40 && !appended.some((n) => n._toast?.title === 'New post'); i++) await wait(50);
    const post = appended.find((n) => n._toast?.title === 'New post');
    assert.ok(post, 'painted from the waiting line');
    assert.equal(post._toast.raisedAt, undefined);
    openChat('phone-chat');
    assert.equal(T.holdRecentNotifications(post._toast.shownAt + 100, { dismissStale: false }), 1, 'pulled back after its paint');
    const before = appended.filter((n) => n._toast?.title === 'New post').length;
    T.flushHeldNotifications();
    assert.equal(appended.filter((n) => n._toast?.title === 'New post').length, before, 'the line flush leaves the pulled post toast held');
    closeChat();
    await wait(450);
    const replays = appended.filter((n) => n._toast?.title === 'New post');
    assert.equal(replays.length, before + 1, 'replayed once the call closes');
    assert.equal(replays.at(-1)._toast.untilClose, true);
});

test('an untilClose toast pulled back by a chat opening keeps the flag through the phone-chat line flush (delta R2 m)', async () => {
    const appended = stubDom();
    T.showNotification('Jake Brooks posted on Friendface', 'info', 'New post', 0, { verbatim: true, untilClose: true });
    assert.equal(appended.length, 0, 'not painted yet: the call opens inside the first-paint deferral');
    openChat('phone-chat');
    assert.equal(T.holdRecentNotifications(Date.now(), { dismissStale: false }), 1, 'pulled back as the call opens');
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'the line flush leaves the pulled post toast held (nothing shown so far)');
    closeChat();
    await wait(450);
    assert.equal(appended.length, 1, 'shown once the call closes');
    assert.equal(appended.at(-1)._toast.title, 'New post');
});

test('a post toast\'s Open button survives the phone-chat hold and shows after the call closes', async () => {
    const appended = stubDom();
    openChat('phone-chat');
    const action = { label: 'Open', onPress() {} };
    assert.equal(T.showNotification('Jake Brooks posted on Friendface', 'info', 'New post', 0, { verbatim: true, untilClose: true, action }), null);
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'held through the line flush');
    closeChat();
    await wait(450);
    assert.deepEqual(titles(appended), ['New post']);
    assert.equal(appended[0]._toast.action, action, 'the button comes through the hold');
});
