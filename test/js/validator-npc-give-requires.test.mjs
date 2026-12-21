// scripts/validate_scenario.rb check_npc_give_requires (SERVER_TRUST_FIX_PLAN.md S8): an NPC itemsHeld
// entry's giveRequires is a ServerEvidence spec; koDrop is a boolean that only means something with it;
// a takeable world copy or start-kit copy of a gated item bypasses the gate. One fixture per rule, and a
// clean fixture that raises nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function check(scenario, repoRoot) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_npc_give_requires(JSON.parse(STDIN.read)${repoRoot ? `, ${JSON.stringify(repoRoot)}` : ''}))`;
    const r = rubySync(['-e', script], {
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

// ---- review R1 M2: other copies of a gated identity ------------------------------------------

test('M2: a declared grant (timer give_item) with the same id is an ERROR', { skip }, () => {
    const s = clean();
    s.timers = [{ delay: 1000, actions: [{ type: 'give_item', item: { type: 'keycard', id: 'relay_card', name: 'Relay card' } }] }];
    assertHas(errors(check(s)), 'declared grant');
});

test('R2 m1: a declared grant matching only by opens_lock is a WARNING, not an ERROR', { skip }, () => {
    const s = clean();
    held(s).opens_lock = 'vault_key';
    s.timers = [{ delay: 1000, actions: [{ type: 'give_item', item: { type: 'keycard', id: 'other_id', opens_lock: 'vault_key', name: 'Copy' } }] }];
    const out = check(s);
    assert.deepEqual(errors(out), []);
    assertHas(warnings(out), 'declared grant');
    assertHas(warnings(out), 'different item');
});

test('R2 m1: a declared grant with the same id is still an ERROR', { skip }, () => {
    const s = clean();
    s.timers = [{ delay: 1000, actions: [{ type: 'give_item', item: { type: 'keycard', id: 'relay_card', name: 'Copy' } }] }];
    assertHas(errors(check(s)), 'declared grant');
});

test('R2 m1: another NPC with a different id and the same opens_lock is a WARNING', { skip }, () => {
    const s = clean();
    held(s).opens_lock = 'vault_key';
    s.rooms.lobby.npcs.push({ id: 'other', displayName: 'Other', npcType: 'person',
        itemsHeld: [{ type: 'keycard', id: 'other_card', name: 'Other card', opens_lock: 'vault_key', takeable: true }] });
    const out = check(s);
    assert.deepEqual(errors(out), []);
    assertHas(warnings(out), 'another NPC entry without the same giveRequires');
});

test('R2 m1: an id-less pair with the same type and name is an ERROR', { skip }, () => {
    const s = clean();
    delete held(s).id;
    held(s).opens_lock = 'vault_key';
    s.rooms.lobby.npcs.push({ id: 'other', displayName: 'Other', npcType: 'person',
        itemsHeld: [{ type: 'keycard', name: 'Relay card', opens_lock: 'vault_key', takeable: true }] });
    assertHas(errors(check(s)), 'another NPC entry');
});

test('R2 m1: a takeable world object sharing only opens_lock is a WARNING; the same id is an ERROR', { skip }, () => {
    const s = clean();
    held(s).opens_lock = 'vault_key';
    s.rooms.lobby.objects.push({ type: 'keycard', id: 'floor_card', name: 'Floor card', opens_lock: 'vault_key', takeable: true });
    assert.deepEqual(errors(check(s)), []);
    assertHas(warnings(check(s)), 'rooms/lobby');
    s.rooms.lobby.objects[0].id = 'relay_card';
    assertHas(errors(check(s)), 'bypasses the gate');
});

test('R2 m1: a start-kit item sharing only opens_lock is a WARNING', { skip }, () => {
    const s = clean();
    held(s).opens_lock = 'vault_key';
    s.startItemsInInventory = [{ type: 'keycard', id: 'kit_card', name: 'Kit card', opens_lock: 'vault_key' }];
    assert.deepEqual(errors(check(s)), []);
    assertHas(warnings(check(s)), 'startItemsInInventory');
});

test('M2: another NPC holding the same id without the gate is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs.push({ id: 'other', displayName: 'Other', npcType: 'person',
        itemsHeld: [{ type: 'keycard', id: 'relay_card', name: 'Relay card', takeable: true }] });
    assertHas(errors(check(s)), 'another NPC entry without the same giveRequires');
});

test('M2: another NPC holding the same id with the same gate raises nothing', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs.push({ id: 'other', displayName: 'Other', npcType: 'person',
        itemsHeld: [{ ...held(s) }] });
    assert.deepEqual(errors(check(s)), []);
});

test('M2: an NPC-held container whose contents carry the same id is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs.push({ id: 'carrier', displayName: 'Carrier', npcType: 'person', itemsHeld: [
        { type: 'briefcase', id: 'case', name: 'Case', takeable: true, contents: [{ type: 'keycard', id: 'relay_card', name: 'Relay card' }] }] });
    assertHas(errors(check(s)), 'contents of the NPC-held container case');
});

test('M2: a flag station holding the same id is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs.push({ id: 'station', displayName: 'Station', npcType: 'person', itemsHeld: [
        { type: 'keycard', id: 'relay_card', name: 'Relay card', flagRewards: ['flag{x}'] }] });
    assertHas(errors(check(s)), 'a flag station');
});

// ---- review R1 m4 / m6: keys in places they are ignored --------------------------------------

test('m4: giveRequires on a room object is a WARNING', { skip }, () => {
    const s = clean();
    s.rooms.lobby.objects = [{ type: 'keycard', id: 'floor_card', name: 'Floor card', takeable: true, giveRequires: { unlocked: 'vault' } }];
    assertHas(warnings(check(s)), 'on a room object it gates nothing');
});

test('m4: koDrop on a nested contents entry is a WARNING', { skip }, () => {
    const s = clean();
    held(s).contents = [{ type: 'notes', id: 'inner', name: 'Inner', koDrop: true }];
    assertHas(warnings(check(s)), 'nested contents entry is ignored');
});

test('m4: giveRequires on a top-level npcs record is a WARNING', { skip }, () => {
    const s = clean();
    s.npcs = [{ id: 'ghost', itemsHeld: [{ type: 'keycard', id: 'g', name: 'G', giveRequires: { unlocked: 'vault' } }] }];
    assertHas(warnings(check(s)), 'top-level npcs record is ignored');
});

test('R4 m1: koDrop on a koImmune holder is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs[0].koImmune = true;
    held(s).koDrop = true;
    assertHas(errors(check(s)), 'cannot be knocked out');
});

test('R4 m1: koDrop on a phone NPC is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs[0].npcType = 'phone';
    held(s).koDrop = true;
    assertHas(errors(check(s)), 'cannot be knocked out');
});

test('R4 m1: koDrop on a headless record is an ERROR', { skip }, () => {
    const s = clean();
    s.social = { characters: { quill: { displayName: 'Quill', channels: { email: 'quill_mail' }, emailRecord: { storyPath: 'scenarios/x/quill_mail.ink', itemsHeld: [
        { type: 'keycard', id: 'quill_card', name: 'Card', giveRequires: { unlocked: 'vault' }, koDrop: true }
    ] } } } };
    assertHas(errors(check(s)), 'cannot be knocked out');
});

test('R4 m1: a koDrop note with text says the text is NOT withheld', { skip }, () => {
    const s = clean();
    Object.assign(held(s), { type: 'notes', text: 'secret', koDrop: true });
    const out = check(s);
    assertHas(warnings(out), 'is NOT withheld');
    assert.ok(!warnings(out).some(w => w.includes('is withheld from the client')), out.join('\n'));
});

test('m4: a gated entry with no id or opens_lock is a WARNING', { skip }, () => {
    const s = clean();
    delete held(s).id;
    assertHas(warnings(check(s)), 'no id or opens_lock');
});

test('m4: a gated notepad is a WARNING', { skip }, () => {
    const s = clean();
    held(s).type = 'notepad';
    assertHas(warnings(check(s)), 'always allowed');
});

test('m6: a gated note with text is a WARNING about the withheld text', { skip }, () => {
    const s = clean();
    Object.assign(held(s), { type: 'notes', text: 'secret' });
    assertHas(warnings(check(s)), 'withheld from the client');
});

for (const [type, key] of [['text_file', 'fileContent'], ['notes2', 'textVariants'], ['text_file', 'content'], ['notes', 'noteContent']]) {
    test(`R2 m2: a gated ${type} with ${key} is a WARNING about withheld content`, { skip }, () => {
        const s = clean();
        Object.assign(held(s), { type, [key]: 'x' });
        assertHas(warnings(check(s)), key);
    });
}

test('R3 n1: a gated keycard that only has observations raises no withheld warning', { skip }, () => {
    const s = clean();
    Object.assign(held(s), { observations: 'A plain card', observationVariants: [{ condition: 'true', value: 'x' }] });
    assert.ok(!warnings(check(s)).some(w => w.includes('withheld')));
});

test('R3 n1: a gated container whose contents hold text is a WARNING', { skip }, () => {
    const s = clean();
    Object.assign(held(s), { type: 'briefcase', contents: [{ type: 'notes', id: 'inner', name: 'Inner', text: 'x' }] });
    assertHas(warnings(check(s)), 'contents/text');
});

test('R2 m2: a gated entry with no content key raises no withheld warning', { skip }, () => {
    assert.ok(!warnings(check(clean())).some(w => w.includes('withheld')));
});

// m5: a gated give_item in a knot's leading output that no eventMapping targets can type its line before the
// server answers. Ink fixtures are written to a temp repo root.
function withInk(ink, mappings) {
    const dir = mkdtempSync(join(tmpdir(), 'gg-'));
    mkdirSync(join(dir, 'scenarios/x/ink'), { recursive: true });
    writeFileSync(join(dir, 'scenarios/x/ink/relay.ink'), ink);
    const s = clean();
    const npc = s.rooms.lobby.npcs[0];
    npc.storyPath = 'scenarios/x/ink/relay.json';
    if (mappings) npc.eventMappings = mappings;
    return check(s, dir);
}
const LEADING = '=== start ===\nHere it is.\n#give_item:keycard:relay_card\n-> hub\n=== hub ===\n+ [Bye] #exit_conversation\n    -> hub\n';

test('m5: a gated give_item in a knot leading output is a WARNING', { skip }, () => {
    const out = withInk(LEADING);
    assertHas(warnings(out), "leading output of knot 'start'");
    assertHas(warnings(out), 'relay.ink line 3');
});

test('m5: the same tag in an eventMapping target knot raises nothing', { skip }, () => {
    const out = withInk(LEADING, [{ eventPattern: 'global_variable_changed:x', targetKnot: 'start' }]);
    assert.ok(!warnings(out).some(w => w.includes('leading output')), out.join('\n'));
});

test('m5: a tag inside a choice reply raises nothing', { skip }, () => {
    const out = withInk('=== hub ===\n+ [Card?]\n    Here it is.\n    #give_item:keycard:relay_card\n    -> hub\n');
    assert.deepEqual(out, []);
});

test('m5: a tag in a hub that the start knot diverts into is a WARNING, one in a knot only a choice reaches is not', { skip }, () => {
    const hubGive = '=== start ===\nHi.\n-> hub\n=== hub ===\n#give_item:keycard:relay_card\nHere it is.\n+ [Bye]\n    -> hub\n';
    assertHas(warnings(withInk(hubGive)), "leading output of knot 'hub'");
    const resend = '=== start ===\nHi.\n-> hub\n=== hub ===\n+ [Again]\n    -> resend\n=== resend ===\n#give_item:keycard:relay_card\nHere it is.\n-> hub\n';
    assert.deepEqual(withInk(resend), []);
});

test('m5: an ungated item type or a different id raises nothing', { skip }, () => {
    assert.deepEqual(withInk('=== start ===\n#give_item:notes\nHi.\n-> END\n'), []);
    assert.deepEqual(withInk('=== start ===\n#give_item:keycard:other\nHi.\n-> END\n'), []);
});

// R1 m-1: a knot that owns choices can be re-run by a reopen after a global changes, and an event knot can
// preload as the opening when the start knot shows nothing first.
test('R1 m-1: a conditional gated give in a hub that owns choices, reached by a choice, is a WARNING', { skip }, () => {
    const hub = '=== start ===\nHi.\n+ [The card?]\n    -> card_hub\n=== card_hub ===\n{vault_open: Here it is. #give_item:keycard:relay_card}\n+ [Bye] #exit_conversation\n    -> card_hub\n';
    const out = withInk(hub);
    assertHas(warnings(out), "leading output of knot 'card_hub'");
    assertHas(warnings(out), 'owns choices');
});

test('R1 m-1: an event knot with a gated give is a WARNING when the start knot shows no text, quiet when it does', { skip }, () => {
    const mapping = [{ eventPattern: 'global_variable_changed:x', targetKnot: 'on_x' }];
    const event = '=== on_x ===\nHere it is.\n#give_item:keycard:relay_card\n-> hub\n=== hub ===\n+ [Bye] #exit_conversation\n    -> hub\n';
    const silent = '=== start ===\n-> hub\n' + event;
    const out = withInk(silent, mapping);
    assertHas(warnings(out), "leading output of knot 'on_x'");
    assertHas(warnings(out), 'preload');
    const spoken = '=== start ===\nHi there.\n-> hub\n' + event;
    assert.deepEqual(withInk(spoken, mapping), []);
});

test('koDrop on a nonCombatant holder is an ERROR (it can never be knocked out)', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs[0].nonCombatant = true;
    held(s).koDrop = true;
    assertHas(errors(check(s)), 'cannot be knocked out');
});

test('a giveRequires npcKo gate naming a nonCombatant NPC is an ERROR (never met)', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs.push({ id: 'patient', displayName: 'Patient', npcType: 'person', nonCombatant: true });
    held(s).giveRequires = { npcKo: 'patient' };
    assertHas(errors(check(s)), "the NPC cannot be KO'd");
});

test('a giveRequires npcKo gate naming an ordinary NPC is not that error', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs.push({ id: 'patient', displayName: 'Patient', npcType: 'person' });
    held(s).giveRequires = { npcKo: 'patient' };
    assert.ok(!errors(check(s)).some(e => e.includes("cannot be KO'd")), errors(check(s)).join('\n'));
});
