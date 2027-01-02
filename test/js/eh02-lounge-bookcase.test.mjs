// Innsmouth guest lounge: the glass-fronted bookcase has a collision rectangle on the room map,
// stands clear of the east door, and leaves every door, home and use place reachable. The grid is
// the game's own buildWorldGrid over the room's walls, tables and collision rectangles.
// Run: node test/js/eh02-lounge-bookcase.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { installEasyStar } from './fixtures/world-grid-fixture.mjs';
import { renderScenario } from './helpers/mapping-sim.mjs';

globalThis.window = globalThis.window || {};
installEasyStar();
const { NPCPathfindingManager, carveSideDoorCorridor } =
    await import('../../public/break_escape/js/systems/npc-pathfinding.js');
const { legacyTableBox } = await import('../../public/break_escape/js/systems/desk-footprints.js');
const { approachTarget } = await import('../../public/break_escape/js/systems/npc-needs.js');

const assets = new URL('../../public/break_escape/assets', import.meta.url).pathname;
const TILE = 32, STEP = 8, W = 640, H = 320;
const map = JSON.parse(fs.readFileSync(`${assets}/rooms/room_eh02_lounge.json`, 'utf8'));
const { scenario, error } = renderScenario('eh02_low_season');
assert.ok(scenario, error);
const room = scenario.rooms.lounge;

const pngSize = name => {
    const head = fs.readFileSync(`${assets}/objects/${name}.png`).subarray(16, 24);
    return { width: head.readUInt32BE(0), height: head.readUInt32BE(4) };
};
const box = o => ({ x: Math.round(o.position.x * TILE), y: Math.round(o.position.y * TILE),
    ...pngSize(o.sprite || o.type) });
const bookcase = room.objects.find(o => o.id === 'lounge_bookcase');
const rects = map.layers.find(l => l.name === 'Object Layer 1').objects.filter(o => o.name === 'collision');

/** The lounge's walk grid, in room pixels, with both side doors open. */
function grid(collision = rects) {
    const body = (left, top, right, bottom) => ({ left, top, right, bottom, enable: true, immovable: true });
    const walls = [body(0, 24, W, 32), body(0, 56, W, 64), body(0, 312, W, H),
        // side walls, cut at the door tile (y 64..96)
        body(24, 64 + TILE, 32, H), body(608, 64 + TILE, 616, H), body(24, 0, 32, 64), body(608, 0, 616, 64)];
    const names = new Map();
    for (const set of map.tilesets) for (const t of set.tiles || []) {
        if (t.image) names.set(set.firstgid + t.id, t.image);
    }
    const tables = map.layers.find(l => l.name === 'tables').objects.map(o => {
        assert.ok(names.get(o.gid & 0x1FFFFFFF), `table gid ${o.gid} has a picture`);
        const b = legacyTableBox({ width: o.width, height: o.height });
        const x = o.x + b.x, y = o.y - o.height + b.y;
        return body(x, y, x + b.w, y + b.h);
    });
    const solid = collision.map(r => body(r.x, r.y, r.x + r.width, r.y + r.height));
    const iterate = list => ({ iterate: fn => list.forEach(fn) });
    const pm = new NPCPathfindingManager({ time: { delayedCall() {} }, physics: { world: {
        bounds: { x: -64, y: 0, width: W + 128, height: H },
        staticBodies: iterate(solid), bodies: iterate([...walls, ...tables]) } } });
    const built = pm.buildWorldGrid();
    for (const [worldX, direction] of [[16, 'west'], [W - 16, 'east']]) {
        carveSideDoorCorridor(built.grid, built.bounds, worldX, 80, direction);
    }
    return built;
}

const cellOf = ({ bounds }, p) => [Math.floor((p.x - bounds.minX) / STEP), Math.floor((p.y - bounds.minY) / STEP)];

/** Free cells reachable from `from` (8 ways, no corner cutting, as the game's EasyStar). */
function reach(g, from) {
    const free = (x, y) => g.grid[y]?.[x] === 0;
    const start = cellOf(g, from);
    assert.ok(free(...start), 'the start cell is free');
    const seen = new Set([start.join()]);
    const queue = [start];
    for (const [x, y] of queue) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
            if (seen.has(key) || !free(nx, ny) || (dx && dy && !(free(x + dx, y) && free(x, y + dy)))) continue;
            seen.add(key);
            queue.push([nx, ny]);
        }
    }
    return seen;
}

/** Is there a reachable cell whose centre is within `radius` px of the point? */
const reachable = (g, seen, p, radius) => [...seen].some(key => {
    const [x, y] = key.split(',').map(Number);
    return Math.hypot(g.bounds.minX + x * STEP + 4 - p.x, g.bounds.minY + y * STEP + 4 - p.y) <= radius;
});

const doors = { west: { x: 44, y: 80 }, east: { x: W - 44, y: 80 } };

/** Every home and use place in the lounge, in room pixels. */
function places() {
    const out = [];
    for (const npc of room.npcs) {
        if (npc.position && Number.isFinite(npc.position.x)) {
            out.push([`${npc.id} home`, { x: npc.position.x * TILE, y: npc.position.y * TILE }]);
        }
    }
    for (const o of room.objects) {
        if (!o.affordance?.satisfies || !o.position || !Number.isFinite(o.position.x)) continue;
        const b = box(o);
        const uf = o.affordance.useFrom || { dx: 0, dy: 1 };
        const rect = { left: b.x, right: b.x + b.width, top: b.y, bottom: b.y + b.height };
        const first = approachTarget(o, rect, o.position.elevation || 0)
            || { x: b.x + uf.dx * TILE, y: b.y + uf.dy * TILE };
        out.push([o.id, first]);
        if (o.affordance.capacity > 1) out.push([`${o.id} (second)`, { x: first.x + TILE, y: first.y }]);
    }
    return out;
}

test('the bookcase has a collision rectangle over its picture', () => {
    const b = box(bookcase);
    const covers = rects.some(r => r.x <= b.x + 4 && r.x + r.width >= b.x + b.width - 4 &&
        r.y <= b.y && r.y + r.height >= b.y + b.height - 4);
    assert.ok(covers, `a collision rectangle covers the bookcase at ${JSON.stringify(b)}`);
});

test('doors, homes, use places and the bookcase front are all reachable', () => {
    const g = grid();
    const bare = grid([]);
    const seen = reach(g, doors.west);
    const before = reach(bare, doors.west);
    assert.ok(reachable(g, seen, doors.east, 8), 'east door from west door');
    assert.ok(places().length > 6, 'the lounge places were found');
    // A sitting place is on furniture; 24 px is the room's own slack without the rectangle.
    for (const [name, p] of places()) {
        if (reachable(bare, before, p, 24)) assert.ok(reachable(g, seen, p, 24), `${name} is cut off`);
        else assert.fail(`${name} is unreachable even without the rectangle`);
    }
    const b = box(bookcase);
    assert.ok(reachable(g, seen, { x: b.x + b.width / 2, y: b.y + b.height + 12 }, 12), 'in front of the bookcase');
});

test('the bookcase leaves the east doorway open', () => {
    const b = box(bookcase);
    assert.ok(W - TILE - (b.x + b.width) >= TILE, 'a tile of floor between the bookcase and the door');
    // The old spot (x 17.2) shut the east door once the bookcase was solid.
    const old = grid([{ x: 552, y: 64, width: 39, height: 48 }]);
    assert.ok(!reachable(old, reach(old, doors.west), doors.east, 8), 'old spot blocks the door');
});
