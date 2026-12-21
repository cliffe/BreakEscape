// Toast timing (lab_physical_pentest blind run): kit pickup and locker toasts arrived 5-8 s late
// because they queued behind a backlog of task and objective toasts, and the RFID cloner's
// "Card copied" waited until Len's chat closed. Feedback on the player's own click (a pickup,
// an object's hint) now skips the waiting line, the stack that allows keeps a ceiling, and the
// cloner's success toast shows over the chat it hands back to.
// Run with: bin/test-js test/js/toast-action-feedback.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
// The held-toast release poll (notifications.js:559) is still running when the file ends: toasts are still held by the last test.
reapAfterTests({ allowIntervals: ['notifications.js:showNotification'] });
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = process.env.SWEEP_JS_ROOT || join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = (rel) => readFileSync(join(js, rel), 'utf8');

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
dom.window.PointerEvent = class extends dom.window.MouseEvent {
    constructor(type, init = {}) { super(type, init); this.pointerType = init.pointerType || ''; }
};
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const T = await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = () => wait(T.RECENT_TOAST_MS + 30);
const container = () => document.getElementById('notification-container');
const els = () => [...container().querySelectorAll('.notification')];
const messages = () => els().map((e) => e._toast.message);
const reset = () => {
    container().innerHTML = ''; T.clearWaitingToasts();
    window.MinigameFramework = undefined; window.pendingConversationReturn = undefined;
};

test('an immediate pickup toast is not queued behind a full stack and a backlog', async () => {
    reset();
    T.showNotification('Aim: get in', 'info', 'New Objective', 60000);
    T.showNotification('Task done', 'success', 'Task Complete', 60000);
    T.showNotification('Mission Updated', 'info', '', 60000);   // waits
    T.showNotification('Objective done', 'success', 'Objective Complete', 60000);   // waits
    await settle();
    assert.equal(T.waitingToastCount(), 2);
    T.showNotification('Picked up late', 'info', '', 2500);   // returns a deferral handle, not an element
    await settle();
    assert.ok(!messages().includes('Picked up late'), 'a plain pickup would join the line, not be drawn');
    assert.equal(T.waitingToastCount(), 3);
    T.showNotification('Picked up QR card', 'info', '', 2500, { immediate: true });
    await settle();
    assert.ok(messages().includes('Picked up QR card'));
    assert.equal(T.waitingToastCount(), 3, 'nothing added to the line');
    reset();
});

test('the engine raises pickups, clicked-object hints and `immediate: true` hints as immediate; other event hints still queue', () => {
    assert.match(src('systems/inventory.js'),
        /window\.gameAlert\(toast\.message, toast\.type, toast\.title, toast\.duration, \{ immediate: true \}\)/);
    const apply = src('systems/apply-actions.js');
    assert.match(apply, /source === 'object_interact' \|\| action\.immediate === true\) window\.gameAlert\?\.\(action\.message, hintTone, action\.title \|\| 'Intelligence Received',\s+Number\.isFinite\(hintMs\) \? hintMs : 5000, \{ immediate: true, hint: true \}\)/);
    assert.match(apply, /else if \(Number\.isFinite\(hintMs\)\) window\.gameAlert\?\.\(action\.message, hintTone, action\.title \|\| 'Intelligence Received', hintMs, \{ hint: true \}\)/);
});

test('the stack stays capped: immediate toasts push the oldest closable one out', async () => {
    reset();
    for (let i = 1; i <= 8; i++) {
        T.showNotification(`pickup ${i}`, 'info', '', 60000, { immediate: true });
        assert.ok(T.shownToasts(container()).length <= T.IMMEDIATE_STACK_CAP, `at most ${T.IMMEDIATE_STACK_CAP} shown after ${i}`);
    }
    await settle();
    await wait(400);
    assert.deepEqual(messages().slice(-1), ['pickup 8'], 'the newest is on screen');
    assert.ok(!messages().includes('pickup 1'), 'the oldest went');
    reset();
});

test('pickImmediateOverflow: oldest closable only; verbatim, whole, action, held and stepped-aside stay', () => {
    const e = (o) => ({ type: 'info', duration: 5000, ...o });
    assert.equal(T.pickImmediateOverflow([e({}), e({}), e({})]), null, 'room left');
    const four = (first) => [first, e({}), e({}), e({})];
    const a = e({ id: 'a' });
    assert.equal(T.pickImmediateOverflow(four(a)), a);
    const keep = [e({ verbatim: true }), e({ whole: true }), e({ action: { label: 'x' } }), e({ held: true })];
    assert.equal(T.pickImmediateOverflow(keep), null);
    assert.equal(T.pickImmediateOverflow([e({ yieldLeft: 3000 }), e({ type: 'error' }), e({ duration: 0 }), a]), a);
});

test('the cloner Save toast shows at once over the chat it hands back to, and is not pulled back by it', async () => {
    reset();
    const opts = { immediate: true, overChat: true };
    // The reader has closed and the chat is about to reopen (pendingConversationReturn)
    window.pendingConversationReturn = { type: 'person-chat', npcId: 'len', returning: true };
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
    const toast = T.showNotification('Copied', 'success', 'Card copied', 4000, opts);
    assert.ok(toast, 'shown while the chat is open');
    assert.deepEqual(messages(), ['Copied']);
    assert.equal(T.toastsAreHeld(), true, 'the chat itself still holds other toasts');
    // The chat opens a moment later: holdRecentNotifications must leave the toast alone
    assert.equal(T.holdRecentNotifications(), 0);
    assert.deepEqual(messages(), ['Copied']);
    // Another success toast in the same chat is still held
    assert.equal(T.showNotification('Other', 'success', 'Other', 4000, { immediate: true }), null);
    // Without a chat (a clone from the world while another panel is open) it still holds
    reset();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'lockpicking' } };
    assert.equal(T.showNotification('Copied', 'success', 'Card copied', 4000, opts), null);
    reset();
});

test('showsOverChat needs the option, a chat or a pending return, and no modal dialog', () => {
    reset();
    const chat = { MinigameFramework: { currentMinigame: { _sceneType: 'person-chat' } } };
    assert.equal(T.showsOverChat({ overChat: true }, chat), true);
    assert.equal(T.showsOverChat({}, chat), false);
    assert.equal(T.showsOverChat(undefined, chat), false);
    assert.equal(T.showsOverChat({ overChat: true }, { pendingConversationReturn: { type: 'person-chat' } }), true);
    assert.equal(T.showsOverChat({ overChat: true }, { MinigameFramework: { currentMinigame: { _sceneType: 'person-chat', _ending: true } } }), false);
    assert.equal(T.showsOverChat({ overChat: true }, { MinigameFramework: { currentMinigame: { _sceneType: 'lockpicking' } } }), false);
    assert.equal(T.showsOverChat({ overChat: true }, {}), false);
    document.body.insertAdjacentHTML('beforeend', '<div class="game-confirm-overlay"></div>');
    assert.equal(T.showsOverChat({ overChat: true }, chat), false, 'a modal dialog still holds it');
    document.querySelector('.game-confirm-overlay').remove();
});

test('the cloner raises Card copied over the chat', () => {
    assert.match(src('minigames/rfid/rfid-minigame.js'),
        /'Card copied', 4000, \{ immediate: true, overChat: true \}/);
});
