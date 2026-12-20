// scripts/validate_scenario.rb check_task_complete_requires (SERVER_TRUST_FIX_PLAN.md S7): a task's
// completeRequires is a ServerEvidence spec read by complete_task! on untrusted completions. One fixture
// per rule, and a clean fixture that raises nothing.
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
      puts JSON.generate(check_task_complete_requires(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));
const assertHas = (list, frag) => assert.ok(list.some(s => s.includes(frag)), `expected "${frag}" in:\n${list.join('\n')}`);

// store_picked (manual) waits for store_room to be unlocked (a key lock, key held by nobody), and a
// global_variable_changed mapping with `value === true` completes it, so a reload can re-post it.
function clean() {
    return {
        startRoom: 'lobby',
        globalVariables: { kp_store_picked: false },
        objectives: [{ aimId: 'a', title: 'A', status: 'active', tasks: [
            { taskId: 'store_picked', title: 'Pick it', type: 'manual', status: 'active',
              completeRequires: { roomUnlocked: 'store_room' } },
            { taskId: 'other', title: 'Other', type: 'manual', status: 'active' }
        ] }],
        rooms: {
            lobby: {
                type: 'room_office', connections: { north: 'store_room' }, objects: [],
                npcs: [{ id: 'ruth', displayName: 'Ruth', npcType: 'phone',
                         eventMappings: [
                             { eventPattern: 'global_variable_changed:kp_store_picked', condition: 'value === true',
                               onceOnly: true, completeTask: 'store_picked' }
                         ] }]
            },
            store_room: {
                type: 'room_office', locked: true, lockType: 'key', requires: 'store_lock', objects: [],
                connections: { south: 'lobby' }
            }
        }
    };
}
const gated = s => s.objectives[0].tasks[0];

test('a gated task with a server-fact spec and its reconcile mapping raises nothing', { skip }, () => {
    assert.deepEqual(check(clean()), []);
});

test('a scenario with no completeRequires raises nothing', { skip }, () => {
    const s = clean();
    delete gated(s).completeRequires;
    s.rooms.lobby.npcs[0].eventMappings = [];
    assert.deepEqual(check(s), []);
});

test('a mapping on a top-level phone NPC, with completeTask as a list, also counts', { skip }, () => {
    const s = clean();
    const m = s.rooms.lobby.npcs[0].eventMappings[0];
    s.rooms.lobby.npcs = [];
    s.phoneNPCs = [{ id: 'hax', displayName: 'HaX', npcType: 'phone', eventMappings: [{ ...m, completeTask: ['other', 'store_picked'] }] }];
    assert.deepEqual(check(s), []);
});

test('an unknown kind, a missing room or an unlocked room is an ERROR (fail closed)', { skip }, () => {
    for (const spec of [{ bogusKind: 'x' }, { roomUnlocked: 'no_such_room' }, { roomUnlocked: 'lobby' }, null, []]) {
        const s = clean();
        gated(s).completeRequires = spec;
        const out = check(s);
        assert.ok(errors(out).length > 0, `${JSON.stringify(spec)}:\n${out.join('\n')}`);
        assertHas(out, 'objectives/a/tasks/store_picked/completeRequires');
    }
});

test('a spec naming its own task is an ERROR', { skip }, () => {
    const s = clean();
    gated(s).completeRequires = { anyOf: [{ roomUnlocked: 'store_room' }, { task: 'store_picked' }] };
    assertHas(errors(check(s)), 'names its own task');
});

test('completeRequires together with requireServerGlobal or refuseWhenServerGlobal is a WARNING', { skip }, () => {
    for (const key of ['requireServerGlobal', 'refuseWhenServerGlobal']) {
        const s = clean();
        gated(s)[key] = 'kp_store_picked';
        const out = check(s);
        assertHas(warnings(out), key);
        assert.equal(errors(out).length, 0, out.join('\n'));
    }
});

test('completeRequires on a server-checked task type is a WARNING', { skip }, () => {
    const s = clean();
    Object.assign(gated(s), { type: 'unlock_room', targetRoom: 'store_room' });
    const out = check(s);
    assertHas(warnings(out), 'the server already checks');
    assert.equal(errors(out).length, 0, out.join('\n'));
});

test('no global_variable_changed completeTask mapping is an ERROR', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs[0].eventMappings = [{ eventPattern: 'door_unlocked', completeTask: 'store_picked' }];
    assertHas(errors(check(s)), 'no eventMapping `global_variable_changed:<name>`');
});

test('a global mapping without `value === true` is an ERROR that names it', { skip }, () => {
    const s = clean();
    delete s.rooms.lobby.npcs[0].eventMappings[0].condition;
    const out = errors(check(s));
    assertHas(out, 'no eventMapping');
    assertHas(out, 'rooms/lobby/npcs[0]/eventMappings[0]');
});

test('a flag-locked object completing the gated task is a WARNING', { skip }, () => {
    const s = clean();
    s.rooms.lobby.objects.push({ type: 'safe', id: 'flag_safe', name: 'Safe', locked: true, lockType: 'flag',
                                 requires: 'vm:flag_1', completesTask: 'store_picked' });
    assertHas(warnings(check(s)), "flag-locked object 'flag_safe'");
});

test('a gated task completed only by the server credit is a WARNING that the key is never read', { skip }, () => {
    const s = clean();
    s.rooms.lobby.doors = [{ connectedRoom: 'store_room', direction: 'north', requires: 'badge',
                             gate: { openFor: ['ruth'], creditOnPass: { viaPass: { completeTask: 'store_picked' } } } }];
    const out = check(s);
    assertHas(warnings(out), "completes only through the server's own credit");
    assert.ok(!out.some(l => l.includes('the server already checks')), `no duplicate server-checked WARNING:\n${out.join('\n')}`);
    assert.equal(errors(out).length, 0, out.join('\n'));
});

test('a reconcile mapping in Hash form is a valid reconcile mapping (the client normalises it)', { skip }, () => {
    const s = clean();
    const { eventPattern, ...cfg } = s.rooms.lobby.npcs[0].eventMappings[0];
    s.rooms.lobby.npcs[0].eventMappings = { [eventPattern]: cfg };
    assert.deepEqual(check(s), []);
});

test('an unsaved reconcile mapping with no delayMs raises nothing (the heal fires it at once, as the live mapping would)', { skip }, () => {
    for (const edit of [m => { delete m.onceOnly; }, m => { m.conversationMode = 'person-chat'; }, m => { m.openMinigame = 'x'; }]) {
        const s = clean();
        edit(s.rooms.lobby.npcs[0].eventMappings[0]);
        assert.deepEqual(check(s), []);
    }
});

test('a delayed mapping that completes a gated task is a WARNING per mapping, saved or not', { skip }, () => {
    // Saved (onceOnly) and unsaved (no limit) both warn; so does a mixed set with one delayed unsaved sibling.
    for (const edit of [m => { m.delayMs = 5000; }, m => { m.delayMs = 5000; delete m.onceOnly; }]) {
        const s = clean();
        edit(s.rooms.lobby.npcs[0].eventMappings[0]);
        const out = check(s);
        assert.equal(errors(out).length, 0, out.join('\n'));
        assert.equal(warnings(out).filter(w => w.includes('delayMs 5000')).length, 1, out.join('\n'));
        assertHas(warnings(out), 'at once, ignoring the delay');
    }
    const mixed = clean();
    mixed.rooms.lobby.npcs[0].eventMappings.push(
        { eventPattern: 'global_variable_changed:kp_other', condition: 'value === true', completeTask: 'store_picked', delayMs: 8000 });
    const out = check(mixed);
    assert.equal(warnings(out).filter(w => w.includes('delayMs 8000')).length, 1, out.join('\n'));
    assert.equal(warnings(out).filter(w => w.includes('delayMs 5000')).length, 0);
    const zero = clean();
    zero.rooms.lobby.npcs[0].eventMappings[0].delayMs = 0;
    assert.deepEqual(check(zero), []);
});

test('a delayed endingCheck reconcile mapping gets an ending-question WARNING, not the "at once" one', { skip }, () => {
    const s = clean();
    Object.assign(s.rooms.lobby.npcs[0].eventMappings[0], { delayMs: 5000, endingCheck: true });
    const w = warnings(check(s)).filter(x => x.includes('delayMs 5000'));
    assert.equal(w.length, 1, w.join('\n'));
    assert.ok(w[0].includes('waits on the held ending question'), w[0]);
    assert.ok(!w[0].includes('at once'), w[0]);
    delete s.rooms.lobby.npcs[0].eventMappings[0].onceOnly;
    const u = warnings(check(s)).filter(x => x.includes('delayMs 5000'));
    assert.equal(u.length, 1, u.join('\n'));
    assert.ok(u[0].includes('loses that completion') && !u[0].includes('at once'), u[0]);
});

test('a delayed mapping that is not reconcile-shaped gets its own WARNING: a reload during the delay loses it', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs[0].eventMappings.push(
        { eventPattern: 'npc_used', onceOnly: true, completeTask: 'store_picked', delayMs: 3000 });
    const out = check(s);
    assert.equal(errors(out).length, 0, out.join('\n'));
    const w = warnings(out).filter(x => x.includes('delayMs 3000'));
    assert.equal(w.length, 1, out.join('\n'));
    assert.ok(w[0].includes('loses that completion'), w[0]);
    assert.ok(!w[0].includes('at once'), w[0]);
});

test('a gated task whose only completing mappings are endingCheck is a WARNING; a plain sibling clears it', { skip }, () => {
    const s = clean();
    s.rooms.lobby.npcs[0].eventMappings[0].endingCheck = true;
    const out = check(s);
    assert.equal(errors(out).length, 0, out.join('\n'));
    assertHas(warnings(out), 'carries endingCheck');
    s.rooms.lobby.npcs[0].eventMappings.push(
        { eventPattern: 'global_variable_changed:kp_other', condition: 'value === true', onceOnly: true, completeTask: 'store_picked' });
    assert.deepEqual(check(s), []);
});

test('a reconcile mapping on a non-NPC holder is an ERROR that says only NPC mappings are read', { skip }, () => {
    const s = clean();
    const m = s.rooms.lobby.npcs[0].eventMappings[0];
    s.rooms.lobby.npcs[0].eventMappings = [];
    s.rooms.lobby.objects.push({ type: 'safe', id: 'box', name: 'Box', eventMappings: [m] });
    const out = errors(check(s));
    assertHas(out, 'no eventMapping');
    assertHas(out, 'is not on an NPC');
    assertHas(out, 'rooms/lobby/objects[0]/eventMappings[0]');
});
