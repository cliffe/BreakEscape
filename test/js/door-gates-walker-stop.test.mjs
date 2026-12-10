// E-Gate gate-hold: an openFor needs walker whose path was planned straight through the carved
// doorway of a gate that is shut and held against her stops at the doorway's edge instead of
// crossing (nothing collides an NPC with a door). Her waiting feeds the guard clocks: the 5 s
// turn-back fails the trip as gate_held before the 8 s cap, she passes once the player steps
// away, and with no player near nothing changes.
// Run with: NODE_PATH=<repo>/node_modules node test/js/door-gates-walker-stop.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = globalThis.window || {};
window.seating = undefined;
const { DoorGates, GUARD_TURN_BACK_MS, HELD_UP_CAP_MS } =
    await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');

const NEAR = { x: 100, y: 150 };   // within openRadius of the gate at (100, 100), off the doorway
const FAR = { x: 400, y: 400 };
const at = (p) => ({ ...p });
const quiet = (fn) => {
    const l = console.log, w = console.warn;
    console.log = () => {}; console.warn = () => {};
    try { return fn(); } finally { console.log = l; console.warn = w; }
};

function setup(player) {
    const events = [], failed = [];
    const sprite = { x: 60, y: 170, visible: true, active: true, body: { enable: true, setVelocity() {} } };
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, {
        npcId: 'priya', direction: 'up', roomId: 'lobby', sprite, isMoving: false,
        config: { patrol: { waypoints: [], speed: 80, enabled: false, waypointIndex: 0, waypointMode: 'sequential' } },
        currentPath: [], pathIndex: 0, playAnimation() {}, _clearPatrolPathDebug() {},
        npcBodyPos: () => ({ x: sprite.x, y: sprite.y })
    });
    const trip = () => {
        quiet(() => b.goToAndStay(100, 20, 80, { owner: 'needs', destRoom: 'vault' }));
        // the path a needs plan carves straight through the doorway
        b.currentPath = [{ x: 100, y: 170 }, { x: 100, y: 20 }];
        b.pathIndex = 0;
    };
    window.npcNeedsSystem = { onExternalMove() {}, onGateHeld(id) { failed.push(id); b._moveDestRoom = undefined; b.currentPath = []; return true; /* she goes home: the trip is gone */ } };
    window.npcManager = { npcs: new Map([['priya', { id: 'priya', _sprite: sprite }]]) };
    window.npcBehaviorManager = { getBehavior: (id) => (id === 'priya' ? b : null) };
    window.player = at(player);
    window.currentPlayerRoom = 'lobby';
    window.lastPlayerRoom = 'lobby';
    window.gameState = { globalVariables: { disguised: false } };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.playUISound = () => {};
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    const mk = (roomId, connectedRoom, direction, extra = {}) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false, ...extra }
    });
    const gates = new DoorGates();
    gates.register(mk('lobby', 'vault', 'north', { requires: 'vault_badge', lockType: 'rfid', locked: false }),
        { openFor: ['priya'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised' });
    gates.register(mk('vault', 'lobby', 'south'), null);
    window.doorGates = gates;
    return { b, sprite, gates, g: gates.groupsFor('vault')[0], events, failed, trip };
}

// One 100 ms frame: the walker's own step (the same hook updatePatrol calls before moving), then
// the gate's tick. She advances 8 px toward her waypoint unless she waits.
function frame(s, t) {
    const b = s.b, sp = s.sprite;
    if (b.currentPath.length && b.pathIndex < b.currentPath.length) {
        const wp = b.currentPath[b.pathIndex];
        const dx = wp.x - sp.x, dy = wp.y - sp.y, d = Math.hypot(dx, dy);
        if (d < 8) b.pathIndex++;
        else if (!b._waitAtHeldGate(wp, sp.x, sp.y)) { sp.x += dx / d * 8; sp.y += dy / d * 8; }
    }
    b.roomId = sp.y < 100 ? 'vault' : 'lobby';
    s.gates.update(t);
}

test('held shut: the straight path stops at the doorway edge, then turns back as gate_held before the cap', () => {
    const s = setup(NEAR);
    s.trip();
    let minY = Infinity, turnedAt = null;
    for (let t = 0; t <= 9000; t += 100) {
        quiet(() => frame(s, t));
        minY = Math.min(minY, s.sprite.y);
        if (turnedAt === null && s.failed.length) turnedAt = t;
    }
    assert.ok(minY >= 132, `she never stepped onto the doorway (rect bottom 132), nearest y ${minY}`);
    assert.ok(turnedAt !== null, 'turned back');
    assert.ok(turnedAt >= GUARD_TURN_BACK_MS && turnedAt < HELD_UP_CAP_MS, `turn-back near 5 s, before the 8 s cap, got ${turnedAt}`);
    assert.deepEqual(s.failed, ['priya'], 'the needs job failed once (gate_held)');
    assert.equal(s.events.filter(e => e[0] === 'door_gate_guard_turned_back').length, 1);
    assert.equal(s.events.filter(e => e[0] === 'npc_held_up_released').length, 0, 'the cap never released her');
    assert.equal(s.g.open, false);
});

test('the player steps away: a later attempt passes through the gate', () => {
    const s = setup(NEAR);
    s.trip();
    for (let t = 0; t <= 6000; t += 100) quiet(() => frame(s, t));
    assert.deepEqual(s.failed, ['priya']);
    window.player = at(FAR);
    s.trip();                      // her retry: a fresh trip, planned through the carved doorway again
    let reached = false;
    for (let t = 6100; t <= 12000 && !reached; t += 100) {
        quiet(() => frame(s, t));
        reached = s.sprite.y < 68;
    }
    assert.ok(reached, `she crossed (y ${s.sprite.y})`);
    assert.equal(s.failed.length, 1, 'no second turn-back');
});

test('no player near: the normal pass-through is unchanged and she is never halted', () => {
    const s = setup(FAR);
    s.trip();
    let halts = 0, reached = false;
    const orig = s.b._waitAtHeldGate.bind(s.b);
    s.b._waitAtHeldGate = (...a) => { const r = orig(...a); if (r) halts++; return r; };
    for (let t = 0; t <= 9000 && !reached; t += 100) {
        quiet(() => frame(s, t));
        reached = s.sprite.y < 68;
    }
    assert.ok(reached, 'crossed');
    assert.equal(halts, 0);
    assert.equal(s.failed.length, 0);
});

test('heldGateAhead: only a step onto the doorway, only while held, never from inside it', () => {
    const s = setup(NEAR);
    const g = s.gates;
    assert.ok(g.heldGateAhead('priya', { x: 100, y: 140 }, { x: 100, y: 20 }), 'step north onto the doorway edge');
    assert.equal(g.heldGateAhead('priya', { x: 100, y: 170 }, { x: 100, y: 20 }), null, 'a step still well short of it');
    assert.ok(g.heldGateAhead('priya', { x: 100, y: 120 }, { x: 100, y: 20 }), 'inside the doorway but short of its centre line: still held');
    assert.equal(g.heldGateAhead('priya', { x: 100, y: 90 }, { x: 100, y: 20 }), null, 'past the centre line: she finishes crossing, never trapped');
    assert.equal(g.heldGateAhead('priya', { x: 100, y: 120 }, { x: 100, y: 170 }), null, 'heading back out: free to go');
    assert.equal(g.heldGateAhead('priya', { x: 100, y: 140 }, { x: 160, y: 140 }), null, 'a step sideways');
    assert.equal(g.heldGateAhead('other', { x: 100, y: 140 }, { x: 100, y: 20 }), null, 'not on the gate\'s openFor');
    window.player = at(FAR);
    assert.equal(g.heldGateAhead('priya', { x: 100, y: 140 }, { x: 100, y: 20 }), null, 'player gone: not held');
});

test('a walker whose move does not want this gate is never halted (no clock would end it)', () => {
    const s = setup(NEAR);
    s.sprite.x = 100; s.sprite.y = 140;
    s.b.currentPath = [{ x: 100, y: 20 }]; s.b.pathIndex = 0;   // no needs trip: wantsToCrossGate is false
    assert.equal(s.b._waitAtHeldGate({ x: 100, y: 20 }, 100, 140), false);
});

test('creep into the pad: a walker nudged a few px at a time onto the doorway is never let through while held', () => {
    // Live game 19857: she halted short of the doorway, then crept 4-5 px per 0.5 s until her feet
    // were inside the 2 px pad, where the old "never from inside the pad" exemption let her walk on.
    const s = setup(NEAR);
    s.trip();
    s.sprite.x = 100; s.sprite.y = 140;      // halted at the edge (rect bottom 132, pad 134)
    let minY = s.sprite.y;
    for (let t = 0; t <= 4400; t += 100) {
        if (t % 500 === 0) s.sprite.y -= 4.5;   // the creep: one frame of movement every 0.5 s
        quiet(() => frame(s, t));
        minY = Math.min(minY, s.sprite.y);
    }
    // creep alone reaches y ~ 118 (inside the pad and the doorway); she never walks on by herself
    assert.ok(minY > 100, `never past the doorway's centre line, got ${minY}`);
    for (let t = 4500; t <= 9000; t += 100) { quiet(() => frame(s, t)); minY = Math.min(minY, s.sprite.y); }
    assert.ok(minY > 100, `still on the near side after the turn-back window, got ${minY}`);
    assert.deepEqual(s.failed, ['priya'], 'turned back (gate_held) before the cap');
    assert.equal(s.events.filter(e => e[0] === 'npc_held_up_released').length, 0);
});

test('from inside the pad, held: halts; past the centre: walks on', () => {
    const s = setup(NEAR);
    assert.ok(s.gates.heldGateAhead('priya', { x: 100, y: 133 }, { x: 100, y: 20 }), 'in the 2 px pad');
    assert.ok(s.gates.heldGateAhead('priya', { x: 100, y: 133 }, { x: 100, y: 125 }), 'short step from the pad');
    assert.equal(s.gates.heldGateAhead('priya', { x: 100, y: 133 }, { x: 100, y: 170 }), null, 'leaving');
});
