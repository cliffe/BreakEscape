// scripts/validate_scenario.rb check_biometric_requires_sample (SERVER_TRUST_FIX_PLAN.md S10): requiresSample
// on a biometric lock needs a print node (fingerprintOwner) for its `requires` owners.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function check(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_biometric_requires_sample(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));

function clean() {
    return {
        startRoom: 'lobby',
        rooms: {
            lobby: {
                type: 'room_office', connections: { north: 'vault' },
                objects: [
                    { type: 'office-misc-cup', id: 'mug', hasFingerprint: true, fingerprintOwner: 'Ann' },
                    { type: 'briefcase', id: 'case', locked: true, lockType: 'biometric', requires: 'Ann', requiresSample: true }
                ]
            },
            vault: { type: 'room_office', locked: true, lockType: 'biometric', requires: 'Ann', requiresSample: true,
                     connections: { south: 'lobby' }, objects: [] }
        }
    };
}

test('room and object locks whose owner has a print node raise nothing', { skip }, () => {
    assert.deepEqual(check(clean()), []);
});

test('a two-owner lock where only one owner has a print: WARNING for the other, no ERROR', { skip }, () => {
    const s = clean();
    s.rooms.vault.requires = ['Ann', 'Ruth'];
    const out = check(s);
    assert.deepEqual(errors(out), []);
    assert.equal(warnings(out).length, 1, out.join('\n'));
    assert.match(warnings(out)[0], /rooms\/vault\/requiresSample/);
    assert.match(warnings(out)[0], /'Ruth'/);
});

test('a lock where neither owner has a print node is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.vault.requires = ['Ruth', 'Bob'];
    const out = check(s);
    assert.equal(errors(out).length, 1, out.join('\n'));
    assert.match(errors(out)[0], /no `requires` owner/);
});

test('requiresSample on a lock that is not biometric is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.vault.lockType = 'key';
    const out = check(s);
    assert.equal(errors(out).length, 1, out.join('\n'));
    assert.match(errors(out)[0], /not biometric/);
});

test('a non-boolean requiresSample is an ERROR; false raises nothing', { skip }, () => {
    const s = clean();
    s.rooms.lobby.objects[1].requiresSample = 'yes';
    assert.equal(errors(check(s)).length, 1);
    s.rooms.lobby.objects[1].requiresSample = false;
    s.rooms.lobby.objects[1].lockType = 'key';
    assert.deepEqual(check(s), []);
});

test('a print parked in an author note (_ key) does not count', { skip }, () => {
    const s = clean();
    s.rooms.lobby.objects[0] = { type: 'office-misc-cup', id: 'mug', _note: { fingerprintOwner: 'Ann' } };
    const out = check(s);
    assert.equal(errors(out).length, 2, out.join('\n'));
});

// m2: the validator reads print nodes by the server's rule (Game#fingerprint_node_room)
function printElsewhere(place) {
    const s = clean();
    s.rooms.lobby.objects[0] = { type: 'office-misc-cup', id: 'mug' };
    Object.assign(s, place);
    return s;
}

test('a print reachable only through a phone NPC is an ERROR', { skip }, () => {
    const out = check(printElsewhere({ phoneNPCs: [{ id: 'p', itemsHeld: [{ type: 'notes', id: 'n', fingerprintOwner: 'Ann' }] }] }));
    assert.equal(errors(out).length, 2, out.join('\n'));
    assert.match(errors(out)[0], /no `requires` owner/);
});

test('a print on a top-level NPC with no roomId is an ERROR; with a roomId it counts', { skip }, () => {
    const item = { type: 'notes', id: 'n', fingerprintOwner: 'Ann' };
    assert.equal(errors(check(printElsewhere({ npcs: [{ id: 'x', itemsHeld: [item] }] }))).length, 2);
    assert.deepEqual(check(printElsewhere({ npcs: [{ id: 'x', roomId: 'lobby', itemsHeld: [item] }] })), []);
});

test('a print in startItemsInInventory counts (carried)', { skip }, () => {
    assert.deepEqual(check(printElsewhere({ startItemsInInventory: [{ type: 'notes', id: 'n', fingerprintOwner: 'Ann' }] })), []);
});

// R2 MINOR 4
test('a door lock whose only print sits inside that same room is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.vault.objects = [s.rooms.lobby.objects[0]];
    s.rooms.lobby.objects = [];
    const out = check(s);
    assert.equal(errors(out).length, 1, out.join('\n'));
    assert.match(errors(out)[0], /rooms\/vault\/requiresSample.*inside room 'vault'/);
});

test('a print inside the locked room plus one elsewhere is fine', { skip }, () => {
    const s = clean();
    s.rooms.vault.objects = [{ type: 'notes', id: 'n2', fingerprintOwner: 'Ann' }];
    assert.deepEqual(errors(check(s)), []);
});

function openers() {
    return {
        npc: s => { s.rooms.lobby.npcs = [{ id: 'guard', eventMappings: [{ eventPattern: 'x', unlockDoor: ['vault'] }] }]; },
        'npc unlockable': s => { s.rooms.lobby.npcs = [{ id: 'guard', unlockable: ['vault'] }]; },
        'flag reward': s => { s.rooms.lobby.objects.push({ type: 'notes', id: 'r', onRead: { type: 'unlock_door', target_room: 'vault' } }); },
        'prop_door': s => { s.rooms.lobby.npcs = [{ id: 'cleaner', workarounds: [{ do: 'prop_door', door: 'vault', prop: 'wedge' }] }]; },
        'gate openFor': s => { s.rooms.lobby.doors = [{ connectedRoom: 'vault', gate: { openFor: ['guard'] } }]; }
    };
}
for (const [name, apply] of Object.entries(openers())) {
    test(`a ${name} opening a requiresSample room is a WARNING (no ERROR)`, { skip }, () => {
        const s = clean();
        apply(s);
        const out = check(s);
        assert.deepEqual(errors(out), [], out.join('\n'));
        assert.equal(warnings(out).length, 1, out.join('\n'));
        assert.match(warnings(out)[0], /opens without a sample/);
    });
}

test('fingerprintNote: a string up to 160 characters passes the schema; longer or not text does not', { skip }, () => {
    const schema = (note) => {
        const s = clean();
        s.rooms.lobby.objects[0].fingerprintNote = note;
        const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
          puts JSON.generate(validate_json(JSON.parse(STDIN.read), ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))`;
        const r = rubySync(['-e', script], { input: JSON.stringify(s), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
        assert.equal(r.status, 0, r.stderr);
        return JSON.parse(r.stdout.trim().split('\n').pop()).filter((e) => e.includes('fingerprintNote'));
    };
    assert.deepEqual(schema('x'.repeat(160)), []);
    assert.equal(schema('x'.repeat(161)).length, 1);
    assert.equal(schema(5).length, 1);
});
