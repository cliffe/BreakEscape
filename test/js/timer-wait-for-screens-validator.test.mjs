// scripts/validate_scenario.rb check_engine_limits: the timer keys waitForScreens (boolean, only with
// waitUntilIdle: true) and settleMs (0-10000, only with waitForScreens: true).
// Run with: node test/js/timer-wait-for-screens-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function limits(timer) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_engine_limits(JSON.parse(STDIN.read)))`;
    const sc = { startRoom: 'hall', rooms: { hall: { type: 'room_office', connections: {} } }, timers: [{ id: 't', delayMs: 1000, setGlobal: { a: true }, ...timer }] };
    const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop()).filter((s) => s.includes('waitForScreens') || s.includes('settleMs') || s.includes('quietMs'));
}

test('no key and the right shapes raise nothing', { skip }, () => {
    assert.deepEqual(limits({ waitUntilIdle: true }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true, settleMs: 600 }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true, settleMs: 0 }), []);
});

test('wrong types and missing companions are errors', { skip }, () => {
    const err = (t, frag) => assert.ok(limits(t).some((s) => s.startsWith('❌') && s.includes(frag)), `${JSON.stringify(t)} -> ${frag}`);
    err({ waitUntilIdle: true, waitForScreens: 'yes' }, 'waitForScreens must be true or false');
    err({ waitForScreens: true }, 'waitForScreens without waitUntilIdle');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: '600' }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: 20000 }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: -1 }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, settleMs: 600 }, 'settleMs without waitForScreens');
});

function openDoorWarnings(to, far = {}, hall = {}) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_npc_walk(JSON.parse(STDIN.read)))`;
    const npc = { id: 'sam', npcType: 'person', position: { x: 4, y: 4 }, eventMappings: [{ eventPattern: 'go', walkOut: { to, openDoor: true } }] };
    const sc = { startRoom: 'hall', rooms: {
        hall: { type: 'room_office', connections: { north: 'next' }, npcs: [npc], ...hall },
        next: { type: 'room_office', connections: { south: 'hall' }, ...far },
        apart: { type: 'room_office', connections: {} } } };
    const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop()).filter((s) => s.includes('can never open a door'));
}

test('openDoor warns when no door can ever be opened, and only then', { skip }, () => {
    const tile = (room) => ({ room, x: 3, y: 3 });
    assert.deepEqual(openDoorWarnings(tile('next')), []);
    assert.deepEqual(openDoorWarnings('next'), []);
    const warns = (frag, ...args) => assert.ok(openDoorWarnings(...args).some((s) => s.startsWith('⚠️') && s.includes(frag)), frag);
    warns('own room', tile('hall'));
    warns('not connected', tile('apart'));
    warns('is locked', tile('next'), { locked: true });
    warns('is gated', tile('next'), {}, { doors: [{ connectedRoom: 'next', direction: 'north', gate: { openFor: ['sam'] } }] });
});

test('quietMs: a whole number 0-15000, on any timer', { skip }, () => {
    assert.deepEqual(limits({ quietMs: 5700 }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true, settleMs: 600, quietMs: 0 }), []);
    for (const bad of ['5700', 20000, -1, 1.5]) assert.ok(limits({ quietMs: bad }).some((x) => x.startsWith('❌') && x.includes('quietMs must be')), String(bad));
});
