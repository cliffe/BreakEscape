// The speech bubble lands on whole screen pixels whatever the camera's fractional scroll, so the
// bitmap glyphs never sit on half a pixel (letters-bug.png: the top row of each glyph dropped).
// Run with: node test/js/bubble-screen-snap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.window = {};
const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, '../../public/break_escape/js/systems/npc-world-bubbles.js');
const { snapToScreen } = await import(pathToFileURL(file).href);

const near = (a, b) => Math.abs(a - b) < 1e-9;

test('every fractional scroll gives a whole screen pixel within half a pixel of the anchor', () => {
    for (let i = 0; i < 64; i++) {
        const scroll = -126 + i / 64;
        for (const v of [100, 100.5, 37.25, -3.75]) {
            const s = snapToScreen(v, scroll, 1);
            const screen = s - scroll;
            assert.ok(near(screen, Math.round(screen)), `scroll ${scroll} v ${v}: screen ${screen}`);
            assert.ok(Math.abs(s - v) <= 0.5 + 1e-9);
        }
    }
});

test('the scroll of a half pixel, the case in the bug, lands on the grid', () => {
    const s = snapToScreen(200, 10.5, 1);
    assert.ok(near(s - 10.5, Math.round(s - 10.5)));
});

test('whole-number zoom: whole screen pixels after zoom', () => {
    const s = snapToScreen(50.3, 7.4, 2);
    const screen = (s - 7.4) * 2;
    assert.ok(near(screen, Math.round(screen)));
});

test('no camera: plain rounding', () => {
    assert.equal(snapToScreen(12.6), 13);
    assert.equal(snapToScreen(12.4, undefined, undefined), 12);
});

test('the bubble pass places the box through snapToScreen with the camera scroll', () => {
    const src = readFileSync(file, 'utf8');
    assert.match(src, /bb\.box\.setPosition\(snapToScreen\(pos\.x, cam2\?\.scrollX/);
});
