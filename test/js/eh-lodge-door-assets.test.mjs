// Eldritch Hacker lodge oak N/S door sheet (slice A2a), built by tools/eh_art/make_lodge_door.py to the
// layout of the default sheet door_sheet_32.png: six 32x64 frames (0 shut, 1-3 swing, 4 open, 5 header only).
// Not registered in door-styles.js or game.js (slice E1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tiles = join(here, '../../public/break_escape/assets/tiles');

function readPng(path) {
    const buf = readFileSync(path);
    let pos = 8; let width; let height; const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos); const type = buf.subarray(pos + 4, pos + 8).toString();
        const data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); assert.equal(data[8], 8); assert.equal(data[9], 6); assert.equal(data[12], 0); }
        if (type === 'IDAT') idat.push(data);
        pos += 12 + len;
    }
    const raw = inflateSync(Buffer.concat(idat));
    const stride = width * 4; const out = Buffer.alloc(height * stride);
    for (let y = 0; y < height; y++) {
        const f = raw[y * (stride + 1)]; const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let x = 0; x < stride; x++) {
            const a = x >= 4 ? out[y * stride + x - 4] : 0; const b = y > 0 ? out[(y - 1) * stride + x] : 0;
            const c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0;
            let v = row[x];
            if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
            else if (f === 4) { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
            out[y * stride + x] = v & 255;
        }
    }
    return { width, height, rgba: out };
}

const oak = readPng(join(tiles, 'door_eh_lodge_ns.png'));
const dflt = readPng(join(tiles, 'door_sheet_32.png'));
const FW = 32; const FH = 64;
const a = (img, f, x, y) => img.rgba[(y * img.width + f * FW + x) * 4 + 3];
const rgb = (img, f, x, y) => { const i = (y * img.width + f * FW + x) * 4; return [...img.rgba.subarray(i, i + 3)]; };

test('the oak sheet is six 32x64 frames, the size of the default N/S sheet', () => {
    assert.equal(oak.width, 6 * FW); assert.equal(oak.height, FH);
    assert.deepEqual([oak.width, oak.height], [dflt.width, dflt.height]);
});

test('frame layout matches the default sheet: header rows, jambs, doorway, sill row', () => {
    for (let f = 0; f < 6; f++) for (let x = 0; x < FW; x++) {
        for (let y = 0; y < 12; y++) assert.equal(a(oak, f, x, y) > 0, a(dflt, f, x, y) > 0, `header f${f} ${x},${y}`);
    }
    for (const f of [0, 4]) for (let y = 12; y < FH; y++) for (let x = 0; x < FW; x++) {
        if (f === 4 || x < 4 || x > 28 || y < 14 || y > 62) assert.equal(a(oak, f, x, y) > 0, a(dflt, f, x, y) > 0, `f${f} ${x},${y}`);
    }
    for (let y = 12; y < FH; y++) for (let x = 0; x < FW; x++) assert.equal(a(oak, 5, x, y), 0);
    for (let f = 1; f < 5; f++) for (let x = 0; x < FW; x++) assert.ok(a(oak, f, x, 63) > 0);
});

test('the shut door fills the whole panel (cols 4-28, rows 14-62)', () => {
    for (let y = 14; y <= 62; y++) for (let x = 4; x <= 28; x++) assert.ok(a(oak, 0, x, y) > 0, `${x},${y}`);
});

test('swing frames narrow towards the hinge on the right: opaque panel columns 23, 18, 9, then none', () => {
    const widths = [];
    for (let f = 1; f < 5; f++) {
        let n = 0;
        for (let x = 4; x <= 28; x++) if (a(oak, f, x, 38) > 0) n++;
        widths.push(n);
    }
    assert.deepEqual(widths, [23, 18, 9, 0]);
});

test('open-frame columns are whole columns of the shut panel (cropped and shifted, never resampled)', () => {
    // frame f leaf column i is panel column (src + i) of frame 0 at the same row, except the dark outline pixels
    const cfg = [[1, 23, 1], [2, 18, 3], [3, 9, 8]];
    for (const [f, w, src] of cfg) {
        let same = 0; let total = 0;
        for (let i = 1; i < w; i++) for (let y = 24; y <= 52; y++) {
            total++;
            const p = rgb(oak, f, 29 - w + i, y); const q = rgb(oak, 0, 4 + src + i, y);
            if (p.join() === q.join()) same++;
        }
        assert.equal(same, total, `frame ${f}`);
    }
});

test('colours stay in the oak ramp of the shell wall tops plus two iron greys (no white header like the default)', () => {
    const seen = new Set();
    for (let f = 0; f < 6; f++) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (a(oak, f, x, y) > 0) seen.add(rgb(oak, f, x, y).join(','));
    assert.ok(seen.size <= 12, `${seen.size} colours`);
    for (const c of seen) assert.ok(c.split(',').map(Number).every((v) => v < 130), `${c} is not a bright/white colour`);
});
