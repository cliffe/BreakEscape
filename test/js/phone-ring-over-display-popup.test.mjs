// A ringing call is answerable while a read-only gameDisplay popup is open (m10: the popup's 3000
// backdrop swallowed the tap on Answer and the call rang out). The ring layer rises above a display
// popup (phone-ring.css); hud-lanes.js places it clear of the note's title and X, stays under a confirm question (the ring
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

test('m1: no raw @media copy; the banner spot comes from hud-lanes (title and X boxes)', () => {
    assert.equal(/@media[^{]*\{\s*body:has\(\.game-display-overlay[^{]*#phone-ring-layer/.test(css), false, 'no breakpoint copy of the display-popup spot in phone-ring.css');
});

// A real-sized note: the dialog's top is 116 HUD px x zoom (hud.css, 90 when <= 500 tall); X top-right, title top-left.
function noteBoxes(vw, vh, zoom) {
    const top = (vh <= 500 ? 90 : 116) * zoom;
    const half = Math.min(vw / 2 - 8, 360 * zoom);
    const left = vw / 2 - half, right = vw / 2 + half;
    return {
        x: { left: right - 52 * zoom, top: top + 4 * zoom, right: right - 4 * zoom, bottom: top + 52 * zoom },
        title: { left: left + 20 * zoom, top: top + 14 * zoom, right: right - 60 * zoom, bottom: top + 44 * zoom },
    };
}
function stubRects(doc, vw, vh, zoom) {
    const b = noteBoxes(vw, vh, zoom);
    const rect = (o) => ({ ...o, width: o.right - o.left, height: o.bottom - o.top, x: o.left, y: o.top });
    const all = doc.querySelectorAll('.game-display-overlay, .game-display-title, .game-modal-close');
    for (const el of all) {
        const r = el.classList.contains('game-modal-close') ? b.x : el.classList.contains('game-display-title') ? b.title
            : { left: 0, top: 0, right: vw, bottom: vh };
        el.getBoundingClientRect = () => rect(r);
    }
}
const { measureMinigame, ringLayerSpot } = await import(pathToFileURL(join(eng, 'ui/hud-lanes.js')));

test('m1: the banner clears the note title and X at 451-500 tall, below zoom 1, and on a phone', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const doc = w.win.document;
        const shown = gameDisplay('Read me', 'A note');
        for (const [vw, vh, zoom] of [[1400, 1000, 1], [390, 844, 1], [800, 480, 1], [1000, 451, 1], [1000, 500, 1], [1200, 700, 0.75], [1400, 1000, 0.5]]) {
            stubRects(doc, vw, vh, zoom);
            const mg = measureMinigame(doc, w.win);
            assert.equal(mg.titles.length, 2, `title and X measured at ${vw}x${vh} z${zoom}`);
            assert.equal(mg.xs.length, 1);
            const size = { width: 360, height: 112 };
            const spot = ringLayerSpot({ vw, vh, size, titles: mg.titles, controls: mg.controls, frame: mg.frame, lane: null });
            const overlap = mg.titles.some((r) => spot.left < r.right && r.left < spot.left + size.width && spot.top < r.bottom && r.top < spot.top + size.height);
            assert.equal(overlap, false, `no overlap at ${vw}x${vh} z${zoom} (spot ${spot.name} ${spot.top})`);
        }
        doc.querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('m1: a note set aside for a call is not measured', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const doc = w.win.document;
        const shown = gameDisplay('Read me', 'A note');
        stubRects(doc, 1400, 1000, 1);
        const el = overlays(w)[0];
        el._gameDisplayAside();
        assert.equal(measureMinigame(doc, w.win).titles.length, 0);
        el._gameDisplayRestore();
        assert.equal(measureMinigame(doc, w.win).titles.length, 2);
        el.querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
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

const bridgeSrc = (f) => readFileSync(join(here, '../../public/break_escape/js/systems/test-bridge', f), 'utf8');

test('m2: the test bridge ignores a note set aside for a call', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const doc = w.win.document;
        const shown = gameDisplay('Read me', 'A note');
        const idx = bridgeSrc('index.js');
        const fnSrc = idx.slice(idx.indexOf('function textOverlayOpen()'));
        const textOverlayOpen = new Function('document', `${fnSrc.slice(0, fnSrc.indexOf('\n}\n') + 3)}; return textOverlayOpen;`)(doc);
        assert.equal(textOverlayOpen(), true, 'a live note counts');
        const el = overlays(w)[0];
        el._gameDisplayAside();
        assert.equal(textOverlayOpen(), false, 'a note set aside does not');
        const mg = bridgeSrc('minigames.js');
        assert.match(mg, /liveDisplay\('\.game-display-dialog \.game-modal-close'\)/, 'minigame.close() skips an aside note');
        assert.match(mg, /closest\('\[data-call-aside\]'\)/);
        el._gameDisplayRestore();
        el.querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('m3: a hit that ends the call (row 32) gives the note back, not closes it', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const shown = gameDisplay('Read me', 'A note');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(asideState(overlays(w)[0]).aside, true);
        w.fw.startMinigame('lockpicking', null, {});      // the call ends without its own flags (closed by something else)
        await w.advance(400);
        assert.equal(overlays(w).length, 1, 'the note was not closed');
        assert.equal(asideState(overlays(w)[0]).aside, false, 'it is back');
        overlays(w)[0].querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

// A call cut by the first hit (MS2 hit-cut path) is held; the note it set aside stays aside until the call finally ends.
const missed = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length;
async function noteThenHitCut(w, gameDisplay) {
    let hitAt = null;
    w.win.lastPlayerHitAt = () => hitAt;
    let settled = false;
    const shown = gameDisplay('Read me', 'A note');
    shown.then(() => { settled = true; });
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
    await w.advance(300);
    w.click('.incoming-call-answer');
    await w.advance(700);
    const el = overlays(w)[0];
    assert.equal(asideState(el).aside, true, 'the note is aside during the call');
    hitAt = w.win.performance.now();
    w.ringer.noteHitCut();
    endCall(w, {});                       // the damage close
    await w.advance(900);
    assert.equal(asideState(el).aside, true, 'the hit-cut hold keeps the note aside');
    assert.equal(el.style.display, 'none');
    return { el, shown, isSettled: () => settled, hit: () => { hitAt = w.win.performance.now(); } };
}
const stillAside = (w, el, isSettled, why) => {
    assert.equal(overlays(w).length, 1, `${why}: still one overlay`);
    assert.equal(overlays(w)[0], el, `${why}: the same note`);
    const s = asideState(el);
    assert.equal(s.aside, true, `${why}: aside`);
    assert.equal(s.hidden, true, `${why}: hidden`);
    assert.equal(isSettled(), false, `${why}: its promise is pending`);
};

test('m5: a hit-cut call is held, not missed, and the note stays aside during the fight', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const { el, shown, isSettled } = await noteThenHitCut(w, gameDisplay);
        assert.equal(missed(w), 0, 'no phone_call_missed');
        stillAside(w, el, isSettled, 'right after the hit');
        await w.advance(2500);
        stillAside(w, el, isSettled, 'mid-fight');
        assert.equal(w.ringer.stateOf('caller') === 'ringing', false, 'quiet time not over');
        await w.advance(2000);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 're-rings after the quiet time');
        stillAside(w, el, isSettled, 'while it re-rings');
        // clean up: answer and end
        w.click('.incoming-call-answer'); await w.advance(700); await endIt(w);
        el.querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('m5: re-ring answered and ended normally: the same note comes back once, focus on X, closing resolves it', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const { el, shown, isSettled } = await noteThenHitCut(w, gameDisplay);
        await w.advance(4500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        w.click('.incoming-call-answer');
        await w.advance(700);
        stillAside(w, el, isSettled, 'during the second call');
        await endIt(w);
        assert.equal(overlays(w).length, 1, 'one note, not two');
        assert.equal(overlays(w)[0], el, 'the same element');
        assert.deepEqual(asideState(el), { aside: false, hidden: false, inert: false, confirmClass: true });
        assert.equal(w.win.document.activeElement, el.querySelector('.game-modal-close'), 'focus on its X');
        assert.equal(isSettled(), false);
        el.querySelector('.game-modal-close').click();
        await shown;
        assert.equal(isSettled(), true);
        assert.equal(popups(w), 0);
        assert.equal(missed(w), 0);
    } finally { w.restore(); }
});

test('m5: re-ring ignored (missed path): the note comes back once, not twice', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const { el, shown } = await noteThenHitCut(w, gameDisplay);
        await w.advance(4500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        await w.advance(21000);
        assert.equal(missed(w), 1, 'missed once');
        assert.equal(overlays(w).length, 1, 'one note, not two');
        assert.equal(overlays(w)[0], el);
        assert.equal(asideState(el).aside, false, 'it is back');
        assert.equal(w.win.document.querySelectorAll('.game-display-dialog').length, 1);
        el.querySelector('.game-modal-close').click();
        await shown;
        assert.equal(popups(w), 0);
    } finally { w.restore(); }
});

test('m5: a second hit while held restarts the quiet time and the note stays aside, not dropped', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const { el, shown, isSettled, hit } = await noteThenHitCut(w, gameDisplay);
        await w.advance(3000);
        hit();                               // another hit
        await w.advance(3500);
        assert.equal(w.ringer.stateOf('caller') === 'ringing', false, 'quiet time restarted');
        stillAside(w, el, isSettled, 'after the second hit');
        await w.advance(1000);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        stillAside(w, el, isSettled, 'at the re-ring');
        w.click('.incoming-call-answer'); await w.advance(700); await endIt(w);
        assert.equal(asideState(overlays(w)[0]).aside, false, 'back when the call finally ends');
        el.querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('m4: after a call over the phone, the note is restored after the phone reopens: on top, focus on its X', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const doc = w.win.document;
        const order = [];
        const phone = {
            _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone', gameState: { isActive: true },
            params: { phoneId: 'player_phone', title: 'Phone' }, currentNPCId: null, panel: null,
            showIncomingCall(view) { this.panel = view; }, hideIncomingCall() { this.panel = null; },
            callReopenState() { const p = { ...this.params }; delete p._closingForCall; return { params: p, thread: null }; },
        };
        w.fw.currentMinigame = phone;
        w.win.phoneRinger.registerPhone(phone);
        const shown = gameDisplay('Read me', 'A note');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        phone.panel.onAnswer();
        await w.advance(700);
        assert.equal(asideState(overlays(w)[0]).aside, true, 'the note is aside during the call');
        const realStart = w.fw.startMinigame;
        w.fw.startMinigame = function (type, c, params) {
            if (type === 'phone-chat') {
                order.push(['phone-reopen', overlays(w)[0].hasAttribute('data-call-aside')]);
                const b = doc.createElement('button'); b.id = 'phone-btn'; doc.body.appendChild(b); b.focus();   // the reopened phone takes focus
            }
            return realStart.call(this, type, c, params);
        };
        endCall(w);
        await w.advance(900);
        assert.deepEqual(order[0], ['phone-reopen', true], 'the note was still aside when the phone reopened');
        const el = overlays(w)[0];
        assert.equal(asideState(el).aside, false, 'then the note came back');
        assert.equal(doc.activeElement, el.querySelector('.game-modal-close'), 'focus is on the note X, not the phone');
        el.querySelector('.game-modal-close').click();
        await shown;
    } finally { w.restore(); }
});

test('t2: a refusal after the ending started does not restore a note the ending closes', async () => {
    const src = readFileSync(join(jsRoot, 'minigames/phone-chat/phone-ringer.js'), 'utf8');
    assert.match(src, /if \(o\.displaced && !closed\) call\('restorePopups', o\.displaced\);/);
});
