// goTo's approach point for a shut door must land on the room floor, and on floor the walker can reach (MS2 goto-floor).
// A walker far off the door's axis got an approach point inside the north wall band, which snapped to
// the void on the far side of the wall: no path, stall, fade in place (test_phone_calls leaver at (8,8)),
// or a long walk round through other rooms (test_npc_walk_in_out case j, control run).
// Run with: node test/js/npc-walk-door-approach.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { doorApproachPoint, inRoomFloor, reachableCells } from '../../public/break_escape/js/systems/npc-walk.js';
import { world, flush } from './helpers/npc-walk-world.mjs';

// One room, 10 x 8 tiles at (0,0). Floor x 32..288, y 64..224. The north wall band is y 0..64: its collider
// is a strip on the south edge (y 16..60 blocked), so a walkable seam row (y 60..64, off the floor) sits
// under it and the void above y 16 is walkable, as in the real grid. The east band is x 288..320, collider
// x 292..316. Shut-door lanes are blocked too.
const STEP = 4, MIN = -64, COLS = 100, ROWS = 80;
const roomBounds = { worldX: 0, worldY: 0, mapWidth: 10, mapHeight: 8 };
const cellPoint = (cx, cy) => ({ x: MIN + cx * STEP + STEP / 2, y: MIN + cy * STEP + STEP / 2 });
const cellIndex = (p) => Math.floor((p.y - MIN) / STEP) * COLS + Math.floor((p.x - MIN) / STEP);
function makeGrid({ noFloor = false, pocket = false } = {}) {
    const grid = [];
    for (let cy = 0; cy < ROWS; cy++) {
        const row = [];
        for (let cx = 0; cx < COLS; cx++) {
            const p = cellPoint(cx, cy);
            let blocked = false;
            if (p.y >= 16 && p.y < (pocket ? 64 : 60)) blocked = true;                 // north wall collider
            else if (p.y >= 64 && (p.x < 32 || p.y > 256)) blocked = true;   // west wall, south edge (the east wall is the strip below)
            if (p.x >= 292 && p.x < 316 && p.y >= 64) blocked = true;                  // east wall collider
            if (pocket && p.x >= 56 && p.x < 88 && p.y >= 64 && p.y < 80) {            // a cabinet fencing a pocket under the door
                blocked = !(p.x >= 64 && p.x < 80 && p.y < 72);
            }
            if (noFloor && inRoomFloor(roomBounds, p.x, p.y)) blocked = true;
            row.push(blocked ? 1 : 0);
        }
        grid.push(row);
    }
    return grid;
}
const gridBounds = { minX: MIN, minY: MIN, step: STEP, cols: COLS, rows: ROWS };
const mkSnap = (grid) => (x, y) => {
    let best = { x, y }, bd = Infinity;
    for (let cy = 0; cy < ROWS; cy++) for (let cx = 0; cx < COLS; cx++) {
        if (grid[cy][cx] !== 0) continue;
        const p = cellPoint(cx, cy), d = Math.hypot(p.x - x, p.y - y);
        if (d < bd) { bd = d; best = p; }
    }
    return best;
};
const ideal = (door, here) => {
    const gap = Math.hypot(here.x - door.x, here.y - door.y);
    return { x: door.x + (here.x - door.x) / gap * 32, y: door.y + (here.y - door.y) / gap * 32 };
};
const walkable = (grid, p) => grid[Math.floor((p.y - MIN) / STEP)][Math.floor((p.x - MIN) / STEP)] === 0;
const northDoor = { x: 48, y: 32 };   // mid-band, as the ward's store door is (y -224 in the band -256..-192)
const eastDoor = { x: 304, y: 144 };

test('off-axis walker, north door mid-band: the snap alone lands off the floor, the approach point is on it', () => {
    const grid = makeGrid(), snapFn = mkSnap(grid);
    const here = { x: 256, y: 224 };
    const i = ideal(northDoor, here);
    const raw = snapFn(i.x, i.y);
    assert.ok(!inRoomFloor(roomBounds, raw.x, raw.y), `precondition: plain snap (${raw.x},${raw.y}) is off the floor`);
    const pt = doorApproachPoint({ door: northDoor, here, snapFn, grid, gridBounds, roomBounds });
    assert.ok(inRoomFloor(roomBounds, pt.x, pt.y), `approach (${pt.x},${pt.y}) is on the floor`);
    assert.ok(walkable(grid, pt), 'and walkable');
    assert.ok(Math.hypot(pt.x - northDoor.x, pt.y - northDoor.y) <= 48, 'close enough that the door opens (1.5 tiles)');
});

test('off-axis walker, east door: the approach point is on the floor beside the door', () => {
    const grid = makeGrid(), snapFn = mkSnap(grid);
    const here = { x: 288, y: 224 };
    const i = ideal(eastDoor, here);
    const raw = snapFn(i.x, i.y);
    assert.ok(!inRoomFloor(roomBounds, raw.x, raw.y), `precondition: plain snap (${raw.x},${raw.y}) is off the floor`);
    const pt = doorApproachPoint({ door: eastDoor, here, snapFn, grid, gridBounds, roomBounds });
    assert.ok(inRoomFloor(roomBounds, pt.x, pt.y) && walkable(grid, pt), `approach (${pt.x},${pt.y}) is walkable floor`);
    assert.ok(Math.hypot(pt.x - eastDoor.x, pt.y - eastDoor.y) <= 48, 'within door-opening reach');
});

test('on-axis walker, east door: the approach point is the plain snap, unchanged', () => {
    const grid = makeGrid(), snapFn = mkSnap(grid);
    const here = { x: 200, y: 144 };
    const i = ideal(eastDoor, here);
    const raw = snapFn(i.x, i.y);
    assert.ok(inRoomFloor(roomBounds, raw.x, raw.y), 'precondition: the plain snap is on the floor');
    const pt = doorApproachPoint({ door: eastDoor, here, snapFn, grid, gridBounds, roomBounds });
    assert.deepEqual(pt, raw);
});

test('on-axis walker, north door: the ideal point is the floor edge, so a seam cell just inside the band is replaced by floor', () => {
    const grid = makeGrid(), snapFn = mkSnap(grid);
    const here = { x: 52, y: 224 };
    const i = ideal(northDoor, here);
    const raw = snapFn(i.x, i.y);
    assert.ok(!inRoomFloor(roomBounds, raw.x, raw.y), `precondition: the plain snap (${raw.x},${raw.y}) is the seam row above the floor`);
    const pt = doorApproachPoint({ door: northDoor, here, snapFn, grid, gridBounds, roomBounds });
    assert.ok(inRoomFloor(roomBounds, pt.x, pt.y) && walkable(grid, pt));
    assert.ok(Math.hypot(pt.x - raw.x, pt.y - raw.y) <= 8, 'a cell or two from where the old code stood');
});

test('nearest floor cell fenced off by a cabinet: the approach point is one the walker can reach', () => {
    const grid = makeGrid({ pocket: true }), snapFn = mkSnap(grid);
    const here = { x: 256, y: 224 };
    const i = ideal(northDoor, here);
    const raw = snapFn(i.x, i.y);
    const reach = reachableCells({ grid, gridBounds, start: snapFn(here.x, here.y), roomBounds });
    assert.ok(inRoomFloor(roomBounds, raw.x, raw.y) && !reach.has(cellIndex(raw)), `precondition: the plain snap (${raw.x},${raw.y}) is floor, but sealed in`);
    const pt = doorApproachPoint({ door: northDoor, here, snapFn, grid, gridBounds, roomBounds });
    assert.ok(inRoomFloor(roomBounds, pt.x, pt.y), `approach (${pt.x},${pt.y}) is on the floor`);
    assert.ok(reach.has(cellIndex(pt)), 'and reachable from the walker');
    assert.ok(!(pt.x >= 56 && pt.x < 88 && pt.y < 80), 'not in the pocket');
});

test('no floor tile in reach: warns and returns the old snapped point instead of freezing', () => {
    const grid = makeGrid({ noFloor: true }), snapFn = mkSnap(grid);
    const here = { x: 256, y: 224 };
    const warnings = [];
    const pt = doorApproachPoint({ door: northDoor, here, snapFn, grid, gridBounds, roomBounds, warn: (m) => warnings.push(m) });
    const i = ideal(northDoor, here);
    assert.deepEqual(pt, snapFn(i.x, i.y), 'the old snapped point');
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /no floor tile near the shut door at \(48,32\): approaching \(\d+,\d+\) as before/);
});

test('no room bounds known: behaves as before', () => {
    const grid = makeGrid(), snapFn = mkSnap(grid);
    const here = { x: 256, y: 224 };
    const i = ideal(northDoor, here);
    const pt = doorApproachPoint({ door: northDoor, here, snapFn, grid, gridBounds, roomBounds: null });
    assert.deepEqual(pt, snapFn(i.x, i.y));
});

// ── Through the real goTo / installNpcWalk wiring (test/js/helpers/npc-walk-world.mjs) ──
// The hall is 0-320 x 0-320 (floor x 32-288, y 64-288); its shut east door is at (320,160). The east wall
// collider strip (x 296-319) is blocked, so the plain snap of an off-axis approach point falls in the wall band.
function shutEastWorld() {
    const w = world({ closed: true });
    const g = w.pfm.worldGrid;
    for (let cy = 0; cy < g.length; cy++) for (let cx = 0; cx < g[cy].length; cx++) {
        const x = cx * 8;
        if (x >= 296 && x < 320) g[cy][cx] = 1;
    }
    w.pfm.findNearestWalkableWorldCell = (x, y) => {
        let best = null, bd = Infinity;
        for (let cy = 0; cy < g.length; cy++) for (let cx = 0; cx < g[cy].length; cx++) {
            if (g[cy][cx] !== 0) continue;
            const px = cx * 8 + 4, py = cy * 8 + 4, d = Math.hypot(px - x, py - y);
            if (d < bd) { bd = d; best = { x: px, y: py }; }
        }
        return best;
    };
    return w;
}

test('walkNPCOut through a shut door, off-axis walker: the first move goes to a floor cell, then the walker opens the door', async () => {
    const w = shutEastWorld();
    const b = w.addNpc('guard', { visible: true, at: { x: 200, y: 280 } });
    const plain = w.pfm.findNearestWalkableWorldCell(320 - 22.6, 160 + 22.6);
    const hall = w.pfm.roomBounds.get('hall');
    assert.ok(!inRoomFloor(hall, plain.x, plain.y), `precondition: the plain snap (${plain.x},${plain.y}) is off the floor`);
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush(); await flush();
    const first = b.moves[0];
    assert.ok(first, 'a first move was made');
    assert.ok(inRoomFloor(hall, first.x, first.y), `approach (${first.x},${first.y}) is on the hall floor`);
    assert.equal(w.pfm.worldGrid[Math.floor(first.y / 8)][Math.floor(first.x / 8)], 0, 'and walkable');
    assert.equal(w.doorSprite.doorProperties.open, false, 'door still shut on the approach');
    b.arrive();   // arrive at the approach point: the walker opens the door and makes the real move
    assert.equal(w.doorSprite.doorProperties.open, true, 'the walker opened the door');
    assert.equal(b.moves.length, 2, 'then the real move');
    void p;
});

test('walkNPCOut, no floor in the room: the wiring warns and still walks (no freeze)', async () => {
    const w = shutEastWorld();
    const hall = w.pfm.roomBounds.get('hall');
    const g = w.pfm.worldGrid;
    for (let cy = 0; cy < g.length; cy++) for (let cx = 0; cx < g[cy].length; cx++) {
        if (inRoomFloor(hall, cx * 8 + 4, cy * 8 + 4)) g[cy][cx] = 1;
    }
    const b = w.addNpc('guard', { visible: true, at: { x: 200, y: 280 } });
    const prev = console.warn, warns = [];
    console.warn = (...a) => warns.push(a.map(String).join(' '));
    try {
        w.manager.walkNPCOut('guard', { to: 'dock' });
        await flush(); await flush();
    } finally { console.warn = prev; }
    assert.ok(b.moves[0], 'still makes a move');
    assert.ok(warns.some(m => /no floor tile near the shut door/.test(m)), `warned: ${warns.join(' | ')}`);
});

// ── The far end of the walk: the goal beyond a shut door must be on the far room's floor ──
// ca12 seam geometry: walls x 280-303 (hall) and 336-359 (dock) round a walkable seam x 304-335, the door lane
// (y 144-175) blocked across both walls while the door is shut. The out-of-view search starts at the snapped
// door mouth, which is in the seam; without avoidWalls it stops on the seam itself (live trace, test_npc_walk_in_out
// case j: the goal was a cell in the store's north wall band, so after the door opened she never moved).
test('walkNPCOut through a shut door whose mouth is a seam pocket: the real move goes to the far room floor, not the seam', async () => {
    const w = world({ closed: true, view: { x: 0, y: 0, width: 200, height: 320 } });   // the seam is well clear of the view
    const g = w.pfm.worldGrid;
    for (let cy = 0; cy < g.length; cy++) for (let cx = 0; cx < g[cy].length; cx++) {
        const x = cx * 8;
        const lane = cy >= 18 && cy <= 21 && x >= 280 && x < 360;
        if ((x >= 280 && x < 304) || (x >= 336 && x < 360) || lane) g[cy][cx] = 1;
    }
    w.pfm.findNearestWalkableWorldCell = (x, y) => {
        let best = null, bd = Infinity;
        for (let cy = 0; cy < g.length; cy++) for (let cx = 0; cx < g[cy].length; cx++) {
            if (g[cy][cx] !== 0) continue;
            const px = cx * 8 + 4, py = cy * 8 + 4, d = Math.hypot(px - x, py - y);
            if (d < bd) { bd = d; best = { x: px, y: py }; }
        }
        return best;
    };
    const b = w.addNpc('guard', { visible: true, at: { x: 200, y: 160 } });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush(); await flush();
    assert.equal(w.manager.walks.get('guard').how, 'walked');
    b.arrive();   // the approach to the shut door: the walker opens it and makes the real move
    const real = b.moves.at(-1);
    const dock = w.pfm.roomBounds.get('dock');
    assert.ok(inRoomFloor(dock, real.x, real.y), `goal (${real.x},${real.y}) is on the dock floor`);
    assert.ok(!(real.x >= 304 && real.x < 336), 'not in the seam');
    void p;
});
