// Wall surfaces (systems/lighting.js wallSurfaces, wallRegions, capColor, drawDoorShades). Reduced design
// (tmp/handover/eh-art/work/walllight/DESIGN.md): the room fill is unchanged and pools still run up the wall
// face; only the wall tops (caps) are painted over after the door spill, and a shut shared door in a darker
// west room's wall is shaded to that wall's level. At the Full effects level the back-wall faces are also
// refilled after the floor lights, each pool crossing a face's base washes up it, and lights on the back wall go
// on after the refill; Reduced and Off keep the pools up the face.
// Run with: node test/js/lighting-wall-surfaces.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { readPng } from './helpers/read-png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const T = 32;
globalThis.window = globalThis;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Scenes: { Events: { UPDATE: 'update' } },
    Math: { DegToRad: (d) => d * Math.PI / 180, Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class {} } };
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
const { LightingSystem, wallRegions, capColor, shadeTint, faceWashes, washAlpha, poolFalloff, coneFalloff, washTopIndex, minColor } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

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

// A sloped door's wall-top strip as doors.js places it: an image at the door point, texture sd2top_<x>_<y>
const doorStrip = (x, y, shown = true) => ({ active: true, visible: shown, alpha: shown ? 1 : 0, x, y, displayWidth: 32, displayHeight: 192, originX: 0.5, originY: 0.5, depth: 200, texture: { key: `sd2top_${x}_${y}` } });
const sceneWith = (...list) => ({ sys: { displayList: { list } } });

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
    assert.equal(inside(s.floor, 100, 243).length, 1, 'floor down to the bottom wall');
    assert.equal(inside(s.cap, 100, 244)[0]?.side, 'south', 'the bottom wall top (rows h-12..h) is capped with no room below');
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
    for (let y = dy - 48; y < dy + 16; y += 8) assert.equal(inside(s.cap, L + 26, y).length, 0, `door cell row ${y}: no cap (a cell without a gap is all gap)`);
});

test('a shared side door\'s wall top is capped right up to its opening: sloped (gap rows y-36..y-5) and flat, open and shut', () => {
    // look4/slope_c_b.png: the column cap was missing over the whole 32x64 sloped door cell, so it showed bright
    // for 12 px above and 21 px below the gap. Cells come from sharedDoorCells, as in a redraw.
    const L = 320, dy = 160;
    for (const sloped of [true, false]) {
        for (const open of [false, true]) {
            const rs = spec(LAYOUTS['stacked pair']);
            const dp = (id, to, direction) => ({ doorProperties: { roomId: id, connectedRoom: to, direction, worldX: 336, worldY: dy, shared: true, sloped, open } });
            rs.b.doorSprites.push(dp('b', 'a', 'west'));
            if (!open) rs.a.doorSprites.push(dp('a', 'b', 'east'));
            window.rooms = rs;
            const sys = Object.create(LightingSystem.prototype);
            sys.scene = sceneWith(doorStrip(336, dy));
            const cells = sys.sharedDoorCells([{ roomId: 'a', amb: 0x303030 }, { roomId: 'b', amb: 0xc0c0c0 }], (s) => s.amb);
            assert.equal(cells.length, 1);
            const a = sys.wallSurfaces('a', new Set(['a', 'b']), cells), b = sys.wallSurfaces('b', new Set(['a', 'b']), cells);
            const gap0 = sloped ? dy - 36 : dy - 16, gap1 = sloped ? dy - 4 : dy + 16;   // [gap0, gap1)
            const tag = `${sloped ? 'sloped' : 'flat'} ${open ? 'open' : 'shut'}`;
            for (let y = dy - 60; y < dy + 30; y++) {
                // a sloped door's strip columns run on through its opening: capped on every row (no lintel image here to carry it)
                const want = sloped || y < gap0 || y >= gap1 ? 1 : 0;
                for (const x of [L + 22, L + 26, L + 31]) assert.equal(inside(a.cap, x, y).length, want, `${tag}: a's cap at (${x},${y})`);
                if (sloped) for (const x of [L, L + 10, L + 19]) assert.equal(inside(a.cap, x, y).length, 0, `${tag}: the leaf side keeps its light at (${x},${y})`);
                assert.equal(inside(b.cap, L + 26, y).length, 0, `${tag}: b draws no cap in a's column`);
            }
            // every pixel round the door is filled once: a sloped door's opening by the cell, the rest of its frame by a
            for (let y = dy - 60; y < dy + 30; y++) for (let x = L; x < L + 32; x++) {
                const own = inside(cells[0].pieces, x, y).length, rooms = inside(a.fill, x, y).length + inside(b.fill, x, y).length;
                assert.equal(own + rooms, 1, `${tag}: (${x},${y}) filled once`);
                if (!sloped) assert.equal(own, y >= gap0 && y < gap1 ? 1 : 0, `${tag}: the flat cell at (${x},${y})`);
                else if (x >= L + 20) assert.equal(own, 0, `${tag}: the strip columns are a's at (${x},${y})`);
            }
            if (sloped) assert.equal(inside(a.cap, L + 26, dy - 40)[0]?.nb, 'b', `${tag}: the door-row cap separates a from b like the column`);
        }
    }
});

test('a north/south doorway keeps its light below the lintel; the lintel rows (door sprite rows 0..11) are capped like the wall top beside them', () => {
    const rs = spec(LAYOUTS['north/south pair']);
    rs.s.doorSprites.push({ doorProperties: { roomId: 's', connectedRoom: 'n', direction: 'north', worldX: 160, worldY: 288 } });
    const s = surfaces(rs, 's');
    // the arch is x 144..176, y 256..320; its top 12 rows (256..268) are the back wall's cap rows
    const [lintel] = inside(s.cap, 160, 262), [beside] = inside(s.cap, 100, 262);
    assert.ok(lintel, 'the lintel is capped');
    assert.equal(lintel.nb, beside.nb, 'the lintel cap separates the same rooms as the wall top beside it');
    assert.equal(inside(s.cap, 160, 268).length, 0, 'no cap from row 12 of the door sprite down (leaf, lock light)');
    assert.equal(inside(s.cap, 100, 262).length, 1, 'cap either side');
    assert.equal(inside(s.cap, 200, 262).length, 1);
    assert.equal(area(s.cap), area(surfaces(spec(LAYOUTS['north/south pair']), 's').cap), 'the cap is whole across the door');
    // a cap reaching below the lintel (an arch whose door sits 8 px lower) still keeps the opening uncapped
    const rs2 = spec(LAYOUTS['north/south pair']);
    rs2.s.doorSprites.push({ doorProperties: { roomId: 's', connectedRoom: 'n', direction: 'north', worldX: 160, worldY: 280 } });
    const t = surfaces(rs2, 's');
    assert.equal(inside(t.cap, 160, 258).length, 1, 'lintel rows 248..260 capped where they meet the cap');
    assert.equal(inside(t.cap, 160, 263).length, 0, 'opening rows uncapped');
});

test('an outdoor open side has no wall', () => {
    const rs = spec(LAYOUTS.single);
    window.gameScenario = { rooms: { a: { outdoor: { openSides: ['north'] } } } };
    try {
        const s = surfaces(rs, 'a');
        assert.equal(inside([...s.cap, ...s.face], 100, 6).length, 0);
        assert.equal(inside(s.floor, 100, 30).length, 1);
    } finally { window.gameScenario = undefined; }
    assert.deepEqual(wallRegions({ x: 0, y: 0, w: 320, h: 256 }, new Set(['north', 'west', 'east', 'south'])), []);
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
    assert.ok(lumaOf(capColor(dark, lit)) > lumaOf(capColor(dark)), 'a lit room (level 1) lifts toward a brighter neighbour');
    assert.equal(capColor(dark, lit, 1), capColor(dark, lit), 'level 1 is the full lift');
    assert.equal(capColor(dark, lit, 0), capColor(dark), 'a switched-off room\'s cap does not lift');
    const half = capColor(dark, lit, 0.5);
    assert.ok(lumaOf(half) > lumaOf(capColor(dark)) && lumaOf(half) < lumaOf(capColor(dark, lit)), 'switching on: the lift follows the level');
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
// A chainable stand-in for an emitter's glow image (setPosition(...).setDepth(...)...).
const glowImg = () => { const o = new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => o) }); return o; };
// An emitter in room a: object rect (x, top, w, h), def as lighting's emitter defs.
const emitter = (x, top, w, h, def) => ({
    obj: { active: true, visible: true, x, y: top, displayWidth: w, displayHeight: h, originX: 0, originY: 0, depth: top + h, getCenter: (o) => { o.x = x + w / 2; o.y = top + h / 2; return o; } },
    def: { intensity: 1, radius: 40, color: 0xff2020, effect: 'none', ...def }, glow: glowImg(), leds: [], flames: [], ledsMax: 0, stampK: 1, glowK: 1, phase: 0, indicator: false,
});
// A hologram NPC (glowing spriteStyle) whose body centre is (x, y): spriteStyleLight puts its light at y - 20.
const hologram = (x, y) => ({ npcs: new Map([['holo', { id: 'holo', _sprite: { _spriteStyle: { style: { light: { radius: 40, color: 0x66ccff, intensity: 0.8 } }, k: 1 }, active: true, visible: true, alpha: 1, x, y } }]]) });
function redraw({ aLevel, bLevel, open = false, live = ['a', 'b'], extraWall = false, floorPool = false, effects = undefined, emitters = [], npc = null, pools = [], north = null, sloped = false, list = null, torch = null, doorY = 160, view = [0, 0] }) {
    const rs = spec(LAYOUTS['stacked pair']);
    if (north != null) rs.n = room(0, -256, 11, 10);   // over a's back wall (level `north`)
    // x and y matter: a door's light spill is stamped round them (without them it lands at NaN and adds nothing)
    const dp = (id, from, direction) => ({ x: 336, y: doorY, doorProperties: { roomId: id, connectedRoom: from, direction, worldX: 336, worldY: doorY, shared: true, open, sloped } });
    rs.b.doorSprites.push(dp('b', 'a', 'west'));
    if (!open) rs.a.doorSprites.push(dp('a', 'b', 'east'));
    const log = [];
    let ox = OX, oy = OY;   // the light map's world origin, as the redraw sets it
    const rt = {
        x: 0, y: 0, width: 2000, height: 1000, displayWidth: 4000, displayHeight: 4000,
        setPosition(x, y) { ox = x; oy = y; }, clear() {}, beginDraw() {}, endDraw() {},
        stamp(key, frame, x, y, o) { log.push({ key, frame, tx: x, ty: y, x: x / RESX + ox, y: y / RESX + oy, w: (o.scaleX ?? 0) * BLOCK / RESX, h: (o.scaleY ?? 0) * BLOCK / RESX, blend: o.blendMode, tint: o.tint, scale: o.scale, sx: o.scaleX, sy: o.scaleY, angle: o.angle, alpha: o.alpha }); return rt; },
    };
    const sys = Object.create(LightingSystem.prototype);
    sys.scene = { cameras: { main: { worldView: { x: view[0], y: view[1], right: view[0] + 1000, bottom: view[1] + 340 } } }, sys: { displayList: { list: list || [] } } };
    sys.config = {}; sys.flashes = new Map(); sys.reducedMotion = true; sys.tmpCentre = { x: 0, y: 0 }; sys.lightMap = rt;
    sys.stripCmds = []; sys.stripCmdCount = 0; sys.stripNorth = new Set(); sys.stripSegments = []; sys.stripDebug = { at: 0, segments: [] };
    const mk = (id, level, lights) => ({ roomId: id, level, on: level > 0, panels: [], emitters: [], panelAdd: 0, glowLitFade: 0, darkAmbient: 0x101424, litAmbient: 0xc4cad8, panelColor: 0xffffff, extraLights: lights });
    // a: a lamp on its back wall face (wall-mounted) and a pool on the cap row; b: a floor lamp
    sys.rooms = new Map([['a', mk('a', aLevel, [{ x: 100, y: 40, radius: 40, color: 0xffffff, intensity: 1 }, ...(extraWall ? [{ x: 200, y: 6, radius: 30, color: 0xffffff, intensity: 1 }] : []),
        ...(floorPool ? [{ x: 200, y: 80, radius: 40, color: 0xffffff, intensity: 1 }] : []), ...pools])], ['b', mk('b', bLevel, [{ x: 500, y: 200, radius: 40, color: 0xffffff, intensity: 1 }])]]);
    if (north != null) sys.rooms.set('n', mk('n', north, []));
    sys.rooms.get('a').emitters = emitters;
    window.atmosphere = effects ? { effectiveLevel: () => effects } : undefined;
    window.npcManager = npc || undefined;
    // stampNpcGlows runs for real (its order against the face refill is tested); NPC torches are stubbed.
    for (const m of ['subscribe', 'checkNpcMotion', 'resolveRoomVariant', 'updatePanels', 'refreshEmitters', 'updateAtmosphere', 'stampNpcTorches']) sys[m] = () => {};
    sys.hiddenByFigure = () => false;
    sys.figureOverlapsCircle = () => false;
    sys.roomLevel = (s) => s.level;
    sys.collectFigures = () => [];
    const dormant = ['a', 'b'].filter(id => !live.includes(id));
    window.rooms = rs; window.player = torch; window.currentPlayerRoom = torch ? 'a' : null; window.behindWallFade = undefined; window.gameState = { globalVariables: {} };
    let time = 1000;
    // another redraw on the same system (its caches kept), with these rooms awake
    const again = (awake) => {
        const asleep = ['a', 'b'].filter(id => !awake.includes(id));
        window.rooms = rs;
        window.roomDormancy = { isDormant: (id) => asleep.includes(id) };
        log.length = 0;
        sys.update(time += 1000);
        window.roomDormancy = undefined;
        return log.slice(1);
    };
    window.roomDormancy = { isDormant: (id) => dormant.includes(id) };
    sys.update(time);
    window.roomDormancy = undefined;
    window.atmosphere = undefined;
    window.npcManager = undefined;
    return { log: log.slice(1), sys, again, origin: [ox, oy] };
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

test('a sleeping bright room lends no light to the wall tops of the room beside it', () => {
    const tints = (bLevel, live) => redraw({ aLevel: 0.5, bLevel, live }).log.filter(isCap).map(e => e.tint);
    assert.deepEqual(tints(1, ['a']), tints(0, ['a']), 'asleep: its level changes nothing');
    assert.notDeepEqual(tints(1, ['a', 'b']), tints(0, ['a', 'b']), 'awake: it does');
});

test('the wall-mounted lamp on the face still lights it: no cap or fill after it at the face', () => {
    const { log } = redraw({ aLevel: 0, bLevel: 0 });
    const lamp = log.findIndex(e => e.blend === ADD && Math.abs(e.x - 100) < 1 && Math.abs(e.y - 40) < 1);
    assert.ok(lamp > 0);
    const after = log.slice(lamp + 1).filter(e => (e.key === 'be_light_block' || isCap(e)) && 100 >= e.x && 100 < e.x + e.w && 40 >= e.y && 40 < e.y + e.h);
    assert.deepEqual(after, [], 'nothing covers the face pool');
});

test('cap colours: a lit room\'s caps are CAP_K of its ambient; a half-lit room\'s column cap lifts toward the lit east room', () => {
    let { log } = redraw({ aLevel: 1, bLevel: 1 });
    for (const e of log.filter(isCap)) assert.equal(e.tint, capColor(0xc4cad8, 0xc4cad8));
    let sys;
    ({ log, sys } = redraw({ aLevel: 0.5, bLevel: 1 }));
    const col = log.filter(isCap).find(e => e.x === 342 && e.y <= 100 && e.y + e.h > 100);
    assert.ok(col, 'a\'s column cap');
    const own = sys.rooms.get('a').drawAmbient;
    assert.equal(col.tint, capColor(own, 0xc4cad8, 0.5));
    assert.ok(lumaOf(col.tint) > lumaOf(capColor(own)));
});

test('a dark room beside lit rooms: every wall top is CAP_K of its own ambient (no light frame); the lit rooms\' caps are as before', () => {
    // m01 server room: dark a, lit b past its east column, lit n over its back wall. Before, the back cap and the
    // column cap lifted toward the lit rooms while a side with no neighbour stayed dark: a light frame on two sides.
    const { log, sys } = redraw({ aLevel: 0, bLevel: 1, north: 1 });
    const amb = (id) => sys.rooms.get(id).drawAmbient;
    const inA = (e) => e.x >= 0 && e.x + e.w <= 352 && e.y >= 0 && e.y + e.h <= 320;
    const capsA = log.filter(e => isCap(e) && inA(e));
    assert.ok(capsA.some(e => at(e, 100, 6)) && capsA.some(e => at(e, 347, 100)) && capsA.some(e => at(e, 347, 6)), 'back cap, column cap and corner drawn');
    for (const e of capsA) assert.equal(e.tint, capColor(amb('a')), `a's cap at ${e.x},${e.y} is its own colour`);
    const capsB = log.filter(e => isCap(e) && !inA(e) && e.x >= 352);
    assert.ok(capsB.length > 0);
    for (const e of capsB) assert.equal(e.tint, capColor(amb('b'), null), 'b (lit) is not pulled down: CAP_K of its own');
});

test('door shade: only a shut door, W visible and darker than the door fill; tint takes the cell half way to W\'s ambient, so the leaf stays findable', () => {
    let { log } = redraw({ aLevel: 0, bLevel: 1 });
    const shades = log.filter(isShade);
    assert.equal(shades.length, 1, 'shut, W darker: one shade');
    assert.deepEqual([shades[0].x, shades[0].y, shades[0].w, shades[0].h], [320, 144, 32, 32]);
    assert.equal(shades[0].tint, shadeTint(0xc4cad8, 0x6a6f7e));   // half way between the two rooms' light
    const lastShade = log.indexOf(shades[0]);
    assert.ok(log.findIndex(isCap) > lastShade, 'shade before the caps');
    assert.equal(redraw({ aLevel: 0, bLevel: 1, open: true }).log.filter(isShade).length, 0, 'open: no shade');
    assert.equal(redraw({ aLevel: 1, bLevel: 0 }).log.filter(isShade).length, 0, 'W brighter: no shade');
    assert.equal(redraw({ aLevel: 1, bLevel: 1 }).log.filter(isShade).length, 0, 'equal: no shade');
    assert.equal(redraw({ aLevel: 0, bLevel: 1, live: ['b'] }).log.filter(isShade).length, 0, 'W not drawn: no shade');
});

test('door shade on a sloped door: over the opening only, so W\'s wall round it is not darkened twice', () => {
    const { log, sys } = redraw({ aLevel: 0, bLevel: 1, sloped: true, list: [doorStrip(336, 160)] });
    const shades = log.filter(isShade);
    const [cell] = sys.sharedDoorCells([...sys.rooms.values()], (s) => s.drawAmbient);
    assert.deepEqual(shades.map(e => [e.x, e.y, e.w, e.h]), cell.pieces.map(q => [q.x, q.y, q.w, q.h]));
    // and on the finished map, beside and above the leaf is as dark as the wall well above the door
    const wall = mapLight(log, 326, 90);
    for (const [x, y] of [[321, 113], [330, 113], [338, 113], [322, 130], [338, 170], [330, 174]]) assert.deepEqual(mapLight(log, x, y), wall, `(${x},${y})`);
    assert.ok(mapLight(log, 330, 150)[0] > wall[0] + 40, 'the leaf still stands out');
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

// ---- Full effects level: face refill, washes, wall lights after; Reduced and Off unchanged ---------------------
const isFace = (e) => e.key === 'be_light_face';
const isWash = (e) => /^be_light_wash/.test(e.key);
// A wash stamps a frame of columns c0..c1, and rows r0..r1 when not all (named c<c0>_<c1>[_r<r0>_<r1>]), of a 256x64
// texture: its size from that, not BLOCK.
const sizeOf = (e) => {
    if (!isWash(e)) return e;
    const [c0, c1, r0 = 0, r1 = 64] = e.frame.replace(/[cr]/g, '').split('_').map(Number);
    return { ...e, r0, r1, w: (e.sx * (c1 - c0)) / RESX, h: (e.sy * (r1 - r0)) / RESX };
};
const at = (e, x, y) => { const r = sizeOf(e); return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; };

test('faceWashes: the chord at the base, clipped to the piece, alpha the pool at the base; none from above or out of reach', () => {
    const face = { side: 'north', x: 12, y: 12, w: 300, h: 52, base: 64, depth: 52 };
    const [w] = faceWashes([{ x: 100, y: 80, radius: 40, alpha: 1, color: 0xffffff }], [face]);
    const c = Math.sqrt(40 * 40 - 16 * 16);
    assert.ok(Math.abs(w.x - (100 - c)) < 1e-9 && Math.abs(w.w - 2 * c) < 1e-9, 'chord width at the base');
    assert.deepEqual([w.y, w.h, w.c0, w.c1], [12, 52, 0, 256]);
    assert.ok(Math.abs(w.alpha - poolFalloff(16 / 40)) < 1e-12);
    const [cl] = faceWashes([{ x: 20, y: 80, radius: 40, alpha: 2, color: 1 }], [face]);
    assert.equal(cl.x, 12, 'clipped to the piece');
    assert.ok(cl.c0 > 0 && cl.c1 === 256, 'and the texture columns with it');
    assert.ok(Math.abs(cl.alpha - poolFalloff(16 / 40)) < 1e-12, 'alpha capped at 1 like the pool stamp');
    assert.deepEqual(faceWashes([{ x: 100, y: 40, radius: 40, alpha: 1 }], [face]), [], 'a light on the wall: no wash');
    assert.deepEqual(faceWashes([{ x: 100, y: 110, radius: 40, alpha: 1 }], [face]), [], 'out of reach of the base');
    assert.deepEqual(faceWashes([{ x: 100, y: 80, radius: 40, alpha: 1 }], [{ ...face, side: 'west' }]), [], 'side faces keep the pool');
    assert.deepEqual(faceWashes([{ x: 500, y: 80, radius: 40, alpha: 1 }], [face]), [], 'past the piece');
});

test('faceWashes: a face cut round an angled door shows the same wash as the whole face, never one restarting in each piece', () => {
    // a door high up the wall: its leaf reaches into the back-wall face (rows 12..64)
    const rs = spec(LAYOUTS['stacked pair']);
    const dp = (id, to, direction) => ({ doorProperties: { roomId: id, connectedRoom: to, direction, worldX: 336, worldY: 80, shared: true, sloped: true } });
    rs.b.doorSprites.push(dp('b', 'a', 'west')); rs.a.doorSprites.push(dp('a', 'b', 'east'));
    window.rooms = rs;
    const sys = Object.create(LightingSystem.prototype);
    sys.scene = sceneWith(doorStrip(336, 80));
    const cells = sys.sharedDoorCells([{ roomId: 'a' }, { roomId: 'b' }], () => 0x808080);
    const cut = sys.wallSurfaces('a', new Set(['a', 'b']), cells).face.filter(f => f.side === 'north');
    const whole = surfaces(spec(LAYOUTS['stacked pair']), 'a').face.filter(f => f.side === 'north');
    assert.equal(whole.length, 1);
    assert.ok(cut.length > 5, 'the leaf cuts the face');
    const pools = [{ x: 300, y: 90, radius: 80, alpha: 1, color: 0xffffff }];
    // the fade's share at a world row, from the texture row the stamp shows there
    const row = (w, y) => (w.r0 + ((y - w.y) / w.h) * (w.r1 - w.r0)) / 64;
    const a = faceWashes(pools, whole), b = faceWashes(pools, cut);
    let n = 0;
    for (let y = 12; y < 64; y++) for (let x = 300; x < 342; x++) {
        const door = inside(cells[0].pieces, x, y).length, got = inside(b, x + 0.5, y + 0.5), want = inside(a, x + 0.5, y + 0.5);
        assert.equal(got.length, door ? 0 : want.length, `(${x},${y}): one wash off the door, none on it`);
        if (!got.length) continue;
        n++;
        assert.equal(got[0].top, want[0].top, 'the same fade');
        assert.equal(got[0].alpha, want[0].alpha);
        assert.ok(Math.abs(row(got[0], y + 0.5) - row(want[0], y + 0.5)) <= 1.5 / 64, `(${x},${y}): the same height up the fade`);
    }
    assert.ok(n > 500);
});

test('washAlpha: the pool profile across; flat in a lit room, fading to WASH_TOP at the top in a dark one', () => {
    assert.equal(washAlpha(0, 1, 0.5), 1);
    assert.equal(washAlpha(0, 0, 1), 1);
    assert.ok(Math.abs(washAlpha(0, 0, 0.5) - 0.5) < 1e-12);
    assert.ok(Math.abs(washAlpha(0.5, 1, 1) - poolFalloff(0.5)) < 1e-12);
    assert.equal(washAlpha(1, 1, 1), 0);
    // washTopIndex: the fade never drops below the pool's own fall up the centre line
    const tops = [0.5, 0.625, 0.75, 0.875, 1];
    for (const [r, dy] of [[40, 16], [80, 0], [80, 40], [200, 10], [300, 100]]) {
        const top = tops[washTopIndex(r, dy, 52)];
        for (let z = 0; z <= 52; z += 1) {
            const g = Math.pow(Math.max(0, (r * r - (dy + z) ** 2) / (r * r - dy * dy)), 2.7);
            assert.ok(top + (1 - top) * (1 - z / 52) >= g - 0.01, `r ${r} dy ${dy} z ${z}: wash ${top} under pool ${g}`);
        }
    }
    assert.equal(washTopIndex(40, 16, 52), 0, 'a small pool fades fully');
});

test('Full: a floor pool is cut at the face (refill in the room ambient) and washes up it; the wall lamp goes on after', () => {
    for (const [aLevel, key] of [[0, 'be_light_wash'], [1, 'be_light_wash_flat']]) {
        const { log, sys } = redraw({ aLevel, bLevel: 1, floorPool: true });
        const pool = log.findIndex(e => e.blend === ADD && Math.abs(e.x - 200) < 1 && Math.abs(e.y - 80) < 1);
        const fill = log.findIndex(e => isFace(e) && at(e, 200, 40));
        const wash = log.findIndex(e => isWash(e) && at(e, 200, 40));
        const lamp = log.findIndex(e => e.blend === ADD && Math.abs(e.x - 100) < 1 && Math.abs(e.y - 40) < 1);
        assert.ok(pool >= 0 && pool < fill && fill < wash && wash < lamp, `${aLevel}: pool ${pool} < refill ${fill} < wash ${wash} < wall lamp ${lamp}`);
        assert.equal(log[fill].tint, sys.rooms.get('a').drawAmbient, 'refill in the room ambient: the face never drops below it');
        assert.equal(log[fill].blend, undefined);
        assert.equal(log[wash].key, key);
        assert.equal(log[wash].blend, ADD, 'washes only add');
        const wr = sizeOf(log[wash]);
        assert.deepEqual([wr.y, Math.round(wr.h * 1e6) / 1e6], [12, 52], 'the face rows only, not the cap');
        assert.ok(Math.abs(log[wash].alpha - (aLevel ? 1 : 0.6) * poolFalloff(16 / 40)) < 1e-9, 'the pool\'s own alpha (0.6 while off) at the base');
        assert.ok(log.slice(lamp + 1).every(e => !(isFace(e) && at(e, 100, 40))), 'nothing covers the wall lamp');
    }
});

test('Reduced and Off: no face pass; Full draws the same stamps plus the face pass (order aside)', () => {
    const sig = (e) => `${e.key}|${e.x.toFixed(2)}|${e.y.toFixed(2)}|${e.w.toFixed(2)}|${e.h.toFixed(2)}|${e.blend}|${e.tint}|${e.scale}`;
    for (const [aLevel, bLevel] of [[0, 1], [1, 0], [1, 1], [0, 0]]) {
        const full = redraw({ aLevel, bLevel, floorPool: true, extraWall: true }).log;
        assert.ok(full.some(isFace) && full.some(isWash), 'Full has the face pass');
        for (const effects of ['reduced', 'off']) {
            const red = redraw({ aLevel, bLevel, floorPool: true, extraWall: true, effects }).log;
            assert.equal(red.filter(e => isFace(e) || isWash(e)).length, 0, `${effects}: no face pass`);
            assert.deepEqual(full.filter(e => !isFace(e) && !isWash(e)).map(sig).sort(), red.map(sig).sort(), `${effects} ${aLevel}/${bLevel}`);
        }
        assert.deepEqual(redraw({ aLevel, bLevel, floorPool: true, extraWall: true, effects: 'full' }).log.map(sig), full.map(sig), 'no atmosphere system reads as Full');
    }
});

test('Full keeps the #507 fill and the caps: same block stamps, caps still last', () => {
    const full = redraw({ aLevel: 0, bLevel: 1, floorPool: true });
    const red = redraw({ aLevel: 0, bLevel: 1, floorPool: true, effects: 'reduced' });
    const blocks = (l) => l.log.filter(e => e.key === 'be_light_block').length;
    assert.equal(blocks(full), blocks(red));
    const lastAdd = full.log.slice(0, -1).map((e, i) => [e, i]).filter(([e]) => e.blend === ADD).pop()[1];
    assert.ok(full.log.findIndex(isCap) > lastAdd);
});

// ---- review R1: NPC glows, emitters on the wall, MULTIPLY tints that reach the face -----------------------------
const lightAt = (blend, x, y) => (e) => e.key !== 'be_light_block' && !isFace(e) && !isWash(e) && e.blend === blend && Math.abs(e.x - x) < 0.5 && Math.abs(e.y - y) < 0.5;
const lastFace = (log) => log.map((e, i) => [e, i]).filter(([e]) => isFace(e) && e.x < 320).pop()[1];   // room a's refill

test('Full: a hologram NPC by the back wall keeps its glow on the face (drawn after the refill); Reduced keeps main\'s stamps', () => {
    // body centre y 70: light at y 50, core at y 38, both in the face rows 12..64 of room a
    for (const aLevel of [0, 1]) {
        const { log } = redraw({ aLevel, bLevel: 1, floorPool: true, npc: hologram(150, 70) });
        const pool = log.findIndex(lightAt(ADD, 150, 50));
        const core = log.findIndex(lightAt(ADD, 150, 38));
        assert.ok(pool >= 0 && core > pool, `${aLevel}: glow and core stamped`);
        assert.ok(pool > lastFace(log), `${aLevel}: glow after the face refill (glow ${pool}, last refill ${lastFace(log)})`);
        assert.ok(log.slice(pool + 1).every(e => !(isFace(e) || (e.key === 'be_light_block' && e.blend !== ADD)) || !at(e, 150, 50)), 'nothing fills over it');
        assert.ok(!log.some(e => isWash(e) && Math.abs(sizeOf(e).x + sizeOf(e).w / 2 - 150) < 1 && e.tint === 0x66ccff), 'a figure light gets no wash');
        const red = redraw({ aLevel, bLevel: 1, floorPool: true, npc: hologram(150, 70), effects: 'reduced' }).log;
        assert.ok(red.findIndex(lightAt(ADD, 150, 50)) >= 0, 'Reduced: glow stamped');
    }
});

test('Full: an emitter on the wall goes on after the refill, its hue-keep and floor tint MULTIPLY after its ADD', () => {
    // a lit room; an `above` red indicator centred at (240, 30) on the face, floor tint below it at fy = 44
    const em = emitter(232, 20, 16, 20, { above: true, floorTint: 0.5 });
    const { log } = redraw({ aLevel: 1, bLevel: 1, emitters: [em] });
    const add = log.findIndex(lightAt(ADD, 240, 30));
    const hue = log.findIndex(lightAt(MULTIPLY, 240, 30));
    const tint = log.findIndex(lightAt(MULTIPLY, 240, 44));
    const face = lastFace(log);
    assert.ok(face < add && add < hue && hue < tint, `refill ${face} < ADD ${add} < hue-keep ${hue} < floor tint ${tint}`);
    // Reduced: main's order, no refill
    const red = redraw({ aLevel: 1, bLevel: 1, emitters: [em], effects: 'reduced' }).log;
    const ra = red.findIndex(lightAt(ADD, 240, 30)), rh = red.findIndex(lightAt(MULTIPLY, 240, 30)), rt = red.findIndex(lightAt(MULTIPLY, 240, 44));
    assert.ok(ra >= 0 && ra < rh && rh < rt, 'Reduced: ADD, hue-keep, floor tint');
});

test('Full: a floor `above` emitter just below the face base keeps its hue-keep MULTIPLY until after the refill', () => {
    // centre (240, 74), 10 px below the base (wallY 64): a floor light, but its hue-keep circle (0.75 x 40 = 30)
    // reaches the face, so the MULTIPLY waits for the refill
    const em = emitter(232, 64, 16, 20, { above: true });
    const { log } = redraw({ aLevel: 1, bLevel: 1, emitters: [em] });
    const add = log.findIndex(lightAt(ADD, 240, 74));
    const hue = log.findIndex(lightAt(MULTIPLY, 240, 74));
    const face = lastFace(log);
    assert.ok(add >= 0 && add < face, `its ADD is a floor pool, before the refill (${add} < ${face})`);
    assert.ok(hue > face, `its hue-keep after the refill (${hue} > ${face})`);
});

test('Full, dark room: a wide pool close to the base washes with a higher-share texture than the full fade', () => {
    // r 120, 8 px below the base: the pool falls slowly up the face, so washTopIndex picks a fade above 0.5
    const { log } = redraw({ aLevel: 0, bLevel: 1, pools: [{ x: 200, y: 72, radius: 120, color: 0xffffff, intensity: 1 }] });
    const wash = log.find(e => isWash(e) && at(e, 200, 40) && e.tint === 0xffffff && Math.abs(sizeOf(e).x + sizeOf(e).w / 2 - 200) < 1);
    assert.ok(wash, 'the wide pool washes up the face');
    assert.notEqual(wash.key, 'be_light_wash', 'not the full-fade texture');
    assert.equal(wash.key, ['be_light_wash', 'be_light_wash_625', 'be_light_wash_75', 'be_light_wash_875', 'be_light_wash_flat'][washTopIndex(120, 8, 52)]);
});

test('Full: a ransom screen on the floor by the wall washes up the face and its red MULTIPLY still reaches the face', () => {
    // centre (160, 90) on the floor, 26 px below the face base: its ADD pool is recorded and washed, the red tint
    // (radius > 26) is drawn after the refill so the wall behind it stays red in a lit room
    const em = emitter(150, 80, 20, 20, { ransom: true, floorTint: 1, color: 0xff3030 });
    const { log } = redraw({ aLevel: 1, bLevel: 1, emitters: [em] });
    const add = log.findIndex(lightAt(ADD, 160, 90));
    const red = log.findIndex(lightAt(MULTIPLY, 160, 90));
    const face = lastFace(log);
    assert.ok(add >= 0 && add < face, 'the screen\'s pool before the refill');
    assert.ok(log.some(e => isWash(e) && e.tint === 0xff3030), 'and it washes up the face');
    assert.ok(red > face, `the red tint after the refill (${red} > ${face})`);
    // a floor tint well clear of the wall keeps its place before the refill
    const far = emitter(150, 230, 20, 20, { ransom: true, floorTint: 1, color: 0xff3030 });
    const fl = redraw({ aLevel: 1, bLevel: 1, emitters: [far] }).log;
    assert.ok(fl.findIndex(lightAt(MULTIPLY, 160, 240)) < lastFace(fl), 'far from the wall: not deferred');
});

test('Full path pools its records: no closures; wash frame names built once per span', () => {
    const em = emitter(232, 20, 16, 20, { above: true, floorTint: 0.5 });
    const { sys } = redraw({ aLevel: 1, bLevel: 1, emitters: [em], floorPool: true, extraWall: true });
    assert.ok(sys.wallDeferred.length > 0 && sys.wallDeferred.every(d => typeof d === 'object' && 'mul' in d), 'deferred lights are plain records');
    const a = sys.washFrame('be_light_wash', 3, 40), b = sys.washFrame('be_light_wash', 3, 40);
    assert.equal(a, 'c3_40');
    assert.equal(a, b);
});

test('Full: a floor light inside a held MULTIPLY\'s circle waits with it (main\'s MULTIPLY-then-ADD order)', () => {
    // a ransom screen 26 px below the face base: its red tint (r 48) reaches the face, so it waits for the refill;
    // a blue monitor stamped later on the floor inside that circle must still go on after the red, as on main
    const red = emitter(150, 80, 20, 20, { ransom: true, floorTint: 1, color: 0xff3030 });
    const blue = emitter(170, 120, 20, 20, { color: 0x4080ff });
    const { log } = redraw({ aLevel: 1, bLevel: 1, emitters: [red, blue] });
    const tint = log.findIndex(lightAt(MULTIPLY, 160, 90));
    const add = log.findIndex(lightAt(ADD, 180, 130));
    assert.ok(tint > lastFace(log), 'the red tint is held for the refill');
    assert.ok(add > tint, `the blue ADD after the red MULTIPLY (${add} > ${tint})`);
    // Reduced: main's order with no deferral
    const rl = redraw({ aLevel: 1, bLevel: 1, emitters: [red, blue], effects: 'reduced' }).log;
    assert.ok(rl.findIndex(lightAt(MULTIPLY, 160, 90)) < rl.findIndex(lightAt(ADD, 180, 130)), 'Reduced: red MULTIPLY then blue ADD');
});

test('no wall top is painted under an object hung on it; the rest of the cap stays', () => {
    // stacked pair: a's east column cap is x 342..352; a robe (10 x 40) hangs on it at y 150..190
    const rs = spec(LAYOUTS['stacked pair']);
    rs.b.objects = { robe: { active: true, x: 342, y: 150, displayWidth: 10, displayHeight: 40, originX: 0, originY: 0 } };
    const a = surfaces(rs, 'a');
    assert.equal(inside(a.cap, 347, 170).length, 0, 'no cap under the robe');
    assert.equal(inside(a.cap, 347, 100).length, 1, 'cap above it');
    assert.equal(inside(a.cap, 347, 250).length, 1, 'cap below it');
    assert.equal(inside(a.face, 330, 170).length, 1, 'the face beside it is unchanged');
    // an object that does not touch any cap changes nothing
    const rs2 = spec(LAYOUTS['stacked pair']);
    rs2.a.objects = { desk: { active: true, x: 100, y: 150, displayWidth: 40, displayHeight: 30, originX: 0, originY: 0 } };
    const p = surfaces(rs2, 'a');
    assert.equal(area(p.cap), area(surfaces(spec(LAYOUTS['stacked pair']), 'a').cap));
});

test('an object drawn under the wall that paints a cap cuts no hole in it; one drawn over it does (part 11)', () => {
    // north/south pair: s's back wall (rows 256..320) covers n's bottom rows; s's cap is rows 256..268.
    // Wall layer depths as roomLayerDepths: y + 64 + 0.2. Object depths as setDepthAndStore: bottom + 0.5 (+ elevation).
    const walls = (rs) => { for (const r of Object.values(rs)) r.wallsLayers = [{ depth: r.position.y + 64 + 0.2 }]; return rs; };
    const rs = walls(spec(LAYOUTS['north/south pair']));
    // m01 room_IT: a table in n's bottom rows, top 262, bottom 303, depth 303.5 < s's walls 320.2: hidden under the wall
    rs.n.objects = { table: { active: true, x: 100, y: 262, displayWidth: 50, displayHeight: 41, originX: 0, originY: 0, depth: 303.5 } };
    const s = surfaces(rs, 's');
    assert.equal(inside(s.cap, 120, 264).length, 1, 'the hidden table leaves the cap whole');
    assert.equal(area(s.cap), area(surfaces(walls(spec(LAYOUTS['north/south pair'])), 's').cap));
    // a picture on s's back wall: elevation lifts it to the wall threshold, depth 320.5 + tie-break > 320.2
    const rs2 = walls(spec(LAYOUTS['north/south pair']));
    rs2.s.objects = { picture: { active: true, x: 100, y: 258, displayWidth: 20, displayHeight: 20, originX: 0, originY: 0, depth: 320.52 } };
    assert.equal(inside(surfaces(rs2, 's').cap, 110, 262).length, 0, 'the picture drawn over the wall keeps its hole');
    // a robe on the pillar between two rooms side by side keeps its hole, from either room
    for (const owner of ['a', 'b']) {
        const rs3 = walls(spec(LAYOUTS['stacked pair']));
        rs3[owner].objects = { robe: { active: true, x: 342, y: 150, displayWidth: 10, displayHeight: 40, originX: 0, originY: 0, depth: 190.5 } };
        const a = surfaces(rs3, 'a');
        assert.equal(inside(a.cap, 347, 170).length, 0, `robe of ${owner}: no cap under it`);
        assert.equal(inside(a.cap, 347, 100).length, 1, `robe of ${owner}: cap above it`);
    }
});

test('an object under a sloped doorway\'s wall-top strip cuts no hole where the strip covers it (lodge foyer coat rack)', () => {
    // stacked pair: a's east column cap is x 342..352. A strip image (sd2top_*) covers x 336..368, y 64..256 at
    // depth 200, over both rooms' wall layers (64.2). A coat rack of b at x 334..350, y 150..186, depth 186.5, is
    // over the walls but under the strip: hidden there, so the cap stays whole.
    const walls = (rs) => { for (const r of Object.values(rs)) r.wallsLayers = [{ depth: r.position.y + 64 + 0.2 }]; return rs; };
    const strip = (o = {}) => ({ active: true, visible: true, alpha: 1, x: 352, y: 160, displayWidth: 32, displayHeight: 192, originX: 0.5, originY: 0.5, depth: 200, texture: { key: 'sd2top_352_160' }, ...o });
    const run = (objs, g) => {
        const rs = walls(spec(LAYOUTS['stacked pair']));
        rs.b.objects = objs;
        window.rooms = rs;
        const sys = Object.create(LightingSystem.prototype);
        sys.scene = { sys: { displayList: { list: g ? [g] : [] } } };
        return sys.wallSurfaces('a', new Set(Object.keys(rs)), []);
    };
    const rack = () => ({ rack: { active: true, x: 334, y: 150, displayWidth: 16, displayHeight: 36, originX: 0, originY: 0, depth: 186.5 } });
    const whole = area(run({}, null).cap);
    assert.equal(inside(run(rack(), null).cap, 347, 170).length, 0, 'no strip: the rack keeps its hole');
    const hid = run(rack(), strip());
    assert.equal(inside(hid.cap, 347, 170).length, 1, 'under the strip: cap over the rack');
    assert.equal(area(hid.cap), whole, 'under the strip: cap whole');
    // a strip hidden (its rooms not both loaded, a seam given back) hides nothing
    assert.equal(inside(run(rack(), strip({ visible: false, alpha: 0 })).cap, 347, 170).length, 0, 'hidden strip: hole');
    // an object drawn over the strip (a picture above its depth) keeps its hole
    const pic = { pic: { active: true, x: 340, y: 150, displayWidth: 10, displayHeight: 20, originX: 0, originY: 0, depth: 250 } };
    assert.equal(inside(run(pic, strip()).cap, 347, 160).length, 0, 'over the strip: hole');
    // the strip covers only its own rect: the rack's part below it keeps its hole
    const low = run(rack(), strip({ y: 112, displayHeight: 96 }));
    assert.equal(inside(low.cap, 347, 155).length, 1, 'under the short strip: cap');
    assert.equal(inside(low.cap, 347, 175).length, 0, 'below the short strip: hole');
    // the cache sees the strip shown or hidden
    const rs = walls(spec(LAYOUTS['stacked pair'])); rs.b.objects = rack(); window.rooms = rs;
    const g = strip({ visible: false, alpha: 0 });
    const sys = Object.create(LightingSystem.prototype);
    sys.scene = { sys: { displayList: { list: [g] } } };
    assert.equal(inside(sys.wallSurfaces('a', new Set(['a', 'b']), []).cap, 347, 170).length, 0, 'cached: strip hidden, hole');
    g.visible = true; g.alpha = 1;
    assert.equal(inside(sys.wallSurfaces('a', new Set(['a', 'b']), []).cap, 347, 170).length, 1, 'cached: strip shown, cap');
});

test('a back cap\'s corner over a side column is its own piece, with both neighbours; it takes the darker cap colour', () => {
    // a with a lit room n over its back wall and a dark room e past its east wall (m01 hallway/storage closet)
    const rs = { a: room(0, 0, 10, 8), n: room(0, -192, 10, 8), e: room(320, 0, 10, 8) };
    const s = surfaces(rs, 'a', ['a', 'n', 'e']);
    const [corner] = inside(s.cap, 315, 6), [mid] = inside(s.cap, 100, 6), [west] = inside(s.cap, 6, 6);
    assert.equal(corner.corner, 'east'); assert.equal(corner.nb, 'n'); assert.equal(corner.nb2, 'e');
    assert.equal(corner.x, 310); assert.equal(corner.w, 10);
    assert.equal(mid.corner, undefined); assert.equal(mid.nb2, null);
    assert.equal(west.corner, 'west');
    assert.equal(minColor(0x808080, 0x40c020), 0x408020);
});

test('the hole under a hung object follows its silhouette: no bright box round a narrow hook', () => {
    // a 16 x 36 robe whose top 4 rows are a hook at x 6..10, the rest full width; it hangs at x 336 over a's
    // column cap (342..352). Under the hook only x 342..346 loses the cap; the clear pixels beside it keep it.
    const w = 16, h = 36, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y >= 4 || (x >= 6 && x < 10)) data[(y * w + x) * 4 + 3] = 255;
    const doc = globalThis.document;
    globalThis.document = { ...doc, createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => ({ data }) }) }) };
    try {
        const rs = spec(LAYOUTS['stacked pair']);
        const frame = { texture: { key: 'test_robe_silhouette' }, name: '__BASE', source: { image: {} }, cutX: 0, cutY: 0, cutWidth: w, cutHeight: h };
        rs.b.objects = { robe: { active: true, x: 336, y: 150, displayWidth: w, displayHeight: h, originX: 0, originY: 0, frame } };
        const a = surfaces(rs, 'a');
        assert.equal(inside(a.cap, 344, 151).length, 0, 'no cap under the hook');
        assert.equal(inside(a.cap, 349, 151).length, 1, 'cap beside the hook, where the sprite is clear');
        assert.equal(inside(a.cap, 349, 170).length, 0, 'no cap under the robe body');
        // mirrored: the hook's columns flip with the sprite
        const rs2 = spec(LAYOUTS['stacked pair']);
        rs2.b.objects = { robe: { active: true, x: 336, y: 150, displayWidth: w, displayHeight: h, originX: 0, originY: 0, flipX: true, frame } };
        const m = surfaces(rs2, 'a');
        assert.equal(inside(m.cap, 343, 151).length, 0, 'flipped hook at x 342..346 still');
        assert.equal(inside(m.cap, 349, 151).length, 1);
        // flipped upside down: the hook is the bottom 4 rows (182..186), the body above it
        const rs3 = spec(LAYOUTS['stacked pair']);
        rs3.b.objects = { robe: { active: true, x: 336, y: 150, displayWidth: w, displayHeight: h, originX: 0, originY: 0, flipY: true, frame } };
        const v = surfaces(rs3, 'a');
        assert.equal(inside(v.cap, 349, 184).length, 1, 'flipY: cap beside the hook at the bottom');
        assert.equal(inside(v.cap, 344, 184).length, 0, 'flipY: no cap under the hook');
        assert.equal(inside(v.cap, 349, 151).length, 0, 'flipY: the body is at the top now');
    } finally { globalThis.document = doc; }
});

test('a corner\'s two neighbours do not depend on room load order (R3 M1: wide north hall; stacked east room)', () => {
    const order = (o, ids) => Object.fromEntries(ids.map(id => [id, o[id]]));
    // A: a north hall wider than a, reaching over its east neighbour too (the m01 hallway shape)
    const A = { n: room(0, -192, 20, 8), a: room(0, 0, 10, 8), e: room(320, 0, 10, 8) };
    // B: a stacked east neighbour (11 wide, shared column) whose rect holds the corner's centre, plus a north room
    const B = { n: room(0, -256, 11, 10), a: room(0, 0, 11, 10), b: room(320, 0, 11, 10) };
    // C (R4): two rooms side by side, each with its own north room. The side point is in n2's rect too (a north
    // room overlaps the room below by 64 px), but e owns its back-wall rows there, so nb2 is e in any order.
    const C = { n: room(0, -192, 10, 8), a: room(0, 0, 10, 8), n2: room(320, -192, 10, 8), e: room(320, 0, 10, 8) };
    // D: as C with e 96 px lower, so nothing but n2 is beside the corner: nb2 is n2.
    const D = { n: room(0, -192, 10, 8), a: room(0, 0, 10, 8), n2: room(320, -192, 10, 8), e: room(320, 96, 10, 8) };
    // E: as C with e taller and starting 32 px higher than a: e still owns the point.
    const E = { n: room(0, -192, 10, 8), a: room(0, 0, 10, 8), n2: room(320, -224, 10, 8), e: room(320, -32, 10, 10) };
    // F (R5): C with every room 11 wide. a's east corner sits in the column n and n2 share; n paints it (the west
    // room paints a shared column), so nb is n in any order, and nb2 is still e.
    const F = { n: room(0, -192, 11, 8), a: room(0, 0, 11, 8), n2: room(320, -192, 11, 8), e: room(320, 0, 11, 8) };
    // G (R5): C mirrored to the west; a's west corner: nb is n, nb2 is w (w owns its back-wall rows, not n2).
    const G = { n: room(0, -192, 10, 8), a: room(0, 0, 10, 8), n2: room(-320, -192, 10, 8), w: room(-320, 0, 10, 8) };
    const four = [['n', 'a', 'n2', 'e'], ['e', 'n2', 'a', 'n'], ['n2', 'e', 'n', 'a']];
    const fourW = [['n', 'a', 'n2', 'w'], ['w', 'n2', 'a', 'n'], ['n2', 'w', 'n', 'a']];
    for (const [name, rs, side, ids, dir = 'east'] of [['A', A, 'e', [['n', 'a', 'e'], ['a', 'e', 'n'], ['e', 'n', 'a']]], ['B', B, 'b', [['b', 'a', 'n'], ['n', 'a', 'b'], ['a', 'b', 'n']]],
        ['C', C, 'e', four], ['D', D, 'n2', four], ['E', E, 'e', four], ['F', F, 'e', four], ['G', G, 'w', fourW, 'west']]) {
        for (const ord of ids) {
            const s = surfaces(order(rs, ord), 'a', ord);
            const corner = s.cap.find(c => c.corner === dir);
            assert.ok(corner, `${name} ${ord}: a ${dir} corner`);
            assert.equal(corner.nb, 'n', `${name} ${ord}: nb is the room over the back wall`);
            assert.equal(corner.nb2, side, `${name} ${ord}: nb2 is the room past the side`);
        }
    }
});

test('the corner is drawn at the darker of its two cap colours (lit north room, dark east room)', () => {
    // a half lit (switching on), b dark, n (over a's back wall) lit: a's east corner (342..352, 0..12) would lift
    // toward n; the column below lifts toward b only. The corner must take the darker, the column's colour.
    const { log, sys } = redraw({ aLevel: 0.5, bLevel: 0, north: 1 });
    const caps = (x, y) => log.filter(e => isCap(e) && at(e, x, y));
    const corner = caps(347, 6).pop(), column = caps(347, 100).pop();
    assert.ok(corner && column);
    const amb = (id) => sys.rooms.get(id).drawAmbient;
    const lifted = capColor(amb('a'), amb('n'), 0.5);
    assert.ok(lumaOf(lifted) > lumaOf(column.tint) + 0.02, 'the north lift is brighter than the column (else the test proves nothing)');
    assert.equal(corner.tint, minColor(lifted, capColor(amb('a'), amb('b'))));
    assert.ok(lumaOf(corner.tint) < lumaOf(lifted), 'not the north lift');
});

test('Full: a floor MULTIPLY whose circle meets a held wall lamp waits with it (hue-keep and rack tint; main\'s ADD-then-MULTIPLY)', () => {
    // a's wall lamp (100, 40) is held for the refill. Each MULTIPLY below is clear of the face but its circle
    // meets the lamp's, so it must go on after the lamp, as on main, or the lamp's light there is untinted.
    const lampAt = (log) => log.findIndex(e => e.blend === ADD && Math.abs(e.x - 100) < 1 && Math.abs(e.y - 40) < 1);
    const hue = emitter(100, 86, 20, 20, { above: true, color: 0xff2020 });          // centre (110, 96), hue-keep r 30
    const h = redraw({ aLevel: 1, bLevel: 1, emitters: [hue] }).log;
    const hm = h.findIndex(lightAt(MULTIPLY, 110, 96));
    assert.ok(hm >= 0 && lampAt(h) >= 0);
    assert.ok(hm > lampAt(h), `hue-keep after the held lamp (${hm} > ${lampAt(h)})`);
    const rack = emitter(100, 76, 20, 20, { floorTint: 0.5, radius: 30, color: 0x20ff20 });   // floor tint at (110, 100), r 36
    const r = redraw({ aLevel: 1, bLevel: 1, emitters: [rack] }).log;
    const rm = r.findIndex(lightAt(MULTIPLY, 110, 100));
    assert.ok(rm >= 0);
    assert.ok(rm > lampAt(r), `rack tint after the held lamp (${rm} > ${lampAt(r)})`);
});

test('wall-top holes follow objects added, picked up or hidden; the recount is throttled to OBJ_SIG_MS with a clock', () => {
    const rs = spec(LAYOUTS['stacked pair']);
    window.rooms = rs;
    const sys = Object.create(LightingSystem.prototype);
    const live = new Set(['a', 'b']);
    const robeHere = () => sys.wallSurfaces('a', live, []).cap.every(c => !(347 >= c.x && 347 < c.x + c.w && 170 >= c.y && 170 < c.y + c.h));
    assert.equal(robeHere(), false);
    rs.b.objects = { robe: { active: true, x: 342, y: 150, displayWidth: 10, displayHeight: 40, originX: 0, originY: 0 } };
    assert.equal(robeHere(), true, 'no clock: an object added after the first build makes its hole');
    rs.b.objects.robe.visible = false;
    assert.equal(robeHere(), false, 'hidden: the cap is back');
    rs.b.objects.robe.visible = true;
    rs.b.objects.robe.active = false;
    assert.equal(robeHere(), false, 'picked up (inactive): the cap is back');
    // with a clock: an idle call inside the window reuses the count; after it the change shows
    sys.nowMs = 1000;
    sys.wallSurfaces('a', live, []);
    rs.b.objects.robe.active = true;
    sys.nowMs = 1100;
    assert.equal(robeHere(), false, 'inside the window: not recounted yet');
    sys.nowMs = 1300;
    assert.equal(robeHere(), true, 'after the window: the hole is made');
    // a rotated object's hole is the box round its rotated rect
    const rs2 = spec(LAYOUTS['stacked pair']);
    rs2.b.objects = { sign: { active: true, x: 347, y: 200, displayWidth: 40, displayHeight: 6, originX: 0.5, originY: 0.5, rotation: Math.PI / 2 } };
    const rot = surfaces(rs2, 'a');
    assert.equal(inside(rot.cap, 347, 185).length, 0, 'rotated 90 degrees: the hole runs down the column');
    assert.equal(inside(rot.cap, 347, 230).length, 1);
});

test('sloped opening: the strip columns inside it are capped with the strip\'s room and neighbour, so the same colour, at equal and unequal ambients', () => {
    const L = 320, dy = 160;
    for (const [ambA, ambB] of [[0x808080, 0x808080], [0x303030, 0xc0c0c0], [0xc0c0c0, 0x303030]]) {
        const rs = spec(LAYOUTS['stacked pair']);
        const dp = (id, to, direction) => ({ doorProperties: { roomId: id, connectedRoom: to, direction, worldX: 336, worldY: dy, shared: true, sloped: true, open: false } });
        rs.b.doorSprites.push(dp('b', 'a', 'west'));
        rs.a.doorSprites.push(dp('a', 'b', 'east'));
        window.rooms = rs;
        const sys = Object.create(LightingSystem.prototype);
        sys.scene = sceneWith(doorStrip(336, dy));
        const amb = { a: ambA, b: ambB };
        const cells = sys.sharedDoorCells([{ roomId: 'a' }, { roomId: 'b' }], (s) => amb[s.roomId]);
        const a = sys.wallSurfaces('a', new Set(['a', 'b']), cells);
        const colour = (c) => capColor(amb[c.room], c.nb ? amb[c.nb] : null, 1);
        for (const x of [L + 22, L + 26, L + 31]) {
            const strip = inside(a.cap, x, dy - 60)[0], below = inside(a.cap, x, dy + 20)[0];
            for (let y = dy - 36; y < dy - 4; y++) {
                const g = inside(a.cap, x, y)[0];
                assert.ok(g, `cap at (${x},${y})`);
                assert.deepEqual([g.room, g.nb], [strip.room, strip.nb], `same room and neighbour as the strip above (${x},${y})`);
                assert.equal(colour(g), colour(strip), `strip fill above at (${x},${y}), ambients ${ambA.toString(16)}/${ambB.toString(16)}`);
                assert.equal(colour(g), colour(below), `strip fill below at (${x},${y})`);
            }
        }
    }
});

const slopedPair = (list) => {
    const rs = spec(LAYOUTS['stacked pair']);
    const dp = (id, to, direction) => ({ doorProperties: { roomId: id, connectedRoom: to, direction, worldX: 336, worldY: 160, shared: true, sloped: true, open: false } });
    rs.b.doorSprites.push(dp('b', 'a', 'west'));
    window.rooms = rs;
    const sys = Object.create(LightingSystem.prototype);
    sys.scene = sceneWith(...list);
    const cells = () => sys.sharedDoorCells([{ roomId: 'a' }, { roomId: 'b' }], () => 0x808080);
    const capped = () => inside(sys.wallSurfaces('a', new Set(['a', 'b']), cells()).cap, 346, 140).length;
    return { cells, capped, sys };
};

test('sloped opening with its strip absent or hidden: the gap is the whole 32 px, so the door\'s own frame keeps its light', () => {
    for (const [tag, list] of [['absent', []], ['hidden', [doorStrip(336, 160, false)]], ['another door\'s', [doorStrip(336, 480)]]]) {
        const { cells, capped } = slopedPair(list);
        assert.equal(cells()[0].gap.w, T, tag);
        assert.equal(capped(), 0, `${tag}: no cap at column 26 in the opening`);
    }
});

test('sloped opening with its strip shown: the gap stops at the strip columns', () => {
    const { cells, capped } = slopedPair([doorStrip(336, 160)]);
    assert.equal(cells()[0].gap.w, 20);
    assert.equal(capped(), 1);
});

test('sloped opening\'s shape: the leaf, plus the strip columns only where the opening shows there; the whole frame while W is not visible', () => {
    const L = 320, top = 112;
    const leaf = (x, y) => { const c = x - L, s = c & ~1, r = y - top; return c < 20 && r >= 32 - s && r < 62 - s; };
    const strip = doorStrip(336, 160), low = { ...doorStrip(336, 160), displayHeight: 72 };   // low: starts at row 124, under the lintel's top (a room to the north)
    const cases = [
        ['shut, strip shown', [strip], false, ['a', 'b'], () => false],
        ['shut, no strip', [], false, ['a', 'b'], (y) => y >= 124 && y < 156],
        ['open, strip and lintel', [strip, doorLintel(336, 160)], true, ['a', 'b'], (y) => y >= 124 && y < 156],
        ['open, a room to the north', [low, doorLintel(336, 160)], true, ['a', 'b'], (y) => y >= 120 && y < 156],
        ['open, W alone', [strip], true, ['a'], () => false],
        ['W not visible', [strip], false, ['b'], null],
    ];
    for (const [tag, list, open, live, stripCols] of cases) {
        const { sys } = slopedPair(list);
        window.rooms.b.doorSprites[0].doorProperties.open = open;
        for (const [ambA, ambB] of [[0x303030, 0xc0c0c0], [0xc0c0c0, 0x303030]]) {
            const amb = { a: ambA, b: ambB }, call = () => sys.sharedDoorCells(live.map(roomId => ({ roomId })), (s) => amb[s.roomId])[0];
            const cell = call();
            for (let y = top; y < top + 64; y++) for (let x = L; x < L + 32; x++) {
                const want = !stripCols || leaf(x, y) || (x >= L + 20 && stripCols(y));
                assert.equal(inside(cell.pieces, x, y).length, want ? 1 : 0, `${tag} (${x},${y})`);
            }
            assert.strictEqual(call().pieces, cell.pieces, `${tag}: kept, not rebuilt per redraw`);
        }
    }
});

test('the opening\'s steps lie on the leaf art in every frame, and leave out no more than its outline', () => {
    const src = readFileSync(join(js, 'systems/lighting.js'), 'utf8');
    const [, step, rows, foot] = src.match(/LEAF_STEP = (\d+), LEAF_STEP_ROWS = (\d+), LEAF_FOOT_ROW = (\d+)/).map(Number);
    for (const f of ['door_sd2_leaf.png', 'door_sd2_leaf_light.png', 'door_sd2_leaf_iron.png', 'door_sd2_leaf_stone.png']) {
        const { width, height, rgba } = readPng(join(root, 'public/break_escape/assets/tiles', f));
        assert.deepEqual([width % 32, height], [0, 64]);
        for (let fr = 0; fr < width / 32; fr++) for (let x = 0; x < 20; x++) {
            const s = x - (x % step), solid = [];
            for (let y = 0; y < 64; y++) if (rgba[(y * width + fr * 32 + x) * 4 + 3] > 0) solid.push(y);
            for (let y = foot - s; y < foot - s + rows; y++) assert.ok(solid.includes(y), `${f} frame ${fr}: (${x},${y}) is leaf`);
            assert.ok(solid.length - rows <= 2, `${f} frame ${fr} column ${x}: at most 2 px of outline outside`);
        }
    }
});

test('sloped opening: the cached surfaces follow the strip being shown and hidden', () => {
    const g = doorStrip(336, 160, false);
    // outside the room rect, so only the gap itself can tell the cache the strip changed
    g.displayWidth = 0;
    const { cells, capped } = slopedPair([g]);
    assert.equal(capped(), 0, 'hidden');
    g.visible = true; g.alpha = 1;
    assert.equal(cells()[0].gap.w, 20);
    assert.equal(capped(), 1, 'shown');
    g.visible = false; g.alpha = 0;
    assert.equal(capped(), 0, 'hidden again');
});

test('sloped opening: a strip built after the first look is found again, at most every 250 ms', () => {
    const list = [], { cells, sys } = slopedPair(list);
    sys.scene = sceneWith(); sys.scene.sys.displayList.list = list;
    const at = (ms) => { sys.nowMs = ms; return cells()[0].gap.w; };
    assert.equal(at(1000), T, 'no strip yet');
    list.push(doorStrip(336, 160)); // a later repaint made it; no room was added
    assert.equal(at(1100), T, 'not looked for on every frame');
    assert.equal(at(1260), 20);
});

// ---- open sloped doorway: the opening is lit as a floor cell, the lintel image carries the cap as a tint -------
const doorLintel = (x, y, shown = true) => ({
    active: true, visible: shown, alpha: shown ? 1 : 0, x, y, displayWidth: 12, displayHeight: 36, originX: 0, originY: 0,
    texture: { key: `sd2lin_${x}_${y}` }, tints: null, setTint(...t) { this.tints = t; }, clearTint() { this.tints = null; },
});
const TEX = 128, clip = (v) => Math.max(0, Math.min(255, v));
// The light map's value at a world point from a redraw's log: opaque blocks, ADD/MULTIPLY radial stamps and cones.
const mapLight = (log, x, y) => {
    let v = [255, 255, 255];
    for (const e of log) {
        const ch = [16, 8, 0].map(k => ((e.tint ?? 0xffffff) >> k) & 255);
        const block = e.key === 'be_light_block' || e.key === 'be_light_shade';
        if (block && e.blend === undefined) { if (at(e, x, y)) v = ch; continue; }
        if (e.key === 'be_light_shade') { if (at(e, x, y)) v = v.map((p, i) => p * ch[i] / 255); continue; }
        let a = 0;
        if (e.key === LIGHT_KEY) a = e.alpha * poolFalloff(Math.hypot(x - e.x, y - e.y) / ((e.scale ?? 0) * TEX / 2 / RESX));
        else if (e.key === 'be_light_cone') {
            const r = e.angle * Math.PI / 180, dx = x - e.x, dy = y - e.y;
            a = e.alpha * coneFalloff((dx * Math.cos(r) + dy * Math.sin(r)) * RESX / e.sx, (dy * Math.cos(r) - dx * Math.sin(r)) * RESX / e.sy);
        }
        if (a > 0) v = v.map((p, i) => (e.blend === MULTIPLY ? p * (1 - a + a * ch[i] / 255) : clip(p + a * ch[i])));
    }
    return v;
};
const LIGHT_KEY = readFileSync(join(js, 'systems/lighting.js'), 'utf8').match(/const LIGHT_TEX = '([^']+)'/)[1];
const tintAt = (g, fx, fy) => [16, 8, 0].map(k => {
    const [tl, tr, bl, br] = g.tints.map(t => (t >> k) & 255);
    return ((tl * (1 - fx) + tr * fx) * (1 - fy) + (bl * (1 - fx) + br * fx) * fy) / 255;
});
// The tinted lintel under the light map against the strip's cap below the opening: [darkest, brightest] difference, 0..255.
const lintelError = (log, g) => {
    const want = mapLight(log, 346, 158);
    let lo = 0, hi = 0;
    for (let y = 124; y < 156; y++) for (let x = 340; x < 352; x++) {
        const l = mapLight(log, x + 0.5, y + 0.5), t = tintAt(g, (x + 0.5 - 340) / 12, (y + 0.5 - 120) / 36);
        for (let i = 0; i < 3; i++) { const d = l[i] * t[i] - want[i]; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    }
    return [lo, hi];
};
const slopedRedraw = (o) => {
    const strip = doorStrip(336, 160), g = doorLintel(336, 160, o.lintel !== false);
    const res = redraw({ open: true, aLevel: 1, bLevel: 1, ...o, sloped: true, list: o.list || [strip, g] });
    return { ...res, g, strip };
};

test('open sloped doorway, strip shown: every column of the opening is lit as with no strip (main), at Full and Reduced', () => {
    for (const effects of ['full', 'reduced']) for (const [aLevel, bLevel] of [[1, 1], [0, 1], [1, 0], [0.5, 1]]) {
        const { log } = slopedRedraw({ aLevel, bLevel, effects });
        const main = slopedRedraw({ aLevel, bLevel, effects, list: [] }).log;
        for (let y = 124; y < 156; y += 4) for (let x = 321; x < 352; x += 3) {
            assert.deepEqual(mapLight(log, x, y), mapLight(main, x, y), `${effects} ${aLevel}/${bLevel} at (${x},${y})`);
        }
    }
});

test('open sloped doorway: the tinted lintel shows as the strip above and below, never brighter; shut, the cap itself runs through', () => {
    for (const effects of ['full', 'reduced']) for (const [aLevel, bLevel] of [[1, 1], [0, 1], [1, 0], [0.5, 1], [0, 0]]) {
        const tag = `${effects} ${aLevel}/${bLevel}`;
        const o = slopedRedraw({ aLevel, bLevel, effects });
        assert.ok(o.g.tints, tag);
        const [lo, hi] = lintelError(o.log, o.g);
        // between a lit and a darker room the door's light spill leaves the top corners a little darker (looked at live: no step seen)
        const spill = Math.abs(aLevel - bLevel) > 0.08;
        assert.ok(lo >= (spill ? -25 : -1) && hi <= 1, `${tag}: ${lo} ${hi}`);
        assert.deepEqual(mapLight(o.log, 346, 110), mapLight(o.log, 346, 158), `${tag}: the strip is one colour above and below`);
        const shut = slopedRedraw({ aLevel, bLevel, effects, open: false });
        assert.equal(shut.g.tints, null, `${tag}: shut, no tint`);
        for (const y of [125, 140, 155]) assert.deepEqual(mapLight(shut.log, 346, y), mapLight(shut.log, 346, 158), `${tag}: shut, capped at ${y}`);
    }
});

test('open sloped doorway: lamp, torch and lantern light on the lintel is taken off again (no glow, no step as a figure passes)', () => {
    const lamp = (x, y, radius, intensity = 0.5) => [{ x, y, radius, color: 0xffe6c0, intensity }];
    const worst = {};
    for (const [tag, pools, torch, level = 0] of [
        ['wide lamp 60 px away', lamp(286, 140, 128), null], ['lamp 40 px away', lamp(306, 170, 80), null],
        ['figure light 14 px past the centre', lamp(350, 160, 40), null],
        ['torch from the west', [], { x: 300, y: 150, direction: 'right' }], ['bright lamp in a lit room', lamp(300, 180, 100, 0.3), null, 1], ['torch in the doorway', [], { x: 350, y: 160, direction: 'right' }],
    ]) {
        const o = slopedRedraw({ aLevel: level, bLevel: level, pools, torch });
        const lit = Math.max(...[124, 140, 155].map(y => mapLight(o.log, 346, y)[0]));
        worst[tag] = [...lintelError(o.log, o.g).map(v => +v.toFixed(1)), Math.round(lit), Math.round(mapLight(o.log, 346, 158)[0])];
    }
    for (const [tag, [lo, hi, lit, cap]] of Object.entries(worst)) {
        assert.ok(lit > cap + 8, `${tag}: the light does reach the lintel (${lit} over ${cap})`);
        assert.ok(hi <= 4, `${tag}: ${hi} brighter than the strip (untinted ${lit - cap})`);
        assert.ok(lo >= -14, `${tag}: ${lo} darker`);
    }
});

test('lintel tint: only with the strip and the lintel shown, on a sloped open door; cleared when it stops and on destroy', () => {
    const o = slopedRedraw({});
    assert.ok(o.g.tints);
    o.strip.visible = false; o.sys.update(2000);
    assert.equal(o.g.tints, null, 'strip hidden: cleared');
    o.strip.visible = true; o.sys.update(3000);
    assert.ok(o.g.tints, 'shown again');
    o.sys.flashes = null; o.sys.destroyAtmosphere = () => {}; o.sys.lightMap = null; o.sys.rooms = new Map();
    o.sys.destroy();
    assert.equal(o.g.tints, null, 'lighting gone: cleared');
    const hidden = slopedRedraw({ lintel: false });
    assert.equal(hidden.g.tints, null, 'no lintel shown: the cap stays on the strip columns');
    assert.deepEqual(mapLight(hidden.log, 346, 140), mapLight(hidden.log, 346, 158));
    const flat = doorLintel(336, 160);
    redraw({ aLevel: 1, bLevel: 1, open: true, list: [doorStrip(336, 160), flat] });
    assert.equal(flat.tints, null, 'flat door: never');
});

test('open sloped doorway whose strip starts below the lintel\'s top (a room to the north): its top 4 rows lose their cap too', () => {
    const low = { ...doorStrip(336, 160), displayHeight: 32, originY: 0.5 };   // top = 144
    const { sys } = slopedPair([low, doorLintel(336, 160)]);
    window.rooms.b.doorSprites[0].doorProperties.open = true;
    const cell = sys.sharedDoorCells([{ roomId: 'a' }, { roomId: 'b' }], () => 0x808080);
    const cap = sys.wallSurfaces('a', new Set(['a', 'b']), cell).cap;
    for (const [x, y, n] of [[346, 118, 1], [346, 121, 0], [346, 130, 0], [346, 158, 1]]) assert.equal(inside(cap, x, y).length, n, `(${x},${y})`);
});

test('SLOPED_GAP_COLS in lighting.js is the first kept cap column of sd2 (door-styles.js cutKeepCols)', () => {
    const lit = readFileSync(join(js, 'systems/lighting.js'), 'utf8');
    const ds = readFileSync(join(js, 'systems/door-styles.js'), 'utf8');
    const cols = lit.match(/const SLOPED_GAP_COLS\s*=\s*(\d+)\s*;/);
    const keep = ds.match(/^\s*sd2:\s*\{[\s\S]*?cutKeepCols:\s*\[\[(\d+),\s*31\]\]/m);
    assert.ok(cols && keep, 'both constants found');
    assert.equal(Number(cols[1]), Number(keep[1]));
});

// lighting.js keeps the sloped door's gap rows as local constants (no import of door-styles.js); this reads both
// sources as text so the two can't drift apart.
test('the sloped gap rows in lighting.js equal door-styles.js\'s SD2_SQUARE_BLOCK rows in the leaf frame', () => {
    const lit = readFileSync(join(js, 'systems/lighting.js'), 'utf8');
    const ds = readFileSync(join(js, 'systems/door-styles.js'), 'utf8');
    const num = (src, re, what) => { const m = src.match(re); assert.ok(m, `${what} not found`); return Number(m[1]); };
    const above = num(lit, /const SLOPED_GAP_ABOVE\s*=\s*(\d+)\s*;/, 'SLOPED_GAP_ABOVE');
    const rows = num(lit, /const SLOPED_GAP_ROWS\s*=\s*(\d+)\s*;/, 'SLOPED_GAP_ROWS');
    const block = ds.match(/export const SD2_SQUARE_BLOCK\s*=\s*\{\s*x0:\s*\d+,\s*x1:\s*\d+,\s*y0:\s*(\d+),\s*y1:\s*(\d+)\s*\}/);
    assert.ok(block, 'SD2_SQUARE_BLOCK not found');
    const [y0, y1] = [Number(block[1]), Number(block[2])];
    // the leaf frame's top is SD2_CUT_ROWS_ABOVE - SD2_CUT_ART_TOP rows above the doorway centre (48 today)
    const frameTop = num(ds, /export const SD2_CUT_ART_TOP\s*=\s*SD2_CUT_ROWS_ABOVE\s*-\s*(\d+)\s*;/, 'SD2_CUT_ART_TOP');
    assert.equal(above, frameTop - y0, 'gap top: doorY - (frame top - block y0)');
    assert.equal(rows, y1 - y0 + 1, 'gap height: the block\'s rows, inclusive');
});

// ---- the bottom wall top (part 13) ------------------------------------------------------------------------
// look8/bottom.png: the strip along a room's bottom edge kept main's light where no room lies below, so each
// bottom corner showed a step against the capped side columns. Art (m01, m02, lodge): rows h-12..h are outline,
// 8 px top, outline; the side columns' tops run into it.
test('south geometry: cap rows h-12..h, its corners over the side columns, columns and their faces stop above it', () => {
    const r = wallRegions({ x: 0, y: 0, w: 320, h: 256 });
    const south = r.filter(q => q.side === 'south');
    assert.deepEqual(south.map(q => [q.corner ?? 'mid', q.x, q.y, q.w, q.h]), [['west', 0, 244, 12, 12], ['mid', 12, 244, 298, 12], ['east', 310, 244, 10, 12]]);
    for (const side of ['west', 'east']) {
        for (const kind of ['cap', 'face']) {
            const q = r.find(p => p.kind === kind && p.side === side);
            assert.equal(q.y + q.h, 244, `${side} ${kind} ends where the south cap starts`);
        }
    }
    assert.ok(south.every(q => q.kind === 'cap'), 'the bottom wall is seen from above only: no face');
});

test('south: an outer room (nothing below) caps the whole bottom strip at its own colour; corners have no room below', () => {
    const s = surfaces(spec(LAYOUTS.single), 'a');
    for (let x = 0; x < 320; x += 3) for (const y of [244, 250, 255]) assert.equal(inside(s.cap, x, y).length, 1, `(${x},${y}) capped once`);
    for (const c of s.cap.filter(q => q.side === 'south')) {
        assert.equal(c.nb, null, `${c.corner ?? 'mid'}: no room below`);
        if (c.corner) assert.equal(c.nb2, null, `${c.corner}: no room beside`);
    }
});

test('south: a full-width south room owns the strip (its back-wall face is drawn there): no cap from the north room, no double cap', () => {
    const rs = spec(LAYOUTS['north/south pair']);
    const n = surfaces(rs, 'n'), s = surfaces(rs, 's');
    assert.equal(n.cap.filter(q => q.side === 'south').length, 0, 'n caps none of its bottom strip');
    for (let x = 1; x < 320; x += 3) {
        for (const y of [308, 314, 319]) {
            assert.equal(inside(n.cap, x, y).length + inside(s.cap, x, y).length, x < 12 || x >= 310 ? 1 : 0, `(${x},${y}): only s's column caps`);
            assert.equal(inside([...n.fill, ...s.fill], x, y).length, 1, `(${x},${y}) drawn once`);
        }
    }
    // with s not loaded, n's own art shows its bottom wall: n caps it
    const alone = surfaces({ n: rs.n }, 'n');
    assert.equal(inside(alone.cap, 100, 314)[0]?.side, 'south');
});

test('south: a narrower south room covers part of the strip; the rest is capped by the north room, no gap or overlap where they meet', () => {
    const rs = spec({ n: [0, 0, 10, 10], s: [0, 256, 5, 10] });
    const n = surfaces(rs, 'n'), s = surfaces(rs, 's');
    for (const y of [308, 313, 319]) {
        for (let x = 0; x < 320; x++) {
            const ns = inside([...n.floor, ...n.face, ...n.cap], x, y).length, ss = inside([...s.floor, ...s.face, ...s.cap], x, y).length;
            assert.equal(ns + ss, 1, `(${x},${y}) in exactly one surface of one room`);
            if (x >= 160) assert.equal(inside(n.cap, x, y)[0]?.side, 'south', `(${x},${y}) n's bottom cap`);
        }
    }
    const mid = n.cap.find(q => q.side === 'south' && !q.corner);
    assert.equal(mid.x, 160, 'n\'s cap starts where s ends');
    assert.equal(mid.nb, null, 'nothing below that part');
    assert.ok(n.cap.some(q => q.side === 'south' && q.corner === 'east'), 'n keeps its south-east corner');
    assert.ok(!n.cap.some(q => q.side === 'south' && q.corner === 'west'), 's owns n\'s south-west corner');
});

test('south: an outdoor room open on the south has no bottom wall; its columns run to the bottom', () => {
    window.gameScenario = { rooms: { a: { outdoor: { openSides: ['south'] } } } };
    try {
        const s = surfaces(spec(LAYOUTS.single), 'a');
        assert.equal(s.cap.filter(q => q.side === 'south').length, 0);
        assert.equal(inside(s.floor, 100, 250).length, 1);
        assert.equal(inside(s.cap, 6, 250)[0]?.side, 'west');
        assert.equal(inside(s.cap, 315, 250)[0]?.side, 'east');
        assert.equal(inside(s.face, 20, 250).length, 1, 'west face to the bottom');
    } finally { window.gameScenario = undefined; }
    // open elsewhere, the bottom wall stays
    window.gameScenario = { rooms: { a: { outdoor: { openSides: ['north', 'east'] } } } };
    try {
        const s = surfaces(spec(LAYOUTS.single), 'a');
        assert.equal(inside(s.cap, 315, 250)[0]?.side, 'south', 'east open: the bottom cap runs to the edge');
        assert.equal(s.cap.find(q => q.side === 'south' && q.corner === 'west')?.nb2, null);
    } finally { window.gameScenario = undefined; }
});

test('south corners: neighbours past the side do not depend on room load order (two rooms hold the point: the lower wins)', () => {
    const order = (o, ids) => Object.fromEntries(ids.map(id => [id, o[id]]));
    // a with two 10-wide rooms stacked to each side; the side points (row h-6) lie in both of each pair
    const L = { w1: room(-320, -192, 10, 8), w2: room(-320, 0, 10, 8), a: room(0, 0, 10, 8), e1: room(320, -192, 10, 8), e2: room(320, 0, 10, 8) };
    for (const ord of [['w1', 'w2', 'a', 'e1', 'e2'], ['e2', 'e1', 'a', 'w2', 'w1'], ['a', 'w2', 'e1', 'w1', 'e2'], ['e1', 'w1', 'e2', 'a', 'w2']]) {
        const s = surfaces(order(L, ord), 'a', ord);
        const sw = s.cap.find(c => c.side === 'south' && c.corner === 'west'), se = s.cap.find(c => c.side === 'south' && c.corner === 'east');
        assert.equal(sw.nb, null, `${ord}: nothing below`); assert.equal(sw.nb2, 'w2', `${ord}: SW past the side`);
        assert.equal(se.nb, null); assert.equal(se.nb2, 'e2', `${ord}: SE past the side`);
    }
    // a room starting right below a's bottom edge is the corner's nb, in any order
    const B = { a: room(0, 0, 10, 8), b: room(0, 256, 10, 8), w: room(-320, 0, 10, 8) };
    for (const ord of [['a', 'b', 'w'], ['w', 'b', 'a'], ['b', 'w', 'a']]) {
        const sw = surfaces(order(B, ord), 'a', ord).cap.find(c => c.side === 'south' && c.corner === 'west');
        assert.equal(sw.nb, 'b'); assert.equal(sw.nb2, 'w');
    }
});

test('south corners drawn: no step where the colours match; where they differ the corner takes the darker', () => {
    const caps = (log, x, y) => log.filter(e => isCap(e) && at(e, x, y));
    // both lit: column, corner and bottom strip one colour
    let { log } = redraw({ aLevel: 1, bLevel: 1 });
    const t = [caps(log, 347, 280).pop(), caps(log, 347, 314).pop(), caps(log, 200, 314).pop(), caps(log, 6, 314).pop(), caps(log, 6, 280).pop()];
    assert.ok(t.every(Boolean), 'column, corner, strip, west corner, west column all capped');
    assert.equal(new Set(t.map(e => e.tint)).size, 1, 'one colour round the bottom of a');
    // a half lit (switching on), b lit: a's east column lifts toward b, the strip does not; the corner is the
    // darker (the strip's). A dark a lifts nowhere (the dark-room test above).
    let sys;
    ({ log, sys } = redraw({ aLevel: 0.5, bLevel: 1 }));
    const amb = (id) => sys.rooms.get(id).drawAmbient;
    const column = caps(log, 347, 280).pop(), corner = caps(log, 347, 314).pop(), strip = caps(log, 200, 314).pop();
    assert.equal(column.tint, capColor(amb('a'), amb('b'), 0.5));
    assert.equal(strip.tint, capColor(amb('a')));
    assert.equal(corner.tint, minColor(column.tint, strip.tint));
    assert.equal(corner.tint, strip.tint, 'the darker one');
    assert.ok(lumaOf(column.tint) > lumaOf(corner.tint) + 0.02, 'the colours really differ (else the test proves nothing)');
});

test('south: a doorway in the bottom wall keeps its light (no cap over the arch below its lintel); the strip either side is capped', () => {
    const rs = spec({ n: [0, 0, 10, 10] });
    rs.n.doorSprites.push({ doorProperties: { roomId: 'n', connectedRoom: 's', direction: 'south', worldX: 160, worldY: 288 } });
    const s = surfaces(rs, 'n');
    for (const y of [308, 314, 319]) {
        for (const x of [145, 160, 175]) assert.equal(inside(s.cap, x, y).length, 0, `(${x},${y}) in the doorway: no cap`);
        for (const x of [140, 180]) assert.equal(inside(s.cap, x, y)[0]?.side, 'south', `(${x},${y}) beside: capped`);
    }
});

// ---- an angled door at the usual height (room top + 80) through whole redraws -----------------------------------
const usualDoor = (opts) => redraw({ aLevel: 0, bLevel: 1, sloped: true, doorY: 80, list: [doorStrip(336, 80)], ...opts });
// Whether the light-map texel over world pixel (wx, wy) ends up in E's light, from the block stamps: a stamp fills
// the texels whose centre it holds. `tie` picks which edge takes a centre lying on it (GPUs differ, and y flips).
const litAt = (log, [ox, oy], wx, wy, tie) => {
    const cx = Math.floor((wx - ox) * RESX) + 0.5, cy = Math.floor((wy - oy) * RESX) + 0.5;
    const has = (c, from, len) => (tie === 'low' ? c >= from && c < from + len : c > from && c <= from + len);
    let v = 0xffffff;
    for (const e of log) if ((e.key === 'be_light_block' && e.blend !== ADD) && has(cx, e.tx, e.sx * BLOCK) && has(cy, e.ty, e.sy * BLOCK)) v = e.tint;
    return v === 0xc4cad8;
};

test('sloped door at an odd view: the light map puts E\'s light on the leaf steps only, no rim in W\'s wall', () => {
    for (const view of [[0, 0], [1, 0], [0, 1], [1, 1], [39, 11]]) {
        for (const open of [false, true]) {
            const { log, sys, origin } = usualDoor({ view, open });
            const [cell] = sys.sharedDoorCells([...sys.rooms.values()], (s) => s.drawAmbient);
            for (const tie of ['low', 'high']) {
                const wrong = [];
                for (let y = 24; y < 100; y++) for (let x = 318; x < 342; x++) {
                    if (litAt(log, origin, x, y, tie) !== (inside(cell.pieces, x, y).length === 1)) wrong.push(`${x},${y}`);
                }
                assert.deepEqual(wrong.slice(0, 5), [], `view ${view} ${open ? 'open' : 'shut'} ${tie}: ${wrong.length} px wrong`);
            }
        }
    }
});

test('sloped door on screen: the origin is even and every stamp keeps its world place as the view scrolls', () => {
    const at0 = usualDoor({ floorPool: true });
    const places = (log) => log.filter(e => e.key !== 'be_light_block' || e.blend !== ADD).map(e => [e.key, e.x, e.y]);
    for (const view of [[1, 0], [0, 1], [1, 1], [2, 2], [3, 3], [2.5, 1.25]]) {
        const { log, origin } = usualDoor({ view, floorPool: true });
        for (const i of [0, 1]) {
            assert.equal(Math.abs(origin[i] % 2), 0, `view ${view}: origin even`);
            assert.ok(view[i] - 64 - origin[i] >= 0 && view[i] - 64 - origin[i] < 2, `view ${view}: within 2 px of the margin`);
        }
        assert.deepEqual(places(log), places(at0.log), `view ${view}`);
    }
});

test('no shaped door cell (flat door, or W asleep): the origin stays floor(view) - MARGIN', () => {
    assert.deepEqual(redraw({ aLevel: 0, bLevel: 1, view: [1, 3] }).origin, [-63, -61]);
    assert.deepEqual(usualDoor({ view: [1, 3], live: ['b'] }).origin, [-63, -61]);
});

test('sloped door at room top + 80, whole redraw: each pixel round it filled once, the face washed off the leaf only', () => {
    const pool = { x: 300, y: 90, radius: 80, color: 0xffffff, intensity: 1 };
    const { log, sys } = usualDoor({ pools: [pool] });
    const [cell] = sys.sharedDoorCells([...sys.rooms.values()], (s) => s.drawAmbient);
    const fills = log.filter(e => e.key === 'be_light_block' && e.blend !== ADD);   // the log starts after the base white
    const washes = log.filter(isWash), faces = log.filter(isFace);
    assert.ok(washes.length > 5, 'the pool washes up the cut face');
    let onFace = 0;
    for (let y = 32; y < 96; y++) for (let x = 320; x < 342; x++) {
        const px = x + 0.5, py = y + 0.5, leaf = inside(cell.pieces, x, y).length === 1;
        assert.equal(fills.filter(e => at(e, px, py)).length, 1, `(${x},${y}) filled once`);
        if (y >= 64) continue;
        assert.ok(washes.filter(e => at(e, px, py)).length <= (leaf ? 0 : 1), `(${x},${y}): at most one wash, none on the leaf`);
        assert.equal(faces.filter(e => at(e, px, py)).length, leaf ? 0 : 1, `(${x},${y}): the face refilled off the leaf`);
        if (!leaf) onFace++;
    }
    assert.ok(onFace > 100);
});

test('sloped door: W sleeping and waking on one system draws what a fresh system draws', () => {
    for (const open of [false, true]) {
        const one = usualDoor({ open });
        const awake = usualDoor({ open }).log, asleep = usualDoor({ open, live: ['b'] }).log;
        assert.notDeepEqual(asleep, awake);
        assert.deepEqual(one.log, awake);
        for (let i = 0; i < 2; i++) {
            assert.deepEqual(one.again(['b']), asleep, `${open ? 'open' : 'shut'}: W asleep`);
            assert.deepEqual(one.again(['a', 'b']), awake, `${open ? 'open' : 'shut'}: W awake again`);
        }
    }
});

test('faceWashes: 2 px slices above the leaf sample the chord where they stand, so no stripe between neighbours', () => {
    const face = { side: 'north', x: 0, y: 12, w: 800, h: 52, base: 64, depth: 52 };
    const cols = faceWashes([{ x: 400, y: 64, radius: 40, alpha: 1 }], [face])[0].c1;   // a whole chord: every column
    let worst = 0;
    for (let radius = 40; radius <= 300; radius += 13) for (let px = 301; px < 330; px += 3.7) {
        const slices = [];
        for (let x = 320; x < 340; x += 2) slices.push({ ...face, x, w: 2, h: 52 - (x - 320) });
        for (const w of faceWashes([{ x: px, y: 70, radius, alpha: 1 }], slices)) {
            const c = Math.sqrt(radius * radius - 36);
            for (let x = w.x + 0.5; x < w.x + w.w; x++) {
                const shown = (w.c0 + ((x - w.x) / w.w) * (w.c1 - w.c0)) / cols;
                const err = Math.abs(washAlpha(shown * 2 - 1, 1, 1) - washAlpha((x - px) / c, 1, 1)) * 255;
                worst = Math.max(worst, err);
            }
        }
    }
    assert.ok(worst <= 2, `worst ${worst.toFixed(1)}/255`);
});

test('faceWashes: wash records are reused from the spare list, none made once it is full', () => {
    const face = { side: 'north', x: 0, y: 12, w: 300, h: 52, base: 64, depth: 52 };
    const pools = [{ x: 100, y: 80, radius: 40, alpha: 1 }, { x: 200, y: 80, radius: 40, alpha: 1 }];
    const out = [], spare = [];
    const first = [...faceWashes(pools, [face], out, 2, spare)];
    assert.equal(first.length, 2);
    while (out.length) spare.push(out.pop());
    const second = faceWashes(pools, [face], out, 2, spare);
    assert.deepEqual(new Set(second), new Set(first));
    assert.equal(spare.length, 0);
    const { sys } = usualDoor({ floorPool: true });
    assert.ok(sys.washSpare.length > 0 && sys.washOut.length === 0, 'the redraw hands its records back');
});

// ---- setRoomExtension (only the Cthulhu fight's view calls it): lit rects outside every room, extra open sides ----
test('a room extension lights its rects outside the rooms, opens sides, and once cleared changes nothing', () => {
    const { sys, again } = redraw({ aLevel: 1, bLevel: 1 });
    const base = again(['a', 'b']);
    const capsOf = () => sys.wallSurfaces('a', new Set(['a', 'b']), []).cap.map(c => c.side);
    const sidesBefore = new Set(capsOf());
    assert.ok(sidesBefore.has('south') && sidesBefore.has('west'), 'walls before');
    const covers = (log, x, y, tint) => log.some(e => e.tint === tint && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
    assert.ok(!covers(base, -100, 330, 0xc4cad8), 'nothing lit outside the rooms before');

    // rects only: the fills the base redraw had not all lie outside both rooms' rects
    sys.setRoomExtension('a', { rects: [{ x: -200, y: 200, w: 1400, h: 300 }] });
    const withExt = again(['a', 'b']);
    assert.ok(covers(withExt, -100, 330, 0xc4cad8) && covers(withExt, -100, 250, 0xc4cad8), 'west of the rooms and below them, in a\'s ambient');
    const extra = withExt.filter(e => !base.some(b => b.x === e.x && b.y === e.y && b.w === e.w && b.h === e.h && b.tint === e.tint));
    assert.ok(extra.length > 0);
    for (const e of extra.filter(e => e.tint === 0xc4cad8 && e.w > 0 && e.h > 0)) {
        assert.ok(e.x >= 672 || e.x + e.w <= 0 || e.y >= 320 || e.y + e.h <= 0, `piece at ${e.x},${e.y} ${e.w}x${e.h} is outside the rooms`);
    }
    assert.deepEqual(new Set(capsOf()), sidesBefore, 'no open sides given: walls kept');
    sys.setRoomExtension('a', { rects: [{ x: -200, y: 200, w: 1400, h: 300 }], open: ['south', 'east', 'west'] });
    again(['a', 'b']);
    const sidesWith = new Set(capsOf());
    assert.ok(!sidesWith.has('south') && !sidesWith.has('west') && !sidesWith.has('east') && sidesWith.has('north'), 'only the north wall keeps its caps');

    sys.setRoomExtension('a', null);
    assert.deepEqual(again(['a', 'b']), base, 'cleared: the redraw is exactly as before');
    assert.deepEqual(new Set(capsOf()), sidesBefore);
    sys.setRoomExtension('a', null);   // clearing twice is harmless
});

// ---- setRoomExtension sources (outdoor.surround adds 'surround' beside the fight view's default 'view') ----
test('room extension sources: a second source does not wipe the first, and clearing one keeps the other', () => {
    const { sys, again } = redraw({ aLevel: 1, bLevel: 1 });
    const base = again(['a', 'b']);
    const covers = (log, x, y, tint) => log.some(e => e.tint === tint && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
    sys.setRoomExtension('a', { rects: [{ x: -200, y: 200, w: 150, h: 100 }] });                       // the fight view
    sys.setRoomExtension('a', { rects: [{ x: 700, y: 200, w: 150, h: 100 }], cull: true }, 'surround');
    const both = again(['a', 'b']);
    assert.ok(covers(both, -100, 250, 0xc4cad8), 'view rect lit');
    assert.ok(covers(both, 750, 250, 0xc4cad8), 'surround rect lit');
    assert.equal(sys.roomExt.get('a').rects.length, 2);
    sys.setRoomExtension('a', null, 'surround');
    const viewOnly = again(['a', 'b']);
    assert.ok(covers(viewOnly, -100, 250, 0xc4cad8) && !covers(viewOnly, 750, 250, 0xc4cad8), 'surround cleared, view kept');
    assert.equal(sys.roomExt.get('a').cull, null, 'view never widens culling');
    sys.setRoomExtension('a', null);
    assert.deepEqual(again(['a', 'b']), base, 'both cleared: exactly as before');
    assert.equal(sys.roomExt.has('a'), false);
    sys.setRoomExtension('a', null, 'surround');   // clearing an absent source is harmless
});

test('a culling extension keeps its room lit while the room is off screen; a view extension does not', () => {
    const far = { x: 2900, y: 0, w: 600, h: 300 };
    const covers = (log, x, y, tint) => log.some(e => e.tint === tint && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
    const a = redraw({ aLevel: 1, bLevel: 1, view: [3000, 0] });
    a.sys.setRoomExtension('a', { rects: [far] });
    assert.ok(!covers(a.again(['a', 'b']), 3100, 100, 0xc4cad8), 'view source: room off screen, nothing filled (as before)');
    const b = redraw({ aLevel: 1, bLevel: 1, view: [3000, 0] });
    b.sys.setRoomExtension('a', { rects: [far], cull: true }, 'surround');
    assert.ok(covers(b.again(['a', 'b']), 3100, 100, 0xc4cad8), 'surround source: scenery in view keeps the room\'s ambient');
});

test('scenery fill covers a sleeping room\'s rect (no bright box), and still leaves an awake room to its own fill', () => {
    const scenery = { x: 320, y: 100, w: 600, h: 200 };   // across b's rect (x 320..672)
    const covers = (log, x, y, tint) => log.some(e => e.tint === tint && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
    const { sys, again } = redraw({ aLevel: 1, bLevel: 0, live: ['a'] });
    sys.setRoomExtension('a', { rects: [scenery], cull: true }, 'surround');
    assert.ok(covers(again(['a']), 500, 250, 0xc4cad8), 'b asleep: its rect takes a\'s ambient');
    assert.ok(covers(again(['a']), 800, 250, 0xc4cad8), 'and so does the scenery beyond it');
    assert.ok(!covers(again(['a', 'b']), 500, 250, 0xc4cad8), 'b awake: a\'s scenery fill stays out of it');
    assert.ok(covers(again(['a', 'b']), 500, 250, 0x101424), 'b awake and dark: its own fill');
    // an extension without scenery (the fight view) fills as it did before
    sys.setRoomExtension('a', null, 'surround');
    sys.setRoomExtension('a', { rects: [scenery] });
    assert.ok(!covers(again(['a']), 500, 250, 0xc4cad8));
});
