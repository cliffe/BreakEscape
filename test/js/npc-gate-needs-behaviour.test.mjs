// E-Gate items 2 and 3 in npc-behavior.js: a needs move remembers its destination room
// (_moveDestRoom), wantsToCrossGate is true only for the gate joining the NPC's room and that
// room, the gate approach is headed [room, destRoom], and turnBackFromGate on a needs move calls
// the needs system's onGateHeld (a patrol guard's turn-back is unchanged).
// Run with: bin/test-js test/js/npc-gate-needs-behaviour.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
globalThis.window.seating = undefined;
globalThis.window.npcNeedsSystem = { onExternalMove() {} };
globalThis.window.eventDispatcher = { emit() {} };

const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');

const quiet = fn => {
    const l = console.log, w = console.warn;
    console.log = () => {}; console.warn = () => {};
    try { return fn(); } finally { console.log = l; console.warn = w; }
};

function stub() {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'clerk';
    b.direction = 'down';
    b.config = { patrol: { waypoints: [], speed: 80, enabled: false, waypointIndex: 0, waypointMode: 'sequential' } };
    b.sprite = { x: 100, y: 100, body: { setVelocity() {} } };
    b.currentPath = [];
    b.pathIndex = 0;
    b.isMoving = false;
    b.playAnimation = () => {};
    b._clearPatrolPathDebug = () => {};
    b.npcBodyPos = () => ({ x: 100, y: 100 });
    b.roomId = 'office';
    return b;
}
const gateOfficeVault = { roomId: 'office', connectedRoom: 'vault' };
const gateVaultOffice = { roomId: 'vault', connectedRoom: 'office' };
const gateOfficeHall = { roomId: 'office', connectedRoom: 'hall' };

function needsMove(b, destRoom = 'vault') {
    quiet(() => b.goToAndStay(300, 100, 80, { owner: 'needs', destRoom }));
    return b;
}

test('goToAndStay stores destRoom for a needs move only', () => {
    assert.equal(needsMove(stub())._moveDestRoom, 'vault');
    const other = stub();
    quiet(() => other.goToAndStay(300, 100, 80, { owner: 'walk', destRoom: 'vault' }));
    assert.equal(other._moveDestRoom, undefined, 'not a needs move');
    const home = stub();
    needsMove(home);
    quiet(() => home.goToAndStay(100, 100, 80, { owner: 'needs' }));
    assert.equal(home._moveDestRoom, undefined, 'a go-home move (no destRoom) resets it');
});

test('cancelMove and the arrival clear _moveDestRoom', () => {
    const a = needsMove(stub());
    quiet(() => a.cancelMove());
    assert.equal(a._moveDestRoom, undefined);
    const b = needsMove(stub());
    quiet(() => b._triggerGoToStayArrival());
    assert.equal(b._moveDestRoom, undefined);
});

test('wantsToCrossGate (needs): true only for the gate between her room and the destination, either listing order', () => {
    const b = needsMove(stub());
    assert.equal(b.wantsToCrossGate(gateOfficeVault), true);
    assert.equal(b.wantsToCrossGate(gateVaultOffice), true);
    assert.equal(b.wantsToCrossGate(gateOfficeHall), false, 'another gate of her room');
    b.roomId = 'vault';
    assert.equal(b.wantsToCrossGate(gateOfficeVault), false, 'already in the destination room');
    b.roomId = null;
    assert.equal(b.wantsToCrossGate(gateOfficeVault), false, 'unknown room');
});

test('wantsToCrossGate: false once a go-home move replaced the trip, and for a needs move with no destination', () => {
    const b = needsMove(stub());
    quiet(() => b.goToAndStay(100, 100, 80, { owner: 'needs' }));
    assert.equal(b.wantsToCrossGate(gateOfficeVault), false);
    const c = stub();
    quiet(() => c.goToAndStay(300, 100, 80, { owner: 'needs' }));
    assert.equal(c.wantsToCrossGate(gateOfficeVault), false);
});

test('turnBackFromGate (needs): calls onGateHeld and reports its answer', () => {
    const calls = [];
    window.npcNeedsSystem = { onExternalMove() {}, onGateHeld: id => { calls.push(id); return true; } };
    try {
        const b = needsMove(stub());
        assert.equal(b.turnBackFromGate(gateOfficeVault), true);
        assert.deepEqual(calls, ['clerk']);
        assert.equal(b.turnBackFromGate(gateOfficeHall), false, 'a gate she does not want: not asked');
        assert.deepEqual(calls, ['clerk']);
        window.npcNeedsSystem.onGateHeld = () => false;
        assert.equal(b.turnBackFromGate(gateOfficeVault), false, 'no job to fail: not turned back');
    } finally { window.npcNeedsSystem = { onExternalMove() {} }; }
});

test('turnBackFromGate: a patrol guard still resumes on his side (unchanged), and never calls onGateHeld', () => {
    let held = 0;
    window.npcNeedsSystem = { onExternalMove() {}, onGateHeld: () => { held++; return true; } };
    try {
        const g = stub();
        g.npcId = 'guard';
        g.roomId = 'hall';
        Object.assign(g.config.patrol, {
            enabled: true, multiRoom: true, currentSegmentIndex: 1,
            route: [{ room: 'hall', waypoints: [] }, { room: 'dock', waypoints: [] }]
        });
        const resumed = [];
        g._resumeOnThisSide = why => { resumed.push(why); return true; };
        assert.equal(g.wantsToCrossGate({ roomId: 'hall', connectedRoom: 'dock' }), true);
        assert.equal(g.turnBackFromGate({ roomId: 'hall', connectedRoom: 'dock' }), true);
        assert.equal(resumed.length, 1);
        assert.equal(held, 0);
    } finally { window.npcNeedsSystem = { onExternalMove() {} }; }
});

test('the no-path branch heads the gate approach with [her room, destRoom]', () => {
    const b = needsMove(stub());
    b.pathfindingManager = {
        findNearestWalkableWorldCell: (x, y) => ({ x, y }),
        findNearestWalkableStartCell: () => ({ x: 100, y: 100 }),
        findWorldPath() {}
    };
    b._resetAvoidForNewTarget = () => {};
    b._planMovePath = (pfm, fx, fy, tx, ty, cb) => cb([]);   // the stop has no path
    const asked = [];
    b._approachRouteGate = (pfm, roomIds) => { asked.push(roomIds); return true; };
    quiet(() => b.chooseWaypointTarget(2000));
    assert.deepEqual(asked, [['office', 'vault']]);
    // without a destination the old null is passed
    const c = stub();
    quiet(() => c.goToAndStay(300, 100, 80, { owner: 'needs' }));
    c.pathfindingManager = b.pathfindingManager;
    c._resetAvoidForNewTarget = () => {};
    c._planMovePath = (pfm, fx, fy, tx, ty, cb) => cb([]);
    const asked2 = [];
    c._approachRouteGate = (pfm, roomIds) => { asked2.push(roomIds); return true; };
    quiet(() => c.chooseWaypointTarget(2000));
    assert.deepEqual(asked2, [null]);
});

test('_approachRouteGate passes the room list on to doorGates.approachPoint', () => {
    const b = stub();
    const seen = [];
    window.doorGates = { approachPoint: (id, pos, roomIds) => { seen.push([id, roomIds]); return null; } };
    try {
        b._approachRouteGate({ findWorldPath() {} }, ['office', 'vault']);
        assert.deepEqual(seen, [['clerk', ['office', 'vault']]]);
    } finally { delete window.doorGates; }
});
