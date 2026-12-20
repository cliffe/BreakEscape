// Ambient fill coverage (systems/lighting.js fillAreas): every map cell of every room must lie in EXACTLY ONE
// room's fill. A cell in none draws at native brightness (a white block in a dim room); a cell in two is lit twice.
// The lodge twin's cloakroom NE corner was in none: the east-stack rule took it off the cloakroom's fill and the
// south-claim rule took it off the terrace's. Runs the real fillAreas over the lodge twin layout, plain pairs and
// the real room placement (core/rooms.js calculateRoomPositions) of scenario test_hstack_rooms.
// Run with: node test/js/lighting-fill-coverage.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const T = 32;
globalThis.window = globalThis;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Scenes: { Events: { UPDATE: 'update' } },
    Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class {} } };
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const stacking = await import(join(js, 'utils/room-stacking.js'));
const roomsMod = await import(join(js, 'core/rooms.js'));
console.log = () => {}; console.warn = () => {}; console.error = () => {};

// lighting.js needs its imports re-pointed (same copy list as room-ownership.test.mjs)
const dir = mkdtempSync(join(tmpdir(), 'lighting-fill-'));
for (const [out, src] of [['npc-sprite-style', 'systems/npc-sprite-style.js'], ['room-hearing', 'systems/room-hearing.js'], ['workstation-state', 'systems/workstation-state.js'],
    ['npc-los', 'systems/npc-los.js'], ['constants', 'utils/constants.js'], ['conditional-text', 'utils/conditional-text.js']]) {
    writeFileSync(join(dir, `${out}.mjs`), readFileSync(join(js, src), 'utf8').replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
}
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(join(js, 'systems/lighting.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants.mjs'").replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
    .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'").replace("'./room-hearing.js'", "'./room-hearing.mjs'")
    .replace("'./workstation-state.js'", "'./workstation-state.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'"));
const { LightingSystem } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

const room = (x, y, w, h) => ({ position: { x, y }, map: { width: w, height: h, widthInPixels: w * T, heightInPixels: h * T } });
const dim = (w, h) => ({ widthTiles: w, widthPx: w * T, heightPx: h * T, stackingWidthPx: stacking.stackingWidthTiles(w) * T, sharedEastWall: stacking.isStackedWidthTiles(w) });
const fills = (rs) => { window.rooms = rs; return Object.fromEntries(Object.keys(rs).map(id => [id, LightingSystem.prototype.fillAreas.call({}, id)])); };
const covers = (ps, x, y) => ps.some(p => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);

/** Every tile-centre of every room's map, with the rooms whose fill holds it. Returns the cells not held exactly once. */
function badCells(rs) {
    const F = fills(rs);
    const bad = new Map();
    for (const [id, r] of Object.entries(rs)) {
        for (let y = r.position.y + T / 2; y < r.position.y + r.map.heightInPixels; y += T) {
            for (let x = r.position.x + T / 2; x < r.position.x + r.map.widthInPixels; x += T) {
                const by = Object.keys(F).filter(k => covers(F[k], x, y));
                if (by.length !== 1) bad.set(`${x},${y}`, { x: x - T / 2, y: y - T / 2, w: T, h: T, rooms: by, in: id });
            }
        }
    }
    return [...bad.values()];
}
const spec = (s) => Object.fromEntries(Object.entries(s).map(([id, [x, y, w, h]]) => [id, room(x, y, w, h)]));

// The lodge twin: cloakroom 11x6 at the origin, four 11x10 rooms round it
const LODGE = { cloakroom: [0, 0, 11, 6], terrace: [320, -256, 11, 10], foyer: [-320, 0, 11, 10], hall: [-320, -256, 11, 10], bar: [0, -256, 11, 10] };

test('lodge twin: every cell is in exactly one fill (the cloakroom NE corner [320,0,32,64] was in none)', () => {
    const bad = badCells(spec(LODGE));
    assert.deepEqual(bad, [], `cells not held exactly once: ${JSON.stringify(bad)}`);
});

test('lodge twin: the corner column goes to the cloakroom, the south room, and the terrace gives it up', () => {
    const F = fills(spec(LODGE));
    for (const y of [16, 48]) {
        assert.equal(covers(F.cloakroom, 336, y), true, `cloakroom fills (336, ${y})`);
        assert.equal(covers(F.terrace, 336, y), false, `terrace leaves (336, ${y})`);
        assert.equal(covers(F.bar, 336, y), false, `bar leaves (336, ${y})`);
    }
});

test('lodge twin: ownsPoint (tile ownership) hands the corner column to the terrace, the east room; the fill gives it to the cloakroom', () => {
    // Not the same question: ownsPoint decides which room's logic and door art hold a point and says the east room
    // always wins a shared column; the light fill follows the south-claim rule, so the south room lights it.
    const rs = spec(LODGE), ds = Object.fromEntries(Object.entries(LODGE).map(([id, [, , w, h]]) => [id, dim(w, h)]));
    assert.equal(stacking.ownsPoint('terrace', 336, 32, rs, ds), true);
    assert.equal(stacking.ownsPoint('cloakroom', 336, 32, rs, ds), false);
    const F = fills(rs);
    assert.equal(covers(F.cloakroom, 336, 32), true);
    assert.equal(covers(F.terrace, 336, 32), false);
});

test('plain side-by-side pairs at equal y: 10+10 and stacked 11+11, every cell in exactly one fill', () => {
    assert.deepEqual(badCells(spec({ a: [0, 0, 10, 10], b: [320, 0, 10, 10] })), []);
    assert.deepEqual(badCells(spec({ a: [0, 0, 11, 10], b: [320, 0, 11, 10] })), []);
    assert.deepEqual(badCells(spec({ a: [0, 0, 11, 10], b: [320, 0, 11, 6] })), [], 'a shorter east room');
});

test('an east room strictly south of a stacked room: every cell in exactly one fill', () => {
    assert.deepEqual(badCells(spec({ a: [0, 0, 11, 10], b: [320, 256, 11, 10] })), []);
    assert.deepEqual(badCells(spec({ a: [0, 0, 11, 10], b: [320, 128, 11, 10] })), []);
});

test('an east room strictly north of a stacked room: every cell in exactly one fill', () => {
    assert.deepEqual(badCells(spec({ a: [0, 0, 11, 10], b: [320, -256, 11, 10] })), []);
    assert.deepEqual(badCells(spec({ a: [0, 0, 11, 10], b: [320, -288, 11, 10] })), []);
});

test('a taller east room strictly north that covers the whole shared column: every cell in exactly one fill, a lights the column', () => {
    const rs = spec({ a: [0, 0, 11, 6], b: [320, -128, 11, 14] });   // b covers a's rows 0-192 completely
    assert.deepEqual(badCells(rs), []);
    const F = fills(rs);
    for (const y of [16, 80, 176]) {
        assert.equal(covers(F.a, 336, y), true, `a fills (336, ${y})`);
        assert.equal(covers(F.b, 336, y), false, `b leaves (336, ${y})`);
    }
});

test('plain north/south pairs: every cell in exactly one fill', () => {
    assert.deepEqual(badCells(spec({ n: [0, 0, 10, 10], s: [0, 256, 10, 10] })), []);
});

// ---- real missions: the real placement of every room -------------------------------------------------------
// test_hstack_rooms is the repo's stacked-room scenario (11 and 21 wide sheets, see hstack-geometry-capture.mjs). m02, m04, m09 and
// m10 hold no 11/16/21 wide room today (checked when this test was written), so they would add nothing.
const SCENARIOS = { hstack: 'test_hstack_rooms' };
const skip = rubySync(['-e', 'require "json"'], { encoding: 'utf8' }).status !== 0 ? 'ruby is not available' : false;
let rendered = {};
if (!skip) {
    const RENDER = `$PROGRAM_NAME = 'x'
require 'json'
require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
out = {}
${JSON.stringify(Object.values(SCENARIOS))}.each do |d|
  out[d] = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(File.join(${JSON.stringify(join(root, 'scenarios'))}, d, 'scenario.json.erb')), {}))
end
puts JSON.generate(out)`;
    const r = rubySync(['-e', RENDER], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LANG: 'C.UTF-8' } });
    if (r.status !== 0) throw new Error('ruby render failed: ' + r.stderr.slice(0, 500));
    rendered = JSON.parse(r.stdout.trim().split('\n').pop());
}
const gameSrc = readFileSync(join(js, 'core/game.js'), 'utf8');
const typeFile = {};
for (const m of gameSrc.matchAll(/tilemapTiledJSON\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/g)) typeFile[m[1]] = m[2];
const mapCache = {};
const mapOf = (type) => mapCache[type] ??= JSON.parse(readFileSync(join(root, 'public/break_escape/assets', typeFile[type]), 'utf8'));
const instance = { cache: { tilemap: { get: (t) => ({ json: mapOf(t) }) } } };

for (const [m, dirName] of Object.entries(SCENARIOS)) {
    test(`${m} (${dirName}): real room placement, every cell in exactly one fill`, { skip }, (t) => {
        const sc = rendered[dirName];
        window.gameScenario = sc;
        const positions = roomsMod.calculateRoomPositions(instance);
        const rs = {};
        for (const [id, rd] of Object.entries(sc.rooms)) {
            if (!positions[id]) continue;
            const map = mapOf(rd.type);
            rs[id] = room(positions[id].x, positions[id].y, map.width, map.height);
        }
        const stackedIds = Object.entries(rs).filter(([, r]) => stacking.isStackedWidthTiles(r.map.width)).map(([id, r]) => `${id}@${r.position.x},${r.position.y} ${r.map.width}x${r.map.height}`);
        t.diagnostic(`${m}: ${Object.keys(rs).length} rooms, stacked: ${stackedIds.join('; ') || 'none'}`);
        const bad = badCells(rs);
        assert.deepEqual(bad, [], `cells not held exactly once: ${JSON.stringify(bad.slice(0, 6))}`);
    });
}
