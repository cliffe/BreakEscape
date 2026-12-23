// The lodge's flat side door (door_side_sheet_oak): which side doors take it, and that the sheet is a recolour of the
// stock one with the same frames and alpha. Run with: node test/js/eh-lodge-side-door.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './helpers/read-png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.window = globalThis;
const { resolveDoorStyle, flatFallbackStyle, doorParts, queueDoorStyleLoads } =
    await import(join(root, 'public/break_escape/js/systems/door-styles.js'));
const side = (sc, a = 'bar', b = 'hall', dir = 'west') => doorParts(resolveDoorStyle(sc, a, b, dir), 'side').sheet;
const lodge = { rooms: { hall: { doorStyle: 'eh_lodge_sd2' }, bar: {} } };

test('an unstyled side door in a lodge mission is oak; its N/S doors stay as they were', () => {
    assert.equal(side(lodge), 'door_side_sheet_oak');
    assert.equal(side(lodge, 'hall', 'bar', 'east'), 'door_side_sheet_oak');
    assert.equal(resolveDoorStyle(lodge, 'bar', 'hall', 'north').style, 'default');
    const perDoor = { rooms: { a: { doors: [{ connectedRoom: 'b', direction: 'north', doorStyle: 'eh_lodge' }] } } };
    assert.equal(side(perDoor), 'door_side_sheet_oak', 'a lodge style on one door marks the mission');
});

test('other missions, and a door that names "default", keep the stock sheet', () => {
    assert.equal(side({ rooms: { hall: {}, bar: {} } }), 'door_side_sheet_32');
    assert.equal(side({ rooms: { hall: { doorStyle: 'sd2' }, bar: {} } }), 'door_side_sheet_32');
    assert.equal(side({ rooms: { hall: {}, bar: { doorStyle: 'default' } }, doorStyle: 'eh_lodge' }), 'door_side_sheet_32');
});

test('a sloped door that fails a rule draws oak in the lodge and stock elsewhere', () => {
    assert.equal(flatFallbackStyle(lodge, 'eh_lodge_sd2'), 'eh_lodge_side');
    assert.equal(flatFallbackStyle(lodge, 'sd2'), 'eh_lodge_side');
    assert.equal(flatFallbackStyle({ rooms: { a: { doorStyle: 'sd2' } } }, 'sd2'), 'default');
});

test('the oak sheet loads as 32x32 frames', () => {
    const calls = [];
    queueDoorStyleLoads({ load: { spritesheet: (key, url, cfg) => calls.push({ key, url, cfg }), image() {} } });
    assert.deepEqual(calls.find(c => c.key === 'door_side_sheet_oak'),
        { key: 'door_side_sheet_oak', url: 'tiles/door_side_sheet_oak.png', cfg: { frameWidth: 32, frameHeight: 32 } });
});

test('the oak sheet has the stock size and alpha, no white pixel, and shut differs from open', () => {
    const tiles = join(root, 'public/break_escape/assets/tiles');
    const stock = readPng(join(tiles, 'door_side_sheet_32.png'));
    const oak = readPng(join(tiles, 'door_side_sheet_oak.png'));
    assert.deepEqual([oak.width, oak.height], [192, 32]);
    const px = (img) => img.rgba ?? img.data;
    const a = px(stock), b = px(oak);
    for (let i = 0; i < a.length; i += 4) {
        assert.equal(b[i + 3], a[i + 3], `alpha at pixel ${i / 4}`);
        if (b[i + 3]) assert.ok(b[i] < 128, `pale pixel ${i / 4}`);
    }
    const frame = (f) => Array.from({ length: 32 }, (_, y) => Array.from(b.subarray((y * 192 + f * 32) * 4, (y * 192 + f * 32 + 32) * 4)).join()).join();
    assert.notEqual(frame(0), frame(4));
});
