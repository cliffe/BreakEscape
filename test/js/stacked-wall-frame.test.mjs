// Wall frame on the stacked sloped sheet (STACKFRAME diagnosis): the shared wall column and the two outer side
// walls of room_eh_sloped_shell.png carry the same frame as an ordinary wall: a 2 px grey outline, an 8 px white
// cap and a 2 px grey outline, 12 px in all, on the outer edge of the column. An earlier build pasted a
// frameless crop over both columns (tools/eh_art/make_sloped_rooms.py), which left a wall with no cap.
// The sheet is 352 wide: col 0 is the west wall, col 10 the east wall (the east room owns that column, but the west room paints on top, so col 10 is what shows).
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

const shell = readPng(join(tiles, 'rooms/room_eh_sloped_shell.png'));
const px = (img, x, y) => { const i = (y * img.width + x) * 4; return [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2], img.rgba[i + 3]]; };
const isWhite = (p) => p[0] === 0xfc && p[1] === 0xfc && p[2] === 0xfc && p[3] === 255;
const isGrey = (p) => p[3] === 255 && Math.abs(p[0] - p[1]) <= 3 && Math.abs(p[1] - p[2]) <= 3 && p[0] >= 0x4f && p[0] <= 0x55;

test('sloped shell sheet is 11 tiles wide', () => {
    assert.equal(shell.width, 352);
    assert.equal(shell.height, 320);
});

test('west wall column (col 0) has the white cap and grey outlines on its outer edge', () => {
    for (let y = 12; y < 308; y++) {
        assert.ok(isGrey(px(shell, 0, y)) && isGrey(px(shell, 1, y)), `outer outline at row ${y}`);
        for (let x = 2; x < 10; x++) assert.ok(isWhite(px(shell, x, y)), `cap at ${x},${y}`);
        assert.ok(isGrey(px(shell, 10, y)) && isGrey(px(shell, 11, y)), `inner outline at row ${y}`);
    }
});

test('east wall column (col 10, shared with the east room) has the cap on its outer edge', () => {
    for (let y = 12; y < 308; y++) {
        assert.ok(isGrey(px(shell, 340, y)) && isGrey(px(shell, 341, y)), `inner outline at row ${y}`);
        for (let x = 342; x < 350; x++) assert.ok(isWhite(px(shell, x, y)), `cap at ${x},${y}`);
        assert.ok(isGrey(px(shell, 350, y)) && isGrey(px(shell, 351, y)), `outer outline at row ${y}`);
    }
});

test('the top and bottom caps run the full width and meet the side caps', () => {
    for (const y0 of [0, 308]) {
        for (let x = 0; x < 352; x++) {
            assert.ok(isGrey(px(shell, x, y0 + 0)) || isGrey(px(shell, x, y0 + 1)) || isGrey(px(shell, x, y0 + 10)) || isGrey(px(shell, x, y0 + 11)));
        }
        for (let x = 2; x < 350; x++) for (let y = y0 + 2; y < y0 + 10; y++) assert.ok(isWhite(px(shell, x, y)), `cap at ${x},${y}`);
    }
});
