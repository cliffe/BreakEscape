// Own rooms, the needs side (BRIEF_FIX3 items 1 and 2). Stub world: fixtures/needs-open-room-world.mjs.
// 1. A known room that is already loaded but whose source the NPC cannot use: the trip to its door
//    answers already_open at once; it must not start again every few ticks (the live loop of
//    open_room_start / done / job_start).
// 2. Another guest's private room is loaded: its bed is no candidate for this guest, and refusing it
//    must not end the search: the guest still goes to his own known room.
// Run with: node test/js/npc-own-rooms-needs.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeOpenRoomWorld, secs } from './fixtures/needs-open-room-world.mjs';

test('1. loaded known room, door answers already_open, source unusable: one trip, then a cooldown (no loop)', () => {
    const w = makeOpenRoomWorld({ p2Loaded: true, loadOnOpen: false });
    w.loadP2();
    // An own room: the door is always offered, and opening it answers at once.
    w.world.knownRoomDoor = (npcId, roomId) => (roomId === 'P2' ? { fromRoom: 'open_plan', roomId: 'P2', x: 300, y: 100, cell: { x: 300, y: 132 } } : null);
    w.world.openRoomForNpc = (d, npcId) => ({ state: 'opened', why: 'already_open', npcId, openedAt: 0, seqAtOpen: -1 });
    w.world.reachable = (id, o) => o.roomId !== 'P2';   // the fridge cannot be reached (blocked use cell)
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, secs(30));
    const starts = w.log(sys, 'ana', 'open_room_start').length;
    assert.ok(starts >= 1, 'she tried the door once');
    assert.ok(starts <= 2, `no loop: ${starts} open_room_start in 30 s`);
});

test('1b. loaded known room, already_open, source usable: she walks in and uses it', () => {
    const w = makeOpenRoomWorld({ p2Loaded: true, loadOnOpen: false });
    w.loadP2();
    let tripped = false;
    w.world.knownRoomDoor = (npcId, roomId) => (roomId === 'P2' ? { fromRoom: 'open_plan', roomId: 'P2', x: 300, y: 100, cell: { x: 300, y: 132 } } : null);
    w.world.openRoomForNpc = (d, npcId) => { tripped = true; return { state: 'opened', why: 'already_open', npcId, openedAt: 0, seqAtOpen: -1 }; };
    w.world.reachable = () => true;
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => w.log(sys, 'ana', 'using').some(e => e.target === 'p2_fridge'), secs(30));
    assert.ok(w.log(sys, 'ana', 'using').some(e => e.target === 'p2_fridge'), 'uses the fridge in the loaded room');
    assert.equal(tripped, false, 'no door trip when the source is reachable');
});

test("2. another guest's private room is loaded: its source is passed over and the guest still goes to his own room", () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 80, ben: 30, cara: 80 }, knownRooms: null });
    // ana's own room Q is loaded (the player opened it) with a bed that satisfies hunger, private to ana
    w.objs.push({ id: 'q_bed', roomId: 'Q', x: 40, y: 100, pickable: false,
        affordance: { satisfies: 'hunger', restores: 80, useSeconds: 10, capacity: 1 } });
    const loaded = w.world.roomIds;
    w.world.roomIds = () => [...loaded(), 'Q'];
    w.world.roomPrivateTo = roomId => (roomId === 'Q' ? ['ana'] : roomId === 'P2' ? ['ben'] : null);
    w.world.isOwnRoom = roomId => roomId === 'Q' || roomId === 'P2';
    const sys = w.start(NPCNeedsSystem);
    sys.states.get('ben').knownRooms = { P2: ['hunger'] };
    w.step(sys, secs(20));
    assert.ok(w.log(sys, 'ben', 'open_room_start').length >= 1, "ben goes to his own room's door");
    assert.equal(w.log(sys, 'ben').some(e => e.target === 'q_bed'), false, "ben never targets ana's bed");
    assert.equal(w.log(sys, 'ben', 'leashed').length, 0, "ana's bed is not even considered (no leashed note)");
});

test('2b. a plain private room (not an own room) refuses its source: the known-room trip still starts', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 80, ben: 30, cara: 80 }, knownRooms: null });
    w.objs.push({ id: 'q_bed', roomId: 'Q', x: 40, y: 100, pickable: false,
        affordance: { satisfies: 'hunger', restores: 80, useSeconds: 10, capacity: 1 } });
    const loaded = w.world.roomIds;
    w.world.roomIds = () => [...loaded(), 'Q'];
    w.world.roomPrivateTo = roomId => (roomId === 'Q' ? ['ana'] : null);
    const sys = w.start(NPCNeedsSystem);
    sys.states.get('ben').knownRooms = { P2: ['hunger'] };
    w.step(sys, secs(20));
    assert.ok(w.log(sys, 'ben', 'open_room_start').length >= 1, 'the refused bed does not end the search');
    assert.equal(w.log(sys, 'ben').some(e => e.target === 'q_bed'), false);
});

test('3. a second trip straight after coming out: the walk home is stopped at the door', () => {
    const w = makeOpenRoomWorld({ p2Loaded: false });
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => w.log(sys, 'ana', 'open_room_start').length, secs(60));
    const ana = sys.states.get('ana');
    // as just out of the room: at the door cell, the walk home still in flight
    const job = ana.job;
    ana.atPost = false;
    job.phase = 'goto_target';
    const cell = job.visit.cell;
    w.world.npcPos = id => (id === 'ana' ? { ...cell } : { x: 0, y: 0 });
    w.world.moveOwner = () => 'needs';
    const before = w.calls.cancels.length;
    sys._moveForPhase(ana);
    assert.deepEqual(w.calls.cancels.slice(before), ['ana']);
    // another owner's walk (its arrival callback) and a patrol (no owner) carry on
    for (const owner of ['script', 'walk', undefined]) {
        w.world.moveOwner = () => owner;
        const n = w.calls.cancels.length;
        job.phase = 'goto_target';
        sys._moveForPhase(ana);
        assert.equal(w.calls.cancels.length, n, `owner ${owner}`);
    }
});
