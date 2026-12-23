// Toast pile-up control (m09 blind run: four or five toasts stacked over the view), after the
// R1 review: only a toast raised with options.low is ever dropped, cut short or closed early;
// teaching lines, hints, verbatim and whole toasts wait their turn with their full time; every
// timed toast pauses on hover and focus. Real notifications.js on jsdom.
// Run with: bin/test-js test/js/toast-pileup.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = process.env.SWEEP_JS_ROOT || join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
// jsdom has no PointerEvent; the module listens to pointer events when the page has them
dom.window.PointerEvent = class extends dom.window.MouseEvent {
    constructor(type, init = {}) { super(type, init); this.pointerType = init.pointerType || ''; }
};
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const T = await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
const L = await import(pathToFileURL(join(js, 'systems/bark-lifetime.js')).href);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Info and success toasts paint RECENT_TOAST_MS after the call (they return null); wait that out
const PAINT = T.RECENT_TOAST_MS + 30;
const settle = () => wait(PAINT);
const elOf = (m) => els().find((e) => e._toast.message === m);
const raise = async (...a) => { T.showNotification(...a); await settle(); return elOf(a[0]); };
const raiseAll = async (list) => { list.forEach((a) => T.showNotification(...a)); await settle(); };
const container = () => document.getElementById('notification-container');
const els = () => [...container().querySelectorAll('.notification')];
const messages = () => els().map((e) => e._toast.message);
const reset = () => { container().innerHTML = ''; T.clearWaitingToasts(); };
const old = (el, ms) => { el._toast.shownAt = Date.now() - ms; };
const pointerAt = (x, y, pointerType = 'mouse') => document.dispatchEvent(new dom.window.PointerEvent('pointermove', { clientX: x, clientY: y, pointerType, bubbles: true }));
const mouseAt = (x, y) => pointerAt(x, y, 'mouse');
const live = () => document.getElementById('toast-live-polite')?.textContent;

test('dwellForBacklog: shortens only low-priority timed toasts with a backlog', () => {
    assert.equal(T.dwellForBacklog('info', 5000, 0, true), 5000);
    assert.equal(T.dwellForBacklog('info', 5000, 1, true), 5000);
    assert.equal(T.dwellForBacklog('success', 5000, 2, true), T.SHORT_DWELL_MS);
    assert.equal(T.dwellForBacklog('info', 5000, 4, true), T.SHORTEST_DWELL_MS);
    assert.equal(T.dwellForBacklog('info', 1000, 4, true), 1000, 'never lengthened');
    assert.equal(T.dwellForBacklog('error', 5000, 6, true), 5000);
    assert.equal(T.dwellForBacklog('info', 0, 6, true), 0, 'stay-until-closed is kept');
    assert.equal(T.dwellForBacklog('info', 9000, 6), 9000, 'not marked low: never shortened');
    assert.equal(T.dwellForBacklog('info', 9000, 6, false, 'a hint'), 9000);
    const long = Array(20).fill('word').join(' ');
    assert.equal(T.dwellForBacklog('info', 9000, 6, true, long), 5000, 'floor of 250 ms a word');
});

test('isLowPriorityToast: only an explicit options.low, never teaching or copy-able content', () => {
    assert.equal(T.isLowPriorityToast('info', ''), false, 'untitled info is not low any more');
    assert.equal(T.isLowPriorityToast('info', '', { low: true }), true);
    assert.equal(T.isLowPriorityToast('success', 'x', { low: true }), true);
    assert.equal(T.isLowPriorityToast('error', '', { low: true }), false);
    for (const o of ['brief', 'immediate', 'whole', 'verbatim', 'hint', 'keep']) {
        assert.equal(T.isLowPriorityToast('info', '', { low: true, [o]: true }), false, o);
    }
});

test('pickLowPriorityDrops: only low ones go, a long line of hints loses nothing', () => {
    const low = (m) => [m, 'info', '', 1, false, { low: true }];
    const hint = (m) => [m, 'info', '', 1, false, {}];
    const q = [low('a'), hint('h1'), low('b'), hint('h2'), low('c'), hint('h3')];
    assert.deepEqual(T.pickLowPriorityDrops(q, 4), [0, 2]);
    assert.deepEqual(T.pickLowPriorityDrops([1, 2, 3, 4, 5, 6].map((n) => hint('t' + n)), 4), [], 'nothing lost');
    const teach = [1, 2, 3, 4, 5].map((n) => [`t${n}`, 'info', '', 1, false, { whole: true, low: true }]);
    assert.deepEqual(T.pickLowPriorityDrops(teach, 4), [], 'whole is never dropped even if marked low');
});

test('pickEvictable: a low readable toast only; not hinted, held or stepped aside', () => {
    const now = 100000;
    const e = (o) => ({ type: 'info', shownAt: now - 5000, duration: 5000, low: true, ...o });
    assert.equal(T.pickEvictable([e({}), e({})], now), null, 'room left');
    const three = (first) => [first, e({}), e({})];
    const f = e({});
    assert.equal(T.pickEvictable(three(f), now), f);
    assert.equal(T.pickEvictable(three(e({ low: false })).map((x, i) => i ? e({ low: false }) : x), now), null, 'not low');
    assert.equal(T.pickEvictable([e({ held: true }), e({ yieldLeft: 3000 }), e({ shownAt: now - 800 })], now), null);
    assert.equal(T.pickEvictable([e({ type: 'error' }), e({ duration: 0 }), e({ shownAt: now - 800 })], now), null);
});

test('an immediate toast past the ceiling closes the oldest readable low toast', async () => {
    reset();
    await raiseAll([['a', 'info', '', 60000, { low: true }], ['b', 'info', '', 60000, { low: true }], ['Done', 'success', '', 60000, { brief: true }]]);
    assert.deepEqual(messages(), ['a', 'b', 'Done']);
    els().forEach((el) => old(el, 3000));
    T.showNotification('Card saved', 'success', 'Card copied', 60000, { immediate: true });
    await wait(PAINT + 400);
    assert.deepEqual(messages(), ['b', 'Done', 'Card saved']);
    reset();
});

test('M1/B2: eviction never closes a verbatim, whole, hint or unmarked toast', async () => {
    reset();
    await raiseAll([['p4ss word', 'info', '', 60000, { verbatim: true, low: true }], ['teach line', 'info', '', 60000, { whole: true }], ['Done', 'success', '', 60000, { brief: true }]]);
    els().forEach((el) => old(el, 5000));
    T.showNotification('Saved', 'success', 'Copied', 60000, { immediate: true });
    await wait(PAINT + 400);
    assert.deepEqual(messages(), ['p4ss word', 'teach line', 'Done', 'Saved'], 'all kept; the ceiling is soft');
    reset();
});

test('a toast that went stale while it stood aside is dropped, not brought back; one still true comes back', async () => {
    reset();
    let down = false;
    T.showNotification('Guard turns on you!', 'warning', '', 60000, { whole: true, staleIf: () => down });
    await wait(PAINT + 50);
    const [el] = els();
    el._onLaneYield(true);
    el._onLaneYield(false);
    assert.equal(el._toast.closing, undefined, 'still true: back with its countdown');
    el._onLaneYield(true);
    down = true;
    el._onLaneYield(false);
    assert.equal(el._toast.closing, true, 'stale: closed');
    assert.equal(el.style.display, 'none', 'and not seen again');
    reset();
});

test('M2: a toast hud-lanes stepped aside is not evicted', async () => {
    reset();
    await raiseAll([['a', 'info', '', 60000, { low: true }], ['b', 'info', '', 60000, { low: true }], ['Done', 'success', '', 60000, { brief: true }]]);
    const [a, b] = els();
    els().forEach((el) => old(el, 5000));
    a._onLaneYield(true);
    assert.notEqual(a._yieldLeft, null);
    T.showNotification('Saved', 'success', 'Copied', 60000, { immediate: true });
    await wait(PAINT + 400);
    assert.ok(messages().includes('a'), 'the stepped-aside toast stays');
    assert.ok(!messages().includes('b'), 'the next readable low one went');
    reset();
});

test('B1: a long line of hints and teach lines loses none and shortens none', async () => {
    reset();
    await raiseAll([['s1', 'info', 'One', 60000], ['s2', 'info', 'Two', 60000]]);
    const first = els();
    ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].forEach((m) => T.showNotification(m, 'info', '', 12000));
    T.showNotification('teach', 'info', '', 8000, { whole: true });
    await settle();
    assert.equal(T.waitingToastCount(), 7, 'every one waits its turn');
    for (const el of first) assert.equal(el._countdownMs, 60000, 'shown toasts keep their time');
    reset();
});

test('B1: a long line of low asides drops the oldest low ones and the region ends with every message, important first', async () => {
    reset();
    await wait(20);
    T.showNotification('s1', 'info', 'One', 60000);
    T.showNotification('s2', 'info', 'Two', 60000);
    ['aside one', 'aside two', 'aside three', 'aside four', 'aside five'].forEach((m) => T.showNotification(m, 'info', '', 5000, { low: true }));
    T.showNotification('Flag accepted', 'success', 'Flag', 5000);
    await settle();
    assert.equal(T.waitingToastCount(), 4);
    await wait(200);
    const text = live();
    assert.ok(text.includes('s1') && text.includes('s2'), `R2 B1: the shown toasts are in the settled region: ${text}`);
    assert.ok(text.includes('Also: aside one; aside two.'), `the dropped asides are folded in after them: ${text}`);
    assert.ok(text.indexOf('s2') < text.indexOf('Also:'), 'shown first, dropped after');
    assert.equal(text.split('aside one').length - 1, 1, 'once');
    // the waiting toasts are announced as they are shown, together when they render together
    els().forEach((el) => T.removeNotification(el));
    await wait(450);
    const later = live();
    assert.ok(later.includes('aside three'), `the next ones are announced as they show: ${later}`);
    reset();
});

test('R2 B1: two titled toasts rendered in one tick are both in the region after one frame', async () => {
    reset();
    await wait(20);
    T.showNotification('first body', 'success', 'Task Complete', 5000);
    T.showNotification('second body', 'info', 'Intel', 5000);
    await settle();
    await wait(200);
    const text = live();
    assert.ok(text.includes('first body') && text.includes('second body'), text);
    assert.ok(text.indexOf('first body') < text.indexOf('second body'));
    reset();
});

test('R2 B1: composeAnnouncement puts important first, low next, dropped folded into Also', () => {
    const t = T.composeAnnouncement([
        { text: 'low shown', low: true }, { text: 'Dropped the mug', dropped: true },
        { text: 'Teach line.' }, { text: 'Someone is in the way.', dropped: true }]);
    assert.equal(t, 'Teach line. low shown. Also: Dropped the mug; Someone is in the way.');
});

test('R2 M1: the hold moves when the toast above closes and the toasts slide up', async () => {
    reset();
    await wait(20);
    await raiseAll([['top', 'info', '', 60000], ['middle', 'info', '', 60000], ['bottom', 'success', '', 60000, { brief: true }]]);
    const a = elOf('top'), b = elOf('middle'), c = elOf('bottom');
    const box = (top) => ({ left: 10, right: 110, top, bottom: top + 50, width: 100, height: 50 });
    let slot = { a: 10, b: 70, c: 130 };
    a.getBoundingClientRect = () => box(slot.a);
    b.getBoundingClientRect = () => box(slot.b);
    c.getBoundingClientRect = () => box(slot.c);
    mouseAt(50, 90);
    assert.equal(b._hoverHeld, true);
    assert.ok(b._pausedLeft > 0, 'the middle toast is paused');
    assert.ok(!c._hoverHeld);
    slot = { a: -100, b: 10, c: 70 };   // the top one closes and the rest slide up; the pointer has not moved
    T.removeNotification(a);
    await wait(400);
    assert.equal(b._hoverHeld, false, 'the toast that slid away from the pointer is released');
    assert.equal(b._pausedLeft, null, 'its countdown runs again');
    assert.equal(c._hoverHeld, true, 'the toast now under the pointer is held');
    assert.ok(c._pausedLeft > 0);
    slot = { a: -100, b: 10, c: 300 };
    dom.window.dispatchEvent(new dom.window.Event('resize'));
    assert.equal(c._hoverHeld, false, 'resize tests the pointer again');
    reset();
});

test('R3 m2: a touch-type pointer move sets no hover hold; a mouse one does', async () => {
    reset();
    const el = await raise('held', 'info', '', 60000);
    el.getBoundingClientRect = () => ({ left: 10, right: 110, top: 10, bottom: 60, width: 100, height: 50 });
    pointerAt(50, 30, 'touch');
    assert.ok(!el._hoverHeld, 'a touch is not a hover');
    pointerAt(50, 30, 'pen');
    assert.ok(!el._hoverHeld, 'nor is a pen');
    mouseAt(50, 30);
    assert.equal(el._hoverHeld, true);
    reset();
});

test('R3 n1/n3: verbatim items are joined unaltered, and all-aside batches do not start with Also', () => {
    const t = T.composeAnnouncement([{ text: 'Password' , verbatim: false }, { text: 'Winter2026', verbatim: true }, { text: 'Next line' }]);
    assert.ok(t.includes('Winter2026'), t);
    assert.ok(!t.includes('Winter2026.'), `no full stop added to a verbatim item: ${t}`);
    assert.equal(t, 'Password. \u2014 Winter2026 \u2014 Next line.');
    const v = T.composeAnnouncement([{ text: 'a!', verbatim: true }, { text: 'b.' }]);
    assert.equal(v, 'a! \u2014 b.');
    const d = T.composeAnnouncement([{ text: 'Dropped the mug', dropped: true }, { text: 'Someone is in the way.', dropped: true }]);
    assert.equal(d, 'Dropped the mug; Someone is in the way.');
    assert.ok(!d.startsWith('Also'));
    assert.equal(T.composeAnnouncement([{ text: 'Teach' }, { text: 'mug', dropped: true }, { text: 'door', dropped: true }]), 'Teach. Also: mug; door.');
});

test('R2 m1: a mouseleave on an ordinary element does not release the hold', async () => {
    reset();
    const el = await raise('held', 'info', '', 60000);
    el.getBoundingClientRect = () => ({ left: 10, right: 110, top: 10, bottom: 60, width: 100, height: 50 });
    mouseAt(50, 30);
    assert.equal(el._hoverHeld, true);
    const other = document.createElement('div');
    document.body.appendChild(other);
    other.dispatchEvent(new dom.window.Event('mouseleave'));
    assert.equal(el._hoverHeld, true, 'an element crossing is not the pointer leaving the page');
    document.documentElement.dispatchEvent(new dom.window.Event('mouseleave'));
    assert.equal(el._hoverHeld, false, 'leaving the page releases it');
    reset();
});

test('B2: low toasts on screen get a shorter dwell with a backlog; hints do not', async () => {
    reset();
    await raiseAll([['low', 'info', '', 60000, { low: true }], ['hint', 'info', '', 60000]]);
    const [lowEl, hintEl] = els();
    T.showNotification('w1', 'success', 'Three', 5000);
    T.showNotification('w2', 'success', 'Four', 5000);
    await settle();
    assert.equal(lowEl._countdownMs, T.SHORT_DWELL_MS);
    assert.equal(hintEl._countdownMs, 60000);
    reset();
});

test('m4: a low toast that waited its turn is not shortened again', async () => {
    reset();
    await raiseAll([['s1', 'info', 'One', 60000], ['s2', 'info', 'Two', 60000]]);
    await raise('late', 'info', '', 9000, { low: true });
    els()[0]._toast.shownAt = 0;
    T.removeNotification(els()[0]);
    await wait(400);
    const late = els().find((e) => e._toast.message === 'late');
    assert.ok(late);
    assert.equal(late._toast.duration, 9000);
    reset();
});

test('B2: hover and focus pause the countdown and it carries on with the time left', async () => {
    reset();
    const el = await raise('read me slowly', 'info', '', 700);
    await wait(250);
    el.getBoundingClientRect = () => ({ left: 10, right: 110, top: 10, bottom: 60, width: 100, height: 50 });
    mouseAt(50, 30);
    assert.ok(el._pausedLeft > 0 && el._pausedLeft < 700);
    const left = el._pausedLeft;
    await wait(900);
    assert.equal(el._toast.closing, undefined, 'still up well past its time');
    mouseAt(-1, -1);
    assert.equal(el._pausedLeft, null);
    await wait(left + 700);
    assert.equal(el._toast.closing, true, 'closes after the rest of its time');
    reset();
    const el2 = await raise('focus me', 'info', '', 400);
    el2.dispatchEvent(new dom.window.Event('focusin'));
    el2.getBoundingClientRect = () => ({ left: 10, right: 110, top: 10, bottom: 60, width: 100, height: 50 });
    mouseAt(50, 30);
    mouseAt(-1, -1);
    await wait(700);
    assert.equal(el2._toast.closing, undefined, 'focus still holds it');
    el2.dispatchEvent(new dom.window.Event('focusout'));
    await wait(1100);
    assert.equal(el2._toast.closing, true);
    reset();
});

test('B2: the pointer over a click-through toast body pauses it, by position', async () => {
    reset();
    const el = await raise('under the pointer', 'info', '', 600);
    el.getBoundingClientRect = () => ({ left: 10, right: 110, top: 10, bottom: 60, width: 100, height: 50 });
    mouseAt(50, 30);
    assert.ok(el._pausedLeft > 0);
    await wait(900);
    assert.equal(el._toast.closing, undefined, 'held past its time');
    mouseAt(500, 500);
    assert.equal(el._pausedLeft, null);
    await wait(1200);
    assert.equal(el._toast.closing, true);
    reset();
});

test('M4: toasts held behind a panel and released together all appear, full time, in order', async () => {
    reset();
    window.MinigameFramework = { currentMinigame: {} };
    T.showNotification('teach: keep this key safe', 'info', '', 8000, { whole: true });
    ['hint 1', 'hint 2', 'hint 3'].forEach((m) => T.showNotification(m, 'info', '', 7000));
    T.showNotification('find: creds saved', 'info', '', 7000, { whole: true });
    T.showNotification('aside', 'info', '', 2500, { low: true });
    assert.deepEqual(messages(), [], 'held behind the panel');
    delete window.MinigameFramework;
    await wait(700);
    const seen = new Set(messages());
    // Six held, two of them whole: the four others are foldable and the low aside folds into one
    // "+1 earlier update" toast. Shown now or waiting: the two whole lines, the three hints and the
    // fold toast (the line drops only low toasts, and only over its cap)
    assert.ok(seen.has('hint 1') || T.waitingToastCount() > 0, 'the hints are kept');
    assert.ok(!seen.has('aside'), 'the low aside folded first');
    assert.ok(seen.has('teach: keep this key safe') || T.waitingToastCount() > 0, 'whole lines are not folded');
    const foldTotal = seen.size + T.waitingToastCount();
    assert.equal(foldTotal, 6, 'five kept toasts plus one fold toast');
    assert.equal([...seen].filter((m) => m.startsWith('+')).length <= 1, true, 'one fold toast drawn at most');
    const durations = els().filter((e) => e._toast.message !== 'aside' && !e._toast.message.startsWith('+')).map((e) => e._countdownMs);
    for (const d of durations) assert.ok(d >= 7000, `full dwell kept (${d})`);
    while (T.waitingToastCount() > 0 && els().length) { els().forEach((e) => T.removeNotification(e)); await wait(450); }
    reset();
});

test('M4: phone compact mode (one place) queues hints with their full time', async () => {
    reset();
    document.body.classList.add('hud-compact');
    T.showNotification('first', 'info', '', 9000);
    ['second', 'third', 'fourth', 'fifth', 'sixth'].forEach((m) => T.showNotification(m, 'info', '', 9000));
    await settle();
    assert.equal(els().length, 1);
    assert.equal(T.waitingToastCount(), 5, 'nothing dropped on a phone');
    reset();
    document.body.classList.remove('hud-compact');
});

test('M4/M5: bark budget counts timed toasts only and keeps at least one text', async () => {
    assert.equal(L.barkMaxVisible(0), 3);
    assert.equal(L.barkMaxVisible(1), 3);
    assert.equal(L.barkMaxVisible(2), 2);
    assert.equal(L.barkMaxVisible(3), 1);
    assert.equal(L.barkMaxVisible(9), 1);
    reset();
    T.showNotification('stay open', 'info', '', 0);
    T.showNotification('stay open too', 'info', '', 0);
    T.showNotification('timed', 'info', '', 9000);
    await settle();
    assert.equal(window.shownToastCount(), 1, 'stay-open toasts are not counted');
    assert.equal(L.barkMaxVisible(window.shownToastCount()), 3, 'so the phone stack keeps its three');
    reset();
});

test('R2: batched announcements are cleared after ANNOUNCE_CLEAR_MS, with a token guarding newer writes', async () => {
    reset();
    await wait(20);
    T.showNotification('one', 'info', 'A', 60000);
    T.showNotification('two', 'info', 'B', 60000);
    await settle();
    await wait(200);
    assert.ok(live().includes('one') && live().includes('two'));
    await wait(T.ANNOUNCE_CLEAR_MS + 200);
    assert.equal(live(), '', 'the joined text leaves the region');
    reset();
});

// A fold toast a panel pulls back keeps its count: it folds again as its updates, not as one (m3)
test('a pulled-back fold toast keeps its count when it folds again', async () => {
    reset();
    window.MinigameFramework = { currentMinigame: {} };
    for (let i = 1; i <= 6; i++) T.showNotification(`update ${i}`, 'info', '', 4000);
    delete window.MinigameFramework;
    // the fold toast comes after the kept three, so it waits its turn for a place
    let fold = null;
    for (let i = 0; i < 200 && !fold; i++) { await wait(50); fold = els().find((e) => e._toast.message.startsWith('+')); }
    assert.ok(fold, 'a fold toast was drawn');
    assert.equal(fold._toast.message, '+3 earlier updates (see Objectives)');
    assert.equal(fold._toast.foldCount, 3);
    // a panel opens at once: the toast is pulled back with its count
    window.MinigameFramework = { currentMinigame: {} };
    T.holdRecentNotifications(Date.now());
    for (let i = 7; i <= 10; i++) T.showNotification(`update ${i}`, 'info', '', 4000);
    delete window.MinigameFramework;
    let all = [];
    let second;
    for (let i = 0; i < 300 && !second; i++) {
        await wait(50);
        for (const e of els()) if (!all.includes(e._toast.message)) all.push(e._toast.message);
        second = all.find((m) => m.startsWith('+'));
    }
    assert.ok(second, 'a fold toast again');
    const n = Number(/^\+(\d+)/.exec(second)[1]);
    const real = all.filter((m) => m.startsWith('update')).length + T.waitingToastCount();   // waiting ones are real updates too
    assert.equal(n + real, 10, `ten updates in all: ${n} folded and ${real} shown (${all.join(' / ')})`);
    while (T.waitingToastCount() > 0 && els().length) { els().forEach((e) => T.removeNotification(e)); await wait(450); }
    reset();
});

// R2 M1: a scenario hint (options.hint) or kept toast a panel pulls back keeps that, so a later burst
// does not fold it
test('M1: a pulled-back hint toast survives a 10-toast held burst', async () => {
    reset();
    T.showNotification('Find the key in the lab', 'info', 'Intelligence Received', 8000, { hint: true });
    assert.deepEqual(messages(), [], 'not painted yet: the panel opens inside the first-paint deferral');
    window.MinigameFramework = { currentMinigame: {} };
    assert.equal(T.holdRecentNotifications(Date.now()), 1, 'pulled back');
    for (let i = 1; i <= 10; i++) T.showNotification(`update ${i}`, 'info', '', 4000);
    delete window.MinigameFramework;
    const seen = new Set();
    let fold = false;
    for (let i = 0; i < 300 && !(seen.has('Find the key in the lab') && fold); i++) {
        await wait(50);
        for (const e of els()) { seen.add(e._toast.message); if (e._toast.message.startsWith('+')) fold = true; }
        els().forEach((e) => { if (e._toast.message !== 'Find the key in the lab' && !e._toast.message.startsWith('+')) T.removeNotification(e); });
    }
    assert.ok(seen.has('Find the key in the lab'), 'the hint was shown again, not folded');
    assert.ok(fold, 'the plain updates folded');
    while (T.waitingToastCount() > 0 && els().length) { els().forEach((e) => T.removeNotification(e)); await wait(450); }
    reset();
});
