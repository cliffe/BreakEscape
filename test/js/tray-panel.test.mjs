// The tray's "All items" panel (ui/tray-panel.js, TRAY_PLAN.md 26 Dec): the "more" cue opens a grid
// of every carried item; a tap there is one click on the real tray item; X, Escape, a tap outside,
// a conversation, call or fight close it. The cue's "+N" count is in inventory-strip-taps.test.mjs.
// Run with: node test/js/tray-panel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><html><body><div id="game"></div><div id="inventory-container"></div><button id="inventory-more" type="button" aria-expanded="false"></button></body></html>', { pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.MouseEvent = window.MouseEvent;
const tp = await import(pathToFileURL(join(js, 'ui/tray-panel.js')).href);
const lanes = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);

const flush = () => new Promise(r => setTimeout(r, 0));
const container = () => document.getElementById('inventory-container');
const cue = () => document.getElementById('inventory-more');
let clicks = [];

function addSlot(name, { type = 'tool', cls = '', src = `/x/${name}.png` } = {}) {
    const slot = document.createElement('div');
    slot.className = `inventory-slot ${cls}`.trim();
    const img = document.createElement('img');
    img.className = 'inventory-item';
    img.src = src;
    img.scenarioData = { name, type };
    img.addEventListener('click', (e) => clicks.push({ name, target: e.target, x: e.clientX }));
    slot.appendChild(img);
    container().appendChild(slot);
    return slot;
}

function freshTray(names) {
    container().replaceChildren();
    clicks = [];
    return names.map(n => addSlot(n));
}

function freshPanel() {
    document.getElementById('tray-panel')?.remove();
    delete window.MinigameFramework;
    delete window.playerInFight;
    delete window.gameConfirmOpen;
    cue().hidden = false;
    return tp.createTrayPanel(document, window);
}

const cells = () => [...document.querySelectorAll('#tray-panel .tray-panel-item')];
const tap = (el, init = {}) => {
    el.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, ...init }));
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1, ...init }));
};

test('trayPanelSlots: every shown slot once, in tray order, pinned ones included; hidden and empty ones left out', () => {
    container().replaceChildren();
    addSlot('Notepad', { type: 'notepad', cls: 'tray-notepad-pinned' });
    addSlot('Phone', { type: 'phone', cls: 'tray-phone-pinned' });
    addSlot('Key');
    addSlot('In a bag', { cls: 'tray-hidden' });
    const empty = document.createElement('div');
    empty.className = 'inventory-slot';
    container().appendChild(empty);
    addSlot('Torch');
    assert.deepEqual(tp.trayPanelSlots(container()).map(s => s.querySelector('img').scenarioData.name),
        ['Notepad', 'Phone', 'Key', 'Torch']);
    assert.deepEqual(tp.trayPanelSlots(null), []);
});

test('the cue opens the panel with every item, names as plain text; aria-expanded follows', () => {
    freshTray(['Key', '<b>Badge</b>', 'Torch']);
    const p = freshPanel();
    assert.equal(p.open(), true);
    const panel = document.getElementById('tray-panel');
    assert.equal(panel.hidden, false);
    assert.equal(cue().getAttribute('aria-expanded'), 'true');
    assert.deepEqual(cells().map(c => c.getAttribute('aria-label')), ['Key', '<b>Badge</b>', 'Torch']);
    assert.equal(panel.querySelector('b'), null, 'a name is never parsed as markup');
    assert.ok(cells().every(c => c.tagName === 'BUTTON'));
    p.close();
    assert.equal(panel.hidden, true);
    assert.equal(cue().getAttribute('aria-expanded'), 'false');
});

test('a tap on a cell closes the panel and gives exactly one click on the real tray item, which bubbles as a tray tap', () => {
    freshTray(['Key', 'Torch']);
    const p = freshPanel();
    const seen = [];
    const onTray = (e) => seen.push(e.target);
    container().addEventListener('click', onTray);
    try {
        p.open();
        tap(cells()[1], { clientX: 120, clientY: 200 });
        assert.equal(clicks.length, 1);
        assert.equal(clicks[0].name, 'Torch');
        assert.equal(clicks[0].x, 120, 'the menu (if any) opens where the player tapped');
        assert.equal(seen.length, 1, 'a tray listener sees it once');
        assert.equal(seen[0], container().querySelectorAll('img')[1], 'with the real item as target');
        assert.equal(p.isOpen(), false);
    } finally {
        container().removeEventListener('click', onTray);
    }
});

test('a slot removed while the panel is open: no click and no error; the grid follows', async () => {
    const [, torch] = freshTray(['Key', 'Torch']);
    const p = freshPanel();
    p.open();
    const cell = cells()[1];
    torch.remove();
    assert.doesNotThrow(() => tap(cell));
    assert.equal(clicks.length, 0);
    assert.equal(p.isOpen(), false);
    p.open();
    assert.equal(cells().length, 1);
    p.close();
});

test('an item gained while open appears, marked new; first open marks nothing; reopen marks only what came since', async () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    assert.equal(cells().filter(c => c.classList.contains('tray-panel-new')).length, 0, 'first open: no marks');
    addSlot('Torch');
    await flush();
    assert.deepEqual(cells().map(c => c.getAttribute('aria-label')), ['Key', 'Torch']);
    assert.ok(cells()[1].classList.contains('tray-panel-new'));
    p.close();
    addSlot('Card');
    p.open();
    assert.deepEqual(cells().filter(c => c.classList.contains('tray-panel-new')).map(c => c.getAttribute('aria-label')), ['Card']);
    p.close();
});

test('closes when a conversation, call or fight starts, and will not open during one', () => {
    freshTray(['Key']);
    for (const [why, set] of [
        ['conversation', () => { window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } }; }],
        ['call', () => { window.MinigameFramework = { currentMinigame: { _sceneType: 'phone-chat' } }; }],
        ['fight', () => { window.playerInFight = () => true; }],
    ]) {
        const p = freshPanel();
        assert.equal(p.open(), true, why);
        set();
        p.tick();
        assert.equal(p.isOpen(), false, `closes: ${why}`);
        assert.equal(p.open(), false, `will not open: ${why}`);
        assert.equal(cue().getAttribute('aria-expanded'), 'false');
    }
    // A minigame already closing does not count
    const p = freshPanel();
    window.MinigameFramework = { currentMinigame: { _ending: true } };
    assert.equal(p.open(), true);
    p.close();
});

test('closes when the tray fits again (the cue hides)', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    cue().hidden = true;
    p.tick();
    assert.equal(p.isOpen(), false);
});

test('X, Escape and a tap outside close it; Escape returns focus to the cue', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    document.querySelector('#tray-panel .tray-panel-close').click();
    assert.equal(p.isOpen(), false, 'X');

    p.open({ keyboard: true });
    assert.equal(document.activeElement, cells()[0], 'opened by key: focus on the first item');
    let gameSawEscape = false;
    const game = (e) => { if (e.key === 'Escape') gameSawEscape = true; };
    window.addEventListener('keydown', game);
    document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    window.removeEventListener('keydown', game);
    assert.equal(p.isOpen(), false, 'Escape');
    assert.equal(document.activeElement, cue(), 'focus back on the cue');
    assert.equal(gameSawEscape, false, 'the game does not also take the Escape');

    p.open();
    document.getElementById('game').dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
    assert.equal(p.isOpen(), false, 'a tap outside');
    assert.equal(clicks.length, 0);
});

test('the tap that opens it, and a second tap on the cue, each toggle once: no reopen, no double fire', () => {
    freshTray(['Key']);
    const p = freshPanel();
    let toggles = 0;
    const onCue = () => { toggles++; p.toggle(); };
    cue().addEventListener('click', onCue);
    try {
        tap(cue());
        assert.equal(p.isOpen(), true, 'first tap opens');
        tap(cue());
        assert.equal(p.isOpen(), false, 'second tap closes (the outside handler leaves the cue alone)');
        assert.equal(toggles, 2);
        tap(cue());
        assert.equal(p.isOpen(), true);
        tap(cells()[0]);
        assert.equal(clicks.length, 1);
        assert.equal(p.isOpen(), false);
    } finally {
        cue().removeEventListener('click', onCue);
    }
});

test('startTrayPanel installs one window.trayPanel', () => {
    delete window.trayPanel;
    const a = tp.startTrayPanel(document, window);
    assert.equal(window.trayPanel, a);
    assert.equal(tp.startTrayPanel(document, window), a);
    delete window.trayPanel;
});

test('hud-lanes: the open panel counts as the dock, even when its top is above half height', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    window.innerWidth = 844;
    window.innerHeight = 390;
    const panel = document.getElementById('tray-panel');
    panel.getBoundingClientRect = () => ({ left: 400, right: 840, top: 60, bottom: 278, width: 440, height: 218 });
    assert.equal(lanes.measureHud(document, window).dockTop, 60);
    p.close();
    assert.equal(lanes.measureHud(document, window).dockTop, 390, 'closed (display none): no dock from it');
});

test('pixel-art rules: 2px borders, no radius, a 44px X, cells at least 44px, the game font', () => {
    const css = readFileSync(join(js, '../css/inventory.css'), 'utf8');
    const block = css.slice(css.indexOf('#tray-panel {'));
    assert.doesNotMatch(block, /border-radius:(?!\s*0;)/);
    assert.match(block, /#tray-panel \{[^}]*border: 2px solid/);
    assert.match(block, /\.tray-panel-close \{[^}]*width: 44px;[^}]*height: 44px;/);
    const cell = block.match(/\.tray-panel-item \{[^}]*\}/)[0];
    assert.ok(parseInt(cell.match(/width: (\d+)px/)[1], 10) >= 44);
    assert.ok(parseInt(cell.match(/height: (\d+)px/)[1], 10) >= 44);
    assert.match(block, /font-family: 'GNF'/);
    const src = readFileSync(join(js, 'ui/tray-panel.js'), 'utf8');
    assert.doesNotMatch(src, /innerHTML/);
    const focus = readFileSync(join(js, 'ui/hud-pointer-focus.js'), 'utf8');
    assert.match(focus, /'#tray-panel'/, 'a mouse press on a cell does not take focus from the game');
});
