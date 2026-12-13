// Outdoor rooms (systems/outdoor-rooms.js): open-side tiles, shared spans, joins, guards, and how
// collision.js builds wall boxes once the open sides' tiles are gone. Pure; no Phaser.
// Run with: node test/js/outdoor-rooms.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
    openSidesOf, backdropOf, isOpenSideWallTile, removeOpenSideTiles, sharedSpan, openJoinPair,
    openJoins, voidGuardRects, joinGuardRect, backdropRect, doorGapSpans, joinSideBetween, joinCrossRect, retryDelay, immediateRetryAllowed, roomGridDistance, shouldStopRetrying, MIN_IMMEDIATE_GAP_MS, MAX_RETRY_ATTEMPTS, cornerCapRects
} from '../../public/break_escape/js/systems/outdoor-rooms.js';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const set = (...s) => new Set(s);

test('openSidesOf: missing, bad values and duplicates give a clean set', () => {
    assert.equal(openSidesOf(undefined).size, 0);
    assert.equal(openSidesOf({}).size, 0);
    assert.equal(openSidesOf({ outdoor: {} }).size, 0);
    assert.equal(openSidesOf({ outdoor: { openSides: 'south' } }).size, 0);
    assert.equal(openSidesOf({ outdoor: { openSides: [] } }).size, 0);
    assert.deepEqual([...openSidesOf({ outdoor: { openSides: ['south', 'south', 'up', 7, null, 'east'] } })].sort(), ['east', 'south']);
});

test('backdropOf needs an open north side and no north connection', () => {
    const base = { outdoor: { openSides: ['north'], backdrop: 'sky' }, connections: { south: 'x' } };
    assert.equal(backdropOf(base), 'sky');
    assert.equal(backdropOf({ ...base, connections: { north: 'y' } }), null);
    assert.equal(backdropOf({ ...base, outdoor: { openSides: ['south'], backdrop: 'sky' } }), null);
    assert.equal(backdropOf({ ...base, outdoor: { openSides: ['north'] } }), null);
    assert.equal(backdropOf({}), null);
});

test('isOpenSideWallTile: each band, and corners need every side open', () => {
    const c = 10, r = 10;
    assert.equal(isOpenSideWallTile(4, 0, c, r, set()), false);
    assert.equal(isOpenSideWallTile(4, 0, c, r, set('north')), true);
    assert.equal(isOpenSideWallTile(4, 1, c, r, set('north')), true);
    assert.equal(isOpenSideWallTile(4, 2, c, r, set('north')), false);
    assert.equal(isOpenSideWallTile(4, 9, c, r, set('south')), true);
    assert.equal(isOpenSideWallTile(4, 8, c, r, set('south')), false);
    assert.equal(isOpenSideWallTile(0, 5, c, r, set('west')), true);
    assert.equal(isOpenSideWallTile(1, 5, c, r, set('west')), false);
    assert.equal(isOpenSideWallTile(9, 5, c, r, set('east')), true);
    // north-west corner tile (0, 0) and (0, 1)
    for (const y of [0, 1]) {
        assert.equal(isOpenSideWallTile(0, y, c, r, set('north')), false, 'only north open keeps the west column');
        assert.equal(isOpenSideWallTile(0, y, c, r, set('west')), false, 'only west open keeps the north rows');
        assert.equal(isOpenSideWallTile(0, y, c, r, set('north', 'west')), true);
    }
    // south-east corner
    assert.equal(isOpenSideWallTile(9, 9, c, r, set('south')), false);
    assert.equal(isOpenSideWallTile(9, 9, c, r, set('south', 'east')), true);
    // interior is never removed
    assert.equal(isOpenSideWallTile(5, 5, c, r, set('north', 'south', 'east', 'west')), false);
});

const rectA = { x: 0, y: 0, w: 320, h: 320 };

test('sharedSpan: equal, offset and partial overlaps; none when apart', () => {
    assert.deepEqual(sharedSpan(rectA, { x: 320, y: 0, w: 320, h: 320 }, 'east'), { from: 0, to: 320 });
    assert.deepEqual(sharedSpan(rectA, { x: 320, y: 128, w: 320, h: 320 }, 'east'), { from: 128, to: 320 });
    assert.deepEqual(sharedSpan(rectA, { x: 320, y: 0, w: 320, h: 192 }, 'east'), { from: 0, to: 192 });
    assert.deepEqual(sharedSpan(rectA, { x: 96, y: 256, w: 640, h: 320 }, 'south'), { from: 96, to: 320 });
    assert.equal(sharedSpan(rectA, { x: 320, y: 320, w: 320, h: 320 }, 'east'), null);
    assert.equal(sharedSpan(rectA, { x: 0, y: 320, w: 320, h: 320 }, 'south').from, 0);
});

// quay_w (west) | quay_e (east); cliff north of quay_e; shed west of quay_w (closed, locked)
const rooms = {
    quay_w: { connections: { east: 'quay_e', west: 'shed' }, outdoor: { openSides: ['east', 'south'] } },
    quay_e: { connections: { west: 'quay_w', north: 'cliff' }, outdoor: { openSides: ['west', 'north'] } },
    cliff: { connections: { south: 'quay_e' }, outdoor: { openSides: ['south', 'north'], backdrop: 'sky' } },
    shed: { connections: { east: 'quay_w' }, locked: true },
    lonely: { connections: { east: 'shed' }, outdoor: { openSides: ['east'] } }
};
const pos = { quay_w: { x: 0, y: 0 }, quay_e: { x: 320, y: 0 }, cliff: { x: 320, y: -256 }, shed: { x: -320, y: 0 }, lonely: { x: 0, y: 0 } };
const rectOf = (id) => (pos[id] ? { x: pos[id].x, y: pos[id].y, w: 320, h: 320 } : null);

test('openJoinPair: both rooms agree, single connection, neighbour not locked', () => {
    assert.equal(openJoinPair(rooms, 'quay_w', 'east'), 'quay_e');
    assert.equal(openJoinPair(rooms, 'quay_e', 'west'), 'quay_w');
    assert.equal(openJoinPair(rooms, 'quay_e', 'north'), 'cliff');
    assert.equal(openJoinPair(rooms, 'quay_w', 'south'), null, 'no connection south');
    assert.equal(openJoinPair(rooms, 'quay_w', 'west'), null, 'west is not an open side');
    assert.equal(openJoinPair(rooms, 'lonely', 'east'), null, 'locked neighbour that does not open west');
    assert.equal(openJoinPair({ a: { connections: { east: ['b', 'c'] }, outdoor: { openSides: ['east'] } } }, 'a', 'east'), null, 'arrays are not joins');
    assert.equal(openJoinPair(undefined, 'a', 'east'), null);
});

test('openJoins: positions give the span; the same join reads the same from both rooms', () => {
    const jw = openJoins(rooms, 'quay_w', rectOf);
    const je = openJoins(rooms, 'quay_e', rectOf);
    assert.deepEqual(jw, [{ side: 'east', to: 'quay_e', span: { from: 0, to: 320 } }]);
    assert.deepEqual(je.find(j => j.side === 'west').span, jw[0].span, 'symmetric');
    assert.equal(je.length, 2);
    assert.deepEqual(openJoins(rooms, 'shed', rectOf), []);
    assert.deepEqual(openJoins(rooms, 'quay_w', () => null), [], 'positions not known: no joins');
});

test('voidGuardRects: none without open sides; full edge with no join; remainder around a join', () => {
    assert.deepEqual(voidGuardRects(rectA, set(), []), []);
    assert.deepEqual(voidGuardRects(rectA, undefined, []), []);
    // lines match collision.js: north y 56, south y 312, west x 24, east x 288
    assert.deepEqual(voidGuardRects(rectA, set('north'), []), [{ side: 'north', x: 0, y: 56, w: 320, h: 8 }]);
    assert.deepEqual(voidGuardRects(rectA, set('south'), []), [{ side: 'south', x: 0, y: 312, w: 320, h: 8 }]);
    assert.deepEqual(voidGuardRects(rectA, set('west'), []), [{ side: 'west', x: 24, y: 0, w: 8, h: 320 }]);
    assert.deepEqual(voidGuardRects(rectA, set('east'), []), [{ side: 'east', x: 288, y: 0, w: 8, h: 320 }]);
    // a full join leaves no guard on its side
    assert.deepEqual(voidGuardRects(rectA, set('east'), [{ side: 'east', to: 'b', span: { from: 0, to: 320 } }]), []);
    // a partial join (the neighbour is shorter): the rest is guarded
    const part = voidGuardRects(rectA, set('east'), [{ side: 'east', to: 'b', span: { from: 0, to: 192 } }]);
    assert.deepEqual(part, [{ side: 'east', x: 288, y: 192, w: 8, h: 128 }]);
    // a join in the middle leaves a guard each side
    const mid = voidGuardRects(rectA, set('south'), [{ side: 'south', to: 'b', span: { from: 96, to: 224 } }]);
    assert.deepEqual(mid.map(g => [g.x, g.w]), [[0, 96], [224, 96]]);
    // a join on one side does not cut another open side
    const two = voidGuardRects(rectA, set('east', 'south'), [{ side: 'east', to: 'b', span: { from: 0, to: 320 } }]);
    assert.deepEqual(two.map(g => g.side), ['south']);
});

test('joinGuardRect closes exactly the span on the guard line; backdropRect is the top two rows', () => {
    assert.deepEqual(joinGuardRect(rectA, { side: 'east', span: { from: 64, to: 256 } }), { side: 'east', x: 288, y: 64, w: 8, h: 192 });
    assert.deepEqual(joinGuardRect(rectA, { side: 'north', span: { from: 32, to: 96 } }), { side: 'north', x: 32, y: 56, w: 64, h: 8 });
    assert.deepEqual(backdropRect({ x: 320, y: -256, w: 320, h: 320 }), { x: 320, y: -256, w: 320, h: 64 });
});

// ---- the wall tile layer and collision.js, with stubs ----

function stubLayer(cols, rows) {
    const tiles = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const edge = y < 2 || y === rows - 1 || x === 0 || x === cols - 1;
        if (edge) tiles.push({ x, y });
    }
    return {
        tiles,
        getTilesWithin: () => tiles.slice(),
        removeTileAt(x, y) { const i = tiles.findIndex(t => t.x === x && t.y === y); if (i >= 0) tiles.splice(i, 1); }
    };
}

test('removeOpenSideTiles: no open side leaves the layer alone; an open east side removes only its column', () => {
    const none = stubLayer(10, 10);
    const before = none.tiles.length;
    assert.equal(removeOpenSideTiles(none, 10, 10, set()), 0);
    assert.equal(none.tiles.length, before);
    const east = stubLayer(10, 10);
    // the east column has 10 tiles, but (9,0), (9,1) are north tiles and (9,9) a south tile; both stay closed
    assert.equal(removeOpenSideTiles(east, 10, 10, set('east')), 7);
    assert.ok(east.tiles.some(t => t.x === 9 && t.y === 0), 'closed north keeps the corner');
    assert.ok(!east.tiles.some(t => t.x === 9 && t.y === 5));
});

const collisionSrc = readFileSync(join(js, 'systems/collision.js'), 'utf8')
    .split("'./doors.js'").join(`'${dataUrl('export const getOppositeDirection = (d) => d; export const calculateDoorPositionsForRoom = () => [];')}'`)
    .split("'../utils/constants.js'").join(`'${dataUrl('export const TILE_SIZE = 32;')}'`);

test('collision.js: an open east side makes no east boxes; a closed north side keeps all its boxes', async () => {
    const made = [];
    const game = {
        add: { rectangle: (x, y, w, h) => { const r = { x, y, w, h, setVisible() {} }; made.push(r); return r; } },
        physics: { add: { existing: (r) => { r.body = {}; }, collider() {} } },
        time: { delayedCall: () => {} }
    };
    globalThis.window = { game, rooms: {}, player: null };
    const { createWallCollisionBoxes } = await import(dataUrl(collisionSrc));
    const build = (open) => {
        made.length = 0;
        const layer = stubLayer(10, 10);
        removeOpenSideTiles(layer, 10, 10, open);
        window.rooms.r = { map: { width: 10, height: 10, widthInPixels: 320, heightInPixels: 320 } };
        createWallCollisionBoxes(layer, 'r', { x: 0, y: 0 });
        return made.slice();
    };
    const closed = build(set());
    const eastOpen = build(set('east'));
    const isEastBox = (b) => b.w === 8 && b.x === 292;
    assert.ok(closed.filter(isEastBox).length >= 10, 'closed room has the whole east column');
    // the corner tiles (9,0), (9,1) and (9,9) stay, so their east boxes remain; the other 7 east boxes are gone
    assert.equal(eastOpen.filter(isEastBox).length, closed.filter(isEastBox).length - 7);
    // every north box (row 0 and 1 tiles) is still there
    const northBoxes = (boxes) => boxes.filter(b => b.h === 8 && b.w === 32 && (b.y === 28 || b.y === 60)).length;
    assert.equal(northBoxes(eastOpen), northBoxes(closed));
    // north open: only the four west and east corner tiles of rows 0-1 keep their boxes
    const nOpen = build(set('north'));
    assert.equal(northBoxes(closed), 20);
    assert.equal(northBoxes(nOpen), 4);
    assert.equal(nOpen.filter(b => b.h === 8 && b.w === 32 && b.y === 316 - 0).length, closed.filter(b => b.h === 8 && b.w === 32 && b.y === 316 - 0).length, 'south row untouched');
});

test('a room without outdoor is untouched: no guards, no joins, no removed tiles', () => {
    const plain = { type: 'room_office', connections: { north: 'b' } };
    assert.equal(openSidesOf(plain).size, 0);
    assert.deepEqual(openJoins({ a: plain, b: { connections: { south: 'a' } } }, 'a', rectOf), []);
    assert.deepEqual(voidGuardRects(rectA, openSidesOf(plain), []), []);
});

// ---- fix round 1 ----

test('openJoinPair: a locked room never joins, whichever end is locked (finding 1)', () => {
    const r = {
        a: { connections: { east: 'b' }, outdoor: { openSides: ['east'] }, locked: true },
        b: { connections: { west: 'a' }, outdoor: { openSides: ['west'] } }
    };
    assert.equal(openJoinPair(r, 'a', 'east'), null, 'locked room itself');
    assert.equal(openJoinPair(r, 'b', 'west'), null, 'neighbour is locked');
    r.a.locked = false;
    assert.equal(openJoinPair(r, 'a', 'east'), 'b');
});

test('doorGapSpans + voidGuardRects: an ordinary door on an open side keeps a one-tile gap (finding 1)', () => {
    const open = set('south');
    const gaps = doorGapSpans([{ direction: 'south', x: 176, y: 288, connectedRoom: 'store' }, { direction: 'north', x: 48, y: 32 }]);
    assert.deepEqual(gaps, [{ side: 'south', from: 160, to: 192 }, { side: 'north', from: 32, to: 64 }]);
    const guards = voidGuardRects(rectA, open, [], gaps);
    assert.deepEqual(guards.map(g => [g.x, g.w]), [[0, 160], [192, 128]], 'the guard is cut around the door only; the north gap is ignored');
    assert.equal(voidGuardRects(rectA, open, [], []).length, 1, 'no gaps, one full guard');
    assert.deepEqual(doorGapSpans(undefined), []);
    // E/W doors cut by y
    const west = voidGuardRects(rectA, set('west'), [], doorGapSpans([{ direction: 'west', x: 16, y: 80 }]));
    assert.deepEqual(west.map(g => [g.y, g.h]), [[0, 64], [96, 224]]);
});

test('joinSideBetween: the side of the join, from either room, or null', () => {
    assert.equal(joinSideBetween(rooms, 'quay_w', 'quay_e'), 'east');
    assert.equal(joinSideBetween(rooms, 'quay_e', 'quay_w'), 'west');
    assert.equal(joinSideBetween(rooms, 'quay_e', 'cliff'), 'north');
    assert.equal(joinSideBetween(rooms, 'quay_w', 'shed'), null, 'a closed door is not a join');
    assert.equal(joinSideBetween(rooms, 'quay_w', 'cliff'), null, 'not neighbours');
    assert.equal(joinSideBetween(undefined, 'a', 'b'), null);
});

test('joinCrossRect: spans the shared span and the strip between the facing edges (finding 4)', () => {
    const a = rectOf('quay_w'), b = rectOf('quay_e');
    const span = sharedSpan(a, b, 'east');
    assert.deepEqual(joinCrossRect(a, b, 'east', span, 16), { left: 304, right: 336, top: 0, bottom: 320 });
    // north/south rooms overlap by two rows: quay_e (y 0) under cliff (y -256, h 320)
    const c = rectOf('cliff');
    const s2 = sharedSpan(b, c, 'north');
    assert.deepEqual(joinCrossRect(b, c, 'north', s2, 0), { left: 320, right: 640, top: 0, bottom: 64 });
});

test('retryDelay backs off then holds at the last step (finding 2)', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 20].map(retryDelay), [1000, 2000, 4000, 8000, 15000, 15000, 15000]);
    assert.equal(retryDelay(-1), 1000);
    assert.equal(retryDelay(NaN), 1000);
});

test('immediateRetryAllowed ignores a bump retry within about 2 s of the last attempt (R2 m1)', () => {
    assert.equal(immediateRetryAllowed(undefined, 1000), true);
    assert.equal(immediateRetryAllowed(1000, 1250), false);
    assert.equal(immediateRetryAllowed(1000, 1000 + MIN_IMMEDIATE_GAP_MS - 1), false);
    assert.equal(immediateRetryAllowed(1000, 1000 + MIN_IMMEDIATE_GAP_MS), true);
    // pushing on a guard every 250 ms for 10 s starts 6 attempts, not 41
    let last, starts = 0;
    for (let t = 0; t <= 10000; t += 250) if (immediateRetryAllowed(last, t)) { last = t; starts++; }
    assert.equal(starts, 6);
});

test('shouldStopRetrying: more than one room away, or after the attempt cap (R2 m2)', () => {
    assert.equal(roomGridDistance({ x: 0, y: 0 }, { x: 320, y: 0 }, 320, 256), 1);
    assert.equal(roomGridDistance({ x: 0, y: 0 }, { x: 640, y: -256 }, 320, 256), 2);
    assert.equal(roomGridDistance(null, { x: 0, y: 0 }, 320, 256), 0);
    assert.equal(shouldStopRetrying(0, 1), false);
    assert.equal(shouldStopRetrying(0, 2), true);
    assert.equal(shouldStopRetrying(MAX_RETRY_ATTEMPTS - 2, 0), false);
    assert.equal(shouldStopRetrying(MAX_RETRY_ATTEMPTS - 1, 0), true);
});

test('cornerCapRects: a closed wall next to an open side gets a cap at that corner (live proof 5)', () => {
    const r = { x: 0, y: 0, w: 320, h: 320 };
    // quay_w: open east and south; north and west are closed
    const caps = cornerCapRects(r, new Set(['east', 'south']));
    assert.deepEqual(caps.filter(c => c.side === 'north'), [{ x: 288, y: 56, w: 32, h: 8, side: 'north' }]);
    assert.deepEqual(caps.filter(c => c.side === 'west'), [{ x: 28, y: 288, w: 8, h: 32, side: 'west' }]);
    assert.equal(caps.some(c => c.side === 'east' || c.side === 'south'), false);
    assert.deepEqual(cornerCapRects(r, new Set()), []);
    // a fully closed room needs none
    assert.deepEqual(cornerCapRects(r, null), []);
});
