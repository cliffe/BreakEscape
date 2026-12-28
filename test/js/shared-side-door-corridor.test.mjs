// A side door in a shared wall column (11/16/21-wide sheets, utils/room-stacking.js) carves a corridor
// one tile wide, the door's own column. The two-tile corridor of a plain side door put its blocked
// guard row on the far room's first floor tile: in m04 a desk beside that tile closed the way into the
// control room, and a tap from the ops door stopped at x 382 (art1 m04 side walls fix, 27 Dec).
// Run with: node test/js/shared-side-door-corridor.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { installEasyStar } from './fixtures/world-grid-fixture.mjs';

globalThis.window = globalThis.window || {};
installEasyStar();
const { NPCPathfindingManager, carveSideDoorCorridor, sideDoorCorridorSpan } =
    await import('../../public/break_escape/js/systems/npc-pathfinding.js');

const STEP = 8;
const bounds = { minX: 0, minY: 0, cols: 80, rows: 60, step: STEP };
const openGrid = () => Array.from({ length: bounds.rows }, () => new Array(bounds.cols).fill(0));
const cx = x => Math.floor(x / STEP);
const cy = y => Math.floor(y / STEP);

// m04: ops (x 0..352, 11 tiles) and control (x 320..) share the column x 320..352; the door is at (336, 336)
const DOOR = { x: 336, y: 336 };

test('a shared door spans its own column only; a plain side door still spans two tiles', () => {
    assert.deepEqual(sideDoorCorridorSpan(DOOR.x, 'east', true), { spanLeft: 320, spanWidth: 32 });
    assert.deepEqual(sideDoorCorridorSpan(DOOR.x, 'west', true), { spanLeft: 320, spanWidth: 32 });
    assert.deepEqual(sideDoorCorridorSpan(304, 'east'), { spanLeft: 288, spanWidth: 64 });
    assert.deepEqual(sideDoorCorridorSpan(336, 'west'), { spanLeft: 288, spanWidth: 64 });
});

for (const direction of ['east', 'west']) {
    test(`shared ${direction} door: the guard rows stay in the door column, both floors stay open`, () => {
        const g = openGrid();
        const c = carveSideDoorCorridor(g, bounds, DOOR.x, DOOR.y, direction, true);
        assert.deepEqual(c, { cx1: cx(320), cy1: cy(320), cx2: cx(351), cy2: cy(351) });
        const guardRow = cy(344);
        assert.equal(g[guardRow][cx(320)], 1, 'guard row blocked in the door column');
        assert.equal(g[guardRow][cx(351)], 1);
        // The first floor tile of each room keeps its cells (control x 352..383, ops x 288..319)
        for (const x of [352, 360, 376, 383, 288, 300, 319]) {
            assert.equal(g[guardRow][cx(x)], 0, `x ${x} on the guard row stays open`);
            assert.equal(g[cy(320)][cx(x)], 0, `x ${x} on the top row stays open`);
        }
    });
}

test('the old two-tile corridor would have closed the control room tile beside the desk', () => {
    const g = openGrid();
    carveSideDoorCorridor(g, bounds, DOOR.x, DOOR.y, 'east');
    assert.equal(g[cy(344)][cx(376)], 1, 'unshared east door still blocks its far tile guard row');
});

function manager(corridors) {
    const iter = list => ({ iterate(fn) { list.forEach(fn); } });
    const scene = {
        time: { delayedCall() {} },
        physics: { world: { bounds: { x: 0, y: 0, width: 640, height: 480 },
            staticBodies: iter([]), bodies: iter([]) } },
    };
    const pm = new NPCPathfindingManager(scene);
    pm.openSideDoorCorridors.push(...corridors);
    return pm;
}

test('a rebuild re-carves a shared corridor one tile wide', () => {
    const pm = manager([{ worldX: DOOR.x, worldY: DOOR.y, direction: 'east', shared: true }]);
    pm.rebuildWorldGrid();
    const b = pm.worldGridBounds;
    const at = (x, y) => pm.worldGrid[Math.floor((y - b.minY) / b.step)][Math.floor((x - b.minX) / b.step)];
    assert.equal(at(336, 344), 1, 'door column guard row');
    assert.equal(at(368, 344), 0, 'control floor beside the door stays open');
    assert.equal(at(368, 320), 0);
});

test('markSideDoorCorridor passes shared on to the live carve', () => {
    const pm = manager([]);
    pm.rebuildWorldGrid();
    pm.markSideDoorCorridor(DOOR.x, DOOR.y, 'east', true);
    const b = pm.worldGridBounds;
    const at = (x, y) => pm.worldGrid[Math.floor((y - b.minY) / b.step)][Math.floor((x - b.minX) / b.step)];
    assert.equal(at(336, 344), 1);
    assert.equal(at(368, 344), 0);
    assert.equal(pm.openSideDoorCorridors[0].shared, true);
});

test('a shut shared gate lists the door column cells only', () => {
    const pm = manager([]);
    pm.rebuildWorldGrid();
    const b = pm.worldGridBounds;
    const cells = pm._gateOpeningCells({ side: true, x: DOOR.x, y: DOOR.y, direction: 'east', shared: true });
    const xs = cells.map(c => b.minX + c.cx * b.step);
    assert.ok(cells.length > 0);
    assert.equal(Math.min(...xs), 320);
    assert.equal(Math.max(...xs), 344);
    const plain = pm._gateOpeningCells({ side: true, x: DOOR.x, y: DOOR.y, direction: 'east' });
    assert.equal(Math.max(...plain.map(c => b.minX + c.cx * b.step)), 376, 'a plain gate keeps two tiles');
});
