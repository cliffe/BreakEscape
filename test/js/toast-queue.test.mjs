// UX access R2 (finding 12): at most two toasts on screen. A further info or success toast
// waits and shows as one goes; warnings and errors show at once; a waiting toast raised
// again is not queued twice; a waiting toast that comes up while a panel is open joins the
// held queue instead of showing over the panel.
// Run with: node test/js/toast-queue.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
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
    .split("'../utils/overlay-open.js'").join(`'${dataUrl('export const fullScreenPanelOpen = () => globalThis.__panelOpen === true;')}'`)));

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
const messages = () => children.map((c) => c._toast.message);
// Info and success toasts paint RECENT_TOAST_MS after the call and return null; wait that out
const paint = () => wait(T.RECENT_TOAST_MS + 30);
const shownEl = (m) => children.find((c) => c._toast.message === m);

test('the limit is two', () => { assert.equal(T.MAX_SHOWN_TOASTS, 2); });

test('a third info or success toast waits, then shows as the first goes, in order', async () => {
    T.showNotification('one', 'info', '', 200);
    T.showNotification('two', 'success', '', 600);
    T.showNotification('three', 'info', '', 200);
    T.showNotification('four', 'success', '', 200);
    assert.deepEqual(messages(), [], 'nothing painted before the deferral ends');
    await paint();
    assert.deepEqual(messages(), ['one', 'two']);
    assert.equal(T.waitingToastCount(), 2);
    await wait(600);   // 'one' gone (200 ms + 300 ms fade): 'three' takes its place
    assert.deepEqual(messages(), ['two', 'three']);
    assert.equal(T.waitingToastCount(), 1);
    await wait(1500);
    assert.equal(children.length, 0);
    assert.equal(T.waitingToastCount(), 0);
});

test('an immediate toast (action feedback) shows at once, past the limit', async () => {
    // a and b stay up past c's deferred paint, so c meets a full lane (they were 300 ms before the deferral)
    T.showNotification('a', 'info', '', 800);
    T.showNotification('b', 'info', '', 800);
    T.showNotification('Card saved', 'success', 'Card copied', 300, { immediate: true });
    await paint();
    const late = shownEl('Card saved');
    assert.ok(late, 'rendered, not queued');
    assert.equal(T.waitingToastCount(), 0);
    assert.deepEqual(messages(), ['a', 'b', 'Card saved']);
    T.showNotification('c', 'success', '', 300);
    await paint();
    assert.ok(!messages().includes('c'), 'an ordinary toast still waits: not painted over the limit');
    assert.equal(T.waitingToastCount(), 1, 'it joined the waiting line');
    await wait(2500);
    assert.equal(children.length, 0);
    assert.equal(T.waitingToastCount(), 0);
});

// Code review R1 M1: the pull-back when a panel opens rebuilt the options without immediate, so
// "Card copied" replayed after the chat closed was queued behind other toasts again.
// A toast is only pulled back while it is still deferred (a panel within RECENT_TOAST_MS of the raise):
// it goes into the hold unpainted with its options, and replays from there.
test('an immediate toast pulled back by a panel is replayed immediate: past the limit, at once', async () => {
    // Two others hold the places when the immediate toast arrives (all three raised in one tick)
    T.showNotification('a', 'info', '', 60000);
    T.showNotification('b', 'info', '', 60000);
    T.showNotification('Card saved', 'success', 'Card copied', 300, { immediate: true, whole: true });
    assert.deepEqual(messages(), [], 'none painted yet: the panel opens inside the deferral');
    globalThis.__panelOpen = true;
    assert.equal(T.holdRecentNotifications(), 3, 'all three taken into the hold, so the places are taken again on the replay');
    assert.equal(children.length, 0);
    globalThis.__panelOpen = false;
    await wait(400);   // the hold polls every 300 ms
    assert.deepEqual(messages(), ['a', 'b', 'Card saved'], 'replayed at once, not queued behind a and b');
    const a = shownEl('a'), b = shownEl('b');
    assert.equal(children[2]._toast.immediate, true);
    assert.equal(children[2]._toast.whole, true);
    assert.equal(T.waitingToastCount(), 0);
    T.removeNotification(a); T.removeNotification(b);
    await wait(1200);
    assert.equal(children.length, 0);
});

test('warnings and errors show at once, past the limit', async () => {
    T.showNotification('a', 'info', '', 200);
    T.showNotification('b', 'info', '', 200);
    await paint();
    T.showNotification('careful', 'warning', '', 200);
    T.showNotification('no', 'error', '', 0);
    assert.deepEqual(messages(), ['a', 'b', 'careful', 'no']);
    T.removeNotification(children[3]);
    await wait(700);
    assert.equal(children.length, 0);
});

test('the same waiting toast raised again waits once', async () => {
    T.showNotification('a', 'info', '', 200);
    T.showNotification('b', 'info', '', 200);
    T.showNotification('Task complete', 'success', 'Task', 200);
    T.showNotification('Task complete', 'success', 'Task', 200);
    await paint();
    assert.equal(T.waitingToastCount(), 1);
    await wait(1200);
    assert.equal(children.length, 0);
});

test('a waiting toast that comes up while a panel is open is held for the panel, not shown over it', async () => {
    T.showNotification('a', 'info', '', 200);
    T.showNotification('b', 'info', '', 200);
    T.showNotification('later', 'info', '', 200);
    await paint();   // a and b are up and 'later' waits; the panel opens after that
    globalThis.__panelOpen = true;
    await wait(700);
    assert.equal(children.length, 0, 'nothing shows over the panel');
    assert.equal(T.waitingToastCount(), 0, 'moved to the held queue');
    globalThis.__panelOpen = false;
    await wait(500);   // the hold polls every 300 ms
    assert.deepEqual(messages(), ['later']);
    await wait(700);
    assert.equal(children.length, 0);
});

// Code review R1 M2: a toast that stays until closed takes no place, and no toast waits
// longer than MAX_TOAST_WAIT_MS.
test('a Key Ring toast held open does not take a place: two task toasts still show at once', async () => {
    T.showNotification('Keys on the ring:\nOffice\nServer room', 'info', 'Key Ring', 0);
    T.showNotification('Find the router', 'success', 'Task Complete', 200);
    T.showNotification('Read the memo', 'success', 'Task Complete', 200);
    await paint();
    const ring = shownEl('Keys on the ring:\nOffice\nServer room');
    assert.ok(ring, 'the Key Ring toast shows');
    const a = shownEl('Find the router'), b = shownEl('Read the memo');
    assert.ok(a && b, 'both task toasts show beside the Key Ring');
    assert.equal(T.waitingToastCount(), 0);
    assert.deepEqual(messages(), ['Keys on the ring:\nOffice\nServer room', 'Find the router', 'Read the memo']);
    await wait(700);
    assert.deepEqual(messages(), ['Keys on the ring:\nOffice\nServer room'], 'the Key Ring stays until closed');
    T.removeNotification(ring);
    await wait(400);
    assert.equal(children.length, 0);
});

test('a duration-0 toast raised with both places taken shows at once', async () => {
    T.showNotification('a', 'info', '', 300);
    T.showNotification('b', 'info', '', 300);
    T.showNotification('Mission brief', 'info', 'Brief', 0);
    await paint();
    const brief = shownEl('Mission brief');
    assert.ok(brief);
    assert.equal(T.waitingToastCount(), 0);
    T.removeNotification(brief);
    await wait(800);
    assert.equal(children.length, 0);
});

test('the wait limit is 4 s', () => { assert.equal(T.MAX_TOAST_WAIT_MS, 4000); });

test('a toast that has waited past the limit shows anyway', async () => {
    T.showNotification('long one', 'info', '', 60000);
    T.showNotification('long two', 'info', '', 60000);
    T.showNotification('late', 'success', '', 200);
    assert.ok(!messages().includes('late'), 'not painted yet');
    await paint();   // the wait limit counts from when it joined the line, at the paint
    const a = shownEl('long one'), b = shownEl('long two');
    assert.equal(T.waitingToastCount(), 1);
    await wait(T.MAX_TOAST_WAIT_MS - 500);
    assert.deepEqual(messages(), ['long one', 'long two'], 'still waiting before the limit');
    await wait(800);
    assert.equal(T.waitingToastCount(), 0);
    assert.deepEqual(messages(), ['long one', 'long two', 'late'], 'shown over the limit');
    T.removeNotification(a); T.removeNotification(b);
    await wait(800);
    assert.equal(children.length, 0);
});

test('toasts waiting when a panel opens are held ahead of toasts raised during it (n2)', async () => {
    T.showNotification('a', 'info', '', 60000);
    T.showNotification('b', 'info', '', 60000);
    T.showNotification('waited', 'info', '', 200);
    await paint();
    const a = shownEl('a'), b = shownEl('b');
    a._toast.shownAt = b._toast.shownAt = Date.now() - 5000;   // read long ago: dismissed when the panel opens
    globalThis.__panelOpen = true;
    T.holdRecentNotifications();
    assert.equal(T.waitingToastCount(), 0, 'moved to the held queue');
    T.showNotification('during', 'info', '', 200);
    await wait(400);
    assert.equal(children.length, 0, 'nothing shows over the panel');
    globalThis.__panelOpen = false;
    await wait(400);
    assert.deepEqual(messages(), ['waited', 'during']);
    await wait(800);
    assert.equal(children.length, 0);
});

test('toasts waiting when a workstation popup holds a new toast stay ahead of it (R2 n1)', async () => {
    T.showNotification('a', 'info', '', 60000);
    T.showNotification('b', 'info', '', 60000);
    T.showNotification('waited', 'info', '', 200);
    await paint();
    const a = shownEl('a'), b = shownEl('b');
    globalThis.__panelOpen = true;   // CyberChef or a lab sheet: no holdRecentNotifications call
    T.showNotification('during', 'info', '', 200);
    assert.equal(T.waitingToastCount(), 0, 'the waiting toast joined the hold first');
    T.removeNotification(a); T.removeNotification(b);
    await wait(400);
    assert.equal(children.length, 0, 'nothing shows over the popup');
    globalThis.__panelOpen = false;
    await wait(400);
    assert.deepEqual(messages(), ['waited', 'during']);
    await wait(800);
    assert.equal(children.length, 0);
});

// Code review R2 m1: one timer per waiting toast showed a whole burst at 4 s, six on screen.
// Only the head of the line has the wait limit now; the rest follow a stagger apart, and
// never more than one over the limit at a time.
test('a burst of six task toasts never puts more than three on screen, and shows each once in order', async () => {
    const order = [];
    const seen = new Set();
    let most = 0;
    const sample = setInterval(() => {
        const live = children.filter((c) => !c._toast.closing);
        most = Math.max(most, live.length);
        live.forEach((c) => { if (!seen.has(c)) { seen.add(c); order.push(c._toast.message); } });
    }, 20);
    for (const n of [1, 2, 3, 4, 5, 6]) T.showNotification('task ' + n, 'success', 'Task Complete', 5000);
    await paint();
    assert.deepEqual(messages(), ['task 1', 'task 2']);
    assert.equal(T.waitingToastCount(), 4);
    await wait(T.MAX_TOAST_WAIT_MS + 200);
    assert.equal(children.filter((c) => !c._toast.closing).length, 3, 'only the head went over the limit at 4 s');
    assert.equal(T.waitingToastCount(), 3);
    while (T.waitingToastCount() > 0) await wait(200);
    await wait(100);
    clearInterval(sample);
    assert.ok(most <= T.MAX_SHOWN_TOASTS + 1, `at most three on screen (saw ${most})`);
    assert.deepEqual(order, ['task 1', 'task 2', 'task 3', 'task 4', 'task 5', 'task 6']);
    children.slice().forEach((c) => T.removeNotification(c));
    await wait(400);
    assert.equal(children.length, 0);
});

// Held-toast review R3 n1 and n3: the pull-back kept `low`, `keep` and `overEpisode` only by luck
// (low was dropped, the other two had no test).
const pullAndReplay = async (options, title = 'x') => {
    T.showNotification('pulled ' + title, 'success', title, 60000, options);
    assert.equal(children.length, 0, 'not painted yet: the panel opens inside the deferral');
    globalThis.__panelOpen = true;
    assert.equal(T.holdRecentNotifications(), 1, 'pulled back');
    assert.equal(children.length, 0);
};
// Wait on a condition rather than a fixed sleep: the hold polls every 300 ms and a removed toast
// leaves children 300 ms later, so a sleep sized to either races the other (this flaked about 1 run in 7).
const until = async (fn, ms = 3000) => {
    const end = Date.now() + ms;
    for (;;) {
        const v = fn();
        if (v || Date.now() > end) return v;
        await wait(20);
    }
};
// The toasts on screen with this text that are not on their way out (a closing toast stays in children for 300 ms)
const live = (message) => children.filter((c) => c._toast.message === message && !c._toast.closing);
// Every toast on screen that is not on its way out: these tests own the whole lane, so a stray second toast fails
const onScreen = () => children.filter((c) => !c._toast.closing).length;
// Clear the stack until it stays empty: a removal frees a place, which paints the next waiting or
// held toast 300 ms later, and that one has to go too.
const clearAll = async () => {
    for (let i = 0; i < 10; i++) {
        children.slice().forEach((c) => T.removeNotification(c));
        await wait(350);
        if (!children.length && T.waitingToastCount() === 0) { await wait(350); if (!children.length) break; }
    }
    assert.equal(children.length, 0);
};

test('n1: a low aside pulled back by a panel is still low when it replays', async () => {
    try {
        await pullAndReplay({ low: true }, 'Dropped key');
        globalThis.__panelOpen = false;
        await wait(700);
        assert.equal(children.length, 1);
        assert.equal(children[0]._toast.low, true);
    } finally {
        globalThis.__panelOpen = false;
        await clearAll();
    }
});

test('n1: a toast that was not low does not become low after a pull-back', async () => {
    try {
        await pullAndReplay({}, 'Task Complete');
        globalThis.__panelOpen = false;
        await wait(700);
        assert.equal(children.length, 1);
        assert.equal(children[0]._toast.low, false);
    } finally {
        globalThis.__panelOpen = false;
        await clearAll();
    }
});

test('n3: keep and hint survive a pull-back', async () => {
    try {
        await pullAndReplay({ keep: true, hint: true }, 'Hint');
        globalThis.__panelOpen = false;
        await wait(700);
        assert.equal(children.length, 1);
        assert.equal(children[0]._toast.keep, true);
        assert.equal(children[0]._toast.hint, true);
    } finally {
        globalThis.__panelOpen = false;
        await clearAll();
    }
});

test('n3: an overEpisode toast pulled back when the kiosk opens shows once over the open kiosk', async () => {
    try {
        await pullAndReplay({ overEpisode: true }, 'Task Complete');
        globalThis.window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner' } };
        await wait(700);   // the kiosk is still open (the panel flag stays on)
        assert.equal(children.length, 1, 'redrawn over the kiosk, not held until it closes');
        assert.equal(children[0]._toast.overEpisode, true);
        assert.equal(children[0]._toast.message, 'pulled Task Complete');
        await wait(700);
        assert.equal(children.length, 1, 'shown once, not pulled or replayed again');
    } finally {
        delete globalThis.window.MinigameFramework;
        globalThis.__panelOpen = false;
        await clearAll();
    }
});

// R2 M1: since the first-paint deferral, the tests above pull a toast that was never painted, which
// copies its args unchanged and never reaches the option copy in holdRecentNotifications. That copy
// only runs for a toast that was painted and then pulled. Two routes paint without a raisedAt:
// the waiting line (a place frees up), and a replay out of the hold. Both are used below.
const paintFromLine = async (message, title, options) => {
    T.showNotification('line one', 'info', '', 60000);
    T.showNotification('line two', 'info', '', 60000);
    T.showNotification(message, 'success', title, 60000, options);
    await paint();
    assert.deepEqual(messages(), ['line one', 'line two'], 'the toast waits for a place');
    children.slice().forEach((c) => T.removeNotification(c));
    for (let i = 0; i < 40 && !shownEl(message); i++) await wait(50);
    const toast = shownEl(message);
    assert.ok(toast, 'painted from the waiting line');
    // The first removal timer paints it; the other removed line can still be in children for a tick
    await until(() => children.length === 1);
    assert.equal(toast._toast.raisedAt, undefined, 'no raisedAt: only a toast painted this way is pulled back');
    return toast;
};
// The panel opens 100 ms after the toast's own paint, so its age is known whatever the sleep before it
const pullPainted = (toast) => {
    globalThis.__panelOpen = true;
    assert.equal(T.holdRecentNotifications(toast._toast.shownAt + 100), 1, 'pulled back after its paint');
    assert.equal(children.length, 0);
};

test('R2 M1: a toast painted from the waiting line and pulled back keeps keep and hint', async () => {
    try {
        const toast = await paintFromLine('painted hint', 'Hint', { keep: true, hint: true });
        pullPainted(toast);
        globalThis.__panelOpen = false;
        const back = await until(() => live('painted hint')[0]);
        assert.ok(back, 'replayed after the panel closed');
        assert.equal(live('painted hint').length, 1);
        assert.equal(onScreen(), 1, 'no other toast on screen');
        assert.equal(back._toast.keep, true);
        assert.equal(back._toast.hint, true);
        assert.equal(back._toast.seen, true, 'replayed once, never pulled again');
    } finally {
        globalThis.__panelOpen = false;
        await clearAll();
    }
});

test('R2 M1: a low aside painted from the waiting line and pulled back is still low', async () => {
    try {
        const toast = await paintFromLine('painted aside', 'Dropped key', { low: true });
        pullPainted(toast);
        globalThis.__panelOpen = false;
        const back = await until(() => live('painted aside')[0]);
        assert.ok(back, 'replayed after the panel closed');
        assert.equal(live('painted aside').length, 1);
        assert.equal(onScreen(), 1, 'no other toast on screen');
        assert.equal(back._toast.low, true);
    } finally {
        globalThis.__panelOpen = false;
        await clearAll();
    }
});

test('R2 M1: an overEpisode toast painted from the waiting line and pulled back shows once over the open kiosk', async () => {
    try {
        const toast = await paintFromLine('painted episode', 'Task Complete', { overEpisode: true });
        pullPainted(toast);
        globalThis.window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner' } };
        // the kiosk is still open (the panel flag stays on)
        const back = await until(() => live('painted episode')[0]);
        assert.ok(back, 'redrawn over the kiosk, not held until it closes');
        assert.equal(back._toast.overEpisode, true);
        await wait(700);   // a second poll or two: it must not be pulled or replayed again
        assert.equal(live('painted episode').length, 1, 'shown once, not pulled or replayed again');
        assert.equal(live('painted episode')[0], back);
        assert.equal(onScreen(), 1, 'no other toast on screen');
    } finally {
        delete globalThis.window.MinigameFramework;
        globalThis.__panelOpen = false;
        await clearAll();
    }
});

// An immediate toast never waits for a place, so it reaches the copy by the other route: pulled
// while deferred, replayed at once from the hold (no raisedAt), then a second panel within 300 ms.
test('R2 M1: an immediate, whole toast replayed from the hold and pulled again keeps immediate and whole', async () => {
    try {
        await pullAndReplay({ immediate: true, whole: true }, 'Card copied');
        globalThis.__panelOpen = false;
        const toast = await until(() => live('pulled Card copied')[0], 700);   // the hold polls every 300 ms: at once is within two polls
        assert.ok(toast, 'replayed at once');
        assert.equal(toast._toast.raisedAt, undefined);
        pullPainted(toast);
        globalThis.__panelOpen = false;
        const again = await until(() => live('pulled Card copied')[0]);
        assert.ok(again, 'replayed again');
        assert.equal(live('pulled Card copied').length, 1);
        assert.equal(onScreen(), 1, 'no other toast on screen');
        assert.equal(again._toast.immediate, true);
        assert.equal(again._toast.whole, true);
        assert.equal(again._toast.seen, true);
    } finally {
        globalThis.__panelOpen = false;
        await clearAll();
    }
});
