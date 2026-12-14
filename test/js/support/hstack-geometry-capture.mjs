// Captures room positions and door positions from the real rooms.js and doors.js for the horizontal-stacking
// mirror test (test/scripts/geometry_stacking_test.rb). Writes test/fixtures/hstack_geometry/js_placement.json:
// the scenarios (test_hstack_rooms plus two small mixed N/S pairs) and what the engine does with them.
// Refresh with: node test/js/support/hstack-geometry-capture.mjs --write
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const js = join(root, 'public/break_escape/js');
const out = join(root, 'test/fixtures/hstack_geometry/js_placement.json');

const room = (type, connections) => ({ type, connections, objects: [] });
// An 11 wide room north of a 10 wide room, and the other way round: stacking widths are equal, so the N/S doors
// of both rooms must land on the same x (R4 plan 4.x).
const synthetic = {
    mixed_ns_11_over_10: { startRoom: 'top', rooms: { top: room('room_hstack_w11', { south: 'bot' }), bot: room('room_hstack_w10', { north: 'top' }) } },
    mixed_ns_10_over_11: { startRoom: 'top', rooms: { top: room('room_hstack_w10', { south: 'bot' }), bot: room('room_hstack_w11', { north: 'top' }) } },
    // 11 beside 10 in both orders, then a south room beside the pair
    // west of an 11 wide room's neighbour: x - 352 would floor to -480, the stacking width gives -320
    west_of_stacked: { startRoom: 'b', rooms: { b: room('room_hstack_w10', { west: 'a' }), a: room('room_hstack_w11', { east: 'b' }) } },
    // two 11 wide rooms south of a 21 wide one, placed as a group (positionSouthMultiple); the second is not grid aligned
    multi_south_under_21: { startRoom: 'top', rooms: { top: room('room_hstack_w21', { south: ['l', 'r'] }), l: room('room_hstack_w11', { north: 'top' }), r: room('room_hstack_w11', { north: 'top' }) } },
    mixed_ew_chain: { startRoom: 'a', rooms: { a: room('room_hstack_w10', { east: 'b' }), b: room('room_hstack_w11', { west: 'a', east: 'c' }), c: room('room_hstack_w10', { west: 'b', south: 'd' }), d: room('room_hstack_w11', { north: 'c' }) } }
};

export async function capture() {
    const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
    globalThis.window = globalThis;
    globalThis.Phaser = globalThis.Phaser || mk();
    globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
    const rooms = await import(join(js, 'core/rooms.js'));
    const doors = await import(join(js, 'systems/doors.js'));
    const log = [console.log, console.warn, console.error];
    console.log = () => {}; console.warn = () => {}; console.error = () => {};
    const RENDER = `$PROGRAM_NAME = 'x'
require 'json'
require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
puts JSON.generate(JSON.parse(BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/test_hstack_rooms/scenario.json.erb'))}), {})))`;
    const r = spawnSync('ruby', ['-e', RENDER], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LANG: 'C.UTF-8' } });
    if (r.status !== 0) throw new Error('ruby render failed: ' + r.stderr.slice(0, 500));
    const scenarios = { test_hstack_rooms: JSON.parse(r.stdout.trim().split('\n').pop()), ...synthetic };
    const gameSrc = readFileSync(join(js, 'core/game.js'), 'utf8');
    const typeFile = {};
    for (const m of gameSrc.matchAll(/tilemapTiledJSON\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/g)) typeFile[m[1]] = m[2];
    const mapOf = (type) => JSON.parse(readFileSync(join(root, 'public/break_escape/assets', typeFile[type]), 'utf8'));
    const instance = { cache: { tilemap: { get: (t) => ({ json: mapOf(t) }) } } };
    const result = {};
    for (const [name, sc] of Object.entries(scenarios)) {
        window.gameScenario = sc;
        const positions = rooms.calculateRoomPositions(instance);
        const dims = window.roomDimensions;
        const o = { scenario: sc, positions: {}, doors: {} };
        for (const id of Object.keys(positions).sort()) {
            o.positions[id] = [positions[id].x, positions[id].y];
            o.doors[id] = doors.calculateDoorPositionsForRoom(id, positions[id], dims[id], sc.rooms[id].connections || {}, positions, dims, sc)
                .map(p => [p.direction, p.connectedRoom, p.x, p.y]);
        }
        result[name] = o;
    }
    [console.log, console.warn, console.error] = log;
    return result;
}
if (process.argv[2] === '--write') {
    const res = await capture();
    writeFileSync(out, JSON.stringify(res, null, 1) + '\n');
    console.log('wrote', out, Object.keys(res).length, 'scenarios');
    process.exit(0);
}
