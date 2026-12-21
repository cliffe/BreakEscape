// An identical toast raised again while it is still on screen restarts its countdown
// instead of stacking a copy (physical pentest follow-up, code review R1 m1: a refusal
// hint lasts 6 to 12 s, and three clicks on the same PC or door stacked three of them).
// Run with: node test/js/toast-duplicate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

globalThis.window = {};
const T = await import(dataUrl(read('systems/notifications.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(read('utils/overlay-open.js'))}'`)));

// A container that keeps its children, as the real one does
const children = [];
const container = {
    appendChild(n) { n.parentNode = container; children.push(n); },
    removeChild(n) { n.parentNode = null; children.splice(children.indexOf(n), 1); },
    querySelectorAll: (sel) => (sel === '.notification' ? [...children] : [])
};
function el() {
    const parts = {};
    return {
        classList: { add() {}, remove() {} }, style: {}, parentNode: null,
        set innerHTML(v) { this.html = v; },
        querySelector(sel) {
            return parts[sel] || (parts[sel] = { style: {}, nodes: [], addEventListener(_e, fn) { this.click = fn; },
                appendChild(n) { this.nodes.push(n); } });
        }
    };
}
globalThis.document = { getElementById: (id) => (id === 'notification-container' ? container : null), createElement: el,
    createTextNode: (text) => ({ text }) };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Info toasts paint RECENT_TOAST_MS after the call and the call returns null until then: wait
// past the paint, then take the drawn element from the container.
const settle = () => wait(T.RECENT_TOAST_MS + 30);
const HINT = 'The screen is locked. Wait for Chris to come back and unlock it.';

test('the same message, type and title while still on screen: one toast, and the same element comes back', async () => {
    T.gameAlert(HINT, 'info', '', 400);
    T.gameAlert(HINT, 'info', '', 400);
    T.showNotification(HINT, 'info', '', 400);
    await settle();
    assert.equal(children.length, 1, 'three quick calls, one toast');
    const first = children[0];
    // Raised again once it is drawn: the call is deferred (returns null) and the paint finds the
    // toast on screen, so the same element stays the only one
    T.gameAlert(HINT, 'info', '', 400);
    T.showNotification(HINT, 'info', '', 400);
    await settle();
    assert.equal(children.length, 1);
    assert.equal(children[0], first, 'the same element');
    assert.equal(T.findShownDuplicate(container, HINT, 'info', ''), first);
    await wait(900);
    assert.equal(children.length, 0, 'it still goes away');
});

test('a different message, type or title is its own toast', async () => {
    T.gameAlert(HINT, 'info', '', 300);
    T.gameAlert('Requires key', 'info', '', 300);
    T.gameAlert(HINT, 'warning', '', 300);   // not 'error': a timed error lasts at least 5 s
    T.gameAlert(HINT, 'info', 'Locked', 300);
    await settle();
    // Three on screen: two info toasts fill the places, the warning shows at once, and the
    // fourth (info) waits its turn (UX access R2, toast queue)
    assert.equal(children.length, 3);
    assert.equal(T.waitingToastCount(), 1);
    await wait(1400);
    assert.equal(T.waitingToastCount(), 0);
    assert.equal(children.length, 0);
});

test('the repeat restarts the countdown and the progress bar, with the new duration', async () => {
    // 600 ms (not 300): the repeat paints RECENT_TOAST_MS after its call and must find this one up
    T.gameAlert(HINT, 'info', '', 600);
    await settle();
    const toast = children[0];
    const bar = toast.querySelector('.notification-progress');
    await wait(100);
    assert.equal(bar.style.width, '0%', 'the bar was running down');
    const widths = [];   // the bar's width is set to 100% and then, 10 ms on, to 0% again: record the writes
    let w = bar.style.width;
    Object.defineProperty(bar.style, 'width', { get: () => w, set: (v) => { widths.push(v); w = v; } });
    const before = toast._toast.shownAt;
    T.gameAlert(HINT, 'info', '', 500);
    await settle();   // the repeat paints: the countdown restarts
    assert.equal(widths[0], '100%', 'back to full');
    assert.equal(bar.style.transition, 'width 500ms linear');
    assert.equal(toast._toast.duration, 500);
    assert.ok(toast._toast.shownAt >= before);
    assert.equal(children.length, 1, 'one toast');
    await wait(300);   // past the first timer (600 ms after the first paint): it would have removed it
    assert.equal(children.length, 1, 'still up: the first timer was replaced');
    await wait(600);
    assert.equal(children.length, 0);
});

test('a toast that is closing is not reused: the next one is new', async () => {
    T.gameAlert(HINT, 'info', '', 5000);
    await settle();
    const first = children[0];
    first.querySelector('.notification-close').click();   // closing: 300 ms fade
    T.gameAlert(HINT, 'info', '', 300);
    await settle();
    const second = children.find((c) => c !== first);
    assert.ok(second, 'a new toast was drawn');
    assert.notEqual(second, first);
    await wait(700);
    assert.equal(children.length, 0, 'the closed toast\'s 5 s timer is gone with it');
});

test('a toast that stays until closed and a timed one are not duplicates of each other', async () => {
    T.gameAlert(HINT, 'info', '', 0);
    await settle();
    const stay = children[0];
    T.gameAlert(HINT, 'info', '', 200);
    await settle();
    const timed = children.find((c) => c !== stay);
    assert.ok(timed, 'the timed one is its own toast');
    assert.notEqual(timed, stay);
    T.gameAlert(HINT, 'info', '', 0);
    await settle();
    assert.deepEqual(children.filter((c) => c === stay || c._toast.duration === 0), [stay], 'two that stay are one');
    await wait(600);
    assert.deepEqual(children, [stay]);
    T.removeNotification(stay);
    await wait(400);
    assert.equal(children.length, 0);
});

test('findShownDuplicate: no container, or one with no query, finds nothing (first render before the DOM is ready)', () => {
    assert.equal(T.findShownDuplicate(null, 'a', 'info', ''), null);
    assert.equal(T.findShownDuplicate({ appendChild() {} }, 'a', 'info', ''), null);
});

// Code review R2, E-m5: a toast that holdRecentNotifications has pulled back behind a
// panel is on its way out, so the next identical call must make a new one.
test('a toast pulled back behind a panel is not reused', async () => {
    // The first lasts 1000 ms (not 300) so that it is still up when the second paints, 300 ms later
    T.gameAlert(HINT, 'info', '', 1000);
    await settle();
    const first = children[0];
    first._toast.pulled = true;
    T.gameAlert(HINT, 'info', '', 300);
    await settle();
    const second = children.find((c) => c !== first);
    assert.ok(second, 'a new element, not the pulled one');
    assert.notEqual(second, first, 'a new element, not the pulled one');
    assert.equal(children.length, 2);
    assert.equal(T.findShownDuplicate(container, HINT, 'info', ''), second);
    await wait(1500);
    assert.equal(children.length, 0);
});

// Lab networks review R2 n1: a toast carrying author text (the unplug toast's host labels)
// renders as plain text: the markup holds no message, and the text goes in as text nodes.
test('plain text (the default, and with plainText): the title and message go in as text, never as markup', async () => {
    const label = '<img src=x onerror=alert(1)>';
    T.gameAlert(`Your session on ${label} ended.\nSecond line`, 'info', `Host ${label}`, 300, { plainText: true });
    T.gameAlert(`Plain ${label}`, 'info', '', 300);
    await settle();
    const [toast, byDefault] = children;
    assert.ok(!toast.html.includes(label), 'no author text in the markup');
    assert.equal(toast.querySelector('.notification-title').textContent, `Host ${label}`);
    const nodes = toast.querySelector('.notification-message').nodes;
    assert.deepEqual(nodes.filter((n) => 'text' in n).map((n) => n.text), [`Your session on ${label} ended.`, 'Second line']);
    assert.equal(nodes.length, 3, 'a line break element between the two lines');
    assert.equal(toast._toast.html, false);
    assert.ok(!byDefault.html.includes(label), 'plain text without any option too (review R4 M1)');
    await wait(700);   // two toasts on screen at most: let these go before the third
    T.gameAlert(`Marked <b>up</b>`, 'info', '', 300, { html: true });
    await settle();
    const markup = children[0];
    assert.ok(markup.html.includes('<b>up</b>'), 'html: true keeps the markup path');
    await wait(700);
    assert.equal(children.length, 0);
});
