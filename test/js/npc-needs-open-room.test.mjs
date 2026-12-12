// NPCs open a closed room to reach a need source (needsKnownRooms): the needs core, stage 2a-1.
// Plan: tmp/handover/lpp-dispensers/NPC_UNLOADED_ROOM_PLAN.md, 2.1-2.3, 2.9 and 6.1. Cases 1-7, 9,
// 10, 15, 17 and the getState case; stage 2a-2 (the rest: 8, 11-14, 16, 18-20). The stub world is
// fixtures/needs-open-room-world.mjs; every step asserts "mode job implies a job".
// Run with: bin/test-js test/js/npc-needs-open-room.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeOpenRoomWorld, secs, OPEN_ROOM_SEED } from './fixtures/needs-open-room-world.mjs';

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

    // a timeout and an abort keep a still-pending handle watched until it settles (plan 2.3, 2.5),
    // then drop it: the set neither grows without bound nor loses a late opener
    for (const how of ['timeout', 'abort']) {
        const w2 = makeOpenRoomWorld();
        const s2 = w2.start(NPCNeedsSystem);
        const h2 = toDoor(w2, s2);
        assert.equal(s2._openHandles.size, 1, `${how}: tracked while pending`);
        if (how === 'timeout') w2.until(s2, () => w2.log(s2, 'ana', 'open_room_failed').length > 0, OPEN_ROOM_HOLD_TICKS + 20);
        else { s2.isAvailable = id => id !== 'ana'; w2.step(s2, 1); }
        assert.equal(s2.getState('ana').job?.visitKind === 'open_room', false);
        assert.equal(s2._openHandles.size, 1, `${how}: the job is gone but the pending handle is still watched`);
        w2.settle(h2, how === 'timeout' ? 'server' : 'opened');
        w2.step(s2, 1);
        assert.equal(s2._openHandles.size, 0, `${how}: dropped once settled`);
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

// ── stage 2a-2 ───────────────────────────────────────────────────────────────

/** Stop ana's walks from arriving (the stub completes moves at once); w.stall.on = false lets them. */
function stallWalks(w, npc = 'ana') {
    const stall = { on: true };
    const orig = w.world.moveTo;
    w.world.moveTo = (id, x, y, sp, o) => (id === npc && stall.on ? (w.calls.moves.push({ id, x, y }), { nudged: null }) : orig(id, x, y, sp, o));
    return stall;
}
const onTrip = (sys, id = 'ana') => sys.getState(id).job?.visitKind === 'open_room';

test('8. a chat at the door pauses the hold: a chat longer than the hold does not time out', () => {
    for (const [name, settleAfterChat, expect] of [['main (opened during the chat)', null, 'done'], ['settles 19 s after the chat', 19, 'done'], ['settles 21 s after the chat', 21, 'timeout']]) {
        const w = makeOpenRoomWorld();
        const sys = w.start(NPCNeedsSystem);
        const h = toDoor(w, sys);
        w.setChat('ana');
        w.step(sys, 1);   // the hold's first tick after arrival: the freeze stores the hold remaining
        assert.equal(sys.getState('ana').mode, 'frozen');
        assert.ok(sys.states.get('ana').job.holdRemaining >= OPEN_ROOM_HOLD_TICKS * 250 - 500, `${name}: about the full hold remains`);
        w.step(sys, secs(10));
        if (settleAfterChat === null) { w.settle(h, 'opened'); w.bumpGrid(); }
        w.step(sys, secs(20));   // 30 s in all
        w.setChat(null);
        w.step(sys, 1);
        assert.equal(sys.getState('ana').mode === 'frozen', false);
        if (settleAfterChat !== null) {
            w.step(sys, secs(19) - 2);
            assert.equal(w.log(sys, 'ana', 'open_room_failed').length, 0, `${name}: still waiting 19 s after the chat (the hold shifted by the chat)`);
            w.step(sys, secs(settleAfterChat) - secs(19) + 2);
            w.settle(h, 'opened');
            w.bumpGrid();
        }
        w.until(sys, () => w.log(sys, 'ana', expect === 'done' ? 'open_room_done' : 'open_room_failed').length > 0, secs(12));
        if (expect === 'done') {
            assert.equal(w.log(sys, 'ana', 'open_room_failed').length, 0, `${name}: no open_room_failed`);
            w.until(sys, () => w.events(sys, 'ana').includes('using'), 60);
            assert.equal(sys.getLog().filter(e => e.ev === 'using' && e.target === 'p2_fridge').length, 1, `${name}: eats`);
        } else {
            assert.equal(w.log(sys, 'ana', 'open_room_failed')[0].why, 'timeout');
        }
    }
});

test('11. two hungry NPCs at once: one opens, the other waits without parking, then both use the fridge', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 40, cara: 80 } });
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    assert.equal(sys.getState('ben').parked.length, 0, 'ben waits, not parked');
    assert.equal(sys.getState('ben').job, null);
    openAndMove(w, sys, h);
    w.until(sys, () => ['ana', 'ben'].every(id => w.log(sys, id, 'using').some(e => e.target === 'p2_fridge')), secs(120));
    for (const id of ['ana', 'ben']) assert.ok(w.log(sys, id, 'using').some(e => e.target === 'p2_fridge'), `${id} ate at the fridge`);
    assert.equal(w.opens.length, 1, 'one open');
});

test('11b. the opener is frozen in a chat on the way: the second counts it absent and makes its own trip; one fake open', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 40, cara: 80 } });
    const stall = stallWalks(w, 'ana');
    // the world opens a door once; a second call finds it open
    const orig = w.world.openRoomForNpc;
    let realOpens = 0;
    w.world.openRoomForNpc = (d, id) => {
        const h = orig(d, id);
        if (w.door.open) w.settle(h, 'opened', 'already_open'); else realOpens++;
        return h;
    };
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => onTrip(sys, 'ana'), 20);
    w.step(sys, 1);
    w.setChat('ana');
    w.step(sys, 1);
    assert.equal(sys.getState('ana').mode, 'frozen');
    w.until(sys, () => onTrip(sys, 'ben'), 40);
    assert.ok(onTrip(sys, 'ben'), 'ben made his own trip');
    w.until(sys, () => w.handles.length > 0 && sys.getState('ben').job?.phase === 'using', 40);
    const hb = w.handles[0];
    assert.equal(hb.npcId, 'ben');
    w.settle(hb, 'opened');
    w.bumpGrid();
    stall.on = false;
    w.setChat(null);
    w.until(sys, () => w.log(sys, 'ana', 'open_room_start').length > 0 || w.log(sys, 'ana', 'open_room_superseded').length > 0, 60);
    w.step(sys, 12);
    assert.equal(realOpens, 1, 'one real open');
    const states = w.handles.map(h => h.why);
    assert.equal(states.filter(x => x === 'opened').length, 1, `exactly one handle opened the door: ${states}`);
    assert.ok(w.log(sys, 'ana', 'open_room_superseded').length === 1 || w.handles.some(h => h.npcId === 'ana' && h.why === 'already_open'), 'ana was superseded or found the door already open');
});

test('12. a colleague parked, the room loads first: the load wake finds the door shut and parks again; the grid wake unparks it', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 80, ben: 80, cara: 40 }, deferMin: 4 });
    const sys = w.start(NPCNeedsSystem);
    sys.states.get('cara').knownRooms = {};   // cara knows nothing of P2: she parks
    w.step(sys, 4);
    assert.equal(sys.getState('cara').parked.length, 1, 'cara parked no_source');
    const parks = () => w.log(sys, 'cara', 'parked').length;
    assert.equal(parks(), 1);
    sys.states.get('ana').levels.hunger = 30;
    const h = toDoor(w, sys);   // the handshake loaded P2
    w.step(sys, 2);
    assert.equal(w.loaded().includes('P2'), true);
    w.until(sys, () => parks() === 2, secs(5));
    assert.equal(parks(), 2, 'the load woke cara, she re-selected, found the fridge unreachable and parked again');
    const p = () => sys.states.get('cara').parked.hunger;
    assert.ok(!p().woken && p().until - sys.clockMs > 60000, 'parked for the full defer again');
    w.settle(h, 'opened');
    w.step(sys, 1);
    assert.ok(!p().woken, 'not woken before the grid moves');
    assert.ok(sys._gridWake, 'the wake is armed');
    w.bumpGrid();
    w.step(sys, 1);
    assert.equal(sys._gridWake, null);
    assert.ok(p() === undefined || p().woken, 'woken once the grid moved');
    w.until(sys, () => w.log(sys, 'cara', 'using').some(e => e.target === 'p2_fridge'), secs(120));
    assert.ok(w.log(sys, 'cara', 'using').some(e => e.target === 'p2_fridge'), 'cara ate at the fridge');
});

test('13. superseded on the way: a source switched on (no cooldown, the next job in the same tick)', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    stallWalks(w);
    w.until(sys, () => onTrip(sys), 20);
    w.step(sys, 1);
    w.setGlobal(sys, 'snack_off', false);
    w.until(sys, () => w.log(sys, 'ana', 'open_room_superseded').length > 0, 12);
    const sup = w.log(sys, 'ana', 'open_room_superseded')[0];
    assert.equal(sup.why, 'source');
    assert.equal(sup.room, 'P2');
    const start = w.log(sys, 'ana', 'job_start').find(e => e.target === 'snack_machine');
    assert.ok(start, 'the snack machine job started');
    assert.equal(start.t, sup.t, 'in the same tick');
    assert.equal(sys.getState('ana').mode, 'job');
    assert.equal(sys.states.get('ana').cooldowns['open_room:P2'] || 0, 0, 'no cooldown');
    assert.equal(sys._roomCool.size, 0);
    const d = w.calls.emits.find(e => e.name === 'npc_visit_dropped:ana');
    assert.equal(d?.data.reason, 'superseded');
    assert.equal(w.opens.length, 0);
});

test('13b. superseded: a dropped magnet', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    stallWalks(w);
    w.until(sys, () => onTrip(sys), 20);
    w.step(sys, 1);
    w.objs.push({ id: 'cake', roomId: 'open_plan', x: 120, y: 120, pickable: true,
        affordance: { satisfies: 'hunger', restores: 40, useSeconds: 8, capacity: 3, magnet: { tempt: 30, servings: 2, perPerson: 1 } } });
    sys.states.get('ana').knows.add('cake');
    w.until(sys, () => w.log(sys, 'ana', 'open_room_superseded').length > 0, 12);
    const sup = w.log(sys, 'ana', 'open_room_superseded')[0];
    assert.equal(sup.why, 'source');
    const start = w.log(sys, 'ana', 'job_start').find(e => e.target === 'cake');
    assert.equal(start?.t, sup.t, 'the magnet job starts in the same tick');
});

test('13c. superseded: the room opened by someone else (door open, grid moved)', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    stallWalks(w);
    w.until(sys, () => onTrip(sys), 20);
    w.step(sys, 1);
    w.loadP2();
    w.door.open = true;
    w.door.gridAtOpen = w.grid();
    w.step(sys, 1);   // the door is open but the grid has not moved: the fridge is still unreachable
    assert.equal(w.log(sys, 'ana', 'open_room_superseded').length, 0);
    w.bumpGrid();
    w.until(sys, () => w.log(sys, 'ana', 'open_room_superseded').length > 0, 12);
    assert.equal(w.log(sys, 'ana', 'open_room_superseded')[0].why, 'source');
    assert.ok(w.log(sys, 'ana', 'job_start').some(e => e.target === 'p2_fridge'));
    assert.equal(w.opens.length, 0);
});

test('13d. superseded: the need is met on the way (needs.set hunger 100): why met, a walk home', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    stallWalks(w);
    w.until(sys, () => onTrip(sys), 20);
    w.step(sys, 1);
    assert.equal(sys.control('ana', { set: { hunger: 100 } }), true);
    w.until(sys, () => w.log(sys, 'ana', 'open_room_superseded').length > 0, 12);
    const sup = w.log(sys, 'ana', 'open_room_superseded')[0];
    assert.equal(sup.why, 'met');
    assert.equal(sys.getState('ana').mode, 'returning', 'walks home');
    assert.equal(sys.getState('ana').job, null);
    assert.equal(w.opens.length, 0);
});

test('13e. the supersede look runs once per needs-clock second and not at the door', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    stallWalks(w);
    w.until(sys, () => onTrip(sys), 20);
    const scans0 = sys.stats.objectScans;
    w.step(sys, secs(8));
    const scans = sys.stats.objectScans - scans0;
    assert.ok(scans >= 6 && scans <= 10, `about one look a second (${scans} object scans in 8 s)`);
    // at the door: no look
    const w2 = makeOpenRoomWorld();
    const s2 = w2.start(NPCNeedsSystem);
    toDoor(w2, s2);
    const before = s2.stats.objectScans;
    w2.step(s2, secs(8));
    assert.equal(s2.stats.objectScans - before, 0, 'waiting at the door scans nothing');
});

test('14. abort mid-trip: visit_dropped names the room; a late opened handle still arms the grid wake', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 80, cara: 80 }, deferMin: 4 });
    const sys = w.start(NPCNeedsSystem);
    sys.states.get('cara').knownRooms = {};
    sys.states.get('cara').levels.hunger = 30;   // parks no_source
    const h = toDoor(w, sys);
    w.until(sys, () => w.log(sys, 'cara', 'parked').length === 2, secs(5));
    sys.isAvailable = id => id !== 'ana';
    w.step(sys, 1);
    assert.equal(w.log(sys, 'ana', 'visit_dropped')[0]?.target, 'P2');
    assert.equal(sys._openHandles.has(h), true, 'still watched');
    assert.equal(sys._gridWake, null);
    w.settle(h, 'opened');
    w.step(sys, 1);
    assert.ok(sys._gridWake, 'the late open armed the wake');
    assert.equal(sys._openHandles.size, 0, 'and the settled handle left the set');
    const p = () => sys.states.get('cara').parked.hunger;
    assert.ok(p() && !p().woken, 'cara still parked');
    w.bumpGrid();
    w.step(sys, 1);
    assert.equal(sys._gridWake, null);
    assert.ok(!p() || p().woken, 'the grid wake woke cara');
});

test('14b. timeout then a late open: the handle stays watched and arms the wake; settled refusals just leave', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    w.until(sys, () => w.log(sys, 'ana', 'open_room_failed').length > 0, OPEN_ROOM_HOLD_TICKS + 20);
    assert.equal(sys._openHandles.size, 1);
    w.settle(h, 'opened');
    w.step(sys, 1);
    assert.ok(sys._gridWake, 'late opener arms the wake');
    assert.equal(sys._openHandles.size, 0);
    // after the 2 s cap the wake fires with no grid move
    w.step(sys, 9);
    assert.equal(sys._gridWake, null);
    // a refusal after an abort just leaves
    const w2 = makeOpenRoomWorld();
    const s2 = w2.start(NPCNeedsSystem);
    const h2 = toDoor(w2, s2);
    s2.isAvailable = id => id !== 'ana';
    w2.step(s2, 1);
    w2.settle(h2, 'server');
    w2.step(s2, 1);
    assert.equal(s2._openHandles.size, 0);
    assert.equal(s2._gridWake, null);
});

test('16. hunger keeps decaying while the handle is pending', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    toDoor(w, sys);
    const l0 = sys.states.get('ana').levels.hunger;
    w.step(sys, secs(10));
    const l1 = sys.states.get('ana').levels.hunger;
    assert.ok(l1 < l0 - 1, `fell from ${l0} to ${l1}`);
    // an ordinary use still holds its level
    const w2 = makeOpenRoomWorld({ snackOff: false });
    const s2 = w2.start(NPCNeedsSystem);
    w2.until(s2, () => s2.getState('ana').job?.phase === 'using', 20);
    const u0 = s2.states.get('ana').levels.hunger;
    w2.step(s2, 2);
    assert.ok(s2.states.get('ana').levels.hunger >= u0, 'a use does not decay the need it restores');
});

test('18. reset() mid-trip and mid-wake: no pre-reset handle arms a wake; cooling is empty; the next run matches a fresh one', () => {
    const w = makeOpenRoomWorld({ loadOnOpen: false });
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    sys._roomCool.set('P2', sys.clockMs + 60000);
    sys.reset(OPEN_ROOM_SEED);
    assert.equal(sys._openHandles.size, 0);
    assert.equal(sys._roomCool.size, 0);
    assert.equal(sys._gridWake, null);
    w.settle(h, 'opened');
    w.step(sys, 2);
    assert.equal(sys._gridWake, null, 'a pre-reset handle arms nothing');
    // mid-wake
    const w2 = makeOpenRoomWorld({ loadOnOpen: false });
    const s2 = w2.start(NPCNeedsSystem);
    const h2 = toDoor(w2, s2);
    w2.settle(h2, 'opened');
    s2.states.get('ana').job.openHandle = null;   // the job no longer tracks it: only the system's set does
    w2.step(s2, 1);
    assert.ok(s2._gridWake, 'armed');
    s2.reset(OPEN_ROOM_SEED);
    assert.equal(s2._gridWake, null);
    // the next run matches a fresh system on a fresh world
    const fresh = makeOpenRoomWorld({ loadOnOpen: false });
    const fs = fresh.start(NPCNeedsSystem);
    const w3 = makeOpenRoomWorld({ loadOnOpen: false });
    const s3 = w3.start(NPCNeedsSystem);
    toDoor(w3, s3);
    s3.reset(OPEN_ROOM_SEED);
    w3.door.open = false;
    for (const id of ['ana', 'ben', 'cara']) Object.assign(w3.pos[id], { x: fresh.pos[id].x, y: fresh.pos[id].y });
    const n = 12;
    fresh.step(fs, n);
    w3.step(s3, n);
    const names = s => s.getLog().map(e => `${e.npc}:${e.ev}`);
    assert.deepEqual(names(s3), names(fs));
});

test('19. byte-identical decision logs across two runs with the same seed', () => {
    const run = () => {
        const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 40, cara: 80 } });
        const sys = w.start(NPCNeedsSystem);
        const h = toDoor(w, sys);
        w.setChat('ana');
        w.step(sys, secs(5));
        w.setChat(null);
        w.step(sys, 2);
        w.settle(h, 'opened');
        w.step(sys, 1);
        w.bumpGrid();
        w.step(sys, secs(60));
        return JSON.stringify(sys.getLog());
    };
    const a = run(), b = run();
    assert.equal(a, b);
    assert.ok(a.includes('open_room_done'));
});

test('20. tick cost: no scans or path searches while nothing is urgent, none from the supersede look when no trip runs', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 90, ben: 90, cara: 90 }, snackOff: false });
    const sys = w.start(NPCNeedsSystem);
    const s0 = { ...sys.stats };
    w.step(sys, secs(30));
    assert.equal(sys.stats.objectScans, s0.objectScans, 'no object scans');
    assert.equal(sys.stats.pathSearches, s0.pathSearches, 'no path searches');
    // an ordinary use walking to the snack machine: the look is not run (it belongs to open_room jobs)
    const w2 = makeOpenRoomWorld({ snackOff: false, hunger: { ana: 40, ben: 90, cara: 90 } });
    const s2 = w2.start(NPCNeedsSystem);
    stallWalks(w2);
    w2.until(s2, () => s2.getState('ana').job?.phase === 'goto_target', 10);
    const before = s2.stats.objectScans;
    w2.step(s2, secs(6));
    assert.equal(s2.stats.objectScans, before, 'a walk to a source does no look');
});

test('n3. a trip that ended before its handle opened announces npc_opened_room once when the handle opens late', () => {
    for (const how of ['timeout', 'abort']) {
        const w = makeOpenRoomWorld();
        const sys = w.start(NPCNeedsSystem);
        const h = toDoor(w, sys);
        if (how === 'timeout') w.until(sys, () => w.log(sys, 'ana', 'open_room_failed').length > 0, OPEN_ROOM_HOLD_TICKS + 20);
        else { sys.isAvailable = id => id !== 'ana'; w.step(sys, 1); }
        const opened = () => w.calls.emits.filter(e => e.name === 'npc_opened_room:ana');
        assert.equal(opened().length, 0, `${how}: nothing announced yet`);
        w.settle(h, 'opened');
        w.step(sys, 3);
        assert.equal(opened().length, 1, `${how}: announced once`);
        assert.deepEqual(opened()[0].data, { npcId: 'ana', roomId: 'P2', need: 'hunger', why: 'opened' });
    }
    // a late already_open is someone else's doing: no announcement
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    sys.isAvailable = id => id !== 'ana';
    w.step(sys, 1);
    w.settle(h, 'opened', 'already_open');
    w.step(sys, 3);
    assert.equal(w.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0);
});

test('n1. a colleague waits on an opener in its wind-up only for the wind-up and a margin, if the opener never ticks on', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 40, ben: 40, cara: 80 }, windupMs: 700 });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 1);
    assert.ok(sys.states.get('ana').job?.windupUntil, 'ana winding up');
    const pos = w.world.npcPos;
    w.world.npcPos = id => (id === 'ana' ? null : pos(id));   // ana's tick now returns early for good
    w.step(sys, secs(2));
    assert.equal(onTrip(sys, 'ben'), false, 'still waiting inside the margin');
    assert.equal(sys.getState('ben').parked.length, 0);
    w.until(sys, () => onTrip(sys, 'ben'), secs(6));
    assert.equal(onTrip(sys, 'ben'), true, 'then makes its own trip');
});

test('m1. a trip that opened the door and is aborted during the grid wait announces npc_opened_room once', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    w.settle(h, 'opened');
    w.step(sys, 1);   // the handle leaves the set; the trip still waits for the grid
    sys.isAvailable = id => id !== 'ana';
    w.step(sys, 1);
    assert.equal(w.log(sys, 'ana', 'visit_dropped').length, 1, 'aborted in the grid wait');
    w.bumpGrid();
    w.step(sys, 12);
    const ev = w.calls.emits.filter(e => e.name === 'npc_opened_room:ana');
    assert.equal(ev.length, 1, 'announced exactly once');
    assert.deepEqual(ev[0].data, { npcId: 'ana', roomId: 'P2', need: 'hunger', why: 'opened' });
    // the finish path and the late path never double-emit
    const w2 = makeOpenRoomWorld();
    const s2 = w2.start(NPCNeedsSystem);
    openAndMove(w2, s2, toDoor(w2, s2));
    w2.step(s2, 12);
    assert.equal(w2.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 1, 'a finished trip announces once');
});

test('n1. a second handle opening while a wake is armed keeps the highest seq and the earliest at', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h1 = toDoor(w, sys);
    w.settle(h1, 'opened');
    w.step(sys, 1);
    const first = { ...sys._gridWake };
    assert.equal(first.seq, 0, 'armed for the first doorway');
    w.bumpGrid();   // the first doorway's rebuild, not yet noticed; a second door opens after it
    const h2 = { state: 'opened', why: 'opened', seqAtOpen: w.grid(), openedAt: sys.clockMs, npcId: 'ben' };
    sys._openHandles.add(h2);
    sys._handleMeta.set(h2, { npcId: 'ben', roomId: 'P3', need: 'hunger' });
    sys._tickOpenHandles();
    assert.ok(sys._gridWake, 'the wake waits for the second doorway too');
    assert.equal(sys._gridWake.seq, 1);
    assert.equal(sys._gridWake.at, first.at, 'the earliest at is kept, so the 2 s cap still bounds it');
    w.bumpGrid();
    sys._tickOpenHandles();
    assert.equal(sys._gridWake, null, 'fires once the grid has passed both');
});

test('n4. a need met during the wind-up: the NPC never leaves its post, no workstation return, no walk', () => {
    const w = makeOpenRoomWorld({ windupMs: 700 });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 1);
    assert.ok(sys.states.get('ana').job?.windupUntil, 'ana winding up');
    assert.equal(sys.control('ana', { set: { hunger: 100 } }), true);
    w.step(sys, secs(2));
    assert.equal(w.log(sys, 'ana', 'open_room_superseded')[0]?.why, 'met');
    assert.equal(w.workstation.filter(x => x === 'left:ana').length, 0, 'never left the post');
    assert.equal(w.workstation.filter(x => x === 'workstation_owner_returned:ana').length, 0, 'so no owner-returned');
    assert.equal(w.events(sys, 'ana').includes('left_post'), false);
    assert.equal(sys.getState('ana').job, null);
    assert.equal(sys.getState('ana').atPost, true);
    assert.equal(w.opens.length, 0);
    assert.equal(w.calls.moves.filter(m => m.id === 'ana').length, 0, 'ana never walked');
});

test('m2. the selector hook hands the NPC\'s forbidden rooms to knownRoomDoor', () => {
    const w = makeOpenRoomWorld({ leash: { ana: { needsAvoidRooms: ['corridor'] } } });
    w.world.roomIds = () => ['open_plan', 'corridor'];
    const seen = [];
    const orig = w.world.knownRoomDoor;
    w.world.knownRoomDoor = (id, room, opts) => { if (id === 'ana') seen.push(opts?.avoidRooms); return orig(id, room, opts); };
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, 12);
    assert.ok(seen.length > 0, 'ana asked for a door');
    assert.ok(seen.every(a => Array.isArray(a) && a.includes('corridor')), 'with her avoid list');
});

test('m3. a handle the cap settled timeout that then really opens: onLateOpen announces once and arms the wake', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    w.settle(h, 'timeout');   // the wrapper's cap: refused 'timeout'
    w.step(sys, 2);
    assert.equal(sys._openHandles.size, 0);
    assert.equal(w.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0);
    h.lateOpen = { why: 'opened', openedAt: sys.clockMs, seqAtOpen: w.grid() };
    sys.onLateOpen(h);
    const ev = w.calls.emits.filter(e => e.name === 'npc_opened_room:ana');
    assert.equal(ev.length, 1);
    assert.deepEqual(ev[0].data, { npcId: 'ana', roomId: 'P2', need: 'hunger', why: 'opened' });
    assert.ok(sys._gridWake, 'the wake is armed');
    sys.onLateOpen(h);
    assert.equal(w.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 1, 'no double emit');
    w.step(sys, 12);
    assert.equal(sys._gridWake, null, 'the wake fires after the cap');
    // already_open (not this NPC\'s doing): wake, no announce
    const w2 = makeOpenRoomWorld();
    const s2 = w2.start(NPCNeedsSystem);
    const h2 = toDoor(w2, s2);
    w2.settle(h2, 'timeout');
    w2.step(s2, 2);
    h2.lateOpen = { why: 'already_open', openedAt: s2.clockMs, seqAtOpen: w2.grid() };
    s2.onLateOpen(h2);
    assert.equal(w2.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0);
    assert.ok(s2._gridWake);
});

test('Nm1. a handle that timed out before reset() and then really opens neither announces nor wakes', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    w.settle(h, 'timeout');
    w.step(sys, 2);
    sys.reset(OPEN_ROOM_SEED);
    h.lateOpen = { why: 'opened', openedAt: sys.clockMs, seqAtOpen: w.grid() };
    sys.onLateOpen(h);
    assert.equal(w.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0, 'no announce after reset');
    assert.equal(sys._gridWake, null, 'no wake after reset');
});

test('n4. reset() inside the grid wait does not announce npc_opened_room', () => {
    const w = makeOpenRoomWorld();
    const sys = w.start(NPCNeedsSystem);
    const h = toDoor(w, sys);
    w.settle(h, 'opened');
    w.step(sys, 1);
    sys.reset(OPEN_ROOM_SEED);
    assert.equal(w.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0);
});

test('R2 m2. a repeat handle (the server already held the room) is never announced at any of the emit sites', () => {
    // 1. reaped after its job ended (timeout / abort), 2. late open after the cap, 3. aborted after it opened
    for (const how of ['timeout', 'abort']) {
        const w = makeOpenRoomWorld();
        const sys = w.start(NPCNeedsSystem);
        const h = toDoor(w, sys);
        h.repeat = true;
        if (how === 'timeout') w.until(sys, () => w.log(sys, 'ana', 'open_room_failed').length > 0, OPEN_ROOM_HOLD_TICKS + 20);
        else { sys.isAvailable = id => id !== 'ana'; w.step(sys, 1); }
        w.settle(h, 'opened');
        w.step(sys, 3);
        assert.equal(w.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0, `${how}: a repeat stays quiet`);
    }
    const w2 = makeOpenRoomWorld();
    const s2 = w2.start(NPCNeedsSystem);
    const h2 = toDoor(w2, s2);
    h2.repeat = true;
    w2.settle(h2, 'timeout');
    w2.step(s2, 2);
    h2.lateOpen = { why: 'opened', openedAt: s2.clockMs, seqAtOpen: w2.grid() };
    s2.onLateOpen(h2);
    assert.equal(w2.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0, 'late open: quiet');
    const w3 = makeOpenRoomWorld();
    const s3 = w3.start(NPCNeedsSystem);
    const h3 = toDoor(w3, s3);
    h3.repeat = true;
    w3.settle(h3, 'opened');
    w3.step(s3, 1);
    s3.isAvailable = id => id !== 'ana';
    w3.step(s3, 1);
    assert.equal(w3.log(s3, 'ana', 'visit_dropped').length, 1, 'aborted in the grid wait');
    w3.bumpGrid();
    w3.step(s3, 12);
    assert.equal(w3.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0, 'aborted after open: quiet');
    // the running-trip finish site too
    const w4 = makeOpenRoomWorld();
    const s4 = w4.start(NPCNeedsSystem);
    const h4 = toDoor(w4, s4);
    h4.repeat = true;
    openAndMove(w4, s4, h4);
    w4.step(s4, 12);
    assert.equal(w4.calls.emits.filter(e => e.name === 'npc_opened_room:ana').length, 0, 'finish: quiet');
});
