// Wall-top patterns (systems/wall-top-patterns.js). Run with: node test/js/wall-top-patterns.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = readFileSync(join(js, 'systems/wall-top-patterns.js'), 'utf8');
const { MATERIALS, detectBand, inBand, paletteFor, paintBand } =
    await import('../../public/break_escape/js/systems/wall-top-patterns.js');

// Synthetic sheet shaped like the lodge ones: grey lines, an 8 px white ring (offset 2 outer, differing
// grey lines per side), noisy teal interior.
const W = 200, H = 120;
function makeSheet() {
    const d = new Uint8ClampedArray(W * H * 4);
    const set = (x, y, c) => { const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, [95 + ((x * 7 + y * 3) % 9), 118 + ((x + y) % 5), 117]);
    const band = { x0: 2, y0: 2, x1: W - 3, y1: H - 3, top: 8, right: 8, bottom: 8, left: 8 };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (x < 2 || y < 2 || x > W - 3 || y > H - 3) set(x, y, [84, 82, 85]);
        else if (inBand(band, x, y)) set(x, y, (x + y) % 2 ? [252, 251, 251] : [253, 252, 253]);
    }
    for (let x = 10; x <= W - 11; x++) { set(x, 10, [83, 80, 82]); set(x, H - 11, [78, 77, 78]); }
    for (let y = 10; y <= H - 11; y++) { set(10, y, [78, 77, 78]); set(W - 11, y, [83, 80, 82]); }
    return d;
}
const sheet = makeSheet();
const key = (d, i) => `${d[i]},${d[i + 1]},${d[i + 2]}`;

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

test('detectBand returns null with no white ring, and paintBand then changes nothing', () => {
    const flat = new Uint8ClampedArray(W * H * 4).fill(90);
    assert.equal(detectBand(flat, W, H), null);
    assert.deepEqual(paintBand(flat, W, H, 'stone'), flat);
});

test('stone is deterministic, and a different seed gives a different result', () => {
    const a = paintBand(sheet, W, H, 'stone', { seed: 1 });
    const b = paintBand(sheet, W, H, 'stone', { seed: 1 });
    const c = paintBand(sheet, W, H, 'stone', { seed: 2 });
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
});

test('stone does not modify its input', () => {
    const before = new Uint8ClampedArray(sheet);
    paintBand(sheet, W, H, 'stone');
    assert.deepEqual(sheet, before);
});

test('stone changes every band pixel and no pixel outside it (byte-identical)', () => {
    const band = detectBand(sheet, W, H);
    const out = paintBand(sheet, W, H, 'stone');
    let inside = 0, changedInside = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (inBand(band, x, y)) {
            inside++;
            if (key(out, i) !== key(sheet, i)) changedInside++;
            assert.equal(out[i + 3], 255, `opaque at ${x},${y}`);
        } else {
            assert.equal(out[i] + ',' + out[i + 1] + ',' + out[i + 2] + ',' + out[i + 3],
                sheet[i] + ',' + sheet[i + 1] + ',' + sheet[i + 2] + ',' + sheet[i + 3], `outside ${x},${y}`);
        }
    }
    assert.equal(inside, (W - 4) * (H - 4) - (W - 4 - 16) * (H - 4 - 16));
    assert.equal(changedInside, inside);
});

test('stone uses only palette colours, hard edges, 3 to 4 tones', () => {
    const band = detectBand(sheet, W, H);
    const pal = paletteFor('stone', sheet, W, H, band);
    const allowed = new Set(Object.values(pal).map(c => c.join(',')));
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
    const lum = c => c[0] + c[1] + c[2];
    assert.ok(lum(pal.mortar) < lum([78, 77, 78]));
    assert.ok(lum(pal.a) > lum([84, 82, 85]));
});

test('the other six materials are stubs that throw a TODO, unknown ones throw', () => {
    for (const m of MATERIALS.filter(m => m !== 'stone')) {
        assert.throws(() => paintBand(sheet, W, H, m), /TODO/, m);
    }
    assert.throws(() => paintBand(sheet, W, H, 'glass'), /unknown material/);
});
