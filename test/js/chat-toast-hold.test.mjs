// Hold HUD toasts while a person-chat or phone-chat is open, then show them in order
// when it closes. A line flush must not dump "Note Added" over the open chat (m02
// Sarah Kim, #give_item:notes:kim_statement).
// Run with: bin/test-js test/js/chat-toast-hold.test.mjs
import test from 'node:test';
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
});

test('queued while talking: note, item, task and objective toasts stay off the open chat', () => {
    const appended = stubDom();
    openChat('person-chat');
    assert.equal(T.showNotification('Added "Kim statement" to your notes.', 'info', 'Note Added', 0), null);
    assert.equal(T.showNotification('Picked up keycard', 'info', '', 0), null);
    assert.equal(T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 0), null);
    assert.equal(T.showNotification('New Objective: Access IT', 'objective', '', 0), null);
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'line flush does not paint over the chat');
    assert.equal(T.conversationHoldsToasts(), true);
});

test('flushed in order on close', async () => {
    const appended = stubDom();
    openChat('person-chat');
    T.showNotification('Added "Kim statement" to your notes.', 'info', 'Note Added', 0);
    T.showNotification('Picked up keycard', 'info', 'Item', 0);
    T.showNotification('✓ Meet Dr Kim', 'success', 'Task Complete', 0);
    closeChat();
    await wait(450);
    assert.deepEqual(titles(appended), ['Note Added', 'Item', 'Task Complete']);
});

test('nothing held when not talking', () => {
    const appended = stubDom();
    closeChat();
    const shown = T.showNotification('Added "Memo" to your notes.', 'info', 'Note Added', 0);
    assert.ok(shown, 'shows at once');
    assert.equal(appended.length, 1);
    assert.equal(T.conversationHoldsToasts(), false);
});

test('phone-chat holds the same way; a warning still shows at once', () => {
    const appended = stubDom();
    openChat('phone-chat');
    assert.equal(T.showNotification('New Note: Brief', 'info', '', 0), null);
    T.showNotification('Could not take the note.', 'error', 'Item Not Received', 0);
    T.flushHeldNotifications();
    assert.equal(appended.length, 1);
    assert.equal(appended[0]._toast.type, 'error');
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

test('no loss or duplicate when chats open back to back', async () => {
    const appended = stubDom();
    openChat('person-chat');
    T.showNotification('first', 'info', 'Note Added', 0);
    T.showNotification('second', 'success', 'Task Complete', 0);
    // Close then open the next chat inside the settle window, as a handover does
    closeChat();
    T.settleAfterPanelClose();
    T.flushHeldNotifications();
    openChat('phone-chat');
    T.flushHeldNotifications();
    assert.equal(appended.length, 0, 'still held across the handover');
    closeChat();
    await wait(900);
    assert.deepEqual(titles(appended), ['Note Added', 'Task Complete']);
    assert.equal(appended.length, 2, 'each toast once');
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
    T.flushHeldNotifications();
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

test('objective type is held only while a conversation is open', () => {
    const appended = stubDom();
    closeChat();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'pin' }, isOpen: () => true };
    const shown = T.showNotification('New Objective: elsewhere', 'objective', '', 0);
    assert.ok(shown, 'no conversation: objective toast still shows over another minigame');
    assert.equal(appended.length, 1);
});
