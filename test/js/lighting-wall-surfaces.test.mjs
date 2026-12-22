// Wall surfaces (systems/lighting.js wallSurfaces, wallRegions, capColor, drawDoorShades). Reduced design
// (tmp/handover/eh-art/work/walllight/DESIGN.md): the room fill is unchanged and pools still run up the wall
// face; only the wall tops (caps) are painted over after the door spill, and a shut shared door in a darker
// west room's wall is shaded to that wall's level.
// Run with: node test/js/lighting-wall-surfaces.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const T = 32;
globalThis.window = globalThis;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Scenes: { Events: { UPDATE: 'update' } },
    Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class {} } };
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
console.log = () => {}; console.warn = () => {}; console.error = () => {};

// lighting.js needs its imports re-pointed (same copy list as lighting-fill-coverage.test.mjs)
const dir = mkdtempSync(join(tmpdir(), 'lighting-wall-'));
for (const [out, src] of [['npc-sprite-style', 'systems/npc-sprite-style.js'], ['room-hearing', 'systems/room-hearing.js'], ['workstation-state', 'systems/workstation-state.js'],
    ['npc-los', 'systems/npc-los.js'], ['constants', 'utils/constants.js'], ['conditional-text', 'utils/conditional-text.js']]) {
    writeFileSync(join(dir, `${out}.mjs`), readFileSync(join(js, src), 'utf8').replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
}
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(join(js, 'systems/lighting.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants.mjs'").replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
    .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'").replace("'./room-hearing.js'", "'./room-hearing.mjs'")
    .replace("'./workstation-state.js'", "'./workstation-state.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'"));
const { LightingSystem, wallRegions, capColor, shadeTint } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

const room = (x, y, w, h) => ({ position: { x, y }, map: { width: w, height: h, widthInPixels: w * T, heightInPixels: h * T }, doorSprites: [] });
const spec = (s) => Object.fromEntries(Object.entries(s).map(([id, [x, y, w, h]]) => [id, room(x, y, w, h)]));
const area = (ps) => ps.reduce((s, p) => s + p.w * p.h, 0);
const inside = (ps, x, y) => ps.filter(p => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
const lumaOf = (c) => (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255;
const surfaces = (rs, id, live = Object.keys(rs), cells = []) => {
    window.rooms = rs;
    const sys = Object.create(LightingSystem.prototype);
    return sys.wallSurfaces(id, new Set(live), cells);
};

// ---- the partition: floor, face and cap together are drawnAreas exactly ----------------------------------------
const LAYOUTS = {
    single: { a: [0, 0, 10, 8] },
    'stacked pair': { a: [0, 0, 11, 10], b: [320, 0, 11, 10] },
    'E taller south (L-shaped E fill)': { a: [0, 0, 11, 6], b: [320, 0, 11, 14] },
    'north/south pair': { n: [0, 0, 10, 10], s: [0, 256, 10, 10] },
    '3-chain, middle offset': { a: [0, 0, 11, 10], b: [320, 64, 11, 10], c: [640, -64, 11, 10] },
};

test('partition: floor + face + cap cover each room\'s drawnAreas exactly once, in every layout', () => {
    for (const [name, l] of Object.entries(LAYOUTS)) {
        const rs = spec(l);
        for (const id of Object.keys(rs)) {
            const s = surfaces(rs, id);
            const parts = [...s.floor, ...s.face, ...s.cap];
            assert.equal(area(parts), area(s.fill), `${name} ${id}: same area`);
            for (const p of s.fill) {
                for (let y = p.y + 1; y < p.y + p.h; y += 7) {
                    for (let x = p.x + 1; x < p.x + p.w; x += 5) assert.equal(inside(parts, x, y).length, 1, `${name} ${id}: (${x},${y}) in one surface`);
                }
            }
        }
    }
});

test('partition with a dormant west room: E\'s extra column cells are cut by W\'s geometry (face then cap)', () => {
    const rs = spec(LAYOUTS['stacked pair']);
    const s = surfaces(rs, 'b', ['b']);
    assert.equal(area([...s.floor, ...s.face, ...s.cap]), area(s.fill));
    // W's east face x 320..342, W's east cap 342..352, at a row below the back wall
    assert.equal(inside(s.face, 330, 160).length, 1, 'column face is W\'s east face');
    assert.equal(inside(s.cap, 346, 160).length, 1, 'column cap is W\'s east cap');
    assert.equal(inside(s.cap, 346, 160)[0].room, 'a');
});

test('geometry: back wall cap 0..12 and face 12..64; west cap 0..12 and face 12..32; east face w-32..w-10, cap w-10..w', () => {
    const s = surfaces(spec(LAYOUTS.single), 'a');
    assert.equal(inside(s.cap, 100, 6).length, 1); assert.equal(inside(s.face, 100, 12).length, 1); assert.equal(inside(s.face, 100, 63).length, 1);
    assert.equal(inside(s.floor, 100, 64).length, 1);
    assert.equal(inside(s.cap, 6, 150).length, 1); assert.equal(inside(s.face, 20, 150).length, 1); assert.equal(inside(s.floor, 32, 150).length, 1);
    assert.equal(inside(s.face, 290, 150).length, 1); assert.equal(inside(s.cap, 312, 150).length, 1); assert.equal(inside(s.floor, 287, 150).length, 1);
    assert.equal(inside(s.floor, 100, 250).length, 1, 'a south wall with no south neighbour stays floor');
});

test('stacked/shared column: W\'s face (west 22 px) plus one cap (east 10 px); E has no wall there', () => {
    const rs = spec(LAYOUTS['stacked pair']);
    const a = surfaces(rs, 'a'), b = surfaces(rs, 'b');
    for (const y of [100, 200, 300]) {
        assert.equal(inside(a.face, 320, y).length + inside(a.face, 341, y).length, 2, `face 320..342 at ${y}`);
        assert.equal(inside(a.cap, 342, y).length + inside(a.cap, 351, y).length, 2, `cap 342..352 at ${y}`);
        for (const s of [b.floor, b.face, b.cap]) assert.equal(inside(s, 336, y).length, 0, 'b draws nothing in the column');
    }
    assert.equal(inside(a.cap, 346, 160)[0].nb, 'b', 'the column cap separates a from b');
});

test('north/south pair: the south room\'s back wall is its own, its cap separates it from the north room', () => {
    const rs = spec(LAYOUTS['north/south pair']);
    const s = surfaces(rs, 's');
    assert.equal(inside(s.cap, 100, 260).length, 1);
    assert.equal(inside(s.cap, 100, 260)[0].nb, 'n');
    assert.equal(inside(s.face, 100, 300).length, 1);
    const n = surfaces(rs, 'n');
    assert.equal(inside([...n.floor, ...n.face, ...n.cap], 100, 280).length, 0, 'the north room leaves the strip');
});

test('sloped door column: the wedge L..L+19 is W\'s face, the strip L+22..L+31 is cap, the door cell is no cap', () => {
    const rs = spec(LAYOUTS['stacked pair']);
    const L = 320, dy = 160;
    const cell = { pieces: [{ x: L, y: dy - 48, w: 32, h: 64 }], rooms: ['a', 'b'], by: 'a', color: 0, westId: 'a', open: false };
    const s = surfaces(rs, 'a', ['a', 'b'], [cell]);
    for (const y of [dy - 144, dy - 80, dy + 40]) {
        for (let x = L; x <= L + 19; x++) assert.equal(inside(s.face, x, y).length, 1, `wedge (${x},${y}) is face`);
        for (let x = L + 22; x <= L + 31; x++) assert.equal(inside(s.cap, x, y).length, 1, `strip (${x},${y}) is cap`);
    }
    for (let y = dy - 48; y < dy + 16; y += 8) assert.equal(inside(s.cap, L + 26, y).length, 0, `door cell row ${y}: no cap (the lintel gap)`);
});

test('a north/south doorway keeps its light: no cap over the 32x64 arch', () => {
    const rs = spec(LAYOUTS['north/south pair']);
    rs.s.doorSprites.push({ doorProperties: { roomId: 's', connectedRoom: 'n', direction: 'north', worldX: 160, worldY: 288 } });
    const s = surfaces(rs, 's');
    assert.equal(inside(s.cap, 160, 260).length, 0, 'no cap on the arch');
    assert.equal(inside(s.cap, 100, 260).length, 1, 'cap either side');
    assert.equal(inside(s.cap, 200, 260).length, 1);
});

test('an outdoor open side has no wall', () => {
    const rs = spec(LAYOUTS.single);
    window.gameScenario = { rooms: { a: { outdoor: { openSides: ['north'] } } } };
    try {
        const s = surfaces(rs, 'a');
        assert.equal(inside([...s.cap, ...s.face], 100, 6).length, 0);
        assert.equal(inside(s.floor, 100, 30).length, 1);
    } finally { window.gameScenario = undefined; }
    assert.deepEqual(wallRegions({ x: 0, y: 0, w: 320, h: 256 }, new Set(['north', 'west', 'east'])), []);
});

test('cached: a second call with the same rooms and door cells returns the same object (no per-redraw allocation)', () => {
    const rs = spec(LAYOUTS['stacked pair']);
    window.rooms = rs;
    const sys = Object.create(LightingSystem.prototype);
    const live = new Set(['a', 'b']);
    const s1 = sys.wallSurfaces('a', live, []);
    assert.strictEqual(sys.wallSurfaces('a', live, []), s1);
    const s2 = sys.wallSurfaces('b', new Set(['b']), []);
    assert.notStrictEqual(sys.wallSurfaces('b', live, []), s2, 'W going live changes b\'s pieces');
});

// ---- cap colour -------------------------------------------------------------------------------------------
test('capColor: CAP_K of its own ambient; lifts toward a brighter neighbour, never down, never past the brighter floor', () => {
    const lit = 0xc4cad8, dark = 0x101424;
    assert.equal(capColor(lit), capColor(lit, dark), 'a lit room\'s cap is not pulled down by a dark neighbour');
    assert.ok(lumaOf(capColor(dark, lit)) > lumaOf(capColor(dark)), 'a dark room\'s cap lifts toward a lit neighbour');
    for (const [own, nb] of [[lit, dark], [dark, lit], [lit, lit], [dark, dark], [0x804020, 0x2040a0]]) {
        const c = capColor(own, nb);
        for (const s of [16, 8, 0]) assert.ok(((c >> s) & 255) <= Math.max((own >> s) & 255, (nb >> s) & 255), `channel ${s} of ${c.toString(16)} not past the brighter floor`);
        assert.ok(lumaOf(c) <= Math.max(lumaOf(own), lumaOf(nb)));
    }
    assert.equal(shadeTint(0xffffff, 0x808080), 0x808080);
    assert.equal(shadeTint(0x404040, 0x808080), 0xffffff, 'never brightens');
});

// ---- a redraw: caps last, shades only where they should be -------------------------------------------------
const ADD = 1, MULTIPLY = 2, RESX = 0.5, BLOCK = 16, OX = -64, OY = -64;
function redraw({ aLevel, bLevel, open = false, live = ['a', 'b'], extraWall = false }) {
    const rs = spec(LAYOUTS['stacked pair']);
    const dp = (id, from, direction) => ({ doorProperties: { roomId: id, connectedRoom: from, direction, worldX: 336, worldY: 160, shared: true, open } });
    rs.b.doorSprites.push(dp('b', 'a', 'west'));
    if (!open) rs.a.doorSprites.push(dp('a', 'b', 'east'));
    const log = [];
    const rt = {
        x: 0, y: 0, width: 2000, height: 1000, displayWidth: 4000, displayHeight: 4000,
        setPosition() {}, clear() {}, beginDraw() {}, endDraw() {},
        stamp(key, frame, x, y, o) { log.push({ key, x: x / RESX + OX, y: y / RESX + OY, w: (o.scaleX ?? 0) * BLOCK / RESX, h: (o.scaleY ?? 0) * BLOCK / RESX, blend: o.blendMode, tint: o.tint, scale: o.scale }); return rt; },
    };
    const sys = Object.create(LightingSystem.prototype);
    sys.scene = { cameras: { main: { worldView: { x: 0, y: 0, right: 1000, bottom: 340 } } } };
    sys.config = {}; sys.flashes = new Map(); sys.reducedMotion = true; sys.tmpCentre = { x: 0, y: 0 }; sys.lightMap = rt;
    sys.stripCmds = []; sys.stripCmdCount = 0; sys.stripNorth = new Set(); sys.stripSegments = []; sys.stripDebug = { at: 0, segments: [] };
    const mk = (id, level, lights) => ({ roomId: id, level, on: level > 0, panels: [], emitters: [], panelAdd: 0, glowLitFade: 0, darkAmbient: 0x101424, litAmbient: 0xc4cad8, panelColor: 0xffffff, extraLights: lights });
    // a: a lamp on its back wall face (wall-mounted) and a pool on the cap row; b: a floor lamp
    sys.rooms = new Map([['a', mk('a', aLevel, [{ x: 100, y: 40, radius: 40, color: 0xffffff, intensity: 1 }, ...(extraWall ? [{ x: 200, y: 6, radius: 30, color: 0xffffff, intensity: 1 }] : [])])], ['b', mk('b', bLevel, [{ x: 500, y: 200, radius: 40, color: 0xffffff, intensity: 1 }])]]);
    for (const m of ['subscribe', 'checkNpcMotion', 'resolveRoomVariant', 'updatePanels', 'refreshEmitters', 'stampNpcGlows', 'updateAtmosphere', 'stampNpcTorches']) sys[m] = () => {};
    sys.roomLevel = (s) => s.level;
    sys.collectFigures = () => [];
    const dormant = ['a', 'b'].filter(id => !live.includes(id));
    window.rooms = rs; window.player = null; window.currentPlayerRoom = null; window.behindWallFade = undefined; window.gameState = { globalVariables: {} };
    window.roomDormancy = { isDormant: (id) => dormant.includes(id) };
    sys.update(1000);
    window.roomDormancy = undefined;
    return { log: log.slice(1), sys };
}
const isCap = (e) => e.key === 'be_light_shade' && e.blend === undefined;
const isShade = (e) => e.key === 'be_light_shade' && e.blend === MULTIPLY;

test('caps are drawn last, after every ADD, and none on the base white', () => {
    for (const [aLevel, bLevel] of [[1, 0], [0, 1], [0, 0], [1, 1]]) {
        const { log } = redraw({ aLevel, bLevel, extraWall: true });
        const caps = log.map((e, i) => [e, i]).filter(([e]) => isCap(e));
        assert.ok(caps.length >= 6, `${aLevel}/${bLevel}: caps drawn (${caps.length})`);
        const lastAdd = log.slice(0, -1).map((e, i) => [e, i]).filter(([e]) => e.blend === ADD).pop()[1];
        assert.ok(caps[0][1] > lastAdd, `${aLevel}/${bLevel}: first cap after the last light`);
        // the pool at (200, 6) lands on a's cap: a cap stamp covers it after it
        const over = caps.filter(([e]) => 200 >= e.x && 200 < e.x + e.w && 6 >= e.y && 6 < e.y + e.h);
        assert.equal(over.length, 1, 'the cap at (200, 6) is painted once');
    }
});

test('the wall-mounted lamp on the face still lights it: no cap or fill after it at the face', () => {
    const { log } = redraw({ aLevel: 0, bLevel: 0 });
    const lamp = log.findIndex(e => e.blend === ADD && Math.abs(e.x - 100) < 1 && Math.abs(e.y - 40) < 1);
    assert.ok(lamp > 0);
    const after = log.slice(lamp + 1).filter(e => (e.key === 'be_light_block' || isCap(e)) && 100 >= e.x && 100 < e.x + e.w && 40 >= e.y && 40 < e.y + e.h);
    assert.deepEqual(after, [], 'nothing covers the face pool');
});

test('cap colours: a lit room\'s caps are CAP_K of its ambient; a dark room\'s column cap lifts toward the lit east room', () => {
    let { log } = redraw({ aLevel: 1, bLevel: 1 });
    for (const e of log.filter(isCap)) assert.equal(e.tint, capColor(0xc4cad8, 0xc4cad8));
    ({ log } = redraw({ aLevel: 0, bLevel: 1 }));
    const col = log.filter(isCap).find(e => e.x === 342 && e.y <= 100 && e.y + e.h > 100);
    assert.ok(col, 'a\'s column cap');
    assert.equal(col.tint, capColor(0x101424, 0xc4cad8));
    assert.ok(lumaOf(col.tint) > lumaOf(capColor(0x101424)));
});

test('door shade: only a shut door, W visible and darker than the door fill; tint takes the cell to W\'s ambient', () => {
    let { log } = redraw({ aLevel: 0, bLevel: 1 });
    const shades = log.filter(isShade);
    assert.equal(shades.length, 1, 'shut, W darker: one shade');
    assert.deepEqual([shades[0].x, shades[0].y, shades[0].w, shades[0].h], [320, 144, 32, 32]);
    assert.equal(shades[0].tint, shadeTint(0xc4cad8, 0x101424));
    const lastShade = log.indexOf(shades[0]);
    assert.ok(log.findIndex(isCap) > lastShade, 'shade before the caps');
    assert.equal(redraw({ aLevel: 0, bLevel: 1, open: true }).log.filter(isShade).length, 0, 'open: no shade');
    assert.equal(redraw({ aLevel: 1, bLevel: 0 }).log.filter(isShade).length, 0, 'W brighter: no shade');
    assert.equal(redraw({ aLevel: 1, bLevel: 1 }).log.filter(isShade).length, 0, 'equal: no shade');
    assert.equal(redraw({ aLevel: 0, bLevel: 1, live: ['b'] }).log.filter(isShade).length, 0, 'W not drawn: no shade');
});

test('the room fill is unchanged: same block stamps as drawnAreas, door cell filled once before every light', () => {
    const { log, sys } = redraw({ aLevel: 0, bLevel: 1 });
    const fills = log.filter(e => e.key === 'be_light_block' && e.blend !== ADD);   // not the closing black ADD
    const cell = fills.filter(e => 336 >= e.x && 336 < e.x + e.w && 160 >= e.y && 160 < e.y + e.h);
    assert.equal(cell.length, 1);
    assert.ok(log.indexOf(cell[0]) < log.findIndex(e => e.blend === ADD));
    const pieces = ['a', 'b'].reduce((n, id) => n + sys.wallSurfaces(id, new Set(['a', 'b']), sys.sharedDoorCells([...sys.rooms.values()], (s) => s.drawAmbient)).fill.length, 0);
    assert.equal(fills.length, pieces + 1, 'one block per drawnAreas piece plus the door cell');
});
