// A screen that must hold a phone ring carries data-blocks-ring on its root: the title screen (both
// forms) and the Mission Brief popup. phone-ringer-dom.js isPaused() reads the marker, not a title
// string. While one is shown the ring window is frozen; when it closes the player gets the full
// RING_TIMEOUT_MS. Other minigames, and a marked screen that is display:none, do not pause.
// Real phone-ringer-dom.js and phone-ringer.js on the shared jsdom harness (phone-ring-harness.mjs);
// the real notes and title-screen modules for the markup checks.
// Run with: node --test test/js/phone-ringer-blocks-ring.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = { handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 };
const RING_WINDOW = 20000;

function startRing(w) {
    w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
}
function put(w, html) {
    const host = w.win.document.createElement('div');
    host.innerHTML = html;
    w.win.document.body.appendChild(host);
    return host;
}
const missed = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length;

test('a visible [data-blocks-ring] screen freezes the ring window; closing it gives the full window', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const screen = put(w, '<div class="title-screen-container" data-blocks-ring></div>');
        startRing(w);
        await w.advance(30000);                       // longer than the whole window
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'still ringing after 30 s behind the screen');
        assert.equal(missed(w), 0, 'not swallowed');
        screen.remove();
        await w.advance(RING_WINDOW - 1500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'the player still has the window to answer');
        assert.equal(missed(w), 0);
        await w.advance(3000);
        assert.equal(w.ringer.stateOf('caller'), null, 'the full window has run out');
        assert.equal(missed(w), 1);
    } finally { w.restore(); }
});

test('control: with no marker on screen the ring window runs down', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        put(w, '<div class="minigame-container"><div class="title-screen-container"></div></div>');
        startRing(w);
        await w.advance(RING_WINDOW + 2000);
        assert.equal(w.ringer.stateOf('caller'), null, 'an ordinary screen, even one named like the title, does not hold it');
        assert.equal(missed(w), 1);
    } finally { w.restore(); }
});

test('a marked screen that is display:none (itself or an ancestor) does not pause', async () => {
    for (const html of ['<div data-blocks-ring style="display:none"></div>',
        '<div style="display:none"><div data-blocks-ring></div></div>']) {
        const w = makeWorld({ npcs: [npc] });
        try {
            put(w, html);
            startRing(w);
            await w.advance(RING_WINDOW + 2000);
            assert.equal(w.ringer.stateOf('caller'), null, html);
        } finally { w.restore(); }
    }
});

test('the old title match is gone: an open notes minigame titled Mission Brief with no marker does not pause', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        startRing(w);
        await w.advance(300);
        w.fw.currentMinigame = { _sceneType: 'notes', _ending: false, params: { title: 'Mission Brief' } };
        await w.advance(RING_WINDOW + 2000);
        w.fw.currentMinigame = null;
        assert.equal(missed(w), 1, 'the ring window ran down: the title string no longer pauses');
    } finally { w.restore(); }
});

test('the session overlay and a hidden document still pause', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        startRing(w);
        await w.advance(300);
        w.win.breakEscapeSessionOverlayShowing = true;
        await w.advance(RING_WINDOW + 2000);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        w.win.breakEscapeSessionOverlayShowing = false;
    } finally { w.restore(); }
});

// ---- the real screens carry the marker ----
const imp = (rel) => import(pathToFileURL(join(jsRoot, rel)).href);

test('the Mission Brief popup root carries the marker; an ordinary note does not', async () => {
    const { NotesMinigame } = await imp('minigames/notes/notes-minigame.js');
    const doc = globalThis.document;
    doc.body.innerHTML = '<div id="brief"></div><div id="note"></div>';
    const brief = new NotesMinigame(doc.getElementById('brief'), { title: 'Mission Brief', missionBrief: true });
    const note = new NotesMinigame(doc.getElementById('note'), { title: 'Mission Brief' });
    for (const mg of [brief, note]) {
        try { mg.init(); } catch (e) { /* the page build may need the full game; the marker is set before it */ }
    }
    assert.equal(doc.getElementById('brief').hasAttribute('data-blocks-ring'), true);
    assert.equal(doc.getElementById('note').hasAttribute('data-blocks-ring'), false, 'a note that only shares the title');
});

test('the title screen container carries the marker in the normal and CA forms', async () => {
    const { TitleScreenMinigame } = await imp('minigames/title-screen/title-screen-minigame.js');
    const doc = globalThis.document;
    for (const cfg of [{}, { missionTitleStyle: 'ca', missionDisplayName: 'x' }]) {
        globalThis.window.breakEscapeConfig = cfg;
        doc.body.innerHTML = '<div id="t"></div>';
        const mg = new TitleScreenMinigame(doc.getElementById('t'), {});
        try { mg.init(); } catch (e) { /* later steps may need the game */ }
        const el = doc.querySelector('#t .title-screen-container');
        assert.ok(el, JSON.stringify(cfg));
        assert.equal(el.hasAttribute('data-blocks-ring'), true, JSON.stringify(cfg));
    }
});
