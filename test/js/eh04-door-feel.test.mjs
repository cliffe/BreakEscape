// The Door Steps' shake (eh04 RY36, systems/cthulhu-scenery.js createDoorFeel): a step into a wider band while the
// player is in the room shakes once; down, reduced motion, entering, a reload and other rooms shake nothing.
// Run: node test/js/eh04-door-feel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { DOOR_FEEL, doorBand, createDoorFeel } from '../../public/break_escape/js/systems/cthulhu-scenery.js';

function rig({ room = 'door_steps', level = 20, reduced = false } = {}) {
    const s = { room, level, reduced, shakes: [] };
    const feel = createDoorFeel({ room: () => s.room, level: () => s.level, reduced: () => s.reduced, shake: (k, ms) => s.shakes.push([k, ms]) });
    return { s, feel };
}

test('bands follow the leaves: shut below 35, ajar from 35, opening from 55, gaping from 80', () => {
    assert.deepEqual([0, 34, 35, 54, 55, 79, 80, 100].map((v) => doorBand(v)), [0, 0, 1, 1, 2, 2, 3, 3]);
    assert.equal(doorBand(undefined), 0);
    assert.deepEqual([...DOOR_FEEL.bands], [35, 55, 80]);
});

test('band up in the room: one short shake per step, stronger at each wider band', () => {
    const { s, feel } = rig();
    feel.tick();                                  // arrival: takes the band, no shake
    s.level = 40; assert.equal(feel.tick(), 'shake');
    assert.equal(feel.tick(), null, 'no second shake for the same band');
    s.level = 60; feel.tick();
    s.level = 85; feel.tick();
    assert.deepEqual(s.shakes, [[2, 300], [3, 350], [4, 400]]);
    for (const [, ms] of s.shakes) assert.ok(ms <= 400, 'short');
});

test('a jump of two bands shakes once, at the higher band', () => {
    const { s, feel } = rig({ level: 30 });
    feel.tick(); s.level = 60; feel.tick();
    assert.deepEqual(s.shakes, [[3, 350]]);
});

test('band down shakes nothing; the next step up shakes again', () => {
    const { s, feel } = rig({ level: 60 });
    feel.tick();
    s.level = 50; assert.equal(feel.tick(), null);
    s.level = 30; assert.equal(feel.tick(), null);
    assert.deepEqual(s.shakes, []);
    s.level = 40; assert.equal(feel.tick(), 'shake');
    assert.deepEqual(s.shakes, [[2, 300]]);
});

test('reduced motion: the band is followed, nothing shakes, and nothing shakes late when it is switched off', () => {
    const { s, feel } = rig({ reduced: true });
    feel.tick(); s.level = 60; feel.tick(); s.level = 85; feel.tick();
    assert.deepEqual(s.shakes, []);
    s.reduced = false; feel.tick();
    assert.deepEqual(s.shakes, [], 'no stored shake');
    assert.equal(feel.state().band, 3);
});

test('first time in the room, a reload into it, and coming back: the band as it stands, no shake', () => {
    const { s, feel } = rig({ level: 85 });       // a reload into door_steps at gaping
    assert.equal(feel.tick(), null);
    assert.deepEqual(s.shakes, []);
    s.room = 'basin'; feel.tick();
    s.level = 30; feel.tick();
    s.room = 'door_steps'; assert.equal(feel.tick(), null, 'walking back in shakes nothing');
    assert.deepEqual(s.shakes, []);
});

test('room left: rises elsewhere never shake, there or on return', () => {
    const { s, feel } = rig();
    feel.tick();
    s.room = 'square'; s.level = 60;
    for (let i = 0; i < 3; i++) assert.equal(feel.tick(), null);
    s.room = 'door_steps'; feel.tick();
    s.level = 85; feel.tick();
    assert.deepEqual(s.shakes, [[4, 400]], 'only the rise seen in the room');
    assert.equal(feel.state().shakes, 1);
});

test('other rooms cost one room read a tick: the level is never read there', () => {
    let reads = 0;
    const feel = createDoorFeel({ room: () => 'bridge', level: () => { reads++; return 90; }, reduced: () => false, shake: () => assert.fail('no shake') });
    for (let i = 0; i < 100; i++) feel.tick();
    assert.equal(reads, 0);
});

test('a shake that throws is contained', () => {
    const s = { level: 20 };
    const feel = createDoorFeel({ room: () => 'door_steps', level: () => s.level, reduced: () => false, shake: () => { throw new Error('x'); } });
    feel.tick(); s.level = 40;
    assert.equal(feel.tick(), 'shake');
});
