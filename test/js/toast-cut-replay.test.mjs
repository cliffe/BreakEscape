// A done-toast cut by a pickup toast is never cut before its read time, and a cut one is shown again
// straight after the toast that cut it, or not at all (PX m09 playtest: toasts painted 0.1 to 0.4 s,
// then replayed 2 to 47 s later). Real notifications.js in jsdom, the objectives manager under test.
// OBJ_MANAGER_SRC and NOTIF_SRC point at other copies (main's, to prove these fail there).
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
const N = await import(dataUrl(readFileSync(process.env.NOTIF_SRC || join(js, 'systems/notifications.js'), 'utf8')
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

const order = () => raised.map((r) => r.message);

test('(e) a two-entry pickup wave cutting an unkept toast: the replay comes after the whole wave', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ Unkept A');
    run(400);
    m._pickupToastWave = true; m._pickupWaveId = 1;
    toast(m, '✓ Wave task', { kind: 'task', id: 'wt', playerAction: true });
    toast(m, '✓ Wave aim', { kind: 'aim', id: 'wa', playerAction: true });
    m._pickupToastWave = false;
    run(SLOT_MS * 8);
    assert.deepEqual(order(), ['✓ Unkept A', '✓ Wave task', '✓ Wave aim', '✓ Unkept A']);
}));

test('(f) a clock starting between the cut being scheduled and run holds it: no cut, no late replay', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    const clock = { running: false };
    window.scenarioTimerUI = { hasToastHoldingClock: () => clock.running };
    toast(m, '✓ Unkept B');
    run(400);
    toast(m, '✓ Pickup task', { kind: 'task', id: 'pt', playerAction: true });
    run(200);
    clock.running = true;
    run(20000);
    assert.deepEqual(order(), ['✓ Unkept B'], 'B was not cut and the held task waits');
    assert.equal((m._doneToasts.replays || []).length, 0, 'nothing queued as a replay');
    clock.running = false; m.onToastClockEnd();
    run(SLOT_MS * 3);
    assert.deepEqual(order(), ['✓ Unkept B', '✓ Pickup task']);
}));

test('(f2) a replay waiting while a clock holds the queue is flushed, not stuck behind the hold', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    const clock = { running: true };
    window.scenarioTimerUI = { hasToastHoldingClock: () => clock.running };
    toast(m, '✓ Held task');
    run(1200);
    m._doneToasts.replays.push({ replayed: true, show: () => window.gameAlert('✓ Replayed', 'success', 'Task Complete', 5000, { overEpisode: true }),
        playerAction: false, wave: 0, kind: 'task', id: null, text: '✓ Replayed', title: 'Task Complete', staleIf: null });
    run(1500);
    assert.deepEqual(order(), ['✓ Replayed'], 'the replay shows while the held task still waits');
    clock.running = false; m.onToastClockEnd();
    run(SLOT_MS * 2);
    assert.deepEqual(order(), ['✓ Replayed', '✓ Held task']);
}));

test('(g) a toast that waited for a free place is cut after its read time from its own paint', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    window.gameAlert('Picked up X', 'info', '', 5000, {});
    window.gameAlert('Picked up Y', 'info', '', 5000, {});
    raised.length = 0;
    run(400);
    toast(m, '✓ Waits for place');
    run(100);
    pickup(m, '✓ Pickup');
    const t0 = Date.now();
    let pickAt = null;
    for (let t = 0; t < 12000; t += 25) { mock.timers.tick(25); if (!pickAt && raised.some((r) => r.message === '✓ Pickup')) pickAt = Date.now() - t0; }
    const waited = raised.find((r) => r.message === '✓ Waits for place');
    const el = elementOf(waited.handle);
    assert.ok(el, 'the handle is linked to the toast that finally painted');
    assert.ok(pickAt != null && pickAt < SLOT_MS + MIN_READ_MS * 2, `the pickup toast came after ${pickAt} ms`);
}));

test('(h) a second pickup wave does not jump a replay already waiting', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ Unkept C');
    run(400);
    pickup(m, '✓ Pickup 1');
    run(1800 + 400);   // Pickup 1 is on screen, the replay of C waits behind it
    m._pickupWaveId = 2;
    pickup(m, '✓ Pickup 2');
    run(SLOT_MS * 6);
    assert.equal(shownCount('✓ Unkept C'), 2, 'cut once, replayed once');
    assert.deepEqual(order().slice(0, 4), ['✓ Unkept C', '✓ Pickup 1', '✓ Unkept C', '✓ Pickup 2']);
}));

test('(i) a toast the player hovers is not cut before its slot ends', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ Hovered');
    run(400);
    const el = elementOf(raised[0].handle);
    el._hoverHeld = true;
    pickup(m, '✓ Pickup');
    run(3000);
    assert.deepEqual(order(), ['✓ Hovered'], 'still up at 3.4 s');
    run(SLOT_MS);
    assert.ok(order().includes('✓ Pickup'), 'the slot deadline ends the hold');
}));

test('(j) reset() clears the done-toast timer and queue', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ One');
    toast(m, '✓ Two');
    m.reset();
    run(SLOT_MS * 3);
    assert.deepEqual(order(), ['✓ One'], 'the waiting toast did not show after the reset');
}));

test('(k) a pickup wave cuts a replay once, after its own 1.5 s read; nothing shows more than twice', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ Unkept C');
    run(400);
    pickup(m, '✓ Pickup 1');
    // run until the replay of C is the toast on screen
    for (let t = 0; t < 12000 && shownCount('✓ Unkept C') < 2; t += 25) mock.timers.tick(25);
    assert.equal(shownCount('✓ Unkept C'), 2, 'C came back');
    run(300);
    m._pickupWaveId = 2;
    const raisedAt = Date.now();
    pickup(m, '✓ Pickup 2');
    let shownAfter = null;
    for (let t = 0; t < 15000; t += 25) {
        mock.timers.tick(25);
        if (shownAfter == null && raised.some((r) => r.message === '✓ Pickup 2')) shownAfter = Date.now() - raisedAt;
    }
    assert.ok(shownAfter != null && shownAfter <= 3500, `Pickup 2 showed ${shownAfter} ms after its raise`);
    for (const text of new Set(raised.map((r) => r.message))) assert.ok(shownCount(text) <= 2, `${text} shown ${shownCount(text)} times`);
    assert.equal(shownCount('✓ Unkept C'), 2, 'the cut replay is not replayed again');
}));

test('(l) a hovered toast is not cut or replayed when a wave arrives past its slot; the queue moves on after unhover', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ Hovered X');
    run(400);
    const el = elementOf(raised[0].handle);
    el.dispatchEvent(new window.Event('focusin'));   // the real hold: pauses the toast's own countdown too
    pickup(m, '✓ Pickup');
    run(SLOT_MS + 3000);
    assert.ok(el.isConnected && el._toast?.closing !== true, 'X is still on screen, not removed');
    assert.equal(shownCount('✓ Hovered X'), 1, 'X was not replayed');
    el.dispatchEvent(new window.Event('focusout'));
    run(SLOT_MS * 4);
    assert.ok(order().includes('✓ Pickup'), 'the queue moved on');
    assert.equal(shownCount('✓ Hovered X'), 1, 'X was never replayed');
}));

test('(m) a cut while an earlier replay waits at the head cuts the replay once, and the cut one is not replayed', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    toast(m, '✓ Unkept D');
    run(400);
    pickup(m, '✓ Pickup A');
    run(1800 + 400);   // A is on screen; D's replay waits behind it
    assert.equal((m._doneToasts.waiting.filter((e) => e.replayed === true)).length, 1, 'D replay waits');
    m._pickupWaveId = 2;
    const raisedAt = Date.now();
    pickup(m, '✓ Pickup B');
    let bAfter = null;
    for (let k = 0; k < SLOT_MS * 8; k += 25) {
        mock.timers.tick(25);
        if (bAfter == null && raised.some((r) => r.message === '✓ Pickup B')) bAfter = Date.now() - raisedAt;
    }
    assert.ok(bAfter != null && bAfter <= 4500, `B showed ${bAfter} ms after its raise`);
    const o = order();
    assert.deepEqual(o.slice(0, 4), ['✓ Unkept D', '✓ Pickup A', '✓ Unkept D', '✓ Pickup B'], 'D replay keeps its place, B cuts it');
    assert.equal(shownCount('✓ Unkept D'), 2, 'the cut replay is dropped');
    for (const text of new Set(o)) assert.ok(shownCount(text) <= 2, `${text} shown ${shownCount(text)} times`);
}));

test('(n) a stale replay ahead of a held toast is dropped, and the toast behind it stays held by the clock', withTimers(() => {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    const clock = { running: true };
    window.scenarioTimerUI = { hasToastHoldingClock: () => clock.running };
    toast(m, '✓ Held task');
    run(1200);
    m._doneToasts.waiting.unshift({ replayed: true, show: () => window.gameAlert('✓ Stale', 'success', 'Task Complete', 5000, { overEpisode: true }),
        playerAction: false, wave: 0, kind: 'task', id: null, text: '✓ Stale', title: 'Task Complete', staleIf: () => true });
    run(3000);
    assert.deepEqual(order(), [], 'neither shows while the clock runs');
    clock.running = false; m.onToastClockEnd();
    run(SLOT_MS * 2);
    assert.deepEqual(order(), ['✓ Held task']);
}));
