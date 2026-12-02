// NPCs open a closed room to reach a need source (needsKnownRooms): the needs core, stage 2a-1.
// Plan: tmp/handover/lpp-dispensers/NPC_UNLOADED_ROOM_PLAN.md, 2.1-2.3, 2.9 and 6.1. Cases 1-7, 9,
// 10, 15, 17 and the getState case; stage 2a-2 writes the rest. The stub world is
// fixtures/needs-open-room-world.mjs; every step asserts "mode job implies a job".
// Run with: bin/test-js test/js/npc-needs-open-room.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeOpenRoomWorld, secs } from './fixtures/needs-open-room-world.mjs';

const FAIL_COOLDOWN_TICKS = secs(60);
const OPEN_ROOM_HOLD_TICKS = secs(20);

/** Tick until ana has an open_room visit in `using` (at the door, handle pending); returns the handle. */
function toDoor(w, sys, npc = 'ana') {
    w.until(sys, () => w.handles.length > 0 && sys.getState(npc).job?.phase === 'using', 200);
    assert.equal(sys.getState(npc).job?.visitKind, 'open_room', 'at the door on an open_room visit');
    return w.handles[0];
}
/** Settle opened, bump the grid and tick once so the finish runs. */
function openAndMove(w, sys, h) {
    w.settle(h, 'opened');
    w.step(sys, 1);
    w.bumpGrid();
    w.step(sys, 1);
}

test('1. hungry, no loaded source, P2 known and unloaded: opens the door, waits for the grid, eats at the fridge', () => {
    const w = makeOpenRoomWorld();
    const faced = [];
    w.world.faceTo = (id, x, y) => faced.push({ id, x, y });
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    assert.equal(w.opens.length, 1);
    assert.deepEqual(faced.filter(f => f.id === 'ana').pop(), { id: 'ana', x: 300, y: 100 }, 'faces the door while it waits');
    assert.deepEqual(w.loaded().sort(), ['P2', 'open_plan'].sort(), 'the handshake loaded P2 (fake)');
    openAndMove(w, sys, h);
    w.until(sys, () => sys.getState('ana').job?.targetId === 'p2_fridge', 40);
    w.until(sys, () => w.events(sys, 'ana').includes('using'), 40);
    const ev = w.events(sys, 'ana');
    const i = name => ev.indexOf(name);
    assert.ok(i('open_room_start') >= 0 && i('open_room_done') > i('open_room_start'));
    assert.ok(i('job_start') >= 0, 'job_start precedes the trip');
    const fridgeStart = sys.getLog().findIndex(e => e.npc === 'ana' && e.ev === 'job_start' && e.target === 'p2_fridge');
    const doneAt = sys.getLog().findIndex(e => e.npc === 'ana' && e.ev === 'open_room_done');
    const usingAt = sys.getLog().findIndex(e => e.npc === 'ana' && e.ev === 'using');
    assert.ok(doneAt < fridgeStart && fridgeStart < usingAt, 'open_room_done, job_start fridge, using, in order');
    assert.equal(ev.slice(doneAt, usingAt + 1).includes('returned_post'), false, 'no returned_post between them');
    assert.equal(w.opens.length, 1);
    const names = w.calls.emits.map(e => e.name);
    assert.ok(names.includes('npc_visit_done:ana'), 'npc_visit_done emitted when the trip finishes');
    assert.ok(names.includes('npc_opened_room:ana'), 'npc_opened_room emitted when the trip finishes');
    assert.equal(w.calls.emits.find(e => e.name === 'npc_opened_room:ana').data.roomId, 'P2');
});

test('2. no false return: returned_post and the workstation return fire once, on the real arrival at the desk', () => {
    const w = makeOpenRoomWorld();
    const collected = [];   // tick of each collection of what ana left on her desk
    w.world.leftBehindItems = id => (id === 'ana' ? [{ id: 'note', chance: 1 }] : []);
    w.world.revealLeftBehind = () => true;
    w.world.stowSlot = () => { collected.push(sys.tickCount); return true; };
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    const doorTick = sys.tickCount;
    assert.equal(w.log(sys, 'ana', 'left_behind').length, 1, 'ana left her note at the start of the trip');
    assert.deepEqual(w.workstation.filter(x => x === 'left:ana'), ['left:ana'], 'one npc_left_post, at the start of the trip');
    openAndMove(w, sys, h);
    w.until(sys, () => w.events(sys, 'ana').includes('using'), 40);
    assert.equal(w.workstation.filter(x => x === 'workstation_owner_returned:ana').length, 0, 'not at the door, not at the fridge');
    assert.equal(sys.getState('ana').atPost, false);
    assert.equal(collected.length, 0, 'left items not collected at the door or the fridge');
    w.until(sys, () => w.events(sys, 'ana').includes('returned_post'), 400);
    assert.equal(w.workstation.filter(x => x === 'workstation_owner_returned:ana').length, 1, 'once, on the real return');
    assert.equal(w.events(sys, 'ana').filter(e => e === 'returned_post').length, 1);
    assert.equal(sys.getState('ana').atPost, true);
    assert.equal(collected.length, 1, 'left items collected once, on the real return');
    assert.ok(collected[0] > doorTick, 'and not at the door');
    // the next leave emits npc_left_post again
    w.step(sys, 1);
    w.setGlobal(sys, 'snack_off', false);
    sys.states.get('ana').levels.hunger = 10;
    w.step(sys, 3);
    assert.equal(w.workstation.filter(x => x === 'left:ana').length, 2, 'a second leave emits npc_left_post');
});

test('3. P2 loaded, door shut, fridge listed but unreachable: the same trip, no load needed', () => {
    const w = makeOpenRoomWorld({ p2Loaded: true, loadOnOpen: false });
    w.loadP2();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    openAndMove(w, sys, h);
    w.until(sys, () => w.events(sys, 'ana').includes('using'), 60);
    assert.ok(w.events(sys, 'ana').includes('open_room_done'));
    assert.equal(sys.getLog().filter(e => e.ev === 'using' && e.target === 'p2_fridge').length, 1);
});

test('4. a reachable source exists: needsKnownRooms is ignored', () => {
    const w = makeOpenRoomWorld({ snackOff: false });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 30);
    assert.equal(w.opens.length, 0);
    assert.equal(w.events(sys, 'ana').includes('open_room_start'), false);
    assert.ok(sys.getLog().some(e => e.npc === 'ana' && e.ev === 'job_start' && e.target === 'snack_machine'));
});

test('5. knownRoomDoor answers null (locked, stepped, gated) or the leash forbids the room: no visit, parks no_source', () => {
    for (const opts of [{ doorAnswer: false }, { leash: { ana: { needsAvoidRooms: ['P2'] } } }]) {
        const w = makeOpenRoomWorld(opts);
        const sys = w.start(NPCNeedsSystem);
        w.step(sys, 12);
        assert.equal(w.opens.length, 0);
        assert.equal(sys.getLog().some(e => e.npc === 'ana' && e.ev === 'job_start'), false);
        const p = sys.getLog().find(e => e.npc === 'ana' && e.ev === 'parked');
        assert.equal(p?.reason, 'no_source');
    }
});

test('5b. a door answer without a cell gives no trip: parks no_source', () => {
    const w = makeOpenRoomWorld();
    const orig = w.world.knownRoomDoor;
    w.world.knownRoomDoor = (...a) => { const d = orig(...a); if (d) delete d.cell; return d; };
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 12);
    assert.equal(w.handles.length, 0);
    assert.equal(w.log(sys, 'ana', 'parked')[0]?.reason, 'no_source');
});

test('6. refused (server, load, gate, step): open_room_failed, room cooled system-wide, park, walk home; either retries after', () => {
    for (const why of ['server', 'load', 'gate', 'step']) {
        const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 40, cara: 80 } });
        // ben becomes hungry later: keep it satisfied for now
        const sys = w.start(NPCNeedsSystem);
        sys.states.get('ben').levels.hunger = 80;
        const h = toDoor(w, sys);
        w.settle(h, why);
        w.step(sys, 1);
        const failed = w.log(sys, 'ana', 'open_room_failed');
        assert.equal(failed.length, 1);
        assert.equal(failed[0].why, why);
        assert.equal(sys.getState('ana').parked.some(p => p.need === 'hunger' && p.reason === 'no_source'), true, `${why}: parked no_source`);
        assert.equal(sys.getState('ana').mode, 'returning', `${why}: walking home`);
        // a second hungry NPC does not go to the door inside the cooldown
        sys.states.get('ben').levels.hunger = 30;
        w.step(sys, secs(30));
        assert.equal(w.opens.length, 1, `${why}: ben did not walk to the door within the cooldown`);
        // after the cooldown either retries
        w.until(sys, () => w.opens.length > 1, FAIL_COOLDOWN_TICKS + secs(60));
        assert.equal(w.opens.length, 2, `${why}: a retry after the cooldown`);
    }
});

test('6b. refused player_pending: no cooling, and the NPC starts a new trip in the same tick', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    w.settle(h, 'player_pending');
    w.step(sys, 1);
    const failed = w.log(sys, 'ana', 'open_room_failed');
    assert.equal(failed[0].why, 'player_pending');
    assert.equal(sys._roomCool.size, 0, 'nothing cooled');
    const starts = w.log(sys, 'ana', 'job_start').filter(e => e.target === 'open_room:P2');
    assert.equal(starts.length, 2, 'a second trip was started');
    assert.equal(starts[1].t, failed[0].t, 'in the same tick');
});

test('7. handle pending past OPEN_ROOM_HOLD_MS: timeout, room cooled, park, walk home', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    toDoor(w, sys);
    const t0 = sys.tickCount;
    w.step(sys, OPEN_ROOM_HOLD_TICKS - 2);
    assert.equal(w.log(sys, 'ana', 'open_room_failed').length, 0, 'still waiting inside the hold');
    w.until(sys, () => w.log(sys, 'ana', 'open_room_failed').length > 0, 20);
    const f = w.log(sys, 'ana', 'open_room_failed')[0];
    assert.equal(f.why, 'timeout');
    assert.ok(f.t - t0 >= OPEN_ROOM_HOLD_TICKS - 2);
    assert.ok(sys._roomCool.get('P2') > sys.clockMs, 'cooled');
    assert.equal(sys.getState('ana').parked.some(p => p.reason === 'no_source'), true);
    assert.equal(sys.getState('ana').mode, 'returning');
});

test('9. walk failure on the trip: cooldown for this NPC only; its next select parks, another NPC may still try', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 80, cara: 80 } });
    const sys = w.start(NPCNeedsSystem, {});
    // the walk never arrives: no arrival is queued for ana's move
    w.world.moveTo = ((orig) => (id, x, y, sp, o) => (id === 'ana' ? (w.calls.moves.push({ id, x, y }), { nudged: null }) : orig(id, x, y, sp, o)))(w.world.moveTo);
    w.until(sys, () => sys.getState('ana').job?.visitKind === 'open_room', 20);
    // wind it past the walk deadline
    w.until(sys, () => w.log(sys, 'ana', 'job_failed').length > 0, secs(200));
    assert.equal(w.log(sys, 'ana', 'job_failed')[0].reason, 'timeout');
    assert.ok(sys.states.get('ana').cooldowns['open_room:P2'] > sys.clockMs, 'this NPC cooled for the room');
    assert.equal(sys._roomCool.size, 0, 'no system-wide cooling for a walk failure');
    assert.equal(w.opens.length, 0);
    w.step(sys, 8);
    assert.equal(sys.getState('ana').parked.some(p => p.reason === 'no_source'), true, 'parked, no second try');
    assert.equal(sys.getState('ana').job, null);
    // another NPC may still try
    sys.states.get('ben').levels.hunger = 30;
    w.until(sys, () => sys.getState('ben').job?.visitKind === 'open_room', 20);
    assert.equal(sys.getState('ben').job?.visitKind, 'open_room', JSON.stringify(sys.getLog().filter(e => e.npc === 'ben')));
    assert.equal(w.opens.length, 0);
});

test('10. opened, nothing to pick (fridge claimed by a colleague and the NPC will not queue): walks home, returned_post only on arrival', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 80, ben: 40, cara: 80 } });
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys, 'ben');
    // the door opens and the grid moves; ana (first in id order) goes hungry and takes the fridge in
    // the tick before ben's finish, through a real claim
    w.settle(h, 'opened');
    w.bumpGrid();
    sys.states.get('ana').levels.hunger = 30;
    w.step(sys, 1);
    assert.equal(sys.getState('ana').job?.targetId, 'p2_fridge', 'ana claimed the fridge');
    const st = sys.getState('ben');
    assert.equal(w.log(sys, 'ben', 'open_room_done').length, 1);
    assert.notEqual(st.job?.targetId, 'p2_fridge');
    assert.equal(w.events(sys, 'ben').includes('returned_post'), false, 'not back yet when the trip ends');
    assert.equal(w.workstation.filter(x => x.startsWith('workstation_owner_returned:ben')).length, 0);
    w.until(sys, () => w.events(sys, 'ben').includes('returned_post'), 400);
    assert.equal(w.events(sys, 'ben').filter(e => e === 'returned_post').length, 1);
    assert.equal(w.workstation.filter(x => x === 'workstation_owner_returned:ben').length, 1);
});

test('15. grid never moves after opened (already_open): the finish runs after OPEN_ROOM_GRID_WAIT_MS', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    w.settle(h, 'opened', 'already_open');
    w.step(sys, 1);
    const openedTick = sys.tickCount;
    // the fridge stays unreachable until the grid moves; it never does
    w.until(sys, () => w.log(sys, 'ana', 'open_room_done').length > 0, 40);
    const done = w.log(sys, 'ana', 'open_room_done')[0];
    assert.ok(done.t - (openedTick - 1) >= 8, `finished only after the 2 s wait (took ${done.t - openedTick + 1} ticks)`);
    assert.ok(done.t - openedTick <= 10);
    assert.equal(w.grid(), 0, 'the grid never moved');
});

test('17. a turn-back off from the snack machine on the way falls back to the trip in the same tick', () => {
    const w = makeOpenRoomWorld({ snackOff: false });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 1);
    assert.equal(sys.getState('ana').job?.targetId, 'snack_machine', 'heading for the snack machine');
    w.globals.snack_off = true;   // switched off on the way (no onGlobalChanged: the walk's own check finds it)
    w.step(sys, 1);
    const tb = w.log(sys, 'ana', 'turned_back')[0];
    assert.equal(tb.reason, 'off');
    const start = w.log(sys, 'ana', 'job_start').find(e => e.target === 'open_room:P2');
    assert.ok(start, 'the trip started');
    assert.equal(start.t, tb.t, 'in the same tick');
    assert.equal(sys.getState('ana').job.visitKind, 'open_room');
});

test('getState: visitKind is present only on an open_room job, and visiting names the room', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 1);
    const st = sys.getState('ana');
    assert.equal(st.job.visitKind, 'open_room');
    assert.deepEqual(st.visiting, { kind: 'open_room', at: { room: 'P2' } });
    // an ordinary visit and an ordinary use carry no visitKind
    const w2 = makeOpenRoomWorld({ snackOff: false });
    const s2 = w2.start(NPCNeedsSystem);
    w2.step(s2, 1);
    assert.equal(s2.getState('ana').job.kind, 'use');
    assert.equal('visitKind' in s2.getState('ana').job, false);
    s2.enqueueVisit('ben', { kind: 'check', at: { objectId: 'snack_machine' } });
    w2.step(s2, 2);
    const vb = s2.getState('ben').job;
    assert.equal(vb?.kind, 'visit');
    assert.equal('visitKind' in vb, false);
});

test('colleague bound: a second hungry NPC waits on an opener already on the room (no park, no second trip)', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 40, cara: 80 } });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 2);
    const trips = ['ana', 'ben'].filter(id => sys.getState(id).job?.visitKind === 'open_room');
    assert.equal(trips.length, 1, 'one opener');
    const other = ['ana', 'ben'].find(id => !trips.includes(id));
    assert.equal(sys.getState(other).job, null);
    assert.equal(sys.getState(other).parked.length, 0, 'the waiter does not park');
});

test('holdVisit refuses an open_room visit', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    toDoor(w, sys);
    assert.equal(sys.holdVisit('ana', 5000), false);
    assert.equal(sys.states.get('ana').job.useUntil, Infinity);
});

test('abort mid-trip (unavailable): visit_dropped names the room', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 1);
    sys.isAvailable = id => id !== 'ana';
    w.step(sys, 1);
    const d = w.log(sys, 'ana', 'visit_dropped')[0];
    assert.equal(d?.target, 'P2');
    assert.equal(d.kind, 'open_room');
});

test('feature off without needsKnownRooms: parks as before, never asks the world for a door', () => {
    const w = makeOpenRoomWorld({ knownRooms: null });
    let asked = 0;
    const orig = w.world.knownRoomDoor;
    w.world.knownRoomDoor = (...a) => { asked++; return orig(...a); };
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 12);
    assert.equal(asked, 0);
    assert.equal(w.log(sys, 'ana', 'parked')[0]?.reason, 'no_source');
});

test('colleague bound with the live wind-up: an opener still winding up counts, so only one trip starts', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 40, cara: 80 }, windupMs: 700 });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 1);
    const ana = sys.states.get('ana');
    assert.ok(ana.job?.windupUntil, 'ana is winding up (deadline still 0)');
    assert.equal(ana.job.deadline, 0);
    w.step(sys, 1);
    const trips = ['ana', 'ben'].filter(id => sys.getState(id).job?.visitKind === 'open_room');
    assert.deepEqual(trips, ['ana'], 'ben did not start a second trip');
    assert.equal(sys.getState('ben').parked.length, 0, 'and did not park');
    assert.equal(w.log(sys, 'ben', 'job_start').length, 0);
});

test('npc_opened_room fires only when this NPC opened the door; why is in the payload', () => {
    for (const [why, fires] of [['opened', true], ['already_open', false], ['player_opened', false]]) {
        const w = makeOpenRoomWorld();
        const sys = w.start(NPCNeedsSystem);
        const h = toDoor(w, sys);
        w.settle(h, 'opened', why);
        w.step(sys, 1);
        w.bumpGrid();
        w.step(sys, 1);
        assert.equal(w.log(sys, 'ana', 'open_room_done').length, 1, `${why}: the trip finished`);
        assert.ok(w.calls.emits.some(e => e.name === 'npc_visit_done:ana'), `${why}: npc_visit_done still emitted`);
        const ev = w.calls.emits.filter(e => e.name === 'npc_opened_room:ana');
        assert.equal(ev.length, fires ? 1 : 0, `${why}: npc_opened_room ${fires ? 'fires' : 'does not fire'}`);
        if (fires) assert.equal(ev[0].data.why, 'opened');
    }
});

test('_openHandles tracks every handle (also one returned already opened) and drops it when the trip ends', () => {
    // a world that answers synchronously: the handle comes back already opened
    const w = makeOpenRoomWorld();
    const orig = w.world.openRoomForNpc;
    w.world.openRoomForNpc = (d, id) => { const h = orig(d, id); w.settle(h, 'opened', 'already_open'); return h; };
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => w.handles.length > 0, 200);
    assert.equal(w.handles[0].state, 'opened');
    assert.ok(sys._openHandles.has(w.handles[0]), 'tracked although already opened');
    w.bumpGrid();
    w.step(sys, 2);
    assert.equal(w.log(sys, 'ana', 'open_room_done').length, 1);
    assert.equal(sys._openHandles.size, 0, 'dropped when the trip finished');

    // a timeout and an abort leave nothing behind either
    for (const how of ['timeout', 'abort']) {
        const w2 = makeOpenRoomWorld();
        const s2 = w2.start(NPCNeedsSystem);
        toDoor(w2, s2);
        assert.equal(s2._openHandles.size, 1, `${how}: tracked while pending`);
        if (how === 'timeout') w2.until(s2, () => w2.log(s2, 'ana', 'open_room_failed').length > 0, OPEN_ROOM_HOLD_TICKS + 20);
        else { s2.isAvailable = id => id !== 'ana'; w2.step(s2, 1); }
        assert.equal(s2.getState('ana').job?.visitKind === 'open_room', false);
        assert.equal(s2._openHandles.size, 0, `${how}: dropped`);
    }
});

test('a world without openRoomForNpc: no trip, no cooling, the need parks no_source', () => {
    const w = makeOpenRoomWorld();
    delete w.world.openRoomForNpc;
    let asked = 0;
    const orig = w.world.knownRoomDoor;
    w.world.knownRoomDoor = (...a) => { asked++; return orig(...a); };
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 12);
    assert.equal(w.log(sys, 'ana', 'job_start').length, 0, 'no trip');
    assert.equal(sys._roomCool.size, 0, 'nothing cooled');
    assert.equal(sys.states.get('ana').cooldowns['open_room:P2'] || 0, 0);
    assert.equal(w.log(sys, 'ana', 'parked')[0]?.reason, 'no_source');
});
