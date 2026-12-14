// Shared doorway (R4 plan, 5.x): an 11-wide room's east door and its 10-wide east neighbour's west door
// sit at one x. door-gates _doorway must give both one key and one centre (cx = x), with no stubs between
// the real doors.js placement and the real DoorGates. Also: npc-pathfinding _avoidRoomRings leaves the
// shared column passable. Run with: node test/js/door-gates-shared-door.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = globalThis.Phaser || mk();
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const rooms = await import(join(js, 'core/rooms.js'));
const doors = await import(join(js, 'systems/doors.js'));
const { DoorGates } = await import(join(js, 'systems/door-gates.js'));
console.log = () => {}; console.error = () => {}; console.warn = () => {};

const instance = { cache: { tilemap: { get: (t) => ({ json: { width: Number(/^w(\d+)/.exec(t)[1]), height: 10 } }) } } };
function layout(spec) {
    const sc = { startRoom: Object.keys(spec)[0], rooms: {} };
    for (const [id, [w, connections]] of Object.entries(spec)) sc.rooms[id] = { type: `w${w}`, connections };
    window.gameScenario = sc;
    const positions = rooms.calculateRoomPositions(instance);
    return { sc, positions, dims: window.roomDimensions };
}
const doorTo = (L, id, to) => doors.calculateDoorPositionsForRoom(id, L.positions[id], L.dims[id],
    L.sc.rooms[id].connections || {}, L.positions, L.dims, L.sc).find(d => d.connectedRoom === to);
const spriteFor = (roomId, d, shared) => ({
    x: d.x, y: d.y, active: true, body: { enable: true },
    doorProperties: { roomId, connectedRoom: d.connectedRoom, direction: d.direction, isSideDoor: true,
        worldX: d.x, worldY: d.y, open: false, ...(shared ? { shared: true } : {}) }
});

test('a shared 11|10 doorway: both sprites make one key, one centre at x, one group', () => {
    const L = layout({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] });
    const da = doorTo(L, 'a', 'b'), db = doorTo(L, 'b', 'a');
    assert.equal(da.x, db.x, 'the real door placement gives one x');
    assert.equal(da.y, db.y);
    const gates = new DoorGates();
    window.player = { x: 0, y: 0 };
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit() {} };
    window.npcManager = { npcs: new Map() };
    const sa = spriteFor('a', da, true), sb = spriteFor('b', db, true);
    const wa = gates._doorway(sa.doorProperties, sa), wb = gates._doorway(sb.doorProperties, sb);
    assert.equal(wa.key, wb.key);
    assert.equal(wa.cx, da.x);
    assert.equal(wb.cx, db.x);
    assert.equal(gates.register(sa, { openFor: ['guard'], openRadius: 56, holdMs: 2500 }), true);
    assert.equal(gates.register(sb, null), true);
    assert.equal(gates.groups.size, 1, 'one group');
    const g = [...gates.groups.values()][0];
    assert.equal(g.cx, da.x);
    assert.equal(gates.groupAtPosition(da.x, da.y, 'east'), g);
    assert.equal(gates.groupAtPosition(db.x, db.y, 'west'), g);
});

test('an unshared 10+10 doorway still groups at the wall boundary', () => {
    const L = layout({ a: [10, { east: 'b' }], b: [10, { west: 'a' }] });
    const da = doorTo(L, 'a', 'b'), db = doorTo(L, 'b', 'a');
    const gates = new DoorGates();
    const sa = spriteFor('a', da, false), sb = spriteFor('b', db, false);
    const wa = gates._doorway(sa.doorProperties, sa), wb = gates._doorway(sb.doorProperties, sb);
    assert.equal(wa.key, wb.key);
    assert.equal(wa.cx, 320);
    assert.equal(wb.cx, 320);
});

// ---- _avoidRoomRings ----
const pfSrc = readFileSync(join(js, 'systems/npc-pathfinding.js'), 'utf8')
    .replace("'../utils/constants.js'", `'${dataUrl('export const TILE_SIZE = 32, PATHFINDING_STEP = 8;')}'`)
    .replace("'./path-doorways.js'", `'${dataUrl(readFileSync(join(js, 'systems/path-doorways.js'), 'utf8'))}'`)
    .replace("'./path-avoid.js'", `'${dataUrl(readFileSync(join(js, 'systems/path-avoid.js'), 'utf8'))}'`);
const { NPCPathfindingManager } = await import(dataUrl(pfSrc));

test('_avoidRoomRings: an NPC in the shared doorway skips both rooms; the doorway cell is outside any ring', () => {
    const L = layout({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] });
    window.rooms = {
        a: { position: L.positions.a, map: { widthInPixels: 352, heightInPixels: 320 } },
        b: { position: L.positions.b, map: { widthInPixels: 320, heightInPixels: 320 } }
    };
    const da = doorTo(L, 'a', 'b');
    const bounds = { minX: 0, minY: 0, cols: 100, rows: 60, step: 8 };
    const run = (x, y, ids) => {
        const pts = [];
        const self = { worldGridBounds: bounds, worldPathfinder: { avoidAdditionalPoint: (cx, cy) => pts.push([cx, cy]) } };
        const out = NPCPathfindingManager.prototype._avoidRoomRings.call(self, ids, x, y);
        return { out, pts };
    };
    // standing in the doorway (x in the shared column, on both floors): neither ring is applied
    const inDoor = run(da.x, da.y, ['a', 'b']);
    assert.equal(inDoor.out.length, 0, 'in the shared column the NPC is on both floors');
    // standing well inside a: a's ring is skipped, b's ring is applied and never covers the doorway cell
    const inA = run(100, 200, ['a', 'b']);
    assert.ok(inA.out.length > 0, 'b is avoided');
    const doorCell = [Math.floor(da.x / 8), Math.floor(da.y / 8)];
    assert.ok(!inA.pts.some(([cx, cy]) => cx === doorCell[0] && cy === doorCell[1]), 'the doorway cell is not in the ring');
    // avoiding a while inside b: a's ring (full 352 floor) stays off the doorway cell too
    const inB = run(500, 200, ['a', 'b']);
    assert.ok(inB.out.length > 0);
    assert.ok(!inB.pts.some(([cx, cy]) => cx === doorCell[0] && cy === doorCell[1]), 'the doorway cell is not in a\'s ring');
});
