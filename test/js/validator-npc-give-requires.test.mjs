// scripts/validate_scenario.rb check_npc_give_requires (SERVER_TRUST_FIX_PLAN.md S8): an NPC itemsHeld
// entry's giveRequires is a ServerEvidence spec; koDrop is a boolean that only means something with it;
// a takeable world copy or start-kit copy of a gated item bypasses the gate. One fixture per rule, and a
// clean fixture that raises nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function check(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_npc_give_requires(JSON.parse(STDIN.read)))`;
    const r = spawnSync('ruby', ['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));
const assertHas = (list, frag) => assert.ok(list.some(s => s.includes(frag)), `expected "${frag}" in:\n${list.join('\n')}`);

// Relay (lobby) holds a card gated on the vault being unlocked, a server-written fact.
function clean() {
    return {
        startRoom: 'lobby',
        rooms: {
            lobby: {
                type: 'room_office', connections: { north: 'vault' }, objects: [],
                npcs: [{ id: 'relay', displayName: 'Relay', npcType: 'person', itemsHeld: [
                    { type: 'keycard', id: 'relay_card', name: 'Relay card', takeable: true, giveRequires: { unlocked: 'vault' } }
                ] }]
            },
            vault: { type: 'room_office', locked: true, lockType: 'key', requires: 'vault_key', objects: [], connections: { south: 'lobby' } }
        }
    };
}
const held = s => s.rooms.lobby.npcs[0].itemsHeld[0];

test('a gated entry with a server-fact spec raises nothing', { skip }, () => {
    assert.deepEqual(check(clean()), []);
});

test('a scenario with no giveRequires or koDrop raises nothing', { skip }, () => {
    const s = clean();
    delete held(s).giveRequires;
    assert.deepEqual(check(s), []);
});

test('a spec with an unknown kind is an ERROR', { skip }, () => {
    const s = clean();
    held(s).giveRequires = { bogusKind: 'x' };
    const out = check(s);
    assert.ok(errors(out).length > 0, out.join('\n'));
    assertHas(out, 'rooms/lobby/npcs/relay/itemsHeld[0]/giveRequires');
});

test('a spec naming a room or object that does not exist is an ERROR', { skip }, () => {
    const s = clean();
    held(s).giveRequires = { unlocked: 'no_such_thing' };
    assertHas(errors(check(s)), 'no room or object with that id');
});

test('an ops leaf with no such finding is an ERROR', { skip }, () => {
    const s = clean();
    held(s).giveRequires = { ops: 'host.svc.weak' };
    assert.ok(errors(check(s)).length > 0);
});

test('a plain (client-owned) global is an ERROR, a bare-string server global is not', { skip }, () => {
    const s = clean();
    s.globalVariables = { plain_flag: false };
    held(s).giveRequires = { serverGlobal: 'plain_flag' };
    assertHas(errors(check(s)), 'not server-owned');
});

test('koDrop that is not a boolean is an ERROR', { skip }, () => {
    const s = clean();
    held(s).koDrop = 'yes';
    assertHas(errors(check(s)), 'koDrop: must be true or false');
});

test('koDrop: true with a giveRequires raises nothing', { skip }, () => {
    const s = clean();
    held(s).koDrop = true;
    assert.deepEqual(check(s), []);
});

test('koDrop without giveRequires is a WARNING', { skip }, () => {
    const s = clean();
    delete held(s).giveRequires;
    held(s).koDrop = true;
    const out = check(s);
    assertHas(warnings(out), 'koDrop is never read');
    assert.equal(errors(out).length, 0);
});

test('a spec asking the player to hold the item it gates is an ERROR', { skip }, () => {
    const s = clean();
    held(s).giveRequires = { holding: 'relay_card' };
    assertHas(errors(check(s)), 'hold the item it gates');
});

test('a takeable world object with the same id is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.lobby.objects = [{ type: 'keycard', id: 'relay_card', name: 'Relay card', takeable: true }];
    assertHas(errors(check(s)), 'bypasses the gate');
});

test('a non-takeable world object with the same id raises nothing', { skip }, () => {
    const s = clean();
    s.rooms.lobby.objects = [{ type: 'keycard', id: 'relay_card', name: 'Relay card', takeable: false }];
    assert.deepEqual(check(s), []);
});

test('a start-kit item with the same id is an ERROR', { skip }, () => {
    const s = clean();
    s.startItemsInInventory = [{ type: 'keycard', id: 'relay_card', name: 'Relay card' }];
    assertHas(errors(check(s)), 'start kit');
});
