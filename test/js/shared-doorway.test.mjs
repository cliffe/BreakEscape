// Shared-column doorways (R4 plan section 5, slice S4). An 11/16/21 wide sheet shares its last wall column
// with its east neighbour. The doorway in that column is ONE door: drawn once (the east room owns it), opened
// and closed as one gate, one doorway in the path grid, one sound.
//
// Real code paths throughout: rooms.js places the rooms, doors.js (loaded as a data URL with its heavy
// imports stubbed, as door-gates-r2-fixes does) builds the sprites and opens the door, DoorGates groups the
// gate, and npc-pathfinding.js / path-doorways.js keep the doorway list. Only Phaser's scene is faked.
// Run with: node test/js/shared-doorway.test.mjs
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
const pathDoorways = await import(dataUrl(readFileSync(join(js, 'systems/path-doorways.js'), 'utf8')));

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', 'export const handleUnlock = (...a) => { (globalThis.__unlockCalls ||= []).push(a); }, notifyServerUnlock = async () => ({ success: true }), playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const doors = await import(dataUrl(src));
const reach = await import(join(js, 'systems/interaction-reach.js'));

const pfSrc = readFileSync(join(js, 'systems/npc-pathfinding.js'), 'utf8')
    .replace("'../utils/constants.js'", `'${dataUrl('export const TILE_SIZE = 32, PATHFINDING_STEP = 8;')}'`)
    .replace("'./path-doorways.js'", `'${dataUrl(readFileSync(join(js, 'systems/path-doorways.js'), 'utf8'))}'`)
    .replace("'./path-avoid.js'", `'${dataUrl(readFileSync(join(js, 'systems/path-avoid.js'), 'utf8'))}'`);
const { NPCPathfindingManager } = await import(dataUrl(pfSrc));
const realLog = console.log;
console.log = () => {}; console.error = () => {}; console.warn = () => {};

// ---- layout through the real rooms.js ----
const tilemaps = { get: (t) => ({ json: { width: Number(/^w(\d+)/.exec(t)[1]), height: 10 } }) };
function layout(spec) {
    const sc = { startRoom: Object.keys(spec)[0], rooms: {} };
    for (const [id, [w, connections]] of Object.entries(spec)) sc.rooms[id] = { type: `w${w}`, connections };
    window.gameScenario = sc;
    const positions = rooms.calculateRoomPositions({ cache: { tilemap: tilemaps } });
    return { sc, positions, dims: window.roomDimensions };
}
const doorsOf = (L, id) => doors.calculateDoorPositionsForRoom(id, L.positions[id], L.dims[id],
    L.sc.rooms[id].connections || {}, L.positions, L.dims, L.sc);
const doorTo = (L, id, to) => doorsOf(L, id).find(d => d.connectedRoom === to);

// ---- a fake Phaser scene: enough for createDoorSpritesForRoom and the open path ----
function fakeScene() {
    const made = [];
    const sprite = (x, y, key) => {
        const s = {
            x, y, key, active: true, visible: true, alpha: 1, flipX: false, frame: 0, depth: 0, scene: {}, body: null,
            setFrame(f) { this.frame = f; return this; }, setFlipX(v) { this.flipX = v; return this; },
            setOrigin() { return this; }, setDepth(d) { this.depth = d; return this; },
            setAlpha(a) { this.alpha = a; return this; }, setVisible(v) { this.visible = v; return this; },
            setTint() { return this; }, setActive(v) { this.active = v; return this; },
            play(a) { this.played = a; return this; }, playReverse() { return this; }, once() {},
            destroy() { this.active = false; this.scene = null; this.destroyed = true; }
        };
        made.push(s);
        return s;
    };
    return {
        made,
        add: { sprite, zone: (x, y) => ({ x, y, setInteractive() { return this; }, destroy() {} }), graphics: () => mk() },
        physics: {
            add: {
                existing(s) { s.body = { enable: true, setSize() {}, setOffset() {}, setImmovable() {} }; },
                collider() {}
            }
        },
        cache: { tilemap: tilemaps }
    };
}

/** Build both rooms' door sprites the way createRoom does, in `order`, and publish them as window.rooms. */
function buildWorld(spec, order, { gate = null, loaded = null } = {}) {
    const L = layout(spec);
    const scene = fakeScene();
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
    doors.doorwayVisuals.clear();
    for (const id of order) {
        const full = gate && gate.room === id ? { doors: [{ connectedRoom: gate.to, direction: gate.direction, gate: gate.cfg }] } : null;
        window.rooms[id] = { position: L.positions[id], map: { widthInPixels: L.dims[id].widthPx, heightInPixels: L.dims[id].heightPx } };
        window.rooms[id].doorSprites = doors.createDoorSpritesForRoom(id, L.positions[id], full);
        window.discoveredRooms.add(id);
    }
    return { L, scene };
}
const sideSprites = (id) => window.rooms[id].doorSprites.filter(s => s.doorProperties.isSideDoor);
const drawn = () => Object.values(window.rooms).flatMap(r => r.doorSprites).filter(s => s.visible && s.alpha > 0);

// ---------------------------------------------------------------------------------------------
test('placement: an 11|10 pair is shared, 10|11 and 10|10 are not; one door x both sides', () => {
    for (const [wa, wb, shared] of [[11, 10, true], [11, 11, true], [10, 11, false], [10, 10, false], [21, 20, true]]) {
        const L = layout({ a: [wa, { east: 'b' }], b: [wb, { west: 'a' }] });
        const da = doorTo(L, 'a', 'b'), db = doorTo(L, 'b', 'a');
        assert.equal(da.shared === true, shared, `${wa}|${wb} east door`);
        assert.equal(db.shared === true, shared, `${wa}|${wb} west door`);
        assert.equal(da.x === db.x, shared, `${wa}|${wb}: one x iff shared`);
        assert.equal(da.y, db.y);
        if (!shared) { assert.ok(!('shared' in da) && !('shared' in db), 'the key is absent, so m01-m10 door objects are unchanged'); }
    }
});

test('placement: N/S doors never carry shared; a multi-door east wall flags each door by its neighbour', () => {
    const L = layout({ top: [10, { south: 'a' }], a: [11, { north: 'top', east: ['b', 'c'] }], b: [10, { west: 'a' }], c: [10, { west: 'a' }] });
    const ds = doorsOf(L, 'a');
    assert.ok(ds.filter(d => d.direction === 'north').every(d => !('shared' in d)));
    assert.ok(ds.filter(d => d.direction === 'east').every(d => d.shared === true));
});

// ---------------------------------------------------------------------------------------------
test('canonicalDoorway: shared gives cx = x; unshared keeps x +- 16; one doorway after dedup', () => {
    const { canonicalDoorway, addDoorway } = pathDoorways;
    assert.deepEqual(canonicalDoorway({ x: 336, y: 80, direction: 'east', shared: true }), { axis: 'x', cx: 336, cy: 80, shared: true });
    assert.deepEqual(canonicalDoorway({ x: 336, y: 80, direction: 'west', shared: true }), { axis: 'x', cx: 336, cy: 80, shared: true });
    assert.equal(canonicalDoorway({ x: 304, y: 80, direction: 'east' }).cx, 320);
    assert.equal(canonicalDoorway({ x: 336, y: 80, direction: 'west' }).cx, 320);
    // unshared east door at 304 and the neighbour's west door at 336 are the same doorway (320)
    const plain = [];
    addDoorway(plain, { x: 304, y: 80, direction: 'east' });
    addDoorway(plain, { x: 336, y: 80, direction: 'west' });
    assert.equal(plain.length, 1);
    // a shared door seen from both sides would be two doorways without the flag (352 and 320) and one with it
    const without = [];
    addDoorway(without, { x: 336, y: 80, direction: 'east' });
    addDoorway(without, { x: 336, y: 80, direction: 'west' });
    assert.equal(without.length, 2);
    const withFlag = [];
    addDoorway(withFlag, { x: 336, y: 80, direction: 'east', shared: true });
    addDoorway(withFlag, { x: 336, y: 80, direction: 'west', shared: true });
    assert.equal(withFlag.length, 1);
    // an N/S door ignores the flag
    assert.equal(canonicalDoorway({ x: 100, y: 200, direction: 'north', shared: true }).axis, 'y');
});

test('markSideDoorCorridor from both sides of a shared door leaves one doorway; unmarkDoor removes it', () => {
    const pm = { openDoorways: [], openSideDoorCorridors: [], carved: [], _carveSideDoorCorridor(...a) { this.carved.push(a); } };
    const mark = (...a) => NPCPathfindingManager.prototype.markSideDoorCorridor.call(pm, ...a);
    const unmark = (...a) => NPCPathfindingManager.prototype.unmarkDoor.call(pm, ...a);
    mark(336, 80, 'east', true);
    mark(336, 80, 'west', true);
    assert.equal(pm.openDoorways.length, 1, 'one doorway');
    assert.equal(pm.openDoorways[0].cx, 336);
    assert.equal(pm.openSideDoorCorridors.length, 1, 'one corridor record');
    assert.equal(pm.openSideDoorCorridors[0].shared, true);
    unmark(336, 80, 'west');
    assert.equal(pm.openDoorways.length, 0);
    assert.equal(pm.openSideDoorCorridors.length, 0);
    // an unshared pair is unchanged: 32 px apart, one doorway at the boundary, and no `shared` on the record
    mark(304, 80, 'east');
    mark(336, 80, 'west');
    assert.equal(pm.openDoorways.length, 1);
    assert.equal(pm.openDoorways[0].cx, 320);
    assert.ok(pm.openSideDoorCorridors.every(c => !('shared' in c)));
});

// ---------------------------------------------------------------------------------------------
test('doorProperties.shared is set on both rooms\' sprites, and only there', () => {
    buildWorld({ a: [11, { east: 'b', north: 'n' }], b: [10, { west: 'a' }], n: [10, { south: 'a' }] }, ['a', 'b']);
    const [sa] = sideSprites('a'), [sb] = sideSprites('b');
    assert.equal(sa.doorProperties.shared, true);
    assert.equal(sb.doorProperties.shared, true);
    assert.equal(sa.x, sb.x);
    const ns = window.rooms.a.doorSprites.find(s => !s.doorProperties.isSideDoor);
    assert.ok(!('shared' in ns.doorProperties));
    buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    assert.ok(!('shared' in sideSprites('a')[0].doorProperties));
});

test('ownership registry: one sprite drawn, the east room\'s, whichever room loads first', () => {
    for (const order of [['a', 'b'], ['b', 'a']]) {
        buildWorld({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] }, order);
        const [sa] = sideSprites('a'), [sb] = sideSprites('b');
        assert.equal(sb.doorProperties.direction, 'west');
        assert.equal(drawn().length, 1, `${order}: one drawn sprite`);
        assert.equal(sb.visible, true, `${order}: the owner (east room, west door) is drawn`);
        assert.equal(sa.visible, false);
        assert.equal(sa.visualSuppressed, true);
        assert.ok(!sb.visualSuppressed);
        // body and zone survive on the hidden one, so collision and clicks still work from both rooms
        assert.ok(sa.body && sa.body.enable);
        assert.ok(sa.interactionZone);
        const e = doors.doorwayVisuals.get(doors.sharedDoorwayKey(sb.doorProperties));
        assert.equal(e.ownerRoomId, 'b');
        assert.equal(e.sprite, sb);
    }
});

test('the non-owner registers first and is drawn until the owner arrives; then it is hidden', () => {
    const L = layout({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] });
    const scene = fakeScene();
    window.rooms = {};
    doors.initializeDoors(scene, window.rooms);
    doors.doorwayVisuals.clear();
    window.rooms.a = { doorSprites: doors.createDoorSpritesForRoom('a', L.positions.a) };
    const [sa] = sideSprites('a');
    assert.equal(sa.visible, true, 'alone, the non-owner is drawn');
    window.rooms.b = { doorSprites: doors.createDoorSpritesForRoom('b', L.positions.b) };
    const [sb] = sideSprites('b');
    assert.equal(sa.visible, false);
    assert.equal(sb.visible, true);
});

test('updateDoorSpritesVisibility never unhides the suppressed twin', () => {
    buildWorld({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] }, ['b', 'a']);
    doors.updateDoorSpritesVisibility();
    assert.equal(drawn().length, 1);
    assert.equal(sideSprites('a')[0].visible, false);
});

test('revealRoom leaves the suppressed twin hidden and reveals an ordinary door sprite', () => {
    buildWorld({ a: [11, { east: 'b', north: 'n' }], b: [10, { west: 'a' }], n: [10, { south: 'a' }] }, ['b', 'a']);
    const a = window.rooms.a;
    const twin = sideSprites('a')[0];
    const north = a.doorSprites.find(s => !s.doorProperties.isSideDoor);
    assert.equal(twin.visible, false);
    north.setVisible(false).setAlpha(0);
    rooms.rooms.a = { layers: {}, doorSprites: a.doorSprites, objects: {} };
    rooms.revealRoom('a');
    assert.equal(twin.visible, false, 'the hidden twin stays hidden');
    assert.equal(north.visible, true, 'an ordinary door of the same room is revealed');
    assert.equal(north.alpha, 1);
    delete rooms.rooms.a;
});

// ---------------------------------------------------------------------------------------------
function openFrom(id, npc = 'npc1') {
    const s = sideSprites(id)[0];
    return { s, ok: doors.openDoorForNpc(s, npc) };
}
const animated = () => Object.values(window.rooms).flatMap(r => r.animatedDoors || []);

test('opening a shared door (either side) plays one animation and builds no static opposite sprite', () => {
    for (const from of ['a', 'b']) {
        const { scene } = buildWorld({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
        const calls = [];
        window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor: (...a) => calls.push(a), rebuildWorldGrid() {}, scene: null };
        window.removeWallTilesForDoorInRoom = () => {};
        window.roomPositions = window.roomPositions;
        const { ok } = openFrom(from);
        assert.equal(ok, true);
        assert.equal(animated().length, 1, `opened from ${from}: one animated door, no static twin`);
        assert.equal(animated()[0].played, 'door_side_open');
        assert.equal(animated()[0].flipX, false, 'always the owner\'s orientation (the east room\'s west door)');
        assert.equal(calls.length, 1);
        assert.equal(calls[0][3], true, 'markSideDoorCorridor gets shared from doors.js');
        assert.equal(doors.doorwayVisuals.size, 0, 'the registry entry is released');
        // both closed sprites are gone
        assert.ok(window.rooms.a.doorSprites.concat(window.rooms.b.doorSprites).every(s => !s.active || s.destroyed));
    }
});

test('an unshared door still builds the animated door and its static opposite (m01-m10 behaviour)', () => {
    buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    const calls = [];
    window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor: (...a) => calls.push(a), rebuildWorldGrid() {} };
    window.removeWallTilesForDoorInRoom = () => {};
    openFrom('a');
    assert.equal(animated().length, 2, 'animated + static opposite');
    assert.ok(!calls[0][3], 'no shared flag');
    const xs = animated().map(s => s.x).sort((p, q) => p - q);
    assert.equal(xs[1] - xs[0], 32);
    const flips = animated().map(s => s.flipX);
    assert.deepEqual(flips.slice().sort(), [false, true].sort(), 'the two halves still flip opposite ways');
});

// ---------------------------------------------------------------------------------------------
test('a gate on a shared door: one group, g.shared, one corridor on open, doorway removed on close', () => {
    const cfg = { openFor: ['guard'], openRadius: 56, holdMs: 2500 };
    for (const order of [['a', 'b'], ['b', 'a']]) {
        buildWorld({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] }, order, { gate: { room: 'a', to: 'b', direction: 'east', cfg } });
        // the room that does not carry the config joins by position
        const gates = window.doorGates;
        // door creation registers each room's sprite as its room is built; the room without the config joins by position
        assert.equal(gates.groups.size, 1, `${order}: one gate group`);
        const g = [...gates.groups.values()][0];
        assert.equal(g.shared, true);
        assert.equal(g.cx, sideSprites('a')[0].x);
        assert.equal(g.sprites.size, 2, 'both rooms\' sprites in the one group');
        for (const r of ['a', 'b']) assert.ok(g.sprites.has(sideSprites(r)[0]), `${r}'s sprite is in the group (the room without the config joins by position)`);
        const pm = new Proxy({ markCalls: [], unmarkCalls: [], markSideDoorCorridor(...a) { this.markCalls.push(a); }, unmarkDoor(...a) { this.unmarkCalls.push(a); }, rebuildWorldGrid() {}, markDoorWalkable() {} }, {});
        window.pathfindingManager = pm;
        window.currentPlayerRoom = 'a';
        gates.open(g, 1000);
        assert.equal(pm.markCalls.length, 1);
        assert.equal(pm.markCalls[0][3], true, 'the gate passes shared to markSideDoorCorridor');
        assert.equal(g.open, true);
        gates.close(g, 2000);
        assert.equal(g.open, false);
        assert.ok(pm.unmarkCalls.length >= 1, 'the doorway is unmarked on close');
        assert.ok(pm.unmarkCalls.every(c => Math.abs(c[0] - g.cx) < 2), 'at the shared column');
        // the gate's sprites: one drawn, both animated together (the hidden twin stays hidden)
        assert.equal(drawn().length, 1);
    }
});

test('a gate opening and closing as one, end to end through a real NPCPathfindingManager', () => {
    const cfg = { openFor: ['guard'], openRadius: 56, holdMs: 2500 };
    buildWorld({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b'], { gate: { room: 'a', to: 'b', direction: 'east', cfg } });
    const g = [...window.doorGates.groups.values()][0];
    const pm = { openDoorways: [], openSideDoorCorridors: [], _carveSideDoorCorridor() {}, rebuildWorldGrid() {}, markDoorWalkable() {} };
    pm.markSideDoorCorridor = NPCPathfindingManager.prototype.markSideDoorCorridor;
    pm.unmarkDoor = NPCPathfindingManager.prototype.unmarkDoor;
    window.pathfindingManager = pm;
    window.currentPlayerRoom = 'a';
    window.doorGates.open(g, 1000);
    assert.equal(pm.openDoorways.length, 1);
    assert.equal(pm.openDoorways[0].cx, g.cx);
    window.doorGates.close(g, 2000);
    assert.equal(pm.openDoorways.length, 0, 'shut: no doorway');
    assert.equal(pm.openSideDoorCorridors.length, 0);
});

// ---------------------------------------------------------------------------------------------
test('npcDoorSoundCentre: x +- 16 for an unshared side door, x itself for a shared one', () => {
    const c = (direction, shared) => doors.npcDoorSoundCentre({ direction, worldX: 336, worldY: 80, ...(shared ? { shared: true } : {}) }, { x: 336, y: 80 });
    assert.deepEqual(c('east', false), { cx: 352, cy: 80 });
    assert.deepEqual(c('west', false), { cx: 320, cy: 80 });
    assert.deepEqual(c('east', true), { cx: 336, cy: 80 });
    assert.deepEqual(c('west', true), { cx: 336, cy: 80 });
    assert.deepEqual(doors.npcDoorSoundCentre({ direction: 'north', worldX: 100, worldY: 50 }, {}), { cx: 100, cy: 50 });
});

test('an NPC opening a shared door through openRoomForNpc plays exactly one sound, at the shared column', async () => {
    buildWorld({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor() {}, rebuildWorldGrid() {} };
    window.removeWallTilesForDoorInRoom = () => {};
    window.roomDataCache = new Map();
    const sounds = [];
    window.playUISound = (name, o) => sounds.push([name, o]);
    window.currentPlayerRoom = 'a';
    const door = sideSprites('a')[0];
    door.doorProperties.locked = false;
    sideSprites('b')[0].doorProperties.locked = false;
    window.player = { x: door.x, y: door.y };   // at the doorway: full volume
    const r = await doors.openRoomForNpc(door, 'npc1');
    assert.equal(r.ok, true);
    assert.equal(r.why, 'opened');
    assert.equal(sounds.length, 1, 'one door sound');
    // a second NPC holding the other room's (now destroyed) sprite adds no sound and does not throw
    const r2 = await doors.openRoomForNpc(sideSprites('b')[0], 'npc2');
    // both closed sprites are gone once it opens, so a late call on the stale twin finds no door and makes no sound
    assert.equal(r2.ok, false);
    assert.equal(r2.why, 'no_door');
    assert.equal(sounds.length, 1, 'no second sound');
});

// ---------------------------------------------------------------------------------------------
test('_avoidRoomRings: the shared doorway cell is in neither room\'s ring', () => {
    const L = layout({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] });
    window.rooms = {
        a: { position: L.positions.a, map: { widthInPixels: 352, heightInPixels: 320 } },
        b: { position: L.positions.b, map: { widthInPixels: 320, heightInPixels: 320 } }
    };
    const da = doorTo(L, 'a', 'b');
    const bounds = { minX: 0, minY: 0, cols: 100, rows: 60, step: 8 };
    const run = (x, y, ids) => {
        const pts = [];
        const self = { worldGridBounds: bounds, worldPathfinder: { avoidAdditionalPoint: (cx, cy) => pts.push([cx, cy]) } };
        const out = NPCPathfindingManager.prototype._avoidRoomRings.call(self, ids, x, y);
        return { out, pts };
    };
    // The ring is the floor's outermost cells, a soft "avoid" (EasyStar avoidAdditionalPoint: passable at a cost).
    // The doorway's centre cell (x 336) is never in a ring; the two outer cells of the column are (a's east
    // edge, b's west edge), as for any cell on a floor edge, and an NPC standing in the column skips both rings.
    const centre = [Math.floor(da.x / 8), Math.floor(da.y / 8)];
    for (const [x, y] of [[100, 200], [500, 200], [da.x, da.y]]) {
        const r = run(x, y, ['a', 'b']);
        assert.ok(!r.pts.some(([px, py]) => px === centre[0] && py === centre[1]), `ring touches the doorway centre cell from (${x},${y})`);
    }
    assert.equal(run(da.x, da.y, ['a', 'b']).out.length, 0, 'an NPC in the doorway avoids neither room');
});

// ---------------------------------------------------------------------------------------------
// The player's own path: the E-key picker (interaction-reach.js pickInteractable, the real one), then
// handleDoorInteraction (locked or unlocked), then the open. Both rooms are loaded, in both orders, so a
// tie between the two sprites at the same point cannot be settled by load order.
const pickDeps = () => ({ rooms: window.rooms, range: 32, rangeSq: 1024, npcReachDistSq: (p, n, d) => d, lineClear: () => true });
// the player stands 20px short of the doorway in `room`, facing it
function standIn(room) {
    const s = sideSprites(room)[0];
    const west = s.doorProperties.direction === 'east'; // an east door: the player is west of it
    window.currentPlayerRoom = room;
    window.player = { x: s.x + (west ? -20 : 20), y: s.y + 16, direction: west ? 'right' : 'left', body: null };
    return s;
}
const SPEC = { a: [11, { east: 'b' }], b: [10, { west: 'a' }] };
const ORDERS = [['a', 'b'], ['b', 'a']];
let emitted;
function recordEvents() { emitted = []; window.eventDispatcher = { emit: (n, d) => emitted.push([n, d]) }; }

test('E key: the sprite of the room the player stands in wins the tie, from either side and either load order', () => {
    for (const order of ORDERS) {
        for (const room of ['a', 'b']) {
            buildWorld(SPEC, order);
            const mine = standIn(room);
            const pick = reach.pickInteractable(window.player, pickDeps());
            assert.ok(pick, `${order} from ${room}: something is picked`);
            assert.equal(pick.kind, 'door');
            assert.equal(pick.target, mine, `${order} from ${room}: the player's own room's sprite`);
            assert.equal(pick.target.doorProperties.roomId, room);
            assert.equal(pick.target.doorProperties.connectedRoom, room === 'a' ? 'b' : 'a');
        }
    }
});

test('E key: the same door with only one room loaded is picked from whichever sprite exists', () => {
    buildWorld(SPEC, ['a']);
    const s = standIn('a');
    assert.equal(reach.pickInteractable(window.player, pickDeps()).target, s);
});

test('E key, unshared door: unchanged, still the first room loaded on a tie (m01-m10 behaviour)', () => {
    for (const order of ORDERS) {
        buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, order);
        const a = sideSprites('a')[0];
        window.currentPlayerRoom = 'a';
        window.player = { x: a.x - 10, y: a.y + 16, direction: 'right', body: null };
        const pick = reach.pickInteractable(window.player, pickDeps());
        assert.ok(pick && pick.kind === 'door');
        // the two sprites are 32 px apart (x +- 16), so there is no tie: the nearer, a's own, wins in both orders
        assert.equal(pick.target.doorProperties.roomId, 'a', `${order}`);
    }
});

test('player opens a shared door from each side: door_opened names the player\'s room first, in both load orders', () => {
    for (const order of ORDERS) {
        for (const room of ['a', 'b']) {
            buildWorld(SPEC, order);
            recordEvents();
            window.roomDataCache = new Map();
            standIn(room);
            const pick = reach.pickInteractable(window.player, pickDeps());
            doors.unlockDoor(pick.target);
            const opened = emitted.filter(([n]) => n === 'door_opened');
            assert.equal(opened.length, 1, `${order} from ${room}: one door_opened`);
            assert.equal(opened[0][1].roomId, room);
            assert.equal(opened[0][1].connectedRoom, room === 'a' ? 'b' : 'a');
            assert.equal(animated().length, 1, 'one animation');
        }
    }
});

test('player E on a locked shared door: handleUnlock gets the player\'s own sprite; a lock on the approach side is honoured', async () => {
    for (const order of ORDERS) {
        for (const room of ['a', 'b']) {
            buildWorld(SPEC, order);
            const other = room === 'a' ? 'b' : 'a';
            // locked only on the approach side's own entry, the other side's entry is unlocked
            sideSprites(room)[0].doorProperties.locked = true;
            sideSprites(other)[0].doorProperties.locked = false;
            globalThis.__unlockCalls = [];
            standIn(room);
            const pick = reach.pickInteractable(window.player, pickDeps());
            await doors.handleDoorInteraction(pick.target);
            assert.equal(globalThis.__unlockCalls.length, 1, `${order} from ${room}: one unlock request`);
            const [sprite, type] = globalThis.__unlockCalls[0];
            assert.equal(type, 'door');
            assert.equal(sprite.doorProperties.roomId, room, 'unlock is asked for the door of the room the player stands in');
            assert.equal(sprite.doorProperties.connectedRoom, other, 'and the target is the far room');
            assert.equal(sprite.doorProperties.locked, true, 'the approach side\'s lock is the one seen');
        }
    }
});

test('findDoorAtPosition (game.js, real source) returns the player\'s room sprite on a tie, in both orders', () => {
    const g = readFileSync(join(js, 'core/game.js'), 'utf8');
    const start = g.indexOf('function findDoorAtPosition');
    const end = g.indexOf('// Hide a room', start);
    assert.ok(start > 0 && end > start);
    const find = new Function('sharedTwinYieldsToCurrentRoom', 'window', g.slice(start, end) + '\nreturn findDoorAtPosition;')(reach.sharedTwinYieldsToCurrentRoom, window);
    for (const order of ORDERS) {
        for (const room of ['a', 'b']) {
            buildWorld(SPEC, order);
            const mine = standIn(room);
            for (const s of [mine, sideSprites(room === 'a' ? 'b' : 'a')[0]]) s.getBounds = () => ({ left: s.x - 16, right: s.x + 16, top: s.y - 32, bottom: s.y + 32 });
            const hit = find(mine.x, mine.y);
            assert.equal(hit, mine, `${order} from ${room}`);
        }
    }
    // an unshared pair is scored as before: closest wins, first room on an exact tie
    buildWorld({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] }, ['a', 'b']);
    const sa = sideSprites('a')[0], sb = sideSprites('b')[0];
    for (const s of [sa, sb]) s.getBounds = () => ({ left: s.x - 40, right: s.x + 40, top: s.y - 32, bottom: s.y + 32 });
    window.currentPlayerRoom = 'b';
    assert.equal(find(sa.x + 16, sa.y), sa, 'unshared: a tie keeps the first room whatever the current room');
});
