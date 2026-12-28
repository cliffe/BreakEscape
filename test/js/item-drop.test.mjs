// A dropped item looks like itself (feedback plan, section 5): its picture is its
// `sprite`, else its `type` (as the tray and a reload choose it), loaded on demand when
// it is not loaded yet, and the neutral `dropped_item` picture only when its file is
// missing; never the key. The saved drop carries no texture.
// Run with: node test/js/item-drop.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { EventEmitter } from 'node:events';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { querySelector: () => null };
const { dropTextureKey, ensureDropTexture, dropInventoryItem, persistDrop, evictOldDrops, MAX_DROP_COPIES_PER_ROOM, DROPPED_ITEM_TEXTURE, isDoorwayDrop, doorwayNoticeText } =
    await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);

// A Phaser-like scene: textures that exist, and a loader whose files on disk are `onDisk`.
function fakeScene(loaded = [], onDisk = [], sizes = {}) {
    const keys = new Set(['__DEFAULT', ...loaded]);
    const load = new EventEmitter();
    const queue = [];
    load.loaded = [];
    load.image = (key, url) => queue.push({ key, url });
    load.start = () => {
        // finish asynchronously, as Phaser does
        setImmediate(() => {
            while (queue.length) {
                const f = queue.shift();
                load.loaded.push(f.url);
                if (onDisk.includes(f.key)) { keys.add(f.key); load.emit(`filecomplete-image-${f.key}`, f.key); }
                else load.emit('loaderror', { key: f.key });
            }
        });
    };
    const sprites = [];
    return {
        textures: { exists: (k) => keys.has(k) },
        load,
        sprites,
        add: {
            sprite(x, y, key) {
                // Each picture has its size (16x16 unless `sizes` says otherwise)
                const dim = (k) => sizes[k] || [16, 16];
                const s = {
                    x, y, key, scene: true, active: true, displayWidth: dim(key)[0], displayHeight: dim(key)[1],
                    textureLog: [key],
                    setOrigin() { return s; }, setInteractive() { return s; }, setDepth(d) { s.depth = d; return s; },
                    setPosition(px, py) { s.x = px; s.y = py; return s; },
                    setTexture(k) { s.key = k; s.textureLog.push(k); [s.displayWidth, s.displayHeight] = dim(k); return s; }
                };
                sprites.push(s);
                return s;
            }
        }
    };
}
const settle = () => new Promise(r => setImmediate(() => setImmediate(r)));

test('the texture key: sprite, else type, never the key', () => {
    assert.equal(dropTextureKey({ type: 'usb', sprite: 'icon_deviceB' }), 'icon_deviceB');
    assert.equal(dropTextureKey({ type: 'm09_box_taped1' }), 'm09_box_taped1');
    assert.equal(dropTextureKey({ type: 'usb', sprite: '' }), 'usb');
    assert.equal(dropTextureKey({}), DROPPED_ITEM_TEXTURE);
    assert.equal(dropTextureKey(null), DROPPED_ITEM_TEXTURE);
    // the same rule as the tray's inventoryImageKey
    const inv = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
    assert.match(inv, /const named = itemData\?\.sprite;\s*\n\s*const key = \(typeof named === 'string' && named\) \? named : itemData\?\.type;/);
});

test('the neutral picture exists, and nothing in the drop falls back to the key', () => {
    assert.ok(existsSync(join(js, '../assets/objects/dropped_item.png')));
    const src = readFileSync(join(js, 'systems/item-drop.js'), 'utf8');
    assert.doesNotMatch(src, /'key'/);
});

test('ensureDropTexture: a loaded picture is used at once', () => {
    const scene = fakeScene(['icon_deviceB']);
    const got = [];
    assert.equal(ensureDropTexture(scene, 'icon_deviceB', k => got.push(k)), 'ready');
    assert.deepEqual(got, ['icon_deviceB']);
    assert.deepEqual(scene.load.loaded, []);
});

test('ensureDropTexture: a picture not loaded yet is loaded from objects/ and then used', async () => {
    const scene = fakeScene([], ['qr_card']);
    const got = [];
    assert.equal(ensureDropTexture(scene, 'qr_card', k => got.push(k)), 'loading');
    await settle();
    assert.deepEqual(scene.load.loaded, ['objects/qr_card.png']);
    assert.deepEqual(got, ['qr_card']);
    assert.equal(scene.load.listenerCount('loaderror'), 0, 'listeners cleaned up');
});

test('ensureDropTexture: a missing file falls back to the neutral picture, loaded on demand', async () => {
    const scene = fakeScene([], ['dropped_item']);
    const got = [];
    ensureDropTexture(scene, 'no_such_picture', k => got.push(k));
    await settle();
    await settle();
    assert.deepEqual(scene.load.loaded, ['objects/no_such_picture.png', 'objects/dropped_item.png']);
    assert.deepEqual(got, ['dropped_item']);

    const scene2 = fakeScene(['dropped_item'], []);
    const got2 = [];
    ensureDropTexture(scene2, 'no_such_picture', k => got2.push(k));
    await settle();
    assert.deepEqual(got2, ['dropped_item']);
    assert.equal(scene2.load.listenerCount('loaderror'), 0);
});

// The drop itself, with a fake world around it.
function world(scene) {
    const removed = [];
    const added = [];
    const fetches = [];
    const emitted = [];
    Object.assign(window, {
        game: scene,
        player: { x: 50, y: 60, body: { center: { x: 50, y: 60 } } },
        currentPlayerRoom: 'lab',
        rooms: { lab: { position: { x: 0, y: 0 }, objects: {} } },
        pathfindingManager: null,
        breakEscapeConfig: { gameId: 7 },
        removeFromInventory: (s) => { removed.push(s); return true; },
        RoomStateSync: { addItemToRoom: async (roomId, data, opts) => { added.push({ roomId, data, opts }); return true; } },
        eventDispatcher: { emit(name, p) { emitted.push({ name, ...p }); } },
        gameAlert() {}
    });
    globalThis.fetch = async (url, init) => { fetches.push({ url, body: JSON.parse(init.body) }); return { json: async () => ({ success: true }) }; };
    return { removed, added, fetches, emitted };
}
const trayEl = (data) => ({ scenarioData: { ...data, takeable: false }, src: '/x.png' }); // a DOM <img>: no texture

test('a dropped BadUSB shows its own sprite, not the key (game 80)', async () => {
    const scene = fakeScene(['icon_deviceB', 'key', 'usb']);
    const w = world(scene);
    const payload = dropInventoryItem(trayEl({ id: 'kit_deviceB', type: 'usb', name: 'BadUSB', sprite: 'icon_deviceB', droppable: true, needsTag: 'usb_device' }));
    assert.equal(payload.itemId, 'kit_deviceB');
    assert.deepEqual(scene.sprites[0].textureLog, ['icon_deviceB']);
    await window.rooms.lab.objects.kit_deviceB._dropSync;
    assert.equal(w.added.length, 1);
    assert.equal('texture' in w.added[0].data, false, 'no texture is sent');
    assert.equal(w.added[0].opts.sourceType, 'player_drop');
    assert.deepEqual(w.fetches.map(f => f.body), [{ action_type: 'remove', item: { id: 'kit_deviceB' } }]);
});

test('an item whose picture is not loaded shows it once it loads', async () => {
    const scene = fakeScene(['dropped_item'], ['charging_cable']);
    world(scene);
    dropInventoryItem(trayEl({ id: 'kit_cable', type: 'usb', name: 'Charging cable', sprite: 'charging_cable', droppable: true }));
    const s = scene.sprites[0];
    assert.equal(s.key, 'dropped_item', 'the neutral picture while it loads');
    await settle();
    assert.equal(s.key, 'charging_cable');
    assert.equal(s.textureLog.includes('key'), false);
});

test('an item whose picture file is missing ends on the neutral picture', async () => {
    const scene = fakeScene([], ['dropped_item']);
    world(scene);
    dropInventoryItem(trayEl({ id: 'odd', type: 'odd_type', name: 'Odd thing', droppable: true }));
    const s = scene.sprites[0];
    assert.equal(s.key, '__DEFAULT');
    await settle();
    await settle();
    assert.equal(s.key, 'dropped_item');
});

test('an item picked up again before its picture loads is left alone', async () => {
    const scene = fakeScene([], ['parcel_pic']);
    world(scene);
    dropInventoryItem(trayEl({ id: 'parcel', type: 'm', sprite: 'parcel_pic', droppable: true }));
    const s = scene.sprites[0];
    s.active = false;
    await settle();
    assert.equal(s.key, '__DEFAULT');
});

test('persistDrop sends placement and identity, no texture', async () => {
    const scene = fakeScene(['x']);
    const w = world(scene);
    const ok = await persistDrop(window, 'lab', window.rooms.lab, {}, { id: 'p', type: 'm', name: 'P' }, { x: 64, y: 96 }, { x: 2, y: 3 });
    assert.equal(ok, true);
    assert.deepEqual(Object.keys(w.added[0].data).sort(), ['id', 'interactable', 'name', 'position', 'takeable', 'type', 'x', 'y']);
    assert.deepEqual(w.added[0].data.position, { x: 2, y: 3 });
});

test('a picture loaded on demand is placed by its own size: saved top-left, event after it arrives', async () => {
    // A 32x32 picture, not loaded; the neutral stand-in is 16x16. Feet at (50, 60).
    const scene = fakeScene(['dropped_item'], ['big_box'], { big_box: [32, 32] });
    const w = world(scene);
    const payload = dropInventoryItem(trayEl({ id: 'box', type: 'm', name: 'Box', sprite: 'big_box', droppable: true }));
    assert.equal(w.emitted.length, 0, 'nothing is announced before the picture is on');
    assert.equal(w.added.length, 0, 'nothing is saved before the picture is on');
    await window.rooms.lab.objects.box._dropSync;
    const s = scene.sprites[0];
    assert.equal(s.key, 'big_box');
    assert.deepEqual([s.x, s.y], [50, 68], 'centred one cell in front of the feet by its own size');
    assert.deepEqual(w.added[0].data.position, { x: 34 / 32, y: 52 / 32 }, 'the top-left of the 32x32 picture');
    assert.equal(w.emitted.length, 1);
    assert.equal(w.emitted[0].name, 'item_dropped:box');
    assert.deepEqual([payload.x, payload.y], [50, 68]);
});

test('a magnet whose picture loads on demand snaps to the table by the loaded size', async () => {
    const scene = fakeScene(['dropped_item'], ['cake_pic'], { cake_pic: [24, 20], table_pic: [96, 48] });
    const w = world(scene);
    // A table just above the feet (50, 60): its rect is x 0..96, y 0..48
    const table = { x: 48, y: 24, displayWidth: 96, displayHeight: 48, texture: { key: 'table_pic' },
        objectId: 'tbl', scenarioData: { type: 'table' } };
    window.rooms.lab.objects.tbl = table;
    dropInventoryItem(trayEl({ id: 'cake', type: 'm', name: 'Cake', sprite: 'cake_pic', droppable: true,
        affordance: { magnet: { tag: 'food' } } }));
    await window.rooms.lab.objects.cake._dropSync;
    const s = scene.sprites[0];
    assert.equal(s.key, 'cake_pic');
    assert.equal(w.emitted[0].onTable, 'tbl', 'on the table');
    // Its base stands on the table: top = base row - its own 20 px height
    const top = s.y - 10;
    assert.equal(w.added[0].data.position.y, top / 32);
    assert.ok(w.added[0].data.position.elevation > 0, 'raised on the table');
});

// ---- Code review R1 (engine feedback changes) ----

// m3: the stand-in is loaded with the game, so a drop that loads its picture is never invisible
test('the neutral stand-in is preloaded with the other object pictures', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /this\.load\.image\('dropped_item', 'objects\/dropped_item\.png'\);/);
});

// m4: a room torn down while the picture loads puts the item back in the tray
test('a drop whose sprite is torn down before its picture loads goes back in the tray, saved nothing', async () => {
    const scene = fakeScene(['dropped_item'], ['slow_pic']);
    const w = world(scene);
    const back = [];
    window.inventory = { items: [] };
    window.addToInventory = (s) => { back.push(s); window.inventory.items.push({ scenarioData: s.scenarioData }); };
    dropInventoryItem(trayEl({ id: 'slow', type: 'usb', name: 'Slow stick', sprite: 'slow_pic', droppable: true }));
    const s = scene.sprites[0];
    s.scene = undefined; s.active = false;          // Phaser's destroy()
    const saved = await window.rooms.lab.objects.slow?._dropSync;
    assert.equal(saved, false);
    assert.equal(window.rooms.lab.objects.slow, undefined, 'the dead sprite is out of the room');
    assert.equal(back.length, 1);
    assert.equal(back[0]._restoredFromSave, true, 'no server add, no pickup actions again');
    assert.equal(back[0].scenarioData.id, 'slow');
    assert.equal(back[0].scenarioData.takeable, false);
    assert.equal(back[0].texture.key, 'slow_pic');
    assert.equal(w.added.length, 0);
    assert.equal(w.fetches.length, 0);
    assert.equal(w.emitted.length, 0);
    delete window.addToInventory;
});

test('an item picked up and then torn down is not put in the tray twice', async () => {
    const scene = fakeScene(['dropped_item'], ['slow_pic2']);
    world(scene);
    const back = [];
    window.addToInventory = (s) => back.push(s);
    dropInventoryItem(trayEl({ id: 'slow2', type: 'usb', sprite: 'slow_pic2', droppable: true }));
    // picked up (addToInventory put it in the tray), then the room went
    window.inventory = { items: [{ scenarioData: { id: 'slow2' } }] };
    const s = scene.sprites[0];
    s.active = false; s.scene = undefined;
    const sync = window.rooms.lab.objects.slow2._dropSync;
    assert.equal(await sync, false);
    assert.deepEqual(back, []);
    // picked up with the scene still there: left alone, as before
    const scene2 = fakeScene(['dropped_item'], ['slow_pic3']);
    world(scene2);
    window.inventory = { items: [] };
    dropInventoryItem(trayEl({ id: 'slow3', type: 'usb', sprite: 'slow_pic3', droppable: true }));
    scene2.sprites[0].active = false;
    assert.equal(await window.rooms.lab.objects.slow3._dropSync, false);
    assert.deepEqual(back, []);
    delete window.addToInventory;
});

test('UX slice 15 (R15): the drop is aimed in front of the feet, then snapped to a walkable cell', async () => {
    const { dropPoint, DROP_AHEAD_PX } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    assert.deepEqual(dropPoint({ x: 50, y: 60 }, null), { x: 50, y: 60 + DROP_AHEAD_PX }, 'below the feet');
    const asked = [];
    const pm = { findNearestWalkableWorldCell: (x, y, r) => { asked.push([x, y, r]); return { x: 52, y: 68 }; } };
    assert.deepEqual(dropPoint({ x: 50, y: 60 }, pm), { x: 52, y: 68 });
    assert.deepEqual(asked, [[50, 60 + DROP_AHEAD_PX, 0]], 'the aim cell is tried first, on its own');
    assert.ok(DROP_AHEAD_PX > 0);
});

// A grid of 8 px cells over (0,0)-(320,320); `blocked(cx, cy)` says which cells are walls.
function gridPm(blocked = () => false) {
    const step = 8;
    const asked = [];
    return {
        asked,
        worldGridBounds: { minX: 0, minY: 0, cols: 40, rows: 40, step },
        findNearestWalkableWorldCell(x, y, r) {
            asked.push([x, y, r]);
            const cx0 = Math.floor(x / step), cy0 = Math.floor(y / step);
            let best = null, bd = Infinity;
            for (let cy = cy0 - r; cy <= cy0 + r; cy++) for (let cx = cx0 - r; cx <= cx0 + r; cx++) {
                if (cx < 0 || cy < 0 || cx >= 40 || cy >= 40 || blocked(cx, cy)) continue;
                const p = { x: cx * step + 4, y: cy * step + 4 };
                const d = (p.x - x) ** 2 + (p.y - y) ** 2;
                if (d < bd) { bd = d; best = p; }
            }
            return best;
        }
    };
}

test('UX slice 15 R1 (M1): a desk drawn just below the feet sends the drop to the feet or a side cell', async () => {
    const { dropPoint, dropSpotClear } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const size = { w: 16, h: 16 };
    const roomRect = { x: 0, y: 0, w: 320, h: 320 };
    // Feet at (60, 156): the aim cell (60, 164) is walkable floor by the grid (a desk's top
    // counts as floor) but the desk sprite from y 166 down, depth 206, draws over it.
    const desk = { x: 40, y: 166, w: 64, h: 40, depth: 206 };
    const at = dropPoint({ x: 60, y: 156 }, gridPm(), { size, roomRect, props: [desk] });
    assert.ok(dropSpotClear(at, size, { roomRect, props: [desk] }), 'the chosen spot shows');
    assert.ok(at.y < 164, 'not the aim cell inside the desk');
    assert.ok(Math.abs(at.x - 60) <= 12 && Math.abs(at.y - 156) <= 4, 'the feet or one cell to the side');
    // With the desk out of the way the aim cell is taken
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(), { size, roomRect, props: [] }), { x: 60, y: 164 });
    // A prop drawn under the item (lower depth) does not count
    const rug = { ...desk, depth: 100 };
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(), { size, roomRect, props: [rug] }), { x: 60, y: 164 });
    // A static body over the aim box counts like a prop
    const strip = { x: 40, y: 160, w: 64, h: 20 };
    const b = dropPoint({ x: 60, y: 156 }, gridPm(), { size, roomRect, bodies: [strip] });
    assert.ok(b.y < 164);
});

test('UX slice 15 R1 (M1): the side cells are tried when the aim and the feet are both covered', async () => {
    const { dropPoint } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const size = { w: 16, h: 16 };
    // A chair drawn over x 56..72 from y 140 down: it covers the aim and feet boxes
    // (x 52..68) by half and the right cell's (60..76) by most; the left cell's box
    // (44..60) only by a 4 px sliver, so the drop goes one cell left.
    const chair = { x: 56, y: 140, w: 16, h: 40, depth: 400 };
    const at = dropPoint({ x: 60, y: 156 }, gridPm(), { size, roomRect: { x: 0, y: 0, w: 320, h: 320 }, props: [chair] });
    assert.deepEqual(at, { x: 52, y: 156 }, 'one cell left of the feet');
});

test('UX slice 15 R1 ruling: the wider rings run front before behind, nearer first, facing side first', async () => {
    const { dropRingOffsets } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const none = dropRingOffsets();
    assert.equal(none.length, 20, 'four diagonals and the 16 cells two steps out');
    assert.deepEqual(none.slice(0, 4), [[-1, 1], [1, 1], [-1, -1], [1, -1]], 'diagonals: front first, left first with no facing');
    assert.deepEqual(none[4], [0, 2], 'two steps: straight in front first');
    assert.deepEqual(none.slice(-1)[0][1], -2, 'two steps behind last');
    const right = dropRingOffsets('right');
    assert.deepEqual(right.slice(0, 2), [[1, 1], [-1, 1]], 'facing right: front-right first');
    assert.deepEqual(right.slice(4, 7), [[0, 2], [1, 2], [-1, 2]]);
    assert.deepEqual(dropRingOffsets('down-left').slice(0, 2), [[-1, 1], [1, 1]]);
});

test('UX slice 15 R1 ruling: a diagonal cell, then a cell two steps out, when the first four are blocked', async () => {
    const { dropPoint } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const size = { w: 16, h: 16 };
    const roomRect = { x: 0, y: 0, w: 320, h: 320 };
    // Feet at (60, 156) = cell (7, 19). Aim (7, 20), feet, left (6, 19), right (8, 19) unwalkable
    const firstFour = (cx, cy) => (cx === 7 && (cy === 19 || cy === 20)) || ((cx === 6 || cx === 8) && cy === 19);
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(firstFour), { size, roomRect }), { x: 52, y: 164 }, 'front-left diagonal');
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(firstFour), { size, roomRect, facing: 'right' }), { x: 68, y: 164 }, 'front-right when facing right');
    // Everything within one cell unwalkable: straight in front, two steps
    const ring1 = (cx, cy) => Math.abs(cx - 7) <= 1 && Math.abs(cy - 19) <= 1;
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(ring1), { size, roomRect }), { x: 60, y: 172 });
    // ... and with the three cells two steps in front covered by a prop drawn over them,
    // the facing side's front cell two steps out (2, 1)
    const pot = { x: 44, y: 164, w: 32, h: 16, depth: 999 };
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(ring1), { size, roomRect, props: [pot], facing: 'right' }), { x: 76, y: 164 });
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(ring1), { size, roomRect, props: [pot], facing: 'left' }), { x: 44, y: 164 });
    // A diagonal outside the room is skipped
    const inRoom = { x: 56, y: 0, w: 264, h: 320 };
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(firstFour), { size: { w: 8, h: 8 }, roomRect: inRoom }), { x: 68, y: 164 });
});

test('UX slice 15 R1 (m4, n3): nothing clear falls back to the feet, never the raw aim, and stays in the room', async () => {
    const { dropPoint } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const size = { w: 16, h: 16 };
    const wall = { x: 0, y: 0, w: 320, h: 320, depth: 999 };
    // Everything covered: the snapped feet
    const pm = gridPm();
    assert.deepEqual(dropPoint({ x: 61, y: 157 }, pm, { size, props: [wall] }), { x: 60, y: 156 });
    assert.equal(pm.asked.at(-1)[2], 2, 'the feet snap searches two cells');
    // Only the aim cell is unwalkable (a pathfinder that returns null for it): the feet
    const onlyAim = gridPm((cx, cy) => cx === 7 && cy === 20);
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, onlyAim, { size }), { x: 60, y: 156 });
    // No walkable cell anywhere: the raw feet, not the aim 8 px below them
    const none = gridPm(() => true);
    assert.deepEqual(dropPoint({ x: 61, y: 157 }, none, { size }), { x: 61, y: 157 });
    // A doorway foot cell in a room that starts at x 100, where the only walkable cells
    // are in the next room (x < 96): the raw feet, never a cell over there, shifted so the
    // box (x 96..112) lies inside the room (R2 n1): centre x 108
    const roomRect = { x: 100, y: 0, w: 220, h: 320 };
    const nextRoom = gridPm((cx) => cx >= 12);
    assert.deepEqual(dropPoint({ x: 104, y: 76 }, nextRoom, { size, roomRect }), { x: 108, y: 76 });
});

test('UX slice 15 R2 (n1): the last fallback box is clamped into the room on every side', async () => {
    const { dropPoint, clampIntoRoom, dropBox } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const size = { w: 16, h: 16 };
    const roomRect = { x: 0, y: 0, w: 320, h: 320 };
    // A foot cell in the top strip (y 4) with nothing walkable: the box starts 4 px above
    // the room, so the centre moves down to y 8
    const none = gridPm(() => true);
    const at = dropPoint({ x: 228, y: 4 }, none, { size, roomRect });
    assert.deepEqual(at, { x: 228, y: 8 });
    const b = dropBox(at, size);
    assert.ok(b.y >= 0 && b.x >= 0 && b.x + b.w <= 320 && b.y + b.h <= 320, 'the box is inside the room');
    assert.deepEqual(clampIntoRoom({ x: 318, y: 316 }, size, roomRect), { x: 312, y: 312 }, 'right and bottom');
    assert.deepEqual(clampIntoRoom({ x: 2, y: 100 }, size, roomRect), { x: 8, y: 100 }, 'left');
    assert.deepEqual(clampIntoRoom({ x: 2, y: 3 }, size, null), { x: 2, y: 3 }, 'no room: unchanged');
});

test('UX slice 15 R2 (M1): a door gap or another room under the box is ranked last, not refused', async () => {
    const { dropPoint, dropBox } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const size = { w: 16, h: 16 };
    const roomRect = { x: 0, y: 0, w: 320, h: 320 };
    // A door just south of the feet (60, 156): its rectangle (x 48..80, from y 166) touches
    // the aim box (y 156..172), so the drop goes to a cell whose box clears it
    const door = { x: 48, y: 166, w: 32, h: 64 };
    const at = dropPoint({ x: 60, y: 156 }, gridPm(), { size, roomRect, avoid: [door] });
    const b = dropBox(at, size);
    const touches = b.x < door.x + door.w && b.x + b.w > door.x && b.y < door.y + door.h && b.y + b.h > door.y;
    assert.ok(!touches, `the drop box ${JSON.stringify(b)} clears the door`);
    assert.deepEqual(at, { x: 60, y: 156 }, 'the feet: the first candidate whose box ends above the door');
    // The next room's rectangle under everything in reach: the first clear candidate (the aim)
    const nextRoom = { x: 0, y: 100, w: 320, h: 220 };
    assert.deepEqual(dropPoint({ x: 60, y: 156 }, gridPm(), { size, roomRect, avoid: [nextRoom] }), { x: 60, y: 164 });
    // A side cell when the aim and feet both touch the door (a door on the feet's column)
    const column = { x: 56, y: 120, w: 8, h: 80 };
    const side = dropPoint({ x: 60, y: 156 }, gridPm(), { size, roomRect, avoid: [column] });
    assert.ok(Math.abs(side.x - 60) >= 8, 'off the door column');
    const sb = dropBox(side, size);
    assert.ok(sb.x >= 64 || sb.x + sb.w <= 56, 'the box clears the column');
});

test('UX slice 15 R2 (M1, n2): dropClearance lists door sprites and touching rooms to avoid, and only nearby bodies', async () => {
    const { dropClearance } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const body = (left, top, right, bottom) => ({ left, top, right, bottom, enable: true, gameObject: {} });
    const statics = [body(10, 10, 40, 20), body(2000, 2000, 2040, 2020), body(-30, 50, -10, 60)];
    const scene = { physics: { world: { staticBodies: { iterate: f => statics.forEach(f) }, bodies: { iterate: () => {} } } } };
    const map = (w, h) => ({ widthInPixels: w, heightInPixels: h });
    const lobby = { position: { x: 0, y: 0 }, map: map(320, 320), objects: {},
        doorSprites: [{ x: 48, y: 32, displayWidth: 32, displayHeight: 64, originX: 0.5, originY: 0.5 }] };
    const usb = { position: { x: 0, y: -256 }, map: map(320, 320), objects: {}, doorSprites: [] };
    const far = { position: { x: 1000, y: 1000 }, map: map(320, 320), objects: {},
        doorSprites: [{ x: 1048, y: 1032, displayWidth: 32, displayHeight: 64 }] };
    const out = dropClearance(scene, usb, null, null, { lobby, usb, far });
    assert.deepEqual(out.roomRect, { x: 0, y: -256, w: 320, h: 320 });
    assert.deepEqual(out.bodies, [{ x: 10, y: 10, w: 30, h: 10 }, { x: -30, y: 50, w: 20, h: 10 }],
        'the far body is left out; one just outside the room (within two cells) is kept');
    assert.deepEqual(out.avoid, [{ x: 32, y: 0, w: 32, h: 64 }, { x: 0, y: 0, w: 320, h: 320 }],
        'the lobby door and the lobby rectangle, not the far room or its door');
});

test('UX slice 15 R2 final (M1): a drop no feet point in its own room can pick up is refused', async () => {
    const { dropPoint, pickupReachable } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    // Feet above y 56 stand in the north room; below, in the south room (the strip where the
    // north floor overlaps the south room's back wall ends there). The sprite centre sits
    // 28 px above the feet, as the player's does.
    const pm = gridPm();
    const deps = {
        findCell: (x, y, r) => pm.findNearestWalkableWorldCell(x, y, r),
        roomAt: (x, y) => (y < 56 ? 'north' : 'south'),
        roomId: 'north',
        footOffset: { x: 0, y: 28 },
        range: 32,
        step: 8
    };
    const reachable = c => pickupReachable(c, deps);
    assert.equal(reachable({ x: 44, y: 60 }), false, 'the cell below the last north feet row: only south feet reach it');
    assert.equal(reachable({ x: 44, y: 52 }), true, 'the feet cell itself is in reach from the feet');
    assert.equal(pickupReachable({ x: 44, y: 60 }, { ...deps, roomId: 'south' }), true, 'from the south it is in reach');
    const feet = { x: 44, y: 52 };
    assert.deepEqual(dropPoint(feet, pm, { size: { w: 16, h: 16 } }), { x: 44, y: 60 }, 'with no rule: the aim');
    assert.deepEqual(dropPoint(feet, pm, { size: { w: 16, h: 16 }, reachable }), { x: 44, y: 52 },
        'with the rule: the aim is skipped and the feet cell taken');
    // Nothing reachable: the feet cell, the fallback
    assert.deepEqual(dropPoint(feet, pm, { size: { w: 16, h: 16 }, reachable: () => false }), { x: 44, y: 52 });
    // No pathfinder or room lookup: every cell counts
    assert.equal(pickupReachable({ x: 44, y: 60 }, { roomId: 'north' }), true);
});

test('UX slice 15 (R15): a 16x16 drop sits with its bottom below the feet, so it draws in front', async () => {
    const scene = fakeScene(['pic']);
    world(scene);
    dropInventoryItem(trayEl({ id: 'stick', type: 'm', name: 'Stick', sprite: 'pic', droppable: true }));
    const s = scene.sprites.at(-1);
    assert.ok(s.y + s.displayHeight / 2 > 60 + 8, 'its bottom is clearly below the feet');
    assert.ok(s.depth > 60 + 8, 'its depth is past the feet line');
});

test('evictOldDrops keeps the newest five dropped copies and drops the evicted servings globals', () => {
    const scene = fakeScene(['x']);
    world(scene);
    const room = window.rooms.lab;
    const globals = {};
    window.gameState = { globalVariables: globals };
    room.objects.tbl = { objectId: 'tbl' };
    const destroyed = [];
    for (let n = 0; n < 8; n++) {
        const id = `dispensed_food__drop_t${n}`;
        room.objects[id] = { destroy() { destroyed.push(id); } };
        globals[`${id}_servings`] = 2;
    }
    globals.other = 1;
    const evicted = evictOldDrops(window, room);
    assert.equal(MAX_DROP_COPIES_PER_ROOM, 5);
    assert.deepEqual(evicted, ['dispensed_food__drop_t0', 'dispensed_food__drop_t1', 'dispensed_food__drop_t2']);
    assert.deepEqual(destroyed, evicted);
    assert.deepEqual(Object.keys(room.objects).sort(), ['dispensed_food__drop_t3', 'dispensed_food__drop_t4', 'dispensed_food__drop_t5', 'dispensed_food__drop_t6', 'dispensed_food__drop_t7', 'tbl']);
    assert.deepEqual(Object.keys(globals).sort(), ['dispensed_food__drop_t3_servings', 'dispensed_food__drop_t4_servings', 'dispensed_food__drop_t5_servings', 'dispensed_food__drop_t6_servings', 'dispensed_food__drop_t7_servings', 'other']);
    assert.deepEqual(evictOldDrops(window, room), [], 'nothing more to evict');
});

test('persistDrop of a dispensed copy evicts the oldest sprite and its servings global, and names the held id in the remove', async () => {
    const scene = fakeScene(['x']);
    const w = world(scene);
    const room = window.rooms.lab;
    window.gameState = { globalVariables: {} };
    for (let n = 0; n < 5; n++) {
        room.objects[`dispensed_food__drop_o${n}`] = { destroy() {} };
        window.gameState.globalVariables[`dispensed_food__drop_o${n}_servings`] = 1;
    }
    room.objects.dispensed_food__drop_new = { destroy() {} };
    const ok = await persistDrop(window, 'lab', room, {}, { id: 'dispensed_food__drop_new', heldId: 'dispensed_food', type: 'cake1', name: 'Cake' }, { x: 1, y: 2 }, { x: 0, y: 0 });
    assert.equal(ok, true);
    assert.deepEqual(w.fetches[0].body.item, { id: 'dispensed_food' });
    assert.equal(room.objects.dispensed_food__drop_o0, undefined, 'the oldest is gone');
    assert.ok(room.objects.dispensed_food__drop_new);
    assert.equal('dispensed_food__drop_o0_servings' in window.gameState.globalVariables, false);
});

// ---- putInventoryItem: "Put in <label>" (ca16 desk boxes) ----
const { putInventoryItem } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);

function putWorld(extra = {}) {
    const events = []; const removes = []; const alerts = []; const removed = [];
    const w = {
        player: { x: 100, y: 100 }, currentPlayerRoom: 'r',
        rooms: { r: { objects: { box: { x: 110, y: 100, displayWidth: 32, displayHeight: 32, scenarioData: { id: 'box', receptacle: { label: 'the box' } } } } } },
        removeFromInventory: (s) => { removed.push(s); return true; },
        sendInventoryRemove: (id) => removes.push(id),
        gameAlert: (...a) => alerts.push(a),
        eventDispatcher: { emit: (n, d) => events.push([n, d]) },
        ...extra
    };
    return { w, events, removes, alerts, removed };
}

test('a put emits item_dropped with into, removes once, saves no room object and registers no magnet', () => {
    const { w, events, removes, alerts, removed } = putWorld();
    const sprite = { scenarioData: { id: 'ca16_ross_mug', needsTag: 'ca16_desk_item', droppable: true } };
    const before = Object.keys(w.rooms.r.objects).length;
    const payload = putInventoryItem(sprite, 'box', { window: w });
    assert.equal(payload.into, 'box');
    assert.equal(payload.itemId, 'ca16_ross_mug');
    assert.deepEqual(events.map(e => e[0]), ['item_dropped:ca16_ross_mug']);
    assert.equal(events[0][1].into, 'box');
    assert.deepEqual(removes, ['ca16_ross_mug']);
    assert.equal(removed.length, 1);
    assert.equal(Object.keys(w.rooms.r.objects).length, before);
    assert.equal(w.needsMagnets, undefined);
    assert.match(alerts[0][0], /Put in the box/);
});

test('a put out of range does nothing and says so', () => {
    const { w, events, removes, removed } = putWorld({ player: { x: 900, y: 900 } });
    const sprite = { scenarioData: { id: 'x', droppable: true } };
    assert.equal(putInventoryItem(sprite, 'box', { window: w }), null);
    assert.equal(events.length + removes.length + removed.length, 0);
});

test('a put into a receptacle that does not take the item: it stays held, one plain line, nothing sent (review 1 M3)', () => {
    const { w, events, removes, alerts, removed } = putWorld();
    w.rooms.r.objects.box.scenarioData.receptacle.accepts = ['ca16_printout'];
    const sprite = { scenarioData: { id: 'ca16_ross_mug', needsTag: 'ca16_desk_item', droppable: true } };
    const hushed = [];
    w.dismissCaptionFor = (o) => hushed.push(o.scenarioData?.id ?? o.id);
    assert.equal(putInventoryItem(sprite, 'box', { window: w }), null);
    assert.equal(events.length + removes.length + removed.length, 0);
    assert.deepEqual(alerts.map(a => a[0]), ["That doesn't go in here."]);
    // the one it takes still goes in
    const right = { scenarioData: { id: 'ca16_note', needsTag: 'ca16_printout', droppable: true } };
    assert.equal(hushed.length, 1, 'the receptacle’s own line is taken down');
    assert.equal(putInventoryItem(right, 'box', { window: w }).into, 'box');
});

// ---- near-miss snap: a floor drop close to a receptacle that takes the item is a "Put in" ----
const recObj = (id, x, y, receptacle) => ({ x, y, displayWidth: 20, displayHeight: 24, active: true, visible: true, scenarioData: { id, receptacle } });
function snapWorld(objects, player = { x: 100, y: 200 }) {
    const w = world(fakeScene(['usb']));
    window.rooms.lab.objects = objects;
    window.player = { x: player.x, y: player.y, body: { center: { x: player.x, y: player.y } } };
    const removes = []; const alerts = [];
    window.sendInventoryRemove = (id) => removes.push(id);
    window.gameAlert = (...a) => alerts.push(a);
    return { w, removes, alerts };
}
const passEl = () => trayEl({ id: 'ca16_ross_pass', type: 'usb', name: 'Pass', droppable: true, needsTag: 'ca16_desk_item' });

test('snap: a drop 60px from a tray that takes it is a Put in (into set, nothing on the floor)', () => {
    const { w, removes, alerts } = snapWorld({ tray: recObj('tray', 100, 140, { label: 'IT returns', accepts: ['ca16_desk_item'] }) });
    const payload = dropInventoryItem(passEl());
    assert.equal(payload.into, 'tray');
    assert.deepEqual(w.emitted.map(e => e.name), ['item_dropped:ca16_ross_pass']);
    assert.deepEqual(removes, ['ca16_ross_pass']);
    assert.equal(w.added.length, 0);
    assert.equal(Object.keys(window.rooms.lab.objects).length, 1, 'no world object made');
    assert.match(alerts[0][0], /Put in IT returns/);
});

test('snap: out of range is an ordinary floor drop (no into)', () => {
    const { w } = snapWorld({ tray: recObj('tray', 100, 20, { label: 'IT returns' }) });   // ~168px away
    const payload = dropInventoryItem(passEl());
    assert.equal(payload.into, undefined);
    assert.equal(w.emitted[0].into, undefined);
    assert.equal(Object.keys(window.rooms.lab.objects).length, 2, 'the dropped item is in the room');
});

test('snap: two receptacles in range: no snap, stays on the floor, toast says to choose', () => {
    const { w, alerts } = snapWorld({
        far: recObj('far', 100, 120, { label: 'Far' }),
        near: recObj('near', 100, 160, { label: 'Near' })
    });
    const payload = dropInventoryItem(passEl());
    assert.equal(payload.into, undefined);
    assert.equal(w.emitted[0].into, undefined);
    assert.equal(Object.keys(window.rooms.lab.objects).length, 3, 'the dropped item is in the room');
    assert.ok(alerts.some(a => /Choose where it goes/.test(a[0])));
});

test('snap: two in range but only one accepts the item: that one snaps', () => {
    snapWorld({
        a: recObj('a', 100, 120, { label: 'A', accepts: ['other'] }),
        b: recObj('b', 100, 160, { label: 'B' })
    });
    assert.equal(dropInventoryItem(passEl()).into, 'b');
});

test('snap: a receptacle that does not accept the item is ignored', () => {
    const { w } = snapWorld({ bin: recObj('bin', 100, 170, { label: 'Bin', accepts: ['something_else'] }) });
    const payload = dropInventoryItem(passEl());
    assert.equal(payload.into, undefined);
    assert.equal(w.emitted[0].into, undefined);
});

test('snap: a receptacle with its own bigger radius still reaches further', () => {
    snapWorld({ big: recObj('big', 100, 60, { label: 'Big', radius: 6 }) });   // ~128px from the edge
    assert.equal(dropInventoryItem(passEl()).into, 'big');
});

test('snap: an explicit small radius is authoritative, so a drop 48px away stays on the floor (no near-miss widening)', () => {
    const { w } = snapWorld({ box: recObj('box', 100, 140, { label: 'Box', radius: 1 }) });   // ~48px from the edge, radius 32px
    const payload = dropInventoryItem(passEl());
    assert.equal(payload.into, undefined);
    assert.equal(w.emitted[0].into, undefined);
    assert.equal(Object.keys(window.rooms.lab.objects).length, 2, 'the dropped item is in the room');
});

test('snap: an explicit small radius still takes a drop right beside it', () => {
    snapWorld({ box: recObj('box', 100, 200, { label: 'Box', radius: 1 }) });
    assert.equal(dropInventoryItem(passEl()).into, 'box');
});

// ---- F-089: opt-in doorway notice (itemDrop.doorwayNotice) ----
test('isDoorwayDrop: overlapping or within the margin of a door or a shared strip, not clear of it', () => {
    const door = { x: 100, y: 0, w: 32, h: 32 };
    assert.equal(isDoorwayDrop({ x: 110, y: 10, w: 16, h: 16 }, { avoid: [door] }), true, 'on the door');
    assert.equal(isDoorwayDrop({ x: 140, y: 10, w: 16, h: 16 }, { avoid: [door] }), true, 'beside it, inside the margin');
    assert.equal(isDoorwayDrop({ x: 200, y: 10, w: 16, h: 16 }, { avoid: [door] }), false, 'well inside the room');
    assert.equal(isDoorwayDrop({ x: 10, y: 10, w: 16, h: 16 }, { avoid: [] }), false);
    assert.equal(isDoorwayDrop({ x: 10, y: 10, w: 16, h: 16 }, {}), false);
});

test('doorwayNoticeText: only a non-blank string under itemDrop.doorwayNotice', () => {
    assert.equal(doorwayNoticeText(undefined), null);
    assert.equal(doorwayNoticeText({}), null);
    assert.equal(doorwayNoticeText({ itemDrop: {} }), null);
    assert.equal(doorwayNoticeText({ itemDrop: { doorwayNotice: '  ' } }), null);
    assert.equal(doorwayNoticeText({ itemDrop: { doorwayNotice: true } }), null);
    assert.equal(doorwayNoticeText({ itemDrop: { doorwayNotice: ' Not in a doorway. ' } }), 'Not in a doorway.');
});

test('a doorway drop shows the scenario sentence only when the scenario opts in', async () => {
    const run = async (scenario, id) => {
        const scene = fakeScene(['icon_x']);
        world(scene);
        const alerts = [];
        window.gameAlert = (...a) => alerts.push(a);
        window.gameScenario = scenario;
        window.rooms.lab.doorSprites = [{ x: 50, y: 60, displayWidth: 32, displayHeight: 32, active: true }];
        dropInventoryItem(trayEl({ id, type: 'usb', name: 'Tide table', sprite: 'icon_x', droppable: true }));
        await window.rooms.lab.objects[id]._dropSync;
        return alerts.map(a => a[0]);
    };
    assert.deepEqual(await run({ itemDrop: { doorwayNotice: 'Too close to the door.' } }, 'dw_a'), ['Dropped Tide table', 'Too close to the door.']);
    assert.deepEqual(await run({}, 'dw_b'), ['Dropped Tide table'], 'no key: unchanged');
    assert.deepEqual(await run(undefined, 'dw_c'), ['Dropped Tide table'], 'no scenario: unchanged');
    delete window.gameScenario;
});

test('dropping a written card says it is out, and claims nothing about it working', async () => {
    const scene = fakeScene(['icon_x']);
    world(scene);
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a[0]);
    dropInventoryItem(trayEl({ id: 'wc', type: 'qr_card', name: 'Raffle card: Ada', sprite: 'icon_x', droppable: true, writtenFor: 'Ada' }));
    await window.rooms.lab.objects.wc._dropSync;
    assert.deepEqual(alerts, ["Raffle card: Ada is out. You'll hear if somebody scans it."]);
});

// ---- a written card left where its person cannot notice it: say so at once ----
const { NPCNeedsSystem } = await import(pathToFileURL(join(js, 'systems/npc-needs.js')).href);
const TAG = 'raffle_card_ada';
// The real rule, over one person (home room `lab`) who stands at `pos`
function needsWith({ pos = { x: 60, y: 60, roomId: 'lab' }, status = {}, interest = {}, npcs = true } = {}) {
    return {
        states: new Map(npcs ? [['ada', { npcId: 'ada', interests: { [TAG]: interest }, home: { roomId: 'lab' } }]] : []),
        world: { npcPos: () => pos, npcStatus: () => status },
        _homeRoom: () => null,
        itemNotice: NPCNeedsSystem.prototype.itemNotice
    };
}
const card = (id) => ({ id, type: 'qr_card', name: 'Raffle card: Ada', sprite: 'icon_x', droppable: true, writtenFor: 'Ada', needsTag: TAG, page: 'clone_flawed' });
const TODAY = "Raffle card: Ada is out. You'll hear if somebody scans it.";
async function dropCard(id, needs, displayName = 'Ada Byron') {
    world(fakeScene(['icon_x']));
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    window.npcNeedsSystem = needs;
    window.npcManager = { npcs: new Map([['ada', { displayName }]]) };
    try {
        dropInventoryItem(trayEl(card(id)));
        await window.rooms.lab.objects[id]._dropSync;
    } finally {
        delete window.npcNeedsSystem;
        delete window.npcManager;
    }
    return alerts;
}

test('written card: the person in the room and in reach keeps today\'s line', async () => {
    assert.deepEqual((await dropCard('n1', needsWith())).map(a => a[0]), [TODAY]);
});

test('written card: the person in another room is named, with what to do', async () => {
    const alerts = await dropCard('n2', needsWith({ pos: { x: 60, y: 60, roomId: 'office' }, interest: { noticeRooms: ['office'] } }));
    assert.deepEqual(alerts.map(a => a[0]), ["Ada Byron isn't in here. Pick it up and leave it near them."]);
    assert.equal(alerts[0][1], 'warning');
    assert.equal(alerts[0][4].plainText, true);
    assert.doesNotMatch(alerts[0][0], /page|flaw|clone|\b(he|she|his|her)\b/i);
});

test('written card: a room they watch keeps today\'s line while they are out of it', async () => {
    assert.deepEqual((await dropCard('n3', needsWith({ pos: { x: 60, y: 60, roomId: 'office' } }))).map(a => a[0]), [TODAY]);
});

test('written card: the person in the room but too far off is said to be unable to see it', async () => {
    const alerts = await dropCard('n4', needsWith({ pos: { x: 900, y: 900, roomId: 'lab' }, interest: { noticeRadius: 2 } }));
    assert.deepEqual(alerts.map(a => a[0]), ["Ada Byron can't see it from there. Pick it up and leave it near them."]);
});

test('written card: nobody to find, or someone who has gone, keeps today\'s line', async () => {
    const away = { x: 60, y: 60, roomId: 'office' };
    const interest = { noticeRooms: ['office'] };
    for (const [id, needs] of [
        ['g1', undefined], ['g2', needsWith({ npcs: false })],
        ['g3', needsWith({ pos: away, interest, status: { hidden: true } })],
        ['g4', needsWith({ pos: away, interest, status: { ko: true } })]
    ]) assert.deepEqual((await dropCard(id, needs)).map(a => a[0]), [TODAY], id);
});

test('written card: a hostile display name is shown as plain text', async () => {
    const name = '<img src=x onerror=alert(1)>';
    const alerts = await dropCard('h1', needsWith({ pos: { x: 60, y: 60, roomId: 'office' }, interest: { noticeRooms: ['office'] } }), name);
    assert.equal(alerts[0][0], `${name} isn't in here. Pick it up and leave it near them.`);
    assert.equal(alerts[0][4].plainText, true);
});

test('written card put in a receptacle: the person will not find it there', () => {
    const { w, alerts } = putWorld();
    w.npcNeedsSystem = needsWith({ pos: { x: 60, y: 60, roomId: 'r' } });
    window.npcManager = { npcs: new Map([['ada', { displayName: 'Ada Byron' }]]) };
    try {
        putInventoryItem({ scenarioData: card('p1') }, 'box', { window: w });
    } finally {
        delete window.npcManager;
    }
    assert.match(alerts[0][0], /^Put in .*\. Ada Byron won't find it in there\.$/);
    assert.equal(alerts[0][4].plainText, true);
});

// ---- picking a just-dropped written card up again: one tap, no "Interact with" menu ----
const { freshCardPick, isFreshCard, pickInteractable, FRESH_CARD_MS } =
    await import(pathToFileURL(join(js, 'systems/interaction-reach.js')).href);

test('a written card is stamped when dropped, another item is not', async () => {
    world(fakeScene(['icon_x']));
    window.gameAlert = () => {};
    dropInventoryItem(trayEl({ ...card('s1'), writtenFor: '<b onclick=x>' }));
    dropInventoryItem(trayEl({ id: 's2', type: 'usb', name: 'Stick', sprite: 'icon_x', droppable: true }));
    const { s1, s2 } = window.rooms.lab.objects;
    await s1._dropSync; await s2._dropSync;
    assert.equal(isFreshCard(s1), true);
    assert.equal(isFreshCard(s1, s1._droppedAt + FRESH_CARD_MS), false);
    assert.equal(isFreshCard(s2), false);
});

test('tap: a fresh card beats an object beside it, not one the tap is squarely on', () => {
    const cand = (sprite, extra = {}) => ({ isObject: true, sprite, ...extra });
    const fresh = { _droppedAt: 1000 };
    const drum = cand({});
    const on = { underTap: true, onObjectPixels: true };
    assert.equal(freshCardPick([drum, cand(fresh)], 2000).sprite, fresh, 'tap near both');
    assert.equal(freshCardPick([cand({}, on), cand(fresh, on)], 2000).sprite, fresh, 'overlapping');
    assert.equal(freshCardPick([cand({}, on), cand(fresh)], 2000), null, 'on the drum');
    assert.equal(freshCardPick([drum, cand(fresh)], 1000 + FRESH_CARD_MS), null, 'a minute on');
    assert.equal(freshCardPick([drum], 2000), null);
});

test('E: a fresh card beats an object beside it, never a person', () => {
    const obj = (x, y, extra = {}) => ({ x, y, displayWidth: 16, displayHeight: 16, active: true, visible: true, interactable: true, scenarioData: {}, ...extra });
    const player = { x: 100, y: 100, direction: 'right' };
    const drum = obj(130, 92);
    const fresh = obj(92, 118, { _droppedAt: Date.now() });   // below; the player faces the drum
    const deps = (npcSprites = []) => ({
        rooms: { r: { objects: { drum, fresh }, npcSprites } },
        range: 64, rangeSq: 64 * 64, lineClear: () => true, npcReachDistSq: (p, n, d) => d
    });
    assert.equal(pickInteractable(player, deps()).target, fresh);
    const npc = { x: 130, y: 100, _isNPC: true, active: true, visible: true };
    assert.equal(pickInteractable(player, deps([npc])).kind, 'npc');
    fresh._droppedAt -= FRESH_CARD_MS;
    assert.equal(pickInteractable(player, deps()).target, drum);
});

test('"through" side walls: a drop never lands on the shared wall column while another cell is clear', async () => {
    const { dropPoint, dropClearance } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
    const size = { w: 16, h: 16 };
    const roomRect = { x: 0, y: 0, w: 320, h: 320 };
    const column = { x: 96, y: 0, w: 32, h: 320 };
    // Feet on the column's west edge: every cell that touches it is passed over for one clear of it
    const at = dropPoint({ x: 100, y: 100 }, null, { size, roomRect, refuse: [column] });
    assert.equal(at.x - size.w / 2 >= column.x + column.w || at.x + size.w / 2 <= column.x, true, JSON.stringify(at));
    assert.deepEqual(dropPoint({ x: 100, y: 100 }, null, { size, roomRect }), dropPoint({ x: 100, y: 100 }, null, { size, roomRect, refuse: [] }));
    const plain = dropPoint({ x: 100, y: 100 }, null, { size, roomRect });
    assert.ok(plain.x + size.w / 2 > column.x, 'without refuse the aim lands on the column, as before');
    // dropClearance passes the columns doors.js gives, and adds no key when there are none
    const room = { position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 320 }, objects: {}, doorSprites: [] };
    const saved = globalThis.window?.sharedSideWallColumns;
    globalThis.window ||= globalThis;
    try {
        window.sharedSideWallColumns = () => [column];
        assert.deepEqual(dropClearance({}, room, null, null, { room }).refuse, [column]);
        window.sharedSideWallColumns = () => [];
        assert.equal('refuse' in dropClearance({}, room, null, null, { room }), false);
        delete window.sharedSideWallColumns;
        assert.equal('refuse' in dropClearance({}, room, null, null, { room }), false);
    } finally { if (saved) window.sharedSideWallColumns = saved; }
});
