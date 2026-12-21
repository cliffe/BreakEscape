// m09 cage unlock: "Password Accepted" and the "Task Complete" toast were seen twice. Both are raised
// on the unlock; a panel that starts within RECENT_TOAST_MS (300 ms) pulls them back as a glimpse
// (notifications.js holdRecentNotifications) and replays them when it closes. Whatever opens the panel,
// the player should see each toast once. Expected to FAIL today for the 100 ms case.
//
// Drives the real MinigameFramework and the real notifications.js.
// Run with: node test/js/unlock-toast-glimpse-replay.test.mjs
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

// The notification container: what is on screen now, and every toast ever drawn
const drawn = [];
const box = {
    children: [],
    appendChild(n) { n.parentNode = box; box.children.push(n); drawn.push(n); },
    removeChild(n) { box.children = box.children.filter((c) => c !== n); n.parentNode = null; },
    querySelectorAll: () => [...box.children]
};
const el = () => ({
    classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {},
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
const notifSrc = read('systems/notifications.js')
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
const count = (title) => drawn.filter((n) => n._toast?.message === title).length;


class Panel {
    constructor(container, params) { this.container = container; this.params = params; }
    init() {}
    start() {}
    cleanup() {}
}
MF.registeredScenes.panel = Panel;

const PASSWORD = 'Correct password! The door is now unlocked.';
const TASK = '✓ Open the salvage cage';

function raiseUnlockToasts() {
    // as minigame-starters.js raises it for a door password success
    T.showNotification(PASSWORD, 'success', 'Password Accepted', 4000, { kind: 'feedback', itemId: 'door_salvage_cage' });
    // as objectives-manager.js raises a task-complete toast
    T.showNotification(TASK, 'success', 'Task Complete', 5000, { overEpisode: true });
}

// 350-550 ms: the toasts were painted late (at 300 ms) and have been up under 300 ms when the panel
// opens; they must not be pulled back and replayed (code review R1 B1)
for (const [label, gapMs] of [['100 ms', 100], ['350 ms', 350], ['450 ms', 450], ['550 ms', 550], ['1 s', 1000]]) {
    test(`minigame opened ${label} after the unlock: each unlock toast is drawn once`, async () => {
        drawn.length = 0;
        box.children = [];
        MF.currentMinigame = null;
        T.clearExpectedPanel();
        raiseUnlockToasts();
        await wait(gapMs);
        MF.startMinigame('panel', null, {});
        await wait(5000);
        MF.endMinigame(true, null);
        await wait(1500);
        const counts = { password: count(PASSWORD), task: count(TASK) };
        console.log(`# ${label}: Password Accepted drawn ${counts.password}x, Task Complete drawn ${counts.task}x`);
        assert.equal(counts.password, 1, 'Password Accepted drawn once');
        assert.equal(counts.task, 1, 'Task Complete drawn once');
    });
}

function reset() {
    drawn.length = 0;
    box.children = [];
    MF.currentMinigame = null;
    T.clearExpectedPanel();
    T.clearWaitingToasts();
}

test('(i) a warning is not deferred: it paints at once', () => {
    reset();
    T.showNotification('Careful there', 'warning', 'Heads up', 5000);
    assert.equal(count('Careful there'), 1);
});

test('(ii) an info toast with no panel paints once, after RECENT_TOAST_MS', async () => {
    reset();
    T.showNotification('Deferred info', 'info', 'Info', 4000);
    await wait(T.RECENT_TOAST_MS - 150);
    assert.equal(count('Deferred info'), 0, 'not painted yet');
    await wait(300);
    assert.equal(count('Deferred info'), 1, 'painted once the timer fired');
    await wait(500);
    assert.equal(count('Deferred info'), 1, 'and only once');
});

test('(ii) a quick repeat while the first is deferred is deduped', async () => {
    reset();
    T.showNotification('Same again', 'info', 'Info', 4000);
    T.showNotification('Same again', 'info', 'Info', 4000);
    await wait(T.RECENT_TOAST_MS + 150);
    assert.equal(count('Same again'), 1);
});

test('(iii) a panel opening during the deferral: nothing drawn under it, drawn once after the close', async () => {
    reset();
    T.showNotification('Held while deferred', 'success', 'Done', 4000, { kind: 'feedback' });
    await wait(100);
    MF.startMinigame('panel', null, {});
    await wait(T.RECENT_TOAST_MS + 700);
    assert.equal(count('Held while deferred'), 0, 'never painted while the panel is open');
    MF.endMinigame(true, null);
    assert.equal(count('Held while deferred'), 0, 'not painted at the moment of the close either');
    await wait(1500);
    assert.equal(count('Held while deferred'), 1, 'drawn once, after the close');
});

test('(iv) staleIf true by the release: never drawn', async () => {
    reset();
    let stale = false;
    T.showNotification('Gone by close', 'info', 'Info', 4000, { staleIf: () => stale });
    await wait(100);
    MF.startMinigame('panel', null, {});
    await wait(500);
    stale = true;
    MF.endMinigame(true, null);
    await wait(1500);
    assert.equal(count('Gone by close'), 0);
});

test('(iv) staleIf true when the timer fires with no panel: never drawn', async () => {
    reset();
    T.showNotification('Gone by paint', 'info', 'Info', 4000, { staleIf: () => true });
    await wait(T.RECENT_TOAST_MS + 150);
    assert.equal(count('Gone by paint'), 0);
});
