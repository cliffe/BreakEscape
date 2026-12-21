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

for (const [label, gapMs] of [['100 ms', 100], ['1 s', 1000]]) {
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
