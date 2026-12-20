// Static sloped doorway (door style sd2, R4 plan section 6, slice S6a). Pure helpers from door-styles.js, and
// the real doors.js / rooms.js paths (decision, parts, build-once) with only Phaser's scene faked.
// Run with: node test/js/sloped-door.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t;');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const doors = await import(dataUrl(src));
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
const warnings = [];
console.log = () => {}; console.error = () => {}; console.warn = (...a) => warnings.push(a.join(' '));

// ---- a synthetic slope-1.0 doorway shape: frame row of the lowest opaque pixel per column ----
// the (b) shape: leaf x 0-19, seam columns 20, 21, 30, 31 empty, level block x 22-29
const SLOPE_BOTTOM = (x) => (x < 20 ? 63 - x : (x >= 22 && x <= 29 ? 43 : -1));
function frameAlpha() {
    const a = new Array(32 * 64).fill(0);
    for (let x = 0; x < 32; x++) for (let y = 0; y <= SLOPE_BOTTOM(x); y++) a[y * 32 + x] = 255;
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
const mapJson = (w) => {
    const cells = w * 10;
    const room = new Array(cells).fill(5), walls = new Array(cells).fill(0), dlayer = new Array(cells).fill(0);
    for (let r = 0; r < 10; r++) walls[r * w + (w - 1)] = 1;
    return {
        width: w, height: 10, tilewidth: 32, tileheight: 32, infinite: false,
        tilesets: [{ firstgid: 1, name: 'shell', columns: 4, tilewidth: 32, tileheight: 32, margin: 2, spacing: 1, tilecount: 16 }],
        layers: [
            { type: 'tilelayer', name: 'room', width: w, height: 10, data: room },
            { type: 'tilelayer', name: 'walls', width: w, height: 10, data: walls },
            { type: 'tilelayer', name: 'doors', width: w, height: 10, data: dlayer }
        ]
    };
};
let mapOverride = null;
const tilemaps = { get: (t) => { const w = Number(/^w(\d+)/.exec(t)[1]); const j = mapOverride?.(t, w) || mapJson(w); return { json: j }; } };
function layout(spec, style = 'sd2') {
    const sc = { startRoom: Object.keys(spec)[0], rooms: {}, ...(style ? { doorStyle: style } : {}) };
    for (const [id, [w, connections]] of Object.entries(spec)) sc.rooms[id] = { type: `w${w}`, connections };
    window.gameScenario = sc;
    const positions = rooms.calculateRoomPositions({ cache: { tilemap: tilemaps } });
    window.roomPositions = positions;
    return { sc, positions, dims: window.roomDimensions };
}
const doorsOf = (L, id) => doors.calculateDoorPositionsForRoom(id, L.positions[id], L.dims[id], L.sc.rooms[id].connections || {}, L.positions, L.dims, L.sc);

test('slopedDoorDepths: leaf below the square and cut; a lone door and two placed doors keep their own depths', () => {
    const d = ds.slopedDoorDepths(80);
    assert.ok(Math.abs(d.leaf - 64.45) < 1e-9 && d.square === 107.5 && d.cut === 107.5);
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
    assert.equal(ds.slopedEligible({ ...good, neighbourYs: [175] }).rule, 4, '95 px apart fails');
    assert.equal(ds.slopedEligible({ ...good, neighbourYs: [176] }).ok, true, '96 px apart passes');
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
    const made = [], images = [], drawn = [], cleared = [], canvases = new Map();
    const chain = (o) => Object.assign(o, {
        setFrame(f) { this.frame = f; return this; }, setFlipX(v) { this.flipX = v; return this; },
        setOrigin(x, y) { this.origin = [x, y]; return this; }, setDepth(d) { this.depth = d; return this; },
        setAlpha(a) { this.alpha = a; return this; }, setVisible(v) { this.visible = v; return this; },
        setTint() { return this; }, setActive(v) { this.active = v; return this; }, play(k) { this.played = k; return this; }, once() {},
        destroy() { this.active = false; this.destroyed = true; }
    });
    const sprite = (x, y, key) => { const s = chain({ x, y, key, active: true, visible: true, alpha: 1, flipX: false, frame: 0, depth: 0, scene: {}, body: null }); made.push(s); return s; };
    const image = (x, y, key) => { const s = chain({ x, y, key, active: true, visible: true, alpha: 1, depth: 0 }); images.push(s); return s; };
    const ctxFor = (key, w, h) => ({
        drawImage: (...a) => drawn.push([key, ...a.slice(1)]),
        clearRect: (...a) => cleared.push([key, ...a]),
        getImageData: (x, y, cw, ch) => {
            const data = new Uint8ClampedArray(cw * ch * 4);
            for (let f = 0; f < cw / 32; f++) for (let px = 0; px < 32; px++) for (let r = 0; r <= SLOPE_BOTTOM(px); r++) data[(r * cw + f * 32 + px) * 4 + 3] = 255;
            return { data };
        }
    });
    return {
        made, images, drawn, cleared,
        add: { sprite, image, zone: (x, y) => ({ x, y, setInteractive() { return this; }, destroy() {} }), graphics: () => mk() },
        physics: { add: { existing(s) { s.body = { enable: true, setSize() {}, setOffset(x, y) { s.bodyOffset = [x, y]; }, setImmovable() {} }; }, collider() {} } },
        anims: { exists: (k) => k === 'door_sd2_open' || k === 'door_side_open' },
        cache: { tilemap: tilemaps },
        textures: {
            createCanvas: (key, w, h) => { const t = { context: ctxFor(key, w, h), refresh() {} }; canvases.set(key, t); return t; },
            get: () => ({ getSourceImage: () => ({}) }),
            exists: () => true,
            remove: (key) => canvases.delete(key)
        },
        canvases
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

test('either load order builds the same wall cut, from the owner (east) room map', () => {
    const run = (order) => {
        const w = buildWorld(PAIR, [order[0]]);
        doors.buildDoorStyleParts(order[0]);
        w.add(order[1]); doors.buildDoorStyleParts(order[1]);
        return { drawn: JSON.stringify(w.scene.drawn), cleared: JSON.stringify(w.scene.cleared), n: w.scene.images.length };
    };
    const ab = run(['a', 'b']), ba = run(['b', 'a']);
    assert.deepEqual(ab, ba);
    assert.ok(ab.n === 2, 'one square and one cut');
});

test('wall cut: tiles drawn from the owner map column, then rows at or above the union profile cleared', () => {
    const { scene } = buildWorld(PAIR, ['a', 'b']);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const cutDraws = scene.drawn.filter(d => String(d[0]).startsWith('sd2cut_'));
    assert.ok(cutDraws.length >= 2, 'tiles were drawn');
    assert.ok(cutDraws.every(d => d[1] === 2 && d[2] === 35 && d[3] === 32), 'margin and spacing applied');
    const clears = scene.cleared.filter(c => String(c[0]).startsWith('sd2cut_'));
    assert.equal(clears.length, 32);
    assert.deepEqual(clears[0].slice(1), [0, 0, 1, 64], 'x=0: rows 0..63');
    assert.deepEqual(clears[10].slice(1), [10, 0, 1, 54]);
    assert.deepEqual(clears[25].slice(1), [25, 0, 1, 96], 'x=25 is a topper column (cutClearCols): cleared whole');
});

test('wall cut stays inside the door columns: a seam column outside the art is cleared whole, so no wood patch covers the grey line', () => {
    const { scene } = buildWorld(PAIR, ['a', 'b']);
    doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
    const clears = scene.cleared.filter(c => String(c[0]).startsWith('sd2cut_'));
    for (const x of [20, 21, 30, 31]) assert.deepEqual(clears[x].slice(1), [x, 0, 1, 96], `column ${x}: all 96 rows cleared, the room layer shows`);
    for (const x of [0, 19]) assert.ok(clears[x][4] < 96, `column ${x} keeps wall pixels below the door`);
    // cutClearCols [22,29]: the wall topper stripe columns are cleared whole too, so room_a's stripe shows below the square
    for (let x = 22; x <= 29; x++) assert.deepEqual(clears[x].slice(1), [x, 0, 1, 96], `topper column ${x} is cleared whole`);
});

test('cutClearCols: sd2 only, art-space [22,29], and sd2 is never drawn flipped (so the columns need no mirror)', () => {
    assert.deepEqual(ds.DOOR_STYLES.sd2.side.cutClearCols, [[22, 29]]);
    assert.deepEqual(ds.DOOR_STYLES.eh_lodge_sd2.side.cutClearCols, [[22, 29]]);
    assert.deepEqual(ds.DOOR_STYLES.eh_lodge_light_sd2.side.cutClearCols, [[22, 29]]);
    for (const [name, st] of Object.entries(ds.DOOR_STYLES)) {
        if (name === 'sd2' || name === 'eh_lodge_sd2' || name === 'eh_lodge_light_sd2') continue;
        assert.equal(st.side?.cutClearCols, undefined, `${name} has no cutClearCols`);
    }
    const src = readFileSync(new URL('../../public/break_escape/js/systems/doors.js', import.meta.url), 'utf8');
    assert.match(src, /flipX = \(direction === 'east'\) && !sloped;/, 'a sloped door is never flipped');
});

test('wall cut reads the resolved style side.cutClearCols: changing or removing it changes the cut; eh_lodge_sd2 uses its own value', () => {
    const cutClears = (style, mutate) => {
        const saved = ds.DOOR_STYLES[style].side.cutClearCols;
        try {
            if (mutate) mutate(ds.DOOR_STYLES[style].side);
            const { scene } = buildWorld(PAIR, ['a', 'b'], style);
            doors.buildDoorStyleParts('a'); doors.buildDoorStyleParts('b');
            return scene.cleared.filter(c => String(c[0]).startsWith('sd2cut_')).map(c => c.slice(1));
        } finally {
            ds.DOOR_STYLES[style].side.cutClearCols = saved;
        }
    };
    const wholeCols = (clears) => clears.filter(c => c[3] === 96).map(c => c[0]);
    // eh_lodge_sd2 resolves to its own side, whose value is [[22, 29]] today: 22..29 are cleared whole
    const base = cutClears('eh_lodge_sd2');
    for (let x = 22; x <= 29; x++) assert.deepEqual(base[x], [x, 0, 1, 96], `eh_lodge_sd2 column ${x}`);
    // Changing the eh_lodge_sd2 value changes its cut (and leaves the stripe-free columns on the profile rule)
    const changed = cutClears('eh_lodge_sd2', (side) => { side.cutClearCols = [[22, 23]]; });
    assert.notDeepEqual(changed, base, 'a changed value changes the cut');
    assert.deepEqual(changed[22], [22, 0, 1, 96]);
    assert.deepEqual(changed[23], [23, 0, 1, 96]);
    for (let x = 24; x <= 29; x++) assert.deepEqual(changed[x], [x, 0, 1, 44], `column ${x} falls back to the profile rule`);
    assert.deepEqual(wholeCols(changed).filter(x => x >= 22 && x <= 29), [22, 23]);
    // sd2 itself: removing its value clears nothing extra (the fallback reads sd2, which now has none)
    const removed = cutClears('sd2', (side) => { delete side.cutClearCols; });
    assert.notDeepEqual(removed, cutClears('sd2'), 'removing the value changes the cut');
    for (let x = 22; x <= 29; x++) assert.deepEqual(removed[x], [x, 0, 1, 44]);
    // the other style's own value is what counts: an emptied eh_lodge_sd2 is not refilled from sd2
    const emptied = cutClears('eh_lodge_sd2', (side) => { side.cutClearCols = []; });
    for (let x = 22; x <= 29; x++) assert.deepEqual(emptied[x], [x, 0, 1, 44]);
    // restored: the shipped values are untouched
    assert.deepEqual(ds.DOOR_STYLES.sd2.side.cutClearCols, [[22, 29]]);
    assert.deepEqual(ds.DOOR_STYLES.eh_lodge_sd2.side.cutClearCols, [[22, 29]]);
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

test('wall cut: the owner room map is used, even when the other room map would give other tiles (different gids)', () => {
    mapOverride = (t, w) => { const j = mapJson(w); j.layers[0].data.fill(w === 10 ? 5 : 9); return j; }; // w10 gid 5 -> sy 35; w11 gid 9 -> sy 68
    try {
        for (const order of [['a', 'b'], ['b', 'a']]) {
            const w = buildWorld(PAIR, [order[0]]);
            doors.buildDoorStyleParts(order[0]); w.add(order[1]); doors.buildDoorStyleParts(order[1]);
            const cutDraws = w.scene.drawn.filter(d => String(d[0]).startsWith('sd2cut_'));
            assert.ok(cutDraws.length >= 2);
            assert.ok(cutDraws.every(d => d[2] === 35), `${order}: sy ${cutDraws.map(d => d[2])} come from the w10 owner map (gid 5), not w11 (gid 9)`);
        }
    } finally { mapOverride = null; }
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
    assert.equal(w.scene.images.filter(i => !i.destroyed).length, 2, 'one square and one cut, no key clash');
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
    assert.equal(w.scene.images.filter(i => !i.destroyed).length, 2);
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
        assert.equal(scene.images.filter(i => i.key === 'door_sd2_square').length, squares, 'the square stands once and stays');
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
