// Shared wall column ownership (R4 plan, section 4, slice S3a). Rooms on 11/16/21 tile wide sheets share their
// last wall column with the room to their east, and the east room owns it. Covers utils/room-stacking.js
// ownsPoint, the real core/rooms.js updatePlayerRoom (via window.roomOwnsPoint), interaction-walls roomIdAtFeet,
// the npc-needs roomAt rule and lighting.js fillAreas. 10/15/20 wide rooms must answer exactly as before.
// fillAreas follows ownsPoint except when the east room is strictly north: there the south (west) room keeps the
// column, and the east room's tiles in it are hidden by seamHideRows.
// Run with: node test/js/room-ownership.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const T = 32;
const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Scenes: { Events: { UPDATE: 'update' } },
    Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class {} } };
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const stacking = await import(join(js, 'utils/room-stacking.js'));
const iw = await import(join(js, 'systems/interaction-walls.js'));
const roomsMod = await import(join(js, 'core/rooms.js'));
const NeedsMod = await import(join(js, 'systems/npc-needs.js'));
const realLog = console.log;
console.log = () => {}; console.warn = () => {}; console.error = () => {};

// lighting.js needs its imports re-pointed (same copy list as npc-sprite-style.test.mjs)
const dir = mkdtempSync(join(tmpdir(), 'room-ownership-'));
for (const [out, src] of [['npc-sprite-style', 'systems/npc-sprite-style.js'], ['room-hearing', 'systems/room-hearing.js'], ['workstation-state', 'systems/workstation-state.js'],
    ['npc-los', 'systems/npc-los.js'], ['constants', 'utils/constants.js'], ['conditional-text', 'utils/conditional-text.js']]) {
    writeFileSync(join(dir, `${out}.mjs`), readFileSync(join(js, src), 'utf8'));
}
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(join(js, 'systems/lighting.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants.mjs'").replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
    .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'").replace("'./room-hearing.js'", "'./room-hearing.mjs'")
    .replace("'./workstation-state.js'", "'./workstation-state.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'"));
const { LightingSystem } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

// a room as the engine holds it: position, map size in tiles and pixels; and its dimension record
const room = (x, y, w, h = 10) => ({ position: { x, y }, map: { width: w, height: h, widthInPixels: w * T, heightInPixels: h * T } });
const dim = (w, h = 10) => ({ widthTiles: w, widthPx: w * T, heightPx: h * T, stackingWidthPx: stacking.stackingWidthTiles(w) * T, sharedEastWall: stacking.isStackedWidthTiles(w) });
function set(spec, order = null) {
    // spec: id -> [x, y, widthTiles, heightTiles]; order reverses the insertion order
    const ids = order || Object.keys(spec);
    const rs = {}, ds = {};
    for (const id of ids) { const [x, y, w, h] = spec[id]; rs[id] = room(x, y, w, h); ds[id] = dim(w, h); }
    return { rs, ds };
}
const own = (S, id, x, y) => stacking.ownsPoint(id, x, y, S.rs, S.ds);
const ownerOf = (S, x, y) => Object.keys(S.rs).filter(id => own(S, id, x, y));

test('ownsPoint: in a stacked pair the east room owns the shared column, in both insertion orders', () => {
    const spec = { a: [0, 0, 11], b: [320, 0, 11] };
    for (const order of [['a', 'b'], ['b', 'a']]) {
        const S = set(spec, order);
        assert.deepEqual(ownerOf(S, 100, 100), ['a'], 'west interior');
        assert.deepEqual(ownerOf(S, 319, 100), ['a'], 'one px short of the column');
        for (const x of [320, 330, 336, 351, 352]) assert.deepEqual(ownerOf(S, x, 100), ['b'], `x ${x} is the east room's`);
        assert.deepEqual(ownerOf(S, 500, 100), ['b'], 'east interior');
        assert.deepEqual(ownerOf(S, 650, 100), ['b'], "the east room's own last column has no neighbour");
        assert.deepEqual(ownerOf(S, 100, 400), [], 'below both');
    }
});

test('ownsPoint: a lone 11 wide room keeps its last column', () => {
    const S = set({ a: [0, 0, 11] });
    assert.deepEqual(ownerOf(S, 340, 100), ['a']);
    // a room 10 tiles east that is not at the stacking edge is no neighbour either
    const S2 = set({ a: [0, 0, 11], c: [352, 0, 10] });
    assert.deepEqual(ownerOf(S2, 340, 100), ['a'], 'no room starts at x + 320, so nothing is ceded');
});

test('ownsPoint: an east neighbour shorter than the west room takes only the rows it covers', () => {
    const S = set({ a: [0, 0, 11, 10], b: [320, 0, 11, 6] });          // b is 192 px tall, a is 320 px
    assert.deepEqual(ownerOf(S, 336, 100), ['b'], 'where b has rows');
    assert.deepEqual(ownerOf(S, 336, 200), ['a'], 'below b, the column is still a');
    const S2 = set({ a: [0, 0, 11, 10], b: [320, 128, 11, 10] });      // b starts lower
    assert.deepEqual(ownerOf(S2, 336, 40), ['a']);
    assert.deepEqual(ownerOf(S2, 336, 200), ['b']);
});

test('ownsPoint: 10 + 10 rooms answer exactly as the first-match rule did', () => {
    const spec = { a: [0, 0, 10, 10], b: [320, 0, 10, 10], c: [0, 256, 15, 10], d: [480, 256, 20, 10] };
    for (const order of [['a', 'b', 'c', 'd'], ['d', 'c', 'b', 'a']]) {
        const S = set(spec, order);
        for (let x = -10; x <= 1130; x += 7) for (let y = -10; y <= 600; y += 11) {
            const was = Object.keys(S.rs).filter(id => { const r = S.rs[id]; return x >= r.position.x && x <= r.position.x + r.map.widthInPixels && y >= r.position.y && y <= r.position.y + r.map.heightInPixels; });
            assert.deepEqual(ownerOf(S, x, y), was, `(${x}, ${y})`);
        }
    }
});

test('ownsPoint: 15/16 and 20/21 sheets stack the same way', () => {
    const S = set({ a: [0, 0, 16], b: [480, 0, 10], c: [0, 256, 21], d: [640, 256, 11] });
    assert.deepEqual(ownerOf(S, 490, 100), ['b']);
    assert.deepEqual(ownerOf(S, 470, 100), ['a']);
    assert.deepEqual(ownerOf(S, 650, 400), ['d']);
    assert.deepEqual(ownerOf(S, 620, 400), ['c']);
});

test('ownsPoint: unknown room or missing position is false', () => {
    assert.equal(stacking.ownsPoint('zz', 1, 1, {}, {}), false);
    assert.equal(stacking.ownsPoint('a', 1, 1, { a: {} }, {}), false);
});

test('updatePlayerRoom (real rooms.js): the room flips at the shared column and not before, in both load orders', () => {
    const step = (x, y) => { window.player = { body: { x: x - 9, width: 18, y: y - 10, height: 10 } }; roomsMod.updatePlayerRoom(); return window.currentPlayerRoom; };
    for (const order of [['a', 'b'], ['b', 'a']]) {
        const S = set({ a: [0, 0, 11], b: [320, 0, 11] }, order);
        for (const k of Object.keys(roomsMod.rooms)) delete roomsMod.rooms[k];
        Object.assign(roomsMod.rooms, S.rs);
        window.roomDimensions = S.ds;
        window.roomOwnsPoint = (id, x, y) => stacking.ownsPoint(id, x, y, roomsMod.rooms, window.roomDimensions);
        roomsMod.discoveredRooms.add('a'); roomsMod.discoveredRooms.add('b');
        const feetY = 150;
        assert.equal(step(300, feetY), 'a');
        assert.equal(step(319, feetY), 'a');
        assert.equal(step(321, feetY), 'b', 'flips as the body centre enters the shared column');
        assert.equal(step(340, feetY), 'b', 'stays b in the doorway column');
        assert.equal(step(300, feetY), 'a', 'and back');
        assert.equal(step(660, feetY), 'b');
    }
    delete window.player;
});

test('updatePlayerRoom: 10 + 10 rooms behave as before (first match in object order at the seam)', () => {
    const step = (x, y) => { window.player = { body: { x: x - 9, width: 18, y: y - 10, height: 10 } }; roomsMod.updatePlayerRoom(); return window.currentPlayerRoom; };
    const S = set({ a: [0, 0, 10], b: [320, 0, 10] });
    for (const k of Object.keys(roomsMod.rooms)) delete roomsMod.rooms[k];
    Object.assign(roomsMod.rooms, S.rs);
    window.roomDimensions = S.ds;
    window.roomOwnsPoint = (id, x, y) => stacking.ownsPoint(id, x, y, roomsMod.rooms, window.roomDimensions);
    assert.equal(step(319, 150), 'a');
    assert.equal(step(321, 150), 'b');
    assert.equal(step(320, 150), 'a', 'exactly on the seam the first room in object order wins, as it always did');
    delete window.player;
});

test('roomIdAtFeet: a stacked pair in both orders; no roomOwnsPoint or a 10 + 10 pair is the old first match', () => {
    const FEET = 150;
    for (const order of [['a', 'b'], ['b', 'a']]) {
        const S = set({ a: [0, 0, 11], b: [320, 0, 11] }, order);
        window.roomDimensions = S.ds;
        window.roomOwnsPoint = (id, x, y) => stacking.ownsPoint(id, x, y, S.rs, S.ds);
        assert.equal(iw.roomIdAtFeet(300, FEET - 12, S.rs, 12), 'a');
        assert.equal(iw.roomIdAtFeet(335, FEET - 12, S.rs, 12), 'b', 'the shared column is the east room');
        assert.equal(iw.roomIdAtFeet(500, FEET - 12, S.rs, 12), 'b');
    }
    // without the hook (a harness that never set it) a stacked pair is first match, as before
    delete window.roomOwnsPoint;
    const S = set({ a: [0, 0, 11], b: [320, 0, 11] });
    assert.equal(iw.roomIdAtFeet(335, FEET - 12, S.rs, 12), 'a');
    // 10 + 10: same answer with the hook set
    const P = set({ a: [0, 0, 10], b: [320, 0, 10] });
    const before = [];
    for (let x = 0; x <= 660; x += 5) before.push(iw.roomIdAtFeet(x, FEET - 12, P.rs, 12));
    window.roomOwnsPoint = (id, x, y) => stacking.ownsPoint(id, x, y, P.rs, P.ds);
    const after = [];
    for (let x = 0; x <= 660; x += 5) after.push(iw.roomIdAtFeet(x, FEET - 12, P.rs, 12));
    assert.deepEqual(after, before);
    delete window.roomOwnsPoint;
});

// ---- fillAreas ----------------------------------------------------------------------------------------
const pieces = (S, id) => { window.rooms = S.rs; return LightingSystem.prototype.fillAreas.call({}, id); };
const covers = (ps, x, y) => ps.some(p => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);

test('fillAreas: a stacked pair gives the doorway column to the west room (its frame shows), whichever is darker or loaded first', () => {
    for (const order of [['a', 'b'], ['b', 'a']]) {
        const S = set({ a: [0, 0, 11], b: [320, 0, 11] }, order);
        const A = pieces(S, 'a'), B = pieces(S, 'b');
        for (const y of [10, 100, 200, 310]) {
            assert.equal(covers(A, 335, y), true, `a fills the shared column (y ${y})`);
            assert.equal(covers(B, 335, y), false, `b leaves it out (y ${y})`);
            assert.equal(covers(A, 300, y), true);
            assert.equal(covers(B, 400, y), true);
        }
        assert.deepEqual(A, [{ x: 0, y: 0, w: 352, h: 320 }], 'a keeps its whole sheet, column included');
        assert.deepEqual(B, [{ x: 352, y: 0, w: 320, h: 320 }], 'b starts after the column');
    }
});

test('fillAreas: an east neighbour shorter than the west room claims only the rows it covers', () => {
    const S = set({ a: [0, 0, 11, 10], b: [320, 0, 11, 6] });
    const A = pieces(S, 'a');
    const B = pieces(S, 'b');
    assert.equal(covers(A, 335, 100), true, 'a keeps the column where b is level with it');
    assert.equal(covers(B, 335, 100), false);
    assert.equal(covers(A, 335, 250), true, 'below b the column is still a');
});

test('fillAreas: a stacked room over a south room keeps the north/south rule and the east rule together', () => {
    const S = set({ a: [0, 0, 11, 10], b: [320, 0, 11, 10], s: [0, 256, 10, 10] });
    const A = pieces(S, 'a');
    assert.equal(covers(A, 335, 100), true, 'a keeps the column');
    assert.equal(covers(A, 100, 280), false, 'the south room still takes its back wall strip');
    assert.equal(covers(A, 100, 200), true);
});

test('fillAreas: 10 + 10 and N/S pairs give exactly today\'s pieces', () => {
    const P = set({ a: [0, 0, 10, 10], b: [320, 0, 10, 10] });
    assert.deepEqual(pieces(P, 'a'), [{ x: 0, y: 0, w: 320, h: 320 }]);
    assert.deepEqual(pieces(P, 'b'), [{ x: 320, y: 0, w: 320, h: 320 }]);
    const NS = set({ n: [0, 0, 10, 10], s: [0, 256, 10, 10] });
    window.rooms = NS.rs;
    const n = LightingSystem.prototype.fillAreas.call({}, 'n');
    assert.deepEqual(n, [{ x: 0, y: 0, w: 320, h: 256 }], 'the north room leaves the south room\'s back wall strip');
    assert.deepEqual(LightingSystem.prototype.fillAreas.call({}, 's'), [{ x: 0, y: 256, w: 320, h: 320 }]);
    // a 15 wide room beside a 10: no east rule
    const Q = set({ a: [0, 0, 15, 10], b: [480, 0, 10, 10] });
    assert.deepEqual(pieces(Q, 'a'), [{ x: 0, y: 0, w: 480, h: 320 }]);
});

test('npc-needs queueCells (the real adapter closure): the shared column goes to the east room, with or without the object\'s own room', () => {
    const S = set({ a: [0, 0, 11], b: [320, 0, 11] });
    const pm = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    const run = (rooms, hook, objRoom) => {
        const prev = globalThis.window;
        globalThis.window = { rooms, pathfindingManager: pm, roomOwnsPoint: hook, gameState: { globalVariables: {} } };
        try {
            const w = NeedsMod.createEngineWorld();
            w.approachCell = () => ({ x: 303, y: 100 });
            return w.queueCells({ roomId: objRoom }, [{ dx: 1, dy: 0 }, { dx: -2, dy: 0 }, { dx: 6, dy: 0 }]).map(c => c.roomId);
        } finally { globalThis.window = prev; }
    };
    const hook = (rs) => (id, x, y) => stacking.ownsPoint(id, x, y, rs, S.ds);
    for (const order of [['a', 'b'], ['b', 'a']]) {
        const T2 = set({ a: [0, 0, 11], b: [320, 0, 11] }, order);
        // 335 is in the shared column: b's, even for an object of a; 239 is a's; 495 is b's
        assert.deepEqual(run(T2.rs, hook(T2.rs), 'a'), ['b', 'a', 'b'], order.join());
        assert.deepEqual(run(T2.rs, hook(T2.rs), 'b'), ['b', 'a', 'b'], order.join());
    }
    // without the hook: today's rule (the object's own room first)
    assert.equal(run(S.rs, undefined, 'a')[0], 'a');
});

// S3a review M2: NPC room tracking uses the same ownership rule, whatever order the rooms loaded in
const { NPCBehavior } = await import(join(js, 'systems/npc-behavior.js'));
const walkMod = await import(join(js, 'systems/npc-walk.js'));
const boundsOf = (spec, order) => new Map(order.map(id => [id, { worldX: spec[id][0], worldY: spec[id][1], mapWidth: spec[id][2], mapHeight: spec[id][3] ?? 10 }]));

test('npc-walk roomAt: the shared column is the east room\'s in both load orders; 10 + 10 and no hook keep first match', () => {
    const spec = { a: [0, 0, 11], b: [320, 0, 11] };
    for (const order of [['a', 'b'], ['b', 'a']]) {
        const S = set(spec, order);
        window.rooms = S.rs; window.roomDimensions = S.ds;
        window.roomOwnsPoint = (id, x, y) => stacking.ownsPoint(id, x, y, S.rs, S.ds);
        const rb = boundsOf(spec, order);
        for (const x of [320, 335, 352]) assert.equal(walkMod.roomAt(rb, x, 100), 'b', `x ${x} ${order}`);
        assert.equal(walkMod.roomAt(rb, 300, 100), 'a');
        assert.equal(walkMod.roomAt(rb, 500, 100), 'b');
        assert.equal(walkMod.roomAt(rb, 335, 600), null);
    }
    // 10 + 10: the seam point is the first room's in load order, as before
    const spec2 = { a: [0, 0, 10], b: [320, 0, 10] };
    const S2 = set(spec2);
    window.rooms = S2.rs; window.roomDimensions = S2.ds;
    window.roomOwnsPoint = (id, x, y) => stacking.ownsPoint(id, x, y, S2.rs, S2.ds);
    assert.equal(walkMod.roomAt(boundsOf(spec2, ['a', 'b']), 320, 100), 'a');
    assert.equal(walkMod.roomAt(boundsOf(spec2, ['b', 'a']), 320, 100), 'b');
    // hook absent: first match
    delete window.roomOwnsPoint;
    assert.equal(walkMod.roomAt(boundsOf(spec, ['a', 'b']), 335, 100), 'a');
    // a room the hook does not know (not in window.rooms) still answers
    window.roomOwnsPoint = () => false;
    assert.equal(walkMod.roomAt(boundsOf(spec, ['a', 'b']), 335, 100), 'a', 'fallback to the first match');
    delete window.roomOwnsPoint;
});

test('NPCBehavior.updateCurrentRoom: an NPC in the shared column is in the east room, in both load orders', () => {
    const spec = { a: [0, 0, 11], b: [320, 0, 11] };
    for (const order of [['a', 'b'], ['b', 'a']]) {
        const S = set(spec, order);
        window.rooms = S.rs; window.roomDimensions = S.ds;
        window.roomOwnsPoint = (id, x, y) => stacking.ownsPoint(id, x, y, S.rs, S.ds);
        const b = Object.create(NPCBehavior.prototype);
        b.npcId = 'guard'; b.roomId = 'a'; b.chasePath = [1]; b.chasePathIndex = 3;
        b.pathfindingManager = { roomBounds: boundsOf(spec, order) };
        b.npcBodyPos = () => ({ x: 335, y: 100 });
        b.updateCurrentRoom();
        assert.equal(b.roomId, 'b', `shared column ${order}`);
        assert.deepEqual(b.chasePath, [], 'a room change clears the chase path');
        b.npcBodyPos = () => ({ x: 300, y: 100 });
        b.updateCurrentRoom();
        assert.equal(b.roomId, 'a', `west of the column ${order}`);
        b.npcBodyPos = () => ({ x: 335, y: 900 });
        b.updateCurrentRoom();
        assert.equal(b.roomId, 'a', 'outside every room: unchanged');
    }
    delete window.roomOwnsPoint;
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'guard'; b.roomId = 'z'; b.chasePath = []; b.chasePathIndex = 0;
    b.pathfindingManager = { roomBounds: boundsOf(spec, ['a', 'b']) };
    b.npcBodyPos = () => ({ x: 335, y: 100 });
    b.updateCurrentRoom();
    assert.equal(b.roomId, 'a', 'no hook: first match, as before');
});

// strictly-north east room (lodge corner): the light rule is the same as everywhere (the west room's frame shows); ownsPoint still says b
test('lighting fillAreas: a stacked room keeps the overlap with a strictly north east room (same rule as level; ownsPoint still says b)', () => {
    // b starts 288 px up, so it overlaps a's top 32 rows. a's frame shows there, so the light is a's whichever way b sits;
    // ownsPoint still says b owns the tile. No cell falls out of every fill (lighting-fill-coverage.test.mjs)
    const S = set({ a: [0, 0, 11, 10], b: [320, -288, 11, 10] });
    window.rooms = S.rs; window.roomDimensions = S.ds;
    window.roomOwnsPoint = (id, x, y) => stacking.ownsPoint(id, x, y, S.rs, S.ds);
    const A = LightingSystem.prototype.fillAreas.call({}, 'a');
    const B = LightingSystem.prototype.fillAreas.call({}, 'b');
    const inA = (x, y) => A.some(p => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h);
    const inB = (x, y) => B.some(p => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h);
    assert.equal(window.roomOwnsPoint('b', 335, 20), true);
    assert.equal(inA(335, 20), true, 'a\'s fill keeps the overlap (its frame shows)');
    assert.equal(inB(335, 20), false, 'b\'s fill leaves it to a');
    assert.equal(inA(335, 100), true, 'rows b does not cover stay a\'s');
    delete window.roomOwnsPoint;
});

test('lighting npcInRoom: an NPC centre exactly on the shared column\'s edge counts for the east room only', () => {
    const S = set({ a: [0, 0, 11, 10], b: [320, 0, 11, 10] });
    window.rooms = S.rs; window.roomDimensions = S.ds;
    window.npcManager = { npcs: new Map([['n', { _sprite: { active: true, visible: true, x: 320, y: 200, body: { center: { x: 320, y: 200 } } } }]]) };
    const ls = { fillAreas: LightingSystem.prototype.fillAreas, npcInRoom: LightingSystem.prototype.npcInRoom };
    assert.equal(ls.npcInRoom.call(ls, { roomId: 'a' }), false, 'x === eastX is not a\'s');
    assert.equal(ls.npcInRoom.call(ls, { roomId: 'b' }), true);
    window.npcManager.npcs.get('n')._sprite.body.center.x = 319;
    assert.equal(ls.npcInRoom.call(ls, { roomId: 'a' }), true);
    // Inside the column, not on its edge: the light is a's (its frame shows) but the NPC is the east room's, so a's motion light stays off
    const sp = window.npcManager.npcs.get('n')._sprite;
    for (const x of [335, 340, 351]) {
        sp.body.center.x = x; sp.x = x;
        assert.equal(ls.npcInRoom.call(ls, { roomId: 'a' }), false, `x ${x} in the column is not a's`);
        assert.equal(ls.npcInRoom.call(ls, { roomId: 'b' }), true, `x ${x} in the column is b's`);
    }
    delete window.npcManager;
});
