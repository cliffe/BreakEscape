// core/player.js movePlayerToPoint hands seating.onMoveIntent {tap, roll, to}: dropping roll there
// would stand every floor-tap rider up (m01 touch item 2 review).
// player.js needs the whole engine, so the function is cut out of the source and run up to the
// seating call, where the stub throws.
// Run with: node test/js/player-seat-move-intent.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../public/break_escape/js/core/player.js', import.meta.url), 'utf8');
const start = src.indexOf('export function movePlayerToPoint(');
const end = src.indexOf('\n}\n', start);
assert.ok(start >= 0 && end > start, 'player.js has movePlayerToPoint');
const fn = src.slice(start, end + 2).replace('export ', '');

function intentFor(x, y, opts) {
    const calls = [];
    const stop = new Error('stop after the seating call');
    const window = { seating: { onMoveIntent: (...a) => { calls.push(a); throw stop; } } };
    const move = new Function('window', `let moveSerial = 0, lastMoveTarget = null;\n${fn}\nreturn movePlayerToPoint;`)(window);
    assert.throws(() => move(x, y, opts), stop);
    return calls;
}

test('a floor-tap walk passes roll: true with its target', () => {
    assert.deepEqual(intentFor(120, 260, { roll: true }), [[null, { tap: true, roll: true, to: { x: 120, y: 260 } }]]);
});

test('a walk without roll passes roll: false', () => {
    assert.deepEqual(intentFor(40, 50), [[null, { tap: true, roll: false, to: { x: 40, y: 50 } }]]);
    assert.deepEqual(intentFor(40, 50, { avoidNpcs: true }), [[null, { tap: true, roll: false, to: { x: 40, y: 50 } }]]);
});
