// A ground tap in the next room, past a shut door that is not locked, goes through that door
// (systems/door-tap-through.js: which door, if any). The scene's handler is in tap-pick-handler.test.mjs,
// the walk on to the tapped spot in door-walk-in.test.mjs.
// Run with: node test/js/door-tap-through.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { shutDoorForTap, beyondDoorway, openWays, openlyReachable, targetInLineWithDoor, FAR_SIDE_PX, IN_LINE_PX } from '../../public/break_escape/js/systems/door-tap-through.js';

// Player's room in the middle, one room on each side, each overlapping it by the wall strip
const RECTS = {
    a: { x: 0, y: 0, w: 320, h: 320 },
    north: { x: 0, y: -256, w: 320, h: 320 },
    south: { x: 0, y: 256, w: 320, h: 320 },
    east: { x: 320, y: 0, w: 320, h: 320 },
    west: { x: -320, y: 0, w: 320, h: 320 }
};
const AT = { north: [160, 32], south: [160, 288], east: [304, 160], west: [16, 160] };
const TAP = { north: { x: 160, y: -100 }, south: { x: 160, y: 450 }, east: { x: 450, y: 160 }, west: { x: -150, y: 160 } };
const door = (direction, extra = {}, to = direction) => {
    const [x, y] = AT[direction];
    return { x, y, active: true, scene: {}, doorProperties: { roomId: 'a', connectedRoom: to, direction, worldX: x, worldY: y, open: false, locked: false, ...extra } };
};
const ask = (tap, doors, extra = {}) => shutDoorForTap({ tap, playerRoom: 'a', doors, roomRect: (id) => RECTS[id] || null, ...extra });
const all = () => ['north', 'south', 'east', 'west'].map(d => door(d));

for (const direction of ['north', 'south', 'east', 'west']) {
    test(`${direction}: a tap in that room picks that door`, () => {
        const doors = all();
        assert.equal(ask(TAP[direction], doors), doors.find(d => d.doorProperties.direction === direction));
    });
}

test('a locked door, or one of unknown lock state, is never picked', () => {
    for (const locked of [true, undefined, null, 'false']) {
        assert.equal(ask(TAP.north, [door('north', { locked })]), null, `locked: ${locked}`);
    }
});

test('a gate is never picked: by its fields, by door-gates.js, or when that check throws', () => {
    assert.equal(ask(TAP.north, [door('north', { gate: {} })]), null);
    assert.equal(ask(TAP.north, [door('north', { gateKey: 'g' })]), null);
    assert.equal(ask(TAP.north, [door('north')], { isGate: () => true }), null);
    assert.equal(ask(TAP.north, [door('north')], { isGate: () => { throw new Error('x'); } }), null);
});

test('an open, inactive or destroyed door, or one of another room, is not picked', () => {
    assert.equal(ask(TAP.north, [door('north', { open: true })]), null);
    assert.equal(ask(TAP.north, [{ ...door('north'), active: false }]), null);
    assert.equal(ask(TAP.north, [{ ...door('north'), scene: null }]), null);
    assert.equal(ask(TAP.north, [door('north', { roomId: 'b' })]), null);
});

test('a tap in his own room (the doorway overlap too), on the near side, or past no door, is left alone', () => {
    assert.equal(ask({ x: 160, y: 40 }, [door('north')]), null, 'overlap strip');
    assert.equal(ask({ x: 160, y: 160 }, all()), null, 'own room');
    assert.equal(ask(TAP.south, [door('north')]), null, 'a room with no door to it from here');
    assert.equal(ask({ x: 900, y: 900 }, all()), null, 'no room');
    assert.equal(beyondDoorway(door('north'), { x: 160, y: 32 - FAR_SIDE_PX }), false);
    assert.equal(beyondDoorway(door('north'), { x: 160, y: 32 - FAR_SIDE_PX - 1 }), true);
});

test('an object tap (game.js tries the tap, then the object\'s middle): a tall next-room object tapped on the shared wall rows finds its door by its middle', () => {
    const doors = all();
    assert.equal(ask({ x: 100, y: 40 }, doors), null, 'the tap itself is in his own room');
    assert.equal(ask({ x: 100, y: -60 }, doors), doors[0], 'the middle of the object is past the north door');
});

test('two doors to the same room: the one nearer the tap', () => {
    const left = door('north'), right = door('north');
    left.x = left.doorProperties.worldX = 64;
    right.x = right.doorProperties.worldX = 256;
    assert.equal(ask({ x: 260, y: -100 }, [left, right]), right);
    assert.equal(ask({ x: 60, y: -100 }, [left, right]), left);
});

test('an unloaded room is found from its rect alone', () => {
    const d = door('north');
    assert.equal(ask(TAP.north, [d]), d);
    assert.equal(ask(TAP.north, [d], { roomRect: (id) => (id === 'a' ? RECTS.a : null) }), null, 'no rect, no guess');
});

// ---- already open another way ---------------------------------------------------------------------------

test('the tapped room already open from his room, directly or through others: the shut door stays shut', () => {
    const shut = door('north');
    assert.equal(ask(TAP.north, [shut], { ways: () => [['a', 'north']] }), null, 'a second, open door');
    assert.equal(ask(TAP.north, [shut], { ways: () => [['east', 'a'], ['hall', 'east'], ['north', 'hall']] }), null, 'round through two rooms');
    assert.equal(ask(TAP.north, [shut], { ways: () => [['a', 'east'], ['hall', 'north']] }), shut, 'no way through');
    assert.equal(ask(TAP.north, [shut], { ways: () => [] }), shut);
});

test('the ways are asked only once a door qualifies', () => {
    let asked = 0;
    ask({ x: 160, y: 160 }, all(), { ways: () => { asked++; return []; } });
    assert.equal(asked, 0);
});

test('openWays: opened doors, gates that let him by, and built joins; nothing else', () => {
    const rooms = {
        a: { doorSprites: [door('north', { open: true }), door('east'), door('west', { gate: {} })] },
        south: { doorSprites: [] }
    };
    const joins = { a: [{ to: 'south' }, { to: 'unbuilt' }] };
    const got = openWays({
        rooms,
        isOpenGate: (d) => !!d.doorProperties.gate,
        joinsOf: (id) => joins[id] || [],
        isBuilt: (id) => id in rooms
    });
    // 'north' and 'west' are not built here, so the open door and the open gate into them are no ways yet
    assert.deepEqual(got, [['a', 'south']]);
    const all = openWays({ rooms, isOpenGate: (d) => !!d.doorProperties.gate, joinsOf: (id) => joins[id] || [], isBuilt: (id) => id !== 'unbuilt' });
    assert.deepEqual(all, [['a', 'north'], ['a', 'west'], ['a', 'south']]);
    assert.deepEqual(openWays({ rooms, isBuilt: (id) => id !== 'a' }), [], 'the near end must be built too');
    assert.deepEqual(openWays({ rooms }), [['a', 'north']]);
    assert.equal(openlyReachable('north', 'south', all), true, 'walked either way');
    assert.equal(openlyReachable('a', 'east', all), false);
});

// R1 minor 3: a target is "just past" a locked door only in line with its opening, measured along the wall
test('targetInLineWithDoor: along the wall, bounds within IN_LINE_PX of the door centre; a person by her x or y', () => {
    const box = (left, top, w, h) => ({ getBounds: () => ({ left, top, right: left + w, bottom: top + h }) });
    const n = door('north');   // centre x 160
    assert.equal(targetInLineWithDoor(n, box(150, -80, 16, 16)), true, 'straight past it');
    assert.equal(targetInLineWithDoor(n, box(160 + IN_LINE_PX, -80, 16, 16)), true, 'its near edge at the limit');
    assert.equal(targetInLineWithDoor(n, box(160 + IN_LINE_PX + 1, -80, 16, 120)), false, 'far along a long wall');
    assert.equal(targetInLineWithDoor(n, box(0, -80, 320, 16)), true, 'a wide one spanning the doorway');
    assert.equal(targetInLineWithDoor(n, { _isNPC: true, x: 300, y: -60, ...box(240, -100, 80, 80) }), false, 'her empty frame does not count');
    const e = door('east');    // centre y 160
    assert.equal(targetInLineWithDoor(e, box(400, 150, 16, 16)), true);
    assert.equal(targetInLineWithDoor(e, box(400, 0, 16, 16)), false);
});

test('shutDoorForTap: `fits` turns a door down and the next one that fits is taken', () => {
    const near = door('north', { locked: true });
    const far = { ...door('north'), x: 300, doorProperties: { ...door('north').doorProperties, worldX: 300 } };
    const tap = { x: 170, y: -100 };
    assert.equal(ask(tap, [near, far], { allowLocked: true }), near);
    assert.equal(ask(tap, [near, far], { allowLocked: true, fits: (d) => d !== near }), far);
    assert.equal(ask(tap, [near], { allowLocked: true, fits: () => false }), null);
});
