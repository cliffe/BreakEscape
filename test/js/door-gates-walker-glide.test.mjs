// E-Gate gate-hold, second slice. An openFor needs walker must never cross a shut gate while the
// player holds it. Three holes the first slice (door-gates-walker-stop) left:
//  1. A replan near the gate that finds no path left her velocity alone and updatePatrol returned
//     early on the retry back-off, so she glided through at walking speed (live game 19876).
//  2. Anything else that put her into or across the doorway (a shove, a squeeze, a long frame)
//     was not caught: DoorGates.update now keeps her on her side while the gate is shut and held.
//  3. The player's body halted her beyond openRadius (live game 19884, 82 px out), so the guard
//     clocks never ran: a guard who wants to cross counts from openRadius + GUARD_REACH_EXTRA_PX
//     while the gate is held.
// Run with: NODE_PATH=<repo>/node_modules node test/js/door-gates-walker-glide.test.mjs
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
const { DoorGates, GUARD_TURN_BACK_MS } =
    await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');

const NEAR = { x: 100, y: 150 };   // within openRadius (56) of the gate centre (100, 100)
const FAR = { x: 400, y: 400 };
const BODY_OFF = 31;               // the body centre sits this far below the sprite origin
const quiet = (fn) => {
    const l = console.log, w = console.warn;
    console.log = () => {}; console.warn = () => {};
    try { return fn(); } finally { console.log = l; console.warn = w; }
};

// A walker (real NPCBehavior) with a body that keeps its velocity between behaviour updates.
function setup(player, { startY = 170 } = {}) {
    const events = [], failed = [];
    const centre = { x: 100, y: startY };
    const vel = { x: 0, y: 0 };
    const sprite = {
        x: centre.x, y: centre.y - BODY_OFF, visible: true, active: true, scene: { time: { now: 0 } },
        body: {
            enable: true, center: centre,
            setVelocity(x, y) { vel.x = x; vel.y = y; },
            reset(x, y) { centre.x = x; centre.y = y + BODY_OFF; vel.x = 0; vel.y = 0; }
        }
    };
    let now = 0;
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'priya'; b.roomId = 'lobby'; b.direction = 'up'; b.currentState = 'patrol'; b.sprite = sprite;
    b.validateWaypoints = () => {};
    b.config = quiet(() => b.parseConfig({ patrol: { waypoints: [{ x: 1, y: 1 }] } }));
    b.npcBodyPos = () => ({ x: centre.x, y: centre.y });
    b.playAnimation = () => {};
    b._clearPatrolPathDebug = () => {};
    b._drawPatrolPathDebug = () => {};
    b._handleBlockerAhead = () => false;
    b._checkPathStuck = () => false;
    b.clockNow = () => now;
    const pf = { noPathNearGate: false };
    b.pathfindingManager = {
        findNearestWalkableWorldCell: (x, y) => ({ x, y }),
        findNearestWalkableStartCell: (x, y) => ({ x, y }),
        findWorldPath: (sx, sy, ex, ey, cb) => {
            if (pf.noPathNearGate && Math.hypot(sx - 100, sy - 100) <= 70) return cb(null);
            cb([{ x: ex, y: ey }]);
        }
    };
    window.rooms = { lobby: { position: { x: 0, y: 0 } }, vault: { position: { x: 0, y: 0 } } };
    window.npcNeedsSystem = { onExternalMove() {}, onGateHeld(id) { failed.push(id); b._moveDestRoom = undefined; return true; } };
    window.npcManager = { npcs: new Map([['priya', { id: 'priya', _sprite: sprite }]]) };
    window.npcBehaviorManager = { getBehavior: (id) => (id === 'priya' ? b : null) };
    window.player = { ...player };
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
    const g = gates.groupsFor('vault')[0];
    const trip = () => quiet(() => b.goToAndStay(100, 20, 80, { owner: 'needs', destRoom: 'vault', moveId: 1 }));
    // One 50 ms frame: behaviour, then physics (velocity kept between behaviour updates), then the gate.
    const frame = (t) => {
        now = t; sprite.scene.time.now = t;
        quiet(() => b.updatePatrol(t, 50));
        centre.x += vel.x * 0.05; centre.y += vel.y * 0.05;
        sprite.x = centre.x; sprite.y = centre.y - BODY_OFF;
        b.roomId = centre.y < 100 ? 'vault' : 'lobby';
        quiet(() => gates.update(t));
    };
    return { b, sprite, centre, vel, gates, g, events, failed, trip, frame, pf };
}

test('a replan near the held gate that finds no path stops her: no glide through the shut gate', () => {
    const s = setup(NEAR);
    s.trip();
    let t = 0, replanned = false, velAfterNoPath = null, minY = Infinity;
    for (; t <= 4000; t += 50) {
        s.frame(t);
        if (!replanned && s.centre.y <= 150) {
            // the bump or recalc path: a re-plan from here, and the pathfinder has no answer now
            replanned = true;
            s.pf.noPathNearGate = true;
            s.b.patrolTarget = null; s.b.currentPath = []; s.b.pathIndex = 0;
            quiet(() => s.b.chooseWaypointTarget(t));
            velAfterNoPath = { ...s.vel };
        }
        minY = Math.min(minY, s.centre.y);
    }
    assert.ok(replanned, 'the no-path replan happened');
    assert.equal(Math.hypot(velAfterNoPath.x, velAfterNoPath.y), 0, `no path: she stops (velocity ${JSON.stringify(velAfterNoPath)})`);
    assert.ok(minY >= 132, `she never reached the doorway (rect bottom 132), nearest y ${minY.toFixed(1)}`);
    assert.equal(s.g.open, false);
});

test('every no-path branch zeroes the body: waypoint, route gate approach and stuck recovery', () => {
    const s = setup(NEAR);
    s.trip();
    s.pf.noPathNearGate = true;
    // _recoverFromStuck, attempt 1 (re-path), the pathfinder answers no path
    s.vel.x = 0; s.vel.y = -80;
    quiet(() => s.b._recoverFromStuck(1, s.centre.x, s.centre.y, 0));
    assert.equal(Math.hypot(s.vel.x, s.vel.y), 0, 'stuck recovery with no path: stopped');
    // _approachRouteGate with no path answer
    s.trip(); s.vel.x = 0; s.vel.y = -80;
    window.doorGates.approachPoint = () => ({ x: 100, y: 140 });
    quiet(() => s.b._approachRouteGate(s.b.pathfindingManager, ['vault']));
    assert.equal(Math.hypot(s.vel.x, s.vel.y), 0, 'gate approach with no path: stopped');
    // updatePatrol on the retry back-off with an empty path
    s.b.currentPath = []; s.b.patrolTarget = null; s.b._pathRetryAfter = 5000; s.vel.x = 0; s.vel.y = -80;
    quiet(() => s.b.updatePatrol(1000, 50));
    assert.equal(Math.hypot(s.vel.x, s.vel.y), 0, 'retry back-off with no path: stopped');
});

test('side check: held and shut, a body put into or across the doorway is put back on its own side', () => {
    const s = setup(NEAR, { startY: 170 });
    s.gates.update(0);                          // she is south of the gate: the side is remembered
    s.centre.y = 120; s.sprite.y = 120 - BODY_OFF;   // shoved into the doorway (rect y 68..132)
    s.vel.y = -80;
    s.gates.update(50);
    assert.ok(s.centre.y > 132, `back at the south edge, y ${s.centre.y}`);
    assert.ok(Math.abs(s.centre.y - 132) <= 6, `at the edge, not far back, y ${s.centre.y}`);
    assert.equal(s.vel.y, 0, 'velocity zeroed');
    assert.equal(s.sprite.y, s.centre.y - BODY_OFF, 'sprite moved with the body');
    s.centre.y = 40; s.sprite.y = 40 - BODY_OFF;   // one long frame: right across to the north side
    s.gates.update(100);
    assert.ok(s.centre.y > 132 && s.centre.y <= 138, `back on the south side, y ${s.centre.y}`);
    assert.equal(s.g.open, false);
});

test('side check: from the north side she is put back north', () => {
    const s = setup(NEAR, { startY: 40 });
    s.gates.update(0);
    s.centre.y = 90; s.sprite.y = 90 - BODY_OFF;   // inside the doorway, north of the centre line
    s.gates.update(50);
    assert.ok(s.centre.y < 68 && s.centre.y >= 62, `back at the north edge, y ${s.centre.y}`);
});

test('side check: not held (player away) or gate open, nobody is moved', () => {
    const far = setup(FAR, { startY: 170 });
    far.gates.update(0);
    far.centre.y = 120; far.sprite.y = 120 - BODY_OFF;
    far.gates.update(50);
    assert.equal(far.centre.y, 120, 'player away: the gate is not held, she is left alone');
    const open = setup(NEAR, { startY: 170 });
    open.gates.update(0);
    open.g.open = true;
    open.centre.y = 120; open.sprite.y = 120 - BODY_OFF;
    open.gates.update(50);
    assert.equal(open.centre.y, 120, 'gate open: left alone');
});

test('side check: crossing legitimately with the player away is never undone', () => {
    const s = setup(FAR, { startY: 170 });
    s.trip();
    let reached = false;
    for (let t = 0; t <= 12000 && !reached; t += 50) { s.frame(t); reached = s.centre.y < 68; }
    assert.ok(reached, `she crossed (y ${s.centre.y.toFixed(1)})`);
});

test('reach: she halted 82 px out by the player\'s body still gets turned back (gate_held) and never opens it', () => {
    const s = setup(NEAR, { startY: 182 });
    s.trip();
    s.b.currentPath = []; s.b.patrolTarget = null; s.b._pathRetryAfter = 1e9;   // halted: waiting out the body
    let turnedAt = null;
    for (let t = 0; t <= 8000; t += 50) {
        s.frame(t);
        if (turnedAt === null && s.failed.length) turnedAt = t;
    }
    assert.ok(turnedAt !== null, 'turned back');
    assert.ok(turnedAt >= GUARD_TURN_BACK_MS && turnedAt < GUARD_TURN_BACK_MS + 600, `turn-back near 5 s, got ${turnedAt}`);
    assert.equal(s.events.filter(e => e[0] === 'door_gate_guard_turned_back').length, 1);
    assert.equal(s.g.open, false);
});

test('reach: the same distance with the player away is no wait at all (gate not held)', () => {
    const s = setup(FAR, { startY: 182 });
    s.trip();
    s.b.currentPath = []; s.b.patrolTarget = null; s.b._pathRetryAfter = 1e9;
    for (let t = 0; t <= 8000; t += 50) s.frame(t);
    assert.equal(s.failed.length, 0);
    assert.equal(s.events.filter(e => e[0] === 'door_gate_guard_turned_back').length, 0);
});

test('general: with no held gate near (player away) a no-path replan now stops the body too', () => {
    // Was 'scoped': the glide through the back-off was treated as correct when no gate was held
    // (GATE_HOLD review m4). A body left at its walking velocity glides through any door or
    // collider-free gap, so every no-path branch stops it for every NPC (_haltNoPath).
    const s = setup(FAR);
    s.trip();
    s.pf.noPathNearGate = true;
    s.vel.x = 0; s.vel.y = -80;
    s.b.patrolTarget = null; s.b.currentPath = [];
    quiet(() => s.b.chooseWaypointTarget(0));
    assert.equal(s.vel.y, 0, 'no path: stopped even though the gate is not held');
    s.vel.y = -80;
    s.b._pathRetryAfter = 5000;
    quiet(() => s.b.updatePatrol(1000, 50));
    assert.equal(s.vel.y, 0, 'back-off return: stopped too');
});

test('scoped: a walker who is not on the gate\'s openFor is never halted by it', () => {
    const s = setup(NEAR);
    s.b.npcId = 'bystander';
    assert.equal(s.gates.heldGateNear('bystander', { x: 100, y: 150 }), false);
    assert.equal(s.gates.heldGateNear('priya', { x: 100, y: 150 }), true);
    assert.equal(s.gates.heldGateNear('priya', { x: 100, y: 230 }), false, 'beyond openRadius + reach');
});
