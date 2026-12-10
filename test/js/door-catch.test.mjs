// Door catch (systems/path-doorways.js doorCatchVelocity): a push into the wall just beside an
// open doorway slides onto its centre line. Run with: node test/js/door-catch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'door-catch-'));
writeFileSync(join(dir, 'pd.mjs'), readFileSync(join(js, 'systems/path-doorways.js'), 'utf8'));
const { doorCatchVelocity, canonicalDoorway, DOOR_CATCH_RANGE } = await import(pathToFileURL(join(dir, 'pd.mjs')).href);

// The player's feet collider: 18x10
const feet = (x, y) => ({ x, y, halfW: 9, halfH: 5 });
const SPEED = 150;
// eh_lodge-style side door: sprite centre (304,80) on the east wall, gap y 68..92
const EAST = canonicalDoorway({ x: 304, y: 80, direction: 'east' }); // {axis:'x', cx:320, cy:80}
// N/S door at (48,32): one-tile opening x 32..64
const NORTH = canonicalDoorway({ x: 48, y: 32, direction: 'north' }); // {axis:'y', cx:48, cy:32}
const R = { right: true }, L = { left: true }, U = { up: true }, D = { down: true };
const hyp = v => Math.hypot(v.x, v.y);

test('the combat pin (feet 25px under the door row) is in reach', () => {
    assert.ok(doorCatchVelocity(feet(352, 105), { x: -SPEED, y: -SPEED * 0.2 }, L, [EAST]).y < 0);
});

test('keyboard Right pinned below a side door slides up towards the gap', () => {
    // the live pin: feet ~20px under the door row, against the wall face
    const v = doorCatchVelocity(feet(279, 100), { x: SPEED, y: 0 }, R, [EAST]);
    assert.ok(v, 'caught');
    assert.ok(v.y < 0, 'slides up');
    assert.equal(v.x, 0, 'slides along the wall, not into it (a push snags on the bar corner)');
    assert.ok(Math.abs(hyp(v) - SPEED) < 1e-6, 'walking speed while far from the line');
    assert.equal(v.doorway, EAST);
});

test('above the gap it slides down; works from the far side (pushing left) too', () => {
    const v = doorCatchVelocity(feet(279, 62), { x: SPEED, y: 0 }, R, [EAST]);
    assert.ok(v.y > 0);
    const w = doorCatchVelocity(feet(361, 100), { x: -SPEED, y: 0 }, L, [EAST]);
    assert.ok(w.x === 0 && w.y < 0);
});

test('touch steer aimed below the door (diagonal, mostly into the wall) is caught', () => {
    const v = doorCatchVelocity(feet(279, 100), { x: SPEED * 0.95, y: SPEED * 0.3 }, R, [EAST]);
    assert.ok(v && v.y < 0);
});

test('a player sliding away along the wall on purpose keeps the chosen walk', () => {
    assert.equal(doorCatchVelocity(feet(279, 100), { x: SPEED * 0.3, y: SPEED * 0.95 }, R, [EAST]), null);
});

test('no catch when not blocked, blocked on another side, or pushing away from the door', () => {
    assert.equal(doorCatchVelocity(feet(279, 100), { x: SPEED, y: 0 }, {}, [EAST]), null);
    assert.equal(doorCatchVelocity(feet(279, 100), { x: SPEED, y: 0 }, D, [EAST]), null);
    // pushing left into the west wall with this east door behind, 41px away
    assert.equal(doorCatchVelocity(feet(279, 100), { x: -SPEED, y: 0 }, L, [EAST]), null);
});

test('out of range: too far along the wall or too far from the wall', () => {
    // body's top edge at most DOOR_CATCH_RANGE below the gap's bottom edge (y 92)
    const edge = 92 + 5 + DOOR_CATCH_RANGE;
    assert.ok(doorCatchVelocity(feet(279, edge - 0.5), { x: SPEED, y: 0 }, R, [EAST]));
    assert.equal(doorCatchVelocity(feet(279, edge + 1), { x: SPEED, y: 0 }, R, [EAST]), null);
    assert.equal(doorCatchVelocity(feet(200, 100), { x: SPEED, y: 0 }, R, [EAST]), null);
});

test('latch: the slide carries on once the pure slide has left the wall (blocked cleared)', () => {
    const v = doorCatchVelocity(feet(278, 96), { x: SPEED, y: 0 }, {}, [EAST], EAST);
    assert.ok(v && v.y < 0);
    assert.equal(doorCatchVelocity(feet(278, 96), { x: SPEED, y: 0 }, {}, [EAST], null), null, 'no latch, no contact: no catch');
    assert.equal(doorCatchVelocity(feet(278, 96), { x: SPEED, y: 0 }, {}, [], EAST), null, 'a doorway that shut is dropped from the list');
    assert.equal(doorCatchVelocity(feet(278, 96), { x: -SPEED, y: 0 }, {}, [EAST], EAST), null, 'turned away from the door');
});

test('aligned but still blocked (an NPC in the doorway) leaves the velocity alone', () => {
    assert.equal(doorCatchVelocity(feet(279, 81), { x: SPEED, y: 0 }, R, [EAST]), null);
});

test('no open doorways (a locked or shut door is never listed): no catch', () => {
    assert.equal(doorCatchVelocity(feet(279, 100), { x: SPEED, y: 0 }, R, []), null);
    assert.equal(doorCatchVelocity(feet(279, 100), { x: SPEED, y: 0 }, R, null), null);
});

test('N/S door: pushing Up beside the opening slides sideways onto it', () => {
    // feet 20px right of the line, against the wall under the opening
    const v = doorCatchVelocity(feet(68, 70), { x: 0, y: -SPEED }, U, [NORTH]);
    assert.ok(v && v.x < 0 && v.y === 0);
    const w = doorCatchVelocity(feet(30, -6), { x: 0, y: SPEED }, D, [NORTH]);
    assert.ok(w && w.x > 0 && w.y === 0);
    // a side push does not trigger the N/S door
    assert.equal(doorCatchVelocity(feet(68, 70), { x: SPEED, y: 0 }, R, [NORTH]), null);
    // reach: 16 (half gap) + 9 (half body) + 16
    assert.ok(doorCatchVelocity(feet(48 + 41, 70), { x: 0, y: -SPEED }, U, [NORTH]));
    assert.equal(doorCatchVelocity(feet(48 + 42, 70), { x: 0, y: -SPEED }, U, [NORTH]), null);
});

test('settles on the line: across speed shrinks near it and the step never overshoots far', () => {
    // simulate 60 Hz steps against a wall at x = 288 (body right edge), gap y 68..92
    let p = { x: 279, y: 100 };
    let crossed = false;
    let latch = null;
    for (let i = 0; i < 120; i++) {
        const blockedRight = p.x >= 279 && !(p.y - 5 >= 68 && p.y + 5 <= 92);
        const c = doorCatchVelocity(feet(p.x, p.y), { x: SPEED, y: 0 }, blockedRight ? R : {}, [EAST], latch);
        latch = c ? c.doorway : null;
        const v = c || { x: SPEED, y: 0 };
        const nx = p.x + v.x / 60;
        p = { x: blockedRight ? Math.min(nx, 279) : nx, y: p.y + v.y / 60 };
        if (p.x > 330) { crossed = true; break; }
    }
    assert.ok(crossed, `crossed the doorway (ended at ${p.x.toFixed(1)},${p.y.toFixed(1)})`);
});

test('nearest doorway wins when two are in reach', () => {
    const other = { axis: 'x', cx: 320, cy: 116 }; // both within reach (33)
    assert.ok(doorCatchVelocity(feet(279, 100), { x: SPEED, y: 0 }, R, [EAST, other]).y > 0, 'y 116 is 16 away, y 80 is 20');
    assert.ok(doorCatchVelocity(feet(279, 97), { x: SPEED, y: 0 }, R, [other, EAST]).y < 0, 'y 80 is 17 away, y 116 is 19');
});
