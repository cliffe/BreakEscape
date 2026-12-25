// Fight view review R2-2: held sideways on a short phone, a toast that would cover the speech line waits
// hidden (ui/hud-lanes.js marks it _speechWaiting). It was never on screen, so a panel opening while it
// waits replays it after the close (seen stays as it was: false for a fresh toast) instead of dismissing
// it as read. A toast that was on screen and is now old is still dismissed, a batch over its read window
// is replayed the same way, a modal leaves it in place (it dismisses nothing), and a toast meant to be read over a chat (readHere) is neither pulled nor
// dismissed. Drives the real notifications.js and MinigameFramework (rig from unlock-toast-glimpse-replay).
// NOTIF_FILE points the tests at another copy of notifications.js (used to prove they fail on the old code).
// Run with: node test/js/toast-speech-wait-panel.test.mjs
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

const drawn = [];
const box = {
    children: [],
    appendChild(n) { n.parentNode = box; box.children.push(n); drawn.push(n); },
    removeChild(n) { box.children = box.children.filter((c) => c !== n); n.parentNode = null; },
    querySelectorAll: () => [...box.children]
};
const el = () => ({
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, dataset: {},
    set innerHTML(v) { this.html = v; },
    querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} }),
    hasAttribute: () => false, remove() {}
});
globalThis.window = {};
globalThis.document = {
    getElementById: (id) => (id === 'notification-container' ? box : null),
    createElement: el, createTextNode: (text) => ({ text }),
    querySelector: () => null, querySelectorAll: () => [],
    body: { appendChild() {}, classList: { toggle() {} } }
};

const overlaySrc = read('utils/overlay-open.js');
const notifRaw = process.env.NOTIF_FILE ? readFileSync(process.env.NOTIF_FILE, 'utf8') : read('systems/notifications.js');
const notifSrc = notifRaw
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(overlaySrc)}'`);
const T = await import(dataUrl(notifSrc));
const mgrSrc = read('minigames/framework/minigame-manager.js')
    .split("'./base-minigame.js'").join(`'${dataUrl('export class MinigameScene {}')}'`);
const { MinigameFramework: MF } = await import(dataUrl(mgrSrc));
window.MinigameFramework = MF;
window.resumeKeyboardInput = () => {};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const drawnOf = (msg) => drawn.filter((n) => n._toast?.message === msg);

class Panel {
    constructor(container, params) { this.container = container; this.params = params; }
    init() {}
    start() {}
    cleanup() {}
}
MF.registeredScenes.panel = Panel;

function reset() {
    drawn.length = 0;
    box.children = [];
    MF.currentMinigame = null;
    T.clearExpectedPanel();
    T.clearWaitingToasts();
}

// Raise, let it paint (deferred by RECENT_TOAST_MS), mark it as the lanes do, wait, open and close a panel
async function throughPanel(msg, { mark, options = {}, before = 1000, duration = 5000, act } = {}) {
    reset();
    T.showNotification(msg, 'info', 'Item added', duration, options);
    await wait(T.RECENT_TOAST_MS + 100);
    const first = drawnOf(msg)[0];
    assert.ok(first, 'painted');
    if (mark) first._speechWaiting = true;
    if (act) await act(first);
    await wait(before);
    MF.startMinigame('panel', null, {});
    await wait(300);
    const pulledOff = !box.children.includes(first);
    MF.endMinigame(true, null);
    await wait(1500);
    return { first, pulledOff, all: drawnOf(msg) };
}

test('R2-2: a toast waiting behind speech when a panel opens 1 s later is replayed after the close, unseen', async () => {
    const r = await throughPanel('Lockpick added', { mark: true });
    assert.equal(r.pulledOff, true, 'taken off while the panel is up');
    assert.equal(r.first._toast.pulled, true);
    assert.equal(r.all.length, 2, 'drawn again after the panel');
    assert.equal(r.all[1]._toast.seen, false, 'never on screen: seen stays false');
});

test('R2-2: the same toast, on screen (not waiting) and 1 s old, is still dismissed as read', async () => {
    const r = await throughPanel('Keycard added', { mark: false });
    assert.equal(r.pulledOff, true);
    assert.equal(r.all.length, 1, 'not replayed');
});

test('R2-2: a batch over its read window, waiting behind speech, is replayed too', async () => {
    const r = await throughPanel('Two tasks done', { mark: true, options: { batchCount: 2 }, before: T.TOAST_MIN_READ_MS + 300 });
    assert.equal(r.all.length, 2, 'drawn again after the panel');
    const u = await throughPanel('Two more done', { mark: false, options: { batchCount: 2 }, before: T.TOAST_MIN_READ_MS + 300 });
    assert.equal(u.all.length, 1, 'a batch read on screen is still dismissed');
});

test('R2-2: readHere is kept: a waiting toast meant for the chat is neither pulled nor dismissed', async () => {
    reset();
    T.showNotification('Said over the chat', 'info', 'Note', 5000);
    await wait(T.RECENT_TOAST_MS + 100);
    const first = drawnOf('Said over the chat')[0];
    first._speechWaiting = true;
    first._toast.overChat = true;
    await wait(500);
    T.holdRecentNotifications(Date.now());
    assert.equal(box.children.includes(first), true, 'still in place');
    assert.notEqual(first._toast.pulled, true);
    first._toast.overChat = false;
    first._speechWaiting = false;
    T.holdRecentNotifications(Date.now());
    assert.equal(first._toast.pulled, true, 'unmarked and old: dismissed as before');
});

test('R2-2: a modal (dismissStale false) leaves a waiting toast in place, as it leaves every older toast', async () => {
    reset();
    T.showNotification('Under the modal', 'info', 'Note', 5000);
    await wait(T.RECENT_TOAST_MS + 100);
    const first = drawnOf('Under the modal')[0];
    first._speechWaiting = true;
    await wait(800);
    T.holdRecentNotifications(Date.now(), { dismissStale: false });
    assert.equal(box.children.includes(first), true, 'still there, waiting');
    assert.notEqual(first._toast.pulled, true, 'neither pulled nor dismissed');
});

// sis02 play A: "Ofgem clock started" stepped aside for a finished task's line in its first frame
// (hud-lanes.js calls _onLaneYield), and the workstation reopening 1.8 s later dismissed it as read.
// paint is stamped at the call, so the ~100 ms the rig takes to look is not counted as time in view.
const stepAside = (n) => { n._toast.shownAt = Date.now(); n._onLaneYield(true); };

test('stepped aside in its first frame: a panel 1.8 s later replays it after the close, unseen', async () => {
    const r = await throughPanel('Clock started', { act: stepAside, before: 1800 });
    assert.equal(r.pulledOff, true, 'taken off while the panel is up');
    assert.equal(r.all.length, 2, 'drawn again after the panel');
    assert.equal(r.all[1]._toast.seen, false, 'never on screen: seen stays false');
});

test('stepped aside, no timeout (stays until closed): replayed too', async () => {
    const r = await throughPanel('Clock, no timeout', { act: stepAside, duration: 0 });
    assert.equal(r.all.length, 2, 'drawn again after the panel');
});

test('stepped aside after 0.4 s in view: read, so the panel dismisses it', async () => {
    const r = await throughPanel('Read, then aside', { act: async (n) => {
        n._toast.shownAt = Date.now();
        await wait(T.RECENT_TOAST_MS + 100);
        n._onLaneYield(true);
    } });
    assert.equal(r.pulledOff, true);
    assert.equal(r.all.length, 1, 'not replayed');
});

test('stepped aside and back: its time in view decides, not its age', async () => {
    const back = (n) => { stepAside(n); return wait(800).then(() => n._onLaneYield(false)); };
    const glimpse = await throughPanel('Back for a moment', { act: back, before: 50 });
    assert.equal(glimpse.all.length, 2, 'only just back: replayed');
    const read = await throughPanel('Back for a second', { act: back, before: 1000 });
    assert.equal(read.all.length, 1, 'read once back: dismissed');
});

test('stepped aside: a modal leaves it in place', async () => {
    reset();
    T.showNotification('Aside under a modal', 'info', 'Note', 5000);
    await wait(T.RECENT_TOAST_MS + 100);
    const first = drawnOf('Aside under a modal')[0];
    stepAside(first);
    await wait(500);
    T.holdRecentNotifications(Date.now(), { dismissStale: false });
    assert.equal(box.children.includes(first), true, 'still there');
    assert.notEqual(first._toast.pulled, true);
});
