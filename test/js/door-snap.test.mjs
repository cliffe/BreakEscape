// N/S doors sit on tile centres, and a multi-door wall's doors pair with the
// single south door of each room above them. Run with:
//   node --test test/js/door-snap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', 'export const handleUnlock = () => {}, notifyServerUnlock = () => {}, playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = () => Promise.resolve();');
globalThis.window = {};
const { snapToTileCentre, calculateDoorPositionsForRoom } = await import(dataUrl(src));

test('snapToTileCentre returns the centre of the tile holding x', () => {
    assert.equal(snapToTileCentre(0, 48), 48);
    assert.equal(snapToTileCentre(0, 50), 48);
    assert.equal(snapToTileCentre(0, 33), 48);
    assert.equal(snapToTileCentre(320, 320 + 100), 320 + 112);
    assert.equal(snapToTileCentre(-160, -160 + 10), -160 + 16);
});

test('an x on a tile boundary goes to the right-hand tile', () => {
    assert.equal(snapToTileCentre(0, 160), 176);
});

// hub (10 tiles wide) with three rooms to the north, each 10 wide, side by side.
const dim = { widthPx: 320, heightPx: 288, stackingHeightPx: 224 };
const positions = { hub: { x: 0, y: 0 }, s1: { x: -320, y: -288 }, s2: { x: 0, y: -288 }, s3: { x: 320, y: -288 } };
const dims = { hub: dim, s1: dim, s2: dim, s3: dim };
const scenario = { rooms: {
    hub: { connections: { north: ['s1', 's2', 's3'] } },
    s1: { connections: { south: 'hub' } }, s2: { connections: { south: 'hub' } }, s3: { connections: { south: 'hub' } }
} };
const doorsOf = (id) => calculateDoorPositionsForRoom(id, positions[id], dims[id], scenario.rooms[id].connections, positions, dims, scenario);

test('three north doors sit mid-tile at 48 / 176 / 272', () => {
    const xs = doorsOf('hub').filter((d) => d.direction === 'north').map((d) => d.x);
    assert.deepEqual(xs, [48, 176, 272]);
    for (const x of xs) assert.equal(((x % 32) + 32) % 32, 16);
});

test('each room above the hub puts its south door on the matching hub door', () => {
    const hub = Object.fromEntries(doorsOf('hub').filter((d) => d.direction === 'north').map((d) => [d.connectedRoom, d.x]));
    for (const id of ['s1', 's2', 's3']) {
        const south = doorsOf(id).find((d) => d.direction === 'south');
        assert.equal(south.x, hub[id], `${id} south door pairs with hub north door`);
        assert.equal(((south.x - positions[id].x) % 32 + 32) % 32, 16);
    }
});

// ---- doorTiles: a doors[] `tile` pins a single N/S door; without one nothing moves ----
const pair = (extra = {}) => ({ rooms: {
    low: { connections: { north: 'high' }, ...extra.low }, high: { connections: { south: 'low' }, ...extra.high }
} });
const pairDoors = (sc, pos = { low: { x: 160, y: 0 }, high: { x: 160, y: -224 } }) => {
    const d = { low: dim, high: dim };
    const one = (id) => calculateDoorPositionsForRoom(id, pos[id], d[id], sc.rooms[id].connections, pos, d, sc)[0];
    return [one('low'), one('high')];
};

test('a pinned tile moves both sides of the doorway to it, whichever room carries it', () => {
    const north = { doorTiles: [{ connectedRoom: 'high', direction: 'north', tile: 5 }] };
    const south = { doorTiles: [{ connectedRoom: 'low', direction: 'south', tile: 5 }] };
    const usual = pairDoors(pair());
    for (const sc of [pair({ low: north }), pair({ high: south })]) {
        const [a, b] = pairDoors(sc);
        assert.equal(a.x, 160 + 176);
        assert.equal(b.x, 160 + 176);
        assert.deepEqual([a.y, b.y], usual.map((d) => d.y), 'only x moves');
    }
});

test('the tile counts from the room that carries it when the two rooms start at different x', () => {
    const pos = { low: { x: 160, y: 0 }, high: { x: 96, y: -224 } };
    const [a, b] = pairDoors(pair({ low: { doorTiles: [{ connectedRoom: 'high', direction: 'north', tile: 5 }] } }), pos);
    assert.deepEqual([a.x, b.x], [160 + 176, 160 + 176]);
    const [c, d] = pairDoors(pair({ high: { doorTiles: [{ connectedRoom: 'low', direction: 'south', tile: 5 }] } }), pos);
    assert.deepEqual([c.x, d.x], [96 + 176, 96 + 176]);
});

test('without a usable tile the doors stay where they were', () => {
    const usual = pairDoors(pair());
    assert.equal(usual[0].x, usual[1].x);
    for (const doorTiles of [[], [{ connectedRoom: 'other', direction: 'north', tile: 5 }], [{ connectedRoom: 'high', direction: 'south', tile: 5 }],
        [{ connectedRoom: 'high', direction: 'north', tile: '5' }], [{ connectedRoom: 'high', direction: 'north' }], [null]]) {
        assert.deepEqual(pairDoors(pair({ low: { doorTiles } })), usual);
    }
});

// ---- outdoor rooms: an open join has no door; a room without `outdoor` keeps every door ----
test('an open join gets no door on either side; a closed connection keeps its door', () => {
    const dimO = { widthPx: 320, heightPx: 320, stackingHeightPx: 256, widthTiles: 10, heightTiles: 10 };
    const pos = { a: { x: 0, y: 0 }, b: { x: 320, y: 0 }, c: { x: -320, y: 0 } };
    const dm = { a: dimO, b: dimO, c: dimO };
    const sc = { rooms: {
        a: { connections: { east: 'b', west: 'c' }, outdoor: { openSides: ['east'] } },
        b: { connections: { west: 'a' }, outdoor: { openSides: ['west'] } },
        c: { connections: { east: 'a' } }
    } };
    const doors = (id) => calculateDoorPositionsForRoom(id, pos[id], dm[id], sc.rooms[id].connections, pos, dm, sc);
    // Without the room module's hook (window.outdoorRooms) nothing changes: the join still gets a door
    assert.deepEqual(doors('a').map((d) => d.direction).sort(), ['east', 'west']);
    globalThis.window.outdoorRooms = {
        openJoinPair: (rooms, id, side) => (id === 'a' && side === 'east') || (id === 'b' && side === 'west') ? (side === 'east' ? 'b' : 'a') : null
    };
    try {
        assert.deepEqual(doors('a').map((d) => d.direction), ['west'], 'a keeps its west door, loses the east join');
        assert.deepEqual(doors('b'), [], 'b loses its west door');
        assert.deepEqual(doors('c').map((d) => d.direction), ['east'], 'the closed room is unchanged');
    } finally {
        delete globalThis.window.outdoorRooms;
    }
});

// Nit 10: the same, with the real openJoinPair from systems/outdoor-rooms.js behind window.outdoorRooms
const outdoorLib = await import(dataUrl(readFileSync(join(js, 'systems/outdoor-rooms.js'), 'utf8')));

test('real openJoinPair: a join loses its doors, a locked neighbour or a one-sided open side keeps them', () => {
    const dimO = { widthPx: 320, heightPx: 320, stackingHeightPx: 256, widthTiles: 10, heightTiles: 10 };
    const pos = { a: { x: 0, y: 0 }, b: { x: 320, y: 0 } };
    const dm = { a: dimO, b: dimO };
    const mk = (over = {}) => ({ rooms: {
        a: { connections: { east: 'b' }, outdoor: { openSides: ['east'] }, ...over.a },
        b: { connections: { west: 'a' }, outdoor: { openSides: ['west'] }, ...over.b }
    } });
    const doors = (sc, id) => calculateDoorPositionsForRoom(id, pos[id], dm[id], sc.rooms[id].connections, pos, dm, sc);
    globalThis.window.outdoorRooms = { openJoinPair: outdoorLib.openJoinPair };
    try {
        const open = mk();
        assert.deepEqual(doors(open, 'a'), [], 'a: no door at the join');
        assert.deepEqual(doors(open, 'b'), [], 'b: no door at the join');
        const locked = mk({ b: { locked: true } });
        assert.deepEqual(doors(locked, 'a').map((d) => d.direction), ['east'], 'a locked neighbour keeps its door');
        assert.deepEqual(doors(locked, 'b').map((d) => d.direction), ['west']);
        const oneSided = mk({ b: { outdoor: { openSides: [] } } });
        assert.deepEqual(doors(oneSided, 'a').map((d) => d.direction), ['east'], 'a one-sided open side keeps its door');
    } finally {
        delete globalThis.window.outdoorRooms;
    }
});
