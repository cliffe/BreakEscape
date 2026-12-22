// Objects with no set place (utils/stable-place.js, used by core/rooms.js).
// Run with: node test/js/stable-place.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seededRandom, placeKey, pickSpot } from '../../public/break_escape/js/utils/stable-place.js';

const area = { minX: 132, minY: 264, width: 256, height: 144 };
const place = (obj, isTaken = () => false, index = 0) =>
    pickSpot(seededRandom(placeKey('Mission', 'office', obj, index)), area, isTaken);

test('same seed, same place', () => {
    assert.deepEqual(place({ id: 'a' }), place({ id: 'a' }));
    assert.deepEqual(place({ name: 'Note', type: 'notes' }, undefined, 3), place({ name: 'Note', type: 'notes' }, undefined, 3));
});

test('different objects, rooms, missions and list places differ', () => {
    const keys = [
        placeKey('Mission', 'office', { id: 'a' }, 0), placeKey('Mission', 'office', { id: 'b' }, 0),
        placeKey('Mission', 'lab', { id: 'a' }, 0), placeKey('Other', 'office', { id: 'a' }, 0),
        placeKey('Mission', 'office', { name: 'Note', type: 'notes' }, 0),
        placeKey('Mission', 'office', { name: 'Note', type: 'notes' }, 1)
    ];
    const spots = keys.map(k => { const p = pickSpot(seededRandom(k), area, () => false); return `${p.x},${p.y}`; });
    assert.equal(new Set(spots).size, keys.length);
});

test('an object with an id keeps its place when the list index shifts', () => {
    assert.deepEqual(place({ id: 'a' }, undefined, 4), place({ id: 'a' }, undefined, 2));
});

test('stays inside the range, and a room too short gives the top line', () => {
    for (let i = 0; i < 2000; i++) {
        const { x, y } = place({ id: `o${i}` });
        assert.ok(x >= area.minX && x < area.minX + area.width);
        assert.ok(y >= area.minY && y < area.minY + area.height);
    }
    assert.equal(pickSpot(seededRandom('k'), { ...area, height: -10 }, () => false).y, area.minY);
});

test('a taken spot is redrawn, up to 50 attempts', () => {
    const first = place({ id: 'a' });
    const second = place({ id: 'a' }, (x, y) => x === first.x && y === first.y);
    assert.equal(second.attempts, 2);
    assert.notEqual(second.x, first.x);
    assert.equal(place({ id: 'a' }, () => true).attempts, 50);
});

test('taking an object the spot search never hit does not move another', () => {
    const near = (p) => (x, y) => Math.abs(x - p.x) < 64 && Math.abs(y - p.y) < 64;
    const spot = place({ id: 'b' });
    const far = near({ x: spot.x + 200, y: spot.y });
    // each object has its own stream, so what was drawn for (or removed from) the others cannot shift it
    assert.deepEqual(place({ id: 'b' }, far), spot);
});

test('rooms.js has no Math.random() left in object placement', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/core/rooms.js', import.meta.url), 'utf8');
    assert.ok(!src.includes('Math.random('));
});
