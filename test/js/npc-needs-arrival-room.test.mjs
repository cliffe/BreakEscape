// An arrival counts only where the NPC could have reached the spot: ARRIVAL_NEAR_PX (48 px) is a
// straight line, so a guest stopped in the corridor at (746,704) was taken as at the bunk in the
// cabin beside it, and "used" it through the wall. _arrivedAcrossWall: different rooms and a long
// (or no) walk between the two points is far; a short walk through an open doorway still counts.
// Run with: node test/js/npc-needs-arrival-room.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem, NEEDS_TICK_MS } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

// The cabin is x < 736, the corridor x >= 736 (one wall between). The bunk's use cell (the stub's
// approach cell, 32 px below the object) is at (720,680), inside the cabin by the wall.
const CABIN_EDGE = 736;
function cabin({ bunk = { x: 720, y: 648 }, route = 'wall' } = {}) {
    const w = makeWorld({
        npcs: {
            guest: {
                pos: { x: 900, y: 704 }, room: 'corridor',
                rec: { id: 'guest', needs: { rest: { decayPerMin: 0.1, urgentAt: 50, initial: 10, jitterPct: 0 } } }
            }
        },
        objects: [{ id: 'bunk', ...bunk, roomId: 'cabin', affordance: { satisfies: 'rest', restores: 60, useSeconds: 20 } }],
        arrive: false
    });
    w.world.roomAtPoint = (x) => (x < CABIN_EDGE ? 'cabin' : 'corridor');
    const routes = [];
    w.world.routeLength = (from, to, opts) => {
        routes.push({ from, to, opts });
        const straight = Math.hypot(to.x - from.x, to.y - from.y);
        // 'wall': round by the cabin door, a long walk; 'door': an open doorway, the straight line
        const length = route === 'wall' ? straight + 400 : route === 'none' ? null : straight;
        return opts?.detail ? { length, known: true } : length;
    };
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    return { w, sys, routes };
}

const evs = (sys, ev) => sys.getLog().filter(e => e.npc === 'guest' && e.ev === ev);

/** Start the bunk job, then report an arrival where the guest stands (the behaviour layer's stop). */
function arriveAt(w, sys, x, y) {
    let guard = 0;
    while (!sys.states.get('guest').job?.moveId && guard++ < 20) sys.step(NEEDS_TICK_MS);
    const s = sys.states.get('guest');
    assert.equal(s.job?.targetId, 'bunk', 'the guest set off for the bunk');
    w.pos.guest.x = x; w.pos.guest.y = y;
    w.pos.guest.roomId = w.world.roomAtPoint(x, y);
    sys.onArrived('guest', 'needs', { x, y, moveId: s.job.moveId });
    sys.step(NEEDS_TICK_MS);
    return s;
}

test('arrival room: stopped in the corridor 26 px from the bunk cell, through the wall, is not there (failed before the fix)', () => {
    const { w, sys } = cabin();
    const moves = () => w.calls.moves.filter(m => m.id === 'guest').length;
    let guard = 0;
    while (!sys.states.get('guest').job?.moveId && guard++ < 20) sys.step(NEEDS_TICK_MS);
    const before = moves();
    const s = arriveAt(w, sys, 746, 684);
    assert.notEqual(s.job?.phase, 'using', 'not using the bunk from the corridor');
    assert.equal(evs(sys, 'using').length, 0);
    assert.equal(evs(sys, 'arrival_far').length, 1, 'logged as a far arrival');
    assert.equal(moves(), before + 1, 'and the walk is issued again, into the cabin');
});

test('arrival room: a second stop in the corridor fails the job; the bunk is never used', () => {
    const { w, sys } = cabin();
    arriveAt(w, sys, 746, 684);
    const s = sys.states.get('guest');
    sys.onArrived('guest', 'needs', { x: 746, y: 684, moveId: s.job.moveId });
    sys.step(NEEDS_TICK_MS);
    assert.equal(evs(sys, 'using').length, 0);
    assert.ok(evs(sys, 'job_failed').some(e => e.reason === 'arrival_far'), 'failed as a far arrival');
});

test('arrival room: the same stop inside the cabin counts as before', () => {
    const { w, sys, routes } = cabin();
    const s = arriveAt(w, sys, 706, 684);
    assert.equal(s.job.phase, 'using');
    assert.equal(evs(sys, 'arrival_far').length, 0);
    assert.equal(routes.filter(r => r.opts?.detail).length, 0, 'same room: no route is asked for');
});

test('arrival room: a doorway object across a room edge still counts (short walk through the open doorway)', () => {
    const { w, sys } = cabin({ route: 'door' });
    const s = arriveAt(w, sys, 746, 684);
    assert.equal(s.job.phase, 'using');
    assert.equal(evs(sys, 'arrival_far').length, 0);
});

test('arrival room: a counter or bench whose use cell lies in the next room counts when the NPC stands in that room', () => {
    // The object is in the cabin; its use cell (approach cell) is over the edge, in the corridor
    const { w, sys, routes } = cabin({ bunk: { x: 760, y: 648 } });
    const s = arriveAt(w, sys, 770, 684);
    assert.equal(s.job.phase, 'using');
    assert.equal(routes.filter(r => r.opts?.detail).length, 0, 'arrival and use cell share a room: no route asked for');
});

test('arrival room: no path at all between the two points is far; an unknown route keeps the old rule', () => {
    {
        const { w, sys } = cabin({ route: 'none' });
        const s = arriveAt(w, sys, 746, 684);
        assert.notEqual(s.job?.phase, 'using');
        assert.equal(evs(sys, 'arrival_far').length, 1);
    }
    {
        const { w, sys } = cabin();
        w.world.routeLength = (from, to, opts) => (opts?.detail ? { length: null, known: false } : null);   // grid not ready
        const s = arriveAt(w, sys, 746, 684);
        assert.equal(s.job.phase, 'using');
    }
});

test('arrival room: a world with no roomAtPoint (the node stubs) keeps the straight-line rule', () => {
    const { w, sys } = cabin();
    delete w.world.roomAtPoint;
    let guard = 0;
    while (!sys.states.get('guest').job?.moveId && guard++ < 20) sys.step(NEEDS_TICK_MS);
    const s = sys.states.get('guest');
    w.pos.guest.x = 746; w.pos.guest.y = 684;
    sys.onArrived('guest', 'needs', { x: 746, y: 684, moveId: s.job.moveId });
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.job.phase, 'using');
});
