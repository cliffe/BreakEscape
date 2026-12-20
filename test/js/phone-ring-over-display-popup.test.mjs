// A ringing call is answerable while a read-only gameDisplay popup is open (m10: the popup's 3000
// backdrop swallowed the tap on Answer and the call rang out). The ring layer rises above a display
// popup (phone-ring.css), stays under a confirm question, Answer closes display popups through their
// own close path, and Decline leaves them alone. Real phone-ringer-dom.js and notifications.js.
// Run with: node --test test/js/phone-ring-over-display-popup.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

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
    const rule = css.match(/body:has\(\.game-display-overlay\)[^{]*#phone-ring-layer\s*\{[^}]*\}/)?.[0];
    assert.ok(rule, 'a rule keyed on the display overlay exists');
    const z = Number(rule.match(/z-index:\s*(\d+)/)[1]);
    assert.ok(z > 3000, 'above the 3000 backdrop');
    assert.match(rule, /:not\(:has\(\.game-confirm-overlay:not\(\.game-display-overlay\)\)\)/, 'a confirm question keeps covering the ring');
    assert.match(css, /#phone-ring-layer \{[^}]*z-index:\s*2300/, 'the base layer is unchanged');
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

test('Answer closes the popup through its own close path and the call opens on top', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const doc = w.win.document;
        const opener = doc.createElement('button'); doc.body.appendChild(opener); opener.focus();
        const shown = gameDisplay('Read me', 'A note');
        assert.equal(popups(w), 1);
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'the call rings with the popup open');
        w.click('.incoming-call-answer');
        await w.advance(700);
        let resolved = false; shown.then(() => { resolved = true; });
        await w.advance(50);
        assert.equal(popups(w), 0, 'no popup left');
        assert.equal(resolved, true, 'its promise resolved (callers chain on it)');
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat', 'the call is open');
        assert.equal(doc.activeElement, opener, 'focus went back to what had it before the popup');
    } finally { w.restore(); }
});

test('two stacked popups both close on Answer, none orphaned', async () => {
    const { w, gameDisplay } = await setup();
    try {
        const a = gameDisplay('one', 'A'); const b = gameDisplay('two', 'B');
        assert.equal(popups(w), 2);
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        await Promise.all([a, b]);
        assert.equal(popups(w), 0);
        assert.equal(w.win.document.querySelectorAll('.game-confirm-overlay').length, 0);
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
        assert.equal(w.fw.currentMinigame, null, 'no call opened');
        w.win.document.querySelector('.game-modal-close').click();
        await shown;
        assert.equal(popups(w), 0);
    } finally { w.restore(); }
});

test('a popup opened while the call is ringing is still closed by Answer', async () => {
    const { w, gameDisplay } = await setup();
    try {
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        const shown = gameDisplay('Late note', 'Late');
        assert.equal(popups(w), 1);
        w.click('.incoming-call-answer');
        await w.advance(700);
        await shown;
        assert.equal(popups(w), 0);
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat');
    } finally { w.restore(); }
});

test('a confirm question is not closed by Answer', async () => {
    const { w } = await setup();
    try {
        const doc = w.win.document;
        const confirm = doc.createElement('div'); confirm.className = 'game-confirm-overlay'; doc.body.appendChild(confirm);
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(doc.body.contains(confirm), true, 'the question stays');
    } finally { w.restore(); }
});
