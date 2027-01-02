// Matched door finishes (door-styles.js lth_*, scripts/make_door_finishes.py): each finish keeps its material on the
// N/S door, the sloped side and the flat side a sloped side falls back to; the sheets are recolours with the stock
// frames and alpha; the art set loads them. Run with: node test/js/door-finishes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './helpers/read-png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.window = globalThis;
const ds = await import(join(root, 'public/break_escape/js/systems/door-styles.js'));
const tiles = join(root, 'public/break_escape/assets/tiles');
const FINISHES = ['lth_office', 'lth_steel', 'lth_wood', 'lth_secure'];

test('every finish has an N/S door, a sloped side and a flat fallback in the same finish', () => {
    const flat = { lth_office: 'door_lth_office_side', lth_steel: 'door_lth_steel_side', lth_wood: 'door_lth_wood_side', lth_secure: 'door_lth_secure_side' };
    for (const id of FINISHES) {
        assert.equal(ds.doorParts(id, 'side').kind, 'sloped', id);
        assert.ok(ds.doorParts(id, 'ns').sheet, id);
        const fb = ds.flatFallbackStyle({ rooms: { a: { doorStyle: id } } }, id);
        assert.equal(ds.doorParts(fb, 'side').kind, 'flat', id);
        assert.equal(ds.doorParts(fb, 'side').sheet, flat[id], id);
    }
    // Styles without a flatFallback keep the old rule
    assert.equal(ds.flatFallbackStyle({ rooms: {} }, 'sd2_grey'), 'default');
    assert.equal(ds.flatFallbackStyle({ rooms: {} }, undefined), 'default');
    // In a lodge mission a finish still keeps its own flat side; a lodge style keeps the oak one
    const lodge = { rooms: { a: { doorStyle: 'eh_lodge_sd2' } } };
    for (const id of FINISHES) assert.equal(ds.flatFallbackStyle(lodge, id), `${id}_flat`);
    assert.equal(ds.flatFallbackStyle(lodge, 'eh_lodge_sd2'), 'eh_lodge_side');
});

test('the finish sheets have the stock sizes and alpha', () => {
    const pairs = [];
    for (const f of ['office', 'steel', 'wood', 'secure']) {
        pairs.push([`door_lth_${f}_ns.png`, 'door_sheet_32.png'], [`door_lth_${f}_side.png`, 'door_side_sheet_32.png']);
    }
    for (const f of ['office', 'steel', 'wood', 'secure']) {
        pairs.push([`door_sd2_leaf_${f}.png`, 'door_sd2_leaf_grey.png'], [`door_sd2_square_${f}.png`, 'door_sd2_square_grey.png']);
    }
    for (const [mine, stock] of pairs) {
        const a = readPng(join(tiles, mine)), b = readPng(join(tiles, stock));
        assert.equal(a.width, b.width, mine);
        assert.equal(a.height, b.height, mine);
        for (let i = 3; i < a.rgba.length; i += 4) {
            if (a.rgba[i] !== b.rgba[i]) assert.fail(`${mine}: alpha differs from ${stock} at byte ${i}`);
        }
    }
});

test('the flat side sheets keep the stock cap strip near-white, so DoorCaps paints the wall band over it', async () => {
    const { isCapPixel } = await import(join(root, 'public/break_escape/js/systems/door-caps.js'));
    const stock = readPng(join(tiles, 'door_side_sheet_32.png'));
    for (const f of ['office', 'steel', 'wood', 'secure']) {
        const a = readPng(join(tiles, `door_lth_${f}_side.png`));
        let caps = 0;
        for (let i = 0; i < a.rgba.length; i += 4) {
            const want = isCapPixel(stock.rgba, i);
            if (isCapPixel(a.rgba, i) !== want) assert.fail(`${f}: cap pixel ${want ? 'lost' : 'added'} at byte ${i}`);
            if (want) caps++;
        }
        assert.ok(caps >= 6 * 8 * 28, `${f}: ${caps} cap pixels`);
    }
});

test('the shut flat leaf has no vent slats: the stock line columns show the face, and a knob sits on the latch side', () => {
    for (const f of ['office', 'steel', 'wood', 'secure']) {
        const a = readPng(join(tiles, `door_lth_${f}_side.png`));
        const px = (x, y) => Array.from(a.rgba.slice((y * a.width + x) * 4, (y * a.width + x) * 4 + 3));
        const light = (c) => (c[0] + c[1] + c[2]) / 3;
        const face = light(px(20, 10));
        for (const x of [18, 22, 26, 29]) {
            assert.ok(Math.abs(light(px(x, 10)) - face) < face * 0.15, `${f}: slat left at column ${x}`);
        }
        assert.ok(light(px(29, 15)) < face * 0.7, `${f}: no knob`);
    }
});

test('the secure finish keeps a light rim, so a shut green door in a dark room is not darker than the wall', () => {
    const lum = (a, x, y) => { const i = (y * a.width + x) * 4; return (a.rgba[i] + a.rgba[i + 1] + a.rgba[i + 2]) / 3; };
    // [sheet, a rim pixel, a face pixel]: N/S jamb, flat frame line, sloped slope edge
    const cases = [['door_lth_secure_ns.png', [2, 30], [16, 30]], ['door_lth_secure_side.png', [12, 15], [20, 15]]];
    for (const [name, rim, face] of cases) {
        const a = readPng(join(tiles, name));
        assert.ok(lum(a, ...rim) > lum(a, ...face) * 1.5, `${name}: rim ${lum(a, ...rim)} vs face ${lum(a, ...face)}`);
    }
    const leaf = readPng(join(tiles, 'door_sd2_leaf_secure.png'));
    const colours = new Set();
    for (let i = 0; i < leaf.rgba.length; i += 4) if (leaf.rgba[i + 3] === 255) colours.add(leaf.rgba.slice(i, i + 3).join(','));
    assert.ok(colours.has('134,173,149'), 'sloped secure leaf has the rim colour on its slope edges');
});

test('the finishes are lazy and all load with art set lth_door_finishes', async () => {
    const { ART_SETS } = await import(join(root, 'public/break_escape/js/systems/art-sets.js'));
    const set = ART_SETS.lth_door_finishes;
    assert.ok(set, 'art set exists');
    for (const [id, st] of Object.entries(ds.DOOR_STYLES)) {
        if (!id.startsWith('lth_')) continue;
        assert.equal(st.lazy, true, id);
        assert.ok(set.doorStyles.includes(id), id);
    }
});
