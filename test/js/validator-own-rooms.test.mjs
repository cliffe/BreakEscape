// Own rooms (gate.ownRoom): the validator's check_own_rooms errors, the needsKnownRooms mirror in
// validate_npc_needs.rb (an own room needs no unlock permission), and the gate split mirror.
// Run with: node test/js/validator-own-rooms.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const opts = { skip: ruby.status !== 0 && 'ruby not found' };

function run(scenario, call) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      j = JSON.parse(STDIN.read)
      puts JSON.generate(${call})`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const own = (s) => run(s, 'check_own_rooms(j, nil)');
const needs = (s) => run(s, 'ValidateNpcNeeds.check(j)').filter((x) => x.includes('ERROR') && /needsKnownRooms/.test(x));
const credit = (s) => run(s, 'check_gated_door_credit(j)');

const bed = { id: 'guest_bed', type: 'bed', affordance: { satisfies: 'rest', restores: 80, useSeconds: 20 } };
function world({ gate = {}, room = {}, npc = {}, extra = {} } = {}) {
    return {
        startRoom: 'hall',
        rooms: {
            hall: {
                type: 'room_office', connections: { north: 'guest_room' },
                doors: [{ connectedRoom: 'guest_room', direction: 'north', gate: { openFor: ['amira'], ownRoom: true, serves: ['bed'], ...gate } }],
                objects: [{ id: 'hall_chair', type: 'chair' }],
                npcs: [{ id: 'amira', needsHome: 'hall_chair', needs: { rest: { decayPerMin: 10, urgentAt: 40 } }, needsKnownRooms: { guest_room: ['rest'] }, ...npc }],
            },
            guest_room: { type: 'room_office', connections: { south: 'hall' }, locked: true, lockType: 'key', requires: 'guest_key', objects: [bed], ...room },
        },
        ...extra,
    };
}

test('clean own room: no own-room error, no needsKnownRooms error without unlockable', opts, () => {
    assert.deepEqual(own(world()).filter((x) => x.includes('ERROR')), []);
    assert.deepEqual(needs(world()), []);
});

test('an own room always splits (gate credit mirror)', opts, () => {
    const w = world({ gate: { creditOnPass: { viaPass: { setGlobal: { x: true } } } } });
    assert.ok(!credit(w).some((x) => /does not split/.test(x)), 'a creditOnPass on an own room is not "never fires"');
});

test('errors: not locked, no lockType', opts, () => {
    assert.ok(own(world({ room: { locked: false } })).some((x) => /not a locked room with a lockType/.test(x)));
    assert.ok(own(world({ room: { lockType: undefined } })).some((x) => /not a locked room with a lockType/.test(x)));
});

test('errors: empty or unknown openFor, ownRoom not a boolean', opts, () => {
    assert.ok(own(world({ gate: { openFor: [] } })).some((x) => /openFor' must name one or more/.test(x)));
    assert.ok(own(world({ gate: { openFor: ['ghost'] } })).some((x) => /names 'ghost', which is not an NPC/.test(x)));
    assert.ok(own(world({ gate: { ownRoom: 'yes' } })).some((x) => /ownRoom' must be true or false/.test(x)));
});

test('errors: bad serves', opts, () => {
    assert.ok(own(world({ gate: { serves: 'bed' } })).some((x) => /serves' must be a list/.test(x)));
    assert.ok(own(world({ gate: { serves: ['sofa'] } })).some((x) => /a named serve is one of/.test(x)));
    assert.ok(own(world({ gate: { serves: [{ restores: 5 }] } })).some((x) => /names no need/.test(x)));
    assert.ok(own(world({ gate: { serves: [{ need: 'rest', seconds: -1 }] } })).some((x) => /seconds' must be a number/.test(x)));
    assert.ok(own(world({ gate: { serves: [{ need: 'rest', colour: 1 }] } })).some((x) => /unknown key/.test(x)));
    assert.ok(own(world({ gate: { ownRoom: false } })).some((x) => /serves' is only read on an own room/.test(x)));
    assert.deepEqual(own(world({ gate: { serves: ['sink', { officeType: 'bed', seconds: 10 }, { need: 'rest' }] } })).filter((x) => x.includes('ERROR')), []);
});

test('errors: every NPC unlock route naming an own room', opts, () => {
    assert.ok(own(world({ npc: { unlockable: ['guest_room'] } })).some((x) => /lists own room 'guest_room' in unlockable/.test(x)));
    assert.ok(own(world({ npc: { eventMappings: [{ eventPattern: 'x', unlockDoor: 'guest_room' }] } })).some((x) => /unlockDoor mapping for own room/.test(x)));
    const prop = world({ extra: { workarounds: [{ do: 'prop_door', door: 'guest_room' }] } });
    assert.ok(own(prop).some((x) => /props open own room 'guest_room'/.test(x)));
});

test('error: a locked room in needsKnownRooms with no ownRoom gate on its door', opts, () => {
    const w = world({ gate: { ownRoom: undefined, serves: undefined } });
    assert.ok(own(w).some((x) => /lists locked room 'guest_room' in needsKnownRooms, but no door into it has an ownRoom gate/.test(x)));
    assert.ok(!own(world()).some((x) => /in needsKnownRooms, but/.test(x)), 'an own room is fine');
});

test('without ownRoom nothing new is reported for an ordinary gate over an unlocked room', opts, () => {
    const w = world({ gate: { ownRoom: undefined, serves: undefined }, room: { locked: false, lockType: undefined, requires: undefined } });
    assert.deepEqual(own(w), []);
});
