// Wall-top patterns (systems/wall-top-patterns.js). Run with: node test/js/wall-top-patterns.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { decodePng } from './helpers/png-decode.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = readFileSync(join(js, 'systems/wall-top-patterns.js'), 'utf8');
const { MATERIALS, isBuilt, detectBand, inBand, paletteFor, paintBand } =
    await import('../../public/break_escape/js/systems/wall-top-patterns.js');

// Synthetic sheet shaped like the lodge ones: grey lines, an 8 px white ring (offset 2 outer, differing
// grey lines per side), noisy teal interior. `lift` brightens the wall and lines (a light wall).
const W = 200, H = 120;
function makeSheet(lift = 0) {
    const d = new Uint8ClampedArray(W * H * 4);
    const set = (x, y, c) => { const i = (y * W + x) * 4; d[i] = c[0] + lift; d[i + 1] = c[1] + lift; d[i + 2] = c[2] + lift; d[i + 3] = 255; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, [95 + ((x * 7 + y * 3) % 9), 118 + ((x + y) % 5), 117]);
    const band = { x0: 2, y0: 2, x1: W - 3, y1: H - 3, top: 8, right: 8, bottom: 8, left: 8 };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (x < 2 || y < 2 || x > W - 3 || y > H - 3) set(x, y, [84, 82, 85]);
        else if (inBand(band, x, y)) { const i = (y * W + x) * 4; const c = (x + y) % 2 ? [252, 251, 251] : [253, 252, 253]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
    }
    for (let x = 10; x <= W - 11; x++) { set(x, 10, [83, 80, 82]); set(x, H - 11, [78, 77, 78]); }
    for (let y = 10; y <= H - 11; y++) { set(10, y, [78, 77, 78]); set(W - 11, y, [83, 80, 82]); }
    return d;
}
const sheet = makeSheet();
const key = (d, i) => `${d[i]},${d[i + 1]},${d[i + 2]},${d[i + 3]}`;
const WALL = [95, 118, 117];
const fill = (d, x0, y0, x1, y1, c, a = 255) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; }
};
const isNearWhite = (d, i) => d[i + 3] === 255 && Math.min(d[i], d[i + 1], d[i + 2]) >= 240;
const lum = c => c[0] + c[1] + c[2];

test('no Phaser or other import at top level, so node can load it', () => {
    assert.equal((src.match(/^\s*import\s/gm) || []).length, 0);
});

test('detectBand finds 8 px on every side and the outer rectangle', () => {
    assert.deepEqual(detectBand(sheet, W, H), { x0: 2, y0: 2, x1: W - 3, y1: H - 3, top: 8, right: 8, bottom: 8, left: 8 });
});

test('detectBand finds the band per side when thickness differs', () => {
    const d = new Uint8ClampedArray(sheet);
    // widen the left side by 2 px of white and drop the grey line there
    for (let y = 10; y < H - 10; y++) for (let x = 10; x < 12; x++) { const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 253; }
    const b = detectBand(d, W, H);
    assert.equal(b.left, 10);
    assert.equal(b.top, 8);
});

test('detectBand returns null with no white ring, and paintBand then paints nothing (null)', () => {
    const flat = new Uint8ClampedArray(W * H * 4).fill(90);
    assert.equal(detectBand(flat, W, H), null);
    assert.equal(paintBand(flat, W, H, 'stone'), null);
});

test('detectBand: an open bottom still gives the other three sides, edge on the sheet edge', () => {
    const d = new Uint8ClampedArray(sheet);
    fill(d, 0, H - 10, W - 1, H - 1, WALL);
    assert.deepEqual(detectBand(d, W, H), { x0: 2, y0: 2, x1: W - 3, y1: H - 1, top: 8, right: 8, bottom: 0, left: 8 });
});

test('detectBand: an open left still gives the other three sides', () => {
    const d = new Uint8ClampedArray(sheet);
    fill(d, 0, 0, 9, H - 1, WALL);
    assert.deepEqual(detectBand(d, W, H), { x0: 0, y0: 2, x1: W - 3, y1: H - 3, top: 8, right: 8, bottom: 8, left: 0 });
});

test('detectBand: a white run at one scan position only is not a side', () => {
    const flat = new Uint8ClampedArray(W * H * 4);
    fill(flat, 0, 0, W - 1, H - 1, WALL);
    fill(flat, Math.floor(W * 0.5), 2, Math.floor(W * 0.5), 9, [253, 253, 253]);
    assert.equal(detectBand(flat, W, H), null);
});

test('detectBand: two of five scans agreeing is not enough', () => {
    const d = new Uint8ClampedArray(sheet);
    fill(d, 0, 0, Math.floor(W * 0.6), 9, WALL); // scans at 0.2, 0.35, 0.5 see no band; 0.65 and 0.8 do
    assert.equal(detectBand(d, W, H).top, 0);
});

test('detectBand: runs of 1 to 3 px and over 16 px are not a side; 4 and 16 are', () => {
    const withTop = (run) => {
        const d = new Uint8ClampedArray(W * H * 4);
        fill(d, 0, 0, W - 1, H - 1, WALL);
        fill(d, 0, 2, W - 1, 2 + run - 1, [253, 253, 253]);
        return detectBand(d, W, H);
    };
    for (const r of [1, 2, 3, 17, 30]) assert.equal(withTop(r), null, `run ${r}`);
    for (const r of [4, 16]) assert.equal(withTop(r).top, r, `run ${r}`);
});

test('detectBand: a side that is mostly not white is dropped', () => {
    const d = new Uint8ClampedArray(sheet);
    fill(d, 40, 2, 150, 9, [30, 30, 30]); // 111 of 160 columns dark, but the scans at 0.35 to 0.65 hit it
    assert.equal(detectBand(d, W, H).top, 0);
});

test('stone is deterministic, and a different seed gives a different result', () => {
    const a = paintBand(sheet, W, H, 'stone', { seed: 1 });
    const b = paintBand(sheet, W, H, 'stone', { seed: 1 });
    const c = paintBand(sheet, W, H, 'stone', { seed: 2 });
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
});

test('a numeric string seed gives the same output as the number', () => {
    assert.deepEqual(paintBand(sheet, W, H, 'stone', { seed: '7' }), paintBand(sheet, W, H, 'stone', { seed: 7 }));
});

test('stone does not modify its input', () => {
    const before = new Uint8ClampedArray(sheet);
    paintBand(sheet, W, H, 'stone');
    assert.deepEqual(sheet, before);
});

test('stone changes every near-white opaque band pixel and nothing else (byte-identical)', () => {
    const band = detectBand(sheet, W, H);
    const out = paintBand(sheet, W, H, 'stone');
    let inside = 0, changedInside = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (inBand(band, x, y) && isNearWhite(sheet, i)) {
            inside++;
            if (key(out, i) !== key(sheet, i)) changedInside++;
            assert.equal(out[i + 3], 255, `opaque at ${x},${y}`);
        } else {
            assert.equal(key(out, i), key(sheet, i), `unchanged at ${x},${y}`);
        }
    }
    assert.equal(inside, (W - 4) * (H - 4) - (W - 4 - 16) * (H - 4 - 16));
    assert.equal(changedInside, inside);
});

test('a door gap cut into the band (dark pixels) comes out unchanged, the rest of the band is painted', () => {
    const d = new Uint8ClampedArray(sheet);
    fill(d, 90, 2, 113, 9, [30, 30, 30]);
    const out = paintBand(d, W, H, 'stone');
    for (let y = 2; y <= 9; y++) for (let x = 90; x <= 113; x++) assert.equal(key(out, (y * W + x) * 4), '30,30,30,255', `gap ${x},${y}`);
    assert.notEqual(key(out, (5 * W + 60) * 4), key(d, (5 * W + 60) * 4));
    for (let i = 0; i < d.length; i += 4) assert.ok(!isNearWhite(out, i), 'no white left');
});

test('transparent pixels in the band are never written', () => {
    const d = new Uint8ClampedArray(sheet);
    fill(d, 20, 0, 35, 9, [0, 0, 0], 0);
    const out = paintBand(d, W, H, 'stone');
    assert.ok(out);
    for (let y = 0; y <= 9; y++) for (let x = 20; x <= 35; x++) assert.equal(key(out, (y * W + x) * 4), '0,0,0,0', `hole ${x},${y}`);
});

test('a stretch one pixel thicker leaves no white sliver', () => {
    const d = new Uint8ClampedArray(sheet);
    fill(d, 50, 10, 65, 10, [253, 253, 253]); // 9 px thick there (between scan positions 40 and 70)
    fill(d, 50, 1, 65, 1, [253, 253, 253]);   // and one px out on the outside
    const out = paintBand(d, W, H, 'stone');
    for (let x = 50; x <= 65; x++) for (const y of [1, 10]) assert.ok(!isNearWhite(out, (y * W + x) * 4), `sliver ${x},${y}`);
    assert.equal(key(out, (10 * W + 66) * 4), key(d, (10 * W + 66) * 4)); // neighbours outside the stretch untouched
});

test('stone uses only palette colours, hard edges, 3 to 4 tones', () => {
    const band = detectBand(sheet, W, H);
    const pal = paletteFor('stone', sheet, W, H, band);
    const allowed = new Set(Object.values(pal).map(c => c.join(',') + ',255'));
    assert.ok(allowed.size >= 3 && allowed.size <= 4, `${allowed.size} tones`);
    const out = paintBand(sheet, W, H, 'stone');
    const seen = new Set();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!inBand(band, x, y)) continue;
        const k = key(out, (y * W + x) * 4);
        seen.add(k);
        assert.ok(allowed.has(k), `colour ${k} at ${x},${y} is not in the palette`);
    }
    assert.ok(seen.size >= 3, 'uses at least 3 tones');
});

test('the palette sits with the sheet: block tones are lighter than the grey lines, mortar darker', () => {
    const pal = paletteFor('stone', sheet, W, H, detectBand(sheet, W, H));
    assert.ok(lum(pal.mortar) < lum([78, 77, 78]));
    assert.ok(lum(pal.a) > lum([84, 82, 85]));
});

test('palette: four distinct tones with a brightness gap, and none near-white, on dark, normal and light walls', () => {
    for (const lift of [-80, 0, 90, 120]) {
        const d = makeSheet(lift);
        const pal = paletteFor('stone', d, W, H, detectBand(d, W, H));
        const t = [pal.mortar, pal.b, pal.a, pal.light];
        for (let i = 1; i < 4; i++) assert.ok(lum(t[i]) - lum(t[i - 1]) >= 12, `lift ${lift}: tone ${i} gap ${lum(t[i]) - lum(t[i - 1])}`);
        assert.ok(Math.min(...pal.light) < 240 && Math.max(...pal.light) <= 235, `lift ${lift}: light ${pal.light}`);
        const out = paintBand(d, W, H, 'stone');
        const band = detectBand(d, W, H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inBand(band, x, y)) assert.ok(!isNearWhite(out, (y * W + x) * 4), `lift ${lift}: white left at ${x},${y}`);
    }
});

test('the palette ignores transparent and white samples', () => {
    const d = new Uint8ClampedArray(sheet);
    fill(d, 96, 0, 104, 1, [0, 0, 0], 0); // transparent where the outer grey line is sampled
    const a = paletteFor('stone', sheet, W, H, detectBand(sheet, W, H));
    const b = paletteFor('stone', d, W, H, detectBand(d, W, H));
    assert.deepEqual(b, a);
});

test('isBuilt: stone, oak, plank; stubs and unknown materials leave the sheet alone (null), without throwing', () => {
    const built = ['stone', 'oak', 'plank'];
    for (const m of built) assert.equal(isBuilt(m), true, m);
    for (const m of MATERIALS.filter(m => !built.includes(m))) {
        assert.equal(isBuilt(m), false, m);
        assert.equal(paintBand(sheet, W, H, m), null, m);
        assert.equal(paletteFor(m, sheet, W, H, detectBand(sheet, W, H)), null, m);
    }
    assert.equal(isBuilt('glass'), false);
    assert.equal(paintBand(sheet, W, H, 'glass'), null);
});

// ---- Wood (oak, plank) ----

for (const m of ['oak', 'plank']) {
    test(`${m}: deterministic, seed changes it, input untouched`, () => {
        const before = new Uint8ClampedArray(sheet);
        const a = paintBand(sheet, W, H, m, { seed: 3 });
        assert.deepEqual(a, paintBand(sheet, W, H, m, { seed: 3 }));
        assert.notDeepEqual(a, paintBand(sheet, W, H, m, { seed: 4 }));
        assert.deepEqual(sheet, before);
    });

    test(`${m}: every near-white band pixel painted from the palette only, nothing else changes`, () => {
        const band = detectBand(sheet, W, H);
        const pal = paletteFor(m, sheet, W, H, band);
        const allowed = new Set(Object.values(pal).map(c => c.join(',') + ',255'));
        assert.equal(allowed.size, 5, 'five wood tones');
        for (const c of Object.values(pal)) assert.ok(Math.min(...c) < 240, `${m} tone ${c} is not near-white`);
        const out = paintBand(sheet, W, H, m, { seed: 9 });
        const seen = new Set();
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            if (inBand(band, x, y)) { const k = key(out, i); assert.ok(allowed.has(k), `${k} at ${x},${y}`); seen.add(k); }
            else assert.equal(key(out, i), key(sheet, i), `unchanged at ${x},${y}`);
        }
        assert.ok(seen.size >= 4, `${m} uses ${seen.size} tones`);
    });

    test(`${m}: a door gap and transparent pixels in the band stay as they were`, () => {
        const d = new Uint8ClampedArray(sheet);
        fill(d, 90, 2, 113, 9, [30, 30, 30]);
        fill(d, 20, 0, 35, 9, [0, 0, 0], 0);
        const out = paintBand(d, W, H, m);
        for (let y = 2; y <= 9; y++) for (let x = 90; x <= 113; x++) assert.equal(key(out, (y * W + x) * 4), '30,30,30,255');
        for (let y = 0; y <= 9; y++) for (let x = 20; x <= 35; x++) assert.equal(key(out, (y * W + x) * 4), '0,0,0,0');
    });

    test(`${m}: the palette multiplies cleanly (a passed palette is used as given)`, () => {
        const band = detectBand(sheet, W, H);
        const pal = paletteFor(m, sheet, W, H, band);
        const half = Object.fromEntries(Object.entries(pal).map(([k, c]) => [k, c.map(v => v >> 1)]));
        const out = paintBand(sheet, W, H, m, { palette: half, seed: 1 });
        const allowed = new Set(Object.values(half).map(c => c.join(',') + ',255'));
        assert.ok(allowed.has(key(out, (5 * W + 60) * 4)));
        assert.notDeepEqual(paletteFor(m, sheet, W, H, band), half, 'paletteFor returns a fresh copy');
    });
}

// ---- Real sheets ----

const roomsDir = join(here, '../../public/break_escape/assets/tiles/rooms');
const load = (name) => decodePng(join(roomsDir, name + '.png'));

// Paints a real sheet and counts what changed.
function measure(name, material = 'stone') {
    const { width: w, height: h, data } = load(name);
    const band = detectBand(data, w, h);
    const out = paintBand(data, w, h, material);
    const r = { w, h, data, band, out, changed: 0, transparentTouched: 0, changedOutsideBand: 0, changedNotWhite: 0, whiteInPainted: 0, whiteElsewhere: 0 };
    if (!out) return r;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const diff = key(out, i) !== key(data, i);
        if (diff) {
            r.changed++;
            if (data[i + 3] !== 255) r.transparentTouched++;
            if (!inBand(band, x, y)) r.changedOutsideBand++;
            if (!isNearWhite(data, i)) r.changedNotWhite++;
        }
        if (isNearWhite(out, i)) { if (inBand(band, x, y)) r.whiteInPainted++; else r.whiteElsewhere++; }
    }
    return r;
}

test('real sheet room_eh_lodge_undercroft: the full ring is painted and only the band changes', () => {
    const r = measure('room_eh_lodge_undercroft');
    assert.deepEqual(r.band, { x0: 2, y0: 2, x1: r.w - 3, y1: r.h - 3, top: 8, right: 8, bottom: 8, left: 8 });
    assert.equal(r.changed, 15488);
    assert.equal(r.transparentTouched, 0);
    assert.equal(r.changedOutsideBand, 0);
    assert.equal(r.whiteInPainted, 0);
});

test('real sheet room_eh_lodge_quay: no transparent pixel changes, the stepped top is skipped, the other sides are painted', () => {
    const r = measure('room_eh_lodge_quay');
    assert.equal(r.band.top, 0);
    assert.deepEqual([r.band.right, r.band.bottom, r.band.left], [8, 8, 8]);
    assert.equal(r.transparentTouched, 0);
    assert.equal(r.changedNotWhite, 0);
    assert.equal(r.changed, 9776);
    assert.equal(r.changedOutsideBand, 0);
    assert.equal(r.whiteInPainted, 0);
});

test('real sheet room_eh_lodge_porch: open bottom, the other three sides painted', () => {
    const r = measure('room_eh_lodge_porch');
    assert.deepEqual([r.band.top, r.band.right, r.band.bottom, r.band.left], [8, 8, 0, 8]);
    assert.equal(r.changed, 7328);
    assert.equal(r.transparentTouched, 0);
    assert.equal(r.whiteInPainted, 0);
});

test('real sheet room_lodge_undercroft_e: open left, the other three sides painted', () => {
    const r = measure('room_lodge_undercroft_e');
    assert.deepEqual([r.band.top, r.band.right, r.band.bottom, r.band.left], [8, 8, 8, 0]);
    assert.equal(r.changed, 7488);
    assert.equal(r.transparentTouched, 0);
    assert.equal(r.whiteInPainted, 0);
});

test('every lodge room sheet: transparent pixels untouched, only near-white pixels change, no white inside a painted side', () => {
    const names = readdirSync(roomsDir).filter(f => /^room_(eh_)?lodge_.*\.png$/.test(f)).map(f => f.replace(/\.png$/, ''));
    assert.ok(names.length >= 25, `${names.length} sheets`);
    for (const m of ['stone', 'oak', 'plank']) for (const n of names) {
        const r = measure(n, m);
        assert.ok(r.out, `${m} ${n}: something is painted`);
        assert.equal(r.transparentTouched, 0, `${m} ${n}: transparent touched`);
        assert.equal(r.changedNotWhite, 0, `${m} ${n}: non-white changed`);
        assert.equal(r.changedOutsideBand, 0, `${m} ${n}: changed outside the band`);
        assert.equal(r.whiteInPainted, 0, `${m} ${n}: white left in a painted side`);
    }
});

test('real sheet room_eh_lodge_undercroft: oak and plank change the same pixels as stone', () => {
    const s = measure('room_eh_lodge_undercroft');
    for (const m of ['oak', 'plank']) assert.equal(measure('room_eh_lodge_undercroft', m).changed, s.changed, m);
});
