// Captures room dimensions, positions and door positions for m01-m10 (real rooms.js and doors.js over the real
// Tiled maps, scenarios rendered by the validator's ERB binding). Used by room-position-golden.test.mjs, and run
// directly with --write to refresh test/js/fixtures/m01-m10-position-golden.json.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const js = join(root, 'public/break_escape/js');
export const MISSIONS = ['m01_first_contact', 'm02_ransomed_trust', 'm03_ghost_in_the_machine', 'm04_critical_failure', 'm05_insider_trading', 'm06_follow_the_money', 'm07_architects_gambit', 'm08_the_mole', 'm09_digital_archaeology', 'm10_full_disclosure'];
export const rubyOk = () => spawnSync('ruby', ['-e', 'require "json"'], { encoding: 'utf8' }).status === 0;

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
out = {}
${JSON.stringify(MISSIONS)}.each do |d|
  out[d] = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(File.join(${JSON.stringify(join(root, 'scenarios'))}, d, 'scenario.json.erb')), {}))
end
puts JSON.generate(out)`;
    const r = spawnSync('ruby', ['-e', RENDER], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LANG: 'C.UTF-8' } });
    if (r.status !== 0) throw new Error('ruby render failed: ' + r.stderr.slice(0, 500));
    const rendered = JSON.parse(r.stdout.trim().split('\n').pop());
    // held art sets register their maps in systems/art-sets.js, the same way (its comments are ignored)
    const artSetsSrc = readFileSync(join(js, 'systems/art-sets.js'), 'utf8').replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, '').replace(/(^|[ \t])\/\/.*$/gm, '$1');
    const gameSrc = readFileSync(join(js, 'core/game.js'), 'utf8') + '\n' + artSetsSrc;
    const typeFile = {};
    for (const m of gameSrc.matchAll(/tilemapTiledJSON\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/g)) typeFile[m[1]] = m[2];
    const mapCache = {};
    const mapOf = (type) => mapCache[type] ??= JSON.parse(readFileSync(join(root, 'public/break_escape/assets', typeFile[type]), 'utf8'));
    const instance = { cache: { tilemap: { get: (t) => ({ json: mapOf(t) }) } } };
    const out = {};
    for (const m of MISSIONS) {
        const sc = rendered[m];
        window.gameScenario = sc;
        const positions = rooms.calculateRoomPositions(instance);
        const dims = window.roomDimensions;
        const o = { positions: {}, dims: {}, doors: {} };
        for (const id of Object.keys(positions).sort()) {
            o.positions[id] = [positions[id].x, positions[id].y];
            const d = dims[id];
            o.dims[id] = [d.widthTiles, d.heightTiles, d.widthPx, d.heightPx, d.stackingHeightPx];
            o.doors[id] = doors.calculateDoorPositionsForRoom(id, positions[id], d, sc.rooms[id].connections || {}, positions, dims, sc)
                .map(p => [p.direction, p.connectedRoom, p.x, p.y]);
        }
        out[m] = o;
    }
    [console.log, console.warn, console.error] = log;
    return out;
}
if (process.argv[2] === '--write') {
    const { writeFileSync } = await import('node:fs');
    const out = await capture();
    writeFileSync(process.argv[3], JSON.stringify(out, null, 1) + '\n');
    console.log('wrote', process.argv[3], Object.keys(out).length, 'missions');
    process.exit(0);
}
