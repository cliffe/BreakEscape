// KO respawn beside the fight: the pure module (core/ko-respawn.js, no imports).
// Run with: node --test test/js/ko-respawn.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const M = await import(pathToFileURL(join(here, '../../public/break_escape/js/core/ko-respawn.js')).href);

// lobby -n-> hall -n-> arena -e-> annex ; hall -e-> office ; far is a chain beyond annex
const rooms = {
    lobby: { connections: { north: 'hall' } },
    hall: { connections: { south: 'lobby', north: 'arena', east: 'office' } },
    arena: { connections: { south: 'hall', east: 'annex' } },
    office: { connections: { west: 'hall' } },
    annex: { connections: { west: 'arena', east: ['far', 'other'] } },
    far: { connections: { west: 'annex' } },
    other: { connections: { west: 'annex' } },
    orphan: {}
};
const scenario = { rooms };
const all = Object.keys(rooms);

test('neighboursOf: both ways and list connections', () => {
    assert.deepEqual(M.neighboursOf(rooms, 'hall'), ['lobby', 'arena', 'office']);
    assert.deepEqual(M.neighboursOf(rooms, 'annex'), ['arena', 'far', 'other']);
    // one-way link: only arena names x
    const oneWay = { a: { connections: { north: 'b' } }, b: {} };
    assert.deepEqual(M.neighboursOf(oneWay, 'b'), ['a']);
    assert.deepEqual(M.neighboursOf(oneWay, 'a'), ['b']);
    assert.deepEqual(M.neighboursOf(rooms, 'nope'), []);
    assert.deepEqual(M.neighboursOf(rooms, 'orphan'), []);
});

test('fightRoomsAt: in a room, in a doorway, no sprite fallback', () => {
    assert.deepEqual(M.fightRoomsAt({ currentRoom: 'hall', lastRoom: 'lobby' }), ['hall']);
    assert.deepEqual(M.fightRoomsAt({ currentRoom: '', lastRoom: 'hall', doorwayRooms: ['hall', 'arena'] }), ['hall', 'arena']);
    // return trip: lastRoom holds no sprite for the doorway, the pair came from another room's sprite
    assert.deepEqual(M.fightRoomsAt({ currentRoom: '', lastRoom: 'arena', doorwayRooms: ['hall', 'arena'] }), ['arena', 'hall']);
    assert.deepEqual(M.fightRoomsAt({ currentRoom: '', lastRoom: 'hall', doorwayRooms: [] }), ['hall']);
    assert.deepEqual(M.fightRoomsAt({ currentRoom: '', lastRoom: 'hall' }), ['hall']);
    // the wake room is never either room of the pair
    const fights = M.fightRoomsAt({ currentRoom: '', lastRoom: 'arena', doorwayRooms: ['hall', 'arena'] });
    const got = M.wakeCandidates({ scenario, fightRooms: fights, trail: ['lobby', 'hall', 'arena'], npcs: [], servedRooms: all, knownRooms: all });
    for (const f of fights) assert.ok(!got.includes(f));
});

test('unsafeRooms: post and route rooms; calm or KO adds none; a currentRoom field is ignored', () => {
    assert.deepEqual(M.unsafeRooms([{ id: 'a', postRoom: 'office', routeRooms: ['arena', 'office'], willBeHostile: true }]),
        ['office', 'arena']);
    assert.deepEqual(M.unsafeRooms([{ id: 'a', postRoom: 'office', currentRoom: 'hall', routeRooms: [], willBeHostile: true }]), ['office']);
    assert.deepEqual(M.unsafeRooms([{ id: 'b', postRoom: 'office', routeRooms: ['arena'], willBeHostile: false }]), []);
    assert.deepEqual(M.unsafeRooms([]), []);
    assert.deepEqual(M.unsafeRooms(null), []);
});

const base = { scenario, fightRooms: ['hall'], npcs: [], servedRooms: all, knownRooms: all };

test('candidate order step 1: the newest trail neighbour leads', () => {
    assert.deepEqual(M.wakeCandidates({ ...base, trail: ['office', 'lobby', 'hall'] }), ['lobby', 'office', 'arena'].filter((x) => x !== 'arena').concat(['arena']));
});

test('step 2: other trail neighbours newest first, then step 4 non-trail neighbours in scenario order', () => {
    assert.deepEqual(M.wakeCandidates({ ...base, trail: ['arena', 'lobby', 'hall'] }), ['lobby', 'arena', 'office']);
    assert.deepEqual(M.wakeCandidates({ ...base, trail: ['lobby', 'hall'] }), ['lobby', 'arena', 'office']);
});

test('step 3: wider search over trail rooms only, nearest first, ties newest', () => {
    const s = { ...base, fightRooms: ['annex'], trail: ['lobby', 'far', 'other', 'hall', 'annex'], servedRooms: all, knownRooms: all };
    // annex neighbours: arena (not on trail), far, other (on trail); hall is 2 steps, lobby 3
    assert.deepEqual(M.wakeCandidates(s), ['other', 'far', 'hall', 'lobby']);
    // beyond three steps is out
    const chain = { rooms: { a: { connections: { e: 'b' } }, b: { connections: { e: 'c' } }, c: { connections: { e: 'd' } }, d: { connections: { e: 'e' } }, e: {} } };
    const got = M.wakeCandidates({ scenario: chain, fightRooms: ['e'], trail: ['a', 'e'], npcs: [], servedRooms: ['a', 'e'], knownRooms: Object.keys(chain.rooms) });
    assert.deepEqual(got, [], 'a is four steps away');
});

test('fight rooms never returned, dedupe, cap at 4', () => {
    const got = M.wakeCandidates({ ...base, fightRooms: ['hall', 'arena'], trail: ['arena', 'hall', 'lobby', 'office', 'lobby'] });
    assert.ok(!got.includes('hall') && !got.includes('arena'));
    assert.equal(new Set(got).size, got.length);
    const wide = { rooms: { f: { connections: { a: 'n1', b: 'n2', c: 'n3', d: 'n4', e: 'n5', g: 'n6' } }, n1: {}, n2: {}, n3: {}, n4: {}, n5: {}, n6: {} } };
    const ids = Object.keys(wide.rooms);
    assert.equal(M.wakeCandidates({ scenario: wide, fightRooms: ['f'], trail: [], npcs: [], servedRooms: ids, knownRooms: ids }).length, 4);
});

test('unserved, unknown-NPC and unsafe neighbours are skipped; served room with hasPresentNpc false counts', () => {
    const t = ['lobby', 'hall'];
    assert.deepEqual(M.wakeCandidates({ ...base, trail: t, servedRooms: ['hall', 'lobby'], knownRooms: all }), ['lobby']);
    assert.deepEqual(M.wakeCandidates({ ...base, trail: t, servedRooms: all, knownRooms: ['hall', 'office', 'arena'] }), ['arena', 'office']);
    const npcs = [{ id: 'k', postRoom: 'office', routeRooms: ['hall'], willBeHostile: true }]; // patrols through hall
    assert.deepEqual(M.wakeCandidates({ ...base, trail: ['lobby', 'office', 'hall'], npcs }), ['lobby', 'arena']);
    // the knownRooms set may be a Set
    assert.deepEqual(M.wakeCandidates({ ...base, trail: t, servedRooms: new Set(['lobby']), knownRooms: new Set(['lobby']) }), ['lobby']);
});

test('combat.koRespawn start gives { start: true }; no fight room gives []', () => {
    assert.deepEqual(M.wakeCandidates({ ...base, scenario: { ...scenario, combat: { koRespawn: 'start' } }, trail: ['lobby'] }), { start: true });
    assert.deepEqual(M.wakeCandidates({ ...base, scenario: { ...scenario, combat: { koRespawn: 'nearby' } }, trail: ['lobby', 'hall'] }), ['lobby', 'arena', 'office']);
    assert.deepEqual(M.wakeCandidates({ ...base, fightRooms: [], trail: ['lobby'] }), []);
});

test('willBeHostileAfterReset matches the reset rule row by row', () => {
    const w = M.willBeHostileAfterReset;
    assert.equal(w({ hasState: false, startHostile: true }), true);
    assert.equal(w({ hasState: false, startHostile: false }), false);
    assert.equal(w({ hasState: true, isHostile: false, startHostile: true }), false, 'calm stays calm');
    assert.equal(w({ hasState: true, isHostile: true, isKO: true, keepHostile: true }), false, 'KO stays down');
    assert.equal(w({ hasState: true, isHostile: true, keepHostile: false }), false);
    assert.equal(w({ hasState: true, isHostile: true, keepHostile: true }), true);
    assert.equal(w({ hasState: true, isHostile: true, startHostile: true }), true);
    assert.equal(w({ hasState: true, isHostile: true, hasBehavior: false, onKeepList: true }), true);
    assert.equal(w({ hasState: true, isHostile: true, hasBehavior: false, onKeepList: false, startHostile: true }), false);
});

test('usableWakeRooms drops junk, duplicates and prototype names', () => {
    const roomPositions = { hall: {}, lobby: {}, annex: {} };
    const scenarioRooms = { hall: {}, lobby: {}, annex: {}, office: {} };
    const ids = ['hall', 5, null, 'hall', 'office', 'no_such', 'constructor', 'toString', '__proto__', 'lobby', 'annex'];
    assert.deepEqual(M.usableWakeRooms(ids, { scenarioRooms, roomPositions }), ['hall', 'lobby', 'annex']);
    assert.deepEqual(M.usableWakeRooms('hall', { scenarioRooms, roomPositions }), []);
    const many = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((k) => [k, {}]));
    assert.equal(M.usableWakeRooms(Object.keys(many), { scenarioRooms: many, roomPositions: many }).length, 4);
});

// chooseBootRoom
const positions = { lobby: 1, hall: 1, arena: 1, annex: 1, vault: 1 };
const ok = (id) => ({ ok: true, status: 200, id });
const refuse = { ok: false, status: 403 };
function fetcher(plan, calls = []) {
    return async (id) => {
        calls.push(id);
        const v = plan[id];
        if (v === 'throw') throw new Error('network');
        return v || refuse;
    };
}
const args = (over = {}) => ({ checkpoint: null, koRooms: [], resumeAt: null, startRoom: 'lobby', roomPositions: positions, ...over });

test('chooseBootRoom: a room missing from roomPositions is skipped with no fetch', async () => {
    const calls = [];
    const r = await M.chooseBootRoom(args({ koRooms: ['ghost'], checkpoint: { room: 'ghost2', x: 1, y: 1 }, resumeAt: { room: 'ghost3', x: 1, y: 1 }, fetchRoom: fetcher({ lobby: ok('lobby') }, calls) }));
    assert.equal(r.mode, 'start');
    assert.deepEqual(calls, ['lobby']);
});

test('chooseBootRoom: a rejecting fetch on a KO room moves to the next; on the checkpoint, to the KO rooms', async () => {
    let r = await M.chooseBootRoom(args({ koRooms: ['hall', 'arena'], fetchRoom: fetcher({ hall: 'throw', arena: ok('arena') }) }));
    assert.equal(r.roomId, 'arena'); assert.equal(r.mode, 'ko');
    r = await M.chooseBootRoom(args({ checkpoint: { room: 'vault', x: 1, y: 1 }, koRooms: ['hall'], fetchRoom: fetcher({ vault: 'throw', hall: ok('hall') }) }));
    assert.equal(r.roomId, 'hall'); assert.equal(r.mode, 'ko');
});

test('chooseBootRoom: a rejecting start-room fetch rethrows', async () => {
    await assert.rejects(M.chooseBootRoom(args({ koRooms: ['hall'], fetchRoom: fetcher({ hall: refuse, lobby: 'throw' }) })), /network/);
});

test('chooseBootRoom: checkpoint wins, then KO rooms in order, then resumeAt room, then start', async () => {
    const cp = { room: 'vault', x: 2, y: 3 };
    let r = await M.chooseBootRoom(args({ checkpoint: cp, koRooms: ['hall'], fetchRoom: fetcher({ vault: ok('v'), hall: ok('h') }) }));
    assert.equal(r.mode, 'checkpoint'); assert.equal(r.roomId, 'vault'); assert.equal(r.loadFollowsRespawn, true); assert.equal(r.resumeAt, null);

    r = await M.chooseBootRoom(args({ checkpoint: cp, koRooms: ['hall'], fetchRoom: fetcher({ hall: ok('h') }) }));
    assert.equal(r.mode, 'ko'); assert.equal(r.roomId, 'hall');

    r = await M.chooseBootRoom(args({ koRooms: ['hall', 'arena'], fetchRoom: fetcher({ arena: ok('a') }) }));
    assert.equal(r.roomId, 'arena', 'first KO room 403 then the second');

    const resumeAt = { room: 'annex', x: 4, y: 4 };
    r = await M.chooseBootRoom(args({ koRooms: ['hall', 'arena'], resumeAt, fetchRoom: fetcher({ annex: ok('x') }) }));
    assert.equal(r.mode, 'resume'); assert.equal(r.roomId, 'annex'); assert.equal(r.resumeAt, resumeAt); assert.equal(r.loadFollowsRespawn, false);

    r = await M.chooseBootRoom(args({ koRooms: ['hall', 'arena'], resumeAt, fetchRoom: fetcher({ lobby: ok('l') }) }));
    assert.equal(r.mode, 'start'); assert.equal(r.roomId, 'lobby'); assert.equal(r.resumeAt, null, 'a refused resume room is dropped'); assert.equal(r.loadFollowsRespawn, false);
});

test('chooseBootRoom: KO win nulls resumeAt; a room-less resumeAt stays when no KO room is served', async () => {
    const roomless = { x: 5, y: 6 };
    let r = await M.chooseBootRoom(args({ koRooms: ['hall'], resumeAt: roomless, fetchRoom: fetcher({ hall: ok('h') }) }));
    assert.equal(r.mode, 'ko'); assert.equal(r.resumeAt, null);
    r = await M.chooseBootRoom(args({ koRooms: ['hall'], resumeAt: roomless, fetchRoom: fetcher({ lobby: ok('l') }) }));
    assert.equal(r.mode, 'start'); assert.equal(r.resumeAt, roomless);
});

test('chooseBootRoom: a failed start fetch returns the failing response', async () => {
    const r = await M.chooseBootRoom(args({ fetchRoom: fetcher({}) }));
    assert.equal(r.mode, 'start'); assert.equal(r.response.ok, false);
});

test('spawnBesideDoor: four directions and clamping', () => {
    const floor = { left: 0, right: 320, top: 0, bottom: 288 };
    const at = (direction, x, y) => M.spawnBesideDoor({ door: { x, y, direction }, floor, insetPx: 48 });
    assert.deepEqual(at('north', 160, 0), { x: 160, y: 48 });
    assert.deepEqual(at('south', 160, 288), { x: 160, y: 240 });
    assert.deepEqual(at('east', 320, 144), { x: 272, y: 144 });
    assert.deepEqual(at('west', 0, 144), { x: 48, y: 144 });
    assert.deepEqual(at('north', -40, -20).x, 0, 'clamped left');
    assert.deepEqual(M.spawnBesideDoor({ door: { x: 500, y: 500, direction: 'north' }, floor, insetPx: 10 }), { x: 320, y: 288 });
    assert.deepEqual(M.floorCentre(floor), { x: 160, y: 144 });
});

function memStore() {
    const m = new Map();
    return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test('KO spot storage: round trip, other gameId ignored, take removes, bad JSON ignored', () => {
    const s = memStore();
    assert.equal(M.saveKoSpot({ fightRooms: ['arena'], rooms: ['hall'] }, s, 7), true);
    assert.deepEqual(M.takeKoSpot(s, 7), { fightRooms: ['arena'], rooms: ['hall'] });
    assert.equal(s.m.size, 0, 'take removes');
    assert.equal(M.takeKoSpot(s, 7), null);

    M.saveKoSpot({ fightRooms: ['arena'], rooms: ['hall'] }, s, 7);
    assert.equal(M.takeKoSpot(s, 8), null, 'another game');
    assert.equal(s.m.size, 0, 'removed anyway');

    s.setItem('break_escape_ko_respawn', '{not json');
    assert.equal(M.takeKoSpot(s, 7), null);
    assert.equal(s.m.size, 0);
    s.setItem('break_escape_ko_respawn', JSON.stringify({ gameId: '7', fightRooms: 'x', rooms: 5 }));
    assert.deepEqual(M.takeKoSpot(s, 7), { fightRooms: [], rooms: [] });
});

test('createKoTrail: order and dedupe from room_entered', () => {
    const handlers = {};
    const dispatcher = { on: (name, fn) => { handlers[name] = fn; } };
    const t = M.createKoTrail(dispatcher);
    t.push('lobby');
    handlers.room_entered({ roomId: 'hall' });
    handlers.room_entered({ roomId: 'office' });
    handlers.room_entered({ roomId: 'hall' });
    handlers.room_entered({});
    assert.deepEqual(t.trail(), ['lobby', 'office', 'hall']);
    assert.doesNotThrow(() => M.createKoTrail(null));
});

test('npcWakeEntry: where the sprite stands mid-fight no longer changes the wake rooms (card vs boot mismatch, beat C)', () => {
    // fight in office; the keeper (post: office) chased the player to the door, so its sprite was in hall when the card showed
    const keeper = { id: 'keeper', hasState: true, isHostile: true, isKO: false, startHostile: false, hasBehavior: true, keepHostile: true, postRoom: 'office', routeRooms: [] };
    const base = { scenario, fightRooms: ['office'], trail: ['lobby', 'hall', 'office'], servedRooms: ['lobby', 'hall', 'office'], knownRooms: all };
    const preview = M.wakeCandidates({ ...base, npcs: [M.npcWakeEntry({ ...keeper, afterReset: false, spriteRoom: 'hall' })] });
    const capture = M.wakeCandidates({ ...base, npcs: [M.npcWakeEntry({ ...keeper, afterReset: true, spriteRoom: 'office' })] });
    assert.deepEqual(preview, ['hall', 'lobby']);
    assert.deepEqual(preview, capture);
    // the entry carries no sprite room at all
    assert.equal('currentRoom' in M.npcWakeEntry({ ...keeper, afterReset: false, spriteRoom: 'hall' }), false);
});

// The preview rule against the real npc-hostile.js reset (all 128 combinations): test/js/npc-respawn-reset.test.mjs.

function makeWake(live, calls = {}) {
    const saved = [];
    const kw = M.createKoWake({
        read: () => ({ scenario, fightRooms: live.fightRooms, trail: live.trail, npcs: live.npcs, servedRooms: live.served, knownRooms: all }),
        startOnly: () => live.startOnly === true,
        hasCheckpoint: () => live.checkpoint === true,
        saveSpot: (spot) => saved.push(spot),
        onResult: (kind, inputs, got, used) => (calls.log || []).push([kind, used])
    });
    return { kw, saved };
}
const keeperEntry = (over = {}) => ({ id: 'keeper', willBeHostile: true, postRoom: 'office', routeRooms: [], ...over });

test('createKoWake: the card and the press agree when the fight rooms change between show() and the press', () => {
    const live = { fightRooms: ['office'], trail: ['lobby', 'hall', 'office'], served: ['lobby', 'hall', 'office'], npcs: [keeperEntry()] };
    const { kw, saved } = makeWake(live);
    assert.equal(kw.snapshot(), true);
    // knockback slides the player into hall, then the KO'd body is read at the doorway: the live fight set is now different
    live.fightRooms = ['hall'];
    live.trail = ['lobby', 'hall'];
    assert.equal(kw.preview(), true, 'the card says nearby');
    live.fightRooms = ['hall', 'office']; // and again before the press
    kw.capture();
    assert.deepEqual(saved, [{ fightRooms: ['office'], rooms: ['hall', 'lobby'] }], 'the boot saves what the card previewed');
    // without the snapshot the same drift would have picked another room (the failure the snapshot closes)
    const drift = makeWake({ ...live, fightRooms: ['hall'], trail: ['lobby', 'hall'] });
    drift.kw.capture();
    assert.deepEqual(drift.saved[0].rooms, ['lobby']);
});

test('createKoWake: the card and the press agree when an NPC turns calm or hostile after the KO', () => {
    const live = { fightRooms: ['office'], trail: ['lobby', 'hall', 'office'], served: ['lobby', 'hall', 'office'], npcs: [keeperEntry({ willBeHostile: false })] };
    const { kw, saved } = makeWake(live);
    kw.snapshot();
    // the reset or a deduction handler makes the keeper (and a second NPC posted in hall) hostile after the snapshot
    live.npcs = [keeperEntry(), { id: 'guard', willBeHostile: true, postRoom: 'hall', routeRooms: [] }];
    const card = kw.preview();
    kw.capture();
    assert.equal(card, true);
    assert.deepEqual(saved[0].rooms, ['hall', 'lobby'], 'hall was safe when the KO happened and the card said so');
});

test('createKoWake: an empty preview stays empty at the press, so the card "at the start" matches the boot', () => {
    const live = { fightRooms: ['office'], trail: ['office'], served: ['office'], npcs: [keeperEntry()] };
    const { kw, saved } = makeWake(live);
    kw.snapshot();
    live.trail = ['lobby', 'hall', 'office']; live.served = ['lobby', 'hall', 'office'];
    assert.equal(kw.preview(), false);
    assert.deepEqual(kw.capture(), []);
    assert.deepEqual(saved, [], 'nothing saved, so the boot is the start');
});

test('createKoWake: no snapshot reads the live game, and a capture clears the snapshot for the next KO', () => {
    const calls = { log: [] };
    const live = { fightRooms: ['office'], trail: ['lobby', 'hall', 'office'], served: ['lobby', 'hall', 'office'], npcs: [keeperEntry()] };
    const { kw, saved } = makeWake(live, calls);
    assert.equal(kw.hasSnapshot(), false);
    assert.equal(kw.preview(), true);
    kw.snapshot();
    assert.equal(kw.hasSnapshot(), true);
    kw.capture();
    assert.equal(kw.hasSnapshot(), false);
    live.fightRooms = ['hall'];
    kw.capture();
    assert.deepEqual(calls.log, [['preview', false], ['capture', true], ['capture', false]]);
    assert.deepEqual(saved.map((s) => s.fightRooms), [['office'], ['hall']]);
});

test('createKoWake: start-only and checkpoint rules, a throwing read and a throwing logger', () => {
    const start = makeWake({ fightRooms: ['office'], trail: ['hall'], served: all, npcs: [], startOnly: true });
    assert.equal(start.kw.preview(), false);
    const cp = makeWake({ fightRooms: ['office'], trail: ['hall'], served: all, npcs: [], checkpoint: true });
    assert.equal(cp.kw.preview(), false);
    const bad = M.createKoWake({ read: () => { throw new Error('boom'); }, onResult: () => { throw new Error('log'); } });
    assert.equal(bad.snapshot(), false);
    assert.equal(bad.hasSnapshot(), false);
    const okRead = M.createKoWake({ read: () => ({ scenario, fightRooms: ['office'], trail: ['hall'], npcs: [], servedRooms: all, knownRooms: all }), onResult: () => { throw new Error('log'); } });
    assert.equal(okRead.preview(), true, 'a logger that throws does not change the answer');
});

test('createKoWake: the snapshot is a copy (later edits to the live arrays do not reach it)', () => {
    const live = { fightRooms: ['office'], trail: ['lobby', 'hall'], served: ['lobby', 'hall', 'office'], npcs: [keeperEntry({ routeRooms: ['arena'] })] };
    const { kw, saved } = makeWake(live);
    kw.snapshot();
    live.fightRooms.push('hall'); live.trail.length = 0; live.npcs[0].routeRooms.push('hall');
    kw.capture();
    assert.deepEqual(saved[0], { fightRooms: ['office'], rooms: ['hall', 'lobby'] });
});

test('koWakeSpot: with a floor, beside the door, and the face point is the door shifted by the feet offset', () => {
    const floor = { left: 0, right: 320, top: 0, bottom: 288 };
    const feetOffset = { x: 0, y: 31 }; // feet 31 px below the sprite centre
    const r = M.koWakeSpot({ origin: { x: 0, y: 0 }, floor, door: { x: 320, y: 144, direction: 'east' }, insetPx: 48, feetOffset });
    assert.deepEqual({ x: r.x, y: r.y }, { x: 272, y: 144 - 31 });
    // feet (272,144) against the door (320,144): straight east. Sprite centre (272,113) against the shifted face point: east too
    assert.deepEqual(r.face, { x: 320, y: 144 - 31 });
    const dx = r.face.x - r.x, dy = r.face.y - r.y;
    assert.ok(Math.abs(dx) > Math.abs(dy) * 2, 'facePlayerToward would pick right, not down-right');
    // the unshifted door point is what produced down-right in the live proof
    assert.ok(!(320 - r.x > Math.abs(144 - r.y) * 2), 'the old call compared the door with the sprite centre');
});

test('koWakeSpot: no floor uses the default spawn once, with no second feet offset (build review m4)', () => {
    const feetOffset = { x: 0, y: 31 };
    const r = M.koWakeSpot({ origin: { x: 100, y: 200 }, floor: null, door: null, insetPx: 48, feetOffset });
    assert.deepEqual({ x: r.x, y: r.y }, { x: 260, y: 344 }, 'the sprite centre is origin + (160, 144)');
    assert.equal(r.face, null);
    const snapped = M.koWakeSpot({ origin: { x: 100, y: 200 }, floor: null, door: null, insetPx: 48, feetOffset, snap: (f) => ({ x: f.x + 8, y: f.y }) });
    assert.deepEqual({ x: snapped.x, y: snapped.y }, { x: 268, y: 344 }, 'a snap moves the feet point; the offset is removed once');
    assert.deepEqual(M.koWakeSpot({ origin: { x: 0, y: 0 }, floor: null, feetOffset: null }), { x: 160, y: 144, face: null });
});
