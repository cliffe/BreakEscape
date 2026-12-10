// The carves a door opening makes on the live world grid (markDoorWalkable, markSideDoorCorridor, the
// shut-gate pass carve) must equal what the next rebuildWorldGrid leaves open (R1 m2). The scene here
// has real wall geometry: the 8 px strip at the south edge of each wall tile in rows 0 and 1, the door
// body strip at y 56..64, and the E/W door's wall columns and guard bars. A carve that opens more than a
// rebuild (the old two-tile N/S carve, the E/W tile carve, the two-tile gate carve) makes these fail.
// Run with: node test/js/npc-door-carve-vs-rebuild.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
globalThis.EasyStar = { js: class { setGrid() {} setAcceptableTiles() {} enableDiagonals() {} disableCornerCutting() {} } };
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');

const T = 32;
const box = (list, cx, cy, w, h) => {
    const b = { enable: true, immovable: true, left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2 };
    list.push(b);
    return b;
};
const sceneOf = (statics, dyn, bounds) => ({
    time: { delayedCall() {} },
    physics: { world: { bounds, staticBodies: { iterate: f => statics.forEach(f) }, bodies: { iterate: f => dyn.forEach(f) } } },
});
const diff = (a, b) => {
    const out = [];
    for (let y = 0; y < a.length; y++) for (let x = 0; x < a[0].length; x++) if (a[y][x] !== b[y][x]) out.push(`(${x},${y}) ${a[y][x]}/${b[y][x]}`);
    return out;
};

// Room A at (ax, ay), `w` tiles wide, with N doors at the tile columns `doors`. Rows 0 and 1 of the north wall
// hold a strip each (8 px, at the south edge of the tile), except in the door columns; the far room's bottom
// row lies on row 1. Door bodies are 32 x 8 at y 56..64 of the door sprite.
function northWall({ ax = 0, ay = 0, w = 10, doors = [4], minX = -200, minY = -200 }) {
    const statics = [], dyn = [];
    for (let tx = 0; tx < w; tx++) {
        if (doors.includes(tx)) continue;
        for (const ty of [0, 1]) box(statics, ax + tx * T + T / 2, ay + ty * T + T - 4, T, 8);
    }
    const bodies = doors.map(k => box(dyn, ax + k * T + T / 2, ay + 2 * T - 4, T, 8));
    const pm = new NPCPathfindingManager(sceneOf(statics, dyn, { x: minX, y: minY, width: 2000, height: 2000 }));
    pm.roomBounds.set('A', { x: 2, y: 2, width: 6, height: 6, mapWidth: w, mapHeight: 10, worldX: ax, worldY: ay });
    pm.rebuildWorldGrid();   // doors shut
    return { pm, bodies, ax, ay, doors };
}

for (const cfg of [
    { name: 'a door at tile 1', doors: [1], w: 10 },
    { name: 'a door at tile W-2', doors: [8], w: 10 },
    { name: 'three doors on a 15-wide wall, room well off the origin', doors: [1, 7, 13], w: 15, ax: -960, ay: -800, minX: -2000, minY: -2000 },
]) {
    test(`N/S door carve equals the rebuild: ${cfg.name}`, () => {
        const { pm, bodies, ax, ay, doors } = northWall(cfg);
        for (const b of bodies) b.enable = false;
        for (const k of doors) pm.markDoorWalkable('A', ax + k * T + T / 2, ay + T, 'north');
        const carved = pm.worldGrid.map(r => r.slice());
        pm.rebuildWorldGrid();
        assert.deepEqual(diff(carved, pm.worldGrid), [], 'carved grid == rebuilt grid');
    });
}

test('shut N/S gate pass carve equals the rebuild with the door open (and leaves the wall tile beside it blocked)', () => {
    const { pm, bodies, ax, ay } = northWall({ doors: [4] });
    window.doorGates = { shutGatesFor: () => [{ roomId: 'A', connectedRoom: 'B', direction: 'north', side: false, x: ax + 4 * T + T / 2, y: ay + T }] };
    const shut = pm.worldGrid.map(r => r.slice());
    const saved = pm._carveGatesForPass('clerk', []);
    const carved = pm.worldGrid.map(r => r.slice());
    assert.ok(saved.length > 0);
    for (const { cx, cy, prev } of saved) pm.worldGrid[cy][cx] = prev;
    assert.deepEqual(diff(pm.worldGrid, shut), [], 'the carve is restorable');
    bodies[0].enable = false;
    pm.rebuildWorldGrid();
    assert.deepEqual(diff(carved, pm.worldGrid), [], 'gate carve == rebuild with the door open');
    delete window.doorGates;
});

test('E/W door: opening it (corridor, then markDoorWalkable for both rooms) equals the rebuild, guard rows blocked', () => {
    const W = 10, H = 10, doorRow = 2;
    const statics = [], dyn = [];
    // room A's east column (west-edge strip per tile) and room C's west column, except at the door tile
    for (let ty = 0; ty < H; ty++) if (ty !== doorRow) { box(statics, (W - 1) * T + 4, ty * T + T / 2, 8, T); box(statics, W * T + T - 4, ty * T + T / 2, 8, T); }
    const doorX = W * T - T / 2, doorY = 2.5 * T;
    box(statics, doorX, doorY - T / 2, T, 8); box(statics, doorX, doorY + T / 2, T, 8);                 // A guard bars
    box(statics, W * T + T / 2, doorY - T / 2, T, 8); box(statics, W * T + T / 2, doorY + T / 2, T, 8); // C guard bars
    const door = box(dyn, doorX, doorY, T, T);
    const pm = new NPCPathfindingManager(sceneOf(statics, dyn, { x: -200, y: -200, width: 1000, height: 800 }));
    pm.roomBounds.set('A', { x: 2, y: 2, width: 6, height: 6, mapWidth: W, mapHeight: H, worldX: 0, worldY: 0 });
    pm.roomBounds.set('C', { x: 2, y: 2, width: 6, height: 6, mapWidth: W, mapHeight: H, worldX: W * T, worldY: 0 });
    pm.rebuildWorldGrid();
    door.enable = false;
    // the order openDoor uses: corridor, then both rooms
    pm.markSideDoorCorridor(doorX, doorY, 'east');
    pm.markDoorWalkable('A', doorX, doorY, 'east');
    pm.markDoorWalkable('C', doorX, doorY, 'west');
    const carved = pm.worldGrid.map(r => r.slice());
    pm.rebuildWorldGrid();
    assert.deepEqual(diff(carved, pm.worldGrid), [], 'carved grid == rebuilt grid');
});

test('an 8-aligned grid origin is assumed: the world bounds are -2000 or roomX - 200 with roomX a multiple of 160', () => {
    // documents the carve/rebuild equality's one precondition (nsDoorOpeningRange); see its doc comment
    for (const roomX of [0, 160, 320, 3200]) assert.ok((roomX - 200) % 8 === 0);
    assert.ok(-2000 % 8 === 0);
});
