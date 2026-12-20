// "Prefer to route around" objects for click-to-move (systems/path-avoid.js).
// Run with: node --test test/js/path-avoid.test.mjs
//
// The path-choice tests use a small Dijkstra with EasyStar 0.4.4's cost rules
// (entering a cell costs its point cost, x1.4 on a diagonal, no corner
// cutting), since EasyStar itself is loaded from a CDN in the browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'path-avoid-'));
writeFileSync(join(dir, 'pa.mjs'), readFileSync(join(js, 'systems/path-avoid.js'), 'utf8'));
const { AVOID_CELL_COST, prefersAvoid, avoidFootprint, collectAvoidRects, avoidCells, crossesAvoidRect, roomFloorRect, floorRingCells, cellInBoxes, cellsOutsideBoxes }
    = await import(pathToFileURL(join(dir, 'pa.mjs')).href);

const STEP = 8;

// A body-less sprite (vending machine on the items layer), 42x60 at (x, y), origin 0,0.
const vending = (x, y, extra = {}) => ({
    x, y, width: 42, height: 60, active: true, visible: true,
    scenarioData: { type: 'vending_machine', preferAvoid: true }, ...extra,
    getBounds() { return { x: this.x, y: this.y, width: 42, height: 60 }; },
});

function openGrid(cols, rows) {
    return Array.from({ length: rows }, () => new Array(cols).fill(0));
}

// Dijkstra on the grid with EasyStar's cost model. Returns the cell path. `avoid` (a Set of
// "x,y") models avoidAdditionalPoint as EasyStar 0.4.4 applies it: only to the cell being
// entered; the no-corner-cutting test reads the grid alone (isTileWalkable).
function route(grid, costs, sx, sy, ex, ey, avoid = null) {
    const rows = grid.length, cols = grid[0].length;
    const key = (x, y) => y * cols + x;
    const dist = new Map([[key(sx, sy), 0]]);
    const prev = new Map();
    const open = [[0, sx, sy]];
    const free = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && grid[y][x] === 0;
    const cost = (x, y) => costs.get(key(x, y)) ?? 1;
    while (open.length) {
        open.sort((a, b) => a[0] - b[0]);
        const [d, x, y] = open.shift();
        if (d > dist.get(key(x, y))) continue;
        if (x === ex && y === ey) break;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = x + dx, ny = y + dy;
            if (!free(nx, ny)) continue;
            if (avoid && avoid.has(`${nx},${ny}`)) continue; // avoid points: entered cell only
            if (dx && dy && (!free(x + dx, y) || !free(x, y + dy))) continue; // no corner cutting
            const nd = d + (dx && dy ? 1.4 : 1) * cost(nx, ny);
            if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
                dist.set(key(nx, ny), nd);
                prev.set(key(nx, ny), [x, y]);
                open.push([nd, nx, ny]);
            }
        }
    }
    if (!dist.has(key(ex, ey))) return null;
    const path = [[ex, ey]];
    while (path[0][0] !== sx || path[0][1] !== sy) path.unshift(prev.get(key(...path[0])));
    return path;
}

function costsFor(sprites, grid) {
    const bounds = { minX: 0, minY: 0, cols: grid[0].length, rows: grid.length, step: STEP };
    const cells = avoidCells(collectAvoidRects(sprites), bounds, grid);
    return { cells, costs: new Map(cells.map(c => [c.cy * bounds.cols + c.cx, AVOID_CELL_COST])) };
}

const through = (path, cells) => path.some(([x, y]) => cells.some(c => c.cx === x && c.cy === y));

test('which objects are avoided', () => {
    assert.equal(prefersAvoid(vending(0, 0)), true);
    assert.equal(prefersAvoid({ scenarioData: { type: 'notes' } }), false);
    assert.equal(prefersAvoid({ hasWheels: true }), false, 'wheeled props are pushed, not avoided');
    assert.equal(prefersAvoid({ hasWheels: true, scenarioData: { preferAvoid: true } }), true, 'an explicit preferAvoid opts in');
    // Default rules by sprite name
    const prop = (key, h = 60, extra = {}) => ({ active: true, visible: true, texture: { key }, displayHeight: h, ...extra });
    assert.equal(prefersAvoid(prop('vending_machine')), true, 'vending machine by name');
    assert.equal(prefersAvoid(prop('filing_cabinet_steel2')), true, 'frame digits stripped');
    assert.equal(prefersAvoid(prop('water_cooler')), true);
    assert.equal(prefersAvoid(prop('mini_fridge', 30)), false, 'short props are walked past');
    assert.equal(prefersAvoid(prop('plant-large11-top-ani', 80)), false, 'plants are walked through');
    assert.equal(prefersAvoid(prop('server_rack', 80, { hasWheels: true })), false, 'wheels win');
    assert.equal(prefersAvoid(prop('key_cabinet', 60, { elevation: 20 })), false, 'wall-hung props are skipped');
    assert.equal(prefersAvoid(prop('desk_office', 60)), false, 'unlisted props are not avoided');
    assert.equal(prefersAvoid(prop('hq_server_sign', 45)), false, 'server signs are not servers');
    assert.equal(prefersAvoid(prop('pin-cracker-large', 45)), false, '"rack" inside "cracker" does not count');
    assert.equal(prefersAvoid(prop('student_lockers1', 62)), true);
    assert.equal(prefersAvoid(prop('vending_machine', 60, { scenarioData: { preferAvoid: false } })), false, 'scenario false wins');
    assert.equal(prefersAvoid(vending(0, 0, { visible: false })), false, 'hidden or taken objects are ignored');
});

test('footprints: bottom third of a body-less sprite, a dynamic body as is, solid bodies skipped', () => {
    assert.deepEqual(avoidFootprint(vending(100, 40)), { left: 100, top: 80, right: 142, bottom: 100 });
    const chair = { hasWheels: true, body: { enable: true, immovable: false, physicsType: 0, left: 10, top: 20, right: 28, bottom: 28 } };
    assert.deepEqual(avoidFootprint(chair), { left: 10, top: 20, right: 28, bottom: 28 });
    const table = { body: { enable: true, immovable: true, left: 0, top: 0, right: 10, bottom: 10 } };
    assert.equal(avoidFootprint(table), null);
});

test('avoided cells are padded like solid bodies and only cover walkable cells', () => {
    const grid = openGrid(40, 30);
    grid[10][12] = 1; // a wall cell under the footprint stays a wall, not a cost
    const { cells } = costsFor([vending(100, 40)], grid);
    const xs = cells.map(c => c.cx), ys = cells.map(c => c.cy);
    assert.equal(Math.min(...xs), 11); // floor(100/8) - 1
    assert.equal(Math.max(...xs), 18); // floor(141/8) + 1
    assert.equal(Math.min(...ys), 9);  // floor(78/8)
    assert.equal(Math.max(...ys), 12); // floor(101/8)
    assert.ok(!cells.some(c => c.cx === 12 && c.cy === 10));
});

test('open room: the path goes round the vending machine', () => {
    const grid = openGrid(40, 30);
    const { cells, costs } = costsFor([vending(140, 60)], grid); // footprint x 140-182, y 100-120
    const plain = route(grid, new Map(), 20, 2, 20, 26);
    assert.ok(through(plain, cells), 'without the setting the straight path crosses it');
    const path = route(grid, costs, 20, 2, 20, 26);
    assert.ok(path, 'a path exists');
    assert.ok(!through(path, cells), 'with preferAvoid it routes round');
    assert.ok(path.length - plain.length < 12, 'by a short detour');
});

test('only way through: the path still walks through it', () => {
    // A wall across the room with one gap, and the machine standing in the gap.
    const grid = openGrid(40, 30);
    for (let x = 0; x < 40; x++) if (x < 17 || x > 23) { grid[13][x] = 1; grid[14][x] = 1; }
    const { cells, costs } = costsFor([vending(140, 60)], grid);
    const path = route(grid, costs, 5, 2, 5, 26);
    assert.ok(path, 'still reachable');
    assert.ok(through(path, cells), 'goes through the machine');
});

test('a detour far longer than the crossing cost walks through instead', () => {
    // Wall across a long room; the machine fills the near gap, the other gap is far away.
    const grid = openGrid(200, 30);
    for (let x = 0; x < 200; x++) if ((x < 17 || x > 23) && x < 190) { grid[13][x] = 1; grid[14][x] = 1; }
    const { cells, costs } = costsFor([vending(140, 60)], grid);
    const path = route(grid, costs, 20, 2, 20, 26);
    assert.ok(through(path, cells), 'a 170-cell detour is not a clean path');
});

test('straight-line shortcuts refuse to cross an avoided object', () => {
    const rects = [{ left: 140, top: 100, right: 182, bottom: 120 }];
    assert.equal(crossesAvoidRect(160, 40, 160, 200, rects), true);
    assert.equal(crossesAvoidRect(100, 40, 100, 200, rects), false, 'clear to one side');
    assert.equal(crossesAvoidRect(160, 40, 160, 110, rects), false, 'walking up to it (end inside)');
    assert.equal(crossesAvoidRect(160, 110, 160, 200, rects), false, 'already in it (start inside)');
    assert.equal(crossesAvoidRect(160, 40, 160, 200, rects, { via: [{ x: 160, y: 112 }] }), false,
        'the raw route goes through anyway');
    assert.equal(crossesAvoidRect(160, 40, 160, 200, rects, { via: [{ x: 160, y: 92 }] }), true,
        'a route cell skirting the edge is not through it');
});

test('startAway: a start pressed against a body ignores it only when the line moves away or along', () => {
    // Her body 18x10, feet 5px off the edge (the player is 18x10 too)
    const body = [{ left: 160, top: 160, right: 178, bottom: 170 }];
    const opt = { startAway: true };
    const cases = [
        // [start, end heading INTO her (must cross), end heading AWAY (must not)]
        ['north', [169, 155], [169, 200], [169, 100]],
        ['south', [169, 175], [169, 120], [169, 230]],
        ['east', [183, 165], [130, 165], [240, 165]],
        ['west', [155, 165], [210, 165], [100, 165]],
    ];
    for (const [side, [sx, sy], [ix, iy], [ax, ay]] of cases) {
        assert.equal(crossesAvoidRect(sx, sy, ix, iy, body, opt), true, `${side}: heading in crosses`);
        assert.equal(crossesAvoidRect(sx, sy, ax, ay, body, opt), false, `${side}: heading away is exempt`);
        // without the option the old exemption holds only for the 6px cases (N, S), as before
    }
    assert.equal(crossesAvoidRect(169, 155, 169, 200, body), false, 'default: N start still exempt (carts, desks)');
    assert.equal(crossesAvoidRect(169, 175, 169, 120, body), false, 'default: S start still exempt');
    // along her edge from north: exempt (the normal is perpendicular to the line)
    assert.equal(crossesAvoidRect(169, 155, 260, 155, body, opt), false, 'sliding along her north edge');
    // a start inside the rect (overlap) never counts
    assert.equal(crossesAvoidRect(169, 165, 169, 230, body, opt), false, 'start inside the rect');
});

// ── room leash rings (OFFICE_LIFE_PLAN 7.2, slice 2a; review m1) ─────────────

// Three 4x4-tile rooms in a row on an open grid (no walls, the worst case): the middle room's
// inner floor ring must stop every path from the west room to the east room.
const ringBounds = { minX: 0, minY: 0, cols: 48, rows: 16, step: STEP };
const middle = roomFloorRect({ position: { x: 128, y: 0 }, map: { widthInPixels: 128, heightInPixels: 128 } });
const keys = cells => new Set(cells.map(c => `${c.cx},${c.cy}`));

test('a full inner ring round the middle room leaves no path across it', () => {
    const grid = openGrid(48, 16);
    const ring = keys(floorRingCells(middle, ringBounds));
    // The wall rows above the floor are open in this model: the route goes round over them
    const over = route(grid, new Map(), 2, 10, 45, 10, ring);
    assert.ok(over, 'a route over the top rows exists');
    assert.ok(over.every(([x, y]) => !(x >= 16 && x <= 31 && y >= 8)), 'never on the middle floor');
    // Close the top: rows 0..7 blocked across the middle room's span (its wall rows)
    for (let y = 0; y < 8; y++) for (let x = 16; x <= 31; x++) grid[y][x] = 1;
    assert.equal(route(grid, new Map(), 2, 10, 45, 10, ring), null);
    assert.ok(route(grid, new Map(), 2, 10, 45, 10), 'and without the ring the short way is open');
});

test('a ring without its corner cells leaks diagonally (the model matches EasyStar)', () => {
    const grid = openGrid(48, 16);
    for (let y = 0; y < 8; y++) for (let x = 16; x <= 31; x++) grid[y][x] = 1;
    const cornerless = floorRingCells(middle, ringBounds)
        .filter(c => !((c.cx === 16 || c.cx === 31) && (c.cy === 8 || c.cy === 15)));
    // From outside the bottom-left corner: onto the missing corner cell, then diagonally inside
    const into = route(grid, new Map(), 15, 15, 17, 14, keys(cornerless));
    assert.ok(into, 'cornerless ring is crossed at a corner');
    assert.equal(route(grid, new Map(), 15, 15, 17, 14, keys(floorRingCells(middle, ringBounds))), null);
});

// Far tap past a standing NPC: a start cell inside her berth has every neighbour avoided.
test('cellInBoxes is inclusive on every edge and false with no boxes', () => {
    const boxes = [{ cx1: 264, cy1: 264, cx2: 271, cy2: 267 }];
    assert.equal(cellInBoxes(264, 264, boxes), true);
    assert.equal(cellInBoxes(271, 267, boxes), true);
    assert.equal(cellInBoxes(272, 265, boxes), false);
    assert.equal(cellInBoxes(270, 263, boxes), false);
    assert.equal(cellInBoxes(270, 265, []), false);
    assert.equal(cellInBoxes(270, 265, null), false);
});

test('cellsOutsideBoxes lists open cells outside every box, nearest first', () => {
    const boxes = [{ cx1: 264, cy1: 264, cx2: 271, cy2: 267 }];
    const open = (cx, cy) => cx >= 0 && cy >= 0 && cx < 400 && cy < 400;
    const cells = cellsOutsideBoxes(270, 265, boxes, open);
    assert.ok(cells.length > 0);
    assert.ok(cells.every(c => !cellInBoxes(c.cx, c.cy, boxes)), 'none inside the berth');
    assert.equal((cells[0].cx - 270) ** 2 + (cells[0].cy - 265) ** 2, 4, 'the nearest exits are two cells away (east or north of the berth)');
    const d = c => (c.cx - 270) ** 2 + (c.cy - 265) ** 2;
    for (let i = 1; i < cells.length; i++) assert.ok(d(cells[i - 1]) <= d(cells[i]), 'sorted by distance');
});

test('cellsOutsideBoxes skips blocked cells and gives nothing when the radius is all berth or wall', () => {
    const boxes = [{ cx1: 0, cy1: 0, cx2: 20, cy2: 20 }];
    assert.deepEqual(cellsOutsideBoxes(10, 10, boxes, () => true, 3), []);
    const wallEast = (cx) => cx < 272;
    const cells = cellsOutsideBoxes(270, 265, [{ cx1: 264, cy1: 264, cx2: 271, cy2: 267 }], wallEast);
    assert.ok(cells.every(c => c.cx < 272), 'a blocked east side leaves only the other exits');
    assert.ok(cells.length > 0);
});
