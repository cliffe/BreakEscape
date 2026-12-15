// Eldritch Hacker lodge shared kit (slice A2a): flame sheets built by tools/eh_art/make_flame4.py.
// Every frame holds the same pixels moved by whole pixels, so the mean luma is equal (flash guard), the
// frames differ, the loop is 4 fps (1 Hz), and the static sprites are native-size whole-pixel art.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROP_ANIMATIONS, DEFAULT_FPS, FPS_RANGE } from '../../public/break_escape/js/systems/prop-animations.js';

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, '../../public/break_escape/assets');
const LODGE = ['spooky-candles-eh_lodge_stand', 'spooky-candles-eh_lodge_cluster', 'spooky-candles-eh_lodge_candelabra', 'torch-eh_lodge_wall', 'torch-eh_lodge_wall_short', 'eh_lodge_storm_lantern'];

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

const frameOf = (img, fw, f) => {
    const px = [];
    for (let y = 0; y < img.height; y++) for (let x = 0; x < fw; x++) {
        const i = (y * img.width + f * fw + x) * 4; px.push(img.rgba.subarray(i, i + 4));
    }
    return px;
};
const luma = (p) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];

test('the lodge flame sheets are catalogued at 4 fps and cycle at most 3 times a second', () => {
    for (const k of LODGE) {
        const e = PROP_ANIMATIONS[k];
        assert.ok(e, k);
        assert.equal(e.fps, DEFAULT_FPS); assert.equal(e.fps, 4);
        assert.ok(e.fps / e.frames <= 1.0001, 'a 4 fps, 4 frame loop is 1 Hz');
        assert.ok(FPS_RANGE[1] / e.frames <= 3);
    }
});

test('equal flame luma: every frame holds the same opaque pixels, so the mean luma is identical', () => {
    for (const k of LODGE) {
        const e = PROP_ANIMATIONS[k];
        const sheet = readPng(join(assets, e.sheet));
        assert.equal(sheet.width, e.frameWidth * 4); assert.equal(sheet.height, e.frameHeight);
        const sums = []; const counts = []; const multisets = [];
        for (let f = 0; f < 4; f++) {
            let s = 0; let n = 0; const ms = [];
            for (const p of frameOf(sheet, e.frameWidth, f)) if (p[3] > 0) { s += luma(p); n++; ms.push(p.join(',')); }
            sums.push(s); counts.push(n); multisets.push(ms.sort().join('|'));
        }
        assert.ok(counts.every((c) => c === counts[0]), `${k}: opaque pixel count per frame ${counts}`);
        const means = sums.map((s, i) => s / counts[i]);
        assert.ok(Math.max(...means) - Math.min(...means) < 0.01, `${k}: mean luma spread over ${means}`);
        assert.ok(multisets.every((m) => m === multisets[0]), `${k}: frames are built by moving pixels only`);
    }
});

test('frames differ from frame 0 (it animates), and frame 0 is the static sprite', () => {
    for (const k of LODGE) {
        const e = PROP_ANIMATIONS[k];
        const sheet = readPng(join(assets, e.sheet)); const stat = readPng(join(assets, `objects/${k}.png`));
        assert.equal(stat.width, e.frameWidth); assert.equal(stat.height, e.frameHeight);
        const f0 = frameOf(sheet, e.frameWidth, 0).map((p) => p.join(',')).join('|');
        assert.equal(f0, frameOf(stat, e.frameWidth, 0).map((p) => p.join(',')).join('|'), `${k}: frame 0 = static`);
        let changed = 0;
        for (let f = 1; f < 4; f++) if (frameOf(sheet, e.frameWidth, f).map((p) => p.join(',')).join('|') !== f0) changed++;
        assert.ok(changed >= 2, `${k}: frames 1-3 that differ from frame 0: ${changed}`);
    }
});

test('the static lodge props exist at native size; the iron pole lantern is 40 px tall and static', () => {
    const lantern = readPng(join(assets, 'objects/eh_lodge_iron_pole_lantern.png'));
    assert.deepEqual([lantern.width, lantern.height], [11, 40]);
    assert.ok(!Object.hasOwn(PROP_ANIMATIONS, 'eh_lodge_iron_pole_lantern'));
    const stand = readPng(join(assets, 'objects/spooky-candles-eh_lodge_stand.png'));
    assert.ok(stand.width <= 32 && stand.height <= 48, 'about one tile');
});

test('texture keys never contain lamp or post (lighting.js adds an emitter to any key with lamp)', () => {
    for (const k of [...LODGE, 'eh_lodge_iron_pole_lantern']) assert.ok(!/lamp|post/i.test(k), k);
});
