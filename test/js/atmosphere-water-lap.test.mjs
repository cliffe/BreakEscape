// waterLap (systems/atmosphere/water-lap.js): runs, cutting, piece geometry, frame stepping, depth, door lanes, the
// sheet load path, ellipse fonts, and a registry run on the browser's real scenario shape (rooms with no objects list).
// Run with: node test/js/atmosphere-water-lap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry, TICK_MS } from '../../public/break_escape/js/systems/atmosphere/registry.js';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';
import { roomLayerDepths } from '../../public/break_escape/js/utils/room-stacking.js';

globalThis.window = { rooms: {} };
const W = await import('../../public/break_escape/js/systems/atmosphere/water-lap.js');
const { waterLapEffect, LOOPS, FRAMES, EDGE_PX, DOOR_LANE_PX, MAX_PIECES } = W;

// ---------- fakes ----------

// A TileSprite fake. Its tile texture is the whole loop sheet (FRAMES * fw wide, fh high).
function fakeTile(scene, x, y, w, h, key, frame) {
    const s = {
        kind: 'tile', x, y, width: w, height: h, key, frameName: frame, frameSets: 0, originX: 0.5, originY: 0.5, angle: 0, flipX: false, flipY: false,
        depth: 0, tint: null, destroyed: false, tpxWrites: 0, tpy: 0, _tpx: 0,
    };
    Object.defineProperty(s, 'tilePositionX', { get: () => s._tpx, set: (v) => { s._tpx = v; s.tpxWrites++; } });
    s.setOrigin = (a, b) => { s.originX = a; s.originY = b === undefined ? a : b; return s; };
    s.setDepth = (d) => { s.depth = d; return s; };
    s.setAngle = (a) => { s.angle = a; return s; };
    s.setFlipX = (v) => { s.flipX = v; return s; };
    s.setFlipY = (v) => { s.flipY = v; return s; };
    s.setTint = (t) => { s.tint = t; return s; };
    s.setTilePosition = (a, b) => { s._tpx = a; s.tpy = b; return s; };
    s.setFrame = (f) => { s.frameName = f; s.frameSets++; return s; };
    s.destroy = () => { s.destroyed = true; };
    scene.sprites.push(s);
    return s;
}

function fakeImage(scene, x, y, key, frame) {
    const s = { kind: 'image', x, y, key, frame, originX: 0.5, originY: 0.5, depth: 0, tint: null, destroyed: false, frameSets: 0 };
    s.setOrigin = (a, b) => { s.originX = a; s.originY = b === undefined ? a : b; return s; };
    s.setDepth = (d) => { s.depth = d; return s; };
    s.setTint = (t) => { s.tint = t; return s; };
    s.setFrame = (f) => { s.frame = f; s.frameSets++; return s; };
    s.destroy = () => { s.destroyed = true; };
    scene.sprites.push(s);
    return s;
}

function fakeScene({ loaded = true } = {}) {
    const textures = new Map();   // key -> { canvas?: {...} }
    const scene = {
        sprites: [], canvases: [], stripCanvases: [], sheetFrames: new Map(), removed: [], loadCalls: [], started: 0, loading: false,
        listeners: new Map(), offCalls: 0,
    };
    scene.textures = {
        exists: (k) => textures.has(k),
        get: (k) => ({
            getSourceImage: () => ({ key: k }),
            has: (n) => scene.sheetFrames.get(k)?.has(n) || false,
            add: (n, src, x, y, w, h) => { if (!scene.sheetFrames.has(k)) scene.sheetFrames.set(k, new Map()); scene.sheetFrames.get(k).set(n, { x, y, w, h }); },
        }),
        remove: (k) => { textures.delete(k); scene.removed.push(k); },
        createCanvas: (k, w, h) => {
            textures.set(k, {});
            const c = { key: k, w, h, draws: [], frames: [], refreshed: 0, filter: null };
            // the reversed copies of the strip sheets are kept, not tracked: the ellipse canvases are the ones tests count
            (k.endsWith('_rev') ? scene.stripCanvases : scene.canvases).push(c);
            return {
                getContext: () => ({ drawImage: (...a) => c.draws.push(a) }),
                add: (...a) => c.frames.push(a), refresh: () => c.refreshed++, setFilter: (f) => { c.filter = f; },
            };
        },
    };
    scene.add = {
        tileSprite: (x, y, w, h, key, frame) => fakeTile(scene, x, y, w, h, key, frame),
        image: (x, y, key, frame) => fakeImage(scene, x, y, key, frame),
    };
    scene.load = {
        once: (ev, fn) => { if (!scene.listeners.has(ev)) scene.listeners.set(ev, new Set()); scene.listeners.get(ev).add(fn); },
        off: (ev, fn) => { scene.offCalls++; scene.listeners.get(ev)?.delete(fn); },
        image: (key, url) => scene.loadCalls.push([key, url]),
        start: () => { scene.started++; scene.loading = true; },
        isLoading: () => scene.loading,
    };
    scene.finish = (key) => {
        textures.set(key, {});
        const ev = `filecomplete-image-${key}`;
        for (const fn of [...(scene.listeners.get(ev) || [])]) { scene.listeners.get(ev).delete(fn); fn(); }
    };
    scene.listenerCount = () => [...scene.listeners.values()].reduce((n, s) => n + s.size, 0);
    if (loaded) for (const l of Object.values(LOOPS)) textures.set(l.key, {});
    return scene;
}

const ROOM = { w: 672, h: 320 };
const ORIGIN = { x: 640, y: 96 };

function setWorld(doors = []) {
    window.rooms = {
        quay: { position: { ...ORIGIN }, map: { widthInPixels: ROOM.w, heightInPixels: ROOM.h, width: 21 }, doorSprites: doors },
        hall: { position: { x: 0, y: 96 }, map: { widthInPixels: 320, heightInPixels: 320, width: 10 }, doorSprites: [] },
    };
}
const doorAt = (rx, ry, extra = {}) => ({ x: ORIGIN.x + rx, y: ORIGIN.y + ry, displayWidth: 32, displayHeight: 64, originX: 0.5, originY: 0.5, ...extra });

function ctxFor(scene, roomId = 'quay') {
    return {
        scene, roomId, scenario: {}, tracked: [], textures: [],
        track(o) { this.tracked.push(o); return true; },
        untrack(o) { const i = this.tracked.indexOf(o); if (i < 0) return false; this.tracked.splice(i, 1); return true; },
        trackTexture(k) { this.textures.push(k); return k; },
    };
}
function buildRoom(cfg, { doors = [], scene = fakeScene() } = {}) {
    setWorld(doors);
    const ctx = ctxFor(scene);
    const state = waterLapEffect.build('quay', cfg, ctx);
    return { scene, ctx, state };
}

// ---------- the picture model ----------

// A sprite at origin (0, 0) turned by 0, 90 or -90 about (x, y): the screen rect it covers, in room px (origin removed).
function footprint(s) {
    const x = s.x - ORIGIN.x, y = s.y - ORIGIN.y, w = s.width, h = s.height;
    if (s.angle === 0) return { x, y, w, h };
    if (s.angle === 90) return { x: x - h, y, w: h, h: w };
    if (s.angle === -90) return { x, y: y - w, w: h, h: w };
    throw new Error(`angle ${s.angle}`);
}

// The sheet texel a tile sprite draws at screen pixel (px, py) of the room: invert the turn about the pivot, undo the
// mirror (Phaser draws flipX/flipY as a mirror of the sprite's whole rect), then add the tile position.
function texelAt(s, px, py, fh) {
    const dx = px + 0.5 - (s.x - ORIGIN.x), dy = py + 0.5 - (s.y - ORIGIN.y);
    let lx, ly;
    if (s.angle === 0) { lx = dx; ly = dy; }
    else if (s.angle === 90) { lx = dy; ly = -dx; }
    else { lx = -dy; ly = dx; }
    let a = Math.floor(lx + 1e-9), b = Math.floor(ly + 1e-9);
    if (a < 0 || b < 0 || a >= s.width || b >= s.height) return null;
    if (s.flipX) a = s.width - 1 - a;
    if (s.flipY) b = s.height - 1 - b;
    // A sea strip is one named frame of the sheet (64 wide); the others tile the reversed copy of the sheet. Either way
    // the answer is the column of the ORIGINAL sheet: reversed frame j holds sheet frame (-j mod 16).
    const named = s.frameName !== undefined;
    const sheet = named ? 64 : FRAMES * 64;
    const col = (((s._tpx + a) % sheet) + sheet) % sheet;
    const sheetCol = named ? Number(s.frameName.slice(1)) * 64 + col : ((FRAMES - Math.floor(col / 64)) % FRAMES) * 64 + (col % 64);
    return { col: sheetCol, row: (((s.tpy + b) % fh) + fh) % fh };
}

// The strip coordinates (u along the flow, v across) the run asks for at screen pixel (px, py).
function wanted(run, px, py) {
    const r = run.rect;
    let u, v;
    if (run.orient === 'e') { u = px - r.x; v = py - r.y; }
    else if (run.orient === 'w') { u = r.x + r.w - 1 - px; v = py - r.y; }
    else if (run.orient === 's') { u = py - r.y; v = r.x + r.w - 1 - px; }
    else { u = r.y + r.h - 1 - py; v = px - r.x; }
    if (run.flipY) v = r.y + r.h - 1 - py;
    return { u, v: v + run.vBase };
}

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const holeRects = (masks, doors) => [
    ...masks.map(([x, y, w, h]) => ({ x: x * 32, y: y * 32, w: w * 32, h: h * 32 })),
    ...doors.map(d => ({ x: d.x - ORIGIN.x - 16 - DOOR_LANE_PX, y: d.y - ORIGIN.y - 32 - DOOR_LANE_PX, w: 32 + 2 * DOOR_LANE_PX, h: 64 + 2 * DOOR_LANE_PX })),
];

/** Every screen pixel of every sprite shows the texel its run asks for at frame f; pieces never overlap or enter a hole. */
function checkPicture(scene, run, f, holes) {
    const seen = new Uint8Array(ROOM.w * ROOM.h);
    const fh = LOOPS[run.loop].fh;
    let covered = 0;
    for (const s of scene.sprites.filter(o => o.kind === 'tile')) {
        const fp = footprint(s);
        assert.ok(Number.isInteger(fp.x) && Number.isInteger(fp.y) && Number.isInteger(fp.w) && Number.isInteger(fp.h), 'footprint on whole pixels');
        for (const hole of holes) assert.equal(overlap(fp, hole), false, `piece ${JSON.stringify(fp)} over hole ${JSON.stringify(hole)}`);
        for (let py = fp.y; py < fp.y + fp.h; py++) {
            for (let px = fp.x; px < fp.x + fp.w; px++) {
                assert.ok(px >= run.rect.x && px < run.rect.x + run.rect.w && py >= run.rect.y && py < run.rect.y + run.rect.h, `pixel ${px},${py} outside the run`);
                assert.equal(seen[py * ROOM.w + px], 0, `pixel ${px},${py} drawn twice`);
                seen[py * ROOM.w + px] = 1;
                covered++;
                const t = texelAt(s, px, py, fh);
                const { u, v } = wanted(run, px, py);
                // a staggered strip: tile k shows sheet frame (f - k), as make_water_composites.py run(); the sea: frame f everywhere
                const tile = Math.floor(u / 64);
                const col = (LOOPS[run.loop].stagger ? ((((f - tile) % FRAMES) + FRAMES) % FRAMES) : f) * 64 + (((u % 64) + 64) % 64);
                assert.ok(t && t.col === col && t.row === ((v % fh) + fh) % fh, `pixel ${px},${py}: got ${JSON.stringify(t)} want col ${col} row ${((v % fh) + fh) % fh}`);
            }
        }
    }
    let holeArea = 0;
    const rr = run.rect;
    for (let py = rr.y; py < rr.y + rr.h; py++) for (let px = rr.x; px < rr.x + rr.w; px++) if (holes.some(h => px >= h.x && px < h.x + h.w && py >= h.y && py < h.y + h.h)) holeArea++;
    assert.equal(covered, rr.w * rr.h - holeArea, 'pieces cover the run minus the holes exactly');
}

function stepTo(state, f, loop = 'shore') {
    const rooms = new Map([['quay', { state }]]);
    waterLapEffect.update(f * (1000 / LOOPS[loop].fps) + 1, 33, rooms);
}

// ---------- pure helpers ----------

test('frameAt: 8 fps, 16 frames, wraps, tolerates a missing time', () => {
    assert.equal(W.frameAt(0), 0);
    assert.equal(W.frameAt(124), 0);
    assert.equal(W.frameAt(125), 1);
    assert.equal(W.frameAt(125 * 16), 0);
    assert.equal(W.frameAt(125 * 17 + 3), 1);
    assert.equal(W.frameAt(undefined), 0);
    assert.equal(W.frameAt(-125), 15);
});

test('parseTint accepts #rrggbb only', () => {
    assert.equal(W.parseTint('#102b2d'), 0x102b2d);
    assert.equal(W.parseTint('102b2d'), null);
    assert.equal(W.parseTint('#12345'), null);
    assert.equal(W.parseTint(5), null);
});

test('runsFor: the quay edge at 7.75 tiles is a 16 px strip at y 248', () => {
    const [r] = W.runsFor({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }, 672, 320);
    assert.deepEqual(r.rect, { x: 32, y: 248, w: 608, h: EDGE_PX });
    assert.equal(r.loop, 'shore'); assert.equal(r.orient, 'e'); assert.equal(r.flipY, false); assert.equal(r.vBase, 0);
});

test('runsFor: s sits on the far side and flips, w and e run down y and turn, h defaults to 1', () => {
    const [s] = W.runsFor({ edges: [{ x: 2, y: 4, w: 3, h: 2, side: 's' }] }, 672, 320);
    assert.deepEqual(s.rect, { x: 64, y: 4 * 32 + 64 - EDGE_PX, w: 96, h: EDGE_PX });
    assert.equal(s.flipY, true); assert.equal(s.orient, 'e');
    const [w] = W.runsFor({ edges: [{ x: 5, y: 4, w: 1, h: 3, side: 'w' }] }, 672, 320);
    assert.deepEqual(w.rect, { x: 160, y: 128, w: EDGE_PX, h: 96 });
    assert.equal(w.orient, 'n');
    const [e] = W.runsFor({ edges: [{ x: 5, y: 4, w: 2, side: 'e' }] }, 672, 320);
    assert.deepEqual(e.rect, { x: 5 * 32 + 64 - EDGE_PX, y: 128, w: EDGE_PX, h: 32 });
    assert.equal(e.orient, 's');
});

test('runsFor: channels crop the 24-row loop about its middle (vBase) and turn for n and s', () => {
    const [a] = W.runsFor({ channels: [{ x: 1.25, y: 5.0625, len: 7.25, dir: 'e', rows: 16 }] }, 352, 320);
    assert.deepEqual(a.rect, { x: 40, y: 162, w: 232, h: 16 });
    assert.equal(a.vBase, 4); assert.equal(a.loop, 'channel');
    const [b] = W.runsFor({ channels: [{ x: 2, y: 2, len: 3, dir: 's' }] }, 352, 320);
    assert.deepEqual(b.rect, { x: 64, y: 64, w: 24, h: 96 });
    assert.equal(b.vBase, 0);
    const [c] = W.runsFor({ channels: [{ x: 2, y: 2, len: 3, dir: 'w', rows: 6 }] }, 352, 320);
    assert.equal(c.vBase, 9); assert.equal(c.orient, 'w');
    assert.equal(W.runsFor({ channels: [{ x: 2, y: 2, len: 3, dir: 'n', rows: 99 }] }, 352, 320)[0].rect.w, 24);
});

test('runsFor: unknown loops, bad entries and rects outside the room are skipped; the rest is clamped', () => {
    const cfg = {
        edges: [{ x: 1, y: 1, w: 2, side: 'n', loop: 'lava' }, { x: 1, y: 1, w: 0, side: 'n' }, { x: 1, y: 1, w: 2, side: 'up' }, null],
        rects: [{ x: 1, y: 1, w: 2, h: 2, loop: 'nope' }, { x: 50, y: 1, w: 2, h: 2 }, { x: -1, y: 8, w: 3, h: 5 }],
        channels: [{ x: 1, y: 1, len: 2, dir: 'x' }, { x: 1, y: 1, len: 0, dir: 'e' }],
    };
    const runs = W.runsFor(cfg, 320, 320);
    assert.equal(runs.length, 1);
    assert.deepEqual(runs[0].rect, { x: 0, y: 256, w: 64, h: 64 });
    assert.deepEqual(W.runsFor(null, 320, 320), []);
    assert.deepEqual(W.runsFor(true, 320, 320), []);
});

test('runsFor: a room tint applies to every run, a run tint wins', () => {
    const runs = W.runsFor({ tint: '#112233', rects: [{ x: 0, y: 0, w: 2, h: 2 }, { x: 4, y: 0, w: 2, h: 2, tint: '#445566' }] }, 320, 320);
    assert.deepEqual(runs.map(r => r.tint), [0x112233, 0x445566]);
});

test('maskRects: four finite numbers with a size, in px', () => {
    assert.deepEqual(W.maskRects({ masks: [[4.6875, 5, 0.625, 1], [1, 2, 3], [1, 2, 0, 1], 'x'] }), [{ x: 150, y: 160, w: 20, h: 32 }]);
    assert.deepEqual(W.maskRects({}), []);
});

test('subtractRects: pieces never overlap and their pixel count is the rect minus the holes', () => {
    const rect = { x: 10, y: 20, w: 60, h: 40 };
    const holes = [{ x: 0, y: 0, w: 20, h: 30 }, { x: 40, y: 35, w: 10, h: 50 }, { x: 45, y: 40, w: 30, h: 5 }, { x: 200, y: 200, w: 5, h: 5 }];
    const pieces = W.subtractRects(rect, holes);
    const seen = new Set();
    for (const p of pieces) {
        assert.ok(p.w > 0 && p.h > 0);
        for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) { assert.ok(!seen.has(`${x},${y}`)); seen.add(`${x},${y}`); }
    }
    let want = 0;
    for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) if (!holes.some(h => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h)) want++;
    assert.equal(seen.size, want);
    assert.deepEqual(W.subtractRects(rect, []), [rect]);
    assert.deepEqual(W.subtractRects(rect, [{ x: 0, y: 0, w: 999, h: 999 }]), []);
});

test('tileX: tile i shows strip-texture frame (i - f); the staggered strips tile a reversed sheet, so that is sheet frame (f - i)', () => {
    const frameAtU = (u0, u, f) => Math.floor((((W.tileX(u0, f) + (u - u0)) % 1024) + 1024) % 1024 / 64);
    for (const u0 of [0, 64, 40, 700]) {
        for (let f = 0; f < FRAMES; f++) {
            for (const u of [u0, u0 + 63, u0 + 64, u0 + 200]) {
                const here = frameAtU(u0, u, f);
                assert.equal(frameAtU(u0, u, (f + 1) % FRAMES), (here + FRAMES - 1) % FRAMES, 'a step moves each pixel one frame back');
                assert.equal(frameAtU(u0, u + 64, f), (here + 1) % FRAMES, 'the next tile is one frame ahead');
            }
        }
    }
    assert.equal(W.tileX(0, 0), 0);
    assert.equal(W.tileX(0, 1), 960);
    assert.equal(W.tileX(3000, 0), 3000 % 1024);
});

test('ellipseSpan: a full row in the middle, empty outside, symmetric', () => {
    assert.deepEqual(W.ellipseSpan(100, 40, 20)[1] - W.ellipseSpan(100, 40, 20)[0] > 90, true);
    assert.deepEqual(W.ellipseSpan(100, 40, 0).length, 2);
    for (let row = 0; row < 40; row++) {
        const [a, b] = W.ellipseSpan(100, 40, row);
        const [c, d] = W.ellipseSpan(100, 40, 39 - row);
        assert.equal(a, c); assert.equal(b, d);
        assert.ok(a >= 0 && b <= 100);
    }
    assert.deepEqual(W.ellipseSpan(100, 40, -1), [0, 0]);
    assert.deepEqual(W.ellipseSpan(100, 40, 40), [0, 0]);
});

test('doorHoles: the bounds of every door sprite in every room, grown by the lane, in this room\'s pixels', () => {
    const rooms = { a: { doorSprites: [{ x: 700, y: 300, displayWidth: 32, displayHeight: 64, originX: 0.5, originY: 0.5 }] }, b: {}, c: { doorSprites: [null, { x: 'x', y: 1 }] } };
    assert.deepEqual(W.doorHoles(rooms, { x: 640, y: 96 }), [{ x: 700 - 16 - 640 - 64, y: 300 - 32 - 96 - 64, w: 32 + 128, h: 64 + 128 }]);
    const noSize = W.doorHoles({ a: { doorSprites: [{ x: 100, y: 100 }] } }, { x: 0, y: 0 });
    assert.deepEqual(noSize, [{ x: 100 - 16 - 64, y: 100 - 32 - 64, w: 160, h: 192 }]);
});

// ---------- the sprites ----------

test('pieceGeometry: every position is a whole pixel, odd widths and rotated strips included', () => {
    for (const orient of ['e', 'w', 's', 'n']) {
        const run = { orient, flipY: false, vBase: 0, rect: { x: 31, y: 47, w: 101, h: 17 } };
        for (const p of [{ x: 31, y: 47, w: 101, h: 17 }, { x: 33, y: 50, w: 7, h: 9 }]) {
            const g = W.pieceGeometry(run, p);
            for (const k of ['x', 'y', 'along', 'across', 'u0', 'v0']) assert.ok(Number.isInteger(g[k]), `${orient} ${k} ${g[k]}`);
        }
    }
});

const CASES = {
    'edge n': { edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] },
    'edge s (flipped)': { edges: [{ x: 3, y: 2, w: 9, h: 2, side: 's' }] },
    'edge w (turned)': { edges: [{ x: 5, y: 2, w: 1, h: 5, side: 'w' }] },
    'edge e (turned)': { edges: [{ x: 5, y: 2, w: 3, h: 5, side: 'e' }] },
    'channel e, 16 rows, odd length': { channels: [{ x: 1.25, y: 5.0625, len: 7.21875, dir: 'e', rows: 16 }] },
    'channel w, 7 rows': { channels: [{ x: 2, y: 3, len: 6, dir: 'w', rows: 7 }] },
    'channel s': { channels: [{ x: 2, y: 2, len: 4.5, dir: 's', rows: 13 }] },
    'channel n': { channels: [{ x: 9, y: 1, len: 5, dir: 'n' }] },
    'sea rect': { rects: [{ x: 1, y: 7.75, w: 19, h: 1.875 }] },
};

for (const [name, cfg] of Object.entries(CASES)) {
    test(`picture: ${name}: every pixel shows the strip texel it should, at frames 0 and 5, around a mask and a door`, () => {
        // A mask and a door placed to cut each run somewhere
        const masks = [[3, 4, 1, 1], [6, 7.5, 1.5, 1]];
        const doors = [doorAt(200, 190), doorAt(96, 150)];
        const run = W.runsFor(cfg, ROOM.w, ROOM.h)[0];
        const { scene, state } = buildRoom({ ...cfg, masks }, { doors });
        assert.ok(state.ready);
        const holes = holeRects(masks, doors);
        checkPicture(scene, run, 0, holes);
        stepTo(state, 5, run.loop);
        checkPicture(scene, run, 5, holes);
    });
}

test('picture: a clear run is one sprite, and odd-width strips sit on whole pixel positions with origin 0', () => {
    const { scene } = buildRoom({ channels: [{ x: 1, y: 5, len: 5.21875, dir: 'e', rows: 15 }] });
    assert.equal(scene.sprites.length, 1);
    const s = scene.sprites[0];
    assert.equal(s.width, 167);
    assert.equal(s.height, 15);
    assert.ok(Number.isInteger(s.x) && Number.isInteger(s.y));
    assert.equal(s.originX, 0); assert.equal(s.originY, 0);
});

test('tint: set on a piece when the run or the room has one, never otherwise', () => {
    const a = buildRoom({ tint: '#336666', edges: [{ x: 1, y: 7, w: 3, side: 'n' }] });
    assert.equal(a.scene.sprites[0].tint, 0x336666);
    const b = buildRoom({ edges: [{ x: 1, y: 7, w: 3, side: 'n' }] });
    assert.equal(b.scene.sprites[0].tint, null);
});

test('depth: above the room layer, below the light map, same for every piece', () => {
    const { scene, state } = buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }, { doors: [doorAt(200, 250)] });
    assert.ok(scene.sprites.length >= 2);
    const other = roomLayerDepths(21, ORIGIN).other;
    for (const s of scene.sprites) { assert.ok(s.depth > other, `${s.depth} > ${other}`); assert.ok(s.depth < LIGHT_DEPTH); }
    assert.equal(state.depth, scene.sprites[0].depth);
    // a tall stack of rooms stays under the light map too
    setWorld(); window.rooms.quay.position = { x: 0, y: 6000 };
    const ctx = ctxFor(fakeScene());
    const st = waterLapEffect.build('quay', { edges: [{ x: 1, y: 7, w: 3, side: 'n' }] }, ctx);
    assert.ok(st.depth < LIGHT_DEPTH && st.depth > roomLayerDepths(21, { x: 0, y: 6000 }).other);
});

test('door lanes: a door on the strip cuts a gap of its bounds plus 64 px each side, and a door in another room still counts only where it overlaps', () => {
    const { scene } = buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }, { doors: [doorAt(300, 252)] });
    const xs = scene.sprites.map(footprint).sort((a, b) => a.x - b.x);
    assert.equal(xs.length, 2);
    assert.equal(xs[0].x + xs[0].w, 300 - 16 - 64);
    assert.equal(xs[1].x, 300 + 16 + 64);
    // a door far away leaves one piece
    assert.equal(buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }, { doors: [doorAt(300, 60)] }).scene.sprites.length, 1);
    // a door sprite with no size still cuts a default lane
    const noSize = buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }, { doors: [{ x: ORIGIN.x + 300, y: ORIGIN.y + 252 }] });
    assert.equal(noSize.scene.sprites.length, 2);
});

test('mask: a mask on the strip leaves no piece over it', () => {
    const { scene } = buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }], masks: [[4, 7, 2, 2]] });
    for (const s of scene.sprites) assert.equal(overlap(footprint(s), { x: 128, y: 224, w: 64, h: 64 }), false);
    assert.equal(scene.sprites.length, 2);
});

test('the piece cap: a room never gets more than MAX_PIECES sprites', () => {
    const edges = [];
    for (let i = 0; i < 8; i++) edges.push({ x: 1, y: 1 + i, w: 19, side: 'n' });
    const doors = [];
    for (let i = 0; i < 40; i++) doors.push(doorAt(40 + i * 14, 150 + (i % 5) * 20));
    const { scene } = buildRoom({ edges, masks: Array.from({ length: 20 }, (_, i) => [1 + i * 0.9, 1 + (i % 8), 0.3, 0.5]) }, { doors });
    assert.ok(scene.sprites.length <= MAX_PIECES, `${scene.sprites.length}`);
});

test('build returns null for a room that is not loaded, has no runs, or has no scene', () => {
    setWorld();
    assert.equal(waterLapEffect.build('nowhere', { edges: [] }, ctxFor(fakeScene(), 'nowhere')), null);
    assert.equal(waterLapEffect.build('quay', { edges: [] }, ctxFor(fakeScene())), null);
    assert.equal(waterLapEffect.build('quay', { edges: [{ x: 1, y: 1, w: 1, side: 'n' }] }, { ...ctxFor(null) }), null);
});

// ---------- frames ----------

// No loop ships staggered now (the shore runs unstaggered at 8 fps, in step with the sea); the staggered path is
// still the engine's, so these tests run it on the shore set back to staggered at 6 fps.
function withStaggeredShore(fn) {
    const { stagger, fps } = LOOPS.shore;
    LOOPS.shore.stagger = true; LOOPS.shore.fps = 6;
    try { fn(); } finally { LOOPS.shore.stagger = stagger; LOOPS.shore.fps = fps; }
}

test('update: tilePositionX changes only when the frame does, and every piece steps with it', () => withStaggeredShore(() => {
    const { scene, state } = buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }, { doors: [doorAt(300, 252)] });
    const rooms = new Map([['quay', { state }]]);
    const writes = () => scene.sprites.reduce((n, s) => n + s.tpxWrites, 0);
    waterLapEffect.update(10, 33, rooms);
    const w0 = writes();
    assert.equal(w0, scene.sprites.length, 'the first frame writes once per piece (build uses setTilePosition)');
    waterLapEffect.update(60, 33, rooms);
    waterLapEffect.update(160, 33, rooms);
    assert.equal(writes(), w0, 'same frame (shore runs at 6 fps): nothing written');
    waterLapEffect.update(170, 33, rooms);
    assert.equal(writes(), w0 + scene.sprites.length);
    const before = scene.sprites.map(s => s._tpx);
    waterLapEffect.update(340, 33, rooms);
    scene.sprites.forEach((s, i) => assert.equal(s._tpx, (before[i] - 64 + 1024) % 1024));
}));

test('direction: staggered strips tile a copy of the sheet with its frames reversed, drawn once; channels need none', () => withStaggeredShore(() => {
    const { scene, state } = buildRoom({ edges: [{ x: 1, y: 7.75, w: 4, side: 'n' }, { x: 1, y: 9.75, w: 4, side: 'n' }], channels: [{ x: 1, y: 2, len: 4, dir: 'e' }] });
    assert.equal(scene.stripCanvases.length, 1, 'one reversed copy, for shore');
    assert.equal(scene.stripCanvases[0].key, LOOPS.shore.reversedKey);
    for (const c of scene.stripCanvases) {
        const loop = Object.values(LOOPS).find(l => l.reversedKey === c.key);
        assert.equal(c.w, loop.fw * FRAMES);
        assert.equal(c.h, loop.fh);
        assert.equal(c.draws.length, FRAMES);
        c.draws.forEach((d, j) => {
            assert.equal(d[1], ((FRAMES - j) % FRAMES) * loop.fw, `reversed frame ${j} is sheet frame ${(FRAMES - j) % FRAMES}`);
            assert.equal(d[5], j * loop.fw);
        });
        assert.equal(c.refreshed, 1);
    }
    assert.deepEqual(scene.sprites.map(s => s.key.endsWith('_rev')), [false, true, true], 'the channel (built first) is on its sheet');
    assert.deepEqual(scene.removed, []);
    // a recut and a second room reuse the copy
    waterLapEffect.update(10, 33, new Map([['quay', { state, ctx: ctxFor(scene) }]]));
    assert.equal(scene.stripCanvases.length, 1);
    assert.ok(LOOPS.shore.stagger && !LOOPS.channel.stagger);
}));

test('shore: ships not staggered at 8 fps (the wash keeps step with the sea), every tile on the same named frame', () => {
    const { scene, state } = buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }, { doors: [doorAt(300, 252)] });
    assert.equal(LOOPS.shore.stagger, false);
    assert.equal(LOOPS.shore.fps, LOOPS.sea.fps);
    assert.equal(scene.stripCanvases.length, 0, 'no reversed copy');
    assert.ok(scene.sprites.length >= 2 && scene.sprites.every(s => s.key === LOOPS.shore.key && s.frameName === 'f0'));
    const rooms = new Map([['quay', { state }]]);
    waterLapEffect.update(7 * 125 + 1, 33, rooms);
    assert.ok(scene.sprites.every(s => s.frameName === 'f7'));
    assert.equal(scene.sprites.reduce((n, s) => n + s.tpxWrites, 0), 0, 'tilePositionX is never moved for the shore');
});

test('channel: not staggered (the sheet scrolls east itself), every tile of every piece is on the same named frame', () => {
    const { scene, state } = buildRoom({ channels: [{ x: 1, y: 2, len: 4, dir: 'e' }, { x: 2, y: 4, len: 3, dir: 's', rows: 6 }] });
    assert.equal(LOOPS.channel.stagger, false);
    assert.equal(scene.sheetFrames.get(LOOPS.channel.key).size, FRAMES, 'f0..f15 defined on the sheet once');
    assert.deepEqual(scene.sprites.map(s => [s.key, s.frameName]), [[LOOPS.channel.key, 'f0'], [LOOPS.channel.key, 'f0']]);
    const rooms = new Map([['quay', { state }]]);
    waterLapEffect.update(5 * 125 + 1, 33, rooms);
    assert.deepEqual(scene.sprites.map(s => s.frameName), ['f5', 'f5']);
    assert.equal(scene.sprites.reduce((n, s) => n + s.tpxWrites, 0), 0, 'tilePositionX is never moved for the channel');
});

test('sea: not staggered, one frame at a time: every tile of every piece is on the same named frame', () => {
    const { scene, state } = buildRoom({ rects: [{ x: 1, y: 2, w: 6, h: 3 }, { x: 9, y: 2, w: 4, h: 2 }] });
    assert.equal(LOOPS.sea.stagger, false);
    assert.equal(scene.stripCanvases.length, 0, 'the sea needs no reversed copy');
    assert.equal(scene.sheetFrames.get(LOOPS.sea.key).size, FRAMES, 'f0..f15 defined on the sheet once');
    assert.deepEqual(scene.sprites.map(s => s.frameName), ['f0', 'f0']);
    const rooms = new Map([['quay', { state }]]);
    waterLapEffect.update(3 * 125 + 1, 33, rooms);
    assert.deepEqual(scene.sprites.map(s => s.frameName), ['f3', 'f3']);
    const sets = scene.sprites.map(s => s.frameSets);
    waterLapEffect.update(3 * 125 + 60, 33, rooms);
    assert.deepEqual(scene.sprites.map(s => s.frameSets), sets, 'no change inside a frame');
    assert.equal(scene.sprites.reduce((n, s) => n + s.tpxWrites, 0), 0, 'tilePositionX is never moved for the sea');
});

test('ellipse: wider than MAX_ELLIPSE_W (so 16 frames pass 4096 px) draws nothing; at the limit it is drawn', () => {
    assert.equal(W.MAX_ELLIPSE_W * FRAMES, 4096);
    const wide = buildRoom({ rects: [{ x: 1, y: 2, w: 8.5, h: 4, shape: 'ellipse' }] }, {});
    assert.equal(wide.scene.canvases.length, 0);
    assert.equal(wide.scene.sprites.length, 0);
    const ok = buildRoom({ rects: [{ x: 1, y: 2, w: 8, h: 4, shape: 'ellipse' }] }, {});
    assert.equal(ok.scene.canvases.length, 1);
    assert.ok(ok.scene.canvases[0].w <= 4096 && ok.scene.canvases[0].h <= 4096);
});

test('shore strips are made after the open water they sit on, so they draw on top', () => {
    const { scene } = buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }], rects: [{ x: 1, y: 7.75, w: 19, h: 1.875 }] });
    const keys = scene.sprites.map(s => s.key);
    assert.ok(keys.indexOf(LOOPS.shore.key) >= 0);
    assert.ok(keys.lastIndexOf(LOOPS.sea.key) < keys.indexOf(LOOPS.shore.key));
});

test('update: each loop runs at its own rate (font 6 fps; shore, sea and channel 8 fps)', () => {
    const { scene, state } = buildRoom({
        edges: [{ x: 1, y: 7.75, w: 4, side: 'n' }],
        channels: [{ x: 1, y: 2, len: 4, dir: 'e' }],
        rects: [{ x: 8, y: 2, w: 3, h: 2 }],
    });
    const rooms = new Map([['quay', { state }]]);
    waterLapEffect.update(1000, 33, rooms);   // 1 s: frame 8 on all three
    const frames = Object.fromEntries(state.pieces.map(p => [p.fps, p.frame]));
    assert.deepEqual(frames, { 8: 8 });
    assert.equal(LOOPS.font.fps, 6);
    assert.equal(LOOPS.shore.fps, 8);
    assert.equal(LOOPS.channel.fps, 8);
    assert.equal(LOOPS.sea.fps, 8);
    assert.equal(scene.sprites.length, 3);
});

test('doors that load after the build are cut on the next update, and nothing is left from the first cut', () => {
    const cfg = { edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }], channels: [{ x: 1, y: 2, len: 8, dir: 'e', rows: 16 }] };
    const { scene, ctx, state } = buildRoom(cfg);
    const rooms = new Map([['quay', { state, ctx }]]);
    const live = () => scene.sprites.filter(s => !s.destroyed);
    const firstCount = live().length;
    assert.equal(ctx.tracked.length, firstCount);
    waterLapEffect.update(1, 33, rooms);
    assert.equal(live().length, firstCount, 'no door change: no rebuild');
    // the neighbour's door (another room's doorSprites) appears over the edge and the channel
    window.rooms.hall.doorSprites.push(doorAt(200, 250), doorAt(120, 100));
    waterLapEffect.update(2, 33, rooms);
    const holes = [doorAt(200, 250), doorAt(120, 100)].map(d => ({
        x: d.x - ORIGIN.x - 16 - DOOR_LANE_PX, y: d.y - ORIGIN.y - 32 - DOOR_LANE_PX, w: 32 + DOOR_LANE_PX * 2, h: 64 + DOOR_LANE_PX * 2,
    }));
    assert.ok(live().length > 0);
    for (const s of live()) {
        const r = footprint(s);
        for (const h of holes) assert.ok(!(r.x < h.x + h.w && h.x < r.x + r.w && r.y < h.y + h.h && h.y < r.y + r.h), 'no live piece overlaps a late door lane');
    }
    assert.equal(ctx.tracked.length, live().length, 'only live sprites stay tracked');
    assert.ok(scene.sprites.filter(s => s.destroyed).length >= firstCount, 'the first pieces were destroyed');
    assert.ok(live().every(s => s.depth === live()[0].depth));
    const sprites = scene.sprites.length;
    waterLapEffect.update(3, 33, rooms);
    assert.equal(scene.sprites.length, sprites, 'the door count is steady now: no further rebuild');
});

test('doors that load while the sheets are still loading are cut in the first build', () => {
    const scene = fakeScene({ loaded: false });
    const { ctx, state } = buildRoom({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }, { scene });
    window.rooms.hall.doorSprites.push(doorAt(200, 250));
    scene.finish(LOOPS.shore.key);
    assert.equal(state.ready, true);
    const hole = { x: 200 - 16 - DOOR_LANE_PX, w: 32 + DOOR_LANE_PX * 2 };
    for (const s of scene.sprites) {
        const r = footprint(s);
        assert.ok(!(r.x < hole.x + hole.w && hole.x < r.x + r.w && r.y < 250 + 32 + DOOR_LANE_PX && 250 - 32 - DOOR_LANE_PX < r.y + r.h));
    }
    // and update with the same door count does not rebuild
    const n = scene.sprites.length;
    waterLapEffect.update(5, 33, new Map([['quay', { state, ctx }]]));
    assert.equal(scene.sprites.length, n);
});

test('a re-cut redraws an ellipse font: the old texture is removed and the new one drawn with the new hole', () => {
    const cfg = { rects: [{ x: 8, y: 5.5, w: 3.5, h: 1.25, shape: 'ellipse' }] };
    const { scene, ctx, state } = buildRoom(cfg);
    assert.equal(scene.canvases.length, 1);
    window.rooms.hall.doorSprites.push(doorAt(300, 190));
    waterLapEffect.update(1, 33, new Map([['quay', { state, ctx }]]));
    assert.equal(scene.canvases.length, 2);
    assert.equal(scene.removed.length, 1);
    assert.equal(scene.sprites.filter(s => !s.destroyed).length, 1);
    assert.equal(ctx.tracked.length, 1);
});

test('update: an instance that is not ready or has no state is skipped', () => {
    const rooms = new Map([['a', { state: null }], ['b', { state: { ready: false, pieces: [{ spr: { set tilePositionX(v) { throw new Error('written'); } } }], frame: -1 } }]]);
    waterLapEffect.update(1000, 33, rooms);
});

// ---------- the load path ----------

test('load path: missing sheets are requested once each, sprites wait for all of them, and the listeners go with them', () => {
    const scene = fakeScene({ loaded: false });
    const { state } = buildRoom({ edges: [{ x: 1, y: 7, w: 4, side: 'n' }], rects: [{ x: 1, y: 2, w: 3, h: 2 }] }, { scene });
    assert.equal(state.ready, false);
    assert.deepEqual(scene.loadCalls.map(c => c[0]).sort(), [LOOPS.sea.key, LOOPS.shore.key].sort());
    assert.equal(scene.started, 1);
    assert.equal(scene.listenerCount(), 2);
    assert.equal(scene.sprites.length, 0);
    scene.finish(LOOPS.shore.key);
    assert.equal(state.ready, false);
    assert.equal(scene.sprites.length, 0);
    scene.finish(LOOPS.sea.key);
    assert.equal(state.ready, true);
    assert.ok(scene.sprites.length >= 2);
    assert.equal(scene.listenerCount(), 0);
    assert.equal(state.waits.length, 0);
    stepTo(state, 3);
});

test('load path: a loader already running is not started again; a sheet already loaded is not requested', () => {
    const scene = fakeScene({ loaded: false });
    scene.loading = true;
    scene.finish(LOOPS.shore.key);   // shore is in; sea is not
    buildRoom({ edges: [{ x: 1, y: 7, w: 4, side: 'n' }], rects: [{ x: 1, y: 2, w: 3, h: 2 }] }, { scene });
    assert.equal(scene.started, 0);
    assert.deepEqual(scene.loadCalls.map(c => c[0]), [LOOPS.sea.key]);
});

test('load path: destroy before the sheets arrive calls load.off for each listener and no sprite is ever made', () => {
    const scene = fakeScene({ loaded: false });
    const { state } = buildRoom({ edges: [{ x: 1, y: 7, w: 4, side: 'n' }], rects: [{ x: 1, y: 2, w: 3, h: 2 }] }, { scene });
    waterLapEffect.destroy('quay', state);
    assert.equal(scene.offCalls, 2);
    assert.equal(scene.listenerCount(), 0);
    assert.equal(state.dead, true);
    scene.finish(LOOPS.shore.key);
    scene.finish(LOOPS.sea.key);
    assert.equal(scene.sprites.length, 0);
    assert.equal(state.ready, false);
    waterLapEffect.destroy('quay', null);
});

test('load path: a listener that fires after destroy (already queued) still makes nothing', () => {
    const scene = fakeScene({ loaded: false });
    const { state } = buildRoom({ edges: [{ x: 1, y: 7, w: 4, side: 'n' }] }, { scene });
    const fn = [...scene.listeners.get(`filecomplete-image-${LOOPS.shore.key}`)][0];
    waterLapEffect.destroy('quay', state);
    fn();
    assert.equal(scene.sprites.length, 0);
});

// ---------- ellipse fonts ----------

test('ellipse: 16 frames drawn into one canvas, nothing drawn outside the ellipse or inside a mask or door lane', () => {
    const cfg = { rects: [{ x: 8, y: 5.5, w: 3.5, h: 1.25, shape: 'ellipse', tint: '#336666' }], masks: [[9, 5.5, 0.5, 0.5]] };
    const doors = [doorAt(190, 196)];   // its lane (x 110-270) clips the font's left end
    const { scene, ctx, state } = buildRoom(cfg, { doors });
    assert.equal(scene.sprites.length, 1);
    assert.equal(scene.sprites[0].kind, 'image');
    assert.equal(scene.sprites[0].tint, 0x336666);
    assert.equal(scene.canvases.length, 1);
    assert.deepEqual(ctx.textures, [scene.canvases[0].key]);
    const run = W.runsFor(cfg, ROOM.w, ROOM.h)[0];
    const { w, h } = run.rect;
    const c = scene.canvases[0];
    assert.equal(c.w, w * FRAMES); assert.equal(c.h, h);
    assert.equal(c.frames.length, FRAMES);
    assert.equal(c.refreshed, 1);
    const holes = holeRects(cfg.masks, doors);
    const drawn = Array.from({ length: FRAMES }, () => Array.from({ length: h }, () => new Uint8Array(w)));
    for (const [, sx, sy, sw, sh, dx, dy, dw, dh] of c.draws) {
        assert.equal(sh, 1); assert.equal(dh, 1); assert.equal(sw, dw);
        const f = Math.floor(dx / w);
        for (let i = 0; i < dw; i++) {
            const col = dx - f * w + i;
            assert.ok(col < w, 'a draw stays inside its frame');
            drawn[f][dy][col]++;
            assert.equal(sx + i, f * 64 + (col % 64), 'source column follows the frame and the 64 px tile');
            assert.equal(sy, dy % 64);
        }
    }
    let inside = 0;
    for (let f = 0; f < FRAMES; f++) {
        for (let row = 0; row < h; row++) {
            const [a, b] = W.ellipseSpan(w, h, row);
            for (let col = 0; col < w; col++) {
                const rx = run.rect.x + col, ry = run.rect.y + row;
                const inHole = holes.some(o => rx >= o.x && rx < o.x + o.w && ry >= o.y && ry < o.y + o.h);
                const want = col >= a && col < b && !inHole ? 1 : 0;
                assert.equal(drawn[f][row][col], want, `frame ${f} row ${row} col ${col}`);
                inside += want;
            }
        }
    }
    assert.ok(inside > 0 && inside < FRAMES * w * h);
    // frames step with the clock, nothing else is written
    const rooms = new Map([['quay', { state }]]);
    waterLapEffect.update(1, 33, rooms);
    assert.equal(scene.sprites[0].frame, 0);
    waterLapEffect.update(130, 33, rooms);
    assert.equal(scene.sprites[0].frame, 1);
    const sets = scene.sprites[0].frameSets;
    waterLapEffect.update(140, 33, rooms);
    assert.equal(scene.sprites[0].frameSets, sets);
});

test('ellipse: the font loop (the lodge font, 100 x 32) draws whole 100 px frames at 6 fps from font_lap.png', () => {
    assert.deepEqual({ fw: LOOPS.font.fw, fh: LOOPS.font.fh, fps: LOOPS.font.fps, stagger: LOOPS.font.stagger }, { fw: 100, fh: 32, fps: 6, stagger: false });
    assert.equal(LOOPS.font.url, 'atmosphere/water/font_lap.png');
    const cfg = { rects: [{ x: 8.375, y: 5.625, w: 3.125, h: 1, shape: 'ellipse', loop: 'font' }] };
    const { scene, state } = buildRoom(cfg);
    const run = W.runsFor(cfg, ROOM.w, ROOM.h)[0];
    assert.deepEqual([run.rect.w, run.rect.h, run.loop], [100, 32, 'font']);
    const c = scene.canvases[0];
    assert.equal(c.w, 100 * FRAMES);
    assert.ok(c.draws.length > 0);
    for (const [, sx, sy, sw, , dx, dy] of c.draws) {
        const f = Math.floor(dx / 100);
        assert.equal(sx, f * 100 + (dx - f * 100), 'source column is the same column of the same 100 px frame');
        assert.equal(sy, dy);
        assert.ok(dx - f * 100 + sw <= 100);
    }
    const rooms = new Map([['quay', { state }]]);
    waterLapEffect.update(1, 33, rooms);
    assert.equal(scene.sprites[0].frame, 0);
    waterLapEffect.update(160, 33, rooms);
    assert.equal(scene.sprites[0].frame, 0, '6 fps: still frame 0 at 160 ms');
    waterLapEffect.update(170, 33, rooms);
    assert.equal(scene.sprites[0].frame, 1);
});

test('ellipse: an existing texture of the same key is reused, not redrawn', () => {
    const scene = fakeScene();
    const cfg = { rects: [{ x: 8, y: 5.5, w: 3.5, h: 1.25, shape: 'ellipse' }] };
    buildRoom(cfg, { scene });
    buildRoom(cfg, { scene });
    assert.equal(scene.canvases.length, 1);
});

// ---------- the registry, on the browser's scenario shape ----------

// The browser's scenario is the server's bootstrap: each room keeps its type, connections and lighting block, with no objects list.
function bootstrapScenario(cfg) {
    return {
        startRoom: 'quay',
        atmosphere: {},
        rooms: {
            quay: { type: 'room_lodge_quay', connections: {}, lighting: { atmosphere: { waterLap: cfg } } },
            hall: { type: 'room_lodge_hall', connections: { east: 'quay' } },
        },
    };
}

function registryWorld(scenario, scene) {
    setWorld([doorAt(300, 252)]);
    const reg = createRegistry({
        governor: { warmupFrames: 0 },
        deps: {
            getScenario: () => scenario,
            getScene: () => scene,
            getRooms: () => window.rooms,
            getView: () => ({ x: 0, y: 0, right: 2000, bottom: 1000 }),
            getCurrentRoom: () => 'quay',
            isDormant: () => false,
            joinMates: () => [],
            dispatcher: () => ({ on() {}, off() {} }),
            reducedMotion: () => false,
            now: () => 1e6,
        },
    });
    reg.registerEffect('waterLap', waterLapEffect);
    return reg;
}
const live = (scene) => scene.sprites.filter(s => !s.destroyed).length;
const frame = (reg, t = 1000) => reg.update(t, TICK_MS + 1);

test('registry: full builds the water, reduced and off leave nothing behind, and switching back rebuilds it', () => {
    const scene = fakeScene();
    const cfg = { edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }], rects: [{ x: 8, y: 5.5, w: 3.5, h: 1.25, shape: 'ellipse' }] };
    const reg = registryWorld(bootstrapScenario(cfg), scene);
    frame(reg);
    assert.ok(live(scene) >= 3, `built ${live(scene)}`);
    const builtTextures = scene.canvases.map(c => c.key);
    frame(reg, 1200);
    reg.setLevel('reduced');
    assert.equal(live(scene), 0, 'reduced removes every piece');
    assert.deepEqual(scene.removed, builtTextures, 'and the font texture');
    frame(reg, 1500);
    assert.equal(live(scene), 0);
    reg.setLevel('full');
    frame(reg, 1800);
    assert.ok(live(scene) >= 3);
    reg.setLevel('off');
    assert.equal(live(scene), 0);
    frame(reg, 2100);
    assert.equal(live(scene), 0);
    assert.equal(scene.listenerCount(), 0);
});

test('registry: at reduced from the start nothing is built or loaded', () => {
    const scene = fakeScene({ loaded: false });
    const reg = registryWorld(bootstrapScenario({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] }), scene);
    reg.setLevel('reduced');
    frame(reg);
    assert.equal(scene.sprites.length, 0);
    assert.equal(scene.loadCalls.length, 0);
    assert.equal(scene.listenerCount(), 0);
});

test('registry: a room that leaves the visible set takes its water, its listeners and its font texture with it', () => {
    const scene = fakeScene({ loaded: false });
    const scenario = bootstrapScenario({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] });
    const reg = registryWorld(scenario, scene);
    frame(reg);
    assert.equal(scene.listenerCount(), 1);
    reg.setLevel('off');
    assert.equal(scene.listenerCount(), 0, 'level change before the sheet arrived drops the listener');
    scene.finish(LOOPS.shore.key);
    assert.equal(scene.sprites.length, 0);
});

test('registry: the scenario shape reaches the effect (no objects list, only the lighting block)', () => {
    const scenario = bootstrapScenario({ edges: [{ x: 1, y: 7.75, w: 19, side: 'n' }] });
    assert.equal(scenario.rooms.quay.objects, undefined);
    const scene = fakeScene();
    const reg = registryWorld(scenario, scene);
    frame(reg);
    assert.ok(live(scene) >= 2, 'cut at the door from window.rooms[*].doorSprites alone');
});
