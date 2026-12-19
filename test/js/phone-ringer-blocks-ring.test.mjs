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

test('the old title match is gone: a "Mission Brief" title in the DOM with no open panel and no marker does not pause', async () => {
    // T1042 opened a notes minigame here; friction (2ec91c1a81) freezes an unforced ring behind any
    // open panel, so this case uses no panel at all: only the title string on the page.
    const w = makeWorld({ npcs: [npc] });
    try {
        put(w, '<div class="notes-title">Mission Brief</div><div class="minigame-container"><h2>Mission Brief</h2></div>');
        assert.equal(w.fw.currentMinigame, null, 'no panel is open');
        startRing(w);
        await w.advance(RING_WINDOW + 2000);
        assert.equal(w.ringer.stateOf('caller'), null, 'the ring window ran down');
        assert.equal(missed(w), 1, 'the title string no longer pauses');
    } finally { w.restore(); }
});

test('friction: an open notes panel freezes an unforced ring; closing it lets the window run down', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        startRing(w);
        await w.advance(300);
        w.fw.currentMinigame = { _sceneType: 'notes', _ending: false, params: { title: 'Notes' } };
        await w.advance(30000);                       // longer than the whole window
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'still ringing after 30 s behind the notes panel');
        assert.equal(missed(w), 0, 'not swallowed');
        w.fw.currentMinigame = null;
        await w.advance(RING_WINDOW - 1500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'the time behind the panel was not counted: the player still has the window');
        assert.equal(missed(w), 0);
        await w.advance(3000);
        assert.equal(w.ringer.stateOf('caller'), null, 'not left frozen after the panel closes');
        assert.equal(missed(w), 1);
    } finally { w.restore(); }
});

test('friction: a forced ring still runs down behind an open notes panel', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.nm._handleEventMapping('caller', 'door_unlock_attempt', { ...ringConfig, disableClose: true }, {});
        await w.advance(300);
        w.fw.currentMinigame = { _sceneType: 'notes', _ending: false, params: { title: 'Notes' } };
        await w.advance(6500);                        // AUTO_ANSWER_MS is 6 s
        assert.equal(w.ringer.stateOf('caller'), 'held', 'the forced call answered itself behind the panel: its clock ran');
        assert.equal(missed(w), 0, 'a forced call is never missed');
        w.fw.currentMinigame = null;
    } finally { w.restore(); }
});

test('the session overlay, a hidden document and the game menu overlay each still pause', async () => {
    const cases = {
        'session overlay': {
            on: (w) => { w.win.breakEscapeSessionOverlayShowing = true; },
            off: (w) => { w.win.breakEscapeSessionOverlayShowing = false; },
        },
        'hidden document': {
            on: (w) => Object.defineProperty(w.win.document, 'hidden', { get: () => true, configurable: true }),
            off: (w) => { delete w.win.document.hidden; },
        },
        'game menu overlay': {
            on: (w) => { w.__menu = put(w, '<div class="game-menu-overlay visible"></div>'); },
            off: (w) => { w.__menu.remove(); },
        },
    };
    for (const [name, c] of Object.entries(cases)) {
        const w = makeWorld({ npcs: [npc] });
        try {
            startRing(w);
            await w.advance(300);
            c.on(w);
            await w.advance(RING_WINDOW + 2000);
            assert.equal(w.ringer.stateOf('caller'), 'ringing', `${name}: frozen`);
            assert.equal(missed(w), 0, `${name}: not swallowed`);
            c.off(w);
            await w.advance(RING_WINDOW + 2000);
            assert.equal(w.ringer.stateOf('caller'), null, `${name}: runs down once released`);
        } finally { w.restore(); }
    }
});

test('control: a game menu overlay that is not visible does not pause', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        put(w, '<div class="game-menu-overlay"></div>');
        startRing(w);
        await w.advance(RING_WINDOW + 2000);
        assert.equal(w.ringer.stateOf('caller'), null);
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

test('m2: the brief opened and closed through the real MinigameFramework holds the ring, then leaves the full window', async () => {
    const { MinigameFramework: FW } = await imp('minigames/framework/minigame-manager.js');
    const { NotesMinigame } = await imp('minigames/notes/notes-minigame.js');
    const w = makeWorld({ npcs: [npc] });
    const fakeFw = w.win.MinigameFramework;
    try {
        FW.currentMinigame = null;
        FW.registeredScenes = { notes: NotesMinigame };
        w.win.MinigameFramework = FW;
        startRing(w);
        await w.advance(300);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        try { FW.startMinigame('notes', null, { title: 'Mission Brief', missionBrief: true }); } catch (e) { /* the page build may need the full game; the marker is set first */ }
        const container = w.win.document.querySelector('.minigame-container[data-minigame="notes"]');
        assert.ok(container, 'the framework made the brief container');
        assert.equal(container.hasAttribute('data-blocks-ring'), true);
        await w.advance(30000);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'still ringing after 30 s under the brief');
        assert.equal(missed(w), 0);
        try { FW.endMinigame(false, null); } catch (e) { /* cleanup of a half-built page */ }
        assert.equal(w.win.document.querySelector('[data-blocks-ring]'), null, 'the marker leaves with the container');
        await w.advance(RING_WINDOW - 1500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'the full window is left after the brief closes');
        assert.equal(missed(w), 0);
        await w.advance(3000);
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.equal(missed(w), 1);
    } finally { FW.currentMinigame = null; w.win.MinigameFramework = fakeFw; w.restore(); }
});
