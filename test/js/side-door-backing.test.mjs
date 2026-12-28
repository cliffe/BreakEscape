// Backing under an open side door (eh/side-door-backing). createRoom cuts the floor tile under a side doorway and
// the open frames of door_side_sheet_32 are partly transparent, so the doorway showed the black canvas. doors.js now
// puts an opaque image of the room's own neighbouring floor tile just below the door sprite.
// Real code paths: rooms.js places the rooms, doors.js (heavy imports stubbed, as shared-doorway.test.mjs does) builds
// and opens the doors, door-gates.js animates a gate. Only Phaser's scene and tile layers are faked.
// Run with: node test/js/side-door-backing.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const mk = (own = {}) => new Proxy(function () {}, { get: (t, k) => k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = mk({ Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } });
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const rooms = await import(join(js, 'core/rooms.js'));
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
await import(dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8')));

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', 'export const handleUnlock = () => {}, notifyServerUnlock = async () => ({ success: true }), playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const doors = await import(dataUrl(src));
console.log = () => {}; console.error = () => {}; console.warn = () => {};

const T = 32;
const tilemaps = { get: (t) => ({ json: { width: Number(/^w(\d+)/.exec(t)[1]), height: 10 } }) };
function layout(spec) {
    const sc = { startRoom: Object.keys(spec)[0], rooms: {} };
    for (const [id, [w, connections]] of Object.entries(spec)) sc.rooms[id] = { type: `w${w}`, connections };
    window.gameScenario = sc;
    const positions = rooms.calculateRoomPositions({ cache: { tilemap: tilemaps } });
    window.roomPositions = positions;
    return { sc, positions, dims: window.roomDimensions };
}

function fakeScene() {
    const made = [], images = [], rects = [], frames = [];
    const base = (x, y, key) => {
        const s = {
            x, y, key, active: true, visible: true, alpha: 1, flipX: false, frame: 0, depth: 0, scene: {}, body: null, handlers: {},
            setFrame(f) { this.frame = f; return this; }, setFlipX(v) { this.flipX = v; return this; },
            setOrigin() { return this; }, setDepth(d) { this.depth = d; return this; },
            setAlpha(a) { this.alpha = a; return this; }, setVisible(v) { this.visible = v; return this; },
            setTint() { return this; }, setActive(v) { this.active = v; return this; },
            play(a) { this.played = a; return this; }, playReverse() { return this; },
            once(ev, fn) { this.handlers[ev] = fn; },
            destroy() { this.active = false; this.scene = null; this.destroyed = true; this.handlers.destroy?.(); }
        };
        return s;
    };
    const sprite = (x, y, key) => { const s = base(x, y, key); made.push(s); return s; };
    const image = (x, y, key, frame) => { const s = base(x, y, key); s.frameName = frame; s.isBacking = true; images.push(s); return s; };
    const rectangle = (x, y, w, h, colour) => { const s = base(x, y, 'rect'); s.w = w; s.h = h; s.colour = colour; s.isBacking = true; rects.push(s); return s; };
    const textures = { get: (key) => ({ has: (n) => frames.includes(`${key}/${n}`), add: (n, i, x, y, w, h) => { frames.push(`${key}/${n}`); (textures.added ||= []).push({ key, n, x, y, w, h }); } }) };
    return {
        made, images, rects, textures,
        add: { sprite, image, rectangle, zone: (x, y) => ({ x, y, setInteractive() { return this; }, destroy() {} }), graphics: () => mk() },
        physics: { add: { existing(s) { s.body = { enable: true, setSize() {}, setOffset() {}, setImmovable() {} }; }, collider() {} } },
        cache: { tilemap: tilemaps },
        textures
    };
}

/**
 * A fake floor layer: every cell has a tile (index 10 + col, so the copied cell is identifiable), except the cells in
 * `cut`, which createRoom has removed. The tileset gives a pixel position from the index.
 */
function floorLayer(position, w, cut, name = 'room') {
    const tileset = { name: 'shell', image: { key: 'shell' }, getTileTextureCoordinates: (i) => ({ x: i * T, y: 64 }) };
    return {
        name, x: Math.round(position.x), y: Math.round(position.y), tileset: [tileset],
        getTileAt(c, r) { if (c < 0 || c >= w || r < 0 || r >= 10 || cut.includes(`${c},${r}`)) return null; return { index: 10 + c, tileset }; }
    };
}

function buildWorld(spec, order, { gate = null, doorStyle = null, loaded = () => true } = {}) {
    const L = layout(spec);
    if (doorStyle) L.sc.doorStyle = doorStyle;
    const scene = fakeScene();
    if (doorStyle) scene.textures.exists = loaded;
    window.rooms = {};
    window.discoveredRooms = new Set();
    doors.initializeDoors(scene, window.rooms);
    window.game = { scene: { isActive: () => true } };
    window.doorGates = gate ? new DoorGates() : undefined;
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit() {} };
    window.npcManager = { npcs: new Map() };
    window.npcBehaviorManager = { getBehavior: () => null };
    window.player = { x: 0, y: 0, body: null };
    window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    window.removeWallTilesForDoorInRoom = () => {};
    doors.doorwayVisuals.clear();
    for (const id of order) {
        const w = Number(/^w(\d+)/.exec(L.sc.rooms[id].type)[1]);
        const pos = L.positions[id];
        // the cells createRoom cuts: the side door cells of this room, from the real door placement
        const cut = doors.calculateDoorPositionsForRoom(id, pos, L.dims[id], L.sc.rooms[id].connections || {}, L.positions, L.dims, L.sc)
            .filter(d => d.direction === 'east' || d.direction === 'west')
            .map(d => `${Math.floor((d.x - Math.round(pos.x)) / T)},${Math.floor((d.y - Math.round(pos.y)) / T)}`);
        const full = gate && gate.room === id ? { doors: [{ connectedRoom: gate.to, direction: gate.direction, gate: gate.cfg }] } : null;
        const layer = floorLayer(pos, w, cut);
        window.rooms[id] = { position: pos, map: { width: w, widthInPixels: L.dims[id].widthPx, heightInPixels: L.dims[id].heightPx }, layers: { [`${id}_room_1`]: layer }, wallsLayers: [], cut };
        window.rooms[id].doorSprites = doors.createDoorSpritesForRoom(id, pos, full);
        window.discoveredRooms.add(id);
    }
    return { L, scene };
}
const sideSprites = (id) => window.rooms[id].doorSprites.filter(s => s.doorProperties.isSideDoor);
const nsSprites = (id) => window.rooms[id].doorSprites.filter(s => !s.doorProperties.isSideDoor);
const animated = () => Object.values(window.rooms).flatMap(r => r.animatedDoors || []);
const door = (list) => list.filter(s => !s.isBacking);

// ---------------------------------------------------------------------------------------------
test('unshared door: animated and static open sprites each get one 32x32 backing of the neighbouring floor tile', () => {
    for (const from of ['a', 'b']) {
        const { scene } = buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
        assert.equal(doors.openDoorForNpc(sideSprites(from)[0], 'npc1'), true);
        assert.equal(scene.images.length, 2, `${from}: two backings (animated + static)`);
        const sprites = door(animated());
        assert.equal(sprites.length, 2);
        for (const s of sprites) {
            assert.ok(s.sdBacking, 'sprite carries its backing');
            assert.equal(s.sdBacking.x, s.x, 'same centre x');
            assert.equal(s.sdBacking.y, s.y, 'same centre y');
            assert.ok(s.sdBacking.depth < s.depth && s.depth - s.sdBacking.depth < 0.1, 'just below the door sprite');
        }
        // a sits in room a's last column (col 9): the copied floor tile is col 8; b's sits in col 0: col 1
        const idx = scene.textures.added.map(f => f.x / T).sort((p, q) => p - q);
        assert.deepEqual(idx, [11 + 0, 10 + 8].sort((p, q) => p - q), `${from}: tile of col 1 (idx 11) and col 8 (idx 18)`);
        for (const f of scene.textures.added) { assert.equal(f.w, 32); assert.equal(f.h, 32); }
    }
});

test('backing size and place cover the cut cell only: 32x32, centred on the sprite, row of the door', () => {
    const { L, scene } = buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    doors.openDoorForNpc(sideSprites('a')[0], 'npc1');
    for (const f of scene.textures.added) { assert.equal(f.w, T); assert.equal(f.h, T); }
    for (const im of scene.images) {
        const col = Math.floor((im.x - Math.round(L.positions.a.x)) / T);
        const cellOwner = col >= 0 && col < 10 ? 'a' : 'b';
        const pos = L.positions[cellOwner];
        // centred on a tile centre, not on a wall neighbour
        assert.equal((im.x - Math.round(pos.x)) % T, T / 2);
        assert.equal((im.y - Math.round(pos.y)) % T, T / 2);
    }
});

test('no physics body, no interactivity, no animation on the backing', () => {
    const { scene } = buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    doors.openDoorForNpc(sideSprites('a')[0], 'npc1');
    for (const b of scene.images) {
        assert.equal(b.body, null, 'no body');
        assert.equal(typeof b.setInteractive, 'undefined', 'never made interactive');
        assert.equal(b.played, undefined);
    }
});

test('the backing is destroyed with the door sprite', () => {
    const { scene } = buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    doors.openDoorForNpc(sideSprites('a')[0], 'npc1');
    const [s1, s2] = door(animated());
    const b1 = s1.sdBacking, b2 = s2.sdBacking;
    s1.destroy();
    assert.equal(b1.destroyed, true);
    assert.equal(s1.sdBacking, null);
    assert.ok(!b2.destroyed, 'the other door keeps its own backing');
    s2.destroy();
    assert.equal(b2.destroyed, true);
});

test('shared doorway: one backing, from either side and in both load orders, copied from the sprite room\'s floor', () => {
    for (const order of [['a', 'b'], ['b', 'a']]) for (const from of ['a', 'b']) {
        const { scene } = buildWorld({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] }, order);
        const tag = `${order}/open from ${from}`;
        assert.equal(doors.openDoorForNpc(sideSprites(from)[0], 'npc1'), true, tag);
        const sprites = door(animated());
        assert.equal(sprites.length, 1, `${tag}: one animated door`);
        assert.equal(scene.images.length, 1, `${tag}: one backing, not two`);
        assert.equal(scene.rects.length, 0, tag);
        const s = sprites[0];
        assert.equal(s.sdBacking.x, s.x);
        assert.ok(s.sdBacking.depth < s.depth, `${tag}: below the door, so the seam rule (the owner paints) is not touched`);
        // the shared column is cut in both rooms and the copy comes from a floor tile that exists
        assert.equal(scene.textures.added.length, 1);
    }
});

test('a suppressed twin of a shared doorway makes no backing', () => {
    buildWorld({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    const twin = sideSprites('a')[0];
    assert.equal(twin.visualSuppressed, true);
    assert.equal(doors.ensureSideDoorBacking(twin, ['a', 'b']), null);
    assert.ok(!twin.sdBacking);
});

test('nothing for N/S doors, a closed door, or a door whose room has no floor tile to copy', () => {
    const { scene } = buildWorld({ a: [10, { east: 'b', north: 'n' }], b: [10, { west: 'a' }], n: [10, { south: 'a' }] }, ['a', 'b', 'n']);
    assert.equal(scene.images.length + scene.rects.length, 0, 'closed doors: no backing (frame 0 of the sheet is opaque)');
    const ns = nsSprites('a')[0];
    assert.equal(doors.ensureSideDoorBacking(ns, ['a']), null, 'a N/S door never gets one');
    // N/S open: the full open path
    doors.openDoorForNpc(ns, 'npc1');
    assert.equal(scene.images.length + scene.rects.length, 0, 'opening a N/S door makes no backing');
    // a room with no floor layer at all
    window.rooms.b.layers = {};
    assert.equal(doors.ensureSideDoorBacking(sideSprites('b')[0], ['b']), null);
});

test('a wall layer is never the source', () => {
    buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    const w = window.rooms.a;
    const [layer] = Object.values(w.layers);
    layer.name = 'a_walls_3';
    w.wallsLayers = [layer];
    assert.equal(doors.ensureSideDoorBacking(sideSprites('a')[0], ['a']), null);
});

test('without tile art to copy, a floor-tone block is used instead of nothing', () => {
    const { scene } = buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    scene.textures.get = () => null;
    doors.openDoorForNpc(sideSprites('a')[0], 'npc1');
    assert.equal(scene.rects.length, 2);
    assert.ok(scene.rects.every(r => r.w === T && r.h === T));
});

test('visibility: the backing follows its door sprite (updateDoorSpritesVisibility, suppress)', () => {
    buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    // a closed ordinary door with a backing (a gate sprite does this): hidden room hides it
    const s = sideSprites('a')[0];
    const b = doors.ensureSideDoorBacking(s, ['a']);
    assert.ok(b);
    window.discoveredRooms = new Set();
    window.rooms.a.map = { widthInPixels: 320, heightInPixels: 320, width: 10 };
    window.rooms.b.map = { widthInPixels: 320, heightInPixels: 320, width: 10 };
    doors.updateDoorSpritesVisibility();
    assert.equal(s.visible, false);
    assert.equal(b.visible, false, 'hidden with the door');
});

// ---------------------------------------------------------------------------------------------
test('gate side door: the backing is made when the gate opens, once, and is gone with the sprite', () => {
    const cfg = { openFor: ['guard'], openRadius: 56, holdMs: 2500 };
    const { scene } = buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b'], { gate: { room: 'a', to: 'b', direction: 'east', cfg } });
    const g = [...window.doorGates.groups.values()][0];
    assert.equal(scene.images.length, 0, 'closed gate: no backing');
    window.currentPlayerRoom = 'a';
    window.doorGates.open(g, 1000);
    const n = scene.images.length;
    assert.ok(n >= 1, 'open gate: backing made');
    window.doorGates.close(g, 2000);
    window.doorGates.open(g, 3000);
    assert.equal(scene.images.length, n, 'a second open adds none');
    for (const s of g.sprites) s.destroy();
    assert.ok(scene.images.every(i => i.destroyed), 'gone with the sprites');
});

test('sloped (sd2) doors are skipped: they keep the floor tile and cut only the walls layer', () => {
    buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    const s = sideSprites('a')[0];
    s.doorProperties.sloped = true;
    assert.equal(doors.ensureSideDoorBacking(s, ['a']), null);
});

test('sideDoorBackingPlan: inward neighbour, same row, null outside the room', () => {
    assert.deepEqual(doors.sideDoorBackingPlan(16, 80, { x: 0, y: 0 }, 10), { col: 0, row: 2, srcCol: 1, srcRow: 2 });
    assert.deepEqual(doors.sideDoorBackingPlan(304, 80, { x: 0, y: 0 }, 10), { col: 9, row: 2, srcCol: 8, srcRow: 2 });
    assert.equal(doors.sideDoorBackingPlan(400, 80, { x: 0, y: 0 }, 10), null);
});

// ---------------------------------------------------------------------------------------------
// The image under an open north or south doorway, for a door style with `through` (eh_ship only).
const styles = await import(join(js, 'systems/door-styles.js'));
const withStyles = (fn) => { window.DoorStyles = styles; try { return fn(); } finally { delete window.DoorStyles; } };
const NS = () => ({ a: [10, { north: 'n' }], n: [10, { south: 'a' }] });
const THROUGH = 'door_eh_ship_ns_through';
const under = (scene) => scene.images.filter(i => i.key === THROUGH);

test('through: only eh_ship names one, and only its style loads the picture', () => {
    const named = Object.entries(styles.DOOR_STYLES).filter(([, e]) => e.ns?.through).map(([id]) => id);
    assert.deepEqual(named, ['eh_ship']);
    assert.ok(styles.styleTextures('eh_ship').some(t => t.key === THROUGH && t.kind === 'image'));
    assert.ok(!styles.catalogueTextures().some(t => t.key === THROUGH), 'no other mission fetches it');
});

test('through: an opened ship N/S door has the image under every figure in the doorway', () => withStyles(() => {
    const { scene } = buildWorld(NS(), ['a', 'n'], { doorStyle: 'eh_ship' });
    assert.equal(under(scene).length, 0, 'closed: none');
    doors.openDoorForNpc(nsSprites('a')[0], 'npc1');
    assert.ok(under(scene).length >= 1);
    for (const img of under(scene)) {
        // a figure standing anywhere in the doorway has its feet at or below the door's top edge
        assert.ok(img.depth < img.y - T, 'below any figure in the doorway');
    }
    const owner = animated().find(s => s.sdBacking);
    const img = owner.sdBacking;
    owner.destroy();
    assert.equal(img.destroyed, true, 'destroyed with its door');
}));

test('through: none for a default door, or when the picture did not load', () => withStyles(() => {
    for (const opts of [{ doorStyle: 'default' }, { doorStyle: 'eh_ship', loaded: (k) => k !== THROUGH }]) {
        const { scene } = buildWorld(NS(), ['a', 'n'], opts);
        doors.openDoorForNpc(nsSprites('a')[0], 'npc1');
        assert.equal(under(scene).length, 0, JSON.stringify(opts.doorStyle));
    }
}));

test('through: a gated door shows it when opened and hides it when closed', () => withStyles(() => {
    const gate = { room: 'a', to: 'n', direction: 'north', cfg: {} };
    const { scene } = buildWorld(NS(), ['a', 'n'], { doorStyle: 'eh_ship', gate });
    const sprite = nsSprites('a')[0];
    scene.anims = { exists: () => true };
    sprite.scene = scene;
    window.doorGates._applySprite(sprite, true);
    assert.equal(under(scene).length, 1);
    assert.equal(sprite.sdBacking.visible, true);
    window.doorGates._applySprite(sprite, false);
    assert.equal(sprite.sdBacking.visible, false);
    window.doorGates._applySprite(sprite, true);
    assert.equal(under(scene).length, 1, 'not made twice');
    assert.equal(sprite.sdBacking.visible, true);
}));
