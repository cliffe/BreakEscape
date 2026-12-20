// A ringing call is answerable while a read-only gameDisplay popup is open (m10: the popup's 3000
// backdrop swallowed the tap on Answer and the call rang out). The ring layer rises above a display
// popup (phone-ring.css, a small screen drops it to the bottom), stays under a confirm question (the ring
// then waits). Any call that opens sets display popups aside (hidden, inert, out of the Esc stack) and
// restores them when the call ends or never opens; Decline leaves them alone. Real phone-ringer-dom.js,
// phone-ringer.js and notifications.js. The :has() selectors are checked as CSS text only (no layout in
// node): the live proof (tmp/handover/missions/call-popup/proof2) covers their behaviour.
// Run with: node --test test/js/phone-ring-over-display-popup.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { makeWorld, jsRoot, endCall } from './phone-ring-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, '../../public/break_escape/css/phone-ring.css'), 'utf8');
const eng = mkdtempSync(join(tmpdir(), 'ring-display-'));
writeFileSync(join(eng, 'package.json'), '{"type":"module"}\n');
for (const f of ['systems/notifications.js', 'ui/modal-stack.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/overlay-open.js', 'ui/objectives-panel.js', 'ui/hud-lanes.js']) {
    mkdirSync(dirname(join(eng, f)), { recursive: true });
    writeFileSync(join(eng, f), readFileSync(join(jsRoot, f), 'utf8'));
}

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = () => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 });

async function setup() {
    const w = makeWorld({ npcs: [npc] });
    globalThis.window = w.win;
    globalThis.document = w.win.document;
    const { gameDisplay } = await import(pathToFileURL(join(eng, 'systems/notifications.js')));
    return { w, gameDisplay };
}
const popups = (w) => w.win.document.querySelectorAll('.game-display-dialog').length;

test('css: the ring layer rises above a display popup and yields to a confirm question', () => {
    const rule = css.match(/\nbody:has\(\.game-display-overlay[^{]*#phone-ring-layer\s*\{[^}]*\}/)?.[0];
    assert.ok(rule, 'a rule keyed on the display overlay exists');
    const z = Number(rule.match(/z-index:\s*(\d+)/)[1]);
    assert.ok(z > 3000, 'above the 3000 backdrop');
    assert.match(rule, /:not\(\[data-call-aside\]\)/, 'a popup set aside for a call does not raise it');
    assert.match(rule, /:not\(:has\(\.game-confirm-overlay:not\(\.game-display-overlay\)\)\)/, 'a confirm question keeps covering the ring');
    assert.match(css, /#phone-ring-layer \{[^}]*z-index:\s*2300/, 'the base layer is unchanged');
});

test('m2: on a small screen the banner over a display popup sits at the bottom', () => {
    const m = css.match(/@media \(max-width: 480px\), \(max-height: 450px\) \{\s*(body:has\([^{]*#phone-ring-layer)\s*\{([^}]*)\}/);
    assert.ok(m, 'a small-screen rule exists with the phone UI breakpoints');
    assert.match(m[1], /game-display-overlay:not\(\[data-call-aside\]\)/);
    assert.match(m[2], /top:\s*auto/);
    assert.match(m[2], /bottom:\s*16px/);
    assert.equal(/@media[^{]*\{\s*body:has[^{]*\{[^}]*z-index/.test(css), false, 'the media rule does not touch z-index');
});

test('a display popup carries the marker class; a confirm overlay does not', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const p = gameDisplay('note', 'Title');
        assert.equal(w.win.document.querySelector('.game-confirm-overlay').classList.contains('game-display-overlay'), true);
        w.win.document.querySelector('.game-modal-close').click();
        await p;
    } finally { w.restore(); }
});

const overlays = (w) => Array.from(w.win.document.querySelectorAll('.game-display-overlay'));
const asideState = (el) => ({ aside: el.hasAttribute('data-call-aside'), hidden: el.style.display === 'none', inert: el.hasAttribute('inert'), confirmClass: el.classList.contains('game-confirm-overlay') });
function esc(w) {
    const ev = new w.win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    w.win.document.dispatchEvent(ev);
}
const endIt = async (w) => { endCall(w); await w.advance(900); };

test('Answer press: the note is set aside under the call, back with a working X after hang-up', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const doc = w.win.document;
        const opener = doc.createElement('button'); doc.body.appendChild(opener); opener.focus();
        let resolved = false;
        const shown = gameDisplay('Read me', 'A note'); shown.then(() => { resolved = true; });
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'the call rings with the popup open');
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat', 'the call is open');
        const [el] = overlays(w);
        assert.deepEqual(asideState(el), { aside: true, hidden: true, inert: true, confirmClass: false }, 'set aside, not closed');
        assert.equal(resolved, false, 'its promise is still pending: nothing chained on it ran');
        assert.equal(w.win.openModalCount?.() ?? 0, 0, 'out of the Esc stack');
        await endIt(w);
        assert.equal(overlays(w).length, 1, 'the same note is back');
        assert.deepEqual(asideState(el), { aside: false, hidden: false, inert: false, confirmClass: true });
        assert.equal(doc.activeElement, el.querySelector('.game-modal-close'), 'focus is on its X');
        assert.equal(w.win.openModalCount?.() ?? 1, 1, 'on the Esc stack again');
        el.querySelector('.game-modal-close').click();
        await shown;
        assert.equal(resolved, true);
        assert.equal(overlays(w).length, 0);
        assert.equal(doc.activeElement, opener, 'focus went back to what had it before the popup');
    } finally { w.restore(); }
});

test('forced auto-answer over a note: set aside, not closed, restored after hang-up', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const shown = gameDisplay('Long note', 'Notes');
        w.nm._handleEventMapping('caller', 'room_entered', { ...ringConfig(), disableClose: true }, {});
        await w.advance(300);
        await w.advance(6500);
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat', 'the forced call opened by itself');
        assert.equal(asideState(overlays(w)[0]).aside, true, 'the note is set aside under it');
        await endIt(w);
        assert.equal(asideState(overlays(w)[0]).aside, false, 'the note is back');
        overlays(w)[0].querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('Esc during the call does not close the set-aside note; Esc after it returns does', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const shown = gameDisplay('Read me', 'A note');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        esc(w);
        assert.equal(overlays(w).length, 1, 'the note is still there, hidden');
        assert.equal(asideState(overlays(w)[0]).aside, true);
        await endIt(w);
        esc(w);
        await shown;
        assert.equal(overlays(w).length, 0, 'Esc closed the restored note');
    } finally { w.restore(); }
});

test('two stacked popups come back in their original order', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const a = gameDisplay('one', 'A'); const b = gameDisplay('two', 'B');
        const order = () => overlays(w).map((o) => o.querySelector('.game-display-title').textContent);
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(overlays(w).every((o) => asideState(o).aside), true);
        await endIt(w);
        assert.deepEqual(order(), ['A', 'B']);
        esc(w);                                    // the top one (B) closes first
        await b;
        assert.deepEqual(order(), ['A']);
        esc(w);
        await a;
        assert.equal(overlays(w).length, 0);
    } finally { w.restore(); }
});

test('a one-off panel (html gameDisplay, as an event panel hint) is restored after the call', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const shown = gameDisplay('<b>Clue</b> text', '<i>Panel</i>', { html: true });
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        await endIt(w);
        const [el] = overlays(w);
        assert.ok(el && !asideState(el).aside, 'the panel is back');
        assert.match(el.querySelector('.game-display-body').innerHTML, /<b>Clue<\/b> text/);
        el.querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('openCall refusal puts the popup back at once', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const shown = gameDisplay('Read me', 'A note');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        const realStart = w.fw.startMinigame;
        w.fw.startMinigame = () => null;          // the call's minigame will not open
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.fw.currentMinigame, null, 'no call opened');
        const [el] = overlays(w);
        assert.ok(el, 'the note was not lost');
        assert.equal(asideState(el).aside, false, 'it is back, working');
        assert.equal(el.classList.contains('game-confirm-overlay'), true);
        w.fw.startMinigame = realStart;
        w.win.document.querySelector('.game-modal-close')?.click();
        await w.advance(10);
    } finally { w.restore(); }
});

test('Decline leaves the popup as it was', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const shown = gameDisplay('Read me', 'A note');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-decline');
        await w.advance(700);
        assert.equal(popups(w), 1, 'popup still up');
        assert.equal(asideState(overlays(w)[0]).aside, false);
        assert.equal(w.fw.currentMinigame, null, 'no call opened');
        w.win.document.querySelector('.game-modal-close').click();
        await shown;
        assert.equal(popups(w), 0);
    } finally { w.restore(); }
});

test('a popup opened while the call is ringing is set aside by Answer too', async () => {
    const { w, gameDisplay } = await setup();
    try {
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        const shown = gameDisplay('Late note', 'Late');
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat');
        assert.equal(asideState(overlays(w)[0]).aside, true);
        await endIt(w);
        overlays(w)[0].querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('the same note re-opened during the call is that note, not a second copy', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const shown = gameDisplay('Read me', 'A note');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        const again = gameDisplay('Read me', 'A note');
        assert.equal(again, shown, 'the pending note is returned');
        assert.equal(overlays(w).length, 1);
        await endIt(w);
        overlays(w)[0].querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('a confirm question is not touched by Answer', async () => {
    const { w } = await setup();
    try {
        const doc = w.win.document;
        const confirm = doc.createElement('div'); confirm.className = 'game-confirm-overlay'; doc.body.appendChild(confirm);
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(doc.body.contains(confirm), true, 'the question stays');
        assert.equal(confirm.style.display, '', 'not hidden');
    } finally { w.restore(); }
});

test('m3: a ring waits while a confirm question is up, and runs out as usual when it closes', async () => {
    const { w } = await setup();
    try {
        const doc = w.win.document;
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.equal(w.ringer.adapter?.ringHidden?.('caller') ?? false, false);
        const confirm = doc.createElement('div'); confirm.className = 'game-confirm-overlay'; doc.body.appendChild(confirm);
        await w.advance(40000);                    // far past RING_TIMEOUT
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'the ring waited behind the question');
        confirm.remove();
        await w.advance(40000);
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'then it runs out as before');
    } finally { w.restore(); }
});

test('m3: a display popup does not pause the ring (the banner shows over it)', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const shown = gameDisplay('Read me', 'A note');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        await w.advance(40000);
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'the ring ran out under the popup, as a banner that can be tapped');
        w.win.document.querySelector('.game-modal-close')?.click();
        await shown;
    } finally { w.restore(); }
});
