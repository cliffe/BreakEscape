// A toast's countdown is paused while the pointer is over it (notifications.js, _hoverHeld). The
// hold used to be re-checked on pointer, resize, scroll, toast show and removal, never after
// ui/hud-lanes.js moved a toast: one inserted over the resting pointer was held, the lanes pass
// moved it clear 8 ms later and it stayed paused for good (live diag). applyLanes now asks
// notifications.js to re-check once, and only when the pass changed a toast's box or classes.
// Real notifications.js and real applyLanes on one jsdom window; jsdom has no layout, so a toast's
// box follows the container's top (its CSS home until the pass writes one).
// Run with: node test/js/toast-hover-after-lanes.test.mjs   (SWEEP_JS_ROOT=<js dir> tries another tree)
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = process.env.SWEEP_JS_ROOT || join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

const R = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
function page({ pointerEvents = true } = {}) {
    const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
    if (pointerEvents) {
        dom.window.PointerEvent = class extends dom.window.MouseEvent {
            constructor(type, init = {}) { super(type, init); this.pointerType = init.pointerType || ''; }
        };
    }
    Object.defineProperty(dom.window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(dom.window, 'innerHeight', { value: 800, configurable: true });
    const page = { dom, homeTop: 300 };
    dom.window.Element.prototype.getBoundingClientRect = function () {
        if (this.classList.contains('notification')) {
            const top = parseFloat(this.parentNode?.style?.top);
            const t = Number.isFinite(top) ? top : page.homeTop;
            return R(800, t, 1200, t + 100);
        }
        return R(0, 0, 0, 0);
    };
    return page;
}

let P = page();
globalThis.window = P.dom.window;
globalThis.document = P.dom.window.document;
const T = await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
const { applyLanes } = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PAINT = T.RECENT_TOAST_MS + 30;
const win = () => P.dom.window;
const doc = () => P.dom.window.document;
const container = () => doc().getElementById('notification-container');
const toast = () => container().querySelector('.notification');
const raise = async (msg) => { T.showNotification(msg, 'error', 'Task', 60000); await wait(PAINT); return toast(); };
const pointer = (x, y, pointerType = 'mouse') => doc().dispatchEvent(new (win().PointerEvent)('pointermove', { clientX: x, clientY: y, pointerType, bubbles: true }));
const leave = () => doc().documentElement.dispatchEvent(new (win().Event)('mouseleave'));
const reset = () => {
    container().innerHTML = '';
    container().style.top = '';
    T.clearWaitingToasts();
    delete win().__hudLanes;
    leave();
    P.homeTop = 300;
};
// Count the calls applyLanes makes to the hook (the real one still runs)
const spy = () => {
    const real = win().refreshToastHover;
    const s = { calls: 0 };
    win().refreshToastHover = (...a) => { s.calls++; return real?.(...a); };
    s.restore = () => { win().refreshToastHover = real; };
    return s;
};

// The pass puts the toast block at the lane top: 86 px on this 1280x800 page with no top bar
const LANE_TOP = 86;

test('d: with no pointer known, a pass sets no hold', async () => {
    reset();
    const el = await raise('first');
    assert.ok(el, 'setup: the toast shows');
    assert.notEqual(el._hoverHeld, true);
    P.homeTop = 120;                       // a pass that moves the toast, over where a pointer could be
    applyLanes(doc(), win());
    assert.equal(container().style.top, `${LANE_TOP}px`, 'setup: the pass moved the block');
    assert.notEqual(el._hoverHeld, true, 'no pointer, no hold');
    assert.equal(el._pausedLeft == null, true, 'still counting down');
    leave();                               // the pointer left the page: -1 again
    applyLanes(doc(), win());
    assert.notEqual(el._hoverHeld, true);
    reset();
});

test('a: a toast held at insert that the pass moves clear is freed and counts down', async () => {
    reset();
    pointer(900, 330);                     // resting inside the toast's first box (300..400)
    const el = await raise('held at insert');
    assert.equal(el._hoverHeld, true, 'setup: held over the resting pointer');
    assert.notEqual(el._pausedLeft, null, 'setup: paused');
    applyLanes(doc(), win());              // moves it to 86..186
    assert.equal(container().style.top, `${LANE_TOP}px`);
    assert.equal(el._hoverHeld, false, 'freed');
    assert.equal(el._pausedLeft, null, 'counting down again');
    assert.ok(el._hideTimer, 'a fresh countdown is set');
    reset();
});

test('b: a toast the pass moves under a resting pointer becomes held', async () => {
    reset();
    P.homeTop = 0;                         // first box 0..100
    pointer(900, 130);
    const el = await raise('moved under');
    assert.notEqual(el._hoverHeld, true, 'setup: not held at insert');
    applyLanes(doc(), win());              // moves it to 86..186
    assert.equal(el._hoverHeld, true, 'held');
    assert.notEqual(el._pausedLeft, null, 'paused');
    reset();
});

test('c: a toast that stays under the pointer after the pass stays held', async () => {
    reset();
    P.homeTop = 90;                        // 90..190 before, 86..186 after
    pointer(900, 130);
    const el = await raise('stays under');
    assert.equal(el._hoverHeld, true, 'setup');
    applyLanes(doc(), win());
    assert.equal(container().style.top, `${LANE_TOP}px`);
    assert.equal(el._hoverHeld, true);
    assert.notEqual(el._pausedLeft, null);
    reset();
});

test('e: a touch tap never sets a hold, before or after a lanes pass', async () => {
    reset();
    pointer(900, 330, 'touch');            // inside the first box
    const el = await raise('tapped');
    assert.notEqual(el._hoverHeld, true, 'pointer events say touch: no hover point');
    applyLanes(doc(), win());
    assert.notEqual(el._hoverHeld, true, 'nor after the pass');
    pointer(900, 130, 'touch');            // and a tap where the toast now is
    applyLanes(doc(), win());
    assert.notEqual(el._hoverHeld, true);
    assert.equal(el._pausedLeft == null, true);
    reset();
});

test('f: the hook runs once for a pass that moved a toast, never for one that moved nothing', async () => {
    reset();
    pointer(900, 330);
    const el = await raise('counted');
    const s = spy();
    applyLanes(doc(), win());              // moved
    assert.equal(s.calls, 1, 'once');
    applyLanes(doc(), win());              // at rest
    applyLanes(doc(), win());
    assert.equal(s.calls, 1, 'not again while nothing moves');
    container().style.top = '500px';       // something else moved the block: the pass puts it back
    applyLanes(doc(), win());
    assert.equal(s.calls, 2, 'moved again: once');
    container().innerHTML = '';            // no toast at all
    P.homeTop = 10;
    applyLanes(doc(), win());
    assert.equal(s.calls, 2, 'no toasts, no call');
    s.restore();
    reset();
});

// Dock overlap (marker: class toast-dock-overlap on the toast, set by hud-lanes.js setDockOverlap). A
// 844x390 page with the dock at 282, one 100 px toast and room for 90: the lone toast overlaps the dock
// and passes taps through, so a pointer resting there is aimed at the dock. Moving the dock down
// gives the toast room, so overlap ends with the toast's own box unchanged: only its class differs.
const shortPage = () => {
    reset();
    Object.defineProperty(win(), 'innerHeight', { value: 390, configurable: true });
    Object.defineProperty(win(), 'innerWidth', { value: 844, configurable: true });
    // The other HUD boxes of toast-short-viewport.test.mjs: the caption fills the space, so there is no clear place
    const add = (id, cls, r) => { const e = doc().createElement('div'); if (id) e.id = id; if (cls) e.className = cls; e._r = r; doc().body.appendChild(e); return e; };
    const extra = [add(null, 'objectives-panel', [22, 16, 498, 68]), add('toggle-buttons-container', '', [700, 16, 830, 72]),
        add('scenario-timer-display', '', [337, 92, 507, 176]), add('hud-info-label', 'visible', [8, 76, 836, 270])];
    const inv = add('inventory-container', '', [290, 282, 420, 370]);
    const dock = add('player-hud-buttons', '', [640, 282, 830, 370]);
    // Both dock boxes move together: dock.top = y
    Object.defineProperty(dock, 'top', { set(y) { dock._r = [640, y, 830, y + 88]; inv._r = [290, y, 420, y + 88]; } });
    const real = win().Element.prototype.getBoundingClientRect;
    win().Element.prototype.getBoundingClientRect = function () {
        if (this._r) { const r = this._r; return R(r[0], r[1], r[2], r[3]); }
        return real.call(this);
    };
    return {
        dock,
        overlapped: () => toast().classList.contains('toast-dock-overlap'),
        done() { win().Element.prototype.getBoundingClientRect = real; [dock, inv, ...extra].forEach((e) => e.remove()); Object.defineProperty(win(), 'innerHeight', { value: 800, configurable: true }); Object.defineProperty(win(), 'innerWidth', { value: 1280, configurable: true }); reset(); }
    };
};
const inBox = (el) => { const t = parseFloat(container().style.top); return { x: 900, y: t + 40 }; };

test('g: a toast in dock overlap is never held under a resting pointer', async () => {
    const S = shortPage();
    const el = await raise('overlap');
    applyLanes(doc(), win());
    assert.equal(S.overlapped(), true, 'setup: the lone tall toast overlaps the dock');
    const p = inBox(el);
    pointer(p.x, p.y);                     // the dock-aimed pointer, genuinely inside the toast's box
    assert.notEqual(el._hoverHeld, true, 'not held');
    assert.equal(el._pausedLeft == null, true, 'still counting down');
    S.done();
});

test('h: overlap ending under a resting pointer holds the toast, through the lanes pass', async () => {
    const S = shortPage();
    const el = await raise('overlap ends');
    applyLanes(doc(), win());
    assert.equal(S.overlapped(), true, 'setup');
    const p = inBox(el);
    pointer(p.x, p.y);
    assert.notEqual(el._hoverHeld, true, 'setup: not held in overlap');
    S.dock.top = 300;                      // dock moves down: room for the toast, same box
    applyLanes(doc(), win());
    assert.equal(S.overlapped(), false, 'overlap cleared by the pass');
    assert.equal(el._hoverHeld, true, 'held again by the pass re-check');
    assert.notEqual(el._pausedLeft, null);
    S.done();
});

test('i: a hold taken before the pass puts the toast into overlap is released by that pass', async () => {
    const S = shortPage();
    S.dock.top = 300;                      // room: the toast is normal
    const el0 = await raise('held first');
    applyLanes(doc(), win());
    assert.equal(S.overlapped(), false, 'setup: no overlap');
    const p = inBox(el0);
    pointer(p.x, p.y);
    assert.equal(el0._hoverHeld, true, 'setup: held');
    S.dock.top = 282;                      // dock rises: overlap
    applyLanes(doc(), win());
    assert.equal(S.overlapped(), true, 'the pass put it into overlap');
    assert.equal(el0._hoverHeld, false, 'hold released');
    assert.equal(el0._pausedLeft, null, 'counting down again');
    S.done();
});

test('j: a normal toast keeps its hover pause on the short page', async () => {
    const S = shortPage();
    S.dock.top = 300;
    const el = await raise('normal');
    applyLanes(doc(), win());
    assert.equal(S.overlapped(), false);
    const p = inBox(el);
    pointer(p.x, p.y);
    assert.equal(el._hoverHeld, true, 'held');
    assert.notEqual(el._pausedLeft, null);
    S.done();
});

test('e (fallback): without pointer events a touch compat mousemove never sets a hold', async () => {
    // A page with no PointerEvent: notifications.js listens to mousemove and skips touch-made ones
    P = page({ pointerEvents: false });
    globalThis.window = P.dom.window;
    globalThis.document = P.dom.window.document;
    const T2 = await import(pathToFileURL(join(js, 'systems/notifications.js')).href + '?no-pointer-events');
    const { applyLanes: apply2 } = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);
    const mouse = (x, y, touch) => {
        const ev = new (win().MouseEvent)('mousemove', { clientX: x, clientY: y, bubbles: true });
        Object.defineProperty(ev, 'sourceCapabilities', { value: { firesTouchEvents: touch } });
        doc().dispatchEvent(ev);
    };
    const raise2 = async (msg) => { T2.showNotification(msg, 'error', 'Task', 60000); await wait(PAINT); return toast(); };
    // install the watcher with a first toast, then start clean
    await raise2('install');
    container().innerHTML = '';
    T2.clearWaitingToasts();

    mouse(900, 330, true);
    const tapped = await raise2('tapped');
    assert.notEqual(tapped._hoverHeld, true, 'a touch compat mousemove is no hover point');
    apply2(doc(), win());
    assert.notEqual(tapped._hoverHeld, true, 'nor after a pass');
    container().innerHTML = '';
    T2.clearWaitingToasts();
    container().style.top = '';

    mouse(900, 330, false);                // a real mouse over the first box: held, then freed by the pass
    const held = await raise2('mouse');
    assert.equal(held._hoverHeld, true, 'control: a real mouse move sets a hold');
    apply2(doc(), win());
    assert.equal(held._hoverHeld, false, 'and the pass frees it');
    container().innerHTML = '';
});
