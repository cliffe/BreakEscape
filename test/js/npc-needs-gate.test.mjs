// E-Gate item 2-4 on the needs core: the destination room reaches the move, a gated or locked
// known room opens through the unlock bridge, a refused unlock fails the job open_refused, and
// onGateHeld fails the job gate_held (cooldown, event, go home).
// Run with: bin/test-js test/js/npc-needs-gate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeOpenRoomWorld } from './fixtures/needs-open-room-world.mjs';

/** A world whose door descriptor carries the given tags, with spies on both open adapters. */
function gateWorld(tags, { unlock = 'pending' } = {}) {
    const w = makeOpenRoomWorld();
    const base = w.world.knownRoomDoor;
    w.world.knownRoomDoor = (id, room) => { const d = base(id, room); return d ? { ...d, ...tags } : d; };
    const unlocks = [];
    w.world.unlockRoomForNpc = (door, npcId) => {
        const h = { state: 'pending', why: null, seqAtOpen: null, openedAt: null, npcId };
        unlocks.push({ door, npcId, h });
        if (unlock === 'refused') { h.state = 'refused'; h.why = 'open_refused'; }
        return h;
    };
    const moves = [];
    const moveTo = w.world.moveTo;
    w.world.moveTo = (id, x, y, speed, opts) => { moves.push({ id, x, y, destRoom: opts?.destRoom }); return moveTo(id, x, y, speed, opts); };
    return { w, unlocks, moves };
}
const toDoor = (w, sys) => { w.until(sys, () => w.handles.length > 0 || sys.getState('ana').job?.phase === 'using', 200); };

test('a gated door descriptor opens through unlockRoomForNpc, not openRoomForNpc', () => {
    const { w, unlocks } = gateWorld({ gate: true });
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => unlocks.length > 0, 200);
    assert.equal(unlocks.length, 1);
    assert.equal(unlocks[0].npcId, 'ana');
    assert.equal(unlocks[0].door.gate, true);
    assert.equal(w.opens.length, 0, 'the ordinary adapter is not used');
});

test('a locked-room descriptor opens through unlockRoomForNpc too', () => {
    const { w, unlocks } = gateWorld({ lockedRoom: true });
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => unlocks.length > 0, 200);
    assert.equal(unlocks.length, 1);
    assert.equal(w.opens.length, 0);
});

test('an ordinary descriptor still uses openRoomForNpc and never the unlock bridge', () => {
    const { w, unlocks } = gateWorld({});
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => w.opens.length > 0, 200);
    assert.equal(w.opens.length, 1);
    assert.equal(unlocks.length, 0);
});

test('a refused unlock fails the open_room job with open_refused and cools the room', () => {
    const { w, unlocks } = gateWorld({ gate: true, lockedRoom: true }, { unlock: 'refused' });
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => w.log(sys, 'ana', 'open_room_failed').length > 0, 400);
    const fail = w.log(sys, 'ana', 'open_room_failed')[0];
    assert.ok(fail, 'the trip failed');
    assert.equal(fail.why, 'open_refused');
    assert.equal(unlocks.length, 1);
    assert.equal(sys.getState('ana').job, null, 'no job left');
    w.step(sys, 40);
    assert.equal(unlocks.length, 1, 'the room is cooling: no second attempt at once');
});

test('the walk to the room carries destRoom; the go-home move carries none', () => {
    const { w, moves } = gateWorld({ gate: true });
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => moves.length > 0, 200);
    assert.equal(moves[0].destRoom, 'P2', 'the first leg of the open_room trip heads for P2');
    sys.onGateHeld('ana');
    const home = moves[moves.length - 1];
    assert.ok(home.destRoom == null, 'the go-home move has no destination room');
});

test('onGateHeld: fails the job gate_held, emits npc_job_failed, sets the cooldown and sends her home', () => {
    const { w } = gateWorld({ gate: true });
    const sys = w.start(NPCNeedsSystem);
    w.until(sys, () => !!sys.getState('ana').job, 200);
    const job = sys.getState('ana').job;
    assert.ok(job, 'she has a job');
    const target = job.targetId;
    const before = w.calls.moves.length;
    assert.equal(sys.onGateHeld('ana'), true);
    const ev = w.calls.emits.find(e => e.name === 'npc_job_failed:ana');
    assert.ok(ev, 'npc_job_failed emitted');
    assert.equal(ev.data.reason, 'gate_held');
    assert.equal(w.log(sys, 'ana', 'gate_held').length, 1);
    assert.equal(sys.getState('ana').job, null, 'job aborted');
    assert.ok(sys.states.get('ana').cooldowns[target] > sys.clockMs, 'the target is on cooldown');
    assert.ok(w.calls.moves.length > before, 'a go-home move was issued');
});

test('onGateHeld: false with no job and for an unknown NPC', () => {
    const { w } = gateWorld({});
    const sys = w.start(NPCNeedsSystem);
    assert.equal(sys.onGateHeld('nobody'), false);
    sys.states.get('ben').job = null;
    assert.equal(sys.onGateHeld('ben'), false);
});
