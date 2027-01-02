// Static sloped doorway (door style sd2, R4 plan section 6, slice S6a). Pure helpers from door-styles.js, and
// the real doors.js / rooms.js paths (decision, parts, build-once) with only Phaser's scene faked.
// Run with: node test/js/sloped-door.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const mk = (own = {}) => new Proxy(function () {}, { get: (t, k) => k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = mk({ Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } });
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const ds = await import(join(js, 'systems/door-styles.js'));
const constants = await import(join(js, 'utils/constants.js'));
const rooms = await import(join(js, 'core/rooms.js'));

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', 'export const handleUnlock = (...a) => { (globalThis.__unlockCalls ||= []).push(a); }, notifyServerUnlock = async () => ({ success: true }), playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const doors = await import(dataUrl(src));
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
const warnings = [];
console.log = () => {}; console.error = () => {}; console.warn = (...a) => warnings.push(a.join(' '));

// ---- a synthetic slope-1.0 doorway shape: frame row of the lowest opaque pixel per column ----
// the (b) shape: leaf x 0-19, seam columns 20, 21, 30, 31 empty, level block x 22-29
const SLOPE_BOTTOM = (x) => (x < 20 ? 63 - x : (x >= 22 && x <= 29 ? 43 : -1));
// first opaque row per column: the leaf's top edge is row 32 - x, the square block starts at row 12
const SLOPE_TOP = (x) => (x < 20 ? Math.max(0, 32 - x) : 12);
function frameAlpha() {
    const a = new Array(32 * 64).fill(0);
    for (let x = 0; x < 32; x++) for (let y = SLOPE_TOP(x); y <= SLOPE_BOTTOM(x); y++) a[y * 32 + x] = 255;
    return a;
}

test('cutProfileFromAlpha: lowest opaque row per column of a slope-1.0 shape; empty column is -1', () => {
    const p = ds.cutProfileFromAlpha(frameAlpha(), 32, 64);
    assert.equal(p[0], 63); assert.equal(p[10], 53); assert.equal(p[19], 44);
    for (let x = 22; x < 30; x++) assert.equal(p[x], 43);
    for (const x of [20, 21, 30, 31]) assert.equal(p[x], -1, `seam column ${x} is empty`);
    const hole = frameAlpha(); for (let y = 0; y < 64; y++) hole[y * 32 + 5] = 0;
    assert.equal(ds.cutProfileFromAlpha(hole, 32, 64)[5], -1);
});

test('unionProfiles takes the lowest row of every frame; mirrorProfile reverses the columns (flipX)', () => {
    assert.deepEqual(ds.unionProfiles([[1, 5, -1], [4, 2, -1], [0, 0, 3]]), [4, 5, 3]);
    const p = ds.cutProfileFromAlpha(frameAlpha(), 32, 64);
    const m = ds.mirrorProfile(p);
    assert.equal(m[31], p[0]); assert.equal(m[0], p[31]); assert.equal(m.length, 32);
    assert.deepEqual(ds.mirrorProfile(m), p);
});

// ---- layout through the real rooms.js, with full raw map JSON ----
const mapJson = (w, rows = 10) => {
    const cells = w * rows;
    const room = new Array(cells).fill(5), walls = new Array(cells).fill(0), dlayer = new Array(cells).fill(0);
    for (let r = 0; r < rows; r++) walls[r * w + (w - 1)] = 1;
    return {
        width: w, height: rows, tilewidth: 32, tileheight: 32, infinite: false,
        tilesets: [{ firstgid: 1, name: 'shell', columns: 4, tilewidth: 32, tileheight: 32, margin: 2, spacing: 1, tilecount: 16 }],
        layers: [
            { type: 'tilelayer', name: 'room', width: w, height: rows, data: room },
            { type: 'tilelayer', name: 'walls', width: w, height: rows, data: walls },
            { type: 'tilelayer', name: 'doors', width: w, height: rows, data: dlayer }
        ]
    };
};
let mapOverride = null;
const tilemaps = { get: (t) => { const w = Number(/^w(\d+)/.exec(t)[1]); const j = mapOverride?.(t, w) || mapJson(w); return { json: j }; } };
// Most tests here pin the old cut-out look ("cut"), which they were written for; the default look (no key) is tested
// under "scenario key sideWallDoorway" below, with keyed(null)
function layout(spec, style = 'sd2') {
    const sc = { startRoom: Object.keys(spec)[0], rooms: {}, sideWallDoorway: 'cut', ...(style ? { doorStyle: style } : {}) };
    for (const [id, [w, connections]] of Object.entries(spec)) sc.rooms[id] = { type: `w${w}`, connections };
    window.gameScenario = sc;
    const positions = rooms.calculateRoomPositions({ cache: { tilemap: tilemaps } });
    window.roomPositions = positions;
    return { sc, positions, dims: window.roomDimensions };
}
const doorsOf = (L, id) => doors.calculateDoorPositionsForRoom(id, L.positions[id], L.dims[id], L.sc.rooms[id].connections || {}, L.positions, L.dims, L.sc);

test('slopedDoorDepths: the square lies at the leaf depth (floor of the gap), below the cut; a lone door and two placed doors keep their own depths', () => {
    const d = ds.slopedDoorDepths(80);
    assert.ok(Math.abs(d.leaf - 64.45) < 1e-9 && d.square === d.leaf && d.cut === 107.5);
    const L = layout({ a: [11, { east: ['b', 'c'] }], b: [10, { west: 'a' }], c: [10, { west: 'a' }] });
    const ys = doorsOf(L, 'a').filter(x => x.direction === 'east').map(x => x.y).sort((p, q) => p - q);
    assert.equal(ys.length, 2);
    const [d0, d1] = ys.map(ds.slopedDoorDepths);
    assert.ok(d0.square < d1.leaf, 'the upper door square sorts below the lower door leaf');
    assert.ok(d1.leaf - d0.square > 0);
});

test('k range: every figure used in the scenarios sorts correctly against the leaf and the square', () => {
    assert.ok(ds.figureKInRange(0) && ds.figureKInRange(15) && !ds.figureKInRange(-2.5) && !ds.figureKInRange(15.5) && !ds.figureKInRange(-3));
    // player: depth = y + h/2 - 6 + ... (core/player.js:1050 gives y + 34.5), body bottom y + 36
    assert.equal(36 - 34.5, 1.5); const playerK = 34.5 - 36;
    assert.ok(ds.figureKInRange(playerK), `player k ${playerK}`);
    // npc: depth = y + dh/2 - (pad - 6) + 0.5 and body bottom = y - dh/2 + offsetY + bodyH (origin centre)
    const cases = [[80, 80, undefined], [80, 80, 70], [96, 96, undefined], [128, 128, 117], [128, 128, 112], [64, 64, undefined]];
    for (const [fw, fh, feet] of cases) {
        const m = constants.atlasBodyMetrics(fw, fh, feet);
        const depth = fh / 2 - (m.paddingBottom - 6) + 0.5;
        const bottom = -fh / 2 + m.offsetY + m.bodyH;
        const k = depth - bottom;
        assert.ok(ds.figureKInRange(k), `frame ${fw}x${fh} feet ${feet}: k ${k} outside (-2.5, 15.5)`);
    }
});

test('slopedEligible: each of the six rules fails with its own rule number; a good door passes', () => {
    const good = { shared: true, doorYA: 80, doorYB: 80, posYA: 0, posYB: 0, neighbourYs: [], ownerHasTile: true, formatOk: true };
    assert.deepEqual(ds.slopedEligible(good), { ok: true, rule: 0, reason: '' });
    assert.equal(ds.slopedEligible({ ...good, shared: false }).rule, 1);
    assert.equal(ds.slopedEligible({ ...good, doorYB: 112 }).rule, 2);
    assert.equal(ds.slopedEligible({ ...good, doorYA: 64, doorYB: 64 }).rule, 3);
    assert.equal(ds.slopedEligible({ ...good, posYB: 10 }).ok, false, 'the lower room top counts for rule 3');
    assert.equal(ds.slopedEligible({ ...good, neighbourYs: [80 + 139] }).rule, 4, '139 px apart fails');
    assert.equal(ds.slopedEligible({ ...good, neighbourYs: [80 - 139] }).rule, 4, 'a neighbour 139 px north fails too');
    assert.equal(ds.slopedEligible({ ...good, neighbourYs: [80 + 140] }).ok, true, '140 px apart passes');
    assert.equal(ds.SD2_NEIGHBOUR_MIN_PX, 140);
    assert.equal(ds.SD2_NEIGHBOUR_MIN_PX, ds.SD2_CUT_ROWS_ABOVE - 4);
    assert.equal(ds.slopedEligible({ ...good, ownerHasTile: false }).rule, 5);
    const r6 = ds.slopedEligible({ ...good, formatOk: false, formatReason: 'bad map' });
    assert.equal(r6.rule, 6); assert.equal(r6.reason, 'bad map');
    // S6b: a locked or gated doorway is no reason to draw flat any more (the animated leaf covers it)
    assert.equal(ds.slopedEligible({ ...good, lockedOrGated: true }).ok, true);
    assert.equal(ds.SLOPED_LOCKED_REASON, undefined, 'the rule 7 reason is gone');
    assert.equal(ds.doorwayLockedOrGated, undefined);
});

test('tilesToRemoveForDoor: a sloped door removes only the walls tile; other styles remove all', () => {
    for (const k of ['floor', 'collision', 'props', 'other']) assert.equal(ds.tilesToRemoveForDoor('sloped', k), false);
    assert.equal(ds.tilesToRemoveForDoor('sloped', 'walls'), true);
    for (const k of ['floor', 'collision', 'walls', 'props', 'other']) { assert.equal(ds.tilesToRemoveForDoor('flat', k), true); assert.equal(ds.tilesToRemoveForDoor(undefined, k), true); }
});

test('tileSourceRect and wallCutDrawList honour firstgid, columns, margin and spacing', () => {
    const j = mapJson(11);
    const ts = j.tilesets[0];
    assert.deepEqual(ds.tileSourceRect(ts, 1), { key: 'shell', sx: 2, sy: 2, sw: 32, sh: 32 });
    assert.deepEqual(ds.tileSourceRect(ts, 7), { key: 'shell', sx: 2 + 2 * 33, sy: 2 + 1 * 33, sw: 32, sh: 32 });
    const list = ds.wallCutDrawList(j, 10, 32, 96); // rows 1..3 of column 10, walls excluded
    assert.equal(list.length, 3);
    assert.deepEqual(list.map(t => t.dy), [0, 32, 64]);
    assert.ok(list.every(t => t.sx === 2 && t.sy === 35), 'gid 5 = local 4 = column 0, row 1: sy 2 + 33');
    j.tilesets[0].firstgid = 5; // gid 5 is now local 0
    assert.equal(ds.wallCutDrawList(j, 10, 32, 96)[0].sy, 2, 'gid 5 is now local 0');
});

test('checkTiledFormat refuses flip bits, offsets, compression, chunks and infinite maps', () => {
    assert.equal(ds.checkTiledFormat(mapJson(11)).ok, true);
    const flip = mapJson(11); flip.layers[0].data[3] = 5 | 0x80000000; // unsigned in JSON: 2147483653
    flip.layers[0].data[3] = 5 + 2147483648;
    assert.match(ds.checkTiledFormat(flip, 'm').reason, /flipped/);
    const off = mapJson(11); off.layers[0].offsetx = 4;
    assert.match(ds.checkTiledFormat(off).reason, /offset/);
    const comp = mapJson(11); comp.layers[0].compression = 'zlib'; comp.layers[0].data = 'eJw=';
    assert.match(ds.checkTiledFormat(comp).reason, /uncompressed/);
    const b64 = mapJson(11); b64.layers[0].encoding = 'base64';
    assert.equal(ds.checkTiledFormat(b64).ok, false);
    const chunks = mapJson(11); chunks.layers[0].chunks = [];
    assert.match(ds.checkTiledFormat(chunks).reason, /chunks/);
    const inf = mapJson(11); inf.infinite = true;
    assert.match(ds.checkTiledFormat(inf).reason, /infinite/);
});

// ---- doors.js with a fake scene ----
function fakeScene() {
    const made = [], images = [], drawn = [], cleared = [], filled = [], canvases = new Map(), canvasSizes = new Map();
    const chain = (o) => Object.assign(o, {
        setFrame(f) { this.frame = f; return this; }, setFlipX(v) { this.flipX = v; return this; },
        setOrigin(x, y) { this.origin = [x, y]; return this; }, setDepth(d) { this.depth = d; return this; },
        setAlpha(a) { this.alpha = a; return this; }, setVisible(v) { this.visible = v; return this; },
        setTint(c) { this.tint = c; return this; }, clearTint() { this.tint = undefined; return this; }, setTexture(k) { this.key = k; return this; }, setCrop(x, y, w, h) { this.isCropped = x !== undefined; this.crop = this.isCropped ? [x, y, w, h] : null; return this; }, setActive(v) { this.active = v; return this; }, play(k) { this.played = k; return this; }, once() {},
        on(ev, fn) { ((this.listeners ||= {})[ev] ||= []).push(fn); return this; },
        off(ev, fn) { if (this.listeners?.[ev]) this.listeners[ev] = this.listeners[ev].filter(f => f !== fn); return this; },
        destroy() { this.active = false; this.destroyed = true; }
    });
    const sprite = (x, y, key) => { const s = chain({ x, y, key, active: true, visible: true, alpha: 1, flipX: false, frame: 0, depth: 0, scene: {}, body: null }); made.push(s); return s; };
    const image = (x, y, key) => { const s = chain({ x, y, key, active: true, visible: true, alpha: 1, depth: 0 }); images.push(s); return s; };
    const ctxFor = (key, w, h) => ({
        drawImage: (...a) => drawn.push([key, ...a.slice(1)]),
        clearRect: (...a) => cleared.push([key, ...a]),
        fillRect(...a) { filled.push([key, this.globalCompositeOperation, this.fillStyle, ...a]); },
        getImageData: (x, y, cw, ch) => {
            const data = new Uint8ClampedArray(cw * ch * 4);
            for (let f = 0; f < cw / 32; f++) for (let px = 0; px < 32; px++) for (let r = SLOPE_TOP(px); r <= SLOPE_BOTTOM(px); r++) data[(r * cw + f * 32 + px) * 4 + 3] = 255;
            return { data };
        }
    });
    return {
        made, images, drawn, cleared, filled,
        add: { sprite, image, zone: (x, y) => ({ x, y, setInteractive() { return this; }, destroy() {} }), graphics: () => mk() },
        physics: { add: { existing(s) { s.body = { enable: true, setSize() {}, setOffset(x, y) { s.bodyOffset = [x, y]; }, setImmovable() {} }; }, collider() {} } },
        anims: { exists: (k) => k === 'door_sd2_open' || k === 'door_side_open' },
        cache: { tilemap: tilemaps },
        textures: {
            createCanvas: (key, w, h) => { const t = { context: ctxFor(key, w, h), refresh() {} }; canvases.set(key, t); canvasSizes.set(key, [w, h]); return t; },
            get: () => ({ getSourceImage: () => ({}) }),
            exists: () => true,
            remove: (key) => canvases.delete(key)
        },
        canvases, canvasSizes
    };
}
function buildWorld(spec, order, style = 'sd2', opts = {}) {
    const L = layout(spec, style);
    if (opts.mutate) opts.mutate(L.sc);
    const scene = fakeScene();
    window.rooms = {}; window.discoveredRooms = new Set();
    doors.resetSlopedState();
    doors.initializeDoors(scene, window.rooms);
    window.game = { scene: { isActive: () => true } };
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit() {} };
    window.npcManager = { npcs: new Map() };
    window.npcBehaviorManager = { getBehavior: () => null };
    window.player = { x: 0, y: 0, body: null };
    doors.doorwayVisuals.clear();
    const add = (id) => {
        window.rooms[id] = { position: L.positions[id], map: { widthInPixels: L.dims[id].widthPx, heightInPixels: L.dims[id].heightPx } };
        window.rooms[id].doorSprites = doors.createDoorSpritesForRoom(id, L.positions[id], opts.fullData?.[id] ?? null);
        window.discoveredRooms.add(id);
    };
    for (const id of order) add(id);
    return { L, scene, add };
}
const PAIR = { a: [11, { east: 'b' }], b: [10, { west: 'a' }] };
const sides = (id) => window.rooms[id].doorSprites.filter(s => s.doorProperties.isSideDoor);

test('an eligible sd2 door is a shut leaf: frame 0, origin (0.5, 0.75), never flipped, leaf depth', () => {
    const { L } = buildWorld(PAIR, ['a', 'b']);
    const da = sides('a')[0], db = sides('b')[0];
    for (const s of [da, db]) {
        assert.equal(s.doorProperties.sloped, true);
        assert.equal(s.frame, ds.DOOR_STYLES.sd2.side.closedFrame, 'shut until it opens');
        assert.equal(s.flipX, false);
        assert.deepEqual(s.origin, [0.5, 0.75]);
        assert.ok(Math.abs(s.depth - ds.slopedDoorDepths(s.y).leaf) < 1e-9);
        assert.deepEqual(s.bodyOffset, [0, 32]);
    }
    assert.equal(warnings.length, 0);
    assert.equal(doors.isSlopedDoorway(da.x, da.y), true);
    assert.ok(L.positions.b);
});

test('a door that fails a rule draws flat with a console warning (a 10|11 pair is not shared)', () => {
    warnings.length = 0;
    buildWorld({ a: [10, { east: 'b' }], b: [11, { west: 'a' }] }, ['a', 'b']);
    const s = sides('a')[0];
    assert.notEqual(s.doorProperties.sloped, true);
    assert.equal(s.frame, ds.DOOR_STYLES.default?.side?.closedFrame ?? 0);
    assert.ok(warnings.some(w => /uses sd2 but .*shared/.test(w)), warnings.join('|'));
    assert.equal(doors.isSlopedDoorway(s.x, s.y), false);
});

test('a multi-door wall whose rooms place the door at different heights falls back flat (rule 2 warning)', () => {
    warnings.length = 0;
    buildWorld({ a: [11, { east: ['b', 'c'] }], b: [10, { west: 'a' }], c: [10, { west: 'a' }] }, ['a', 'b', 'c']);
    assert.ok(sides('a').every(s => s.doorProperties.sloped !== true));
    assert.ok(warnings.some(w => /different heights/.test(w)), warnings.join('|'));
});

test('parts are built once: west room alone shows the square and hides the cut; the owner loading shows the cut', () => {
    const { scene, add } = buildWorld(PAIR, ['a']);
    window.rooms.a && doors.buildDoorStyleParts('a');
    assert.equal(doors.doorwayStyleParts.size, 1);
    const [parts] = [...doors.doorwayStyleParts.values()];
    assert.ok(scene.images.includes(parts.square) && parts.square.visible !== false, 'the square is visible from A alone');
    assert.equal(parts.cut.visible, false, 'the cut waits for the owner room');
    assert.equal(parts.square.depth, ds.slopedDoorDepths(parts.square.y).square);
    const n = scene.images.length;
    add('b'); doors.buildDoorStyleParts('b'); doors.buildDoorStyleParts('b'); doors.buildDoorStyleParts('a');
    assert.equal(doors.doorwayStyleParts.size, 1);
    assert.equal(scene.images.length, n, 'no second set of parts');
    assert.equal(parts.cut.visible, true); assert.equal(parts.cut.alpha, 1);
});

test('either load order builds the same wall cut, from the painter (west) room map', () => {
    const run = (order) => {
        const w = buildWorld(PAIR, [order[0]]);
        doors.buildDoorStyleParts(order[0]);
        w.add(order[1]); doors.buildDoorStyleParts(order[1]);
        return { drawn: JSON.stringify(w.scene.drawn), cleared: JSON.stringify(w.scene.cleared), n: w.scene.images.length };
    };
    const ab = run(['a', 'b']), ba = run(['b', 'a']);
    assert.deepEqual(ab, ba);
    assert.ok(ab.n === 4, 'one square, one cut, one wall-top strip and one lintel');
});

const SQ = ds.SD2_SQUARE_BLOCK;

test('wall cut: tiles drawn from the painter map column, then rows at or above the union profile cleared (canvas from the constants)', () => {
    const { scene, } = buildWorld(PAIR, ['a', 'b']);
    doors.buildDoorStyleParts('b'); // one build, no repaint, so the clears below are one paint's
    const cutDraws = scene.drawn.filter(d => String(d[0]).startsWith('sd2cut_'));
    assert.ok(cutDraws.length >= 2, 'tiles were drawn');
    assert.ok(cutDraws.every(d => d[1] === 2 && d[2] === 35 && d[3] === 32), 'margin and spacing applied');
    const clears = scene.cleared.filter(c => String(c[0]).startsWith('sd2cut_'));
    assert.equal(clears.length, 32);
    const T = ds.SD2_CUT_ART_TOP;
    assert.deepEqual(clears[0].slice(1), [0, 0, 1, T + 64], 'x=0: canvas rows 0 down to the bottom slope, so nothing above the leaf is cut (B1)');
    assert.deepEqual(clears[10].slice(1), [10, 0, 1, T + 54]);
    assert.deepEqual(clears[19].slice(1), [19, 0, 1, T + 45]);
    assert.deepEqual(clears[25].slice(1), [25, 0, 1, ds.SD2_CUT_ROWS], 'x=25 is a cap column (cutKeepCols): cleared whole, the wall-top strip draws it');
    assert.equal(scene.canvasSizes.get([...scene.canvases.keys()].find(k => k.startsWith('sd2cut_')))?.join('x'), `32x${ds.SD2_CUT_ROWS}`);
});

test('wall cut: the cap stripe (x 20-31) is cleared whole from the cut (the strip owns it); the wedge columns keep wall pixels below the door', () => {
    const { scene } = buildWorld(PAIR, ['a', 'b']);
    doors.buildDoorStyleParts('b');
    const clears = scene.cleared.filter(c => String(c[0]).startsWith('sd2cut_'));
    assert.equal(clears.length, 32, 'one rect per column, nothing more (no room stacked below)');
    for (let x = 20; x <= 31; x++) assert.deepEqual(clears[x].slice(1), [x, 0, 1, ds.SD2_CUT_ROWS], `column ${x}: cleared whole`);
    for (const x of [0, 19]) assert.ok(clears[x][4] < ds.SD2_CUT_ROWS, `column ${x} keeps wall pixels below the door`);
});

test('cut constants derive from one number: canvas rows, art top, origin y', () => {
    assert.equal(ds.SD2_CUT_ART_TOP, ds.SD2_CUT_ROWS_ABOVE - 48);
    assert.equal(ds.SD2_CUT_ROWS, ds.SD2_CUT_ROWS_ABOVE + 48);
    assert.equal(ds.SD2_CUT_ORIGIN_Y, ds.SD2_CUT_ROWS_ABOVE / ds.SD2_CUT_ROWS);
    assert.ok(ds.SD2_CUT_ROWS_ABOVE >= 144, 'covers a 128 px cell with margin');
    assert.equal(window.DoorStyles.SD2_CUT_ROWS_ABOVE, ds.SD2_CUT_ROWS_ABOVE);
});

test('the cut image: origin from the constants, bounds door.y - ROWS_ABOVE to door.y + 48, bottom edge unchanged, over the square (which lies at the leaf depth)', () => {
    const { scene } = buildWorld(PAIR, ['a', 'b']);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const [parts] = [...doors.doorwayStyleParts.values()];
    assert.deepEqual(parts.cut.origin, [0.5, ds.SD2_CUT_ORIGIN_Y]);
    const h = ds.SD2_CUT_ROWS;
    const top = parts.cut.y - parts.cut.origin[1] * h, bottom = top + h;
    assert.equal(top, parts.cut.y - ds.SD2_CUT_ROWS_ABOVE);
    assert.equal(bottom, parts.cut.y + 48, 'bottom edge as before (door.y + 48)');
    assert.equal(parts.cut.depth, ds.slopedDoorDepths(parts.cut.y).cut);
    assert.equal(parts.square.depth, ds.slopedDoorDepths(parts.square.y).leaf, 'the square is floor: leaf depth');
    assert.ok(parts.square.depth < parts.cut.depth);
    assert.ok(scene.images.includes(parts.top), 'the strip is an image of the scene');
});

test('cutClearCols is empty and cutKeepCols is [[20,31]] on the eleven sloped styles; no other style has either; sd2 is never drawn flipped', () => {
    const SLOPED = ['sd2', 'eh_lodge_sd2', 'eh_lodge_light_sd2', 'eh_lodge_stone_sd2', 'eh_lodge_iron_sd2', 'eh_lodge_plank_sd2', 'sd2_grey',
        'lth_office', 'lth_steel', 'lth_wood', 'lth_secure'];
    for (const name of SLOPED) {
        assert.deepEqual(ds.DOOR_STYLES[name].side.cutClearCols, [], name);
        assert.deepEqual(ds.DOOR_STYLES[name].side.cutKeepCols, [[20, 31]], name);
    }
    for (const [name, st] of Object.entries(ds.DOOR_STYLES)) {
        if (SLOPED.includes(name)) continue;
        assert.equal(st.side?.cutClearCols, undefined, `${name} has no cutClearCols`);
        assert.equal(st.side?.cutKeepCols, undefined, `${name} has no cutKeepCols`);
    }
    const src = readFileSync(new URL('../../public/break_escape/js/systems/doors.js', import.meta.url), 'utf8');
    assert.match(src, /flipX = \(direction === 'east'\) && !sloped;/, 'a sloped door is never flipped');
});

test('the wall-top strip reads the resolved style side.cutKeepCols: changing or removing it changes the strip; eh_lodge_sd2 uses its own value; the cut clears those columns whole; cutClearCols stays an opt-in on the cut', () => {
    const T = ds.SD2_CUT_ART_TOP, R = ds.SD2_CUT_ROWS;
    const paint = (style, mutate) => {
        const side = ds.DOOR_STYLES[style].side;
        const saved = { keep: side.cutKeepCols, clear: side.cutClearCols };
        try {
            if (mutate) mutate(side);
            const { scene } = buildWorld(PAIR, ['a', 'b'], style);
            doors.buildDoorStyleParts('b');
            const of = (p) => scene.cleared.filter(c => String(c[0]).startsWith(p)).map(c => c.slice(1));
            const h = scene.canvasSizes.get([...scene.canvases.keys()].find(k => k.startsWith('sd2top_')))?.[1];
            return { cut: of('sd2cut_'), top: of('sd2top_'), h };
        } finally {
            side.cutKeepCols = saved.keep; side.cutClearCols = saved.clear;
        }
    };
    const wholeCols = (p) => p.top.filter(r => r[1] === 0 && r[2] === 1 && r[3] === p.h).map(r => r[0]);
    const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    // eh_lodge_sd2 resolves to its own side, whose value is [[20, 31]]: the strip keeps 20-31, the cut clears them
    const base = paint('eh_lodge_sd2');
    assert.ok(base.h > 0);
    assert.deepEqual(wholeCols(base), range(0, 19), 'the strip is the cap columns only');
    for (let x = 20; x <= 31; x++) assert.deepEqual(base.cut[x], [x, 0, 1, R], `the cut clears cap column ${x} whole`);
    // Changing the eh_lodge_sd2 value changes its strip: only 22-23 are kept
    const changed = paint('eh_lodge_sd2', (side) => { side.cutKeepCols = [[22, 23]]; });
    assert.notDeepEqual(changed.top, base.top, 'a changed value changes the strip');
    assert.deepEqual(wholeCols(changed), range(0, 31).filter(x => x !== 22 && x !== 23));
    for (let x = 24; x <= 29; x++) assert.deepEqual(changed.cut[x], [x, 0, 1, T + 44], `cut column ${x} falls back to the profile rule`);
    // sd2 itself: removing its value keeps nothing (the fallback reads sd2, which now has none)
    const removed = paint('sd2', (side) => { delete side.cutKeepCols; });
    assert.deepEqual(wholeCols(removed), range(0, 31), 'no kept columns: the strip draws nothing');
    // the other style's own value is what counts: an emptied eh_lodge_sd2 is not refilled from sd2
    const emptied = paint('eh_lodge_sd2', (side) => { side.cutKeepCols = []; });
    assert.deepEqual(wholeCols(emptied), range(0, 31));
    for (let x = 22; x <= 29; x++) assert.deepEqual(emptied.cut[x], [x, 0, 1, T + 44]);
    // the opt-in cutClearCols still clears whole on the cut
    const cleared = paint('eh_lodge_sd2', (side) => { side.cutKeepCols = []; side.cutClearCols = [[22, 23]]; });
    assert.deepEqual(cleared.cut[22], [22, 0, 1, R]); assert.deepEqual(cleared.cut[23], [23, 0, 1, R]);
    assert.deepEqual(cleared.cut[24], [24, 0, 1, T + 44]);
    assert.deepEqual(wholeCols(cleared), range(0, 31), 'cutClearCols does not touch the strip');
    // restored: the shipped values are untouched
    assert.deepEqual(ds.DOOR_STYLES.sd2.side.cutKeepCols, [[20, 31]]);
    assert.deepEqual(ds.DOOR_STYLES.eh_lodge_sd2.side.cutKeepCols, [[20, 31]]);
    assert.deepEqual(ds.DOOR_STYLES.eh_lodge_sd2.side.cutClearCols, []);
});

test('wallCutClearRects without cutClearCols is exactly the profile rule (every other style unchanged)', () => {
    const profile = [63, 50, -1, 43, 43, -1, 0, 95];
    const before = profile.map((low, x) => [x, 0, 1, low >= 0 ? Math.min(96, low + 1) : 96]); // the pre-change rule, restated
    assert.deepEqual(ds.wallCutClearRects(profile, 96), before);
    assert.deepEqual(ds.wallCutClearRects(profile, 96, undefined), before);
    assert.deepEqual(ds.wallCutClearRects(profile, 96, []), before);
    const withCols = ds.wallCutClearRects(profile, 96, [[3, 4]]);
    assert.deepEqual(withCols[3], [3, 0, 1, 96]);
    assert.deepEqual(withCols[4], [4, 0, 1, 96]);
    for (const x of [0, 1, 2, 5, 6, 7]) assert.deepEqual(withCols[x], before[x]);
});

test('wallCutClearRects: covered columns clear down to the profile, uncovered columns clear whole; the profile comes from alpha', () => {
    assert.deepEqual(ds.wallCutClearRects([63, -1, 43], 96), [[0, 0, 1, 64], [1, 0, 1, 96], [2, 0, 1, 44]]);
    assert.deepEqual(ds.wallCutClearRects([200], 96), [[0, 0, 1, 96]], 'never past the canvas');
    const a = frameAlpha();
    for (let y = 0; y < 64; y++) a[y * 32 + 26] = 0; // punch a hole through column 26
    const rects = ds.wallCutClearRects(ds.cutProfileFromAlpha(a, 32, 64), 96);
    assert.deepEqual(rects[26], [26, 0, 1, 96], 'a column the alpha leaves empty is not cut');
    assert.deepEqual(rects[25], [25, 0, 1, 44]);
});

test('wallCutClearRects: artTop shifts every profile row; keepCols clear nothing (or only the square block); the other columns are untouched', () => {
    const profile = [63, 50, -1, 43, 43, -1, 0, 95];
    const plain = ds.wallCutClearRects(profile, 96);
    assert.deepEqual(ds.wallCutClearRects(profile, 96, undefined, 0, undefined, undefined), plain, 'omitted artTop, keepCols and squareClear: today');
    const T = 32;
    const shifted = ds.wallCutClearRects(profile, 128, undefined, T);
    assert.deepEqual(shifted.map(r => r[3]), [T + 64, T + 51, 128, T + 44, T + 44, 128, T + 1, 128], 'low + 1 rows below the art top; -1 columns whole; never past the canvas');
    const kept = ds.wallCutClearRects(profile, 128, undefined, T, [[3, 5]]);
    assert.equal(kept.length, profile.length, 'one entry per column');
    for (const x of [3, 4, 5]) assert.deepEqual(kept[x], [x, 0, 1, 0], `kept column ${x}: nothing cleared`);
    for (const x of [0, 1, 2, 6, 7]) assert.deepEqual(kept[x], shifted[x], `column ${x} not affected`);
    assert.deepEqual(ds.wallCutClearRects(profile, 128, [[3, 4]], T, [[3, 5]])[3], [3, 0, 1, 0], 'keep wins over clear');
    const sq = ds.wallCutClearRects(profile, 128, undefined, T, [[3, 5]], { x0: 4, x1: 4, y0: 12, y1: 43 });
    assert.deepEqual(sq[4], [4, T + 12, 1, 32], 'the square block of a kept column is cleared');
    assert.deepEqual(sq[3], [3, 0, 1, 0]);
});

test('B1: for x 0-19 the rows above the top slope are cleared (nothing of the north frame is in the cut); for x 20-31 nothing is cleared', () => {
    const profile = ds.cutProfileFromAlpha(frameAlpha(), 32, 64);
    const rects = ds.wallCutClearRects(profile, ds.SD2_CUT_ROWS, [], ds.SD2_CUT_ART_TOP, [[20, 31]]);
    for (let x = 0; x < 20; x++) {
        const [, y, , h] = rects[x];
        assert.equal(y, 0, `column ${x}: the clear starts at canvas row 0`);
        assert.ok(h >= ds.SD2_CUT_ART_TOP + SLOPE_TOP(x), `column ${x}: the clear covers the canvas down past the top slope`);
        assert.equal(h, ds.SD2_CUT_ART_TOP + SLOPE_BOTTOM(x) + 1, `column ${x}: and ends at the bottom slope`);
    }
    for (let x = 20; x < 32; x++) {
        const [, y, , h] = rects[x];
        assert.ok(h === 0 || (x >= SQ.x0 && x <= SQ.x1 && y === ds.SD2_CUT_ART_TOP + SQ.y0), `column ${x}: no cap pixel outside the square is cleared`);
    }
});

test('a bad owner map (flip bits) draws the door flat with the rule 6 warning', () => {
    warnings.length = 0;
    mapOverride = (t, w) => { const j = mapJson(w); j.layers[0].data[0] = 5 + 2147483648; return j; };
    try {
        buildWorld(PAIR, ['a', 'b']);
        assert.notEqual(sides('a')[0].doorProperties.sloped, true);
        assert.ok(warnings.some(w => /flipped/.test(w)), warnings.join('|'));
    } finally { mapOverride = null; }
});

test('a scenario without sd2 builds no parts and no decisions: unsloped doors behave as before', () => {
    const { scene } = buildWorld(PAIR, ['a', 'b'], null);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    assert.equal(doors.slopedDecisions.size, 0);
    assert.equal(doors.doorwayStyleParts.size, 0);
    assert.equal(scene.images.length, 0);
    assert.notEqual(sides('a')[0].doorProperties.sloped, true);
});

// ---- S6b: locked and gated sd2 doors draw sloped and shut ----
test('S6b: a locked room, a locked or gated door entry and a gate no longer force a doorway flat, and no rule 7 warning is made', () => {
    const cases = {
        'room b locked': { mutate: (sc) => { sc.rooms.b.locked = true; } },
        'room a locked': { mutate: (sc) => { sc.rooms.a.locked = true; } },
        'door entry locked': { mutate: (sc) => { sc.rooms.a.doors = [{ connectedRoom: 'b', locked: true }]; } },
        'gate on door entry': { mutate: (sc) => { sc.rooms.b.doors = [{ connectedRoom: 'a', gate: { type: 'pin' } }]; } },
        'gate in loading room data': { fullData: { a: { doors: [{ connectedRoom: 'b', gate: { type: 'pin' } }] } } }
    };
    for (const [name, o] of Object.entries(cases)) {
        warnings.length = 0;
        buildWorld(PAIR, ['a', 'b'], 'sd2', o);
        for (const id of ['a', 'b']) for (const sp of sides(id)) {
            assert.equal(sp.doorProperties.sloped, true, `${name}: ${id} draws sloped`);
            assert.equal(sp.frame, 0, `${name}: shut (frame 0)`);
            assert.deepEqual(sp.origin, [0.5, 0.75], name);
        }
        assert.equal(warnings.filter(w => /uses sd2/.test(w)).length, 0, `${name}: no flat-fallback warning: ${warnings.join('|')}`);
        assert.equal(doors.isSlopedDoorway(sides('a')[0].x, sides('a')[0].y), true, name);
        doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
        assert.equal(doors.doorwayStyleParts.size, 1, `${name}: square and cut stand once`);
    }
});

test('S6b: a locked room does not flatten its other sd2 doorways (the S6a minor)', () => {
    // a - b - c in a row: only the b-c doorway's room is locked; the a-b doorway must stay sloped, and so must b-c
    const ROW = { a: [11, { east: 'b' }], b: [11, { west: 'a', east: 'c' }], c: [10, { west: 'b' }] };
    warnings.length = 0;
    buildWorld(ROW, ['a', 'b', 'c'], 'sd2', { mutate: (sc) => { sc.rooms.c.locked = true; } });
    for (const id of ['a', 'b', 'c']) for (const sp of sides(id)) assert.equal(sp.doorProperties.sloped, true, `${id} ${sp.doorProperties.direction}`);
    assert.equal(warnings.filter(w => /uses sd2/.test(w)).length, 0, warnings.join('|'));
});

test('S6b: a locked sloped door keeps its lock properties and its solid body (the leaf is the door)', () => {
    buildWorld(PAIR, ['a', 'b'], 'sd2', { mutate: (sc) => { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; } });
    const s = sides('a')[0];
    assert.equal(s.doorProperties.locked, true);
    assert.equal(s.doorProperties.lockType, 'key');
    assert.equal(s.doorProperties.sloped, true);
    assert.equal(s.body.enable, true, 'shut leaf blocks the player');
    assert.deepEqual(s.bodyOffset, [0, 32]);
});

test('wall cut: the painter room map is used, even when the owner room map would give other tiles (different gids), in both load orders', () => {
    // the painter is the west room (w11, a); the owner is the east room (w10, b). Only the seam columns differ:
    // painter column 10 holds gid 9 (sy 68), owner column 0 holds gid 13 (sy 101), everything else gid 5 (sy 35)
    mapOverride = (t, w) => {
        const j = mapJson(w);
        j.layers[0].data.fill(5);
        for (let r = 0; r < 10; r++) {
            if (w === 11) j.layers[0].data[r * 11 + 10] = 9;
            else j.layers[0].data[r * 10] = 13;
        }
        return j;
    };
    try {
        for (const order of [['a', 'b'], ['b', 'a']]) {
            const w = buildWorld(PAIR, [order[0]]);
            doors.buildDoorStyleParts(order[0]); w.add(order[1]); doors.buildDoorStyleParts(order[1]);
            const cutDraws = w.scene.drawn.filter(d => String(d[0]).startsWith('sd2cut_'));
            assert.ok(cutDraws.length >= 2);
            assert.ok(cutDraws.every(d => d[2] === 68), `${order}: sy ${cutDraws.map(d => d[2])} come from the painter w11 column 10 (gid 9), not the owner w10 column 0 (gid 13)`);
        }
    } finally { mapOverride = null; }
});

test('wall cut: rows the painter does not cover (a shorter painter room) come from the owner map; rows it covers from the painter', () => {
    const tall = (w, h, fill) => {
        const j = mapJson(w);
        j.height = h;
        j.layers.forEach(l => { l.height = h; l.data = new Array(w * h).fill(0); });
        j.layers[0].data.fill(fill);
        return j;
    };
    // Rooms placed by positionMultipleRooms can differ in y; the layout helper cannot make a sloped pair of that kind
    // (rule 2), so the positions are set by hand: painter a covers world rows 128-447, the taller owner b 0-639.
    mapOverride = (t, w) => (w === 10 ? tall(10, 20, 5) : tall(11, 10, 9)); // owner gid 5 -> sy 35, painter gid 9 -> sy 68
    try {
        const w = buildWorld(PAIR, ['a', 'b']);
        const bx = w.L.positions.b.x;
        window.roomPositions = { a: { x: 0, y: 128 }, b: { x: bx, y: 0 } };
        window.roomDimensions = { a: { heightPx: 320 }, b: { heightPx: 640 } };
        const d = { ownerId: 'b', otherId: 'a', x: bx + 16, y: 160 }; // canvas world rows 16..207
        const list = doors.cutDrawListFor(ds, d);
        const canvasTop = d.y - ds.SD2_CUT_ROWS_ABOVE;
        const painterRows = list.filter(t => t.sy === 68), ownerRows = list.filter(t => t.sy === 35);
        assert.ok(painterRows.length > 0 && ownerRows.length > 0, `both sources are used: painter ${painterRows.length}, owner ${ownerRows.length}`);
        assert.equal(painterRows.length + ownerRows.length, list.length);
        for (const t of painterRows) assert.ok(canvasTop + t.dy >= 128 && canvasTop + t.dy + 32 <= 448, 'painter tiles only where it paints');
        for (const t of ownerRows) assert.ok(canvasTop + t.dy + 32 <= 128, 'owner tiles only where the painter does not');
    } finally { mapOverride = null; }
});

test('decision step reads the painter map: a bad painter map draws flat with the rule 6 warning; a bad owner map alone does not', () => {
    const flipAt = (size) => (t, w) => { const j = mapJson(w); if (w === size) j.layers[0].data[0] = 5 + 2147483648; return j; };
    warnings.length = 0;
    mapOverride = flipAt(11); // a is the painter
    try {
        buildWorld(PAIR, ['a', 'b']);
        assert.notEqual(sides('a')[0].doorProperties.sloped, true, 'bad painter map: flat');
        assert.ok(warnings.some(x => /flipped/.test(x) && /painter/.test(x) || /flipped/.test(x)), warnings.join('|'));
    } finally { mapOverride = null; }
    warnings.length = 0;
    mapOverride = flipAt(10); // b is the owner
    try {
        buildWorld(PAIR, ['a', 'b']);
        assert.equal(sides('a')[0].doorProperties.sloped, true, 'bad owner map alone: still sloped');
        assert.equal(warnings.filter(x => /uses sd2/.test(x)).length, 0, warnings.join('|'));
    } finally { mapOverride = null; }
    // rule 5 reads the painter's door cell too: no visible tile in the painter column at the door row draws flat
    warnings.length = 0;
    mapOverride = (t, w) => { const j = mapJson(w); if (w === 11) j.layers[0].data.fill(0); return j; };
    try {
        buildWorld(PAIR, ['a', 'b']);
        assert.notEqual(sides('a')[0].doorProperties.sloped, true);
        assert.ok(warnings.some(x => /painter room has no visible tile/.test(x)), warnings.join('|'));
    } finally { mapOverride = null; }
});

// Minor 3 of the R1 review: the owner map feeds the cut too, so its format is checked before it is read. A chunked or
// non-array owner layer used to throw inside wallCutDrawList (in slopedDecisionFor); it is skipped now.
test('an owner map the wall-cut builder cannot read (chunked, non-array data) neither throws nor changes the decision', () => {
    warnings.length = 0;
    for (const bad of [(j) => { j.layers[0].data = { not: 'an array' }; }, (j) => { j.layers[0].chunks = [{ data: [5] }]; delete j.layers[0].data; }, (j) => { j.layers = null; }]) {
        mapOverride = (t, w) => { const j = mapJson(w); if (w === 10) bad(j); return j; };
        try {
            const w = buildWorld(PAIR, ['a', 'b']);
            assert.equal(sides('a')[0].doorProperties.sloped, true, 'the painter map decides: still sloped');
            assert.equal(warnings.filter(x => /uses sd2/.test(x)).length, 0, warnings.join('|'));
            const dd = doorsOf(w.L, 'a')[0];
            const list = doors.cutDrawListFor(ds, { ownerId: 'b', otherId: 'a', x: dd.x, y: dd.y });
            assert.ok(list.length > 0, 'the painter column is still drawn');
        } finally { mapOverride = null; }
    }
});

test('M1: the cut shows only while the painter room is loaded and paired (east only hidden, both shown, west unloaded hidden, reload shown with the same pixels)', async () => {
    const stacking = await import(join(js, 'utils/room-stacking.js'));
    const saved = window.seamPairsForRoom;
    window.seamPairsForRoom = (id) => stacking.seamPairsFor(id, window.rooms, window.roomDimensions);
    try {
        const w = buildWorld(PAIR, ['b']); // east (owner) only
        doors.buildDoorStyleParts('b');
        const [parts] = [...doors.doorwayStyleParts.values()];
        assert.equal(parts.cut.visible, false, 'east only: hidden');
        const mark = () => [w.scene.drawn.length, w.scene.cleared.length];
        let m = mark();
        w.add('a'); doors.buildDoorStyleParts('a');
        assert.equal(parts.cut.visible, true, 'both loaded and paired: shown'); assert.equal(parts.cut.alpha, 1);
        assert.equal(parts.top.visible, true, 'the strip shows with the cut'); assert.equal(parts.top.alpha, 1);
        // a load repaints in place: the pixels of one repaint
        const pixels = JSON.stringify(w.scene.drawn.slice(m[0])) + JSON.stringify(w.scene.cleared.slice(m[1]));
        // the west room is given back (restoreSeamHiding hook), so its column no longer paints
        doors.hideSlopedCutsFor('a');
        assert.equal(parts.cut.visible, false, 'west given back: hidden'); assert.equal(parts.cut.alpha, 0);
        assert.equal(parts.top.visible, false, 'the strip hides with the cut'); assert.equal(parts.top.alpha, 0);
        doors.buildDoorStyleParts('b'); // another room load does not bring it back
        assert.equal(parts.cut.visible, false, 'still hidden after an unrelated load');
        assert.equal(parts.top.visible, false);
        const n = w.scene.images.length, canvases = [...w.scene.canvases.keys()].sort().join();
        m = mark();
        doors.buildDoorStyleParts('a'); // the west room loads again
        assert.equal(parts.cut.visible, true, 'reload: shown'); assert.equal(w.scene.images.length, n, 'parts are not rebuilt');
        assert.equal(parts.top.visible, true);
        assert.equal(JSON.stringify(w.scene.drawn.slice(m[0])) + JSON.stringify(w.scene.cleared.slice(m[1])), pixels, 'same pixels');
        assert.equal([...w.scene.canvases.keys()].sort().join(), canvases, 'the same canvases, repainted in place');
        // the west room removed from window.rooms: not paired, so the next refresh hides it
        delete window.rooms.a;
        doors.hideSlopedCutsFor('a');
        assert.equal(parts.cut.visible, false, 'west gone: hidden');
        // a hook that does nothing for a room that is not any doorway's painter
        doors.hideSlopedCutsFor('zzz');
    } finally { window.seamPairsForRoom = saved; }
});

// Minor 4 of the R1 review: a room a failed preview left half-built is dropped by rooms.js discardFailedRoom (not exported:
// the call is pinned from source), and the cut that copies it, or sits on it, comes down with it.
test('discardFailedRoom hides the cuts of the discarded room: painter and owner; the painter\'s stays down until it loads again', async () => {
    const roomsSrc = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    assert.match(roomsSrc, /function discardFailedRoom\(roomId\) \{[\s\S]*?delete window\.rooms\[roomId\];[\s\S]*?window\.hideSlopedCutsForDiscarded\?\.\(roomId\);[\s\S]*?\n\}/);
    const stacking = await import(join(js, 'utils/room-stacking.js'));
    const saved = window.seamPairsForRoom;
    window.seamPairsForRoom = (id) => stacking.seamPairsFor(id, window.rooms, window.roomDimensions);
    try {
        const w = buildWorld(PAIR, ['a', 'b']);
        doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
        const [parts] = [...doors.doorwayStyleParts.values()];
        assert.equal(parts.cut.visible, true, 'both loaded: shown');
        delete window.rooms.b; doors.hideSlopedCutsForDiscarded('b');
        assert.equal(parts.cut.visible, false, 'owner discarded: hidden');
        w.add('b'); doors.buildDoorStyleParts('b');
        assert.equal(parts.cut.visible, true, 'owner loads again: shown');
        delete window.rooms.a; doors.hideSlopedCutsForDiscarded('a');
        assert.equal(parts.cut.visible, false, 'painter discarded: hidden');
        w.add('b'); doors.buildDoorStyleParts('b');
        assert.equal(parts.cut.visible, false, 'an owner load does not bring it back');
        w.add('a'); doors.buildDoorStyleParts('a');
        assert.equal(parts.cut.visible, true, 'painter loads again: shown');
        doors.hideSlopedCutsForDiscarded('zzz'); // a room that is no doorway's: nothing happens
    } finally { window.seamPairsForRoom = saved; }
});

test('a group layer, or a tileset of another tile size, in the owner map draws flat with the rule 6 warning', () => {
    const cases = {
        'group layer': [(j) => { j.layers.push({ type: 'group', name: 'extra', layers: [] }); }, /group layer/],
        'tile size': [(j) => { j.tilesets[0].tilewidth = 16; j.tilesets[0].tileheight = 16; }, /tileset .* is 16x16, the map is 32x32/]
    };
    for (const [name, [mut, re]] of Object.entries(cases)) {
        warnings.length = 0;
        mapOverride = (t, w) => { const j = mapJson(w); mut(j); return j; };
        try {
            buildWorld(PAIR, ['a', 'b']);
            assert.notEqual(sides('a')[0].doorProperties.sloped, true, name);
            assert.ok(warnings.some(w => re.test(w)), `${name}: ${warnings.join('|')}`);
        } finally { mapOverride = null; }
    }
});

test('a missing tileset texture draws the door flat (decision step) and buildWallCut refuses with a console error', () => {
    warnings.length = 0;
    const errors = [];
    const savedError = console.error; console.error = (...a) => errors.push(a.join(' '));
    try {
        const w = buildWorld(PAIR, ['a', 'b']);
        // the decision was taken with textures present; now the texture goes missing before the parts are built
        w.scene.textures.exists = () => false;
        doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
        assert.equal(doors.doorwayStyleParts.size, 0, 'no parts');
        assert.equal(w.scene.images.length, 0, 'no stray square');
        assert.ok(errors.some(e => /tileset texture/.test(e)), errors.join('|'));
        // a fresh world with the texture missing from the start: flat at the decision step
        warnings.length = 0;
        const w2 = buildWorld(PAIR, [], 'sd2');
        w2.scene.textures.exists = () => false;
        w2.add('a'); w2.add('b');
        assert.ok(sides('a').every(s => s.doorProperties.sloped !== true), 'flat');
        assert.ok(warnings.some(x => /tileset texture .* is not loaded/.test(x)), warnings.join('|'));
    } finally { console.error = savedError; }
});

test('slopedDecisionFor: sloped textures present gives sloped; a missing leaf or square sheet gives flat with a warning', () => {
    const cases = [['sd2', null], ['sd2', 'door_sd2_square'], ['sd2', 'door_sd2_leaf'],
        ['eh_lodge_light_sd2', null], ['eh_lodge_light_sd2', 'door_sd2_square_light']];
    for (const [style, missingKey] of cases) {
        warnings.length = 0;
        const w = buildWorld(PAIR, [], style);
        w.scene.textures.exists = (k) => k !== missingKey;
        w.add('a'); w.add('b');
        const sloped = sides('a').every(s => s.doorProperties.sloped === true);
        if (missingKey === null) {
            assert.ok(sloped, 'textures present: sloped as before');
            assert.equal(warnings.length, 0, warnings.join('|'));
        } else {
            assert.ok(sides('a').every(s => s.doorProperties.sloped !== true), `${missingKey} missing: flat`);
            assert.ok(warnings.some(x => x.includes(`'${missingKey}' is not loaded`) && /draws flat/.test(x)), warnings.join('|'));
        }
    }
});

test('a failed wall cut leaves no stray square and no canvas, and a retry builds exactly one set', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const realDraw = w.scene.textures.createCanvas;
    let fail = true;
    w.scene.textures.createCanvas = (key, ...r) => { const t = realDraw(key, ...r); if (fail) { t.context.drawImage = () => { throw new Error('boom'); }; } return t; };
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    assert.equal(doors.doorwayStyleParts.size, 0, 'nothing registered');
    assert.ok(w.scene.images.every(i => i.destroyed), 'every image made was destroyed');
    assert.equal(w.scene.canvases.size, 0, 'the canvas texture was removed');
    fail = false;
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    assert.equal(doors.doorwayStyleParts.size, 1);
    assert.equal(w.scene.images.filter(i => !i.destroyed).length, 4, 'one square, one cut, one strip and one lintel, no key clash');
});

test('a failure after the cut is built (the second image throws) destroys the square and removes the canvas, then a retry is clean', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const realImage = w.scene.add.image;
    let calls = 0, fail = true;
    w.scene.add.image = (...a) => { if (fail && calls++ % 2 === 1) throw new Error('boom'); return realImage(...a); };
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    assert.equal(doors.doorwayStyleParts.size, 0);
    assert.ok(w.scene.images.length === 2 && w.scene.images.every(i => i.destroyed), 'both squares were destroyed');
    assert.equal(w.scene.canvases.size, 0, 'the canvas was removed');
    fail = false;
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    assert.equal(doors.doorwayStyleParts.size, 1);
    assert.equal(w.scene.images.filter(i => !i.destroyed).length, 4);
});

test('a failure at the strip image (the third image throws) destroys square and cut and removes both canvases, then a retry is clean', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const realImage = w.scene.add.image;
    let calls = 0, fail = true;
    w.scene.add.image = (...a) => { if (fail && calls++ === 2) throw new Error('boom'); return realImage(...a); };
    doors.buildDoorStyleParts('b');
    assert.equal(doors.doorwayStyleParts.size, 0);
    assert.ok(w.scene.images.length === 2 && w.scene.images.every(i => i.destroyed), 'cut and square destroyed');
    assert.equal(w.scene.canvases.size, 0, 'the cut and strip canvases were removed');
    fail = false;
    doors.buildDoorStyleParts('b');
    assert.equal(doors.doorwayStyleParts.size, 1);
    assert.equal(w.scene.images.filter(i => !i.destroyed).length, 4);
    assert.deepEqual([...w.scene.canvases.keys()].map(k => k.split('_')[0]).sort(), ['sd2cut', 'sd2lin', 'sd2top']);
});

// ---- S6b: the animated leaf ----
const animatedLeaves = () => Object.values(window.rooms).flatMap(r => r.animatedDoors || []);
function openSides(id, byNpc = 'npc1', opts = {}) {
    window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor() {}, rebuildWorldGrid() {}, scene: null };
    window.removeWallTilesForDoorInRoom = () => {};
    const s = sides(id)[0];
    return { s, ok: doors.openDoorForNpc(s, byNpc, opts) };
}

test('S6b: opening a sloped door (from either room) swings the leaf with door_sd2_open: one sprite, origin (0.5, 0.75), no flip, same depth', () => {
    for (const from of ['a', 'b']) {
        const { scene } = buildWorld(PAIR, ['a', 'b']);
        doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
        const squares = scene.images.filter(i => i.key === 'door_sd2_square').length;
        const { s, ok } = openSides(from);
        assert.equal(ok, true, from);
        assert.equal(s.active, false, 'the solid sprite is gone');
        const leaves = animatedLeaves();
        assert.equal(leaves.length, 1, `${from}: one animated leaf, no static twin`);
        const leaf = leaves[0];
        assert.equal(leaf.played, 'door_sd2_open');
        assert.equal(leaf.frame, 0, 'it starts shut');
        assert.deepEqual(leaf.origin, [0.5, 0.75]);
        assert.equal(leaf.flipX, false);
        assert.ok(Math.abs(leaf.depth - ds.slopedDoorDepths(leaf.y).leaf) < 1e-9);
        assert.equal(leaf.x, s.x); assert.equal(leaf.y, s.y);
        // the fake scene's setTexture now works, so the open square shows as its sd2thr_ canvas
        assert.equal(scene.images.filter(i => i.key === 'door_sd2_square' || String(i.key).startsWith('sd2thr_')).length, squares, 'the square stands once and stays');
        assert.equal(doors.doorwayStyleParts.size, 1);
    }
});

test('S6b: a locked sloped door stays shut for an NPC, and opens with the animation when the hook lets it through', () => {
    buildWorld(PAIR, ['a', 'b'], 'sd2', { mutate: (sc) => { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; } });
    const refused = openSides('a');
    assert.equal(refused.ok, false);
    assert.equal(animatedLeaves().length, 0, 'still shut');
    assert.equal(refused.s.frame, 0);
    const passed = openSides('a', 'npc1', { passedByHook: true });
    assert.equal(passed.ok, true);
    assert.equal(animatedLeaves()[0].played, 'door_sd2_open');
});

test('S6b: with no registered animation the leaf rests on the open frame (never a stuck shut door)', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    w.scene.anims = { exists: () => false };
    openSides('a');
    const leaf = animatedLeaves()[0];
    assert.equal(leaf.frame, ds.DOOR_STYLES.sd2.side.openFrame);
});

// ---- S6b (R1 m4): the gate and unlock paths on real sloped sprites made by createDoorSpritesForRoom ----
const SD2_SHEET = ds.doorParts({ style: 'sd2', tint: null }, 'side').closed;
// The fake sprites get what _applySprite and the gate need of a Phaser sprite: the scene's anim table, an
// anims.currentAnim, a texture key, and a play/playReverse that end where the real animation ends
function dressSprite(s, scene) {
    const log = [];
    s.log = log;
    s.scene = scene;
    s.texture = { key: SD2_SHEET };
    s.anims = { currentAnim: null };
    s.play = (k) => { log.push('play:' + k); s.played = k; s.anims.currentAnim = { key: k }; s.frame = 4; return s; };
    s.playReverse = (k) => { log.push('rev:' + k); s.frame = 1; return s; };
    s.once = (ev, fn) => { s._done = fn; };
    return s;
}
function gateWorld(gate, { locked = false } = {}) {
    const alerts = [], events = [];
    const gates = new DoorGates();
    window.doorGates = gates;
    window.playUISound = () => {};
    window.cancelClickToMove = () => {};
    window.gameAlert = (msg, type, title, ms) => alerts.push({ msg, type, title, ms });
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, markSideDoorCorridor() {}, rebuildWorldGrid() {}, scene: null };
    window.removeWallTilesForDoorInRoom = () => {};
    window.roomDataCache = new Map();
    const w = buildWorld(PAIR, ['a', 'b'], 'sd2', { mutate: (sc) => {
        sc.rooms.b.doors = [{ connectedRoom: 'a', direction: 'west', gate }];
        if (locked) { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; }
    } });
    window.doorGates = gates;   // buildWorld does not touch it; keep the real one
    window.eventDispatcher = { emit: (e, d) => events.push([e, d]) };
    const spriteA = sides('a')[0], spriteB = sides('b')[0];
    for (const sp of [spriteA, spriteB]) dressSprite(sp, w.scene);
    const g = [...gates.groups.values()][0];
    return { ...w, gates, g, alerts, events, spriteA, spriteB };
}
const GATE = { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'never', deniedText: 'The side door is bolted for the night.' };

test('S6b gate on real sloped sprites: both leaves join one gate, shut (frame 0), bodies on', () => {
    const { g, spriteA, spriteB } = gateWorld(GATE);
    assert.ok(g, 'a gate group exists');
    assert.equal(g.sprites.size, 2);
    for (const s of [spriteA, spriteB]) {
        assert.equal(s.doorProperties.sloped, true);
        assert.equal(s.frame, 0);
        assert.equal(s.body.enable, true);
    }
});

test('S6b gate on real sloped sprites: a refused crossing leaves the leaf shut and the body on, and shows deniedText', async () => {
    const w = gateWorld(GATE);
    const outside = w.g.securedRoom === 'a' ? 'b' : 'a';
    window.currentPlayerRoom = outside; window.lastPlayerRoom = outside;
    window.gameState = { globalVariables: { never: false } };
    const clicked = outside === 'a' ? w.spriteA : w.spriteB;
    window.player = { x: clicked.x, y: clicked.y, body: null };
    await doors.handleDoorInteraction(clicked);
    assert.equal(w.alerts.length, 1, 'one refusal');
    assert.equal(w.alerts[0].msg, GATE.deniedText);
    assert.equal(w.alerts[0].type, 'error');
    assert.ok(w.events.some(([e]) => e === 'door_gate_denied'));
    for (const s of [w.spriteA, w.spriteB]) {
        assert.equal(s.frame, 0, 'the leaf stays shut');
        assert.equal(s.body.enable, true, 'the body stays on');
        assert.equal(s.active, true, 'the sprite is not destroyed');
        assert.deepEqual(s.log, [], 'no animation played');
    }
    assert.equal(w.g.open, false);
});

test('S6b gate on real sloped sprites: an exit crossing opens the leaf (open anim, frame 4, body off); closing reverses to frame 0 and the body returns', async () => {
    const w = gateWorld(GATE);
    const inside = w.g.securedRoom;
    window.currentPlayerRoom = inside; window.lastPlayerRoom = inside;
    window.gameState = { globalVariables: { never: false } };
    const clicked = inside === 'a' ? w.spriteA : w.spriteB;
    window.player = { x: clicked.x, y: clicked.y, body: null };
    await doors.handleDoorInteraction(clicked);
    assert.equal(w.g.open, true, 'leaving opens the gate');
    assert.equal(w.alerts.length, 0, 'no refusal on the way out');
    for (const s of [w.spriteA, w.spriteB]) {
        assert.deepEqual(s.log, ['play:door_sd2_open']);
        assert.equal(s.frame, ds.DOOR_STYLES.sd2.side.openFrame, 'ends on the open frame');
        assert.equal(s.body.enable, false, 'the body is off for the player leaving');
        assert.equal(s.doorProperties.open, true);
        assert.equal(s.doorProperties.sloped, true);
    }
    // he has gone through: step away from the doorway, then the gate shuts
    window.player = { x: clicked.x + 400, y: clicked.y + 400, body: null };
    assert.equal(w.gates.close(w.g), true);
    for (const s of [w.spriteA, w.spriteB]) {
        assert.deepEqual(s.log.slice(1), ['rev:door_sd2_open'], 'the leaf swings shut again');
        s._done();
        assert.equal(s.frame, 0, 'ends on the shut frame');
        assert.equal(s.body.enable, true, 'the body is back on');
        assert.equal(s.doorProperties.open, false);
    }
});

test('a sloped gate opening shows the open threshold in its gap, and shutting again puts the shut square back', async () => {
    const w = gateWorld(GATE);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const p = [...doors.doorwayStyleParts.values()][0];
    const shutKey = p.squareKey, shutDepth = p.square.depth;
    assert.equal(p.square.key ?? p.square.texture?.key, shutKey, 'shut: the square');
    const inside = w.g.securedRoom;
    window.currentPlayerRoom = inside; window.lastPlayerRoom = inside;
    window.gameState = { globalVariables: { never: false } };
    const clicked = inside === 'a' ? w.spriteA : w.spriteB;
    window.player = { x: clicked.x, y: clicked.y, body: null };
    await doors.handleDoorInteraction(clicked);
    assert.equal(w.g.open, true);
    assert.ok(p.thresholdKey?.startsWith('sd2thr_'), 'open: the square shows the threshold canvas');
    assert.equal(p.square.key, p.thresholdKey);
    assert.equal(p.square.depth, doors.openThresholdDepth([...doors.slopedDecisions.values()][0]), 'at the threshold depth');
    window.player = { x: clicked.x + 400, y: clicked.y + 400, body: null };
    assert.equal(w.gates.close(w.g), true);
    assert.equal(p.square.key, shutKey, 'shut again: the shut square');
    assert.equal(p.square.depth, shutDepth);
    // and a second opening shows the threshold again
    assert.equal(w.gates.open(w.g), true);
    assert.equal(p.square.key, p.thresholdKey, 'opened again: the threshold');
});

test('S6b locked sloped door: a player click asks the server and the door blocks until the unlock lands, then the leaf opens and the body goes', async () => {
    window.doorGates = new DoorGates();   // a fresh registry: no gate left over from the tests above
    const w = buildWorld(PAIR, ['a', 'b'], 'sd2', { mutate: (sc) => { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; } });
    window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor() {}, rebuildWorldGrid() {}, scene: null };
    window.removeWallTilesForDoorInRoom = () => {};
    window.roomDataCache = new Map();
    window.playUISound = () => {};
    window.gameAlert = () => {};
    const s = sides('a')[0];
    assert.equal(s.doorProperties.locked, true);
    globalThis.__unlockCalls = [];
    window.player = { x: s.x, y: s.y, body: null };
    await doors.handleDoorInteraction(s);
    assert.equal(globalThis.__unlockCalls.length, 1, 'the click went to the server unlock path (stubbed handleUnlock)');
    assert.equal(globalThis.__unlockCalls[0][0], s);
    assert.equal(s.body.enable, true, 'blocks before the unlock');
    assert.equal(s.frame, 0);
    assert.equal(s.active, true);
    assert.equal(animatedLeaves().length, 0, 'no leaf yet');
    // the server confirmed: unlock-system.js calls window.unlockDoor
    window.unlockDoor(s, null);
    assert.equal(s.doorProperties.locked, false);
    assert.equal(s.body.enable, false, 'the solid sprite no longer blocks');
    assert.equal(s.active, false, 'the solid sprite is gone');
    const leaves = animatedLeaves();
    assert.equal(leaves.length, 1, 'one animated leaf');
    assert.equal(leaves[0].played, 'door_sd2_open');
    assert.deepEqual(leaves[0].origin, [0.5, 0.75]);
    assert.equal(leaves[0].x, s.x); assert.equal(leaves[0].y, s.y);
    assert.ok(w.scene);
});

// ---- NPC routes meet a shut (reloaded) sd2 leaf exactly as they meet a shut flat door ----
// Real createDoorSpritesForRoom; the pathfinding manager records what the real code marks walkable.
function marksFor(style, { locked = false, gated = false } = {}) {
    const marks = [];
    const gates = gated ? { register: () => true, isGate: () => true } : undefined;
    window.pathfindingManager = { markDoorWalkable: (...a) => marks.push(a), markSideDoorCorridor() {}, rebuildWorldGrid() {}, scene: null };
    window.doorGates = gates;
    buildWorld(PAIR, ['a', 'b'], style, { mutate: (sc) => { if (locked) { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; } } });
    window.doorGates = undefined;
    return marks.map(([room, , , dir, shut]) => `${room}:${dir}:${shut}`).sort();
}

test('NPC route: a shut sd2 doorway is marked walkable and shut, with the same marks as a shut flat door', () => {
    const flat = marksFor(null), sd2 = marksFor('sd2');
    assert.ok(flat.length >= 1);
    assert.deepEqual(sd2, flat);
    assert.ok(sd2.every(m => m.endsWith(':true')), 'shut: the planner crosses it, the body stays solid');
    const s = sides('a')[0];
    assert.equal(s.doorProperties.sloped, true);
    assert.equal(s.doorProperties.open, false);
});

test('NPC route: a locked sd2 door is not marked walkable, as a locked flat door is not; a gated one is left to door-gates in both', () => {
    assert.deepEqual(marksFor('sd2', { locked: true }), marksFor(null, { locked: true }));
    assert.equal(marksFor('sd2', { locked: true }).filter(m => m.startsWith('a:')).length, 0);
    assert.deepEqual(marksFor('sd2', { gated: true }), []);
    assert.deepEqual(marksFor(null, { gated: true }), []);
});

test('NPC route: openDoorForNpc opens a shut sd2 leaf as it does a flat door, and refuses a locked one and a gate in both styles', () => {
    for (const style of ['sd2', null]) {
        buildWorld(PAIR, ['a', 'b'], style);
        assert.equal(openSides('a').ok, true, `shut ${style}`);
        buildWorld(PAIR, ['a', 'b'], style, { mutate: (sc) => { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; } });
        assert.equal(openSides('a').ok, false, `locked ${style}`);
        buildWorld(PAIR, ['a', 'b'], style);
        window.doorGates = { isGate: () => true };
        assert.equal(openSides('a').ok, false, `gated ${style}`);
        window.doorGates = undefined;
    }
});

// ---- the reloaded guard: a shut sd2 leaf blocks the world grid; the route walker swings it open (real code throughout) ----
// Real doors.js leaf, real NPCPathfindingManager on the vendored EasyStar, real NPCBehavior._openSideDoorToward.
// Before the fix nothing opened the leaf for a patrol (only npc-walk walkers call openDoorForNpc), so the leg was
// unreachable for ever (live game 23675); these fail on the engine without _openSideDoorToward.
import vm from 'node:vm';
vm.runInThisContext(readFileSync(join(js, '../../../test/js/vendor/easystar-0.4.4.js'), 'utf8'));
globalThis.EasyStar = globalThis.EasyStar || vm.runInThisContext('EasyStar');
const { NPCPathfindingManager } = await import(join(js, 'systems/npc-pathfinding.js'));
const { NPCBehavior } = await import(join(js, 'systems/npc-behavior.js'));

function reloadedWorld(mutate, style = 'sd2') {
    buildWorld(PAIR, ['a', 'b'], style, mutate ? { mutate } : {});
    const leafA = sides('a')[0];
    const T = 32, dx = leafA.x, dy = leafA.y;
    const statics = [], dyn = [], later = [];
    const box = (list, cx, cy, w, h) => { const b = { enable: true, immovable: true, left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2 }; list.push(b); return b; };
    // walls: the shared column except at the door row, guard bars either side of the door, a ceiling and a floor
    for (let y = -64; y < 400; y += T) if (Math.abs(y + T / 2 - dy) > T / 2) box(statics, dx, y + T / 2, 16, T);
    box(statics, dx, dy - T / 2, T * 2, 8); box(statics, dx, dy + T / 2, T * 2, 8);
    for (let x = dx - 480; x < dx + 480; x += T) { box(statics, x, -8, T, 16); box(statics, x, 328, T, 16); }
    for (let y = -64; y < 400; y += T) { box(statics, dx - 480, y, 16, T); box(statics, dx + 480, y, 16, T); }
    // both leaves: frame 0, body on, as after a reload. Sprite body = the 32 px bottom half-frame at the door centre
    for (const id of ['a', 'b']) for (const sp of sides(id)) { sp.body = Object.assign(box(dyn, sp.x, sp.y, T, T), { setSize() {}, setOffset() {}, setImmovable() {} }); const d0 = sp.destroy; sp.destroy = function () { this.body.enable = false; d0.call(this); }; }
    const scene = { time: { delayedCall: (ms, fn) => later.push(fn) }, physics: { world: { bounds: { x: dx - 600, y: -200, width: 1200, height: 800 }, staticBodies: { iterate: f => statics.forEach(f) }, bodies: { iterate: f => dyn.forEach(f) } } } };
    const pm = new NPCPathfindingManager(scene);
    pm.roomBounds.set('a', { x: 2, y: 2, width: 6, height: 6, mapWidth: 11, mapHeight: 10, worldX: window.roomPositions.a.x, worldY: window.roomPositions.a.y });
    pm.roomBounds.set('b', { x: 2, y: 2, width: 6, height: 6, mapWidth: 10, mapHeight: 10, worldX: window.roomPositions.b.x, worldY: window.roomPositions.b.y });
    pm.rebuildWorldGrid(); pm.worldPathfinder.enableSync();
    window.pathfindingManager = pm; window.removeWallTilesForDoorInRoom = () => {};
    window.rooms.a.doorSprites.forEach(sp => { sp.scene = { time: scene.time, tweens: { killTweensOf() {} } }; });
    const leg = () => { let got = 'unset'; pm.findWorldPath(dx - 96, dy, dx + 96, dy, (p) => { got = p; }); return got; };
    return { leafA, pm, leg, later };
}
const guardOpens = (npcId = 'south_guard') => NPCBehavior.prototype._openSideDoorToward.call({ roomId: 'a', npcId }, 'b');

test('reloaded guard: a shut sd2 leaf (frame 0, body on, room_b loaded) leaves his leg unreachable until the walker opens it', () => {
    const { leafA, pm, leg, later } = reloadedWorld();
    assert.equal(leafA.frame, 0); assert.equal(leafA.body.enable, true); assert.ok(window.rooms.b);
    assert.equal(leg(), null, 'no path across the shut leaf: this is the stall');
    assert.equal(guardOpens(), true);
    assert.equal(leafA.body.enable, false, 'no body is left for the player to bump');
    // openDoor rebuilds the grid 250 ms later (the far leaf's body is gone by then); a first plan inside that gap
    // may still miss, and the route walker retries after 2 s
    later.splice(0).forEach(f => f()); pm.worldPathfinder.enableSync();
    const path = leg();
    assert.ok(path && path.length > 0, 'the leg now crosses the doorway');
    assert.ok(path.some(p => p.x > leafA.x) && path[0].x < leafA.x);
    assert.equal(animatedLeaves().length > 0, true, 'the leaf swings open visibly (door_sd2_open)');
});

test('reloaded guard: a LOCKED sd2 door still stops him (no open, no corridor, leg unreachable)', () => {
    const { leafA, leg } = reloadedWorld((sc) => { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; });
    assert.equal(guardOpens(), false);
    assert.equal(leafA.body.enable, true);
    assert.equal(leafA.doorProperties.open, false);
    assert.equal(leg(), null);
});

test('reloaded guard: a gated sd2 doorway is left to door-gates (the walker does not open it)', () => {
    window.doorGates = { isGate: () => true, register: () => false };
    try {
        const { leg } = reloadedWorld();
        assert.equal(guardOpens(), false);
        assert.equal(leg(), null);
    } finally { window.doorGates = undefined; }
});

// The real route-leg planner (chooseWaypointTargetMultiRoom) on the same world: his first leg is into a room he does not
// stand in (route[0] = room b, he is in a), so transitionToNextRoom never runs. The unreachable-retry branch opens the
// leaf, and plans again after openDoor's 250 ms rebuild (R1 minors 1 and 2), not after the 2 s back-off.
function firstLegGuard(w, now = { t: 1000 }, off = 40, route = [{ room: 'b', waypoints: [{ x: 3, y: 3 }] }]) {
    const g = Object.create(NPCBehavior.prototype);
    Object.assign(g, {
        npcId: 'south_guard', roomId: 'a', sprite: { x: w.leafA.x - off, y: w.leafA.y, body: null }, pathfindingManager: w.pm,
        config: { patrol: { multiRoom: true, waypointMode: 'sequential', route, currentSegmentIndex: 0, waypointIndex: 0, changeDirectionInterval: 3000 } },
        patrolTarget: null, currentPath: [], pathIndex: 0, _pathRetryAfter: 0, _pathfindingInProgress: false, pathFollowingActive: false,
        clockNow: () => now.t, _haltForRoute() {}, _haltNoPath() {}, _approachRouteGate: () => false
    });
    return g;
}

test('reloaded guard, first leg into a room he is not in: the unreachable branch opens the leaf and retries in 300 ms, then crosses', () => {
    const w = reloadedWorld(); const now = { t: 1000 }; const g = firstLegGuard(w, now);
    g.chooseWaypointTargetMultiRoom(now.t);
    assert.equal(w.leafA.body.enable, false, 'the retry branch swung the leaf open');
    assert.equal(g._pathRetryAfter, 1300, 'retries once the grid has rebuilt, not after 2 s');
    assert.equal(g.currentPath.length, 0);
    w.later.splice(0).forEach(f => f()); w.pm.worldPathfinder.enableSync();
    now.t = 1300; g.chooseWaypointTargetMultiRoom(now.t);
    assert.ok(g.currentPath.length > 0, 'the second plan crosses the doorway');
    assert.ok(g.currentPath.some(p => p.x > w.leafA.x));
});

test('reloaded guard, first leg: a locked leaf is not opened by the retry branch (2 s back-off, no path)', () => {
    const w = reloadedWorld((sc) => { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; }); const now = { t: 1000 }; const g = firstLegGuard(w, now);
    g.chooseWaypointTargetMultiRoom(now.t);
    assert.equal(w.leafA.body.enable, true);
    assert.equal(g._pathRetryAfter, 3000);
    assert.equal(g.currentPath.length, 0);
});

// ---- flat east/west doors: the same reload stall, the same opener (commit B) ----
// A flat side door is built shut with its body on, exactly like the sd2 leaf, so after a reload the patrol's leg across
// it is null for ever. These fail on the engine of commit A (the opener only took sloped leaves).
test('reloaded guard, FLAT east/west door (shut, unlocked, body on, next room loaded): the walker opens it and he crosses', () => {
    const { leafA, pm, leg, later } = reloadedWorld(null, null);
    assert.equal(leafA.doorProperties.sloped === true, false, 'a flat door');
    assert.equal(leafA.doorProperties.isSideDoor, true);
    assert.equal(leafA.body.enable, true); assert.ok(window.rooms.b);
    assert.equal(leg(), null, 'no path across the shut flat door: this is the stall');
    assert.equal(guardOpens(), true);
    assert.equal(leafA.body.enable, false);
    later.splice(0).forEach(f => f()); pm.worldPathfinder.enableSync();
    const path = leg();
    assert.ok(path && path.length > 0, 'the leg now crosses the doorway');
    assert.ok(path.some(p => p.x > leafA.x) && path[0].x < leafA.x);
});

test('reloaded guard, FLAT east/west door: a LOCKED door and a gate still stop him', () => {
    const lockedW = reloadedWorld((sc) => { sc.rooms.b.locked = true; sc.rooms.b.lockType = 'key'; sc.rooms.b.requires = 'k1'; }, null);
    assert.equal(guardOpens(), false);
    assert.equal(lockedW.leafA.body.enable, true);
    assert.equal(lockedW.leafA.doorProperties.open, false);
    assert.equal(lockedW.leg(), null);
    window.doorGates = { isGate: () => true, register: () => false };
    try {
        const gated = reloadedWorld(null, null);
        assert.equal(guardOpens(), false);
        assert.equal(gated.leg(), null);
    } finally { window.doorGates = undefined; }
});

test('reloaded guard, FLAT door: first leg into a room he is not in opens it in the retry branch and crosses 300 ms on', () => {
    const w = reloadedWorld(null, null); const now = { t: 1000 }; const g = firstLegGuard(w, now);
    g.chooseWaypointTargetMultiRoom(now.t);
    assert.equal(w.leafA.body.enable, false);
    assert.equal(g._pathRetryAfter, 1300);
    w.later.splice(0).forEach(f => f()); w.pm.worldPathfinder.enableSync();
    now.t = 1300; g.chooseWaypointTargetMultiRoom(now.t);
    assert.ok(g.currentPath.length > 0 && g.currentPath.some(p => p.x > w.leafA.x));
});

test('north/south doors are untouched: the walker never asks to open one (their opening is carved when built)', () => {
    let asked = 0; const prevOpen = window.openDoorForNpc;
    const ns = { active: true, doorProperties: { isSideDoor: false, sloped: false, connectedRoom: 'b', open: false, locked: false } };
    window.rooms = { a: { doorSprites: [ns] }, b: {} };
    window.openDoorForNpc = () => { asked++; return true; };
    try {
        assert.equal(NPCBehavior.prototype._openSideDoorToward.call({ roomId: 'a', npcId: 'g' }, 'b'), false);
        assert.equal(NPCBehavior.prototype._openSideDoorToward.call({ roomId: 'a', npcId: 'g' }, ['b']), false);
    } finally { window.openDoorForNpc = prevOpen; }
    assert.equal(asked, 0);
});

// ---- fix5: the retry branch opens only the leg's door, and a door opens when he is near it, not when the leg is chosen ----
const spyOpen = () => { const calls = []; const prev = window.openDoorForNpc; window.openDoorForNpc = (d, id) => { calls.push(d); return prev(d, id); }; return { calls, restore: () => { window.openDoorForNpc = prev; } }; };
const stubDoor = (room, x, over = {}) => ({ active: true, doorProperties: { isSideDoor: true, connectedRoom: room, open: false, locked: false, worldX: x, worldY: 100, direction: 'east', ...over } });

test('two shut doors in one room: the retry branch opens only the door of the segment he is heading for', () => {
    const w = reloadedWorld(null, null); const now = { t: 1000 };
    const g = firstLegGuard(w, now, 40, [{ room: 'b', waypoints: [{ x: 3, y: 3 }] }, { room: 'c', waypoints: [{ x: 3, y: 3 }] }]);
    const other = stubDoor('c', w.leafA.x, { worldY: w.leafA.y + 64 });
    window.rooms.c = {}; window.rooms.a.doorSprites.push(other);
    const spy = spyOpen();
    try {
        g.chooseWaypointTargetMultiRoom(now.t);
        assert.equal(w.leafA.body.enable, false, 'the door to room b (his leg) opened');
        assert.equal(other.doorProperties.open, false);
        assert.ok(!spy.calls.includes(other), 'the door to room c (a route room, not his leg) was never asked');
    } finally { spy.restore(); delete window.rooms.c; window.rooms.a.doorSprites.pop(); }
});

test('near: of two doors in range of the walkers route only the one within reach opens', () => {
    const near = stubDoor('b', 100), far = stubDoor('c', 700);
    window.rooms = { a: { doorSprites: [near, far] }, b: {}, c: {} };
    const opened = []; const prev = window.openDoorForNpc; window.openDoorForNpc = (d) => { opened.push(d); return true; };
    try {
        const self = { roomId: 'a', npcId: 'g', npcBodyPos: () => ({ x: 70, y: 100 }), _walkToSideDoor: () => assert.fail('already near one door') };
        assert.equal(NPCBehavior.prototype._openSideDoorToward.call(self, ['b', 'c'], { near: true }), true);
        assert.deepEqual(opened, [near]);
    } finally { window.openDoorForNpc = prev; }
});

test('a flat door to a room that is not loaded is left shut (the walk must load the room first)', () => {
    const w = reloadedWorld(null, null);
    delete window.rooms.b;
    assert.equal(guardOpens(), false);
    assert.equal(w.leafA.body.enable, true);
    assert.equal(w.leafA.doorProperties.open, false);
});

test('a flat door that is already open is not asked again', () => {
    const w = reloadedWorld(null, null);
    w.leafA.doorProperties.open = true;
    const spy = spyOpen();
    try { assert.equal(guardOpens(), false); assert.equal(spy.calls.length, 0); } finally { spy.restore(); }
});

test('near: a guard across the room walks to the floor beside the shut door first, and it opens as he arrives', () => {
    const w = reloadedWorld(null, null); const now = { t: 1000 }; const g = firstLegGuard(w, now, 160);
    g.chooseWaypointTargetMultiRoom(now.t);
    assert.equal(w.leafA.body.enable, true, 'the door stays shut while he is 5 tiles off');
    assert.equal(g.patrolTarget?.doorApproach, true, 'he is heading for the spot beside the door');
    assert.ok(g.patrolTarget.x < w.leafA.x && w.leafA.x - g.patrolTarget.x <= 64, 'on his own side, close to it');
    assert.ok(g.currentPath.length > 0 && g.currentPath.every(p => p.x < w.leafA.x), 'the walk stays in his room');
    // he arrives: the next choice opens it and waits for the grid
    g.sprite.x = g.patrolTarget.x; g.patrolTarget = null; g.currentPath = []; g.pathFollowingActive = false;
    now.t = 2000; g.chooseWaypointTargetMultiRoom(now.t);
    assert.equal(w.leafA.body.enable, false, 'opened once he is near');
    assert.equal(g._pathRetryAfter, 2300);
    w.later.splice(0).forEach(f => f()); w.pm.worldPathfinder.enableSync();
    now.t = 2300; g.chooseWaypointTargetMultiRoom(now.t);
    assert.ok(g.currentPath.some(p => p.x > w.leafA.x), 'then he crosses');
});

test('near: when no path to the spot can be planned the door opens at once (he never stands)', () => {
    const w = reloadedWorld(null, null); const now = { t: 1000 }; const g = firstLegGuard(w, now, 160);
    const realPlan = g._planMovePath; let first = true;
    g._planMovePath = function (pfm, sx, sy, ex, ey, cb) { if (first && this.patrolTarget?.doorApproach) { first = false; return cb(null); } return realPlan.call(this, pfm, sx, sy, ex, ey, cb); };
    g.chooseWaypointTargetMultiRoom(now.t);
    assert.equal(w.leafA.body.enable, false);
    assert.equal(g._pathRetryAfter, 1300);
    assert.equal(g.patrolTarget, null);
});

test('eh_lodge_light_sd2: the leaf and square use the light textures; the wall cut is the same as sd2\'s', () => {
    const run = (style) => {
        const w = buildWorld(PAIR, ['a', 'b'], style);
        doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
        const [parts] = [...doors.doorwayStyleParts.values()];
        return { leaf: sides('a')[0].key, square: parts.square.key, sloped: sides('a')[0].doorProperties.sloped,
            cleared: JSON.stringify(w.scene.cleared.filter(c => String(c[0]).startsWith('sd2cut_'))) };
    };
    const light = run('eh_lodge_light_sd2'), oak = run('eh_lodge_sd2'), base = run('sd2');
    assert.equal(light.sloped, true);
    assert.equal(light.leaf, 'door_sd2_leaf_light');
    assert.equal(light.square, 'door_sd2_square_light');
    assert.equal(oak.square, 'door_sd2_square');
    assert.equal(base.square, 'door_sd2_square');
    assert.equal(light.cleared, base.cleared, 'the same cut profile and clear columns');
});

// Rule 4 (Major 1 of the R1 review): the lower door's canvas keeps the cap columns from lowerY - ABOVE down, at depth
// lowerY + 27.5, which is above the upper door's square (upperY + 27.5). The upper square's opaque block is world rows
// upperY - 36 .. upperY - 5 (SD2_SQUARE_BLOCK, art top upperY - 48). The rule keeps that block outside the lower canvas,
// and this test checks the pixels of the upper square, not only the overlap of the draw lists.
test('rule 4: the lower door\'s canvas never covers the upper door\'s square block: 140 px apart clear, 139 not (rule fails there)', () => {
    const ABOVE = ds.SD2_CUT_ROWS_ABOVE, B = ds.SD2_SQUARE_BLOCK;
    const upperY = 400;
    const blockTop = upperY - 48 + B.y0, blockBottom = upperY - 48 + B.y1; // inclusive world rows of the square's opaque block
    const covers = (D) => {
        // pixels of the lower canvas at the square block's columns that stay opaque (kept cap columns, minus its own square block)
        const lowerY = upperY + D, canvasTop = lowerY - ABOVE;
        const lowerRects = ds.wallCutClearRects(Array(32).fill(-1), ds.SD2_CUT_ROWS, [], ds.SD2_CUT_ART_TOP, ds.sd2CutKeepCols(), B);
        let n = 0;
        for (let wy = blockTop; wy <= blockBottom; wy++) {
            const cy = wy - canvasTop; // the canvas row this world row falls on
            if (cy < 0 || cy >= ds.SD2_CUT_ROWS) continue;
            for (let x = B.x0; x <= B.x1; x++) {
                const [, y0, , h] = lowerRects[x];
                const cleared = cy >= y0 && cy < y0 + h;
                if (!cleared) n++; // an opaque cap pixel painted over the upper square
            }
        }
        return n;
    };
    assert.equal(covers(140), 0, '140 apart: no cap pixel of the lower cut lies over the upper square');
    assert.ok(covers(139) > 0, '139 apart: the lower cut paints over the upper square (this is what rule 4 forbids)');
    assert.ok(covers(96) > 0, '96 apart (the old threshold) did cover it');
    // and the rule itself draws the line at the same place
    const good = { shared: true, doorYA: upperY, doorYB: upperY, posYA: 0, posYB: 0, ownerHasTile: true, formatOk: true };
    assert.equal(ds.slopedEligible({ ...good, neighbourYs: [upperY + 139] }).rule, 4);
    assert.equal(ds.slopedEligible({ ...good, neighbourYs: [upperY + 140] }).ok, true);
});

test('rule 4: two doorways 140 apart both build a cut; their depths differ by 140; the overlap rows draw the same tiles', () => {
    buildWorld(PAIR, ['a', 'b']);
    const bx = window.roomPositions.b.x;
    const top = 64, ABOVE = ds.SD2_CUT_ROWS_ABOVE, D = ds.SD2_NEIGHBOUR_MIN_PX;
    const d1 = { ownerId: 'b', otherId: 'a', x: bx + 16, y: top + ABOVE };
    const d2 = { ownerId: 'b', otherId: 'a', x: bx + 16, y: top + ABOVE + D };
    const world = (d) => doors.cutDrawListFor(ds, d).map(t => ({ ...t, wy: d.y - ABOVE + t.dy })).filter(t => t.wy >= d2.y - ABOVE && t.wy + 32 <= d1.y + 48);
    const key = (t) => `${t.sx},${t.sy},${t.wy}`;
    const a = world(d1).map(key).sort(), b = world(d2).map(key).sort();
    assert.ok(a.length > 0, 'the overlap has tiles');
    assert.deepEqual(a, b, 'the same entries in the overlap');
    const D1 = ds.slopedDoorDepths(d1.y), D2 = ds.slopedDoorDepths(d2.y);
    assert.equal(D2.cut - D1.cut, D); assert.equal(D2.leaf - D1.leaf, D);
});

// Major 2 of the R1 review: a flat side door on the same column opens its cell (collision.js removeTilesUnderDoor takes the
// tile from every layer), so the cut must leave that gap open instead of painting the raw-map tile back over it.
test('a flat side door on the same column inside the band leaves its gap open in the cut', () => {
    // Room heights (a 8 rows, b 5, c 4) put b's and c's doors 96 px apart on a's east wall, c's the lower. b's doorway is
    // flat, c's is sloped, so the flat door's cell is inside c's cut canvas (it reaches 144 rows up)
    const spec = { a: [11, { east: ['b', 'c'] }], b: [8, { west: 'a' }], c: [10, { west: 'a' }] };
    const mutate = (sc) => { sc.rooms.b.doorStyles = [{ connectedRoom: 'a', direction: 'west', doorStyle: 'default' }]; };
    const prevOverride = mapOverride;
    mapOverride = (t, w) => mapJson(w, { 11: 8, 8: 5, 10: 4 }[w]);
    try {
    const w = buildWorld(spec, ['a', 'b', 'c'], 'sd2', { mutate });
    const east = doorsOf(w.L, 'a').filter(x => x.direction === 'east');
    const flatD = east.find(x => x.connectedRoom === 'b'), slopedD = east.find(x => x.connectedRoom === 'c');
    assert.equal(sides('a').find(s => s.doorProperties.connectedRoom === 'c').doorProperties.sloped, true, `c is the sloped doorway: ${warnings.slice(-3).join(' | ')} ${JSON.stringify(east.map(e => [e.connectedRoom, e.y]))}`);
    assert.ok(!sides('a').find(s => s.doorProperties.connectedRoom === 'b').doorProperties.sloped, 'b is flat');
    const dy = Math.abs(flatD.y - slopedD.y);
    assert.ok(dy >= 1 && dy < ds.SD2_CUT_ROWS_ABOVE, `the flat door is inside the band (${dy} px away)`);
    const d = { ownerId: 'c', otherId: 'a', x: slopedD.x, y: slopedD.y };
    const canvasTop = d.y - ds.SD2_CUT_ROWS_ABOVE;
    const list = doors.cutDrawListFor(ds, d);
    const hits = (t) => canvasTop + t.dy < flatD.y + 16 && canvasTop + t.dy + t.sh > flatD.y - 16;
    assert.equal(list.filter(hits).length, 0, 'no tile is drawn over the flat door\'s gap');
    // control: the raw painter map does have tiles on those rows, so the gap is the doing of the flat-door rule
    const raw = ds.wallCutDrawList(mapJson(11, 8), 10, canvasTop - w.L.positions.a.y, ds.SD2_CUT_ROWS);
    assert.ok(raw.filter(hits).length > 0, 'the raw map paints the flat door\'s rows');
    // the rows outside the flat door's cell are still drawn (the cap stripe stays)
    assert.ok(list.filter(t => !hits(t)).length > 0, 'the rest of the column is still drawn');
    assert.equal(list.length, raw.filter(t => !hits(t)).length, 'exactly the flat door\'s rows are missing');
    } finally { mapOverride = prevOverride; }
});

// m2: the cap stripe (x 20-31) is drawn from the room layer of the painter column, not from walls (the cut never
// draws walls or doors layers; the walls tile under the doorway is removed). The two real sloped maps agree.
test('m2: on the real sloped_c and lodge bar maps the cut draws the room layer (never walls) down the whole seam column', () => {
    for (const name of ['room_eh_sloped_c', 'room_eh_lodge_bar']) {
        const json = JSON.parse(readFileSync(join(js, '../assets/rooms', `${name}.json`), 'utf8'));
        const col = json.width - 1;
        const roomLayer = json.layers.find(l => l.name === 'room');
        const wallsLayer = json.layers.find(l => l.name === 'walls');
        assert.ok(roomLayer && wallsLayer, `${name} has room and walls layers`);
        for (let row = 0; row < json.height; row++) {
            const list = ds.wallCutDrawList(json, col, row * 32, 32);
            const roomGid = roomLayer.data[row * json.width + col] & 0x1FFFFFFF;
            assert.ok(roomGid > 0, `${name} row ${row}: the room layer has a tile at the seam column`);
            assert.equal(list.length, 1, `${name} row ${row}: one tile (the room layer), not the walls tile`);
        }
        assert.ok(wallsLayer.data.some((g, i) => g && i % json.width === col), `${name}: the walls layer does paint the column (and is left out)`);
    }
});

test('a flat catalogue style whose sheet failed to load draws the default door (doorStyle default, no missing-texture box); a loaded one keeps its style', () => {
    ds.DOOR_STYLES.t_flat_missing = { side: { kind: 'flat', sheet: 't_flat_sheet', closedFrame: 0, openAnim: 't_flat_open', openFrame: 4 } };
    const savedWarn = console.warn; console.warn = () => {};
    try {
        for (const [present, want] of [[false, 'default'], [true, 't_flat_missing']]) {
            const w = buildWorld(PAIR, [], 't_flat_missing');
            w.scene.textures.exists = (k) => present || k !== 't_flat_sheet';
            w.add('a'); w.add('b');
            const s = sides('a');
            assert.ok(s.length > 0);
            assert.ok(s.every(d => d.doorProperties.doorStyle.style === want), `sheet present=${present}: ${s.map(d => d.doorProperties.doorStyle.style)}`);
            if (!present) assert.ok(s.every(d => d.texture?.key !== 't_flat_sheet'), 'never the missing sheet');
        }
    } finally { console.warn = savedWarn; delete ds.DOOR_STYLES.t_flat_missing; }
});

test('the open threshold keeps the style tint at the square rows (multiplied into the canvas, floor untinted); an untinted style multiplies nothing', () => {
    for (const [tint, want] of [['#b8a890', 1], [null, 0]]) {
        const { scene } = buildWorld(PAIR, ['a', 'b'], tint ? { style: 'sd2', tint } : 'sd2');
        doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
        const [parts] = [...doors.doorwayStyleParts.values()];
        assert.equal(parts.square.tint, tint ? parseInt(tint.slice(1), 16) : undefined, 'shut: the sprite carries the tint');
        assert.equal(openSides('a').ok, true);
        assert.ok(parts.thresholdKey?.startsWith('sd2thr_'), 'the square shows the threshold canvas');
        assert.equal(parts.square.tint, undefined, 'the sprite tint is cleared, so the floor pixels stay untinted');
        const mult = scene.filled.filter(f => f[0] === parts.thresholdKey);
        assert.equal(mult.length, want, `tint ${tint}: one multiply fill on the threshold canvas`);
        if (tint) {
            assert.deepEqual(mult[0].slice(1), ['multiply', tint, 0, 0, 32, 64]);
            const ds2 = scene.drawn.filter(x => x[0] === parts.thresholdKey);
            const iMult = scene.drawn.indexOf(ds2[0]);
            assert.ok(ds2.length >= 2, 'the square is drawn again with destination-in to restore its alpha, then the floor rows');
            assert.ok(iMult >= 0);
        }
    }
});

test('open threshold depth = min(leaf, max(top layer + 0.02, doorY - 38.5)); the shut square stays at the leaf depth; no figure is hidden that the floor layers would not hide', async () => {
    const stacking = await import(join(js, 'utils/room-stacking.js'));
    // the same bridge core/rooms.js installs (pinned below), over the real helper
    window.roomLayerDepthsFor = (id) => stacking.roomLayerDepths(window.roomDimensions[id].widthTiles, window.rooms[id].position);
    assert.match(readFileSync(join(js, 'core/rooms.js'), 'utf8'), /window\.roomLayerDepthsFor = \(id\) => \{[^}]*roomLayerDepths\(w, pos\)/s);
    const seen = [];
    for (const rows of [10, 14, 20, 30]) {
        mapOverride = (t, w) => mapJson(w, rows);
        try {
            buildWorld(PAIR, ['a', 'b']);
            doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
            const [parts] = [...doors.doorwayStyleParts.values()];
            const doorY = parts.square.y;
            const leaf = ds.slopedDoorDepths(doorY).leaf;
            assert.equal(parts.square.depth, leaf, `rows ${rows}: shut square at the leaf depth`);
            assert.equal(openSides('a').ok, true);
            const top = Math.max(...['a', 'b'].flatMap(id => Object.values(stacking.roomLayerDepths(window.roomDimensions[id].widthTiles, window.roomPositions[id]))));
            const want = Math.min(leaf, Math.max(top + 0.02, doorY - 38.5));
            assert.equal(parts.square.depth, want, `rows ${rows} doorY ${doorY}`);
            assert.ok(parts.square.depth <= leaf, 'never above the leaf');
            // a figure the floor layers do not hide (depth above the top layer) is hidden by the threshold only when its depth is below the threshold's
            if (leaf > top + 0.02) assert.ok(parts.square.depth > top, `rows ${rows}: the threshold is above every tile layer`);
            const band = leaf - parts.square.depth;
            seen.push({ rows, doorY, leaf, top, depth: parts.square.depth, band });
        } finally { mapOverride = null; }
    }
    // the lowest door (centre posY + 80): the leaf is 0.05 above the top layer, so the threshold sits 0.02 above the layers;
    // the band between threshold and leaf is under 0.04 deep, i.e. a figure's feet inside a 0.04 px row
    const low = seen.find(s => s.doorY === 80);
    assert.ok(low && low.band > 0 && low.band < 0.04, JSON.stringify(seen));
});

test('open threshold depth: a doorway whose rooms are not loaded keeps the leaf depth; with no layer bridge it does too', () => {
    buildWorld(PAIR, ['a', 'b']);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const [parts] = [...doors.doorwayStyleParts.values()];
    const leaf = ds.slopedDoorDepths(parts.square.y).leaf;
    const saved = window.roomLayerDepthsFor;
    try {
        delete window.roomLayerDepthsFor;
        assert.equal(openSides('a').ok, true);
        assert.equal(parts.square.depth, leaf, 'no bridge: the leaf depth');
    } finally { window.roomLayerDepthsFor = saved; }
});

test('open threshold depth over every eligible door height: above the top layer, never above the leaf; the band to the leaf is the whole gap on tall doors and under 0.03 on the lowest', () => {
    buildWorld(PAIR, ['a', 'b']);
    const top = Math.max(...['a', 'b'].flatMap(id => Object.values(window.roomLayerDepthsFor(id))));
    const base = { ownerId: 'b', otherId: 'a', sloped: true };
    for (let y = 80; y <= 400; y += 8) {
        const leaf = ds.slopedDoorDepths(y).leaf;
        const t = doors.openThresholdDepth({ ...base, y });
        assert.ok(t <= leaf && t >= top + 0.02, `doorY ${y}: ${t} within [${top + 0.02}, ${leaf}]`);
        if (y - 38.5 >= top + 0.02) assert.equal(t, y - 38.5, `doorY ${y}`);
    }
    // the lowest eligible door (posY + 80): leaf 64.45 against layers at most 64.4055 with the seam bias, so min() never has to drop below the layers
    assert.ok(ds.slopedDoorDepths(80).leaf > top + 0.02);
    assert.ok(ds.slopedDoorDepths(80).leaf - doors.openThresholdDepth({ ...base, y: 80 }) < 0.03, 'the band between threshold and leaf is under 0.03');
    // a door whose leaf lies below the layers (not eligible today): the min wins, the threshold is the leaf depth
    assert.equal(doors.openThresholdDepth({ ...base, y: 70 }), ds.slopedDoorDepths(70).leaf);
});

// ---- part 4: the wall-top strip, the threshold and the wedge, pure and through the real doors.js ----
test('slopedWallTopSpan: a plain pair spans both rooms; a room north lowers the top by the back wall; a room below ends it; heights may differ; nothing left is null', () => {
    const A = { x: 0, y: 0, w: 352, h: 320 }, B = { x: 352, y: 0, w: 320, h: 320 };
    assert.deepEqual(ds.slopedWallTopSpan(336, [A, B]), { top: 0, bottom: 320, depth: 328 });
    const north = { x: 0, y: -320, w: 352, h: 320 };
    assert.deepEqual(ds.slopedWallTopSpan(336, [A, B], [north]), { top: 64, bottom: 320, depth: 328 }, 'the back-wall band stays in the room layers');
    const elsewhere = { x: 0, y: -320, w: 300, h: 320 };
    assert.equal(ds.slopedWallTopSpan(336, [A, B], [elsewhere]).top, 0, 'a room north that misses the column changes nothing');
    const inside = { x: 0, y: 224, w: 352, h: 200 };
    assert.deepEqual(ds.slopedWallTopSpan(336, [A, B], [inside]), { top: 0, bottom: 224, depth: Math.min(328, 224 + 64) });
    const low = { x: 0, y: 300, w: 352, h: 200 };
    assert.deepEqual(ds.slopedWallTopSpan(336, [A, B], [low]), { top: 0, bottom: 300, depth: 328 }, 'min(spanBottom + 8, below.y + 64)');
    const tall = { x: 352, y: 32, w: 320, h: 160 };
    assert.deepEqual(ds.slopedWallTopSpan(336, [A, tall]), { top: 32, bottom: 192, depth: 200 }, 'rows both rooms cover');
    assert.equal(ds.slopedWallTopSpan(336, [A, { x: 352, y: 320, w: 320, h: 100 }]), null, 'no shared rows');
    const sliver = { x: 0, y: 40, w: 352, h: 320 };
    assert.equal(ds.slopedWallTopSpan(336, [{ ...A, h: 100 }, { x: 352, y: 0, w: 320, h: 100 }], [sliver, { x: 0, y: -50, w: 352, h: 60 }]), null, 'a band lowered past the bottom leaves nothing');
});

test('wallTopStripClearRects: columns outside the cap whole, one gap rect per sloped door, the rows around a flat door whole', () => {
    const keep = ds.sd2CutKeepCols();
    const r = ds.wallTopStripClearRects(0, 320, keep, [80, 240], []);
    const whole = r.filter(x => x[1] === 0 && x[3] === 320);
    assert.equal(whole.length, 32 - keep.reduce((n, c) => n + c[1] - c[0] + 1, 0), 'every non-cap column cleared whole');
    const gaps = r.filter(x => x[3] === 32);
    assert.deepEqual(gaps, [[SQ.x0, 80 - 48 + SQ.y0, 8, 32], [SQ.x0, 240 - 48 + SQ.y0, 8, 32]]);
    const top = 32;
    assert.deepEqual(ds.wallTopStripClearRects(top, 288, keep, [80], []).pop(), [SQ.x0, 80 - 48 + SQ.y0 - top, 8, 32], 'relative to the strip top');
    assert.deepEqual(ds.wallTopStripClearRects(0, 320, keep, [], [200]).pop(), [0, 200 - ds.SD2_CUT_ROWS_ABOVE, 32, 144 + 16], 'a flat door: SD2_CUT_ROWS_ABOVE above to 16 below');
    assert.deepEqual(ds.wallTopStripClearRects(0, 320, keep, [], [80]).pop(), [0, 0, 32, 96], 'clipped at the strip top');
});

const stripOf = () => [...doors.doorwayStyleParts.values()][0];
const loaded = (order = ['a', 'b'], spec = PAIR, style = 'sd2') => {
    const w = buildWorld(spec, order, style);
    for (const id of order) doors.buildDoorStyleParts(id);
    return w;
};

test('strip: a 32 x (bottom - top) canvas whose origin puts its top at the span top; drawn rows cover every 32-row tile once; the gap rect is cleared', () => {
    const { scene } = loaded();
    const p = stripOf();
    const span = ds.slopedWallTopSpan(336, [{ x: 0, y: 0, w: 352, h: 320 }, { x: 352, y: 0, w: 320, h: 320 }]);
    assert.deepEqual(scene.canvasSizes.get(p.topKey), [32, span.bottom - span.top]);
    assert.ok(Math.abs(p.top.origin[1] * (span.bottom - span.top) - (p.top.y - span.top)) < 1e-9, 'origin y puts the canvas top on the span top');
    assert.equal(p.top.depth, span.depth);
    // two loads painted it (build, then the repaint in place); judge the last paint, which has the expected tile count
    const all = scene.drawn.filter(x => x[0] === p.topKey);
    const per = Math.ceil((span.bottom - span.top) / 32);
    assert.equal(all.length, 2 * per, 'build plus one repaint');
    const draws = all.slice(-per);
    const rows = draws.map(x => x[6]).sort((m, n) => m - n); // dy
    assert.deepEqual(rows, [...new Set(rows)], 'no tile row drawn twice');
    assert.equal(rows.length, Math.ceil((span.bottom - span.top) / 32));
    assert.deepEqual(rows.map((r, i) => r - i * 32), rows.map(() => 0), 'rows run 0, 32, 64 ...');
    const gap = scene.cleared.filter(c => c[0] === p.topKey && c[4] === 32 && c[3] === 12 && c[1] === 20); // the lintel's width: no cap column left over a figure in the gap
    assert.equal(gap.length, 2, 'one per paint');
    assert.ok(gap.every(g => g[2] === p.cut.y - 48 + SQ.y0 - span.top));
});

test('strip: after the door opens the strip clears are unchanged and the square shows an sd2thr_ canvas; a second open and a reload reuse it', () => {
    const { scene, add } = loaded();
    const p = stripOf();
    const clearsBefore = JSON.stringify(scene.cleared.filter(c => c[0] === p.topKey));
    assert.equal(p.square.key, 'door_sd2_square');
    assert.equal(openSides('a').ok, true);
    const thr = [...scene.canvases.keys()].filter(k => k.startsWith('sd2thr_'));
    assert.equal(thr.length, 1);
    assert.equal(p.square.key, thr[0]);
    assert.equal(JSON.stringify(scene.cleared.filter(c => c[0] === p.topKey)), clearsBefore, 'opening repaints nothing of the strip');
    const first = scene.canvases.get(thr[0]);
    doors.markSlopedDoorwayOpen(p.square.x, p.square.y);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    assert.equal([...scene.canvases.keys()].filter(k => k.startsWith('sd2thr_')).length, 1, 'no new threshold canvas');
    assert.equal(scene.canvases.get(thr[0]), first);
    assert.equal(p.square.key, thr[0]);
});

test('depths: the leaf and the shut square sit under a figure in the gap, the cut and the strip over it; every figure up to the span bottom is under the strip', () => {
    const { scene } = loaded();
    const p = stripOf();
    const doorY = p.square.y, leaf = ds.slopedDoorDepths(doorY).leaf;
    assert.equal(p.square.depth, leaf);
    const figure = (feet, k = -1.5) => feet + k; // the player's depth is feet - 1.5
    for (const feet of [doorY - 2, doorY + 12]) {
        assert.ok(figure(feet) > p.square.depth, `feet ${feet}: over the square`);
        assert.ok(figure(feet) < p.cut.depth, `feet ${feet}: under the cut`);
    }
    assert.ok(p.cut.depth < p.top.depth);
    const span = ds.slopedWallTopSpan(336, [{ x: 0, y: 0, w: 352, h: 320 }, { x: 352, y: 0, w: 320, h: 320 }]);
    // k per figure kind: the player -1.5, atlas NPCs 2.5 and 4.5 (the largest of the sizes used; see the k range test)
    for (const k of [-1.5, 2.5, 4.5]) for (let feet = 0; feet <= span.bottom; feet += 4) assert.ok(figure(feet, k) < p.top.depth, `feet ${feet} k ${k}`);
    assert.ok(scene.images.includes(p.top));
});

test('flat doors and other styles build no strip and no threshold canvas', () => {
    for (const style of [null, 'default']) {
        const { scene } = buildWorld(PAIR, ['a', 'b'], style);
        doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
        assert.equal(doors.doorwayStyleParts.size, 0);
        assert.equal([...scene.canvases.keys()].filter(k => /^sd2(top|thr|cut|lin)_/.test(k)).length, 0, String(style));
    }
});

test('a room stacked below on the column ends the strip at its top and lowers its depth; the cut clears from the span bottom down', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    window.roomPositions.z = { x: 0, y: 100 }; window.roomDimensions.z = { widthPx: 352, heightPx: 200, widthTiles: 11 };
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const p = stripOf();
    assert.deepEqual(w.scene.canvasSizes.get(p.topKey), [32, 100]);
    assert.equal(p.top.depth, Math.min(328, 100 + 64));
    const cutClear = w.scene.cleared.filter(c => c[0] === p.cutKey && c[1] === 0 && c[3] === 32);
    const from = 100 - (p.cut.y - ds.SD2_CUT_ROWS_ABOVE);
    assert.ok(cutClear.some(c => c[2] === from && c[4] === ds.SD2_CUT_ROWS - from), `cut cleared from row ${from} down: ${JSON.stringify(cutClear)}`);
    delete window.roomPositions.z; delete window.roomDimensions.z;
});

test('tileset image key differs from its name: cut and strip draw with the bound key; WallTops gets the scene as third argument; no WallTops gives the name', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    window.rooms.a.map.tilesets = [{ name: 'shell', image: { key: 'shell_painted' } }];
    window.rooms.b.map.tilesets = [{ name: 'shell', image: { key: 'shell_painted' } }];
    const asked = [];
    const realGet = w.scene.textures.get;
    w.scene.textures.get = (k) => { asked.push(k); return realGet(k); };
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    assert.ok(asked.includes('shell_painted') && !asked.includes('shell'), asked.join());
    assert.equal(doors.liveTilesetKey('a', 'shell'), 'shell_painted');
    window.rooms.a.map.tilesets = [];
    const calls = [];
    window.WallTops = { textureFor: (id, name, scene) => { calls.push([id, name, scene]); return 'shell_swapped'; } };
    try {
        assert.equal(doors.liveTilesetKey('a', 'shell'), 'shell_swapped');
        assert.equal(calls[0][0], 'a'); assert.equal(calls[0][1], 'shell');
        assert.ok(calls[0][2] && typeof calls[0][2].add === 'object', 'the third argument is the scene');
    } finally { delete window.WallTops; }
    assert.equal(doors.liveTilesetKey('a', 'shell'), 'shell');
});

test('scene shutdown: the hook removes every canvas, destroys the images and empties the parts', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const hooks = {};
    const scene2 = { events: { once: (ev, fn) => { hooks[ev] = fn; } } };
    const sc = w.scene; sc.events = scene2.events;
    doors.initializeDoors(sc, window.rooms);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    openSides('a');
    assert.ok(typeof hooks.shutdown === 'function', 'a shutdown hook is registered');
    const imgs = [...sc.images];
    assert.ok([...sc.canvases.keys()].length >= 3);
    hooks.shutdown();
    assert.equal([...sc.canvases.keys()].filter(k => /^sd2(cut|top|thr|lin)_/.test(k)).length, 0);
    assert.ok(imgs.every(i => i.destroyed), 'all images destroyed');
    assert.equal(doors.doorwayStyleParts.size, 0);
});

// ---- check 2: a sloped door's walkable gap, collision and routing equal a flat side door's ----
function crossingFacts(style) {
    const w = reloadedWorld(null, style);
    const { leafA, pm, leg, later } = w;
    const calls = [], stacks = [];
    for (const m of ['markSideDoorCorridor', 'markDoorWalkable']) {
        const orig = pm[m].bind(pm);
        pm[m] = (...a) => { stacks.push([...new Error().stack.matchAll(/at (?:async )?([\w.<>]+) /g)].map(x => x[1]).slice(1, 6).join(' <- ')); calls.push([m, ...a.map(v => (typeof v === 'number' ? v - (m === 'markDoorWalkable' || m === 'markSideDoorCorridor' ? 0 : 0) : v))]); return orig(...a); };
    }
    const shut = { bodyOffset: leafA.bodyOffset, bodyOn: leafA.body.enable, size: [leafA.body.right - leafA.body.left, leafA.body.bottom - leafA.body.top], leg: leg() };
    assert.equal(guardOpens(), true);
    const afterOpen = { bodyOn: leafA.body.enable, rel: JSON.stringify(calls.map(([m, ...a]) => [m, ...a.filter(v => typeof v === 'number').map(v => v - (m === 'markDoorWalkable' ? 0 : 0))])) };
    later.splice(0).forEach(f => f()); pm.worldPathfinder.enableSync();
    const fwd = leg();
    let back = 'unset'; pm.findWorldPath(leafA.x + 96, leafA.y, leafA.x - 96, leafA.y, (p) => { back = p; });
    const grid = JSON.stringify(pm.worldGrid);
    // a snapshot: the next world's build still calls this world's (wrapped) manager
    return { stacks: stacks.slice(), leafA, shut, afterOpen, calls: calls.slice(), fwd, back, grid, dx: leafA.x, dy: leafA.y };
}

test('check 2: the shut and open sloped doorway has the same body, gap marks, grid and routes as a flat side door (relative to its leaf)', () => {
    const sl = crossingFacts('sd2'), fl = crossingFacts(null);
    assert.equal(sl.leafA.doorProperties.sloped, true); assert.notEqual(fl.leafA.doorProperties.sloped, true);
    assert.deepEqual(sl.shut.bodyOffset, fl.shut.bodyOffset ?? sl.shut.bodyOffset, 'same body offset (flat sets none when it matches the frame)');
    assert.deepEqual(sl.shut.size, fl.shut.size, 'same body size');
    assert.equal(sl.shut.bodyOn, true); assert.equal(fl.shut.bodyOn, true);
    assert.equal(sl.shut.leg, null); assert.equal(fl.shut.leg, null, 'shut: no route, both');
    assert.equal(sl.afterOpen.bodyOn, false); assert.equal(fl.afterOpen.bodyOn, false, 'open: no body, both');
    // marks, relative to each leaf (the flat door's x may differ by the wall-column placement)
    const rel = (f) => f.calls.map(([m, ...a]) => [m, ...a.map(v => (typeof v === 'number' ? v : v))]).map(c => JSON.stringify(c));
    assert.equal(sl.calls.length, fl.calls.length, `same number of marks: ${rel(sl)} vs ${rel(fl)}\n${sl.stacks.slice(3).join('\n')}`);
    sl.calls.forEach((c, i) => {
        assert.equal(c[0], fl.calls[i][0]);
        const ns = c.slice(1), nf = fl.calls[i].slice(1);
        for (let j = 0; j < ns.length; j++) {
            if (typeof ns[j] !== 'number') { assert.deepEqual(ns[j], nf[j]); continue; }
            const off = (ns[j] - (j % 2 === 0 ? sl.dx : sl.dy)) - (nf[j] - (j % 2 === 0 ? fl.dx : fl.dy));
            assert.equal(off, 0, `mark ${c[0]} arg ${j}`);
        }
    });
    assert.ok(sl.fwd && sl.fwd.length > 0 && fl.fwd && fl.fwd.length > 0, 'open: a route across, both');
    assert.ok(sl.back && sl.back.length > 0 && fl.back && fl.back.length > 0, 'open: a route back, both');
    const crosses = (f, p) => p.some(q => q.x > f.dx) && p[0].x < f.dx;
    assert.ok(crosses(sl, sl.fwd) && crosses(fl, fl.fwd));
    assert.ok(sl.back[0].x > sl.dx && sl.back.at(-1).x < sl.dx && fl.back[0].x > fl.dx && fl.back.at(-1).x < fl.dx);
    assert.equal(sl.dx, fl.dx); assert.equal(sl.dy, fl.dy, 'both doorways stand at the same point here');
    assert.equal(sl.grid, fl.grid, 'the world grid is identical cell for cell once open');
});

test('strip rows come from the same tiles the sheet draws: per world row the strip and cutDrawListFor agree, each row once', () => {
    const { scene } = loaded();
    const p = stripOf();
    const d = [...doors.slopedDecisions.values()].find(x => x.sloped);
    const span = ds.slopedWallTopSpan(d.x, [{ x: 0, y: 0, w: 352, h: 320 }, { x: 352, y: 0, w: 320, h: 320 }]);
    const h = span.bottom - span.top;
    const want = doors.cutDrawListFor(ds, d, span.top, h).map(t => [t.sx, t.sy, t.dy]);
    const per = want.length;
    const got = scene.drawn.filter(x => x[0] === p.topKey).slice(-per).map(x => [x[1], x[2], x[6]]);
    assert.deepEqual(got, want);
    assert.deepEqual(want.map(w => w[2]), [...new Set(want.map(w => w[2]))], 'each row once');
    assert.equal(want.length, Math.ceil(h / 32));
});

test('two sloped doorways on one column clear two gap rects from one strip and keep the cap columns whole between them', () => {
    const keep = ds.sd2CutKeepCols();
    const r = ds.wallTopStripClearRects(0, 320, keep, [80, 240], []);
    const gaps = r.filter(x => x[0] === SQ.x0 && x[3] === 32);
    assert.equal(gaps.length, 2);
    assert.ok(gaps[1][1] - gaps[0][1] >= 32, 'the gaps do not touch: the lintel between them stays');
    assert.equal(r.filter(x => x[0] >= 20 && x[3] === 320).length, 0, 'no cap column is cleared whole');
});

// ---- the frame-top band and the lintel ----
/**
 * Record the canvas calls made after this, in order, as [key, method, ...args]. Gives each canvas a `.canvas` marker
 * (what the lintel copies from) and, when `tones` is given, makes each sd2_tones_<square> canvas read
 * tones(square) = [a, b, c] rgba at column 22, rows 12, 13 and 15.
 */
function spy(w, tones = null) {
    const ops = [], created = [], removed = [];
    const tx = w.scene.textures, make = tx.createCanvas, drop = tx.remove;
    tx.get = (key) => ({ getSourceImage: () => ({ sourceOf: key }) });
    tx.remove = (key) => { removed.push(key); ops.push([key, 'remove']); return drop(key); };
    tx.createCanvas = (key, W, H) => {
        const t = make(key, W, H), c = t.context;
        created.push(key); ops.push([key, 'create']);
        t.canvas = { canvasOf: key };
        for (const m of ['clearRect', 'drawImage', 'fillRect']) {
            const orig = c[m];
            c[m] = function (...a) { ops.push(m === 'fillRect' ? [key, m, this.fillStyle, ...a] : [key, m, ...a]); return orig.apply(this, a); };
        }
        const refresh = t.refresh;
        t.refresh = () => { ops.push([key, 'refresh']); refresh(); };
        if (tones && key.startsWith('sd2_tones_')) c.getImageData = () => {
            const data = new Uint8ClampedArray(32 * 64 * 4);
            const of = tones(key.slice('sd2_tones_'.length));
            [12, 13, 15].forEach((row, i) => data.set(of[i], (row * 32 + 22) * 4));
            return { data };
        };
        return t;
    };
    return { ops, created, removed };
}
const TONES = [[10, 20, 30, 255], [40, 50, 60, 255], [200, 210, 220, 255]];
const buildBoth = () => { doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b'); };
const PAIR_ROOMS = [{ x: 0, y: 0, w: 352, h: 320 }, { x: 352, y: 0, w: 320, h: 320 }];
const bandOf = (ops, key) => ops.filter(o => o[0] === key && o[1] === 'fillRect');
// TONES as fill styles, with the derived light edge (c x 1.59, clamped) and mid (a quarter from c to b)
const T5 = { a: 'rgba(10,20,30,1)', b: 'rgba(40,50,60,1)', c: 'rgba(200,210,220,1)', h: 'rgba(255,255,255,1)', m: 'rgba(160,170,180,1)' };
const TOP_T = ['a', 'h', 'c', 'c', 'b', 'a'], BAR_T = ['a', 'h', 'c', 'a'];
/** Band rects as [fillStyle, x, y, w, h]: a 12-wide outline row, and the tone across the inner 10 when it is not 'a'. */
const bandRows = (x, row, tones) => tones.flatMap((t, i) => t === 'a' ? [[T5.a, x, row + i, 12, 1]] : [[T5.a, x, row + i, 12, 1], [T5[t], x + 1, row + i, 10, 1]]);

test('lintel: a 12 x 36 canvas (kept cols 20-31, frame-top band to block bottom) whose image top-left is lintelRect, shut square < lintel < a figure in the gap, no body', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const bodied = [];
    const existing = w.scene.physics.add.existing;
    w.scene.physics.add.existing = (s) => { bodied.push(s); existing(s); };
    buildBoth();
    const p = stripOf(), door = p.square;
    assert.deepEqual(w.scene.canvasSizes.get(p.lintelKey), [12, 36]);
    assert.equal(p.lintel.key, p.lintelKey);
    const r = ds.lintelRect(door.x, door.y, SQ, ds.sd2CutKeepCols());
    assert.deepEqual(r, { x: door.x - 16 + 20, y: door.y - 40, w: 12, h: 36 });
    assert.ok(Math.abs(p.lintel.x - p.lintel.origin[0] * r.w - r.x) < 1e-9, 'left edge');
    assert.ok(Math.abs(p.lintel.y - p.lintel.origin[1] * r.h - r.y) < 1e-9, 'top edge');
    assert.ok(p.lintel.depth > p.square.depth, 'over the leaf and square');
    assert.equal(p.lintel.depth, ds.slopedDoorDepths(door.y).lintel);
    for (const feet of [door.y - 12, door.y, door.y + 12]) assert.ok(p.lintel.depth < feet - 1.5, `under a figure with feet at ${feet}`);
    assert.equal(p.lintel.body, undefined, 'no body');
    assert.ok(!bodied.includes(p.lintel), 'never given to physics');
    assert.ok(!p.lintelKey.startsWith('sd2top_'), 'lighting finds strips by the sd2top_ prefix');
});

test('lintel: hidden until both rooms are loaded, then shown and hidden with the cut', async () => {
    const stacking = await import(join(js, 'utils/room-stacking.js'));
    const saved = window.seamPairsForRoom;
    window.seamPairsForRoom = (id) => stacking.seamPairsFor(id, window.rooms, window.roomDimensions);
    try {
        const w = buildWorld(PAIR, ['b']);
        doors.buildDoorStyleParts('b');
        const p = stripOf();
        assert.deepEqual([p.lintel.visible, p.lintel.alpha], [false, 0], 'east only');
        w.add('a'); doors.buildDoorStyleParts('a');
        assert.deepEqual([p.lintel.visible, p.lintel.alpha], [true, 1], 'both loaded');
        doors.hideSlopedCutsFor('a');
        assert.deepEqual([p.lintel.visible, p.lintel.alpha], [false, 0], 'west given back');
    } finally { window.seamPairsForRoom = saved; }
});

test('frame-top band: the strip fills world rows door.y - 40 to - 35 and the near-end bar door.y - 8 to - 5, cols 20-31, in the square sheet tones', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const s = spy(w, () => TONES);
    doors.buildDoorStyleParts('b'); // one paint
    const p = stripOf(), span = ds.slopedWallTopSpan(336, PAIR_ROOMS);
    const row = p.square.y - 40 - span.top;
    assert.deepEqual(bandOf(s.ops, p.topKey).map(o => o.slice(2)), [...bandRows(20, row, TOP_T), ...bandRows(20, row + 32, BAR_T)]);
});

test('frame-top band: tones come from the resolved style\'s square sheet, tinted, read once per sheet through a canvas that is removed', () => {
    const w = buildWorld(PAIR, ['a', 'b'], { style: 'eh_lodge_light_sd2', tint: '#808080' });
    const s = spy(w, () => TONES);
    buildBoth();
    const p = stripOf(), key = 'sd2_tones_door_sd2_square_light';
    assert.deepEqual(s.ops.find(o => o[0] === key && o[1] === 'drawImage')[2], { sourceOf: 'door_sd2_square_light' });
    assert.deepEqual([...new Set(bandOf(s.ops, p.topKey).map(o => o[2]))].sort(), ['rgba(100,105,110,1)', 'rgba(128,128,128,1)', 'rgba(20,25,30,1)', 'rgba(5,10,15,1)']);
    assert.equal(bandOf(s.ops, p.topKey).length, 32, 'two paints of sixteen rects');
    assert.equal(s.created.filter(k => k === key).length, 1, 'the second paint uses the cached tones');
    assert.ok(s.removed.includes(key) && !w.scene.canvases.has(key), 'the temporary canvas is gone');
    // a new scene reads the sheet again (resetSlopedState empties the cache)
    const w2 = buildWorld(PAIR, ['a', 'b'], 'eh_lodge_light_sd2');
    const s2 = spy(w2, () => [TONES[2], TONES[1], TONES[0]]);
    buildBoth();
    assert.equal(s2.created.filter(k => k === key).length, 1);
    assert.equal(bandOf(s2.ops, stripOf().topKey)[0][2], 'rgba(200,210,220,1)');
});

test('frame-top band: a sheet with a clear sample pixel gives no band', () => {
    for (let clear = 0; clear < 3; clear++) {
        const w = buildWorld(PAIR, ['a', 'b']);
        const s = spy(w, () => TONES.map((t, i) => (i === clear ? [0, 0, 0, 0] : t)));
        buildBoth();
        assert.ok(stripOf().top, 'the strip is still built');
        assert.equal(bandOf(s.ops, stripOf().topKey).length, 0, `sample ${clear} clear`);
    }
});

test('strip: its clears are wallTopStripClearRects for every sloped gap and flat door on the column, as a set', () => {
    // a has two east doors; the upper one is decided sloped here (rule 2 makes both flat), the lower stays flat
    const w = buildWorld({ a: [11, { east: ['b', 'c'] }], b: [10, { west: 'a' }], c: [10, { west: 'a' }] }, ['a', 'b', 'c']);
    const at = (y) => doors.slopedDecisions.get(`336|${y}`);
    assert.ok(at(80) && at(240), 'two doorways on the column');
    for (const d of doors.slopedDecisions.values()) d.sloped = d === at(80);
    const s = spy(w, () => TONES);
    doors.buildDoorStyleParts('b');
    const p = stripOf(), h = w.scene.canvasSizes.get(p.topKey)[1];
    assert.equal(h, 128, 'room c below ends the strip');
    const got = s.ops.filter(o => o[0] === p.topKey && o[1] === 'clearRect').map(o => JSON.stringify(o.slice(2)));
    const flatYs = [...doors.slopedDecisions.values()].filter(d => !d.sloped && (d.otherId === 'b' || d.ownerId === 'b')).map(d => d.y);
    const want = ds.wallTopStripClearRects(0, h, ds.sd2CutKeepCols(), [80], [...flatYs, 240], { ...SQ, x0: 20, x1: 31 }).map(r => JSON.stringify(r));
    assert.ok(want.includes(JSON.stringify([0, 96, 32, 32])), 'the flat door below clears the foot of the strip');
    assert.deepEqual(got.sort(), [...new Set(want)].sort());
});

/** The lintel's own ops in s.ops: its tile draws (as [dy, sh, dx]), its band rects and the order of its methods. */
function lintelOps(s, p) {
    const own = s.ops.filter(o => o[0] === p.lintelKey);
    return {
        methods: own.map(o => o[1]).filter((m, i, a) => m !== a[i - 1]),
        tiles: own.filter(o => o[1] === 'drawImage').map(o => ({ src: o[2], dx: o[7], dy: o[8], sh: o[6] })),
        band: own.filter(o => o[1] === 'fillRect').map(o => o.slice(2))
    };
}
/** Every row 0..h-1 is inside some tile draw. */
const rowsCovered = (tiles, h) => Array.from({ length: h }, (_, r) => tiles.some(t => r >= t.dy && r < t.dy + t.sh)).every(Boolean);
const LINTEL_BAND = (x = 0, row = 0) => [...bandRows(x, row, TOP_T), ...bandRows(x, row + 32, BAR_T)];
/** The open jambs on a lintel canvas: rows 6-31 (frame rows 14-39), columns 0, 1, 10 and 11 as a m m a. */
const LINTEL_JAMBS = () => Array.from({ length: 26 }, (_, i) => 6 + i).flatMap(r => [[T5.a, 0, r, 1, 1], [T5.m, 1, r, 1, 1], [T5.m, 10, r, 1, 1], [T5.a, 11, r, 1, 1]]);

test('lintel paint: the column\'s own tiles over its rect (shifted to col 20) and d\'s frame top, never a copy of the strip', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const s = spy(w, () => TONES);
    doors.buildDoorStyleParts('b');
    const p = stripOf(), L = lintelOps(s, p);
    assert.deepEqual(L.methods, ['remove', 'create', 'clearRect', 'drawImage', 'fillRect', 'refresh'], 'the fake\'s exists() is always true');
    assert.ok(L.tiles.length > 0 && L.tiles.every(t => t.dx === -20), 'tiles placed so column 20 is canvas column 0');
    assert.ok(L.tiles.every(t => !t.src?.canvasOf), 'no draw from a canvas (the strip)');
    assert.ok(rowsCovered(L.tiles, 36), 'every lintel row has wall');
    assert.deepEqual(L.band, LINTEL_BAND(), 'the frame top across cols 20-31, rows door.y - 40 to - 35, and the near-end bar');
});

test('lintel paint: a room north of the pair (strip starts below the back-wall band) still gets every row and the whole frame top', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    // a room north on the column lowers the strip top to the back-wall band (world row 64); the lintel is rows 40-75
    window.roomPositions.n = { x: 0, y: -320 }; window.roomDimensions.n = { widthPx: 352, heightPx: 320, widthTiles: 11 };
    let p, L, s;
    try {
        s = spy(w, () => TONES);
        doors.buildDoorStyleParts('b');
        p = stripOf(); L = lintelOps(s, p);
    } finally { delete window.roomPositions.n; delete window.roomDimensions.n; }
    assert.equal(p.square.y - 40, 40, 'the frame top lies inside the band the strip leaves out');
    assert.deepEqual(bandOf(s.ops, p.topKey).map(o => o.slice(2)), bandRows(20, 8, BAR_T), 'the strip has only the near-end bar (in its gap, cleared after)');
    assert.deepEqual(w.scene.canvasSizes.get(p.lintelKey), [12, 36]);
    assert.ok(rowsCovered(L.tiles, 36), 'every lintel row has wall');
    assert.deepEqual(L.band, LINTEL_BAND(), 'the whole frame top is on the lintel');
    assert.deepEqual(L.methods, ['remove', 'create', 'clearRect', 'drawImage', 'fillRect', 'refresh'], 'no rows cleared after the paint');
});

test('lintel paint: rows of a room stacked below the pair (past span.bottom) are cleared after the paint', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const s = spy(w, () => TONES);
    const y = [...doors.slopedDecisions.values()][0].y;
    // a room below on the column that starts 10 rows above the block bottom ends the strip there
    window.roomPositions.z = { x: 0, y: y - 15 }; window.roomDimensions.z = { widthPx: 352, heightPx: 320, widthTiles: 11 };
    let p;
    try { doors.buildDoorStyleParts('b'); p = stripOf(); } finally { delete window.roomPositions.z; delete window.roomDimensions.z; }
    const own = s.ops.filter(o => o[0] === p.lintelKey);
    assert.deepEqual(own[own.length - 2], [p.lintelKey, 'clearRect', 0, 25, 12, 11]);
});

test('a later room load reuses the lintel canvas and image, clearing the canvas before the new copy', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const s = spy(w, () => TONES);
    doors.buildDoorStyleParts('a');
    const p = stripOf(), image = p.lintel, tex = p.lintelTex, n = w.scene.images.length, mark = s.ops.length;
    doors.buildDoorStyleParts('b');
    assert.equal(p.lintelTex, tex);
    assert.equal(p.lintel, image);
    assert.equal(w.scene.images.length, n);
    assert.equal(s.created.filter(k => k === p.lintelKey).length, 1, 'one lintel canvas');
    const own = s.ops.slice(mark).filter(o => o[0] === p.lintelKey).map(o => o[1]).filter((m, i, a) => m !== a[i - 1]);
    assert.deepEqual(own, ['clearRect', 'drawImage', 'fillRect', 'refresh']);
});

/** The fill ops of the lintel's last paint (after its last clearRect of the whole canvas), as [fillStyle, x, y, w, h]. */
function lastLintelFills(s, p) {
    const own = s.ops.filter(o => o[0] === p.lintelKey);
    const from = own.map((o, i) => (o[1] === 'clearRect' && o[2] === 0 && o[3] === 0 ? i : -1)).filter(i => i >= 0).pop();
    return own.slice(from).filter(o => o[1] === 'fillRect').map(o => o.slice(2));
}

test('C6 jambs: open adds them to the lintel in place, shut removes them, open again adds them; same canvas, no new key, strip untouched', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const s = spy(w, () => TONES);
    buildBoth();
    const p = stripOf(), tex = p.lintelTex, key = p.lintelKey, image = p.lintel, x = p.square.x, y = p.square.y;
    assert.deepEqual(lastLintelFills(s, p), LINTEL_BAND(), 'shut: frame top and bar, no jambs');
    const canvases = w.scene.canvases.size, mark = s.ops.length;
    doors.markSlopedDoorwayOpen(x, y);
    assert.deepEqual(lastLintelFills(s, p), [...LINTEL_BAND(), ...LINTEL_JAMBS()], 'open: jambs at columns 0, 1, 10, 11, rows 6-31');
    assert.ok(!s.ops.slice(mark).some(o => o[0] === p.topKey), 'opening repaints nothing of the strip');
    doors.markSlopedDoorwayClosed(x, y);
    assert.deepEqual(lastLintelFills(s, p), LINTEL_BAND(), 'shut again: no jambs');
    doors.markSlopedDoorwayOpen(x, y);
    assert.deepEqual(lastLintelFills(s, p), [...LINTEL_BAND(), ...LINTEL_JAMBS()], 'open again: jambs back');
    assert.equal(p.lintelTex, tex); assert.equal(p.lintelKey, key); assert.equal(p.lintel, image);
    assert.equal(w.scene.canvases.get(key), tex, 'the same canvas texture under the same key');
    assert.ok(!s.ops.slice(mark).some(o => (o[1] === 'create' || o[1] === 'remove') && !o[0].startsWith('sd2thr_')), 'no canvas but the threshold created or removed by open/shut');
    const thr = [...w.scene.canvases.keys()].filter(k => k.startsWith('sd2thr_')).length;
    assert.equal(w.scene.canvases.size, canvases + thr, 'only the threshold canvas is new (as before C6)');
});

test('C6 jambs: a doorway opened before its parts are built gets the jambs on the lintel\'s first paint', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const s = spy(w, () => TONES);
    const d = [...doors.slopedDecisions.values()][0];
    doors.markSlopedDoorwayOpen(d.x, d.y);
    assert.equal(stripOf()?.lintelTex, undefined, 'no lintel yet');
    buildBoth();
    assert.deepEqual(lastLintelFills(s, stripOf()), [...LINTEL_BAND(), ...LINTEL_JAMBS()]);
});

test('C6 jambs: a sloped gate opening adds them and closing removes them, on the real door-gates path', async () => {
    const w = gateWorld(GATE);
    const s = spy(w, () => TONES);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const p = [...doors.doorwayStyleParts.values()][0], tex = p.lintelTex;
    assert.deepEqual(lastLintelFills(s, p), LINTEL_BAND());
    window.player = { x: w.spriteA.x + 400, y: w.spriteA.y + 400, body: null };
    assert.equal(w.gates.open(w.g), true);
    assert.deepEqual(lastLintelFills(s, p), [...LINTEL_BAND(), ...LINTEL_JAMBS()], 'gate open: jambs');
    assert.equal(w.gates.close(w.g), true);
    assert.deepEqual(lastLintelFills(s, p), LINTEL_BAND(), 'gate shut: no jambs');
    assert.equal(p.lintelTex, tex);
});

test('C6 jambs: a lintel repaint that throws is caught with a warning and the doorway still opens', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    buildBoth();
    const p = stripOf(), warn = console.warn, warned = [];
    const ctx = p.lintelTex.context, clear = ctx.clearRect;
    ctx.clearRect = () => { throw new Error('boom'); };
    console.warn = (...a) => warned.push(a.join(' '));
    try { doors.markSlopedDoorwayOpen(p.square.x, p.square.y); } finally { console.warn = warn; ctx.clearRect = clear; }
    assert.ok(warned.some(m => m.includes('lintel repaint')), 'warned');
    assert.ok(p.thresholdKey?.startsWith('sd2thr_'), 'the threshold still shows');
});

test('a leftover lintel canvas from an earlier build is removed before the new one is created', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const s = spy(w);
    buildBoth();
    const key = stripOf().lintelKey;
    const own = s.ops.filter(o => o[0] === key).map(o => o[1]); // the fake's exists() is always true
    assert.deepEqual(own.slice(0, 2), ['remove', 'create']);
});

test('a gate shutting again leaves the same lintel, at its depth and visible', async () => {
    const w = gateWorld(GATE);
    buildBoth();
    const p = stripOf();
    const lintel = p.lintel, depth = lintel.depth;
    assert.equal(lintel.visible, true, 'shut');
    window.currentPlayerRoom = window.lastPlayerRoom = w.g.securedRoom;
    window.gameState = { globalVariables: { never: false } };
    const clicked = w.g.securedRoom === 'a' ? w.spriteA : w.spriteB;
    window.player = { x: clicked.x, y: clicked.y, body: null };
    await doors.handleDoorInteraction(clicked);
    assert.equal(w.g.open, true);
    const check = (when) => {
        assert.equal(p.lintel, lintel, `${when}: the same object`);
        assert.ok(!lintel.destroyed, when);
        assert.deepEqual([lintel.depth, lintel.visible, lintel.alpha], [depth, true, 1], when);
    };
    check('open');
    window.player = { x: clicked.x + 400, y: clicked.y + 400, body: null };
    assert.equal(w.gates.close(w.g), true);
    check('shut again');
});

test('a failure at the lintel image (the fourth image throws) destroys the others and removes every canvas', () => {
    const w = buildWorld(PAIR, ['a', 'b']);
    const real = w.scene.add.image;
    let n = 0;
    w.scene.add.image = (...a) => { if (++n === 4) throw new Error('boom'); return real(...a); };
    doors.buildDoorStyleParts('a');
    assert.equal(doors.doorwayStyleParts.size, 0);
    assert.equal(w.scene.images.filter(i => !i.destroyed).length, 0);
    assert.deepEqual([...w.scene.canvases.keys()], []);
});

// ---- scenario key sideWallDoorway ----
// Every canvas call and image of a doorway built, opened and shut. The fixture was written by this function from
// 3b242adb50's doors.js and door-styles.js (before the key existed): WRITE_SIDE_DOOR_GOLDEN=1.
const SIDE_GOLDEN = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/side-door-cut.json');
const stacking = await import(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/utils/room-stacking.js'));
// Layer depths and seams as core/rooms.js installs them: without them here the golden leans on earlier tests
function withRoomFacts(run) {
    const saved = [window.seamPairsForRoom, window.roomLayerDepthsFor];
    window.seamPairsForRoom = (id) => stacking.seamPairsFor(id, window.rooms, window.roomDimensions);
    window.roomLayerDepthsFor = (id) => stacking.roomLayerDepths(window.roomDimensions[id].widthTiles, window.rooms[id].position);
    try { return run(); } finally { [window.seamPairsForRoom, window.roomLayerDepthsFor] = saved; }
}
// undefined: the harness's "cut"; null: no key at all (the default look); else that value
const keyed = (value) => {
    if (value === undefined) return {};
    if (value === null) return { mutate: (sc) => { delete sc.sideWallDoorway; } };
    return { mutate: (sc) => { sc.sideWallDoorway = value; } };
};
const snapImages = (w) => w.scene.images.map(i => [i.key, i.depth, i.origin ?? null, i.visible, i.alpha, !!i.destroyed]);
function sideDoorRun(style, value) {
    return withRoomFacts(() => {
        const w = buildWorld(PAIR, ['a', 'b'], style, keyed(value));
        const s = spy(w, () => TONES);
        const log = [];
        buildBoth();
        log.push(['built', snapImages(w)]);
        const door = sides('a')[0];
        doors.markSlopedDoorwayOpen(door.x, door.y);
        log.push(['open', snapImages(w)]);
        doors.markSlopedDoorwayClosed(door.x, door.y);
        log.push(['shut', snapImages(w)]);
        return { w, s, door, log: JSON.parse(JSON.stringify({ log, ops: s.ops })) };
    });
}
// The shut doorway with only one of its rooms loaded (never opened, or a reload), then the other, then open and shut.
function sideDoorOneRoomRun(style, first, value) {
    return withRoomFacts(() => {
        const w = buildWorld(PAIR, [first], style, keyed(value));
        const s = spy(w, () => TONES);
        const log = [];
        const snap = (step) => log.push([step, w.scene.images.map(i => [i.key, i.depth, i.origin ?? null, i.visible, i.alpha, !!i.destroyed])]);
        doors.buildDoorStyleParts(first);
        snap('one room, shut');
        const other = first === 'a' ? 'b' : 'a';
        w.add(other); doors.buildDoorStyleParts(other);
        snap('both, shut');
        const door = sides('a')[0];
        doors.markSlopedDoorwayOpen(door.x, door.y);
        snap('open');
        doors.markSlopedDoorwayClosed(door.x, door.y);
        snap('shut again');
        return JSON.parse(JSON.stringify({ log, ops: s.ops }));
    });
}
const oneRoomRuns = (style, value) => ['a', 'b'].map(first => sideDoorOneRoomRun(style, first, value));

// Opened before either room built its parts
function sideDoorEarlyOpenRun(style, value) {
    return withRoomFacts(() => {
        const w = buildWorld(PAIR, ['a', 'b'], style, keyed(value));
        const s = spy(w, () => TONES);
        const door = sides('a')[0];
        const log = [];
        doors.markSlopedDoorwayOpen(door.x, door.y);
        log.push(['open, no parts', snapImages(w)]);
        buildBoth();
        log.push(['built open', snapImages(w)]);
        doors.markSlopedDoorwayClosed(door.x, door.y);
        log.push(['shut', snapImages(w)]);
        return JSON.parse(JSON.stringify({ log, ops: s.ops }));
    });
}
// Opened with one room loaded, then the other loads
function sideDoorOneRoomOpenRun(style, first, value) {
    return withRoomFacts(() => {
        const w = buildWorld(PAIR, [first], style, keyed(value));
        const s = spy(w, () => TONES);
        const log = [];
        doors.buildDoorStyleParts(first);
        const door = sides(first)[0];
        doors.markSlopedDoorwayOpen(door.x, door.y);
        log.push(['one room, open', snapImages(w)]);
        const other = first === 'a' ? 'b' : 'a';
        w.add(other); doors.buildDoorStyleParts(other);
        log.push(['both, open', snapImages(w)]);
        doors.markSlopedDoorwayClosed(door.x, door.y);
        log.push(['shut', snapImages(w)]);
        return JSON.parse(JSON.stringify({ log, ops: s.ops }));
    });
}
const goldenRuns = (style, value) => ({
    [style]: sideDoorRun(style, value).log,
    [`${style} one room`]: oneRoomRuns(style, value),
    [`${style} open before build`]: sideDoorEarlyOpenRun(style, value),
    [`${style} open one room`]: ['a', 'b'].map(first => sideDoorOneRoomOpenRun(style, first, value))
});

// "cut": the look from before the key, as recorded then. No key: the default look. WRITE_SIDE_DOOR_GOLDEN=cut|default
// records one of them again
const DEFAULT_GOLDEN = join(dirname(SIDE_GOLDEN), 'side-door-default.json');
for (const [label, value, file] of [['cut', 'cut', SIDE_GOLDEN], ['default', null, DEFAULT_GOLDEN]]) {
    test(`${label}: a sloped doorway draws call for call as recorded`, () => {
        if (process.env.WRITE_SIDE_DOOR_GOLDEN) {
            if (process.env.WRITE_SIDE_DOOR_GOLDEN === label) writeFileSync(file, JSON.stringify({ ...goldenRuns('sd2', value), ...goldenRuns('sd2_grey', value) }) + '\n');
            return;
        }
        const golden = JSON.parse(readFileSync(file, 'utf8'));
        for (const style of ['sd2', 'sd2_grey']) {
            for (const [name, run] of Object.entries(goldenRuns(style, value))) assert.deepEqual(run, golden[name], name);
        }
    });
}

test('no key: with one room loaded the wall top is over the shut door, and stays as the far room loads', () => {
    for (const first of ['a', 'b']) {
        const { log } = sideDoorOneRoomRun('sd2', first, null);
        const [parts] = [...doors.doorwayStyleParts.values()];
        for (const [step, images] of log) {
            const [, , , visible, alpha] = images.find(i => i[0] === parts.topKey);
            assert.deepEqual([visible, alpha], [true, 1], `${first} first, ${step}`);
        }
    }
});

for (const value of ['through', null]) test(`sideWallDoorway ${value ?? 'absent'}: unbroken cap, no frame tops or lintel; black above the leaf only while open`, () => {
    const { s, door } = sideDoorRun('sd2_grey', value);
    const [parts] = [...doors.doorwayStyleParts.values()];
    const strip = s.ops.filter(o => o[0] === parts.topKey);
    assert.equal(strip.filter(o => o[1] === 'fillRect').length, 0);
    assert.ok(strip.some(o => o[1] === 'drawImage'));
    assert.equal(strip.filter(o => o[1] === 'clearRect' && o[2] >= 20 && o[4] === 1).length, 0, 'no cap column is cleared');
    assert.equal(parts.lintel, null);
    const black = s.ops.filter(o => o[0] === parts.voidKey && o[1] === 'fillRect');
    assert.ok(black.length > 0 && black.every(o => o[2] === '#000'));
    const depths = ds.slopedDoorDepths(door.y);
    assert.ok(parts.voidImg.depth > depths.leaf && parts.voidImg.depth < depths.lintel);
    assert.deepEqual(parts.voidImg.origin, [0.5, 0.75]);
    assert.equal(parts.voidImg.visible, false, 'shut again');
    doors.markSlopedDoorwayOpen(door.x, door.y);
    assert.equal(parts.voidImg.visible, true);
    assert.equal(parts.voidImg.alpha, 1);
    const img = parts.voidImg, key = parts.voidKey;
    doors.disposeSlopedState();
    assert.equal(img.destroyed, true);
    assert.ok(s.removed.includes(key));
});

test('sideWallDoorway through: a doorway opened before its parts exist gets the black when they are built', () => {
    buildWorld(PAIR, ['a', 'b'], 'sd2', { mutate: (sc) => { sc.sideWallDoorway = 'through'; } });
    const door = sides('a')[0];
    doors.markSlopedDoorwayOpen(door.x, door.y);
    buildBoth();
    const [parts] = [...doors.doorwayStyleParts.values()];
    assert.equal(parts.voidImg.visible, true);
});

test('sideWallDoorway through: the cap covers the shut leaf with only one room loaded, from either side, and stays', () => {
    for (const first of ['a', 'b']) {
        const { log } = sideDoorOneRoomRun('sd2_grey', first, 'through');
        const [parts] = [...doors.doorwayStyleParts.values()];
        const depth = ds.slopedDoorDepths(sides('a')[0].y);
        assert.ok(parts.top.depth > depth.leaf && parts.top.depth > depth.square, 'the strip draws over the leaf and square');
        for (const [step, images] of log) {
            const top = images.find(i => i[0] === parts.topKey);
            assert.deepEqual([top[3], top[4]], [true, 1], `${first} first, ${step}`);
        }
        // the cut still waits for both rooms
        assert.equal(log[0][1].find(i => i[0] === parts.cutKey)[3], false);
        delete window.rooms.a; doors.hideSlopedCutsForDiscarded('a');
        assert.equal(parts.top.visible, true, 'one room left');
        delete window.rooms.b; doors.hideSlopedCutsForDiscarded('b');
        assert.equal(parts.top.visible, false, 'neither room');
    }
});

// ---- "through": the black while the leaf swings ----
// Also drops the gates the tests above left behind, before the door sprites are made
const through = { mutate: (sc) => { delete window.doorGates; sc.sideWallDoorway = 'through'; } };
const emit = (s, ev) => { for (const fn of [...(s.listeners?.[ev] || [])]) fn(); };
const listening = (s) => Object.values(s.listeners || {}).flat().length;
function voidState() {
    const [p] = [...doors.doorwayStyleParts.values()];
    const img = p.voidImg, leaf = ds.slopedDoorDepths(p.square.y).leaf;
    if (!img || !img.visible || !img.alpha) return 'none';
    return img.depth < leaf ? 'behind' : 'front';
}
function throughOpen() {
    const w = buildWorld(PAIR, ['a', 'b'], 'sd2', through);
    buildBoth();
    openSides('a');
    return { ...w, leaf: animatedLeaves()[0] };
}

test('through: the black lies behind the leaf while it opens, in front once it is open', () => {
    const { leaf } = throughOpen();
    assert.equal(leaf.played, 'door_sd2_open');
    assert.equal(voidState(), 'behind');
    buildBoth();
    assert.equal(voidState(), 'behind', 'a room repaint mid-swing leaves it behind');
    emit(leaf, 'animationcomplete');
    assert.equal(voidState(), 'front');
    assert.equal(listening(leaf), 0);
});

test('through: a doorway opened before its parts are built, mid-swing, gets the black behind the leaf', () => {
    buildWorld(PAIR, ['a', 'b'], 'sd2', through);
    openSides('a');
    buildBoth();
    assert.equal(voidState(), 'behind');
    emit(animatedLeaves()[0], 'animationcomplete');
    assert.equal(voidState(), 'front');
});

test('through: a leaf destroyed mid-swing takes the black with it; a later room load repaints the open doorway', () => {
    const { leaf } = throughOpen();
    emit(leaf, 'destroy');
    assert.equal(voidState(), 'none');
    assert.equal(listening(leaf), 0);
    buildBoth();
    assert.equal(voidState(), 'front');
});

test('through: the game shut mid-swing leaves no black and no listener', () => {
    const { leaf } = throughOpen();
    const [p] = [...doors.doorwayStyleParts.values()];
    const img = p.voidImg;
    assert.ok(listening(leaf) > 0);
    doors.disposeSlopedState();
    assert.equal(img.destroyed, true);
    assert.equal(listening(leaf), 0);
});

test('through: a door restored open (propped, after a reload) stands open with the black at once, no swing', () => {
    const w = buildWorld(PAIR, ['a', 'b'], 'sd2', through);
    buildBoth();
    sides('a')[0].proppedOpening = true;
    openSides('a', null, { passedByHook: true });
    const leaf = animatedLeaves()[0];
    assert.equal(leaf.played, undefined);
    assert.equal(leaf.frame, ds.DOOR_STYLES.sd2.side.openFrame);
    assert.equal(voidState(), 'front');
    assert.ok(w);
});

test('no key: a door restored open stands open with the black at once, no swing', () => {
    buildWorld(PAIR, ['a', 'b'], 'sd2', keyed(null));
    buildBoth();
    sides('a')[0].proppedOpening = true;
    openSides('a', null, { passedByHook: true });
    const leaf = animatedLeaves()[0];
    assert.equal(leaf.played, undefined);
    assert.equal(leaf.frame, ds.DOOR_STYLES.sd2.side.openFrame);
    assert.equal(voidState(), 'front');
});

test('"cut": a restored door still swings and nothing listens on the leaf', () => {
    delete window.doorGates;
    buildWorld(PAIR, ['a', 'b']);
    buildBoth();
    sides('a')[0].proppedOpening = true;
    openSides('a');
    const leaf = animatedLeaves()[0];
    assert.equal(leaf.played, 'door_sd2_open');
    assert.equal(listening(leaf), 0);
});

// A sloped gate on the through key. The suppressed twin's sprite is not on screen, so only the drawn leaf counts
function throughGate() {
    const w = gateWorld(GATE);
    window.gameScenario.sideWallDoorway = 'through';
    buildBoth();
    window.player = { x: w.spriteA.x + 400, y: w.spriteA.y + 400, body: null };
    const [shown, twin] = w.spriteA.visualSuppressed ? [w.spriteB, w.spriteA] : [w.spriteA, w.spriteB];
    return { ...w, shown, twin };
}

test('through gate: the black stays behind the leaf as it opens and as it shuts, then goes', () => {
    const w = throughGate();
    assert.equal(w.gates.open(w.g), true);
    assert.equal(voidState(), 'behind');
    emit(w.shown, 'animationcomplete');
    assert.equal(voidState(), 'front');
    assert.equal(w.gates.close(w.g), true);
    assert.equal(voidState(), 'behind');
    w.shown._done();
    emit(w.shown, 'animationcomplete');
    assert.equal(voidState(), 'none');
    assert.equal(listening(w.shown) + listening(w.twin), 0);
});

test('through gate: an open interrupted by a close, and a close by an open, leave one swing and end clean', () => {
    const w = throughGate();
    // Phaser emits animationstop from inside play / playReverse when one is already running
    for (const s of [w.shown, w.twin]) {
        const { play, playReverse } = s;
        let running = false;
        s.play = (k) => { if (running) emit(s, 'animationstop'); running = true; return play(k); };
        s.playReverse = (k) => { if (running) emit(s, 'animationstop'); running = true; return playReverse(k); };
    }
    w.gates.open(w.g);
    w.gates.close(w.g);
    assert.equal(voidState(), 'behind');
    w.gates.open(w.g);
    assert.equal(voidState(), 'behind');
    assert.equal(listening(w.shown), 3);
    w.gates.close(w.g);
    emit(w.shown, 'animationcomplete');
    assert.equal(voidState(), 'none');
    assert.equal(listening(w.shown) + listening(w.twin), 0);
});

// ---- "through": the crossing fade (updateSideWallThrough) ----
const bodyAt = (x, feetY, extra = {}) => ({ visible: true, active: true, body: { x: x - 9, y: feetY - 10, width: 18, height: 10 }, ...extra });
function crossingWorld(...args) {
    delete window.doorGates; // openSides must open, not ask a gate left by an earlier test
    const w = buildWorld(PAIR, ['a', 'b'], 'sd2', keyed(args.length ? args[0] : 'through'));
    buildBoth();
    const [parts] = [...doors.doorwayStyleParts.values()];
    const door = sides('a')[0];
    openSides('a');
    window.player = bodyAt(door.x - 200, door.y);
    window.matchMedia = undefined;
    return { w, parts, door };
}

test('through crossing: cap and cut ease to see-through while the player crosses, then back, and the fade entry goes', () => {
    const { parts, door } = crossingWorld();
    assert.equal(parts.top.visible, true); assert.equal(parts.cut.visible, true);
    let t = 1000;
    doors.updateSideWallThrough(t);
    assert.deepEqual([parts.top.alpha, parts.cut.alpha], [1, 1], 'nobody near');
    window.player = bodyAt(door.x + 10, door.y);
    doors.updateSideWallThrough(t += 75);
    assert.ok(parts.top.alpha < 1 && parts.top.alpha > ds.CROSSING_FADE_ALPHA, 'half way out');
    doors.updateSideWallThrough(t += 100);
    assert.deepEqual([parts.top.alpha, parts.cut.alpha], [ds.CROSSING_FADE_ALPHA, ds.CROSSING_FADE_ALPHA]);
    // a room repaint (showCutIfPainted) writes 1; the next frame puts the fade back
    doors.buildDoorStyleParts('a');
    doors.updateSideWallThrough(t += 16);
    assert.equal(parts.top.alpha, ds.CROSSING_FADE_ALPHA);
    window.player = bodyAt(door.x + 200, door.y);
    doors.updateSideWallThrough(t += 100);
    assert.ok(parts.top.alpha > ds.CROSSING_FADE_ALPHA && parts.top.alpha < 1);
    doors.updateSideWallThrough(t += 150);
    assert.deepEqual([parts.top.alpha, parts.cut.alpha], [1, 1]);
    // settled: further frames write nothing
    parts.top.alpha = 0.9;
    doors.updateSideWallThrough(t += 16);
    assert.equal(parts.top.alpha, 0.9);
});

test('through crossing: an NPC in the doorway fades it too; a hidden NPC does not', () => {
    const { parts, door } = crossingWorld();
    let t = 0;
    const npc = bodyAt(door.x - 5, door.y + 4);
    let calls = 0;
    doors.updateSideWallThrough(t, () => { calls++; return [{ ...npc, visible: false }]; });
    doors.updateSideWallThrough(t += 500, () => [{ ...npc, visible: false }]);
    assert.equal(parts.top.alpha, 1);
    doors.updateSideWallThrough(t += 500, () => [npc]);
    assert.equal(parts.top.alpha, ds.CROSSING_FADE_ALPHA);
    assert.equal(calls, 1, 'the NPC list is read once per frame');
});

test('through crossing: a shut doorway does not fade; it fades once open and eases back when shut again', () => {
    const w = throughGate();
    const [parts] = [...doors.doorwayStyleParts.values()];
    const [d] = [...doors.slopedDecisions.values()].filter(x => x.sloped);
    window.matchMedia = undefined;
    window.player = bodyAt(d.x - 5, d.y);
    doors.updateSideWallThrough(0);
    doors.updateSideWallThrough(500);
    assert.deepEqual([parts.top.alpha, parts.cut.alpha], [1, 1], 'shut');
    w.gates.open(w.g);
    doors.updateSideWallThrough(1000);
    assert.deepEqual([parts.top.alpha, parts.cut.alpha], [ds.CROSSING_FADE_ALPHA, ds.CROSSING_FADE_ALPHA]);
    w.gates.close(w.g);
    emit(w.shown, 'animationcomplete');
    doors.updateSideWallThrough(1500);
    assert.deepEqual([parts.top.alpha, parts.cut.alpha], [1, 1], 'shut again');
});

test('through crossing: hidden parts are not written; dispose forgets the fade', () => {
    const { parts, door } = crossingWorld();
    window.player = bodyAt(door.x, door.y);
    doors.updateSideWallThrough(0);
    doors.updateSideWallThrough(500);
    assert.equal(parts.top.alpha, ds.CROSSING_FADE_ALPHA);
    delete window.rooms.a; delete window.rooms.b;
    doors.hideSlopedCutsForDiscarded('a'); doors.hideSlopedCutsForDiscarded('b');
    assert.deepEqual([parts.top.visible, parts.top.alpha], [false, 0]);
    doors.updateSideWallThrough(1000);
    assert.deepEqual([parts.top.visible, parts.top.alpha], [false, 0]);
    doors.disposeSlopedState();
    doors.updateSideWallThrough(1500);
});

test('no key or "cut": nothing fades while a figure crosses, and the NPCs are never read', () => {
    for (const value of [null, 'cut']) {
        const { parts, door } = crossingWorld(value);
        window.player = bodyAt(door.x, door.y);
        const state = () => JSON.stringify([parts.top.alpha, parts.top.visible, parts.cut.alpha, parts.cut.visible]);
        let read = 0;
        for (let t = 0; t < 1000; t += 100) doors.updateSideWallThrough(t, () => { read++; return [bodyAt(door.x, door.y)]; });
        assert.equal(state(), JSON.stringify([1, true, 1, true]), String(value));
        assert.equal(read, 0);
        // the wall top stays above every figure of the two rooms, the bottom wedge above one in the doorway
        assert.ok(parts.top.depth > parts.cut.depth && parts.cut.depth === door.y + 27.5);
    }
});

test('sharedSideWallColumns: the column over the strip rows with "through", none without', () => {
    crossingWorld();
    const [d] = [...doors.slopedDecisions.values()].filter(x => x.sloped);
    const cols = doors.sharedSideWallColumns();
    assert.equal(cols.length, 1);
    assert.equal(cols[0].x, d.x - 16); assert.equal(cols[0].w, 32); assert.ok(cols[0].h > 0);
    crossingWorld(undefined);
    assert.deepEqual(doors.sharedSideWallColumns(), []);
    crossingWorld(null);
    assert.deepEqual(doors.sharedSideWallColumns(), [], 'no key: drops may still land there');
});

// ---- the doorway's rows: a third room or a neighbouring flat door trims the strip only outside them ----
// Geometry table: a shared column (hall col 10 = bar col 0), the pair at three offsets, a slanted doorway at three
// heights, and a third room above or below on the column ending or starting inside, at the edge of and just outside
// the pair's rows and the doorway's rows; a room beside that misses the column; flat doors 1-5 tiles above and below;
// a second slanted door. In every case the strip covers the doorway rows, no clear rect touches the cap there, and the
// depth is in front of anyone crossing.
const doorwayRowsCase = (label, pair, others, doorY, flatYs = [], slopedYs = [doorY]) => {
    const [r0, r1] = ds.slopedDoorwayRows(doorY);
    const spanTop = Math.max(pair[0].y, pair[1].y), spanBottom = Math.min(pair[0].y + pair[0].h, pair[1].y + pair[1].h);
    const want0 = Math.max(r0, spanTop), want1 = Math.min(r1, spanBottom);
    const span = ds.slopedWallTopSpan(336, pair, others, slopedYs);
    assert.ok(span, `${label}: a strip`);
    assert.ok(span.top <= want0 && span.bottom >= want1, `${label}: rows ${want0}-${want1} inside ${span.top}-${span.bottom}`);
    assert.ok(span.depth >= want1 + 16, `${label}: depth ${span.depth} in front of a figure at the doorway's foot (${want1 + 16})`);
    const keep = ds.sd2CutKeepCols();
    const h = span.bottom - span.top;
    for (const [x, y, w, rh] of ds.wallTopStripClearRects(span.top, h, keep, [], flatYs, ds.SD2_SQUARE_BLOCK, slopedYs)) {
        const capHit = keep.some(([c0, c1]) => x <= c1 && x + w - 1 >= c0);
        const rowHit = y + span.top < want1 && y + span.top + rh > want0;
        assert.ok(!(capHit && rowHit), `${label}: clear [${x},${y},${w},${rh}] cuts the cap over the doorway`);
    }
};

test('doorway rows table: third rooms, flat neighbours and a second slanted door never break the strip over a slanted doorway', () => {
    let n = 0;
    for (const by of [0, 64, -64]) {
        const A = { x: 0, y: 0, w: 352, h: 320 }, B = { x: 320, y: by, w: 352, h: 320 };
        const spanTop = Math.max(0, by), spanBottom = Math.min(320, by + 320);
        for (const doorY of [spanTop + 80, spanTop + 144, spanBottom - 32]) {
            const [r0, r1] = ds.slopedDoorwayRows(doorY);
            doorwayRowsCase(`only the pair by ${by} door ${doorY}`, [A, B], [], doorY); n++;
            for (const anchor of [spanTop, r0, r1, spanBottom]) {
                for (const d of [-33, -1, 0, 1, 33]) {
                    for (const [x, w] of [[0, 352], [320, 352], [300, 80]]) {
                        const edge = anchor + d;
                        const below = { x, y: edge, w, h: 400 }, above = { x, y: edge - 400, w, h: 400 };
                        if (edge > spanTop) { doorwayRowsCase(`below at ${edge} (x ${x}) by ${by} door ${doorY}`, [A, B], [below], doorY); n++; }
                        if (edge < spanBottom) { doorwayRowsCase(`above ending ${edge} (x ${x}) by ${by} door ${doorY}`, [A, B], [above], doorY); n++; }
                        if (edge > spanTop && edge < spanBottom) { doorwayRowsCase(`above and below at ${edge} (x ${x}) by ${by} door ${doorY}`, [A, B], [above, below], doorY); n++; }
                    }
                }
            }
            doorwayRowsCase(`a room beside, off the column, by ${by} door ${doorY}`, [A, B], [{ x: 672, y: doorY - 20, w: 320, h: 320 }], doorY); n++;
            for (let k = 1; k <= 5; k++) {
                for (const s of [-1, 1]) {
                    const f = doorY + s * 32 * k;
                    doorwayRowsCase(`flat door ${s * k} tiles away by ${by} door ${doorY}`, [A, B], [], doorY, [f]); n++;
                    doorwayRowsCase(`second slanted door ${s * k} tiles away by ${by} door ${doorY}`, [A, B], [], doorY, [], [doorY, f]); n++;
                }
            }
        }
    }
    assert.ok(n > 500, `${n} cases`);
});

test('doorway rows: away from any slanted doorway a third room and a flat door still trim as before', () => {
    const A = { x: 0, y: 0, w: 352, h: 320 }, B = { x: 320, y: 0, w: 352, h: 320 };
    const below = { x: 0, y: 224, w: 352, h: 200 };
    assert.deepEqual(ds.slopedWallTopSpan(336, [A, B], [below], [96]), { top: 0, bottom: 224, depth: 288 }, 'doorway 48-112 is clear of the room below');
    const north = { x: 0, y: -320, w: 352, h: 320 };
    assert.deepEqual(ds.slopedWallTopSpan(336, [A, B], [north], [200]), { top: 56, bottom: 320, depth: 328 });
    assert.deepEqual(ds.slopedWallTopSpan(336, [A, B], [north], [80]), { top: 0, bottom: 320, depth: 328 }, 'the band stops at the doorway top');
    const keep = ds.sd2CutKeepCols();
    assert.deepEqual(ds.wallTopStripClearRects(0, 320, keep, [], [260], ds.SD2_SQUARE_BLOCK, [80]).pop(), [0, 116, 32, 160], 'no overlap: the flat clear whole');
    assert.deepEqual(ds.wallTopStripClearRects(0, 320, keep, [], [200], ds.SD2_SQUARE_BLOCK, [100]).pop(), [0, 116, 32, 100], 'overlap: only the rows below the doorway');
});

// Through the real doors.js: a third room on the column (injected into roomPositions by geometry), rooms loaded in
// either order or one alone, every sloped style, the default look and "through". The strip's rows, depth and clears
// keep the cap over the doorway; the square and the threshold are cropped clear of the strip's columns.
test('doorway rows through doors.js: third rooms, load orders, one room, every sloped style; the square never shows under the strip', () => {
    const sloped = Object.keys(ds.DOOR_STYLES).filter(k => ds.doorParts(k, 'side')?.kind === 'sloped');
    assert.ok(sloped.length >= 2, sloped.join());
    let n = 0;
    for (const style of sloped) for (const value of [null, 'through']) for (const order of [['a', 'b'], ['b', 'a'], ['a'], ['b']]) {
        const probe = buildWorld(PAIR, ['a', 'b'], style, keyed(value));
        const door = sides('a')[0];
        const ya = probe.L.positions.a.y, yb = probe.L.positions.b.y;
        const spanTop = Math.max(ya, yb), spanBottom = Math.min(ya + probe.L.dims.a.heightPx, yb + probe.L.dims.b.heightPx);
        const [r0, r1] = ds.slopedDoorwayRows(door.y);
        const thirds = [null];
        for (const d of [-33, -1, 0, 1, 33]) {
            for (const edge of [r0 + d, r1 + d, spanTop + d, spanBottom + d]) {
                thirds.push({ x: door.x - 100, y: edge, w: 200, h: 400 }, { x: door.x - 100, y: edge - 400, w: 200, h: 400 });
            }
        }
        for (const third of thirds) {
            const w = buildWorld(PAIR, order, style, keyed(value));
            if (third) { window.roomPositions.c = { x: third.x, y: third.y }; window.roomDimensions.c = { widthPx: third.w, heightPx: third.h, widthTiles: third.w / 32, heightTiles: third.h / 32 }; }
            try {
                for (const id of order) doors.buildDoorStyleParts(id);
                const label = `${style} ${value} ${order.join('')} third ${JSON.stringify(third)}`;
                const p = stripOf();
                assert.ok(p?.top, `${label}: a strip`);
                const h = w.scene.canvasSizes.get(p.topKey)[1];
                const top = p.top.y - p.top.origin[1] * h;
                assert.ok(top <= Math.max(r0, spanTop) + 1e-6 && top + h >= Math.min(r1, spanBottom) - 1e-6, `${label}: strip ${top}-${top + h} over the doorway ${r0}-${r1}`);
                assert.ok(p.top.depth >= r1 + 16, `${label}: depth ${p.top.depth} in front of a crossing figure`);
                const cuts = w.scene.cleared.filter(c => c[0] === p.topKey && c[1] + c[3] > 20 && c[2] + top < r1 && c[2] + c[4] + top > r0 && c[4] !== h);
                assert.deepEqual(cuts, [], `${label}: no cap cleared over the doorway`);
                assert.deepEqual(p.square.crop, [0, 0, 22, 64], `${label}: shut square cropped`);
                doors.markSlopedDoorwayOpen(door.x, door.y);
                assert.deepEqual(p.square.crop, [0, 0, 22, 64], `${label}: threshold cropped`);
                doors.markSlopedDoorwayClosed?.(door.x, door.y);
                assert.deepEqual(p.square.crop, [0, 0, 22, 64], `${label}: shut again, cropped`);
                n++;
            } finally { delete window.roomPositions.c; delete window.roomDimensions.c; }
        }
    }
    assert.ok(n > 300, `${n} cases`);
});

test('doorway rows: "cut" keeps the square whole', () => {
    loaded();
    assert.equal(stripOf().square.isCropped, undefined);
});

// test_sloped_door's room_g: a room north of the second room of a pair, laid out by the engine. The doorway sits at
// the lowest eligible height, inside the back-wall band the room north takes out of the strip: before the fix the
// strip started 64 rows down and missed the doorway's top rows.
test('a room north of the pair, laid out by the engine (test_sloped_door room_g): the old span missed the doorway top; the strip covers it', () => {
    const spec = { a: [11, { east: 'b' }], b: [10, { west: 'a', north: 'g' }], g: [10, { south: 'b' }] };
    const w = buildWorld(spec, ['a', 'b'], 'sd2', keyed(null));
    const door = sides('a')[0];
    assert.equal(door.doorProperties.sloped, true);
    const rect = (id) => ({ x: w.L.positions[id].x, y: w.L.positions[id].y, w: w.L.dims[id].widthPx, h: w.L.dims[id].heightPx });
    const [r0, r1] = ds.slopedDoorwayRows(door.y);
    const old = ds.slopedWallTopSpan(door.x, [rect('a'), rect('b')], [rect('g')]);
    assert.ok(old.top > r0, `the old span started at ${old.top}, under the doorway top ${r0}`);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const p = stripOf(), h = w.scene.canvasSizes.get(p.topKey)[1];
    const top = p.top.y - p.top.origin[1] * h;
    assert.ok(top <= r0 && top + h >= r1 && p.top.depth >= r1 + 16, `strip ${top}-${top + h} depth ${p.top.depth}`);
});

// Fix round 4: the strip reaches over the head of anyone crossing (an 80 px cell stands up to 82 rows above doorY)
test('strip top: a sloped door covers heads, with and without a room above; a flat door leaves the strip as it was', () => {
    const A = { x: 0, y: 0, w: 352, h: 320 }, B = { x: 352, y: 0, w: 320, h: 320 }, north = { x: 0, y: -256, w: 352, h: 320 };
    for (const others of [[], [north]]) {
        for (const y of [80, 112, 144]) {
            const span = ds.slopedWallTopSpan(336, [A, B], others, [y]);
            assert.ok(span.top <= Math.max(0, y - 82), `sloped at ${y}, ${others.length} above: top ${span.top}`);
        }
    }
    assert.equal(ds.slopedWallTopSpan(336, [A, B], [], []).top, 0, 'flat, no room above');
    assert.equal(ds.slopedWallTopSpan(336, [A, B], [north], []).top, 64, 'flat, room above: the band stays in the room layers');
    const keep = ds.sd2CutKeepCols();
    const flatRows = (flat, sloped) => ds.wallTopStripClearRects(0, 640, keep, [], [flat], undefined, [sloped]).filter(r => r[2] === 32).map(r => [r[1], r[1] + r[3]]);
    assert.deepEqual(flatRows(400, 200), [[256, 416]], 'flat door below: the heads at the slanted one keep the cap');
    assert.deepEqual(flatRows(200, 400), [[56, 216]], 'flat door above: cleared as before');
    assert.deepEqual(flatRows(340, 200), [[216, 356]]);
});

test('strip: the back-wall band is cropped off while either room of the pair fades, and comes back', () => {
    const spec = { a: [11, { east: 'b' }], b: [10, { west: 'a', north: 'g' }], g: [10, { south: 'b' }] };
    buildWorld(spec, ['a', 'b'], 'sd2', keyed(null));
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const p = stripOf(), crops = [];
    p.top.setCrop = (...r) => crops.push(r);
    assert.equal(p.bandH, 64, 'the strip starts at the pair top, under a room north');
    let k = 1;
    window.behindWallFade = { kOf: id => (id === 'b' ? k : 1) };
    try {
        doors.updateWallTopBand(); k = 0.6; doors.updateWallTopBand(); doors.updateWallTopBand(); k = 1; doors.updateWallTopBand();
    } finally { delete window.behindWallFade; }
    assert.deepEqual(crops, [[0, 64, 32, p.topH - 64], []]);
});
