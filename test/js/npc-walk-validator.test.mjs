// scripts/validate_scenario.rb check_npc_walk and check_npc_pop
// (docs/agents/NPC_WALK_IN_OUT_PLAN.md section 8): the shape of walkIn/walkOut, the rooms and
// tiles they name, the clash with setVisible/patrolOverride, and the "pop" check for a visible
// NPC shown or hidden in place by setVisible.
// Run with: node test/js/npc-walk-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

if (rubySync(['--version']).status !== 0 && process.env.CI) {
    test('ruby is available (required under CI)', () => {
        assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
    });
}

function run(fn, scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(${fn}(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const walk = (sc) => run('check_npc_walk', sc);
const pop = (sc) => run('check_npc_pop', sc);
const reach = (sc) => run('check_walk_target_rooms_reachable', sc);
const has = (list, frag) => list.some((s) => s.includes(frag));
const errors = (list) => list.filter((s) => s.startsWith('❌'));

// hall (the NPC's room) with a free room north, a gate room east that names sam, a gate room
// south that does not, a locked room west and an unconnected room
function scenario(mapping, npcExtra = {}) {
    return {
        startRoom: 'hall',
        rooms: {
            hall: {
                type: 'room_office', connections: { north: 'north_room', east: 'gate_room', south: 'closed_gate', west: 'locked_room' },
                doors: [
                    { connectedRoom: 'gate_room', direction: 'east', gate: { openFor: ['sam'] } },
                    { connectedRoom: 'closed_gate', direction: 'south', gate: { openFor: ['other'] } }
                ],
                npcs: [{ id: 'sam', npcType: 'person', position: { x: 4, y: 4 }, eventMappings: [{ eventPattern: 'go', ...mapping }], ...npcExtra }]
            },
            north_room: { type: 'room_office', connections: { south: 'hall' } },
            gate_room: { type: 'room_office', connections: { west: 'hall' } },
            closed_gate: { type: 'room_office', connections: { north: 'hall' } },
            locked_room: { type: 'room_office', connections: { east: 'hall' }, locked: true, lockType: 'key', requires: 'k' },
            far_room: { type: 'room_office', connections: {} }
        }
    };
}

test('walkIn true and walkOut true raise nothing', { skip }, () => {
    assert.deepEqual(walk(scenario({ walkIn: true })), []);
    assert.deepEqual(walk(scenario({ walkOut: true })), []);
});

test('a full walkIn and walkOut object through a connected room raise nothing', { skip }, () => {
    assert.deepEqual(walk(scenario({ walkIn: { from: 'north_room', to: { x: 4, y: 4 }, speed: 90, timeoutMs: 20000 } })), []);
    assert.deepEqual(walk(scenario({ walkOut: { to: 'north_room', speed: 90 } })), []);
    assert.deepEqual(walk(scenario({ walkIn: { from: 'offscreen' } })), []);
    assert.deepEqual(walk(scenario({ walkOut: { to: { room: 'north_room', x: 3, y: 3 } } })), []);
});

test('walkIn or walkOut with setVisible or patrolOverride is an error', { skip }, () => {
    for (const other of [{ setVisible: true }, { patrolOverride: { targetTile: { x: 1, y: 1 } } }]) {
        const out = walk(scenario({ walkIn: true, ...other }));
        assert.ok(has(errors(out), 'walkIn/walkOut and'), out.join('\n'));
    }
    assert.ok(has(errors(walk(scenario({ walkOut: true, setVisible: false }))), 'setVisible'));
});

test('both walkIn and walkOut in one mapping is an error', { skip }, () => {
    assert.ok(has(errors(walk(scenario({ walkIn: true, walkOut: true }))), 'both walkIn and walkOut'));
});

test('a phone NPC cannot walk', { skip }, () => {
    const out = walk(scenario({ walkIn: true }, { npcType: 'phone' }));
    assert.ok(has(errors(out), 'phone NPC'), out.join('\n'));
});

test('bad shapes are errors', { skip }, () => {
    assert.ok(has(errors(walk(scenario({ walkIn: 'yes' }))), 'must be true or an object'));
    assert.ok(has(errors(walk(scenario({ walkIn: { fro: 'north_room' } }))), "unknown key 'fro'"));
    assert.ok(has(errors(walk(scenario({ walkOut: { from: 'north_room' } }))), "unknown key 'from'"));
    assert.ok(has(errors(walk(scenario({ walkIn: { speed: 0 } }))), 'speed'));
    assert.ok(has(errors(walk(scenario({ walkIn: { timeoutMs: -5 } }))), 'timeoutMs'));
    assert.ok(has(errors(walk(scenario({ walkIn: { to: { x: 'a', y: 1 } } }))), '/to'));
    assert.ok(has(errors(walk(scenario({ walkOut: { to: 7 } }))), 'must be a room id'));
    assert.ok(has(errors(walk(scenario({ walkOut: { to: { room: 'north_room' } } }))), '{room: roomId, x: number, y: number}'));
});

test('walkOut.endInView: true or a plain && condition, and only with a tile to end on', { skip }, () => {
    const to = { room: 'north_room', x: 3, y: 3 };
    assert.deepEqual(walk(scenario({ walkOut: { to, endInView: true } })), []);
    assert.deepEqual(walk(scenario({ walkOut: { to, endInView: "globalVars.a === 'b' && !globalVars.c" } })), []);
    assert.ok(has(errors(walk(scenario({ walkOut: { to: 'north_room', endInView: true } }))), "needs 'to' as {room, x, y}"));
    assert.ok(has(errors(walk(scenario({ walkOut: { to, endInView: false } }))), 'must be true or a condition string'));
    assert.ok(has(errors(walk(scenario({ walkOut: { to, endInView: 'globalVars.a || globalVars.b' } }))), "uses '||'"));
});

test('a room that does not exist or is not connected is an error', { skip }, () => {
    assert.ok(has(errors(walk(scenario({ walkIn: { from: 'nowhere' } }))), 'does not exist'));
    assert.ok(has(errors(walk(scenario({ walkOut: { to: 'far_room' } }))), 'not connected'));
});

test('a gate that does not name the NPC is an error; one that does is fine', { skip }, () => {
    assert.ok(has(errors(walk(scenario({ walkIn: { from: 'closed_gate' } }))), 'openFor does not list'));
    assert.deepEqual(walk(scenario({ walkIn: { from: 'gate_room' } })), []);
});

test('a locked walk target warns that the NPC only fades at the doorway', { skip }, () => {
    for (const mapping of [{ walkOut: { to: 'locked_room' } }, { walkIn: { from: 'locked_room' } },
                           { walkOut: { to: { room: 'locked_room', x: 3, y: 3 } } }]) {
        const sc = scenario(mapping);
        assert.deepEqual(errors(walk(sc)), []);
        const out = reach(sc);
        assert.equal(out.length, 1, out.join('\n'));
        assert.ok(out[0].startsWith('⚠️') && out[0].includes('lock is solved') && out[0].includes('fade in at the doorway'), out[0]);
    }
});

test('a lockless walk target, the start room and the awareness world room do not warn', { skip }, () => {
    assert.deepEqual(reach(scenario({ walkIn: { from: 'north_room' } })), []);
    assert.deepEqual(reach(scenario({ walkIn: { from: 'offscreen' } })), []);
    assert.deepEqual(reach(scenario({ walkIn: true })), []);
    // the start room, even when it is locked
    const sc = scenario({ walkOut: { to: 'locked_room' } });
    sc.startRoom = 'locked_room';
    assert.deepEqual(reach(sc), []);
    // the awareness world room
    const aw = scenario({ walkOut: { to: 'locked_room' } });
    aw.social = { awarenessEpisode: { world: { room: 'locked_room' } } };
    assert.deepEqual(reach(aw), []);
});

test('a tile outside the room is an error', { skip }, () => {
    const out = walk(scenario({ walkIn: { to: { x: 999, y: 1 } } }));
    assert.ok(has(errors(out), 'outside room'), out.join('\n'));
    assert.ok(has(errors(walk(scenario({ walkOut: { to: { room: 'north_room', x: 2, y: -1 } } }))), 'outside room'));
});

test('walkIn.to away from the NPC position is a warning', { skip }, () => {
    const out = walk(scenario({ walkIn: { to: { x: 5, y: 5 } } }));
    assert.deepEqual(errors(out), []);
    assert.ok(has(out, 'differs from the NPC\'s position'), out.join('\n'));
});

test('mappings given as a hash are checked too', { skip }, () => {
    const sc = scenario({});
    sc.rooms.hall.npcs[0].eventMappings = { go: { eventPattern: 'go', walkIn: { bogus: 1 } } };
    assert.ok(has(errors(walk(sc)), "unknown key 'bogus'"));
});

// ---- the pop check ----

test('pop: setVisible on room_entered of the NPC\'s own room is flagged, never as an error', { skip }, () => {
    const sc = scenario({ eventPattern: 'room_entered:hall', setVisible: false });
    const out = pop(sc);
    assert.equal(out.length, 1, out.join('\n'));
    assert.deepEqual(errors(out), []);
    assert.match(out[0], /pop check/);
});

test('pop: setVisible with a bark or conversation, or hiding on own arrival, is flagged', { skip }, () => {
    assert.equal(pop(scenario({ setVisible: true, bark: 'hi' })).length, 1);
    assert.equal(pop(scenario({ setVisible: true, conversationMode: 'person-chat', targetKnot: 'x' })).length, 1);
    assert.equal(pop(scenario({ eventPattern: 'npc_arrived:sam', setVisible: false })).length, 1);
});

test('pop: an identity swap, a walk, a phone NPC or a retired slot is not flagged', { skip }, () => {
    assert.deepEqual(pop(scenario({ setVisible: false })), []);
    assert.deepEqual(pop(scenario({ walkIn: true })), []);
    assert.deepEqual(pop(scenario({ eventPattern: 'room_entered:hall', setVisible: false }, { npcType: 'phone' })), []);
    assert.deepEqual(pop(scenario({ eventPattern: 'room_entered:hall', setVisible: false, _comment: 'Retired 2026: x', condition: 'data.retired_x' })), []);
});

test('pop level is WARN only when the known cases are the only hits; it is never an error', { skip }, () => {
    const src = readFileSync(join(root, 'scripts/validate_scenario.rb'), 'utf8');
    const level = src.match(/^POP_CHECK_LEVEL = :(\w+)/m)[1];
    assert.ok(['warn', 'info'].includes(level));
    const out = pop(scenario({ eventPattern: 'room_entered:hall', setVisible: false }));
    assert.ok(out[0].startsWith(level === 'warn' ? '⚠️' : 'ℹ️'), out[0]);
});

test('walkOut.openDoor: a boolean, and only with a room or a tile to open the door to', { skip }, () => {
    const to = { room: 'north_room', x: 3, y: 3 };
    assert.deepEqual(walk(scenario({ walkOut: { to, openDoor: true } })), []);
    assert.deepEqual(walk(scenario({ walkOut: { to: 'north_room', openDoor: true } })), []);
    assert.deepEqual(walk(scenario({ walkOut: { to, openDoor: false } })), []);
    assert.ok(has(errors(walk(scenario({ walkOut: { to, openDoor: 'yes' } }))), 'must be true or false'));
    assert.ok(has(errors(walk(scenario({ walkOut: { openDoor: true } }))), "needs 'to' as a room id"));
    assert.ok(has(errors(walk(scenario({ walkOut: { to: 'offscreen', openDoor: true } }))), "needs 'to' as a room id"));
    assert.ok(!has(walk(scenario({ walkOut: { to } })), 'openDoor'), 'no key: nothing said');
    assert.ok(has(errors(walk(scenario({ walkIn: { from: 'north_room', openDoor: true } }))), "unknown key 'openDoor'"), 'walk-out only');
});

test('walkIn.face: a compass name, walk-in only', { skip }, () => {
    assert.deepEqual(walk(scenario({ walkIn: { face: 'south' } })), []);
    assert.ok(has(errors(walk(scenario({ walkIn: { face: 'down' } }))), "/face' must be one of"));
    assert.ok(has(errors(walk(scenario({ walkOut: { face: 'south' } }))), "unknown key 'face'"));
});

test('walkOut.stepOff: {dx, dy, ms}, walk-out only, never with endInView', { skip }, () => {
    const to = { room: 'north_room', x: 3, y: 3 };
    const stepOff = { dx: 0, dy: 24, ms: 600 };
    assert.deepEqual(walk(scenario({ walkOut: { to, stepOff } })), []);
    assert.deepEqual(walk(scenario({ walkOut: { stepOff } })), []);
    for (const bad of [true, { dx: 'a', dy: 24, ms: 600 }, { dx: 0, dy: 24, ms: 0 }]) {
        assert.ok(has(errors(walk(scenario({ walkOut: { to, stepOff: bad } }))), "/stepOff' must be an object"), JSON.stringify(bad));
    }
    assert.deepEqual(walk(scenario({ walkOut: { to: { x: 3, y: 3 }, stepOff } })), []);
    for (const bad of ['north_room', 'offscreen', { room: 'north_room' }]) {
        assert.ok(has(errors(walk(scenario({ walkOut: { to: bad, stepOff } }))), "'to' must be a tile"), JSON.stringify(bad));
    }
    assert.ok(has(errors(walk(scenario({ walkOut: { to, stepOff, endInView: true } }))), 'stepOff and endInView'));
    assert.ok(has(errors(walk(scenario({ walkIn: { stepOff } }))), "unknown key 'stepOff'"));
});
