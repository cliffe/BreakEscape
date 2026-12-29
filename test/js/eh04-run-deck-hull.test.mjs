// The run deck's fight sheets (art set eh04k_run_deck): room_eh04k_run_deck_hull.png is the ship cut out of
// room_eh04k_run_deck.png for the Cthulhu fight, drawn over its own sea and room_eh04k_run_deck_wake.png. Every solid
// hull pixel must equal the room picture's pixel there, so nothing on the deck changes when the fight swaps sheets.
// Builders: tools/eh_art/run_deck_hull.py (hull), tools/eh_art/rlyeh_joins.py (room picture), run_deck_calm.py (wake).
// Run with: node test/js/eh04-run-deck-hull.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './helpers/read-png.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/assets/art_holding/eh04k');
const room = readPng(join(dir, 'room_eh04k_run_deck.png'));
const hull = readPng(join(dir, 'room_eh04k_run_deck_hull.png'));
const wake = readPng(join(dir, 'room_eh04k_run_deck_wake.png'));

test('hull and wake sheets are the room picture\'s size', () => {
    for (const img of [hull, wake]) assert.deepEqual([img.width, img.height], [room.width, room.height]);
});

test('hull alpha is 0 or 255, and its solid pixels equal the room picture\'s', () => {
    let solid = 0;
    const bad = [];
    for (let i = 0; i < hull.rgba.length; i += 4) {
        const a = hull.rgba[i + 3];
        assert.ok(a === 0 || a === 255, `hull alpha ${a}`);
        if (a !== 255) continue;
        solid++;
        for (let c = 0; c < 4; c++) {
            if (hull.rgba[i + c] !== room.rgba[i + c]) { bad.push(((i / 4) % room.width) + ',' + Math.floor(i / 4 / room.width)); break; }
        }
    }
    assert.ok(solid > room.width * room.height / 2, `hull has only ${solid} solid pixels`);
    assert.deepEqual(bad.slice(0, 10), [], `${bad.length} hull pixels differ from the room picture`);
});

// Above the waterline (room row 24) the picture is clear but for the bow tip (x 240-272): by day the surround's mist
// shows there, in the night fight its sky. Opaque sky rows showed as pale blocks between the night city's towers.
test('the picture\'s rows above the waterline are clear except the bow tip', () => {
    const bad = [];
    for (let y = 0; y < 24; y++) {
        for (let x = 0; x < room.width; x++) {
            if (room.rgba[(y * room.width + x) * 4 + 3] > 0 && (x < 240 || x > 272)) bad.push(`${x},${y}`);
        }
    }
    assert.deepEqual(bad.slice(0, 10), [], `${bad.length} opaque pixels above the waterline`);
});

test('the wake has foam and leaves most of the picture clear', () => {
    let n = 0;
    for (let i = 3; i < wake.rgba.length; i += 4) if (wake.rgba[i] > 0) n++;
    assert.ok(n > 1000 && n < room.width * room.height / 4, `wake has ${n} pixels`);
});
