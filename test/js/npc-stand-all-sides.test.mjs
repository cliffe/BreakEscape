// A tap on a person with a table between her and the player: npcStandPointAllSides searches every side of her for
// the in-reach cell with the shortest real walk over the grid. Real interaction-reach.js, a synthetic grid.
// Run: bin/test-js test/js/npc-stand-all-sides.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const root = '../../public/break_escape/js/';
const { npcStandPoint, npcStandPointAllSides, STAND_BOUND_FLOOR } = await import(root + 'systems/interaction-reach.js');

const STEP = 8;
const bounds = { minX: 0, minY: 0, cols: 40, rows: 40, step: STEP };
const cellC = (c) => c * STEP + STEP / 2;
function makeGrid(blocked) {
    const g = Array.from({ length: 40 }, () => new Array(40).fill(0));
    for (const [x0, y0, x1, y1] of blocked) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = 1;
    return g;
}
const reach = (centre, margin) => (c) => Math.hypot(c.x - centre.x, c.y - centre.y) <= 32 - margin;

// She stands at cell (20,20); a table (cols 14-26, rows 14-18) lies north of her and takes her clearance: the
// cells within 22px north of her are all blocked, so the cell her line to a player in the north lands on is too.
const npc = { x: cellC(20), y: cellC(20) };
const table = [[14, 13, 26, 18]];

function setup(feet, blocked = table) {
    const grid = makeGrid(blocked);
    const stand = npcStandPoint({ playerSprite: feet, npcCentre: npc, maxOffset: 22 });
    return { grid, stand, feet };
}

test('open floor: the line-based stand point is kept (null: caller unchanged)', () => {
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(30) }, []);
    const r = npcStandPointAllSides({ stand, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) });
    assert.equal(r, null);
});

test('a table between: the stand lands in it and the search finds the open far side, in reach', () => {
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(8) });
    const sc = { cx: Math.floor(stand.x / STEP), cy: Math.floor(stand.y / STEP) };
    assert.equal(grid[sc.cy][sc.cx], 1, 'the line-based stand is inside the table');
    const r = npcStandPointAllSides({ stand, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) });
    assert.ok(r, 'a point is found');
    assert.ok(Math.hypot(r.x - npc.x, r.y - npc.y) <= 22, 'within the stand offset of her');
    assert.equal(grid[Math.floor(r.y / STEP)][Math.floor(r.x / STEP)], 0, 'on open floor');
    assert.ok(r.y >= 19 * STEP, 'below the table, not in the blocked band north of her');
});

test('the nearer side wins: the player west of a one-sided block is led to the nearest open cell', () => {
    // Table north of her and a wall of blocked cells south: only west and east are open, player is west
    const blocked = [...table, [14, 22, 26, 30]];
    const { grid, stand, feet } = setup({ x: cellC(6), y: cellC(8) }, blocked);
    const r = npcStandPointAllSides({ stand: { x: cellC(20), y: cellC(16) }, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) });
    assert.ok(r);
    assert.ok(r.x < npc.x, 'the player\'s own (west) side');
});

test('path length decides, not straight distance: a wall makes the straight-nearer side the longer walk', () => {
    // Player north-west. West side of her is walled off from the player by a long barrier; the east is open.
    const blocked = [...table, [10, 15, 17, 30], [10, 31, 30, 31]];
    const grid = makeGrid(blocked);
    const feet = { x: cellC(8), y: cellC(10) };
    const r = npcStandPointAllSides({ stand: { x: cellC(20), y: cellC(16) }, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) });
    assert.ok(r);
    assert.ok(r.x > npc.x - 4, 'the walk goes round to the open east side');
});

test('nothing reachable in range: null', () => {
    // She is boxed in: every cell within 40px of her is blocked except her own side pockets cut off from the player
    const grid = makeGrid([[0, 0, 39, 39]]);
    for (let y = 18; y <= 22; y++) for (let x = 18; x <= 22; x++) grid[y][x] = 0;   // a sealed pocket round her
    const r = npcStandPointAllSides({ stand: { x: cellC(20), y: cellC(10) }, feet: { x: cellC(2), y: cellC(2) }, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) });
    assert.equal(r, null);
});

test('wallClear filters cells', () => {
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(8) });
    const r = npcStandPointAllSides({ stand, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10), wallClear: () => false });
    assert.equal(r, null);
});

test('missing grid or feet: null, no throw', () => {
    assert.equal(npcStandPointAllSides({ stand: null, feet: null, centre: npc, radius: 32, grid: null, bounds: null, inReach: () => true }), null);
});

test('berth: cells in the NPC berth (no path to a goal there) are never chosen', () => {
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(8) });
    // The berth round her body covers the cells beside her, rows 19-22
    const berth = [{ cx1: 17, cy1: 19, cx2: 23, cy2: 22 }];
    const r = npcStandPointAllSides({ stand, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 2), berth });
    assert.ok(r);
    const cx = Math.floor(r.x / STEP), cy = Math.floor(r.y / STEP);
    assert.ok(!(cx >= 17 && cx <= 23 && cy >= 19 && cy <= 22), 'outside the berth');
    assert.ok(Math.hypot(r.x - npc.x, r.y - npc.y) <= 30, 'still in reach');
});

// ── R1 fixes ──
const bigBounds = { minX: 0, minY: 0, cols: 60, rows: 60, step: STEP };
function bigGrid(blocked) {
    const g = Array.from({ length: 60 }, () => new Array(60).fill(0));
    for (const [x0, y0, x1, y1] of blocked) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = 1;
    return g;
}
const tiers = (centre) => ({ inReach: reach(centre, 10), inReachNear: reach(centre, 2) });

test('R1 M1: counter with a gap: the 28px cell straight across wins over the 16px cell behind it', () => {
    // NPC at (164,160); counter rows 21-22, cols 5-40, gap from col 41; the player is 160px south
    const centre = { x: 164, y: 160 };
    const grid = bigGrid([[5, 21, 40, 22]]);
    const feet = { x: 164, y: 320 };
    const stand = npcStandPoint({ playerSprite: feet, npcCentre: centre, maxOffset: 22 });
    const r = npcStandPointAllSides({ stand, feet, centre, radius: 32, grid, bounds: bigBounds, ...tiers(centre) });
    assert.ok(r, 'a stand is found');
    assert.ok(r.y > 182, `south of the counter: ${r.x},${r.y}`);
    assert.equal(r.arrival, 2, 'near tier: a tight arrival');
    assert.ok(Math.hypot(r.x - centre.x, r.y - centre.y) <= 30);
});

test('R1 M1: a sure cell about as far as a near cell still wins (no arrival flag)', () => {
    const centre = npc;
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(8) });
    const r = npcStandPointAllSides({ stand, feet, centre, radius: 32, grid, bounds, ...tiers(centre) });
    assert.ok(r);
    assert.equal(r.arrival, undefined);
});

test('R1 M2: a table 25-40px beside her, stand in her berth with no direct line: the stand is searched', () => {
    // Table cols 10-15 (x 80-128) west of her at cell 20; the player is west of the table
    const centre = { x: 164, y: 164 };
    const grid = bigGrid([[10, 15, 15, 25]]);
    const feet = { x: 40, y: 164 };
    const stand = npcStandPoint({ playerSprite: feet, npcCentre: centre, maxOffset: 22 });
    const berth = [{ cx1: 17, cy1: 18, cx2: 24, cy2: 23 }];
    const sc = { cx: Math.floor(stand.x / STEP), cy: Math.floor(stand.y / STEP) };
    assert.equal(grid[sc.cy][sc.cx], 0, 'the line stand is on open floor');
    assert.ok(sc.cx >= 17 && sc.cx <= 24 && sc.cy >= 18 && sc.cy <= 23, 'and inside her berth');
    const base = { stand, feet, centre, radius: 32, grid, bounds: bigBounds, ...tiers(centre), berth };
    assert.equal(npcStandPointAllSides({ ...base, standLineClear: true }), null, 'a direct line: kept (open floor unchanged)');
    const r = npcStandPointAllSides({ ...base, standLineClear: false });
    assert.ok(r, 'no line: searched');
    const cx = Math.floor(r.x / STEP), cy = Math.floor(r.y / STEP);
    assert.ok(!(cx >= 17 && cx <= 24 && cy >= 18 && cy <= 23), 'outside the berth');
    assert.ok(Math.hypot(r.x - centre.x, r.y - centre.y) <= 30);
});

test('R1 m1: seated cells are neither candidates nor steps', () => {
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(8) });
    const seatedRows = (cx, cy) => cy >= 19;   // everything south of the table is a chair
    const r = npcStandPointAllSides({ stand, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10), seated: seatedRows });
    assert.equal(r, null, 'only seated cells are in reach');
});

// R2 m2 / m4: a counter (rows 22-24) west of col `gapCol` with a gap beyond it; she is at (164,164) in cell (20,20)
const counterCase = (gapCol, feet) => {
    const centre = { x: 164, y: 164 };
    const grid = bigGrid([[0, 22, gapCol - 1, 24]]);
    return npcStandPointAllSides({ stand: null, feet, centre, radius: 32, grid, bounds: bigBounds, ...tiers(centre) });
};
test('R2 m2: the cost bound ends a walk round a far gap, and a gap inside the bound is taken', () => {
    const far = { x: 164, y: 244 };   // 80px (10 cells) south of her: bound = max(60, 3*10+20) = 60
    assert.equal(counterCase(59, far), null, 'a gap about 80 cells of walking away: not taken');
    const r = counterCase(36, far);
    assert.ok(r, 'a gap within the bound: taken');
    assert.ok(r.y < 200, 'on her side of the counter');
});

test('R2 m4: the bound has a floor of 60 cells: a player close to her with a long counter between still gets a stand', () => {
    const close = { x: 164, y: 212 };   // 48px (6 cells): the plain formula gives 38 cells
    assert.ok(Math.hypot(close.x - 164, close.y - 164) / STEP * 3 + 20 < 40);
    assert.ok(counterCase(46, close), 'a walk of about 50 cells: inside the floor');
    assert.equal(counterCase(59, close), null, 'a walk of about 76 cells: past the floor');
    assert.equal(STAND_BOUND_FLOOR, 60);
});

test('R2 m1: a line stand on a seated cell that is open in the grid is searched, not kept', () => {
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(8) }, []);
    const sc = { cx: Math.floor(stand.x / STEP), cy: Math.floor(stand.y / STEP) };
    assert.equal(grid[sc.cy][sc.cx], 0);
    const base = { stand, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) };
    assert.equal(npcStandPointAllSides(base), null, 'open floor: kept');
    const seated = (cx, cy) => cx === sc.cx && cy === sc.cy;
    const r = npcStandPointAllSides({ ...base, seated });
    assert.ok(r, 'seated: searched');
    assert.ok(!(Math.floor(r.x / STEP) === sc.cx && Math.floor(r.y / STEP) === sc.cy), 'not the seated cell');
});

test('R2 m2: the start cell steers the search: a start west of the table leads west, east leads east', () => {
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(8) });   // feet north of the table
    const base = { stand, feet, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) };
    const west = npcStandPointAllSides({ ...base, start: { x: cellC(2), y: cellC(10) } });
    const east = npcStandPointAllSides({ ...base, start: { x: cellC(37), y: cellC(10) } });
    assert.ok(west && east);
    assert.ok(west.x < npc.x && east.x > npc.x, `west ${west.x}, east ${east.x}`);
});

test('R1 m7: a given start is used, a start in a blocked cell falls back to the nearest open cell', () => {
    const { grid, stand, feet } = setup({ x: cellC(20), y: cellC(8) });
    const r = npcStandPointAllSides({ stand, feet, start: { x: cellC(2), y: cellC(2) }, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) });
    assert.ok(r);
    const blockedStart = { x: cellC(20), y: cellC(15) };
    assert.equal(grid[15][20], 1);
    assert.ok(npcStandPointAllSides({ stand, feet, start: blockedStart, centre: npc, radius: 32, grid, bounds, inReach: reach(npc, 10) }));
});
