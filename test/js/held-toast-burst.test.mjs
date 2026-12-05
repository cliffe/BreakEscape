// A panel or minigame holds info and success toasts and released them in one burst when it closed
// (m02: 18 toasts, including "Task Complete" and "PIN Accepted" from long before). Feedback toasts
// (options.kind 'feedback') held over 15 s are dropped at release, and more than 4 left fold into
// the newest 3 plus one "+N earlier updates" toast. Warnings and errors are never folded.
// Run with: node --test test/js/held-toast-burst.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const overlaySrc = readFileSync(join(js, 'utils/overlay-open.js'), 'utf8');

globalThis.window = {};
const notifSrc = readFileSync(join(js, 'systems/notifications.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(overlaySrc)}'`);
const { showNotification, dropAgedFeedback, collapseHeldNotifications, isFeedbackToast, FEEDBACK_MAX_HELD_MS } = await import(dataUrl(notifSrc));

const entry = (title, type = 'success', options = {}, heldAt = 0) => {
    const e = [`msg ${title}`, type, title, 5000, false, options];
    e.heldAt = heldAt;
    return e;
};
const fb = (title, heldAt = 0) => entry(title, 'success', { kind: 'feedback' }, heldAt);

test('only an explicit feedback kind on an info or success toast is feedback', () => {
    assert.equal(isFeedbackToast('success', { kind: 'feedback' }), true);
    assert.equal(isFeedbackToast('info', { kind: 'feedback' }), true);
    assert.equal(isFeedbackToast('success', {}), false);
    assert.equal(isFeedbackToast('success', undefined), false);
    assert.equal(isFeedbackToast('warning', { kind: 'feedback' }), false);
    assert.equal(isFeedbackToast('error', { kind: 'feedback' }), false);
});

test('a feedback toast held over 15 s is dropped, a younger one stays', () => {
    const now = 100000;
    const q = [fb('PIN Accepted', now - FEEDBACK_MAX_HELD_MS - 1), fb('Unlocked', now - FEEDBACK_MAX_HELD_MS), fb('Item added', now - 1000)];
    assert.equal(dropAgedFeedback(q, now), 1);
    assert.deepEqual(q.map((e) => e[2]), ['Unlocked', 'Item added']);
});

test('a non-feedback toast is kept whatever its age', () => {
    const now = 1e6;
    const q = [entry('Task Complete', 'success', {}, 0), entry('Objective Updated', 'info', {}, 0),
        entry('Locked', 'warning', { kind: 'feedback' }, 0), entry('Oops', 'error', {}, 0), fb('Old feedback', 0)];
    assert.equal(dropAgedFeedback(q, now), 1);
    assert.deepEqual(q.map((e) => e[2]), ['Task Complete', 'Objective Updated', 'Locked', 'Oops']);
});

test('four toasts or fewer pass unchanged', () => {
    const q = [entry('a'), entry('b'), entry('c'), entry('d')];
    assert.deepEqual(collapseHeldNotifications(q).map((e) => e[2]), ['a', 'b', 'c', 'd']);
});

test('over four, the newest three stay and the rest fold into one toast with the right count', () => {
    const q = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((t) => entry(t));
    const out = collapseHeldNotifications(q);
    assert.deepEqual(out.map((e) => e[2]), ['', 'e', 'f', 'g']);
    assert.equal(out[0][0], '+4 earlier updates');
    assert.equal(out[0][1], 'info');
    assert.equal(collapseHeldNotifications(['a', 'b', 'c', 'd', 'e'].map((t) => entry(t)))[0][0], '+2 earlier updates');
});

test('warnings and errors are never folded and keep their order', () => {
    const q = [entry('a'), entry('W1', 'warning'), entry('b'), entry('E1', 'error'), entry('c'), entry('d'), entry('e'), entry('f')];
    const out = collapseHeldNotifications(q);
    assert.deepEqual(out.map((e) => e[2]), ['', 'W1', 'E1', 'd', 'e', 'f']);
    assert.equal(out[0][0], '+3 earlier updates');
});

test('five entries with two older warnings fold nothing', () => {
    const q = [entry('W1', 'warning'), entry('E1', 'error'), entry('a'), entry('b'), entry('c')];
    assert.deepEqual(collapseHeldNotifications(q).map((e) => e[2]), ['W1', 'E1', 'a', 'b', 'c']);
});

test('an 18-toast burst gives at most 4 toasts', () => {
    const now = 1e6;
    const q = [];
    for (let i = 0; i < 6; i++) q.push(fb(`Old feedback ${i}`, now - 60000));
    for (let i = 0; i < 6; i++) q.push(entry(`Task Complete ${i}`));
    for (let i = 0; i < 6; i++) q.push(fb(`Fresh ${i}`, now - 2000));
    assert.equal(q.length, 18);
    dropAgedFeedback(q, now);
    const out = collapseHeldNotifications(q);
    assert.ok(out.length <= 4, `got ${out.length}`);
    assert.deepEqual(out.slice(1).map((e) => e[2]), ['Fresh 3', 'Fresh 4', 'Fresh 5']);
    assert.equal(out[0][0], '+9 earlier updates');
});

test('through showNotification and the release poll: stale feedback dropped, the rest collapsed, order kept', async () => {
    const shown = [];
    let overlay = { x: 1 };
    const el = () => ({
        classList: { add() {}, remove() {} }, style: {}, set innerHTML(v) { this.html = v; },
        querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} })
    });
    globalThis.document = {
        getElementById: (id) => (id === 'notification-container' ? { appendChild: (n) => shown.push(n), querySelectorAll: () => [] } : null),
        querySelector: (sel) => (sel === '.game-confirm-overlay' ? overlay : null),
        querySelectorAll: () => [],
        createElement: el, createTextNode: (text) => ({ text })
    };
    const realNow = Date.now;
    let t = 1e6;
    Date.now = () => t;
    try {
        showNotification('pin', 'success', 'PIN Accepted', 4000, { kind: 'feedback' });
        t += 16000;   // that feedback toast is now stale
        for (let i = 0; i < 7; i++) showNotification(`m${i}`, 'success', `Task Complete ${i}`, 5000);
        showNotification('warn', 'warning', 'Careful', 5000, { after: 'held' });
        assert.equal(shown.length, 0, 'all held while the panel is open');
        overlay = null;
        await new Promise((r) => setTimeout(r, 700));
    } finally { Date.now = realNow; }
    assert.equal(shown.length, 4, 'summary plus the newest three entries (two tasks and the warning)');
});
