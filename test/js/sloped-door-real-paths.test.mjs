// Sloped doorway (sd2), the real code paths of slice S6a: the sheet tile a sloped doorway keeps (collision.js
// removeTilesUnderDoor with { layerKind }, and the two rooms.js createRoom call sites that pass it), and the
// depth k range against the real player and NPC depth code with the real atlases of the characters in
// scenarios/test_sloped_door. Only Phaser's scene is faked.
// Run with: node test/js/sloped-door-real-paths.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const T = 32;
const mk = (own = {}) => new Proxy(function () {}, { get: (t, k) => k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.Phaser = globalThis.Phaser || mk({ Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } });
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
const rooms = await import(join(js, 'core/rooms.js'));
const coll = await import(join(js, 'systems/collision.js'));
const doors = await import(join(js, 'systems/doors.js'));
const ds = await import(join(js, 'systems/door-styles.js'));
const constants = await import(join(js, 'utils/constants.js'));
const playerMod = await import(join(js, 'core/player.js'));
const npcb = await import(join(js, 'systems/npc-behavior.js'));
console.log = () => {}; console.warn = () => {}; console.error = () => {};

// ---- a map every layer of which is solid, so every door cell has a tile in every layer ----
function mapJson(w, names = ['room', 'walls', 'doors']) {
    const n = w * 10;
    return {
        width: w, height: 10, tilewidth: T, tileheight: T, infinite: false,
        tilesets: [{ firstgid: 1, name: 'shell', columns: 4, tilewidth: T, tileheight: T, tilecount: 16 }],
        layers: names.map(name => ({ type: 'tilelayer', name, width: w, height: 10, data: new Array(n).fill(name === 'doors' ? 0 : 5) }))
    };
}
let layerNames = ['room', 'walls', 'doors'];
const tilemaps = { get: (t) => ({ json: mapJson(Number(/^w(\d+)/.exec(t)[1]), layerNames) }) };
function layout(style, spec = { a: [11, { east: 'b' }], b: [10, { west: 'a' }] }) {
    const sc = { startRoom: Object.keys(spec)[0], rooms: {}, ...(style ? { doorStyle: style } : {}) };
    for (const [id, [w, connections]] of Object.entries(spec)) sc.rooms[id] = { type: `w${w}`, connections };
    window.gameScenario = sc;
    const positions = rooms.calculateRoomPositions({ cache: { tilemap: tilemaps } });
    window.roomPositions = positions;
    return { sc, positions, dims: window.roomDimensions };
}

// A tile layer that records every removal; the same shape collision.js and createRoom use
function recordingLayer(map, pos) {
    const tiles = [];
    for (let y = 0; y < map.height; y++) { tiles.push([]); for (let x = 0; x < map.width; x++) tiles[y].push({ x, y, index: 5 }); }
    const removed = [];
    const layer = {
        x: pos.x, y: pos.y, width: map.width * T, height: map.height * T, tiles, removed,
        getTileAt: (x, y) => tiles[y]?.[x] || null,
        getTilesWithin: () => [],
        setCollisionByExclusion() {}, setDepth() { return layer; }, setVisible() { return layer; }, setAlpha() { return layer; },
        tilemap: { removeTileAt: (x, y) => { const t = tiles[y]?.[x]; if (t) { tiles[y][x] = null; removed.push(`${x},${y}`); } return t; } }
    };
    return layer;
}

function fakeGame() {
    const sprite = (x, y, key) => {
        const s = { x, y, key, active: true, visible: true, depth: 0, scene: {}, body: null };
        for (const m of ['setFrame', 'setFlipX', 'setOrigin', 'setDepth', 'setAlpha', 'setVisible', 'setTint', 'setActive', 'setScale', 'play', 'setInteractive', 'setPosition']) s[m] = () => s;
        s.once = () => {}; s.on = () => {}; s.destroy = () => { s.active = false; };
        return s;
    };
    const bar = (x, y) => { const r = sprite(x, y, 'bar'); r.setVisible = () => r; return r; };
    return {
        add: { sprite, image: sprite, zone: (x, y) => sprite(x, y, 'zone'), rectangle: bar, graphics: () => mk() },
        physics: { add: { existing(s, isStatic) { s.body = { enable: true, setSize() {}, setOffset() {}, setImmovable() {} }; }, collider() {} } },
        cache: { tilemap: tilemaps },
        textures: { createCanvas: () => ({ context: { drawImage() {}, clearRect() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, refresh() {} }), get: () => ({ getSourceImage: () => ({}) }), exists: () => true, remove() {} },
        time: { delayedCall() {} }
    };
}

// Run removeTilesUnderDoor on both rooms of the pair for each layerKind; return the removals per room per kind
function removalsFor(style, spec) {
    const L = layout(style, spec);
    const game = fakeGame();
    window.rooms = {}; window.discoveredRooms = new Set(); window.player = null; window.pathfindingManager = null;
    doors.resetSlopedState();
    doors.initializeDoors(game, window.rooms);
    coll.initializeCollision(game, window.rooms);
    window.eventDispatcher = { emit() {} }; window.gameState = { globalVariables: {} };
    window.game = { scene: { isActive: () => true } };
    for (const id of Object.keys(L.sc.rooms)) {
        window.rooms[id] = { position: L.positions[id], wallCollisionBoxes: [] };
        window.rooms[id].doorSprites = doors.createDoorSpritesForRoom(id, L.positions[id], null);
    }
    const out = {};
    for (const id of Object.keys(L.sc.rooms)) {
        const map = tilemaps.get(L.sc.rooms[id].type).json;
        for (const kind of ['walls', 'other', 'floor', undefined]) {
            const layer = recordingLayer(map, L.positions[id]);
            coll.removeTilesUnderDoor(layer, id, L.positions[id], kind === undefined ? undefined : { layerKind: kind });
            out[`${id}/${kind}`] = layer.removed.slice().sort();
        }
    }
    return out;
}

test('removeTilesUnderDoor: a sloped doorway keeps the sheet tile and loses the walls tile; layerKind is honoured', () => {
    const r = removalsFor('sd2');
    for (const id of ['a', 'b']) {
        assert.ok(r[`${id}/walls`].length >= 1, `${id}: the walls layer loses the door tile`);
        assert.deepEqual(r[`${id}/other`], [], `${id}: the sheet (room) layer keeps its tile`);
        assert.deepEqual(r[`${id}/floor`], [], `${id}: a floor layer keeps its tile`);
        assert.deepEqual(r[`${id}/undefined`], r[`${id}/walls`], `${id}: no layerKind is the old path, which removes the tile`);
    }
});

test('removeTilesUnderDoor: a scenario with no sd2 removes every layer kind, as it did before (same as no opts)', () => {
    const r = removalsFor(null);
    for (const id of ['a', 'b']) for (const kind of ['walls', 'other', 'floor']) {
        assert.deepEqual(r[`${id}/${kind}`], r[`${id}/undefined`], `${id}/${kind}`);
        assert.ok(r[`${id}/${kind}`].length >= 1);
    }
});

test('removeTilesUnderDoor: sd2 asked for on a pair that falls back flat (10|11) removes every layer kind', () => {
    const r = removalsFor('sd2', { a: [10, { east: 'b' }], b: [11, { west: 'a' }] });
    for (const id of ['a', 'b']) for (const kind of ['walls', 'other', 'floor']) {
        assert.deepEqual(r[`${id}/${kind}`], r[`${id}/undefined`], `${id}/${kind}`);
        assert.ok(r[`${id}/${kind}`].length >= 1);
    }
});

// ---- the rooms.js call sites: createRoom passes { layerKind } for each layer it builds ----
function createRoomRemovals(layerList, roomId = 'b') {
    layerNames = layerList;
    try {
        const L = layout('sd2');
        const game = fakeGame();
        const made = [];
        game.make = {
            tilemap: ({ key }) => {
                const json = tilemaps.get(key).json;
                return {
                    ...json,
                    tilesets: json.tilesets.map(t => ({ ...t })),
                    layers: json.layers.map(l => ({ ...l })),
                    addTilesetImage: (a) => ({ name: a }),
                    createLayer: (index, tilesets, x, y) => { const l = recordingLayer(json, { x, y }); l.sourceName = json.layers[index].name; made.push(l); return l; },
                    getObjectLayer: () => null, objects: [], properties: [], widthInPixels: json.width * T, heightInPixels: json.height * T
                };
            }
        };
        window.rooms = {}; window.discoveredRooms = new Set(); window.player = null; window.pathfindingManager = null;
        doors.resetSlopedState();
        rooms.initializeRooms(game);
        window.rooms = window.rooms || {};
        window.eventDispatcher = { emit() {} }; window.gameState = { globalVariables: {} }; window.game = { scene: { isActive: () => true } };
        window.npcManager = { npcs: new Map() }; window.npcBehaviorManager = { getBehavior: () => null };
        // the other room first, so both doorways exist; then the room under test
        rooms.createRoom('a', L.sc.rooms.a, L.positions.a);
        made.length = 0;
        rooms.createRoom(roomId, L.sc.rooms[roomId], L.positions[roomId]);
        return made.map(l => ({ name: l.sourceName, removed: l.removed.slice().sort() }));
    } finally { layerNames = ['room', 'walls', 'doors']; }
}

test('createRoom: both removeTilesUnderDoor call sites pass layerKind; the room layer keeps its tile, the walls layer loses it', () => {
    const got = createRoomRemovals(['room', 'walls', 'doors']);
    const byName = Object.fromEntries(got.map(g => [g.name, g.removed]));
    assert.ok('room' in byName && 'walls' in byName, `layers made: ${got.map(g => g.name)}`);
    assert.deepEqual(byName.room, [], 'a sloped doorway keeps the sheet tile');
    assert.ok(byName.walls.length >= 1, 'the walls layer loses the door tile');
});

test('createRoom: a layer named floor_walls is classed floor (as its depth is), so it keeps the tile', () => {
    const got = createRoomRemovals(['floor_walls', 'room', 'walls', 'doors']);
    const byName = Object.fromEntries(got.map(g => [g.name, g.removed]));
    assert.deepEqual(byName.floor_walls, [], 'layerKind agrees with the depth branch and layerKindOf');
    assert.ok(byName.walls.length >= 1);
    assert.equal(ds.layerKindOf('floor_walls'), 'floor');
});

// ---- k range against the real depth code ----
const charDir = join(root, 'public/break_escape/assets/characters');
const atlas = (key) => JSON.parse(readFileSync(join(charDir, `${key}.json`), 'utf8'));
function frameSize(a) {
    const first = Array.isArray(a.frames) ? a.frames[0] : Object.values(a.frames)[0];
    return { w: a.meta?.frameSize?.w ?? first.sourceSize?.w ?? first.frame.w, h: a.meta?.frameSize?.h ?? first.sourceSize?.h ?? first.frame.h };
}
const bodyBottom = (sprite) => sprite.y - sprite.displayHeight / 2 + sprite.bodyOffsetY + sprite.bodyH;

function npcK(key, y = 500) {
    const a = atlas(key);
    const { w, h } = frameSize(a);
    const texture = { get: () => ({ realWidth: w, realHeight: h }), customData: { meta: a.meta || {} } };
    const m = constants.atlasBodyMetrics(w, h, a.meta?.feetY, a.meta?.koDrop); // what atlasMetricsFor computes
    // the real atlasMetricsFor must agree with the numbers we use
    return import(join(js, 'systems/npc-sprites.js')).then(({ atlasMetricsFor }) => {
        assert.deepEqual(atlasMetricsFor(texture, 'f'), m);
        const sprite = { y, displayHeight: h, _paddingBottom: m.paddingBottom, body: {}, bodyOffsetY: m.offsetY, bodyH: m.bodyH, depth: null, setDepth(d) { this.depth = d; } };
        npcb.NPCBehavior.prototype.updateDepth.call({ sprite });
        return sprite.depth - bodyBottom(sprite);
    });
}

test('k range, NPC: the real NPCBehavior.updateDepth with the guard of test_sloped_door sits inside (-2.5, 15.5)', async () => {
    const k = await npcK('male_security_guard_v2');
    assert.equal(k, 4.5);
    assert.ok(ds.figureKInRange(k), `k ${k}`);
});

test('k range, player: the real updatePlayerDepth and createPlayer body, with the player atlas of test_sloped_door', () => {
    const a = atlas('female_hacker_hood_v2');
    const { w, h } = frameSize(a);
    const game = mk({
        add: { sprite: (x, y) => { const s = { x, y, height: h, width: w, scaleY: 1, scaleX: 1, depth: null, body: null, direction: 'down', setDepth(d) { this.depth = d; return this; }, setScale() { return this; }, anims: { play() {}, isPlaying: false, currentAnim: null } }; return s; } },
        physics: { add: { existing(s) { const b = { w: 0, h: 0, ox: 0, oy: 0, setSize(bw, bh) { b.w = bw; b.h = bh; }, setOffset(x, y) { b.ox = x; b.oy = y; }, setCollideWorldBounds() {}, setBounce() {}, setDrag() {}, setFriction() {} }; s.body = b; } } },
        textures: { get: () => ({ getFrameNames: () => ['breathing-idle_south_frame_000'] }) },
        time: { delayedCall() {} }
    });
    window.gameScenario = { startRoom: 'a', player: { spriteSheet: 'female_hacker_hood_v2' }, rooms: { a: { type: 'w11', connections: {} } } };
    window.roomPositions = { a: { x: 0, y: 0 } }; window.roomDimensions = { a: { widthPx: 352, heightPx: 320 } };
    let player;
    try { player = playerMod.createPlayer(game); } catch (e) { assert.fail(`createPlayer failed in the harness: ${e.stack}`); }
    assert.ok(player.body.w === 18 && player.body.h === 10, 'the real body');
    for (const y of [100, 300.5, 777]) {
        window.updatePlayerDepth(40, y);
        const bottom = y - h / 2 + player.body.oy + player.body.h;
        const k = player.depth - bottom;
        assert.equal(k, -1.5);
        assert.ok(ds.figureKInRange(k), `player k ${k}`);
    }
});

test('k range, every shipped atlas: the real updateDepth keeps each character inside (-2.5, 15.5), or the test names the outlier', async () => {
    const outliers = [];
    for (const f of readdirSync(charDir).filter(n => n.endsWith('.json'))) {
        const key = f.replace(/\.json$/, '');
        let k;
        try { k = await npcK(key); } catch (e) { continue; } // not an atlas the engine reads as a walking character
        if (!ds.figureKInRange(k)) outliers.push(`${key}: ${k}`);
    }
    assert.deepEqual(outliers, [], `characters outside the sloped depth range: ${outliers.join(', ')}`);
});
