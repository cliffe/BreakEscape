// goTo's approach point for a shut door must land on the room floor (MS2 goto-floor).
// A walker far off the door's axis got an approach point inside the north wall band, which snapped to
// the void on the far side of the wall: no path, stall, fade in place (test_phone_calls leaver at (8,8)).
// Run with: node test/js/npc-walk-door-approach.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { doorApproachPoint, inRoomFloor } from '../../public/break_escape/js/systems/npc-walk.js';

// One room, 10 x 8 tiles at (0,0). Floor x 32..288, y 64..224. North wall band y 48..71 blocked, with a
// shut door lane (x 32..64) blocked too. Void north of the wall (y < 48) is walkable, as in the real grid.
const STEP = 4, MIN = -64, COLS = 100, ROWS = 80;
const roomBounds = { worldX: 0, worldY: 0, mapWidth: 10, mapHeight: 8 };
const cellPoint = (cx, cy) => ({ x: MIN + cx * STEP + STEP / 2, y: MIN + cy * STEP + STEP / 2 });
function makeGrid({ noFloor = false } = {}) {
    const grid = [];
    for (let cy = 0; cy < ROWS; cy++) {
        const row = [];
        for (let cx = 0; cx < COLS; cx++) {
            const p = cellPoint(cx, cy);
            let blocked = false;
            if (p.y >= 48 && p.y < 72) blocked = true;                       // wall band
            else if (p.y >= 72 && (p.x < 32 || p.x > 288 || p.y > 256)) blocked = true;   // side walls, south edge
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
const door = { x: 48, y: 32 };

test('off-axis walker: the snap alone lands in the void, the approach point is on the floor', () => {
    const grid = makeGrid(), snapFn = mkSnap(grid);
    const here = { x: 256, y: 224 };
    const ideal = { x: 48 + (here.x - 48) / Math.hypot(208, 192) * 32, y: 32 + (here.y - 32) / Math.hypot(208, 192) * 32 };
    const raw = snapFn(ideal.x, ideal.y);
    assert.ok(!inRoomFloor(roomBounds, raw.x, raw.y), `precondition: plain snap (${raw.x},${raw.y}) is off the floor`);
    const pt = doorApproachPoint({ door, here, snapFn, grid, gridBounds, roomBounds });
    assert.ok(inRoomFloor(roomBounds, pt.x, pt.y), `approach (${pt.x},${pt.y}) is on the floor`);
    assert.equal(grid[Math.floor((pt.y - MIN) / STEP)][Math.floor((pt.x - MIN) / STEP)], 0, 'and walkable');
    assert.ok(Math.hypot(pt.x - door.x, pt.y - door.y) <= 48, 'close enough that the door opens (1.5 tiles)');
});

test('on-axis walker: the approach point is the plain snap, unchanged', () => {
    const grid = makeGrid(), snapFn = mkSnap(grid);
    const here = { x: 52, y: 224 };
    const ideal = { x: 48 + (here.x - 48) / Math.hypot(4, 192) * 32, y: 32 + (here.y - 32) / Math.hypot(4, 192) * 32 };
    const raw = snapFn(ideal.x, ideal.y);
    const pt = doorApproachPoint({ door, here, snapFn, grid, gridBounds, roomBounds });
    assert.deepEqual(pt, raw);
    assert.ok(inRoomFloor(roomBounds, pt.x, pt.y));
});

test('no floor tile in reach: warns and returns the old snapped point instead of freezing', () => {
    const grid = makeGrid({ noFloor: true }), snapFn = mkSnap(grid);
    const here = { x: 256, y: 224 };
    const warnings = [];
    const pt = doorApproachPoint({ door, here, snapFn, grid, gridBounds, roomBounds, warn: (m) => warnings.push(m) });
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
    assert.deepEqual(pt, snapFn(48 + (208 / Math.hypot(208, 192)) * 32, 32 + (192 / Math.hypot(208, 192)) * 32));
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /no floor tile/);
});

test('no room bounds known: behaves as before', () => {
    const grid = makeGrid(), snapFn = mkSnap(grid);
    const pt = doorApproachPoint({ door, here: { x: 256, y: 224 }, snapFn, grid, gridBounds, roomBounds: null });
    assert.ok(Number.isFinite(pt.x));
});
