// eh_lodge S8 tea: a needs NPC whose trip away is a player lever (it leaves a bag, desk or key unguarded)
// must have a source for the need that the needs system can see: in the NPC's own room, in the foyer
// (loaded on every route in), or in a room the NPC opens itself (needsKnownRooms). Otherwise the need parks
// "no_source" and the NPC never leaves. Hunger (food the player drops) and social_media (own phone) are
// player-driven or self-served, so they are not checked.
// Run with: node test/js/eh-lodge-needs-levers.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { cwd: root, input: erb, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);

// Rooms every route in loads before the player can act: the scenario's start room and the rooms one door
// from it, read from the scenario (the same rule the validator uses for needsKnownRooms).
const doorsOf = (roomId) => Object.values(sc.rooms[roomId]?.connections || {}).flat().filter((x) => typeof x === 'string');
assert.ok(sc.rooms[sc.startRoom], 'the scenario names a real startRoom');
const LOAD_DEPTH = 2; // quay -> porch -> foyer: the foyer is the first room past the porch, on every route in
const ALWAYS_LOADED = [sc.startRoom];
for (let d = 0, frontier = [sc.startRoom]; d < LOAD_DEPTH; d++) {
    frontier = frontier.flatMap(doorsOf).filter((r) => !ALWAYS_LOADED.includes(r));
    ALWAYS_LOADED.push(...frontier);
}
const SELF_SERVED = ['hunger', 'social_media'];
// NPCs whose absence is a lever, with the needs that must have a visible source.
const LEVERS = {
    ded_l_steward: ['tea'],
    ded_l_secretary: ['tea'],
    ded_l_menon: ['caffeine'],
    ded_l_oduya: ['fresh_air'],
    ded_l_wrona: ['fresh_air'],
    ded_l_quayle: ['tea'],
};
// Known gaps, left for the owner: the need parks until the player opens the room holding the source.
const KNOWN_GAPS = { ded_l_hargreaves: ['caffeine'] };

const walk = (o, out) => { out.push(o); (o.contents || []).forEach((c) => walk(c, out)); return out; };
const sources = {}; // need -> [room ids]
for (const [roomId, room] of Object.entries(sc.rooms)) {
    for (const o of (room.objects || []).reduce((a, x) => walk(x, a), [])) {
        for (const need of o.affordance?.satisfies || []) (sources[need] ||= []).push(roomId);
    }
}
const npcs = {};
for (const [roomId, room] of Object.entries(sc.rooms)) {
    for (const n of room.npcs || []) npcs[n.id] = { ...n, roomId };
}
// A source room counts only if it is loaded without the player's help (the NPC's own room, the room the
// scenario starts in, or a needsKnownRooms room for this need) AND the NPC may walk there (needsRooms leash).
const leashed = (npc, room) => room === npc.roomId || (npc.needsRooms || []).includes(room);
const reachable = (npc, need) => {
    const rooms = sources[need] || [];
    const known = npc.needsKnownRooms || {};
    return rooms.some((room) => leashed(npc, room)
        && (room === npc.roomId || ALWAYS_LOADED.includes(room) || (known[room] || []).includes(need)));
};

for (const [id, needs] of Object.entries(LEVERS)) {
    test(`${id}: every lever need has a source that loads with them`, () => {
        const npc = npcs[id];
        assert.ok(npc, `${id} exists`);
        for (const need of needs) {
            assert.ok(npc.needs?.[need], `${id} has the ${need} need`);
            assert.ok(reachable(npc, need), `${id} ${need}: sources in ${JSON.stringify(sources[need])}, none in ${npc.roomId}, the foyer or needsKnownRooms`);
        }
    });
}

for (const [id, needs] of Object.entries(KNOWN_GAPS)) {
    test(`${id}: documented gap still a gap (update this test when it is fixed)`, () => {
        const npc = npcs[id];
        for (const need of needs) assert.ok(!reachable(npc, need), `${id} ${need} is now reachable: move it to LEVERS`);
    });
}

test('no lever NPC lists only self-served needs', () => {
    for (const id of Object.keys(LEVERS)) {
        const names = Object.keys(npcs[id].needs || {}).filter((n) => !SELF_SERVED.includes(n));
        assert.ok(names.length > 0, `${id} has a travelling need`);
    }
});
