// ca16 M-1: the tray menu's avoid box and the floating labels' visibility logic.
// Run with: node test/js/receptacle-labels.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const drop = await import(pathToFileURL(join(js, 'systems/receptacle-drop.js')).href);
const labels = await import(pathToFileURL(join(js, 'systems/receptacle-labels.js')).href);

const rec = (id, cx, cy, receptacle, extra = {}) => ({
    x: cx, y: cy, displayWidth: 32, displayHeight: 32, active: true, visible: true,
    scenarioData: { id, receptacle, ...extra }
});
const held = (tag, droppable = true) => ({ scenarioData: { id: `i_${tag}`, needsTag: tag, droppable } });
const ids = (l) => l.map(r => r.id);
const cam = { view: { x: 100, y: 50 }, zoom: 2, rect: { left: 10, top: 20, width: 400, height: 300 }, canvasWidth: 800, canvasHeight: 600 };

test('clientBoxOf projects the union of bounds like tappedScreenBox', () => {
    const box = drop.clientBoxOf([{ left: 120, top: 70, right: 152, bottom: 102 }, { left: 200, top: 60, right: 232, bottom: 92 }], cam);
    // x: rect.left + (wx - view.x) * zoom * (400/800) = 10 + (wx-100)
    assert.deepEqual(box, { left: 30, top: 30, right: 142, bottom: 72 });
});

test('clientBoxOf is null with no bounds or no view', () => {
    assert.equal(drop.clientBoxOf([], cam), null);
    assert.equal(drop.clientBoxOf([null], cam), null);
    assert.equal(drop.clientBoxOf([{ left: 0, top: 0, right: 1, bottom: 1 }], null), null);
    assert.equal(drop.clientBoxOf([{ left: 0, top: 0, right: 1, bottom: 1 }], { ...cam, canvasWidth: 0 }), null);
});

test('receptacleAvoidBox boxes the in-range receptacles from their sprite bounds', () => {
    const a = rec('a', 136, 86, { label: 'A' }); a.getBounds = () => ({ left: 120, top: 70, right: 152, bottom: 102 });
    const b = rec('b', 216, 76, { label: 'B' });   // no getBounds: falls back to the drawn rectangle 200..232 x 60..92
    const room = { a, b };
    const near = drop.receptaclesInRange(room, { x: 170, y: 90 }, null, 3);
    assert.deepEqual(ids(near).sort(), ['a', 'b']);
    assert.deepEqual(drop.receptacleAvoidBox(near, cam), { left: 30 - drop.LABEL_SIDE_PX, top: 30 - drop.LABEL_ROOM_PX, right: 142 + drop.LABEL_SIDE_PX, bottom: 72 });
    assert.equal(drop.receptacleAvoidBox([], cam), null);
});

test('extraTiles widens the reach; the default does not', () => {
    const room = { r: rec('r', 300, 100, { label: 'R' }) };   // rect 284..316, 3 tiles = 96px
    assert.deepEqual(drop.receptaclesInRange(room, { x: 200, y: 100 }, null), []);
    assert.deepEqual(ids(drop.receptaclesInRange(room, { x: 200, y: 100 }, null, 3)), ['r']);
});

test('labels: shown within radius + 3 tiles while a matching item is held', () => {
    const room = { r: rec('r', 300, 100, { label: 'R', accepts: ['t'] }) };
    // 1.25 + 3 tiles = 136px from the rectangle edge at x=284
    assert.deepEqual(ids(labels.receptacleLabelTargets(room, { x: 150, y: 100 }, [held('t')])), ['r']);
    assert.deepEqual(labels.receptacleLabelTargets(room, { x: 147, y: 100 }, [held('t')]), []);
});

test('labels: hidden when nothing droppable is held; shown whatever the receptacle accepts (review 1 M3)', () => {
    const room = { r: rec('r', 120, 100, { label: 'R', accepts: ['t'] }) };
    const feet = { x: 100, y: 100 };
    assert.deepEqual(labels.receptacleLabelTargets(room, feet, []), []);
    assert.deepEqual(labels.receptacleLabelTargets(room, feet, undefined), []);
    assert.deepEqual(ids(labels.receptacleLabelTargets(room, feet, [held('other')])), ['r']);
    assert.deepEqual(labels.receptacleLabelTargets(room, feet, [held('t', false)]), []);
    assert.deepEqual(ids(labels.receptacleLabelTargets(room, feet, [held('other'), held('t')])), ['r']);
});

test('labels: one entry per receptacle across several held items, nearest first, accepted or not', () => {
    const room = {
        far: rec('far', 200, 100, { label: 'Far', accepts: ['t'] }),
        near: rec('near', 130, 100, { label: 'Near' }),
        no: rec('no', 140, 100, { label: 'No', accepts: ['z'] })
    };
    assert.deepEqual(ids(labels.receptacleLabelTargets(room, { x: 100, y: 100 }, [held('t'), held('t'), held('q')])), ['near', 'no', 'far']);
});

test('labels: hidden and inactive receptacles are skipped', () => {
    const hid = rec('h', 120, 100, { label: 'H' }, {}); hid.visible = false;
    assert.deepEqual(labels.receptacleLabelTargets({ hid }, { x: 100, y: 100 }, [held('t')]), []);
});

test('labelAnchor centres over the top edge', () => {
    assert.deepEqual(labels.labelAnchor({ left: 30, top: 30, right: 142, bottom: 72 }), { x: 86, y: 26 });
    assert.equal(labels.labelAnchor(null), null);
});

test('openInventoryItemMenu passes an avoid box when the menu has Put in entries, and none otherwise', async () => {
    const { openInventoryItemMenu } = await import(pathToFileURL(join(js, 'systems/inventory-menu.js')).href);
    const el = { scenarioData: { id: 'i', name: 'Item', droppable: true, takeable: true, needsTag: 't' }, alt: 'Item', click() {} };
    const calls = [];
    const show = (entries, x, y, title, opts) => calls.push({ entries, opts });
    const ctx = { inventoryItems: [el], dropBlocked: null, receptacles: [{ id: 'r1', label: 'Box', distance: 1, obj: { getBounds: () => ({ left: 120, top: 70, right: 152, bottom: 102 }) } }] };
    const w = { MinigameFramework: {}, game: { cameras: { main: { worldView: cam.view, zoom: cam.zoom } }, sys: { game: { canvas: { width: 800, height: 600, getBoundingClientRect: () => cam.rect } } } } };
    openInventoryItemMenu(el, 5, 5, { ctx, window: w, showInteractionMenu: show });
    assert.ok(calls.length, "menu shown");
    assert.ok(calls[0].entries.some(e => e.label === 'Put in Box'));
    assert.deepEqual(calls[0].opts.avoid, { left: 30 - drop.LABEL_SIDE_PX, top: 40 - drop.LABEL_ROOM_PX, right: 62 + drop.LABEL_SIDE_PX, bottom: 72 });
    calls.length = 0;
    openInventoryItemMenu(el, 5, 5, { ctx: { ...ctx, receptacles: [] }, window: w, showInteractionMenu: show });
    assert.equal(calls[0].opts.avoid, undefined);
});

test('stackLabels lifts overlapping labels and leaves separate ones alone', () => {
    const ys = labels.stackLabels([
        { id: 'a', x: 100, y: 200, w: 80, h: 26 },
        { id: 'b', x: 140, y: 200, w: 80, h: 26 },     // overlaps a: lifted
        { id: 'c', x: 400, y: 200, w: 80, h: 26 },     // clear
        { id: 'd', x: 150, y: 200, w: 80, h: 26 }      // overlaps a and b: lifted twice
    ]);
    assert.equal(ys.get('a'), 200);
    assert.equal(ys.get('b'), 170);
    assert.equal(ys.get('d'), 140);
    assert.equal(ys.get('c'), 200);
});

// Review fixes: gate and teardown
const mkWin = (over = {}) => ({
    currentPlayerRoom: 'r1',
    rooms: { r1: { objects: { r: Object.assign(rec('r', 120, 100, { label: 'R', accepts: ['t'] }), { getBounds: () => ({ left: 104, top: 84, right: 136, bottom: 116 }) }) } } },
    player: { x: 100, y: 100 },
    inventory: { items: [held('t')] },
    game: { cameras: { main: { worldView: cam.view, zoom: cam.zoom } }, sys: { game: { canvas: { width: 800, height: 600, getBoundingClientRect: () => cam.rect } } } },
    ...over
});
const layerEl = () => document.querySelector('.receptacle-label-layer');
const tagCount = () => document.querySelectorAll('.receptacle-label').length;

test('labelsBlocked: minigame, interaction menu or game menu', () => {
    assert.equal(labels.labelsBlocked({}), false);
    assert.equal(labels.labelsBlocked({ MinigameFramework: { currentMinigame: null }, isInteractionMenuOpen: () => false, gameMenu: { isOpen: false } }), false);
    assert.equal(labels.labelsBlocked({ MinigameFramework: { currentMinigame: {} } }), true);
    assert.equal(labels.labelsBlocked({ isInteractionMenuOpen: () => true }), true);
    assert.equal(labels.labelsBlocked({ gameMenu: { isOpen: true } }), true);
});

test('update hides the labels while a minigame, menu or game menu is open, and restores them after', () => {
    const w = mkWin();
    const l = labels.createReceptacleLabels(w, document);
    l.update();
    assert.equal(tagCount(), 1);
    w.MinigameFramework = { currentMinigame: {} }; l.update();
    assert.equal(tagCount(), 0);
    w.MinigameFramework.currentMinigame = null; l.update();
    assert.equal(tagCount(), 1);
    w.isInteractionMenuOpen = () => true; l.update();
    assert.equal(tagCount(), 0);
    w.isInteractionMenuOpen = () => false; l.update();
    assert.equal(tagCount(), 1);
    w.gameMenu = { isOpen: true }; l.update();
    assert.equal(tagCount(), 0);
    w.gameMenu.isOpen = false; l.update();
    assert.equal(tagCount(), 1);
    l.reset();
});

test('the label layer sits under the minigame container (1500) and the interaction menu (10000)', () => {
    const w = mkWin(); const l = labels.createReceptacleLabels(w, document); l.update();
    const css = document.getElementById('receptacle-labels-style').textContent;
    const z = Number(/\.receptacle-label-layer[^}]*z-index:\s*(\d+)/.exec(css)[1]);
    assert.ok(z < 1500, `z-index ${z}`);
    l.reset();
});

test('reset removes the layer; update re-creates it; a detached layer is replaced', () => {
    const w = mkWin(); const l = labels.createReceptacleLabels(w, document);
    l.update();
    assert.ok(layerEl()); assert.equal(tagCount(), 1);
    l.reset();
    assert.equal(layerEl(), null);
    l.update();
    assert.ok(layerEl()); assert.equal(tagCount(), 1);
    // something else removes the node: labels must not go to the detached one
    layerEl().remove();
    l.update();
    assert.ok(layerEl(), 'a fresh layer is attached');
    assert.equal(tagCount(), 1);
    l.reset();
});

test('resetReceptacleLabels is exported, safe with nothing shown, and clears the shared layer', () => {
    assert.equal(typeof labels.resetReceptacleLabels, 'function');
    labels.resetReceptacleLabels();
    Object.assign(window, mkWin());
    labels.tickReceptacleLabels();
    assert.ok(layerEl());
    labels.resetReceptacleLabels();
    assert.equal(layerEl(), null);
    labels.resetReceptacleLabels();
    for (const k of ['currentPlayerRoom', 'rooms', 'player', 'inventory', 'game']) delete window[k];
});

test('the label layer is hidden by CSS while the game menu overlay is visible (the scene is paused, so no tick)', () => {
    const w = mkWin(); const l = labels.createReceptacleLabels(w, document); l.update();
    const css = document.getElementById('receptacle-labels-style').textContent;
    assert.match(css, /#game-menu-overlay\.visible\)\s*\.receptacle-label-layer\s*\{\s*display:\s*none/);
    l.reset();
});
