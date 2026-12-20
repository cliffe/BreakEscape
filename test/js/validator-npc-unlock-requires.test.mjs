// scripts/validate_scenario.rb check_npc_unlock_requires (SERVER_TRUST_FIX_PLAN.md S4): a room's
// npcUnlockRequires is a ServerEvidence spec read on the NPC door path. One fixture per rule, and a
// clean fixture that raises nothing.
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
      puts JSON.generate(check_npc_unlock_requires(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));
const assertHas = (list, frag) => assert.ok(list.some(s => s.includes(frag)), `expected "${frag}" in:\n${list.join('\n')}`);

// len (lobby) has an unlockDoor mapping for vault; vault is locked and gated on the player having
// unlocked the office, a server-written fact (the start room itself would not be evidence).
function clean() {
    return {
        startRoom: 'lobby',
        rooms: {
            lobby: {
                type: 'room_office', connections: { north: 'vault', east: 'office' }, objects: [],
                npcs: [{ id: 'len', displayName: 'Len', npcType: 'person',
                         eventMappings: [{ eventPattern: 'x', unlockDoor: 'vault' }] }]
            },
            vault: {
                type: 'room_office', locked: true, lockType: 'key', requires: 'k', objects: [],
                connections: { south: 'lobby' }, npcUnlockRequires: { roomUnlocked: 'office' }
            },
            office: {
                type: 'room_office', locked: true, lockType: 'key', requires: 'k2', objects: [],
                connections: { west: 'lobby' }
            }
        }
    };
}

test('a locked room an unlockDoor mapping names, with a server-fact spec, raises nothing', { skip }, () => {
    assert.deepEqual(check(clean()), []);
});

test('a scenario with no npcUnlockRequires raises nothing', { skip }, () => {
    const s = clean();
    delete s.rooms.vault.npcUnlockRequires;
    assert.deepEqual(check(s), []);
});

test('a spec with an unknown kind is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.vault.npcUnlockRequires = { bogusKind: 'x' };
    const out = check(s);
    assert.ok(errors(out).length > 0, out.join('\n'));
    assertHas(out, 'rooms/vault/npcUnlockRequires');
});

test('a spec naming a room that does not exist is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.vault.npcUnlockRequires = { roomUnlocked: 'no_such_room' };
    assert.ok(errors(check(s)).length > 0);
});

test('a spec naming its own room is an ERROR, alone or inside anyOf', { skip }, () => {
    const s = clean();
    s.rooms.vault.npcUnlockRequires = { roomUnlocked: 'vault' };
    assertHas(errors(check(s)), 'names its own room');
    s.rooms.vault.npcUnlockRequires = { anyOf: [{ roomUnlocked: 'office' }, { roomReached: 'vault' }] };
    assertHas(errors(check(s)), 'names its own room');
});

test('a task leaf for an unlock_room or enter_room task on the same room is an ERROR', { skip }, () => {
    for (const type of ['unlock_room', 'enter_room']) {
        const s = clean();
        s.objectives = [{ aimId: 'a', title: 'A', status: 'active', tasks: [
            { taskId: 't_vault', title: 'Vault', type, targetRoom: 'vault', status: 'active' },
            { taskId: 't_office', title: 'Office', type, targetRoom: 'office', status: 'active' }
        ] }];
        s.rooms.vault.npcUnlockRequires = { task: 't_vault' };
        assertHas(errors(check(s)), 'names its own room');
        s.rooms.vault.npcUnlockRequires = { anyOf: [{ roomUnlocked: 'office' }, { task: 't_vault' }] };
        assertHas(errors(check(s)), 'names its own room');
        // A task on another room does not name this one.
        s.rooms.vault.npcUnlockRequires = { task: 't_office' };
        assert.equal(errors(check(s)).filter(e => e.includes('names its own room')).length, 0);
    }
});

test('a spec on an unlocked room is a WARNING', { skip }, () => {
    const s = clean();
    s.rooms.vault.locked = false;
    const out = check(s);
    assertHas(warnings(out), 'is not locked');
    assert.equal(errors(out).length, 0);
});

test('a spec on a room no NPC mapping or unlockable names is a WARNING', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs[0].eventMappings = [];
    assertHas(warnings(check(s)), 'is never read');
});

test('an NPC unlockable list counts as naming the room', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs[0].eventMappings = [];
    s.rooms.lobby.npcs[0].unlockable = ['vault'];
    assert.deepEqual(check(s), []);
});
