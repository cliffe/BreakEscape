// SD2 sloped side-door assets (R4 slice S5): sheet sizes, the measured cut profile (lowest opaque row per
// column over all leaf frames and the square, in frame rows: 63 - x on the leaf, 43 on the square) and the
// square staying 8 wide by 32 high. The (b) top redraw (tools/eh_art/make_sd2_redraws.py --register) leaves the
// grey seam lines X+20, X+21, X+30 and X+31 empty and keeps the level block at X+22..29. tools/eh_art/make_sd2_door.py builds the PNGs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tiles = join(here, '../../public/break_escape/assets/tiles');

/** Decode an 8-bit RGBA, non-interlaced PNG: { width, height, rgba }. */
function readPng(path) {
    const buf = readFileSync(path);
    assert.equal(buf.subarray(1, 4).toString(), 'PNG');
    let pos = 8; let width; let height; let colour; const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos); const type = buf.subarray(pos + 4, pos + 8).toString();
        const data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colour = data[9]; assert.equal(data[8], 8); assert.equal(data[12], 0); }
        if (type === 'IDAT') idat.push(data);
        pos += 12 + len;
    }
    assert.equal(colour, 6, 'RGBA expected');
    const raw = inflateSync(Buffer.concat(idat));
    const bpp = 4; const stride = width * bpp; const out = Buffer.alloc(height * stride);
    for (let y = 0; y < height; y++) {
        const f = raw[y * (stride + 1)]; const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? out[y * stride + x - bpp] : 0;
            const b = y > 0 ? out[(y - 1) * stride + x] : 0;
            const c = x >= bpp && y > 0 ? out[(y - 1) * stride + x - bpp] : 0;
            let v = row[x];
            if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
            else if (f === 4) { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
            out[y * stride + x] = v & 255;
        }
    }
    return { width, height, rgba: out };
}

const leaf = readPng(join(tiles, 'door_sd2_leaf.png'));
const square = readPng(join(tiles, 'door_sd2_square.png'));
const FW = 32; const FH = 64;
const alphaAt = (img, x, y) => img.rgba[(y * img.width + x) * 4 + 3];
/** Opaque row range of column x inside frame f of an image (frames are FW wide). */
function colRange(img, f, x) {
    let lo = -1; let hi = -1;
    for (let y = 0; y < FH; y++) if (alphaAt(img, f * FW + x, y) > 0) { if (lo < 0) lo = y; hi = y; }
    return { lo, hi };
}

test('the leaf sheet is five 32x64 frames and the square is one 32x64 frame', () => {
    assert.equal(leaf.width, 5 * FW); assert.equal(leaf.height, FH);
    assert.equal(square.width, FW); assert.equal(square.height, FH);
});

test('cut profile: lowest opaque row is 63 - x on the leaf side, 43 on the square block (x 22-29) and empty on the seam columns', () => {
    for (let x = 0; x < 32; x++) {
        let low = colRange(square, 0, x).hi;
        for (let f = 0; f < 5; f++) low = Math.max(low, colRange(leaf, f, x).hi);
        const expected = x < 20 ? 63 - x : (x >= 22 && x <= 29 ? 43 : -1);
        assert.equal(low, expected, `column ${x}`);
    }
});

test('effective wall-cut clear: rows down to the bottom slope (art top + 64 - x) on the leaf side, nothing at x 20-31 (cutKeepCols: the cap stripe stays) except the square block', async () => {
    const ds = await import(join(here, '../../public/break_escape/js/systems/door-styles.js'));
    const profile = [];
    for (let x = 0; x < 32; x++) {
        let low = colRange(square, 0, x).hi;
        for (let f = 0; f < 5; f++) low = Math.max(low, colRange(leaf, f, x).hi);
        profile.push(low);
    }
    const side = ds.DOOR_STYLES.sd2.side;
    const T = ds.SD2_CUT_ART_TOP, sq = ds.SD2_SQUARE_BLOCK;
    const rects = ds.wallCutClearRects(profile, ds.SD2_CUT_ROWS, side.cutClearCols, T, side.cutKeepCols, sq);
    for (let x = 0; x < 32; x++) {
        if (x < 20) assert.deepEqual(rects[x], [x, 0, 1, T + 64 - x], `column ${x}`);
        else if (x >= sq.x0 && x <= sq.x1) assert.deepEqual(rects[x], [x, T + sq.y0, 1, sq.y1 - sq.y0 + 1], `column ${x}: the square block`);
        else assert.deepEqual(rects[x], [x, 0, 1, 0], `column ${x}: nothing cleared`);
    }
    // the square block constant is the square's real opaque block
    for (let x = sq.x0; x <= sq.x1; x++) assert.deepEqual(colRange(square, 0, x), { lo: sq.y0, hi: sq.y1 }, `column ${x}`);
});

test('square is 8 wide (x 22-29) and 32 rows high including its frame, level at rows 12-43; the seam columns stay empty', () => {
    for (let x = 0; x < 32; x++) {
        const r = colRange(square, 0, x);
        if (x < 22 || x > 29) assert.equal(r.hi, -1, `no square pixels at x ${x}`);
        else assert.deepEqual(r, { lo: 12, hi: 43 }, `column ${x}`);
    }
});

test('leaf top edge is 32 - x and every frame keeps the same leaf outline for x 0-19', () => {
    for (let x = 0; x < 20; x++) {
        for (let f = 0; f < 5; f++) assert.deepEqual(colRange(leaf, f, x), { lo: 32 - x, hi: 63 - x }, `frame ${f} column ${x}`);
    }
});

test('the shut frame holds the whole door; swing and open frames hold the leaf side only', () => {
    for (let x = 20; x < 32; x++) {
        const door = x >= 22 && x <= 29;
        if (door) assert.deepEqual(colRange(leaf, 0, x), { lo: 12, hi: 43 }); else assert.equal(colRange(leaf, 0, x).hi, -1, `seam column ${x}`);
        for (let f = 1; f < 5; f++) assert.equal(colRange(leaf, f, x).hi, -1, `frame ${f} column ${x}`);
    }
});

test('the open frame is a dark hole plus a 3 px leaf edge against the square', () => {
    const px = (x, y) => { const i = (y * leaf.width + 4 * FW + x) * 4; return leaf.rgba.subarray(i, i + 3); };
    const mid = 40; // inside the leaf at x = 10 (rows 22-53)
    assert.ok(px(10, mid).every((v) => v < 12), 'hole is near black');
    const edge = px(18, 28); // x 17-19 is the lit edge (rows 14-45 at x = 18)
    assert.ok(edge.some((v) => v > 40), 'edge is lit oak');
});

test('wedge pick (c): open-frame hole is 30% black (see-through) inside a 1 px opaque near-black edge line', () => {
    const at = (img, f, x, y) => { const i = (y * img.width + f * FW + x) * 4; return Array.from(img.rgba.subarray(i, i + 4)); };
    const TINT = [0, 0, 0, 77]; const EDGE = [6, 4, 3, 255];
    const same = (a, b) => a.every((v, k) => v === b[k]);
    const isHole = (p) => same(p, TINT) || same(p, EDGE);
    const STEP = [[210, 180, 140, 255], [182, 146, 108, 255], [158, 124, 90, 255], [222, 196, 158, 255]]; // OAK in add_sd2_doorstep.py
    const isStep = (p) => STEP.some((c) => same(p, c));
    assert.deepEqual(at(leaf, 4, 10, 40), TINT, 'frame 4 hole centre is the 30% tint');
    for (let f = 1; f < 5; f++) {
        let tint = 0;
        for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
            const p = at(leaf, f, x, y);
            if (!same(p, TINT)) continue;
            tint++;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = x + dx, ny = y + dy;
                // frame 4 also carries the C6 doorstep and jamb edge (tools/eh_art/add_sd2_doorstep.py) inside the ring
                const inside = nx >= 0 && nx < FW && ny >= 0 && ny < FH && (isHole(at(leaf, f, nx, ny)) || (f === 4 && isStep(at(leaf, f, nx, ny))));
                assert.ok(inside, `frame ${f} tint pixel ${x},${y} touches the outside: needs an edge pixel there`);
            }
        }
        assert.ok(tint > 0, `frame ${f} has a see-through hole`);
    }
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) assert.ok(!same(at(leaf, 0, x, y), TINT), 'the shut frame has no see-through pixel');
    const lleaf = readPng(join(tiles, 'door_sd2_leaf_light.png'));
    assert.deepEqual(at(lleaf, 4, 10, 40), TINT, 'the light twin carries the same tint');
});

test('the light variants carry the same (b) top clip as the oak sheets, frame by frame', () => {
    const lleaf = readPng(join(tiles, 'door_sd2_leaf_light.png'));
    const lsq = readPng(join(tiles, 'door_sd2_square_light.png'));
    for (let f = 0; f < 5; f++) for (let x = 0; x < 32; x++) assert.deepEqual(colRange(lleaf, f, x), colRange(leaf, f, x), `leaf frame ${f} column ${x}`);
    for (let x = 0; x < 32; x++) assert.deepEqual(colRange(lsq, 0, x), colRange(square, 0, x), `square column ${x}`);
});
