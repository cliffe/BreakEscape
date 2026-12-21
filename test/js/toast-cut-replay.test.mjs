// A done-toast cut by a pickup toast is never cut before its read time, and a cut one is shown again
// straight after the toast that cut it, or not at all (PX m09 playtest: toasts painted 0.1 to 0.4 s,
// then replayed 2 to 47 s later). Real notifications.js in jsdom, the objectives manager under test.
// OBJ_MANAGER_SRC points the manager at another copy (main's, to prove these fail there).
// Run with: node test/js/toast-cut-replay.test.mjs
import test, { mock } from 'node:test';
import { shimAim } from './helpers/aim-shim.mjs';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const src = readFileSync(process.env.OBJ_MANAGER_SRC || join(js, 'systems/objectives-manager.js'), 'utf8');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');

globalThis.window = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>').window;
globalThis.document = window.document;
const N = await import(dataUrl(readFileSync(join(js, 'systems/notifications.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl('export const fullScreenPanelOpen = () => false;')}'`)));

const MIN_READ_MS = 1500;   // the floor the brief asks for: no toast cut sooner than this after it paints
const SLOT_MS = 5400;       // one toast slot (TASK_DONE_TOAST_GAP_MS)

const raised = [];
const innerAlert = window.gameAlert;
window.gameAlert = (message, type, title, duration, options) => {
    const handle = innerAlert(message, type, title, duration, options);
    raised.push({ message, handle, at: Date.now() });
    return handle;
};
window.playUISound = () => {};
const { ObjectivesManager } = await import(dataUrl(shimAim(src)));

const elementOf = (h) => (Array.isArray(h) ? h.element : h);
const reset = () => {
    raised.length = 0;
    document.getElementById('notification-container').replaceChildren();
    N.clearWaitingToasts();
    delete window.scenarioTimerUI;
    window.gameState = { globalVariables: {} };
};
const toast = (m, text, meta = {}) => m.queueDesktopToast(
    () => window.gameAlert(text, 'success', 'Task Complete', 5000, { overEpisode: true }),
    { kind: 'task', text, title: 'Task Complete', ...meta });
const pickup = (m, text) => toast(m, text, { kind: 'aim', playerAction: true });
const run = (ms, step = 25) => { for (let t = 0; t < ms; t += step) mock.timers.tick(step); };
/** How long each raised toast was on screen: first sighting of its element to the first time it is closing. */
function watch(ms) {
    const seen = new Map();
    const t0 = Date.now();
    for (let t = 0; t < ms; t += 25) {
        mock.timers.tick(25);
        for (const r of raised) {
            const el = elementOf(r.handle);
            if (!el?._toast) continue;
            const s = seen.get(r) || { paint: el._toast.shownAt, closedAt: null };
            if (!s.closedAt && el._toast.closing) s.closedAt = Date.now();
            seen.set(r, s);
        }
    }
    return { seen, t0 };
}
const shownCount = (text) => raised.filter((r) => r.message === text).length;
const withTimers = (fn) => async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try { reset(); await fn(); } finally { mock.timers.reset(); }
};

test('(a) a toast cut by a pickup toast was on screen at least the read time', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ A clue');
    pickup(m, '✓ Pickup');
    const { seen } = watch(3000);
    const a = [...seen].find(([r]) => r.message === '✓ A clue')[1];
    assert.ok(a.closedAt, 'the pickup toast cut it');
    assert.ok(a.closedAt - a.paint >= MIN_READ_MS, `on screen ${a.closedAt - a.paint} ms, wanted at least ${MIN_READ_MS}`);
}));

test('(b) a cut toast comes back straight after the one that cut it, not behind a holding clock', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ Cut one');
    run(400);
    // a holdToasts clock starts after it showed (#491 holds task and unlock toasts while it runs)
    window.scenarioTimerUI = { hasToastHoldingClock: () => true };
    pickup(m, '✓ Pickup');
    const cutterAt = () => raised.find((r) => r.message === '✓ Pickup')?.at;
    run(SLOT_MS + 3000);
    assert.ok(cutterAt(), 'the pickup toast showed');
    const replay = raised.filter((r) => r.message === '✓ Cut one')[1];
    assert.ok(replay, 'the cut toast came back');
    assert.ok(replay.at - cutterAt() <= SLOT_MS + 100, `came back ${replay.at - cutterAt()} ms after the toast that cut it`);
}));

test('(b) a toast that had run its full time is not replayed when a pickup toast arrives', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m._doneToastGapMs = 20000;   // the line stays busy long after the first toast has closed itself
    toast(m, '✓ Already read');
    run(6500);
    pickup(m, '✓ Pickup');
    run(60000);
    assert.equal(shownCount('✓ Already read'), 1, 'shown once');
}));

test('(b) a cut toast whose message now shows or waits is not replayed twice over', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ Same line', { id: null });
    // the same line raised again while the first is on screen waits its turn, then a pickup cuts the first
    toast(m, '✓ Same line', { id: null });
    pickup(m, '✓ Pickup');
    run(SLOT_MS * 6);
    assert.equal(shownCount('✓ Same line'), 2, 'the first and the raise-again, no third copy from the replay');
}));

test('(c) two toasts arriving together are each on screen for their read time, one after the other', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ First');
    toast(m, '✓ Second');
    const { seen } = watch(SLOT_MS * 2 + 1000);
    const get = (t) => [...seen].find(([r]) => r.message === t)?.[1];
    const first = get('✓ First');
    const second = get('✓ Second');
    assert.ok(first && second, 'both painted');
    assert.ok(second.paint >= first.paint + MIN_READ_MS, 'one after the other');
    assert.ok(first.closedAt - first.paint >= MIN_READ_MS, 'first read time');
    assert.ok(second.closedAt - second.paint >= MIN_READ_MS, 'second read time');
}));

test('(d) #491: a holding clock still holds task toasts and releases them when it ends', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    const clock = { running: true };
    window.scenarioTimerUI = { hasToastHoldingClock: () => clock.running };
    toast(m, '✓ Held');
    run(30000);
    assert.equal(raised.length, 0, 'held while the clock runs');
    clock.running = false;
    m.onToastClockEnd();
    run(1500);
    assert.equal(raised.length, 1);
    assert.equal(raised[0].message, '✓ Held');
}));
