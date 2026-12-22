// Test-only PNG decoder: 8-bit RGBA or RGB, non-interlaced, all five filter types. Returns
// { width, height, data: Uint8ClampedArray } as RGBA. Anything else throws.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export function decodePng(path) {
    const buf = readFileSync(path);
    if (buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(4) !== 0x0d0a1a0a) throw new Error(`${path}: not a PNG`);
    let pos = 8, width = 0, height = 0, channels = 0;
    const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos), type = buf.toString('latin1', pos + 4, pos + 8);
        const body = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') {
            width = body.readUInt32BE(0); height = body.readUInt32BE(4);
            const depth = body[8], colour = body[9], interlace = body[12];
            if (depth !== 8 || interlace !== 0 || (colour !== 6 && colour !== 2)) {
                throw new Error(`${path}: only 8-bit RGBA/RGB non-interlaced (depth ${depth}, colour ${colour}, interlace ${interlace})`);
            }
            channels = colour === 6 ? 4 : 3;
        } else if (type === 'IDAT') idat.push(body);
        else if (type === 'IEND') break;
        pos += 12 + len;
    }
    const raw = inflateSync(Buffer.concat(idat));
    const stride = width * channels, bpp = channels;
    const cur = new Uint8Array(stride), prev = new Uint8Array(stride);
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        const ft = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let i = 0; i < stride; i++) {
            const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
            let v = line[i];
            if (ft === 1) v += a;
            else if (ft === 2) v += b;
            else if (ft === 3) v += (a + b) >> 1;
            else if (ft === 4) {
                const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
                v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
            } else if (ft !== 0) throw new Error(`${path}: bad filter ${ft}`);
            cur[i] = v & 255;
        }
        for (let x = 0; x < width; x++) {
            const o = (y * width + x) * 4;
            data[o] = cur[x * channels]; data[o + 1] = cur[x * channels + 1]; data[o + 2] = cur[x * channels + 2];
            data[o + 3] = channels === 4 ? cur[x * channels + 3] : 255;
        }
        prev.set(cur);
    }
    return { width, height, data };
}
