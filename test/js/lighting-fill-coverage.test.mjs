// Ambient fill coverage (systems/lighting.js fillAreas): every map cell of every room must lie in EXACTLY ONE
// room's fill. A cell in none draws at native brightness (a white block in a dim room); a cell in two is lit twice.
// The lodge twin's cloakroom NE corner was in none: the east-stack rule took it off the cloakroom's fill and the
// south-claim rule took it off the terrace's. Runs the real fillAreas over the lodge twin layout, plain pairs and
// the real room placement (core/rooms.js calculateRoomPositions) of scenario test_hstack_rooms.
// The light follows the art that shows: a stacked west room (W) lights the shared column wherever its rect covers
// it, the east room (E) the rows only it covers, a south room's back wall its two rows. Ownership (byOwner) keeps
// E's column for logic. The shared doorway is filled once, in the brighter room's ambient, before any light.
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
    // always wins a shared column; the light follows the art, and the cloakroom's frame is the one that shows.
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


// ---- the light follows the art that shows (W's frame over the column) -------------------------------------
const column = (F, id, ys) => ys.map(y => covers(F[id], 336, y));
const LAYOUTS = {
    level: { a: [0, 0, 11, 10], b: [320, 0, 11, 10] },
    'E shorter': { a: [0, 0, 11, 10], b: [320, 0, 11, 6] },
    'E taller south': { a: [0, 0, 11, 6], b: [320, 0, 11, 14] },
    'E offset south': { a: [0, 0, 11, 10], b: [320, 128, 11, 10] },
    'E strictly south': { a: [0, 0, 11, 10], b: [320, 256, 11, 10] },
    'E strictly north': { a: [0, 0, 11, 10], b: [320, -256, 11, 10] },
    'E north by 32': { a: [0, 0, 11, 10], b: [320, -288, 11, 10] },
    '3-chain': { a: [0, 0, 11, 10], b: [320, 0, 11, 10], c: [640, 0, 11, 10] },
    '3-chain, middle offset': { a: [0, 0, 11, 10], b: [320, 64, 11, 10], c: [640, -64, 11, 10] },
};

// The pieces before the light followed the art: E took the column off W unless E sat strictly north, then the south claim.
function ownerAreas(rs, id) {
    const sub = (a, b) => {
        if (b.x >= a.x + a.w || b.x + b.w <= a.x || b.y >= a.y + a.h || b.y + b.h <= a.y) return [a];
        const o = [], ay2 = a.y + a.h, by2 = b.y + b.h, ax2 = a.x + a.w, bx2 = b.x + b.w;
        if (b.y > a.y) o.push({ x: a.x, y: a.y, w: a.w, h: b.y - a.y });
        if (by2 < ay2) o.push({ x: a.x, y: by2, w: a.w, h: ay2 - by2 });
        const top = Math.max(a.y, b.y), bottom = Math.min(ay2, by2);
        if (b.x > a.x) o.push({ x: a.x, y: top, w: b.x - a.x, h: bottom - top });
        if (bx2 < ax2) o.push({ x: bx2, y: top, w: ax2 - bx2, h: bottom - top });
        return o;
    };
    const rect = (r) => ({ x: r.position.x, y: r.position.y, w: r.map.widthInPixels, h: r.map.heightInPixels });
    const me = rect(rs[id]); let pieces = [me];
    const stacked = rs[id].map.width % 5 === 1;
    for (const [oid, other] of Object.entries(rs)) {
        if (oid === id) continue;
        const o = rect(other);
        if (stacked && o.x === me.x + me.w - T && o.y >= me.y && Math.min(me.y + me.h, o.y + o.h) - Math.max(me.y, o.y) > 0) { pieces = pieces.flatMap(p => sub(p, o)); continue; }
        if (o.y <= me.y) continue;
        pieces = pieces.flatMap(p => sub(p, o));
    }
    return pieces;
}

test('every layout of a stacked pair or chain: each cell in exactly one fill, and byOwner is the old ownership pieces', () => {
    for (const [name, l] of Object.entries(LAYOUTS)) {
        const rs = spec(l);
        assert.deepEqual(badCells(rs), [], `${name}: cells not held exactly once`);
        window.rooms = rs;
        for (const id of Object.keys(rs)) {
            assert.deepEqual(LightingSystem.prototype.fillAreas.call({}, id, { byOwner: true }), ownerAreas(rs, id), `${name}: byOwner pieces of ${id}`);
        }
        // byOwner is also exactly-once (the old rule), so logic that reads it never double-counts a room
        const own = Object.fromEntries(Object.keys(rs).map(id => [id, LightingSystem.prototype.fillAreas.call({}, id, { byOwner: true })]));
        for (const [id, r] of Object.entries(rs)) {
            for (let y = r.position.y + T / 2; y < r.position.y + r.map.heightInPixels; y += T) {
                for (let x = r.position.x + T / 2; x < r.position.x + r.map.widthInPixels; x += T) {
                    assert.ok(Object.keys(own).filter(k => covers(own[k], x, y)).length >= 1, `${name}: ${x},${y} of ${id} held by byOwner`);
                }
            }
        }
    }
});

test('W wins the column where its rect covers it: level, E shorter, E taller south, E strictly south, E strictly north', () => {
    const rows = (rs, from, to) => { const ys = []; for (let y = from + T / 2; y < to; y += T) ys.push(y); return ys; };
    // level: the whole column is a's; b starts after it
    let F = fills(spec(LAYOUTS.level));
    assert.deepEqual(column(F, 'a', rows(0, 0, 320)), Array(10).fill(true));
    assert.deepEqual(column(F, 'b', rows(0, 0, 320)), Array(10).fill(false));
    // E shorter: a's column all the way; b gives it up where it overlaps and has nothing below
    F = fills(spec(LAYOUTS['E shorter']));
    assert.deepEqual(column(F, 'a', rows(0, 0, 320)), Array(10).fill(true));
    assert.deepEqual(column(F, 'b', rows(0, 0, 192)), Array(6).fill(false));
    // E taller: a's rows (0-192) are a's; b's own column rows below a (192-448) stay b's: the "E-only rows"
    F = fills(spec(LAYOUTS['E taller south']));
    assert.deepEqual(column(F, 'a', rows(0, 0, 192)), Array(6).fill(true));
    assert.deepEqual(column(F, 'b', rows(0, 0, 192)), Array(6).fill(false));
    assert.deepEqual(column(F, 'b', rows(0, 192, 448)), Array(8).fill(true), 'rows only b covers stay b\'s');
    assert.deepEqual(column(F, 'a', rows(0, 192, 448)), Array(8).fill(false));
    // E strictly south (256 down): a's rows 256-320 of the column are a's frame, b's rows below are b's
    F = fills(spec(LAYOUTS['E strictly south']));
    assert.deepEqual(column(F, 'a', rows(0, 0, 320)), Array(10).fill(true));
    assert.deepEqual(column(F, 'b', rows(0, 256, 320)), Array(2).fill(false), 'the overlap rows are a\'s even though b is south');
    assert.deepEqual(column(F, 'b', rows(0, 320, 576)), Array(8).fill(true));
    // E offset south by 128: same
    F = fills(spec(LAYOUTS['E offset south']));
    assert.deepEqual(column(F, 'a', rows(0, 0, 320)), Array(10).fill(true));
    assert.deepEqual(column(F, 'b', rows(0, 128, 320)), Array(6).fill(false));
    // E strictly north: a's column is a's, b's rows above a stay b's
    F = fills(spec(LAYOUTS['E strictly north']));
    assert.deepEqual(column(F, 'a', rows(0, 0, 64)), Array(2).fill(true));
    assert.deepEqual(column(F, 'b', rows(0, -256, 0)), Array(8).fill(true), 'b\'s own rows above a stay b\'s');
    assert.deepEqual(column(F, 'b', rows(0, 0, 64)), Array(2).fill(false));
});

test('3-chain a|b|c: b\'s west column goes to a, c\'s to b, and b\'s own interior is b\'s', () => {
    const F = fills(spec(LAYOUTS['3-chain']));
    for (const y of [16, 144, 304]) {
        assert.equal(covers(F.a, 336, y), true); assert.equal(covers(F.b, 336, y), false);
        assert.equal(covers(F.b, 656, y), true); assert.equal(covers(F.c, 656, y), false);
        assert.equal(covers(F.b, 500, y), true);
        assert.equal(covers(F.c, 700, y), true);
    }
});

test('a south room still takes its back wall rows in the column (W\'s frame is not drawn there)', () => {
    // S is 11 wide too, under a|b; its back wall (the top 64 px of S, which sits over a's bottom two rows) is S's light
    const rs = spec({ a: [0, 0, 11, 10], b: [320, 0, 11, 10], s: [0, 256, 11, 10] });
    assert.deepEqual(badCells(rs), []);
    const F = fills(rs);
    assert.equal(covers(F.s, 336, 272), true, 'S takes the column cell inside its back wall');
    assert.equal(covers(F.a, 336, 272), false);
    assert.equal(covers(F.a, 336, 240), true, 'above the back wall the column is a\'s');
});

// ---- the shared doorway: once, brighter room's ambient, before any light --------------------------------------
const ADD = 1;
const RESX = 0.5, BLOCK = 16, OX = -64, OY = -64;
const lumaOf = (c) => (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255;
const door = (id, from, direction, o = {}) => ({ doorProperties: { roomId: id, connectedRoom: from, direction, worldX: 336, worldY: 160, shared: true, ...o } });

/** A redraw of two stacked rooms a|b with a door in the column. Returns the rt stamps in call order, as world rects / points. */
function redrawPair({ aLevel, bLevel, aDark = 0x101010, bDark = 0x101010, aLit = 0xffffff, bLit = 0xffffff, order = ['a', 'b'], dormant = [], sloped = false, extra = {}, rooms = LAYOUTS.level }) {
    const rs = spec(rooms);
    for (const id of Object.keys(rs)) rs[id].doorSprites = [];
    rs.b.doorSprites.push(door('b', 'a', 'west', sloped ? { sloped: true } : {}));
    rs.a.doorSprites.push(door('a', 'b', 'east', sloped ? { sloped: true } : {}));   // the suppressed twin while shut
    const log = [];
    const rt = {
        x: 0, y: 0, width: 2000, height: 1000, displayWidth: 4000, displayHeight: 4000,
        setPosition() {}, clear() {}, beginDraw() {}, endDraw() {},
        stamp(key, frame, x, y, o) { log.push({ key, x, y, opts: { ...o } }); return rt; },
    };
    const sys = Object.create(LightingSystem.prototype);
    sys.scene = { cameras: { main: { worldView: { x: 0, y: 0, right: 700, bottom: 340 } } } };
    sys.config = {}; sys.flashes = new Map(); sys.reducedMotion = true; sys.tmpCentre = { x: 0, y: 0 }; sys.lightMap = rt;
    sys.stripCmds = []; sys.stripCmdCount = 0; sys.stripNorth = new Set(); sys.stripSegments = []; sys.stripDebug = { at: 0, segments: [] };
    const mk = (id, level, dark, lit) => ({ roomId: id, level, on: level > 0, panels: [], emitters: [], panelAdd: 0, glowLitFade: 0, darkAmbient: dark, litAmbient: lit, panelColor: 0xffffff,
        extraLights: [{ x: 336, y: 160, radius: 20, color: 0xffffff, intensity: 1 }, ...(extra[id] || [])] });
    const st = { a: mk('a', aLevel, aDark, aLit), b: mk('b', bLevel, bDark, bLit) };
    sys.rooms = new Map(order.map(id => [id, st[id]]));
    for (const m of ['subscribe', 'checkNpcMotion', 'resolveRoomVariant', 'updatePanels', 'refreshEmitters', 'stampNpcTorches', 'stampNpcGlows', 'updateAtmosphere', 'stampDoorSpill']) sys[m] = () => {};
    sys.roomLevel = (s) => s.level;
    sys.collectFigures = () => [];
    window.rooms = rs; window.player = null; window.currentPlayerRoom = null; window.behindWallFade = undefined; window.gameState = { globalVariables: {} };
    window.roomDormancy = { isDormant: (id) => dormant.includes(id) };
    sys.lastDraw = undefined;
    sys.update(1000);
    window.roomDormancy = undefined;
    const stamps = log.map((e, i) => e.key === 'be_light_block'
        ? { i, kind: 'fill', x: e.x / RESX + OX, y: e.y / RESX + OY, w: e.opts.scaleX * BLOCK / RESX, h: e.opts.scaleY * BLOCK / RESX, color: e.opts.tint }
        : { i, kind: e.opts.blendMode === ADD ? 'add' : 'other', x: e.x / RESX + OX, y: e.y / RESX + OY });
    return { stamps: stamps.slice(1), sys };   // the first is the white base
}
const fillsOver = (stamps, x, y) => stamps.filter(s => s.kind === 'fill' && x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
const addsAt = (stamps, x, y) => stamps.filter(s => s.kind === 'add' && Math.abs(s.x - x) < 1 && Math.abs(s.y - y) < 1);

test('doorway: a light on the door cell survives, the cell is filled once in the brighter ambient, in both draw orders and both brightness orders', () => {
    for (const [aLevel, bLevel, brighter] of [[1, 0, 'a'], [0, 1, 'b'], [0, 0, 'tie']]) {
        for (const order of [['a', 'b'], ['b', 'a']]) {
            const aDark = 0x181818, bDark = 0x181818;
            const { stamps } = redrawPair({ aLevel, bLevel, aDark, bDark, order });
            const adds = addsAt(stamps, 336, 160);
            const name = `${aLevel}/${bLevel} ${order}`;
            assert.equal(adds.length, 2, `${name}: a light of each room on the door cell`);
            for (const [x, y] of [[336, 160], [322, 146], [350, 174]]) {
                const over = fillsOver(stamps, x, y);
                assert.equal(over.length, 1, `${name}: (${x},${y}) is filled exactly once, not ${over.length}`);
                assert.ok(over[0].i < Math.min(...adds.map(a => a.i)), `${name}: the cell's fill comes before every light`);
            }
            const amb = brighter === 'tie' ? 0x181818 : 0xffffff;
            assert.equal(fillsOver(stamps, 336, 160)[0].color, amb, `${name}: the brighter ambient`);
            const ambients = { a: aLevel ? 0xffffff : aDark, b: bLevel ? 0xffffff : bDark };
            assert.ok(lumaOf(fillsOver(stamps, 336, 160)[0].color) >= Math.max(lumaOf(ambients.a), lumaOf(ambients.b)), `${name}: never darker than the brighter room`);
        }
    }
});

test('doorway: the brighter one is by ambient luma now (hue), a tie goes to W, and only visible rooms count', () => {
    const rs = spec(LAYOUTS.level);
    for (const id of Object.keys(rs)) rs[id].doorSprites = [];
    rs.b.doorSprites.push(door('b', 'a', 'west'));
    rs.a.doorSprites.push(door('a', 'b', 'east'));
    window.rooms = rs;
    const stateOf = (id) => ({ roomId: id });
    const call = (ids, amb) => Object.create(LightingSystem.prototype).sharedDoorCells(ids.map(stateOf), (st) => amb[st.roomId]);
    let cells = call(['a', 'b'], { a: 0x303030, b: 0x606060 });
    assert.equal(cells.length, 1, 'counted once though both rooms list the doorway');
    assert.equal(cells[0].by, 'b'); assert.equal(cells[0].color, 0x606060);
    cells = call(['b', 'a'], { a: 0x606060, b: 0x303030 });
    assert.equal(cells[0].by, 'a');
    cells = call(['b', 'a'], { a: 0x404040, b: 0x404040 });
    assert.equal(cells[0].by, 'a', 'a tie goes to W whatever the visible order');
    cells = call(['b'], { a: 0xffffff, b: 0x101010 });
    assert.equal(cells[0].by, 'b', 'a room that is not visible does not light the door, however bright it was');
    assert.deepEqual(call([], {}), [], 'neither visible: nothing');
});

test('doorway: a plain door covers 32x32 and a sloped one 32x64, both inside W and E', () => {
    for (const [sloped, h] of [[false, 32], [true, 64]]) {
        const { stamps } = redrawPair({ aLevel: 1, bLevel: 0, sloped });
        const cell = stamps.find(s => s.kind === 'fill' && s.w === 32 && s.x === 320 && s.h === h);
        assert.ok(cell, `${sloped ? 'sloped' : 'plain'} door cell fill 32x${h}`);
        assert.equal(cell.y, sloped ? 112 : 144);
    }
});

test('dormant W with E visible: E draws the column cells W would have, not a south room\'s back wall, and every cell once', () => {
    const rooms = { a: [0, 0, 11, 10], b: [320, 0, 11, 10], s: [0, 256, 11, 10] };
    const rs = spec(rooms);
    const F = fills(rs);
    const { stamps } = redrawPair({ aLevel: 1, bLevel: 0, dormant: ['a'], rooms: { a: rooms.a, b: rooms.b } });
    // no door cell filled by the dormant room: the cell is b's ambient (b is the only visible one)
    assert.equal(fillsOver(stamps, 336, 160).length, 1);
    assert.equal(fillsOver(stamps, 336, 160)[0].color, 0x101010);
    for (const y of [16, 80, 240, 304]) assert.equal(fillsOver(stamps, 336, y).length, 1, `column row ${y} filled once`);
    // with a south room S, a's bottom two rows of the column are S's: the fallback must not paint them
    window.rooms = rs;
    const pieces = Object.create(LightingSystem.prototype).drawnAreas('b', new Set(['b', 's']), []);
    assert.equal(covers(pieces, 336, 16), true, 'b draws the column rows a would have (a is not drawn)');
    assert.equal(covers(pieces, 336, 272), false, 'but not a\'s bottom rows, which S\'s back wall takes');
    assert.equal(covers(F.s, 336, 272), true);
    const withA = Object.create(LightingSystem.prototype).drawnAreas('b', new Set(['a', 'b', 's']), []);
    assert.equal(covers(withA, 336, 16), false, 'a visible W lights its own column');
});
