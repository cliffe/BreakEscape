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
const { doorCatchVelocity, canonicalDoorway, addDoorway, DOOR_CATCH_RANGE, DOOR_CONTACT, DOOR_CONTACT_TOL, doorContact } = await import(pathToFileURL(join(dir, 'pd.mjs')).href);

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
    assert.ok(doorCatchVelocity(feet(361, 105), { x: -SPEED, y: -SPEED * 0.2 }, L, [EAST]).y < 0);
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
    // pushing down into a south wall: the body rests 19px past the line
    const w = doorCatchVelocity(feet(30, 32 + 19), { x: 0, y: SPEED }, D, [NORTH]);
    assert.ok(w && w.x > 0 && w.y === 0);
    // a side push does not trigger the N/S door
    assert.equal(doorCatchVelocity(feet(68, 70), { x: SPEED, y: 0 }, R, [NORTH]), null);
    // reach: 16 (half gap) + 9 (half body) + 16
    assert.ok(doorCatchVelocity(feet(48 + 41, 70), { x: 0, y: -SPEED }, U, [NORTH]));
    assert.equal(doorCatchVelocity(feet(48 + 42, 70), { x: 0, y: -SPEED }, U, [NORTH]), null);
});

// A render frame applies one velocity for 1/fps seconds (fixed 60 Hz steps, 60/fps of them), against a
// wall at x = 288 (body right edge) with the gap y 68..92. Returns where the walk ended.
function crossSim({ fps, speed, y0 = 100, frames = 200 }) {
    let p = { x: 279, y: y0 };
    let latch = null;
    let blocked = true;
    for (let i = 0; i < frames; i++) {
        const c = doorCatchVelocity(feet(p.x, p.y), { x: speed, y: 0 }, blocked ? R : {}, [EAST], latch, 1 / fps);
        latch = c ? c.doorway : null;
        const v = c || { x: speed, y: 0 };
        const ny = p.y + v.y / fps;
        const nx = p.x + v.x / fps;
        const inGap = ny - 5 >= 68 && ny + 5 <= 92;
        blocked = nx >= 279 && !inGap;
        p = { x: blocked ? Math.min(nx, 279) : nx, y: ny };
        if (p.x > 330) return { crossed: true, frames: i + 1, p };
    }
    return { crossed: false, frames, p };
}

test('settles on the line and crosses at 60, 20, 15 and 12 fps (walk) and 15 fps (sprint)', () => {
    for (const [fps, speed] of [[60, SPEED], [20, SPEED], [12, SPEED], [15, SPEED * 1.5], [10, SPEED * 1.5], [12, SPEED * 1.5]]) {
        for (const y0 of [100, 62, 104]) {
            const r = crossSim({ fps, speed, y0 });
            assert.ok(r.crossed, `${fps} fps at ${speed}, from y ${y0}: ended ${r.p.x.toFixed(1)},${r.p.y.toFixed(1)}`);
            assert.ok(r.frames < 60, `${fps} fps crossed in ${r.frames} frames`);
        }
    }
});

test('the catch lets go once the body fits the gap (no tug of war near the line)', () => {
    // E/W: gap half 12, body half 5, margin 1: within 6 px of the line the walk is left alone
    assert.equal(doorCatchVelocity(feet(279, 86), { x: SPEED, y: 0 }, R, [EAST]), null);
    assert.ok(doorCatchVelocity(feet(279, 87), { x: SPEED, y: 0 }, R, [EAST]));
    // N/S: gap half 16, body half 9, margin 1
    assert.equal(doorCatchVelocity(feet(48 + 6, 69), { x: 0, y: -SPEED }, U, [NORTH]), null);
    assert.ok(doorCatchVelocity(feet(48 + 7, 69), { x: 0, y: -SPEED }, U, [NORTH]));
});

test('one frame never asks for more across travel than the offset left', () => {
    const v = doorCatchVelocity(feet(279, 90), { x: 225, y: 0 }, R, [EAST], null, 1 / 15);
    assert.ok(Math.abs(v.y) <= 10 * 15 + 1e-9, `step ${(Math.abs(v.y) / 15).toFixed(2)} px`);
});

test('nearest doorway wins when two are in reach', () => {
    const other = { axis: 'x', cx: 320, cy: 116 }; // both within reach (33)
    assert.ok(doorCatchVelocity(feet(279, 100), { x: SPEED, y: 0 }, R, [EAST, other]).y > 0, 'y 116 is 16 away, y 80 is 20');
    assert.ok(doorCatchVelocity(feet(279, 97), { x: SPEED, y: 0 }, R, [other, EAST]).y < 0, 'y 80 is 17 away, y 116 is 19');
});

// ---- review R1 fixes ----

const EDGE_E = { x: 279, y: 100 };  // against the east wall, 20 px below the door row (door is above: across -20)
const D45 = SPEED / Math.SQRT2;

test('M1: a keyboard diagonal away from the door along the wall is never reversed (E/W, above and below)', () => {
    // below the door row (door above): Right+Down is away, Right+Up is towards
    assert.equal(doorCatchVelocity(feet(279, 100), { x: D45, y: D45 }, R, [EAST]), null);
    assert.equal(doorCatchVelocity(feet(279, 100), { x: D45, y: D45 }, {}, [EAST], EAST), null, 'with the latch too');
    const toward = doorCatchVelocity(feet(279, 100), { x: D45, y: -D45 }, R, [EAST]);
    assert.ok(toward && toward.y < 0, 'Right+Up still gets help');
    // above the door row (door below)
    assert.equal(doorCatchVelocity(feet(279, 60), { x: D45, y: -D45 }, R, [EAST]), null);
    assert.equal(doorCatchVelocity(feet(279, 60), { x: D45, y: -D45 }, {}, [EAST], EAST), null);
    assert.ok(doorCatchVelocity(feet(279, 60), { x: D45, y: D45 }, R, [EAST]).y > 0);
    // from the far side, pushing Left
    assert.equal(doorCatchVelocity(feet(361, 100), { x: -D45, y: D45 }, L, [EAST]), null);
    assert.ok(doorCatchVelocity(feet(361, 100), { x: -D45, y: -D45 }, L, [EAST]).y < 0);
    assert.equal(doorCatchVelocity(feet(361, 60), { x: -D45, y: -D45 }, L, [EAST]), null);
    assert.ok(doorCatchVelocity(feet(361, 60), { x: -D45, y: D45 }, L, [EAST]).y > 0);
});

test('M1: a keyboard diagonal away from the door along the wall is never reversed (N/S)', () => {
    // body right of the line (door to the left, across -20), against the north wall pushing Up
    assert.equal(doorCatchVelocity(feet(68, 69), { x: D45, y: -D45 }, U, [NORTH]), null, 'Up+Right is away');
    assert.equal(doorCatchVelocity(feet(68, 69), { x: D45, y: -D45 }, {}, [NORTH], NORTH), null);
    assert.ok(doorCatchVelocity(feet(68, 69), { x: -D45, y: -D45 }, U, [NORTH]).x < 0, 'Up+Left is towards');
    // body left of the line
    assert.equal(doorCatchVelocity(feet(28, 69), { x: -D45, y: -D45 }, U, [NORTH]), null, 'Up+Left is away');
    assert.ok(doorCatchVelocity(feet(28, 69), { x: D45, y: -D45 }, U, [NORTH]).x > 0);
    // south wall (pushing Down, feet 19 past the line)
    assert.equal(doorCatchVelocity(feet(68, 51), { x: D45, y: D45 }, D, [NORTH]), null);
    assert.equal(doorCatchVelocity(feet(28, 51), { x: -D45, y: D45 }, D, [NORTH]), null);
    assert.ok(doorCatchVelocity(feet(68, 51), { x: -D45, y: D45 }, D, [NORTH]).x < 0);
});

test('M1: hold-walk aims up to 45 degrees off the wall normal keep their course; shallow ones are helped', () => {
    const at = (deg, sign) => ({ x: SPEED * Math.cos(deg * Math.PI / 180), y: sign * SPEED * Math.sin(deg * Math.PI / 180) });
    for (const deg of [30, 35, 40, 45]) {
        // below the door row, aimed further down (away): E/W
        assert.equal(doorCatchVelocity(feet(279, 100), at(deg, 1), R, [EAST]), null, `E ${deg} deg away`);
        assert.equal(doorCatchVelocity(feet(279, 60), at(deg, -1), R, [EAST]), null, `E ${deg} deg away, above`);
        // N/S: pushing Up, body right of the line, aimed further right
        const nv = { x: SPEED * Math.sin(deg * Math.PI / 180), y: -SPEED * Math.cos(deg * Math.PI / 180) };
        assert.equal(doorCatchVelocity(feet(68, 69), nv, U, [NORTH]), null, `N ${deg} deg away`);
        assert.equal(doorCatchVelocity(feet(28, 69), { x: -nv.x, y: nv.y }, U, [NORTH]), null, `N ${deg} deg away, left`);
    }
    for (const deg of [0, 10, 20, 25]) {
        assert.ok(doorCatchVelocity(feet(279, 100), at(deg, 1), R, [EAST])?.y < 0, `E ${deg} deg is helped`);
        assert.ok(doorCatchVelocity(feet(279, 100), at(deg, -1), R, [EAST])?.y < 0, `E ${deg} deg towards is helped`);
    }
});

test('m3: only a body resting at the wall is helped (a desk or NPC a few px off the wall is not)', () => {
    const push = (x, y, v, bl, d) => doorCatchVelocity(feet(x, y), v, bl, [d]);
    // E/W: contact 41 ahead of the line (x 279), tolerance DOOR_CONTACT_TOL
    assert.ok(push(279, 100, { x: SPEED, y: 0 }, R, EAST));
    assert.ok(push(279 - DOOR_CONTACT_TOL, 100, { x: SPEED, y: 0 }, R, EAST));
    assert.equal(push(274, 100, { x: SPEED, y: 0 }, R, EAST), null, '5 px off the wall face');
    assert.equal(push(279 - DOOR_CONTACT_TOL - 1, 100, { x: SPEED, y: 0 }, R, EAST), null);
    assert.equal(push(300, 100, { x: SPEED, y: 0 }, R, EAST), null, 'past the face, e.g. in the depth beside a pillar');
    // N: contact 37 below the line; S: contact 19 past it
    assert.ok(push(68, 32 + DOOR_CONTACT.up, { x: 0, y: -SPEED }, U, NORTH));
    assert.equal(push(68, 32 + DOOR_CONTACT.up + 5, { x: 0, y: -SPEED }, U, NORTH), null);
    assert.ok(push(68, 32 - DOOR_CONTACT.down, { x: 0, y: SPEED }, D, NORTH));
    assert.equal(push(68, 32 - DOOR_CONTACT.down - 5, { x: 0, y: SPEED }, D, NORTH), null, 'a desk 5 px before the south wall');
    assert.equal(push(68, 32 - DOOR_CONTACT.down + 5, { x: 0, y: SPEED }, D, NORTH), null);
});

test('m2: a shut (listed but still solid) doorway is skipped; opening it clears the flag', () => {
    const list = [];
    addDoorway(list, { x: 48, y: 32, direction: 'north', shut: true });
    assert.equal(list.length, 1);
    assert.equal(list[0].shut, true);
    assert.equal(doorCatchVelocity(feet(68, 69), { x: 0, y: -SPEED }, U, list), null, 'shut: no catch');
    // the far room's sprite creation does not re-shut it once opened, and the real open clears it
    addDoorway(list, { x: 48, y: 32, direction: 'south' });
    assert.equal(list.length, 1);
    assert.equal(list[0].shut, undefined);
    assert.ok(doorCatchVelocity(feet(68, 69), { x: 0, y: -SPEED }, U, list));
    addDoorway(list, { x: 48, y: 32, direction: 'north', shut: true });
    assert.equal(list[0].shut, undefined, 'a later shut listing of an already-open doorway changes nothing');
    // pathfinding still sees the doorway either way (walkability unchanged)
    const l2 = addDoorway([], { x: 48, y: 32, direction: 'north', shut: true });
    assert.deepEqual({ axis: l2[0].axis, cx: l2[0].cx, cy: l2[0].cy }, { axis: 'y', cx: 48, cy: 32 });
});

test('contact distances come from the body half sizes: the 18 x 10 box keeps the measured values', () => {
    assert.deepEqual(doorContact(9, 5), DOOR_CONTACT);
    assert.deepEqual(doorContact(6, 3), { x: 38, up: 35, down: -21 });
});

test('a 12 x 6 body (seated or scaled) is helped at its own wall, and not at the 18 x 10 wall position', () => {
    const small = (x, y) => ({ x, y, halfW: 6, halfH: 3 });
    // East: wall contact at 320 - 38 = 282; 20 px below the door row
    assert.ok(doorCatchVelocity(small(282, 100), { x: SPEED, y: 0 }, R, [EAST]).y < 0);
    assert.equal(doorCatchVelocity(small(279, 100), { x: SPEED, y: 0 }, R, [EAST]), null, 'the standard box position is 3+ px off');
    // North push: y = 32 + 35; south push: y = 32 + 21
    assert.ok(doorCatchVelocity(small(68, 67), { x: 0, y: -SPEED }, U, [NORTH]).x < 0);
    assert.ok(doorCatchVelocity(small(68, 53), { x: 0, y: SPEED }, D, [NORTH]).x < 0);
    assert.equal(doorCatchVelocity(small(68, 51), { x: 0, y: SPEED }, D, [NORTH]), null);
});
