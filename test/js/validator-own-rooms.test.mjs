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

const known = /lists locked room 'guest_room' in needsKnownRooms/;

test('a locked room in needsKnownRooms with no ownRoom gate: ERROR when the mission has an own room', opts, () => {
    const w = world({ gate: { ownRoom: undefined, serves: undefined } });
    w.rooms.hall.connections.south = 'other';
    w.rooms.hall.doors.push({ connectedRoom: 'other', direction: 'south', gate: { openFor: ['amira'], ownRoom: true } });
    w.rooms.other = { type: 'room_office', connections: { north: 'hall' }, locked: true, lockType: 'key', requires: 'k', objects: [] };
    assert.ok(own(w).some((x) => x.includes('ERROR') && known.test(x) && /unlocks it for the player/.test(x)));
    assert.ok(!own(world()).some((x) => known.test(x)), 'an own room is fine');
});

test('the same with no ownRoom gate anywhere: WARNING naming the room, no error', opts, () => {
    const out = own(world({ gate: { ownRoom: undefined, serves: undefined } }));
    assert.ok(out.some((x) => x.includes('WARNING') && known.test(x) && /the visit unlocks it for the player/.test(x)));
    assert.ok(!out.some((x) => x.includes('ERROR')), out.join('\n'));
});

test('errors: ownRoom with playerMayPassIf, activeIf or enabled false', opts, () => {
    for (const [gate, key] of [[{ playerMayPassIf: 'x' }, 'playerMayPassIf'], [{ activeIf: 'x' }, 'activeIf'], [{ enabled: false }, 'enabled: false']]) {
        assert.ok(own(world({ gate })).some((x) => x.includes('ERROR') && x.includes(`both ownRoom and ${key}`)), key);
    }
    assert.ok(!own(world({ gate: { enabled: true } })).some((x) => /both ownRoom/.test(x)));
});

test('errors: a top-level NPC unlock route; a guest placed inside its own room', opts, () => {
    assert.ok(own(world({ extra: { npcs: [{ id: 'boss', unlockable: ['guest_room'] }] } })).some((x) => /lists own room 'guest_room'/.test(x)));
    assert.ok(own(world({ room: { npcs: [{ id: 'amira' }] } })).some((x) => /placed inside 'guest_room'/.test(x)));
});

test('an authored unlock_door reward and a code in its readable text are fine for an own room', opts, () => {
    const w = world({ room: { objects: [bed, { type: 'notes', readable: true, text: 'safe 4321' }] },
        extra: { reward: { type: 'unlock_door', target_room: 'guest_room' }, safe: { lockType: 'pin', requires: '4321' } } });
    assert.ok(!credit(w).some((x) => /defeats the split|server-enforced lock code/.test(x)), credit(w).join('\n'));
});

test("no 'cannot reach' warning for a bed inside the guest's own room; still one for a plain locked room", opts, () => {
    const reach = (s) => run(s, 'ValidateNpcNeeds.check(j)').filter((x) => /cannot reach|may be unloaded/.test(x));
    assert.deepEqual(reach(world({ npc: { needsKnownRooms: undefined } })), []);
    assert.ok(reach(world({ npc: { needsKnownRooms: undefined }, gate: { ownRoom: undefined, serves: undefined } })).some((x) => /cannot reach/.test(x)));
});

test('without ownRoom nothing new is reported for an ordinary gate over an unlocked room', opts, () => {
    const w = world({ gate: { ownRoom: undefined, serves: undefined }, room: { locked: false, lockType: undefined, requires: undefined } });
    assert.deepEqual(own(w), []);
});
