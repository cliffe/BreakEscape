// readPng(path): decode an 8-bit RGBA, non-interlaced PNG to { width, height, rgba } (the same decoder as sd2-door-assets.test.mjs).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export function readPng(path) {
    const buf = readFileSync(path);
    if (buf.subarray(1, 4).toString() !== 'PNG') throw new Error(`${path} is not a PNG`);
    let pos = 8; let width; let height; let colour; const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos); const type = buf.subarray(pos + 4, pos + 8).toString();
        const data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') {
            width = data.readUInt32BE(0); height = data.readUInt32BE(4); colour = data[9];
            if (data[8] !== 8 || data[12] !== 0) throw new Error(`${path}: 8-bit non-interlaced only`);
        }
        if (type === 'IDAT') idat.push(data);
        pos += 12 + len;
    }
    if (colour !== 6) throw new Error(`${path}: RGBA expected`);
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

/** The alpha channel of a decoded PNG as a flat array. */
export function alphaOf(img) {
    const a = new Uint8Array(img.width * img.height);
    for (let i = 0; i < a.length; i++) a[i] = img.rgba[i * 4 + 3];
    return a;
}
