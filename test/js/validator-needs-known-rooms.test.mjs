// Stage 3 of NPC_UNLOADED_ROOM_PLAN section 5: the validator's needsKnownRooms rules.
// One fixture per error (1-7) and per warning, plus a clean one showing the "may be unloaded"
// warning gone. Run with: node test/js/validator-needs-known-rooms.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const opts = { skip: ruby.status !== 0 && 'ruby not found' };

function check(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_npc_needs.rb'))}
      puts JSON.generate(ValidateNpcNeeds.check(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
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

// E-Gate: the gate/locked-room route needs BOTH halves and a gate that splits the rooms.
const cloner = { id: 'cl', type: 'rfid_cloner' };
function gatedWorld({ openFor = ['ann'], gate = {}, locked = true, npc = { unlockable: ['kitchen'] }, withCloner = true, kitchen = {} } = {}) {
    const w = world({ npc, kitchen: { locked, ...kitchen }, office: { doors: [{ connectedRoom: 'kitchen', gate: { enabled: true, type: 'password', openFor, playerMayPassIf: 'pass_g', ...gate } }] } });
    if (withCloner) w.rooms.hall.objects = [cloner];
    return w;
}

test('E-Gate: both halves and a splitting gate are accepted', opts, () => {
    assert.deepEqual(errors(check(gatedWorld())), [], 'openFor + unlockable + cloner');
    assert.deepEqual(errors(check(gatedWorld({ openFor: ['ann', 'bob'] }))), [], 'openFor names ann among others');
    const back = world({ npc: { unlockable: ['kitchen'] }, kitchen: { locked: true, doors: [{ connectedRoom: 'office', gate: { enabled: true, openFor: ['ann'] } }] } });
    back.rooms.hall.objects = [cloner];
    assert.ok(errors(check(back)).some(s => /does not split the rooms/.test(s)), 'a room-side entry is not the gate the server splits on (it keys the door whose connectedRoom is the room)');
    const viaMap = gatedWorld({ npc: { eventMappings: [{ eventPattern: 'x', unlockDoor: ['kitchen'] }] } });
    assert.deepEqual(errors(check(viaMap)), [], 'unlockDoor in an eventMappings array');
    const owned = gatedWorld({ withCloner: false, gate: { playerMayPassIf: 'pass_g', creditOnPass: { viaPass: { setGlobal: { pass_g: true } } } } });
    assert.deepEqual(errors(check(owned)), [], 'a server-owned playerMayPassIf splits without a cloner');
});

test('E-Gate (R2 m1): a gate that splits only through a cloner, with no playerMayPassIf, is an error (the client cannot see room objects)', opts, () => {
    const w = gatedWorld({ gate: { playerMayPassIf: undefined } });
    assert.ok(errors(check(w)).some(s => /splits only through a room rfid_cloner/.test(s)));
    const empty = gatedWorld({ gate: { playerMayPassIf: '' } });
    assert.ok(errors(check(empty)).some(s => /splits only through a room rfid_cloner/.test(s)), 'an empty string too');
});

test('E-Gate: the gate half alone is an error (unlocked room, or no unlock permission)', opts, () => {
    assert.ok(errors(check(gatedWorld({ locked: false }))).some(s => /not locked with an unlock permission/.test(s)), 'gate over an unlocked room');
    const noPerm = errors(check(gatedWorld({ npc: {} })));
    assert.ok(noPerm.some(s => /is locked; an NPC only opens/.test(s)), 'locked room, no permission');
    assert.ok(noPerm.some(s => /not locked with an unlock permission/.test(s)), 'and the gate half is alone');
});

test('E-Gate: the lock half alone is an error (no gate on the doorway)', opts, () => {
    assert.ok(errors(check(world({ kitchen: { locked: true }, npc: { unlockable: ['kitchen'] } }))).some(s => /no gate whose openFor names the NPC/.test(s)), 'unlockable, no gate');
    const wrong = errors(check(gatedWorld({ openFor: ['bob'] })));
    assert.ok(wrong.some(s => /gated door.*openFor/.test(s)), 'a gate for someone else');
    assert.ok(errors(check(world({ kitchen: { locked: true } }))).some(s => /is locked/.test(s)), 'no permission, no gate');
    assert.ok(errors(check(world({ kitchen: { locked: true }, npc: { unlockable: ['hall'] } }))).some(s => /is locked/.test(s)), 'unlockable names another room');
    assert.ok(errors(check(world({ kitchen: { locked: true }, npc: { eventMappings: [{ eventPattern: 'x', unlockDoor: ['hall'] }] } }))).some(s => /is locked/.test(s)), 'mapping for another room');
});

test('E-Gate: a gate that does not split is an error; so is a second opener outside openFor', opts, () => {
    assert.ok(errors(check(gatedWorld({ withCloner: false }))).some(s => /does not split the rooms/.test(s)), 'no pass global, no cloner');
    assert.ok(errors(check(gatedWorld({ withCloner: false, gate: { playerMayPassIf: 'not_owned' } }))).some(s => /does not split the rooms/.test(s)), 'a pass global nothing server-owned');
    const two = gatedWorld();
    two.rooms.hall.npcs = [{ id: 'bob', unlockable: ['kitchen'] }];
    assert.ok(errors(check(two)).some(s => /does not split the rooms/.test(s)), 'bob can open it too but is not on openFor');
});

test('E-Gate: an unlockDoor in a hash-shaped eventMappings is an error (the server reads arrays only)', opts, () => {
    const out = errors(check(gatedWorld({ npc: { eventMappings: { x: { unlockDoor: ['kitchen'] } } } })));
    assert.ok(out.some(s => /hash-shaped eventMappings/.test(s)), out.join('\n'));
    assert.ok(out.some(s => /is locked; an NPC only opens/.test(s)), 'and so no permission');
});

test('error 5b: a gate with no openFor on the NPC\'s doorway is still an error', opts, () => {
    const mk = openFor => world({ office: { doors: [{ connectedRoom: 'kitchen', gate: { enabled: true, type: 'password', openFor } }] } });
    assert.ok(errors(check(mk(['bob']))).some(s => /gated door.*openFor/.test(s)), 'openFor names someone else');
    assert.ok(errors(check(mk(undefined))).some(s => /gated door/.test(s)), 'no openFor at all');
});

test('error 6: an unlock_room task targets the room', opts, () => {
    const w = world({ extra: { objectives: [{ aims: [{ tasks: [{ taskId: 't1', type: 'unlock_room', targetRoom: 'kitchen' }] }] }] } });
    assert.ok(errors(check(w)).some(s => /unlock_room task 't1'.*door_unlocked_by_npc.*without the player earning it/.test(s)));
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
    const r = rubySync([join(root, 'scripts/validate_scenario.rb'), join(root, 'scenarios/test_needs_open_room/scenario.json.erb'), '--skip-ink', '--no-graph'],
        { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /0 errors/);
    assert.ok(!/needsKnownRooms/.test(r.stdout.split('\n').filter(l => /unknown|Unknown/.test(l)).join('\n')), 'no unknown field');
    assert.ok(!/target 'kitchen_fridge' is in room 'kitchen'.*unloaded/.test(r.stdout));
    assert.ok(/target 'pantry_fridge' is in room 'pantry'.*unloaded/.test(r.stdout), 'unlisted rooms still warn');
});

// Carry lever: the needs system sees loaded rooms only, so a carry interest needs a receptacle
// (affordance.accepts the tag) in a room loaded with the NPC. Mirrors npc-needs.js listObjects and
// _carryCandidate.
const carryNoReceptacle = list => list.filter(s => /no receptacle accepting it in a room loaded with them/.test(s));
const clicker = { id: 'av_clicker', type: 'key', droppable: true, needsTag: 'av_kit' };
const cupboard = { id: 'av_cupboard', type: 'cupboard', affordance: { accepts: ['av_kit'] } };
function carryWorld({ interests = { av_kit: 5 }, office = [], foyer = [] } = {}) {
    return {
        startRoom: 'office',
        rooms: {
            office: {
                type: 'room_office', connections: { south: 'foyer' },
                objects: [{ id: 'ann_pc', type: 'pc' }, clicker, ...office],
                npcs: [{ id: 'ann', needsHome: 'ann_pc', ...(interests ? { interests } : { needs: { hunger: { decayPerMin: 30, urgentAt: 40 } } }) }],
            },
            foyer: { type: 'room_office', connections: { north: 'office' }, objects: foyer },
        },
    };
}

test('carry: the only receptacle is in another room -> warning naming both rooms', opts, () => {
    const out = carryNoReceptacle(check(carryWorld({ foyer: [cupboard] })));
    assert.equal(out.length, 1, out.join('\n'));
    assert.match(out[0], /NPC 'ann' interest 'av_kit'/);
    assert.match(out[0], /loaded with them \(office\); found only in foyer/);
});

test('carry: a receptacle in the NPC\'s room -> no warning', opts, () => {
    assert.deepEqual(carryNoReceptacle(check(carryWorld({ office: [cupboard] }))), []);
});

test('carry: no needsTag interest -> no warning', opts, () => {
    const w = carryWorld({ interests: null, foyer: [cupboard] });
    assert.deepEqual(carryNoReceptacle(check(w)), []);
});

test('carry: two receptacles, one in the NPC\'s room -> no warning', opts, () => {
    const w = carryWorld({ office: [cupboard], foyer: [{ ...cupboard, id: 'av_cupboard_2' }] });
    assert.deepEqual(carryNoReceptacle(check(w)), []);
});

test('carry: needsHome room counts as loaded with the NPC', opts, () => {
    const w = carryWorld({ foyer: [cupboard] });
    delete w.rooms.office.npcs[0].needsHome;
    w.rooms.office.npcs[0].needsHome = { room: 'foyer' };
    assert.deepEqual(carryNoReceptacle(check(w)), []);
});
