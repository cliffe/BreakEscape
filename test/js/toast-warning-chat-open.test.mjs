// m10 release play: a door's refusal stayed over the phone the player opened next. A warning or error
// already up when a conversation opens goes: for good once read, else it shows once more after the close.
// Drives the real notifications.js and locked-hint.js in jsdom.
// Run with: node test/js/toast-warning-chat-open.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

const dom = new JSDOM('<body><div id="notification-container"></div></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };

const stub = (src, map) => Object.entries(map).reduce((s, [k, v]) => s.split(`'${k}'`).join(`'${dataUrl(v)}'`), src);
const T = await import(dataUrl(stub(read('systems/notifications.js'), {
    '../utils/display-dashes.js': 'export const displayDashes = (s) => s;',
    '../ui/modal-stack.js': 'export const registerModal = () => () => {};',
    '../utils/overlay-open.js': read('utils/overlay-open.js')
})));
const { refusalOptions } = await import(dataUrl(read('utils/locked-hint.js')));

const LONG = 'The blast door is sealed from inside and will not move for any card you hold today. Ring your handler on the phone and ask what opens it.';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const up = (msg) => [...document.querySelectorAll('.notification')].filter((n) => n._toast?.message === msg && !n._toast.closing);
const open = (type = 'phone-chat') => {
    window.MinigameFramework.currentMinigame = { _sceneType: type, currentNPCId: 'x', params: {} };
    T.holdRecentNotifications();
};
const close = async () => { window.MinigameFramework.currentMinigame = null; await wait(400); };
const age = (msg, ms) => { up(msg)[0]._toast.shownAt -= ms; };

function reset() {
    window.MinigameFramework = { currentMinigame: null };
    T.clearWaitingToasts();
    T.clearExpectedPanel();
    T.flushHeldNotifications();
    document.getElementById('notification-container').innerHTML = '';
}

test('an unread error goes as a phone or conversation opens and shows once more after it', async () => {
    for (const type of ['phone-chat', 'person-chat']) {
        reset();
        T.showNotification(LONG, 'error', 'Door', 9000, { whole: true });
        age(LONG, 2000);   // past 1.5 s, but not long enough for 27 words
        open(type);
        assert.equal(up(LONG).length, 0, `gone over ${type}`);
        await wait(400);
        assert.equal(up(LONG).length, 0, 'still gone while it is open');
        await close();
        assert.equal(up(LONG).length, 1, 'back after the close');
        assert.ok(up(LONG)[0].classList.contains('whole'), 'with its styling');
        open(type);
        assert.equal(up(LONG).length, 0);
        await close();
        assert.equal(up(LONG).length, 0, 'never a second time');
    }
});

test('a read one goes for good: 250 ms a word, at least 1.5 s', async () => {
    reset();
    T.showNotification(LONG, 'error', 'Door', 9000);
    age(LONG, LONG.split(' ').length * 250);
    T.showNotification('Locked', 'warning', '', 4000);
    age('Locked', 1400);
    open();
    assert.equal(up(LONG).length + up('Locked').length, 0);
    await close();
    assert.equal(up(LONG).length, 0, 'read');
    assert.equal(up('Locked').length, 1, 'one word, but under 1.5 s');
});

test('a door refusal is dropped after 15 s or once the door has opened; another error is not', async () => {
    const door = { doorProperties: { locked: true, open: false } };
    for (const [late, opened, back] of [[false, false, 1], [true, false, 0], [false, true, 0]]) {
        reset();
        door.doorProperties.locked = true;
        T.showNotification('Access denied', 'error', 'Vault', 5000, refusalOptions(door));
        T.showNotification('Saving failed', 'error', 'Error', 5000);
        const real = Date.now;
        open();
        if (opened) door.doorProperties.locked = false;
        if (late) Date.now = () => real() + T.FEEDBACK_MAX_HELD_MS + 1000;
        try { await close(); } finally { Date.now = real; }
        await wait(T.TOAST_STAGGER_MS + 700);   // two released from a chat come out one after the other
        assert.equal(up('Access denied').length, back, `late ${late}, opened ${opened}`);
        assert.equal(up('Saving failed').length, 1);
    }
});

test('a gate counts as open by its group, and only a door carries the mark', () => {
    const gate = { open: false };
    const o = refusalOptions({ doorProperties: {} }, gate);
    assert.equal(o.staleIf(), false);
    gate.open = true;
    assert.equal(o.staleIf(), true);
    assert.deepEqual(refusalOptions({ scenarioData: { type: 'safe' } }), {});
});

test('left up: an answer to a tap, a toast for the call, one until closed comes back; other panels and the contact list touch none', async () => {
    reset();
    for (const [m, o] of [['Tap', { answersTap: true, immediate: true }], ['Call', { toastDuringCall: true }]]) {
        reset();
        T.showNotification(m, 'warning', '', 6000, o);
        open();
        assert.equal(up(m).length, 1, m);
        await close();
    }
    reset();
    T.showNotification('Read me', 'warning', '', 0);
    age('Read me', 60000);
    open();
    assert.equal(up('Read me').length, 0);
    await close();
    assert.equal(up('Read me').length, 1, 'until closed: it waits for its close');
    reset();
    T.showNotification('Wrong', 'error', '', 5000);
    open('pin');
    assert.equal(up('Wrong').length, 1, 'a keypad');
    window.MinigameFramework.currentMinigame = { _sceneType: 'phone-chat', currentNPCId: null, ui: { getCurrentView: () => 'contact-list' }, params: {} };
    T.holdRecentNotifications();
    assert.equal(up('Wrong').length, 1, 'the contact list');
});

test('one raised while the conversation is open shows as before', async () => {
    reset();
    open();
    T.showNotification('Raised inside', 'error', '', 5000);
    await wait(50);
    assert.equal(up('Raised inside').length, 1);
});

const contactList = () => {
    window.MinigameFramework.currentMinigame = { _sceneType: 'phone-chat', currentNPCId: null, ui: { getCurrentView: () => 'contact-list' }, params: {} };
};

test('a look at the contact list neither shows it nor loses it; it shows once when the phone closes', async () => {
    reset();
    T.showNotification(LONG, 'error', 'Door', 9000);
    open();
    for (const flush of [false, true]) {
        contactList();
        if (flush) T.flushHeldNotifications();
        await wait(400);
        assert.equal(up(LONG).length, 0, 'the list does not let it go');
        open();
    }
    contactList();
    T.showNotification('Other news', 'info', '', 5000);
    await wait(700);
    assert.equal(up('Other news').length, 1, 'other toasts still show over the list');
    await close();
    assert.equal(up(LONG).length, 1, 'back once the phone is shut');
    open();
    await close();
    assert.equal(up(LONG).length, 0);
});

test('raised again during the call it shows then, and not a second time after', async () => {
    reset();
    T.showNotification(LONG, 'error', 'Door', 9000);
    open();
    T.showNotification(LONG, 'error', 'Door', 9000);
    assert.equal(up(LONG).length, 1);
    T.removeNotification(up(LONG)[0]);
    await close();
    assert.equal(up(LONG).length, 0);
});

test('time spent stepped aside is not reading time', async () => {
    reset();
    T.showNotification(LONG, 'error', 'Door', 9000);
    age(LONG, 20000);
    const t = up(LONG)[0]._toast;
    t.asideAt = Date.now() - 19500;   // half a second in view, still aside
    open();
    await close();
    assert.equal(up(LONG).length, 1);
    reset();
    T.showNotification(LONG, 'error', 'Door', 9000);
    const el = up(LONG)[0];
    el._onLaneYield(true);
    el._toast.shownAt -= 20000;
    el._toast.asideAt -= 19500;
    el._onLaneYield(false);           // back in view
    open();
    await close();
    assert.equal(up(LONG).length, 1, 'and once it is back');
});

test('one lined up behind another at the close still waits for the phone when it reopens', async () => {
    reset();
    T.showNotification(LONG, 'error', 'Door', 9000);
    open();
    T.showNotification('Got it', 'success', 'Task Complete', 5000);
    await wait(50);
    await close();
    assert.equal(up('Got it').length, 1);
    assert.equal(up(LONG).length, 0, 'lined up');
    contactList();
    await wait(1500);
    assert.equal(up(LONG).length, 0, 'not over the list');
    open();
    await close();
    await wait(1500);
    assert.equal(up(LONG).length, 1);
});
