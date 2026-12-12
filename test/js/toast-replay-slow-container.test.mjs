// Unlock toast shown twice (sis02_energy playtest, filing cabinet opened with a key): the
// toast is held while the key screen is open and the container is expected, but the
// expectation lasts a fixed 1500 ms. When the container takes longer than that to open (the
// server fetch for its contents), the held toast is shown, the container then opens within
// 300 ms and pulls it back as a "glimpse", and it is shown again when the container closes.
// Drives the real MinigameFramework and the real notifications.js.
// Run with: node --test test/js/toast-replay-slow-container.test.mjs
import test from 'node:test';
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
const busy = (ms) => { const end = Date.now() + ms; while (Date.now() < end) { /* a slow close */ } };
const count = (title) => drawn.filter((n) => n._toast?.message === title).length;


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
}

const UNLOCK = 'Successfully unlocked with the correct key!';

test('control: the container opens inside the expectation window, the toast shows once', async () => {
    reset();
    T.expectContainerAfterUnlock({ scenarioData: { contents: [{ id: 'a' }] } }, 'filing_cabinet');
    T.showNotification(UNLOCK, 'success', 'Unlock Successful', 4000, { kind: 'feedback' });
    await wait(500);
    MF.startMinigame('panel', null, {});
    await wait(100);
    MF.endMinigame(true, null);
    await wait(1200);
    assert.equal(count(UNLOCK), 1);
});

test('a container whose contents arrive after the expectation lapsed: the open step keeps the toast waiting, shown once', async () => {
    reset();
    T.expectPanelWithin(500);    // stands in for the 1500 ms window, scaled down
    T.showNotification(UNLOCK, 'success', 'Unlock Successful', 4000, { kind: 'feedback' });
    await wait(300);
    // unlockTarget's open step (500 ms after the toast) extends the wait before fetching
    T.expectPanelWithin(5000);
    await wait(1200);            // the fetch outlasts the original window
    assert.equal(drawn.length, 0, 'still held, nothing shown to be pulled back');
    MF.startMinigame('panel', null, {});    // the container opens (clears the expectation)
    await wait(100);
    assert.equal(drawn.length, 0, 'held while the container is open');
    MF.endMinigame(true, null);
    await wait(1500);
    assert.equal(count(UNLOCK), 1, 'shown once, when the container closes');
});

test('a toast that is really held (never shown) still shows after the panel closes', async () => {
    reset();
    MF.startMinigame('panel', null, {});
    T.showNotification('Door opened', 'success', 'Task Complete');
    await wait(400);
    assert.equal(drawn.length, 0);
    MF.endMinigame(true, null);
    await wait(1500);
    assert.equal(count('Door opened'), 1);
});

test('unlockTarget extends the wait when it schedules the container open, and again just before it opens', () => {
    const src = read('systems/unlock-system.js');
    const sched = src.indexOf('afterContainerUnlock(lockable.scenarioData, {');
    assert.ok(sched > 0);
    const before = src.slice(sched - 700, sched);
    assert.match(before, /autoOpen && lockable\.scenarioData\.dispenses !== true\) window\.expectPanelWithin\?\.\(2500\)/);
    const at = src.indexOf("console.log('Auto-launching container minigame after unlock');");
    const body = src.slice(at, at + 900);
    assert.ok(body.indexOf('expectPanelWithin?.(5000)') > 0
        && body.indexOf('expectPanelWithin?.(5000)') < body.indexOf('handleContainerInteraction(lockable)'));
});
