// MCI J3 (J2 R1 m4): an open screen that shows a route line changes it when a sync lists the object as newly held or
// faded. watchRouteInfo and routeInfoBinderOf run for real (conditional-text.js) in a jsdom window; the state-sync
// half is checked in state-sync.test.mjs-style by calling the real method on a bare StateSync-like object.
// Run with: node test/js/lodge-route-info-live.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.CustomEvent = dom.window.CustomEvent;
window.gameState = { globalVariables: {} };
const ct = await import(dataUrl(readFileSync(join(js, 'utils/conditional-text.js'), 'utf8')
  .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`)));
const ssSrc = readFileSync(join(js, 'state-sync.js'), 'utf8');

const PREVIEW = 'The hall laptop. Its sign-in log may show where people were.';
const lap = () => ({ id: 'lap', routeObject: true, name: 'Laptop', observations: PREVIEW });
const announce = (answer) => {
    // The real method, taken from the class source so a rename or a change of event name fails here
    const m = ssSrc.match(/_announceRouteInfo\(answer\) \{[\s\S]*?\n  \}\n/);
    assert.ok(m, '_announceRouteInfo exists in state-sync.js');
    const fn = new Function(`return ({ ${m[0]} })._announceRouteInfo;`)();
    fn.call({}, answer);
};
function screen() {
    const host = document.getElementById('host');
    host.innerHTML = '<div class="screen"><p data-route-info></p><div class="pc-screen-note" data-route-info></div></div>';
    return host.querySelector('.screen');
}
const lines = (c) => [...c.querySelectorAll('[data-route-info]')].map((n) => n.textContent);
const reset = () => { delete window.routeHeldIds; delete window.routeFadedIds; };

test('an ordinary object gets no binder', () => {
    assert.equal(ct.routeInfoBinderOf({ id: 'x' }), null);
    assert.equal(ct.routeInfoBinderOf(null), null);
    assert.equal(typeof ct.routeInfoBinderOf(lap()), 'function');
});

test('a sync that holds the object changes every route line on the open screen', () => {
    reset();
    const c = screen();
    c.querySelectorAll('[data-route-info]').forEach((n) => { n.textContent = PREVIEW; });
    ct.routeInfoBinderOf(lap())(c);
    window.routeHeldIds = new Set(['lap']);
    announce({ routeHeld: ['lap'] });
    assert.deepEqual(lines(c), [ct.ROUTE_HELD_TEXT, ct.ROUTE_HELD_TEXT]);
});

test('a sync that fades the object shows the faded line; held still wins over faded', () => {
    reset();
    const c = screen();
    ct.routeInfoBinderOf(lap())(c);
    window.routeFadedIds = new Set(['lap']);
    announce({ routeFaded: ['lap'] });
    assert.deepEqual(lines(c), [ct.ROUTE_FADED_TEXT, ct.ROUTE_FADED_TEXT]);
    window.routeHeldIds = new Set(['lap']);
    announce({ routeHeld: ['lap'] });
    assert.deepEqual(lines(c), [ct.ROUTE_HELD_TEXT, ct.ROUTE_HELD_TEXT]);
});

test('a sync that lists another object leaves the line alone', () => {
    reset();
    const c = screen();
    c.querySelectorAll('[data-route-info]').forEach((n) => { n.textContent = PREVIEW; });
    ct.routeInfoBinderOf(lap())(c);
    window.routeHeldIds = new Set(['other']);
    announce({ routeHeld: ['other'] });
    assert.deepEqual(lines(c), [PREVIEW, PREVIEW]);
});

// Counts the route-info listeners on the window (the scratch approach of the J3 R1 review)
function spyListeners() {
    let active = 0;
    const add = window.addEventListener.bind(window);
    const rem = window.removeEventListener.bind(window);
    window.addEventListener = (t, f, o) => { if (t === ct.ROUTE_INFO_EVENT) active += 1; add(t, f, o); };
    window.removeEventListener = (t, f, o) => { if (t === ct.ROUTE_INFO_EVENT) active -= 1; rem(t, f, o); };
    return { count: () => active, restore: () => { window.addEventListener = add; window.removeEventListener = rem; } };
}

test('binding twice on one container does not stack listeners', () => {
    reset();
    const c = screen();
    const bind = ct.routeInfoBinderOf(lap());
    const spy = spyListeners();
    try {
        bind(c); bind(c); bind(c);
        assert.equal(spy.count(), 1, 'one listener however many binds');
        c.__routeInfoOff();
        assert.equal(spy.count(), 0, 'the unbind removes it');
        assert.equal(c.__routeInfoOff, null);
    } finally { spy.restore(); }
});

test('a closed screen stops listening on the next route event, whichever object it names', () => {
    reset();
    const c = screen();
    ct.routeInfoBinderOf(lap())(c);
    c.remove();
    announce({ routeHeld: ['other'] });
    assert.equal(c.__routeInfoOff, null, 'the watch ended once the container left the page');
});

test('opening and closing a screen 10 times leaves 0 listeners (J3 R1 M2)', () => {
    reset();
    const spy = spyListeners();
    try {
        for (let i = 0; i < 10; i++) { const c = screen(); ct.routeInfoBinderOf(lap())(c); c.remove(); }
        assert.equal(spy.count(), 10, 'ten listeners wait for an event until one arrives');
        announce({ routeHeld: ['other'] }); // an unrelated id frees them all
        assert.equal(spy.count(), 0);
        // and an explicit unbind at cleanup frees one at once, with no event
        const c = screen(); ct.routeInfoBinderOf(lap())(c);
        assert.equal(spy.count(), 1);
        c.__routeInfoOff();
        assert.equal(spy.count(), 0);
    } finally { spy.restore(); }
});

test('binding again writes the current line over a stale one (J3 R1 M1)', () => {
    reset();
    const c = screen();
    const bind = ct.routeInfoBinderOf(lap());
    bind(c);
    window.routeHeldIds = new Set(['lap']);
    announce({ routeHeld: ['lap'] });
    // A re-init ("Use a different account") rebuilds the markup with the open-time preview, then binds again
    c.querySelectorAll('[data-route-info]').forEach((n) => { n.textContent = PREVIEW; });
    bind(c);
    assert.deepEqual(lines(c), [ct.ROUTE_HELD_TEXT, ct.ROUTE_HELD_TEXT]);
});

test('both dispatchers use the event name that conditional-text.js exports', () => {
    const drSrc = readFileSync(join(js, 'systems/deduction-runtime.js'), 'utf8');
    assert.ok(ssSrc.includes(`'${ct.ROUTE_INFO_EVENT}'`), 'state-sync.js dispatches ROUTE_INFO_EVENT');
    assert.ok(drSrc.includes(`'${ct.ROUTE_INFO_EVENT}'`), 'deduction-runtime.js dispatches ROUTE_INFO_EVENT');
});

test('markup in the line stays text', () => {
    reset();
    const c = screen();
    ct.routeInfoBinderOf(lap())(c);
    window.deductionStrings = { routeHeld: '<b>x</b>' };
    window.routeHeldIds = new Set(['lap']);
    announce({ routeHeld: ['lap'] });
    assert.equal(c.querySelector('[data-route-info]').textContent, '<b>x</b>');
    assert.equal(c.querySelector('b'), null);
    delete window.deductionStrings;
});

test('an answer that lists nothing raises no event', () => {
    reset();
    let n = 0;
    window.addEventListener('break-escape:route-info', () => { n += 1; });
    announce({}); announce({ routeHeld: [] }); announce({ routeFaded: [''] }); announce(null);
    assert.equal(n, 0);
});
