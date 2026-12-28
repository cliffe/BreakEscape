// Side-door wall cut on the real rooms (collision.js sideDoorCutAt). Before the fix, opening an east or
// west door cut the connected room's wall as if every room were 320 px wide. Six rooms in m02, m04, m09
// and m10 are wider than that; their wall-collision bars (two 32x8 boxes) sat on the real door column and
// kept the doorway blocked once the door opened. m04's side walls then widened operations_office and
// plant_room by one column too (shared with the east neighbour), and battery_hall_1 from 20 to 21. This pins:
//   (a) the eight cuts land on the real door column and row, and the two bars at that column go;
//   (b) every other east/west door in m02, m04, m09 and m10 keeps the old cut position, and opening it
//       changes no wall-collision box besides that cut's own.
// Real stack: the real rooms.js calculateRoomPositions, doors.js and collision.js over a stub Phaser, the
// real Tiled maps and the scenarios rendered by the validator's ERB binding (ruby, no Rails, no database).
// Expected numbers come from tmp/handover/eh-art/work/S0/after.json (S0 capture.mjs before/after diff); the
// three m04 west-room rows are the shared column, one tile east of the pre-side-wall door (SIDE_WALLS.md).
// Run with: node test/js/side-door-cut-real-rooms.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const T = 32;
const SCENARIOS = {
    m02: 'm02_ransomed_trust', m04: 'm04_critical_failure', m09: 'm09_digital_archaeology', m10: 'm10_full_disclosure'
};
// Opener > west > connected room (the room whose east wall is cut). cutX/cutY: where the cut now lands, the
// placed door's wall column and row. A cut leaves a pair of 32x8 bars at (cutX, cutY-16) and (cutX, cutY+16).
// oldX: where the 320 px formula put them. Numbers are the S0 before/after multiset diff of the room's
// wall-collision boxes: pre-fix the pair sat at oldX on the open floor, now it sits at cutX (+1 each).
// The pre-fix state cannot be replayed here (the old width-320 maths is gone), so the test pins the fixed
// result: no bar at oldX, one more at cutX, and the old-formula position differs from the real one.
const WIDE = [
    { m: 'm02', from: 'emergency_equipment_storage', dir: 'west', room: 'hospital_ward', cutX: 784, cutY: -176, oldX: 464 },
    { m: 'm02', from: 'ward_approach', dir: 'west', room: 'ward_vestibule', cutX: 464, cutY: 80, oldX: 624 },
    { m: 'm04', from: 'battery_hall_2', dir: 'west', room: 'battery_hall_1', cutX: 1296, cutY: 336, oldX: 944 },
    { m: 'm04', from: 'scada_control_room', dir: 'west', room: 'operations_office', cutX: 336, cutY: 336, oldX: 304 },
    { m: 'm04', from: 'loading_dock', dir: 'west', room: 'plant_room', cutX: 1616, cutY: 592, oldX: 1584 },
    { m: 'm09', from: 'server_closet', dir: 'west', room: 'open_stacks', cutX: 624, cutY: -176, oldX: 304 },
    { m: 'm10', from: 'blast_tunnel', dir: 'west', room: 'forward_post', cutX: 624, cutY: 80, oldX: 304 },
    { m: 'm10', from: 'gallery', dir: 'west', room: 'server_hall', cutX: 2224, cutY: 336, oldX: 1904 },
];
const EXPECTED_DOOR_COUNTS = { m02: 16, m04: 8, m09: 10, m10: 12 };

const skip = rubySync(['-e', 'require "json"'], { encoding: 'utf8' }).status !== 0 ? 'ruby is not available' : false;

const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = globalThis.Phaser || mk();
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const rooms = await import(join(js, 'core/rooms.js'));
const coll = await import(join(js, 'systems/collision.js'));
const doors = await import(join(js, 'systems/doors.js'));
// the engine logs heavily; silence it after the imports (some modules rewire console on load)
console.log = () => {}; console.warn = () => {}; console.error = () => {};

const RENDER = `$PROGRAM_NAME = 'x'
require 'json'
require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
out = {}
${JSON.stringify(Object.values(SCENARIOS))}.each do |d|
  out[d] = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(File.join(${JSON.stringify(join(root, 'scenarios'))}, d, 'scenario.json.erb')), {}))
end
puts JSON.generate(out)`;
let rendered = {};
if (!skip) {
    const r = rubySync(['-e', RENDER], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LANG: 'C.UTF-8' } });
    if (r.status !== 0) throw new Error('ruby render failed: ' + r.stderr.slice(0, 500));
    rendered = JSON.parse(r.stdout.trim().split('\n').pop());
}

// room maps are registered in game.js, or in art-sets.js for the rooms loaded per scenario
const gameSrc = ['core/game.js', 'systems/art-sets.js'].map(f => readFileSync(join(js, f), 'utf8')).join('\n');
const typeFile = {};
for (const m of gameSrc.matchAll(/tilemapTiledJSON\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/g)) typeFile[m[1]] = m[2];
const mapCache = {};
const mapOf = (type) => mapCache[type] ??= JSON.parse(readFileSync(join(root, 'public/break_escape/assets', typeFile[type]), 'utf8'));
const instance = { cache: { tilemap: { get: (t) => ({ json: mapOf(t) }) } } };

function makeLayer(data, pos, mapW, mapH) {
    const tiles = [];
    for (let y = 0; y < mapH; y++) { tiles.push([]); for (let x = 0; x < mapW; x++) { const g = (data[y * mapW + x] || 0) & 0x1fffffff; tiles[y].push(g ? { x, y, index: g } : null); } }
    const layer = { x: pos.x, y: pos.y, width: mapW * T, height: mapH * T, tiles,
        getTileAt: (x, y) => tiles[y]?.[x] || null,
        getTilesWithin: (x, y, w, h, o) => { const r = []; for (let ty = Math.floor(y); ty < Math.floor(y) + Math.max(1, Math.ceil(h)); ty++) for (let tx = Math.floor(x); tx < Math.floor(x) + Math.max(1, Math.ceil(w)); tx++) { const t = tiles[ty]?.[tx]; if (t && (!o || !o.isNotEmpty || t.index !== -1)) r.push(t); } return r; },
        setCollisionByExclusion() {} };
    layer.tilemap = { removeTileAt: (x, y) => { const t = tiles[y]?.[x]; if (t) tiles[y][x] = null; return t; } };
    return layer;
}

// Lay out one mission and return helpers bound to it (the same set-up as the S0 capture harness).
function setup(m) {
    const sc = rendered[SCENARIOS[m]];
    window.gameScenario = sc;
    const positions = rooms.calculateRoomPositions(instance);
    const dims = window.roomDimensions;
    const made = [];
    const game = { add: { rectangle: (x, y, w, h) => { const r = { x, y, w, h, setVisible() {} }; made.push(r); return r; } },
        physics: { add: { existing: (r) => { r.body = {}; }, collider() {} } }, time: { delayedCall: () => {} } };
    window.game = game; window.player = null; window.pathfindingManager = null;
    coll.initializeCollision(game, window.rooms = {});
    // a fresh room, built as createRoom does: door tiles removed, then the wall-collision boxes
    const build = (id) => {
        const rd = sc.rooms[id]; const map = mapOf(rd.type); const pos = positions[id];
        made.length = 0;
        const room = { map: { width: map.width, height: map.height, widthInPixels: map.width * T, heightInPixels: map.height * T }, wallsLayers: [], wallCollisionBoxes: [] };
        window.rooms[id] = room;
        for (const ld of map.layers) {
            if (ld.type !== 'tilelayer' || ld.name.toLowerCase().includes('doors') || !ld.name.toLowerCase().includes('walls')) continue;
            const layer = makeLayer(ld.data, pos, map.width, map.height);
            coll.removeTilesUnderDoor(layer, id, pos);
            coll.removeTilesUnderDoor(layer, id, pos);
            room.wallsLayers.push(layer);
            coll.createWallCollisionBoxes(layer, id, pos);
        }
        return room;
    };
    const boxes = (room) => (room.wallCollisionBoxes || []).map(b => [b.x, b.y, b.w, b.h]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]);
    // every east/west door the engine places, as the opener sees it
    const sideDoors = [];
    for (const [id, rd] of Object.entries(sc.rooms)) {
        if (!positions[id]) continue;
        for (const d of doors.calculateDoorPositionsForRoom(id, positions[id], dims[id], rd.connections || {}, positions, dims, sc)) {
            if (d.direction === 'east' || d.direction === 'west') sideDoors.push({ from: id, dir: d.direction, room: d.connectedRoom, door: d });
        }
    }
    // opening: the wall cut in the connected room, as doors.js does
    const open = (sd) => {
        const room = build(sd.room);
        const before = boxes(room);
        coll.removeWallTilesForDoorInRoom(sd.room, sd.from, sd.dir, sd.door.x, sd.door.y);
        return { before, after: boxes(room) };
    };
    const cutOf = (sd) => coll.sideDoorCutAt(sd.room, sd.from, sd.dir, { positions, dimensions: dims, scenario: sc });
    // the pre-fix formula: the room's wall at width 320, row 2.5 tiles down
    const oldCut = (sd) => {
        const p = positions[sd.room];
        return { x: sd.dir === 'east' ? p.x + T / 2 : p.x + 320 - T / 2, y: p.y + T * 2.5 };
    };
    return { sc, positions, sideDoors, open, cutOf, oldCut };
}

const key = (sd) => `${sd.from}>${sd.dir}>${sd.room}`;
const sameBox = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

test('the four missions place the expected number of east/west doors', { skip }, () => {
    const n = Object.fromEntries(Object.keys(SCENARIOS).map(m => [m, setup(m).sideDoors.length]));
    assert.deepEqual(n, EXPECTED_DOOR_COUNTS);
});

for (const six of WIDE) {
    test(`${six.m} ${six.from} > ${six.room}: the cut is on the real door column and row`, { skip }, () => {
        const e = setup(six.m);
        const sd = e.sideDoors.find(d => key(d) === `${six.from}>${six.dir}>${six.room}`);
        assert.ok(sd, 'door is placed');
        const cut = e.cutOf(sd);
        assert.deepEqual(cut, { x: six.cutX, y: six.cutY });
        assert.equal(e.oldCut(sd).x, six.oldX, 'the 320 px formula put it at the old column');
        assert.notDeepEqual(cut, e.oldCut(sd), 'it moved off the 320 px formula');
    });
    test(`${six.m} ${six.from} > ${six.room}: opening puts the two 32x8 bars on the door column, none on the old one`, { skip }, () => {
        const e = setup(six.m);
        const sd = e.sideDoors.find(d => key(d) === `${six.from}>${six.dir}>${six.room}`);
        const { before, after } = e.open(sd);
        const n = (set, x, y) => set.filter(b => b[0] === x && b[1] === y && b[2] === 32 && b[3] === 8).length;
        for (const y of [six.cutY - 16, six.cutY + 16]) {
            assert.equal(n(before, six.oldX, y), 0, `no bar at the old column ${six.oldX},${y} before the door opens`);
            assert.equal(n(after, six.oldX, y), 0, `no stray bar left at the old column ${six.oldX},${y} (the pre-fix cut put one there)`);
            assert.equal(n(after, six.cutX, y), n(before, six.cutX, y) + 1, `one more bar at the door column ${six.cutX},${y}`);
        }
        // nothing else changes: two more boxes, and every other box is untouched
        assert.equal(after.length, before.length + 2);
        const rest = (set) => set.filter(b => !(b[0] === six.cutX && (b[1] === six.cutY - 16 || b[1] === six.cutY + 16) && b[2] === 32 && b[3] === 8));
        assert.equal(rest(after).length, rest(before).length);
        assert.deepEqual(rest(after), rest(before));
    });
}

test('every other east/west door in m02, m04, m09 and m10 keeps the old cut position', { skip }, () => {
    const wide = new Set(WIDE.map(s => `${s.m}:${s.from}>${s.dir}>${s.room}`));
    let checked = 0;
    for (const m of Object.keys(SCENARIOS)) {
        const e = setup(m);
        for (const sd of e.sideDoors) {
            if (wide.has(`${m}:${key(sd)}`)) continue;
            const cut = e.cutOf(sd);
            assert.deepEqual(cut, e.oldCut(sd), `${m} ${key(sd)} cut unchanged`);
            checked++;
        }
    }
    assert.equal(checked, EXPECTED_DOOR_COUNTS.m02 + EXPECTED_DOOR_COUNTS.m04 + EXPECTED_DOOR_COUNTS.m09 + EXPECTED_DOOR_COUNTS.m10 - WIDE.length);
});
