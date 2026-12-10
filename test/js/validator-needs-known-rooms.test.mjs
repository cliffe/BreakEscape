// Stage 3 of NPC_UNLOADED_ROOM_PLAN section 5: the validator's needsKnownRooms rules.
// One fixture per error (1-7) and per warning, plus a clean one showing the "may be unloaded"
// warning gone. Run with: node test/js/validator-needs-known-rooms.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = spawnSync('ruby', ['--version']);
const opts = { skip: ruby.status !== 0 && 'ruby not found' };

function check(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_npc_needs.rb'))}
      puts JSON.generate(ValidateNpcNeeds.check(JSON.parse(STDIN.read)))`;
    const r = spawnSync('ruby', ['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const fridge = { id: 'kitchen_fridge', type: 'fridge', affordance: { satisfies: 'hunger', restores: 80, useSeconds: 15 } };
// office (home and start) -- kitchen (one door) -- store (second hop); hall is a sibling of the office
function world({ npc = {}, kitchen = {}, office = {}, rooms = {}, extra = {} } = {}) {
    return {
        startRoom: 'office',
        rooms: {
            office: {
                type: 'room_office', connections: { south: 'kitchen', east: 'hall' },
                objects: [{ id: 'ann_pc', type: 'pc' }],
                npcs: [{ id: 'ann', needsHome: 'ann_pc', needs: { hunger: { decayPerMin: 30, urgentAt: 40 } }, needsKnownRooms: { kitchen: ['hunger'] }, ...npc }],
                ...office,
            },
            kitchen: { type: 'room_office', connections: { north: 'office', south: 'store' }, objects: [fridge], ...kitchen },
            hall: { type: 'room_office', connections: { west: 'office' }, objects: [] },
            store: { type: 'room_office', connections: { north: 'kitchen' }, objects: [{ ...fridge, id: 'store_fridge' }] },
            ...rooms,
        },
        ...extra,
    };
}
const errors = list => list.filter(s => s.includes('ERROR') && /needsKnownRooms/.test(s));
const unloaded = list => list.filter(s => /may be unloaded/.test(s));

test('clean fixture: no needsKnownRooms error, and no "may be unloaded" for the known room', opts, () => {
    const out = check(world());
    assert.deepEqual(errors(out), []);
    assert.ok(!unloaded(out).some(s => s.includes("'kitchen_fridge'")), 'known room target not warned');
    assert.ok(unloaded(out).some(s => s.includes("'store_fridge'")), 'an unlisted room still is');
});

test('without needsKnownRooms the unloaded warning stays', opts, () => {
    const w = world();
    delete w.rooms.office.npcs[0].needsKnownRooms;
    assert.ok(unloaded(check(w)).some(s => s.includes("'kitchen_fridge'")));
});

test('error 1: room missing, or locked', opts, () => {
    assert.ok(errors(check(world({ npc: { needsKnownRooms: { nowhere: ['hunger'] } } }))).some(s => /'nowhere' does not exist/.test(s)));
    assert.ok(errors(check(world({ kitchen: { locked: true } }))).some(s => /is locked/.test(s)));
});

test('error 2: need not the NPC\'s, or nothing in the room satisfies it', opts, () => {
    assert.ok(errors(check(world({ npc: { needsKnownRooms: { kitchen: ['thirst'] } } }))).some(s => /'thirst', which is not one of the NPC's needs/.test(s)));
    const w = world({ npc: { needs: { hunger: { decayPerMin: 30, urgentAt: 40 }, thirst: { decayPerMin: 30, urgentAt: 40 } }, needsKnownRooms: { kitchen: ['thirst'] } } });
    w.rooms.office.objects.push({ id: 'cooler', type: 'water_cooler', affordance: { satisfies: 'thirst', restores: 50, useSeconds: 5 } });
    assert.ok(errors(check(w)).some(s => /no object in that room satisfies it/.test(s)));
});

test('error 3: not one door from home or start', opts, () => {
    const out = check(world({ npc: { needsKnownRooms: { store: ['hunger'] } } }));
    assert.ok(errors(out).some(s => /'store' is not one door/.test(s)), out.join('\n'));
});

test('error 4: the leash forbids the room', opts, () => {
    assert.ok(errors(check(world({ npc: { needsAvoidRooms: ['kitchen'] } }))).some(s => /needsAvoidRooms|in needsAvoidRooms/.test(s)));
    assert.ok(errors(check(world({ npc: { needsRooms: ['hall'] } }))).some(s => /outside needsRooms/.test(s)));
});

test('error 5: a gate on the doorway the NPC uses, either side', opts, () => {
    const gate = { enabled: true, type: 'password' };
    const own = world({ kitchen: { doors: [{ connectedRoom: 'office', gate }] } });
    assert.ok(errors(check(own)).some(s => /gated door/.test(s)));
    const other = world({ office: { doors: [{ connectedRoom: 'kitchen', gate }] } });
    assert.ok(errors(check(other)).some(s => /gated door/.test(s)));
    const toStore = world({ kitchen: { doors: [{ connectedRoom: 'store', gate }] } });
    assert.deepEqual(errors(check(toStore)), [], 'a gate on the kitchen-to-store doorway is not the NPC\'s doorway');
    const storeSide = world({ rooms: { store: { type: 'room_office', connections: { north: 'kitchen' }, objects: [], doors: [{ connectedRoom: 'kitchen', gate }] } } });
    assert.deepEqual(errors(check(storeSide)), [], 'nor is the store\'s own door back');
    const off = world({ office: { doors: [{ connectedRoom: 'kitchen', gate: { enabled: false } }] } });
    assert.deepEqual(errors(check(off)), []);
});

test('error 1b: a doors[] entry with locked: true on the NPC\'s doorway, either side', opts, () => {
    const mine = world({ office: { doors: [{ connectedRoom: 'kitchen', locked: true, lockType: 'key', requires: 'k' }] } });
    assert.ok(errors(check(mine)).some(s => /locked: true on the doorway/.test(s)), 'source-side entry');
    const back = world({ kitchen: { doors: [{ connectedRoom: 'office', locked: true, lockType: 'key', requires: 'k' }] } });
    assert.ok(errors(check(back)).some(s => /locked: true on the doorway/.test(s)), 'room-side entry');
    const elsewhere = world({ kitchen: { doors: [{ connectedRoom: 'store', locked: true, lockType: 'key', requires: 'k' }] } });
    assert.deepEqual(errors(check(elsewhere)), [], 'another doorway of the kitchen');
    const open = world({ office: { doors: [{ connectedRoom: 'kitchen', locked: false }] } });
    assert.deepEqual(errors(check(open)), []);
});

test('E-Gate: a gate on the NPC\'s doorway is allowed when the NPC is on openFor, still an error otherwise', opts, () => {
    const mk = openFor => world({ office: { doors: [{ connectedRoom: 'kitchen', gate: { enabled: true, type: 'password', openFor } }] } });
    assert.deepEqual(errors(check(mk(['ann']))), [], 'openFor names ann');
    assert.deepEqual(errors(check(mk(['ann', 'bob']))), [], 'openFor names ann among others');
    assert.ok(errors(check(mk(['bob']))).some(s => /gated door.*openFor/.test(s)), 'openFor names someone else');
    assert.ok(errors(check(mk(undefined))).some(s => /gated door/.test(s)), 'no openFor at all');
    const back = world({ kitchen: { doors: [{ connectedRoom: 'office', gate: { enabled: true, openFor: ['ann'] } }] } });
    assert.deepEqual(errors(check(back)), [], 'room-side entry, openFor ann');
});

test('E-Gate: a locked room is allowed when the NPC may unlock it (unlockable or unlockDoor mapping), else an error', opts, () => {
    assert.ok(errors(check(world({ kitchen: { locked: true } }))).some(s => /is locked/.test(s)), 'no permission');
    assert.deepEqual(errors(check(world({ kitchen: { locked: true }, npc: { unlockable: ['kitchen'] } }))), [], 'unlockable');
    assert.ok(errors(check(world({ kitchen: { locked: true }, npc: { unlockable: ['hall'] } }))).some(s => /is locked/.test(s)), 'unlockable names another room');
    const arr = { eventMappings: [{ eventPattern: 'x', unlockDoor: ['kitchen'] }] };
    assert.deepEqual(errors(check(world({ kitchen: { locked: true }, npc: arr }))), [], 'unlockDoor in an eventMappings array');
    const obj = { eventMappings: { x: { unlockDoor: 'kitchen' } } };
    assert.deepEqual(errors(check(world({ kitchen: { locked: true }, npc: obj }))), [], 'unlockDoor in an eventMappings hash');
    const wrong = { eventMappings: [{ eventPattern: 'x', unlockDoor: ['hall'] }] };
    assert.ok(errors(check(world({ kitchen: { locked: true }, npc: wrong }))).some(s => /is locked/.test(s)), 'mapping for another room');
});

test('error 6: an unlock_room task targets the room', opts, () => {
    const w = world({ extra: { objectives: [{ aims: [{ tasks: [{ taskId: 't1', type: 'unlock_room', targetRoom: 'kitchen' }] }] }] } });
    assert.ok(errors(check(w)).some(s => /unlock_room task 't1'.*never door_unlocked|unlock_room task 't1'.*never completes/.test(s)));
    const other = world({ extra: { objectives: [{ aims: [{ tasks: [{ taskId: 't1', type: 'unlock_room', targetRoom: 'store' }] }] }] } });
    assert.deepEqual(errors(check(other)), []);
});

test('error 7: door_unlocked / door_opened mappings naming the room', opts, () => {
    for (const pattern of ['door_opened', 'door_unlocked', 'door_opened:kitchen']) {
        const w = world({ extra: { eventMappings: [{ eventPattern: pattern, condition: "data.connectedRoom === 'kitchen'" }] } });
        assert.ok(errors(check(w)).some(s => /removes the door/.test(s)), pattern);
    }
    for (const condition of ["'kitchen' === data.connectedRoom", "'kitchen' == data.roomId", "['kitchen'].includes(data.connectedRoom)"]) {
        const w = world({ extra: { eventMappings: [{ eventPattern: 'door_opened', condition }] } });
        assert.ok(errors(check(w)).some(s => /removes the door/.test(s)), condition);
    }
    const otherRev = world({ extra: { eventMappings: [{ eventPattern: 'door_opened', condition: "'store' === data.connectedRoom" }] } });
    assert.deepEqual(errors(check(otherRev)), []);
    const npcMap = world({ npc: { eventMappings: [{ eventPattern: 'door_opened', condition: "data.roomId === 'kitchen'" }] } });
    assert.ok(errors(check(npcMap)).some(s => /removes the door/.test(s)), 'NPC-level mapping');
    const other = world({ extra: { eventMappings: [{ eventPattern: 'door_opened', condition: "data.connectedRoom === 'store'" }] } });
    assert.deepEqual(errors(check(other)), []);
});

// ann lives in the hall; the start room is the office, which is one door from the kitchen
function hallWorld(start, extraNpc = {}) {
    const w = world({ npc: extraNpc });
    const [ann] = w.rooms.office.npcs;
    w.rooms.office.npcs = [];
    w.rooms.hall.objects = [{ id: 'ann_pc', type: 'pc' }];
    w.rooms.hall.npcs = [ann];
    w.rooms.office.objects = [];
    w.startRoom = start;
    return w;
}

test('error 3: the start room is a source when it is within the leash reach', opts, () => {
    assert.deepEqual(errors(check(hallWorld('office'))), [], 'start office is one door from the kitchen');
    assert.ok(errors(check(hallWorld('hall'))).some(s => /'kitchen' is not one door/.test(s)), 'start = home, two hops');
    const noReach = hallWorld('office', { needsAvoidRooms: ['office'] });
    assert.ok(errors(check(noReach)).some(s => /not one door|avoid|needsAvoidRooms/.test(s)), 'start outside the leash reach');
});

test('error 4: needsPrivateTo on the room forbids an NPC not listed', opts, () => {
    assert.ok(errors(check(world({ kitchen: { needsPrivateTo: ['cook'] } }))).some(s => /private to/.test(s)));
    assert.deepEqual(errors(check(world({ kitchen: { needsPrivateTo: ['ann'] } }))), []);
});

test('warning: the known room holds NPCs', opts, () => {
    const out = check(world({ kitchen: { npcs: [{ id: 'cook' }] } }));
    assert.ok(out.some(s => /WARNING.*'kitchen' holds NPCs; opening it records them as met/.test(s)));
    assert.deepEqual(errors(out), []);
});

test('shape: needsKnownRooms must be an object of non-empty lists', opts, () => {
    assert.ok(errors(check(world({ npc: { needsKnownRooms: ['kitchen'] } }))).some(s => /must be an object/.test(s)));
    assert.ok(errors(check(world({ npc: { needsKnownRooms: { kitchen: [] } } }))).some(s => /one or more need names/.test(s)));
});

test('the real scenario test_needs_open_room: 0 errors, no unknown-field warning, known room not warned', opts, () => {
    const r = spawnSync('ruby', [join(root, 'scripts/validate_scenario.rb'), join(root, 'scenarios/test_needs_open_room/scenario.json.erb'), '--skip-ink', '--no-graph'],
        { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /0 errors/);
    assert.ok(!/needsKnownRooms/.test(r.stdout.split('\n').filter(l => /unknown|Unknown/.test(l)).join('\n')), 'no unknown field');
    assert.ok(!/target 'kitchen_fridge' is in room 'kitchen'.*unloaded/.test(r.stdout));
    assert.ok(/target 'pantry_fridge' is in room 'pantry'.*unloaded/.test(r.stdout), 'unlisted rooms still warn');
});
