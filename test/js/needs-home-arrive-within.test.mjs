// The needs walk home passes arriveWithin: 3, so the behaviour layer's goToAndStay guard walks on to
// the post itself instead of counting the move arrived one tile (32 px) short of it (m05: Lisa,
// Bernadette, Niamh parked 22-32 px off their posts). A held post still falls back to the one-tile
// stop after 1.5 s. Run with: node test/js/needs-home-arrive-within.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
globalThis.window.seating = undefined;
globalThis.window.npcNeedsSystem = { onExternalMove() {} };
const emits = [];
globalThis.window.eventDispatcher = { emit(name, data) { emits.push({ name, data }); } };

const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');
const { NPCNeedsSystem, NEEDS_TICK_MS, RETURN_YIELD_MS, createEngineWorld } = await import('../../public/break_escape/js/systems/npc-needs.js');
const { makeWorld } = await import('./fixtures/needs-stub-world.mjs');

function homeSystem(pos) {
    const w = makeWorld({
        npcs: { clerk: { pos, rec: { id: 'clerk', needsHome: 'clerk_pc', needs: { caffeine: { decayPerMin: 8, urgentAt: 30, initial: 50, jitterPct: 10 } } } } },
        objects: [{ id: 'clerk_pc', x: 100, y: 68, affordance: { accepts: ['found_item'], useSeconds: 10 } }],
        arrive: false
    });
    const calls = [];
    const moveTo = w.world.moveTo;
    w.world.moveTo = (id, x, y, speed, opts) => { calls.push({ id, x, y, opts }); return moveTo(id, x, y, speed, opts); };
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    const s = sys.states.get('clerk');
    s.home = { x: 100, y: 100, roomId: 'office' };
    return { sys, s, calls, w };
}

test('_goHome passes arriveWithin: 3 on a real walk home', () => {
    const { sys, s, calls } = homeSystem({ x: 300, y: 100 });
    sys._goHome(s);
    assert.equal(calls.length, 1, 'one moveTo');
    assert.equal(calls[0].x, 100);
    assert.equal(calls[0].opts.arriveWithin, 3);
    // a stall re-issue keeps it
    sys._goHome(s, { yieldToPlayer: false, keepFarFlag: true, reroute: true });
    assert.equal(calls[1].opts.arriveWithin, 3, 'the re-issue too');
});

test('a home within HOME_EPS takes the synthetic arrival and issues no moveTo', () => {
    const { sys, s, calls } = homeSystem({ x: 108, y: 100 });
    sys._goHome(s);
    assert.equal(calls.length, 0, 'no walk');
    assert.deepEqual(sys._arrivals.get('clerk'), { synthetic: true, moveId: null });
});

function stubBehavior(body) {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'tester';
    b.direction = 'down';
    b.config = { patrol: { waypoints: [], speed: 80, enabled: false, waypointIndex: 0, waypointMode: 'sequential', changeDirectionInterval: 3000 } };
    b.sprite = { body: { setVelocity() {} } };
    b.currentPath = [];
    b.pathIndex = 0;
    b.isMoving = false;
    b.playAnimation = () => {};
    b._clearPatrolPathDebug = () => {};
    b.npcBodyPos = () => body;
    return b;
}

const arrivals = () => emits.filter(e => e.name === 'npc_arrived:tester');
function liveWalk(body, opts) {
    const b = stubBehavior(body);
    b.goToAndStay(100, 100, 80, { owner: 'needs', moveId: 5, ...opts });
    // a live walk: a target, and a path with a node still ahead
    b.patrolTarget = { x: 100, y: 100, dwellTime: 0 };
    b.currentPath = [{ x: 100, y: 100 }];
    b.pathIndex = 0;
    b.pathFollowingActive = true;
    b.lastPatrolChange = 1000;
    b._handleBlockerAhead = () => false;
    b._checkPathStuck = () => false;
    b._waitAtHeldGate = () => false;
    return b;
}

test('goToAndStay with arriveWithin 3, 25 px off: no arrival until held over 1.5 s, then once', () => {
    emits.length = 0;
    const body = { x: 125, y: 100 };
    const b = stubBehavior(body);
    b.goToAndStay(100, 100, 80, { owner: 'needs', moveId: 5, arriveWithin: 3 });
    // a live walk: a target, and a path with a node still ahead
    b.patrolTarget = { x: 100, y: 100, dwellTime: 0 };
    b.currentPath = [{ x: 100, y: 100 }];
    b.pathIndex = 0;
    b.pathFollowingActive = true;
    b.lastPatrolChange = 1000;
    b._handleBlockerAhead = () => false;
    b._checkPathStuck = () => false;
    b._waitAtHeldGate = () => false;
    const arrivals = () => emits.filter(e => e.name === 'npc_arrived:tester');
    const l = console.log; console.log = () => {};
    try {
        b.updatePatrol(1000, 16);
        assert.equal(arrivals().length, 0, 'no arrival 25 px short on the first update');
        b.updatePatrol(2000, 16);
        assert.equal(arrivals().length, 0, '1.0 s held is not enough');
        b.updatePatrol(2600, 16);
        assert.equal(arrivals().length, 1, 'held over 1.5 s: the one-tile fallback fires');
        assert.equal(arrivals()[0].data.moveId, 5);
        b.updatePatrol(3000, 16);
        assert.equal(arrivals().length, 1, 'once');
    } finally { console.log = l; }
});

// Live-ish walk: a needs trip (as npc-needs-stuck-walk.test.mjs) wedged on the way home.
test('a stalled walk home is re-issued through the real path with arriveWithin 3', () => {
    const w = makeWorld({
        npcs: { clerk: { pos: { x: 100, y: 100 }, rec: { id: 'clerk', needsHome: 'clerk_pc', needs: { caffeine: { decayPerMin: 8, urgentAt: 30, initial: 50, jitterPct: 10 } } } } },
        objects: [
            { id: 'clerk_pc', x: 100, y: 68, affordance: { accepts: ['found_item'], useSeconds: 10 } },
            { id: 'coffee_machine', x: 300, y: 300, affordance: { satisfies: 'caffeine', restores: 70, useSeconds: 40 } }
        ],
        arrive: false
    });
    const calls = [];
    const moveTo = w.world.moveTo;
    w.world.moveTo = (id, x, y, speed, opts) => { calls.push({ id, x, y, opts }); return moveTo(id, x, y, speed, opts); };
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    let guard = 0;
    while (sys.states.get('clerk').job?.phase !== 'goto_target' && guard++ < 4000) sys.step(NEEDS_TICK_MS);
    const job = sys.states.get('clerk').job;
    w.pos.clerk.x = job.dest.x; w.pos.clerk.y = job.dest.y;
    sys.onArrived('clerk', 'needs', { x: job.dest.x, y: job.dest.y, moveId: job.moveId });
    sys.step(41000);
    assert.equal(sys.getState('clerk').mode, 'returning');
    const home = sys.states.get('clerk').home;
    const homeCalls = () => calls.filter(c => c.x === home.x && c.y === home.y);
    assert.equal(homeCalls().at(-1).opts.arriveWithin, 3, 'the first walk home');
    w.pos.clerk.x = 200; w.pos.clerk.y = 200;   // wedged half way
    sys.step(NEEDS_TICK_MS);
    const before = homeCalls().length;
    sys.step(RETURN_YIELD_MS + NEEDS_TICK_MS);
    assert.ok(homeCalls().length > before, 'the stall re-issued the walk home');
    assert.equal(homeCalls().at(-1).opts.reroute, true);
    assert.equal(homeCalls().at(-1).opts.arriveWithin, 3, 'and the re-issue keeps arriveWithin');
});

test('the engine world moveTo forwards arriveWithin 3 to goToAndStay (and 0 when absent)', () => {
    const seen = [];
    globalThis.window.npcBehaviorManager = { goToAndStay: (id, x, y, speed, opts) => { seen.push(opts); return { moveId: 1 }; }, getBehavior: () => null };
    try {
        const world = createEngineWorld();
        world.moveTo('clerk', 100, 100, 80, { arriveWithin: 3 });
        world.moveTo('clerk', 100, 100, 80, {});
    } finally { delete globalThis.window.npcBehaviorManager; }
    assert.equal(seen[0]?.arriveWithin, 3);
    assert.equal(seen[1]?.arriveWithin, 0);
});

test('contrast: goToAndStay without arriveWithin, 25 px off, arrives on the first update', () => {
    emits.length = 0;
    const b = liveWalk({ x: 125, y: 100 }, {});
    const l = console.log; console.log = () => {};
    try {
        b.updatePatrol(1000, 16);
        assert.equal(arrivals().length, 1, 'the one-tile stop fires at once');
    } finally { console.log = l; }
});

test('t1: leaving the ring restarts the 1.5 s hold', () => {
    emits.length = 0;
    const body = { x: 125, y: 100 };
    const b = liveWalk(body, { arriveWithin: 3 });
    const l = console.log; console.log = () => {};
    try {
        b.updatePatrol(1000, 16);                       // enters the ring: hold starts
        body.x = 140;
        b.updatePatrol(1500, 16);                       // sidestepped out (40 px)
        body.x = 125;
        b.updatePatrol(2600, 16);                       // back, 1.6 s after first entry
        assert.equal(arrivals().length, 0, 'the hold restarted: no arrival 25 px short');
        b.updatePatrol(4000, 16);                       // 1.4 s held
        assert.equal(arrivals().length, 0, '1.4 s is not enough');
        b.updatePatrol(4200, 16);                       // 1.6 s held
        assert.equal(arrivals().length, 1, 'held over 1.5 s again: one arrival');
    } finally { console.log = l; }
});
