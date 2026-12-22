// Play companion slice 4: the owner's real key or tap takes the game back while this tab drives;
// synthetic input, the companion's own keys, modifiers, media keys and anything aimed at the panel
// or its HUD button do not. The take-back finishes before a later window listener sees the event.
// Run with: node test/js/companion-takeback.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTakeback, ignoredKey } from '../../public/break_escape/js/companion/takeback.js';

/** A window whose capture listeners run in registration order, as a browser's do on one target. */
function fakeWin() {
    const listeners = [];
    return {
        listeners,
        addEventListener: (type, fn, opts) => listeners.push({ type, fn, capture: opts === true || !!opts?.capture }),
        removeEventListener: (type, fn) => { const i = listeners.findIndex(l => l.type === type && l.fn === fn); if (i >= 0) listeners.splice(i, 1); },
        dispatch(type, ev) {
            let stopped = false;
            const e = { type, ...ev, stopImmediatePropagation: () => { stopped = true; } };
            for (const l of [...listeners]) { if (l.type !== type || !l.capture) continue; l.fn(e); if (stopped) break; }
        }
    };
}

function setup({ before = null } = {}) {
    const dom = new JSDOM('<div id="game"></div><div id="be-companion-panel"><textarea id="field"></textarea></div><button id="be-companion-button"><span id="icon"></span></button>');
    const doc = dom.window.document;
    const win = fakeWin();
    const calls = [];
    const driver = { held: false, state: { driving: true }, takeBack(why) { calls.push(why); this.held = true; } };
    if (before) win.addEventListener('keydown', before, true);
    const tb = createTakeback({ driver, win, doc });
    const el = (id) => doc.getElementById(id);
    return { win, doc, driver, calls, tb, el };
}

test('a trusted key outside the panel takes back; a trusted pointerdown or touchstart takes back as a tap', () => {
    const s = setup();
    s.win.dispatch('keydown', { isTrusted: true, key: 'ArrowLeft', target: s.el('game') });
    assert.deepEqual(s.calls, ['key']);
    const t = setup();
    t.win.dispatch('pointerdown', { isTrusted: true, target: t.el('game') });
    assert.deepEqual(t.calls, ['tap']);
    const u = setup();
    u.win.dispatch('touchstart', { isTrusted: true, target: u.el('game') });
    assert.deepEqual(u.calls, ['tap']);
    const w = setup();
    w.win.dispatch('keydown', { isTrusted: true, key: 'a', target: w.doc.body });
    w.win.dispatch('keydown', { isTrusted: true, key: 'b', target: null });
    assert.equal(w.calls.length, 2);
});

test('synthetic input, F8, modifiers alone and media keys do not take back', () => {
    const s = setup();
    s.win.dispatch('keydown', { isTrusted: false, key: 'ArrowLeft', target: s.el('game') });
    s.win.dispatch('pointerdown', { isTrusted: false, target: s.el('game') });
    s.win.dispatch('touchstart', { isTrusted: false, target: s.el('game') });
    for (const key of ['F8', 'Shift', 'Control', 'Alt', 'Meta', 'AudioVolumeUp', 'AudioVolumeMute', 'MediaPlayPause', 'CapsLock']) {
        s.win.dispatch('keydown', { isTrusted: true, key, target: s.el('game') });
    }
    assert.deepEqual(s.calls, []);
    assert.equal(ignoredKey('e'), false);
    assert.equal(ignoredKey('Escape'), false);
});

test('keys and taps aimed at the panel or the HUD button do not take back', () => {
    const s = setup();
    s.win.dispatch('keydown', { isTrusted: true, key: 'a', target: s.el('field') });
    s.win.dispatch('pointerdown', { isTrusted: true, target: s.el('field') });
    s.win.dispatch('pointerdown', { isTrusted: true, target: s.el('icon') });
    s.win.dispatch('touchstart', { isTrusted: true, target: s.el('be-companion-button') });
    assert.deepEqual(s.calls, []);
});

test('nothing happens while this tab is not driving', () => {
    const s = setup();
    s.driver.state.driving = false;
    s.win.dispatch('keydown', { isTrusted: true, key: 'ArrowUp', target: s.el('game') });
    s.win.dispatch('pointerdown', { isTrusted: true, target: s.el('game') });
    assert.deepEqual(s.calls, []);
});

test('registered after the panel: the take-back completes before a later listener runs', () => {
    // The panel's key listener came first and passes game keys on
    const panelFirst = () => {};
    const s = setup({ before: panelFirst });
    let heldWhenGameSaw = null;
    s.win.addEventListener('keydown', () => { heldWhenGameSaw = s.driver.held; }, true);
    s.win.dispatch('keydown', { isTrusted: true, key: 'ArrowLeft', target: s.el('game') });
    assert.equal(heldWhenGameSaw, true);
    assert.deepEqual(s.calls, ['key']);
});

test('registered before the panel: the same, and the panel still gets its own F8', () => {
    const s = setup();
    let f8 = 0;
    s.win.addEventListener('keydown', (e) => { if (e.key === 'F8') { f8++; e.stopImmediatePropagation(); } }, true);
    let heldWhenGameSaw = null;
    s.win.addEventListener('keydown', () => { heldWhenGameSaw = s.driver.held; }, true);
    s.win.dispatch('keydown', { isTrusted: true, key: 'F8', target: s.el('game') });
    assert.equal(f8, 1);
    assert.deepEqual(s.calls, []);
    s.win.dispatch('keydown', { isTrusted: true, key: 'ArrowDown', target: s.el('game') });
    assert.equal(heldWhenGameSaw, true);
});

test('destroy removes all three listeners', () => {
    const s = setup();
    assert.equal(s.win.listeners.length, 3);
    s.tb.destroy();
    assert.equal(s.win.listeners.length, 0);
    s.win.dispatch('keydown', { isTrusted: true, key: 'ArrowLeft', target: s.el('game') });
    assert.deepEqual(s.calls, []);
});
