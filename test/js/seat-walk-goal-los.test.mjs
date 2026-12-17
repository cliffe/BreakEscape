// A routed seat walk (planSeatWalk) paths to a grid cell near the work spot, then walks the last
// leg straight to it. When the nearest open cell sits beyond the end of a desk front strip, that
// straight leg clips the strip corner and the NPC is stuck (m06 Tomasz after coffee: walk_stuck
// x4, seat_gave_up). The goal must be a cell with a clear straight line to the spot.
// Real NPCPathfindingManager grid, modelled desk strips; no browser.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');
const { seatWalkGoal, seatWalkClear } = await import('../../public/break_escape/js/systems/seating.js');

// Two desk front strips (x 46..104), a 20 px lane between them; the work spot is in the lane
// mouth just under the upper strip, the way room_hce_trading's west bank is laid out.
const STRIPS = [{ l: 46, r: 104, t: -256, b: -246 }, { l: 46, r: 104, t: -226, b: -216 }];
const CLEAR = 12; // grid clearance round an obstacle, px: closes the 20 px lane except at its mouth
const WALK = { w: 18, h: 10 };
const boxClear = (x, y) => !STRIPS.some(s => x + WALK.w / 2 > s.l && x - WALK.w / 2 < s.r && y + WALK.h / 2 > s.t && y - WALK.h / 2 < s.b);

function manager() {
    const pm = new NPCPathfindingManager({ time: { delayedCall() {} } });
    const step = 8, minX = 0, minY = -320, cols = 40, rows = 40;
    pm.worldGrid = Array.from({ length: rows }, (_, cy) => Array.from({ length: cols }, (_, cx) => {
        const x = minX + cx * step + 4, y = minY + cy * step + 4;
        return STRIPS.some(s => x > s.l - CLEAR && x < s.r + CLEAR && y > s.t - CLEAR && y < s.b + CLEAR) ? 1 : 0;
    }));
    pm.worldGridBounds = { minX, minY, cols, rows, step };
    return pm;
}
const ref = { x: 100, y: -244 };

test('the nearest open cell to the spot is past the strip end and its line to the spot is blocked (the m06 geometry)', () => {
    const pm = manager();
    const near = pm.findNearestWalkableWorldCell(ref.x, ref.y, 2, { avoidSeated: true });
    assert.ok(near, 'a cell is found');
    assert.ok(near.x > 104, `past the east end of the strip (${near.x},${near.y})`);
    assert.equal(seatWalkClear(boxClear, near, ref), false, 'the straight last leg clips the strip');
});

test('seatWalkGoal picks a cell with a clear straight line to the work spot', () => {
    const pm = manager();
    const goal = seatWalkGoal(pm, ref, boxClear);
    assert.ok(goal, 'a goal');
    assert.equal(pm.worldGrid[Math.floor((goal.y + 320) / 8)][Math.floor(goal.x / 8)], 0, 'walkable cell');
    assert.equal(seatWalkClear(boxClear, goal, ref), true, `clear line from ${goal.x},${goal.y}`);
});

test('seatWalkGoal falls back to the nearest cell when no cell has a clear line', () => {
    const pm = manager();
    const goal = seatWalkGoal(pm, ref, () => false);
    assert.deepEqual(goal, pm.findNearestWalkableWorldCell(ref.x, ref.y, 2, { avoidSeated: true }));
});

test('seatWalkGoal on an open floor is the nearest cell (no change for an open bank)', () => {
    const pm = manager();
    const open = { x: 300, y: -100 };
    assert.deepEqual(seatWalkGoal(pm, open, () => true), pm.findNearestWalkableWorldCell(open.x, open.y, 2, { avoidSeated: true }));
});

test('seatWalkGoal with no grid is null', () => {
    assert.equal(seatWalkGoal({}, ref, boxClear), null);
});
