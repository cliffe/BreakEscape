// Three NPC movement fixes in shared engine code (BE0 brief, be/npc-walk-fixes):
//  1. a walk held still by the player's body re-paths round the player (npc-walk.js watch +
//     NPCBehavior.repathAroundPlayer); nobody passes through the player;
//  2. every no-path, retry back-off and in-flight early return zeroes the body for every NPC
//     (_haltNoPath), not only near a held gate (GATE_HOLD review m4);
//  3. setNPCVisible syncs the NPC under its scenario room, so a cross-room walk-out then hide
//     no longer posts a room that does not list her (HTTP 422 from Game#update_npc_state!).
// Run with: node test/js/npc-walk-fixes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, flush } from './helpers/npc-walk-world.mjs';
import { WALK_PLAYER_BLOCK_MS, WALK_PLAYER_REPATH_MAX } from '../../public/break_escape/js/systems/npc-walk.js';

globalThis.window = globalThis.window || globalThis;
window.matchMedia = () => ({ matches: false });
window.eventDispatcher = { emit() {} };
const { NPCBehavior, NPCBehaviorManager } = await import('../../public/break_escape/js/systems/npc-behavior.js');
const quiet = (fn) => {
    const l = console.log, w = console.warn;
    console.log = () => {}; console.warn = () => {};
    try { return fn(); } finally { console.log = l; console.warn = w; }
};

// ── 1. walk held by the player ──────────────────────────────────────────────
test('1: a walker held still with the player against it re-paths after the block time', async () => {
    const w = world({ view: { x: 0, y: 0, width: 400, height: 320 } });
    const b = w.addNpc('visitor', { visible: true, at: { x: 100, y: 160 } });
    b.currentPath = [{ x: 140, y: 160 }]; b.currentState = 'patrol'; b._moveOwner = 'walk';
    b.patrolTarget = { x: 160, y: 160 };
    let repaths = 0;
    b.repathAroundPlayer = () => { repaths++; return true; };
    w.player = { x: 120, y: 160 };               // 20 px ahead: touching
    w.manager.walks.set('visitor', { id: 'visitor', dir: 'in', phase: 'walking', behavior: b, startedAt: w.clock, timeoutMs: 1e9, how: 'walked', lastPos: null, lastMoveAt: w.clock });
    const tick = () => w.manager._walkTick(0, {});
    tick();
    w.advance(WALK_PLAYER_BLOCK_MS - 100); tick();
    assert.equal(repaths, 0, 'not yet');
    w.advance(200); tick();
    assert.equal(repaths, 1, 're-pathed once');
    w.advance(WALK_PLAYER_BLOCK_MS - 100); tick();
    assert.equal(repaths, 1, 'rate limited');
    w.advance(200); tick();
    assert.equal(repaths, 2, 'and again if still held');
});

test('1: a moving walker, or one with the player away, is never re-pathed', async () => {
    const w = world({ view: { x: 0, y: 0, width: 400, height: 320 } });
    const b = w.addNpc('visitor', { visible: true, at: { x: 100, y: 160 } });
    b.currentPath = [{ x: 140, y: 160 }]; b.currentState = 'patrol'; b._moveOwner = 'walk';
    let repaths = 0;
    b.repathAroundPlayer = () => { repaths++; return true; };
    w.player = { x: 120, y: 160 };
    w.manager.walks.set('visitor', { id: 'visitor', dir: 'in', phase: 'walking', behavior: b, startedAt: w.clock, timeoutMs: 1e9, how: 'walked', lastPos: null, lastMoveAt: w.clock });
    const tick = () => w.manager._walkTick(0, {});
    for (let i = 0; i < 20; i++) { b.sprite.body.center.x += 5; w.advance(200); tick(); w.player.x = b.sprite.body.center.x + 20; }
    assert.equal(repaths, 0, 'moving: no re-path');
    w.player = { x: 300, y: 160 };
    for (let i = 0; i < 10; i++) { w.advance(300); tick(); }
    assert.equal(repaths, 0, 'player far: no re-path');
});

test('1: repathAroundPlayer asks the pathfinder for a route avoiding the player and adopts it', () => {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'visitor'; b.sprite = { body: {} }; b.npcBodyPos = () => ({ x: 100, y: 160 }); b._stopOnArrival = true;
    b.patrolTarget = { x: 200, y: 160 }; b.currentPath = [{ x: 150, y: 160 }]; b.pathIndex = 0;
    let seenOpts = null;
    b.pathfindingManager = {
        findWorldPath(sx, sy, ex, ey, cb, avoid, opts) { seenOpts = opts; cb([{ x: 120, y: 200 }, { x: 200, y: 160 }]); }
    };
    assert.equal(quiet(() => b.repathAroundPlayer()), true);
    assert.ok(seenOpts?.avoidDynamic, 'the search avoids moving bodies, the player included');
    assert.equal(seenOpts.avoidDynamic.exceptSprite, b.sprite);
    assert.deepEqual(b.currentPath.map(p => p.y), [200, 160], 'the detour is followed');
    assert.equal(b._pathfindingInProgress, false);
    // no path round the player: the current path is left alone
    b.currentPath = [{ x: 150, y: 160 }];
    b.pathfindingManager.findWorldPath = (sx, sy, ex, ey, cb) => cb(null);
    quiet(() => b.repathAroundPlayer());
    assert.deepEqual(b.currentPath, [{ x: 150, y: 160 }]);
});

test('1: a walk-owned move held by the player asks for a route round them before any squeeze', () => {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'visitor'; b._moveOwner = 'walk'; b.sprite = { body: { setVelocity() {} } };
    b.playAnimation = () => {}; b.npcBodyPos = () => ({ x: 100, y: 160 }); b._stopOnArrival = true;
    b.patrolTarget = { x: 200, y: 160 }; b.currentPath = [{ x: 150, y: 160 }];
    let calls = 0, answer = null;
    b.pathfindingManager = { findWorldPath(sx, sy, ex, ey, cb) { calls++; answer = cb; } };
    assert.equal(b._holdForPlayerDetour(0), true, 'waits first');
    assert.equal(calls, 0);
    assert.equal(quiet(() => b._holdForPlayerDetour(700)), true, 'then asks');
    assert.equal(calls, 1);
    assert.equal(b._holdForPlayerDetour(750), true, 'holds still while the answer is out');
    quiet(() => answer(null));                       // no way round the player
    assert.equal(b._holdForPlayerDetour(800), false, 'no route: the last-resort squeeze may run');
    b._playerDetour = null;
    b._holdForPlayerDetour(1000);
    quiet(() => b._holdForPlayerDetour(1700));
    quiet(() => answer([{ x: 120, y: 200 }, { x: 200, y: 160 }]));
    assert.deepEqual(b.currentPath.map(p => p.y), [200, 160], 'a route round the player is followed');
});

// ── 2. no-path halt for every NPC ───────────────────────────────────────────
test('2: no path on the retry back-off, in flight or after a failed plan zeroes any NPC (no held gate)', () => {
    window.doorGates = undefined;
    const vel = { x: 0, y: -80 };
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'anyone'; b.roomId = 'lobby'; b.direction = 'up'; b.currentState = 'patrol';
    b.sprite = { x: 0, y: 0, visible: true, active: true, body: { enable: true, center: { x: 0, y: 0 }, setVelocity(x, y) { vel.x = x; vel.y = y; } } };
    b.validateWaypoints = () => {};
    b.config = quiet(() => b.parseConfig({ patrol: { waypoints: [{ x: 1, y: 1 }] } }));
    b.npcBodyPos = () => ({ x: 0, y: 0 });
    b.playAnimation = () => {};
    b._clearPatrolPathDebug = () => {}; b._drawPatrolPathDebug = () => {};
    b._handleBlockerAhead = () => false; b._checkPathStuck = () => false;
    let now = 0; b.clockNow = () => now;
    b.currentPath = []; b.patrolTarget = null;
    // retry back-off
    b._pathRetryAfter = 5000; vel.y = -80;
    quiet(() => b.updatePatrol(1000, 50));
    assert.equal(vel.y, 0, 'retry back-off: stopped');
    // in-flight
    b._pathRetryAfter = 0; b._pathfindingInProgress = true; vel.y = -80;
    quiet(() => b.updatePatrol(1000, 50));
    assert.equal(vel.y, 0, 'path in flight, none yet: stopped');
    b._pathfindingInProgress = false;
    // a failed plan
    b.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }), findNearestWalkableStartCell: (x, y) => ({ x, y }), findWorldPath: (a, c, d, e, cb) => cb(null) };
    b.patrolTarget = { x: 50, y: 50 }; vel.y = -80;
    quiet(() => b.chooseWaypointTarget(1000));
    assert.equal(vel.y, 0, 'failed waypoint plan: stopped');
    // a walker with a live path on a back-off is left moving
    b.currentPath = [{ x: 5, y: 5 }]; b.patrolTarget = { x: 5, y: 5 }; b._pathRetryAfter = 5000; vel.y = -80;
    quiet(() => b.updatePatrol(1000, 50));
    // Rule: nothing is followed while the retry back-off runs, so the body stands, live path or not
    assert.equal(vel.y, 0, 'live path on a back-off: stopped (m4)');
});

// ── M1: the halt never cancels a wall escape or a knockback ─────────────────
function haltBody() {
    const vel = { x: 0, y: -80 };
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'anyone'; b.direction = 'up'; b.isMoving = false; b.playAnimation = () => {};
    b.sprite = { body: { setVelocity(x, y) { vel.x = x; vel.y = y; } } };
    return { b, vel };
}
test('M1: _haltNoPath leaves a wall-escape velocity alone', () => {
    const { b, vel } = haltBody();
    b.stuckInWall = true;
    assert.equal(b._haltNoPath(), false);
    assert.equal(vel.y, -80, 'escape velocity kept');
    b.stuckInWall = false;
    assert.equal(b._haltNoPath(), true);
    assert.equal(vel.y, 0);
});
test('M1: _haltNoPath leaves a knockback alone', () => {
    const { b, vel } = haltBody();
    b.sprite.knockbackTimer = { remaining: 100 };
    assert.equal(b._haltNoPath(), false);
    assert.equal(vel.y, -80, 'knockback velocity kept');
    b.sprite.knockbackTimer = null;
    assert.equal(b._haltNoPath(), true);
    assert.equal(vel.y, 0);
});

// ── M2: the watch only re-paths a walker that is walking normally, and at most 3 times ──
function heldWalk(setup = () => {}) {
    const w = world({ view: { x: 0, y: 0, width: 400, height: 320 } });
    const b = w.addNpc('visitor', { visible: true, at: { x: 100, y: 160 } });
    b.currentPath = [{ x: 140, y: 160 }]; b.currentState = 'patrol'; b._moveOwner = 'walk';
    b.patrolTarget = { x: 160, y: 160 };
    let repaths = 0;
    b.repathAroundPlayer = () => { repaths++; return true; };
    w.player = { x: 120, y: 160 };
    setup(b, w);
    const walk = { id: 'visitor', dir: 'in', phase: 'walking', behavior: b, startedAt: w.clock, timeoutMs: 1e9, how: 'walked', lastPos: null, lastMoveAt: w.clock, resolve() {} };
    w.manager.walks.set('visitor', walk);
    // the stall rule is not under test here: keep it from ending the hand-built walk
    const run = (n = 8) => { for (let i = 0; i < n; i++) { walk.lastMoveAt = w.clock; w.manager._walkTick(0, {}); w.advance(WALK_PLAYER_BLOCK_MS + 50); } return repaths; };
    return { run, w, b };
}
test('M2: a hostile, KO\'d, staggered or fighting walker is not re-pathed', () => {
    assert.ok(heldWalk().run() > 0, 'control: a normal walker is');
    const h = heldWalk((b, w) => w.setHostile({ isNPCHostile: () => true, isNPCKO: () => false }));
    assert.equal(h.run(), 0, 'hostile');
    const k = heldWalk((b, w) => w.setHostile({ isNPCHostile: () => false, isNPCKO: () => true }));
    assert.equal(k.run(), 0, 'KO');
    const c = heldWalk((b) => { b.currentState = 'hostile'; });
    assert.equal(c.run(), 0, 'in combat');
    window.npcCombat = { isStaggered: () => true };
    try { assert.equal(heldWalk().run(), 0, 'staggered'); } finally { window.npcCombat = undefined; }
    assert.equal(heldWalk((b) => { b._moveOwner = 'needs'; }).run(), 0, 'not a walk-owned move');
});
test('M2: re-paths are capped per walk, then the stall rule takes over', () => {
    const h = heldWalk();
    assert.equal(h.run(20), WALK_PLAYER_REPATH_MAX);
});
test('M2: a walker backing off or squeezing past an NPC keeps its avoidance state', () => {
    const avoid = { since: 0, repathAfter: 0 };
    const h = heldWalk((b) => { b._avoid = avoid; });
    assert.equal(h.run(), 0, 'no re-path while _avoid holds');
    assert.equal(h.b._avoid, avoid, 'state not reset');
    const d = heldWalk((b) => { b._playerDetour = { pending: false, failed: false }; });
    assert.equal(d.run(), 0, 'the hold-for-detour has it');
    const f = heldWalk((b) => { b._playerDetour = { pending: false, failed: true }; });
    assert.ok(f.run() > 0, 'a failed detour leaves the watch free');
});

// ── M3: _handleBlockerAhead hands a walk held by the player to _holdForPlayerDetour ──
function walkerAhead(owner) {
    const b = Object.create(NPCBehavior.prototype);
    const vel = { x: 1, y: 1 };
    b.npcId = 'visitor'; b._moveOwner = owner; b._stopOnArrival = true; b.direction = 'right';
    b.isMoving = false; b.playAnimation = () => {}; b.calculateDirection = () => 'right';
    b.config = { patrol: { speed: 60 } };
    b.sprite = { body: { setVelocity(x, y) { vel.x = x; vel.y = y; } } };
    b.npcBodyPos = () => ({ x: 100, y: 160 });
    b.patrolTarget = { x: 400, y: 160 };
    const wp = { x: 400, y: 160 };
    b.currentPath = [wp]; b.pathIndex = 0;
    b._dynamicBlockers = () => [{ x: 125, y: 160, id: null, isPlayer: true }];
    const asks = [];
    b.pathfindingManager = { findWorldPath(sx, sy, ex, ey, cb, avoid, opts) { asks.push({ cb, opts }); } };
    return { b, wp, asks, vel };
}
test('M3: a walk-owned move held by the player waits, asks for a route, follows it, and squeezes only when none is found', () => {
    const { b, wp, asks } = walkerAhead('walk');
    window.player = { body: { center: { x: 125, y: 160 }, enable: true } };
    assert.equal(quiet(() => b._handleBlockerAhead(0, wp)), true, 'holds');
    assert.equal(asks.length, 0, 'does not ask at once');
    assert.equal(quiet(() => b._handleBlockerAhead(700, wp)), true, 'holds while it asks');
    assert.equal(asks.length, 1, 'asked for a route round the player');
    assert.equal(b._playerDetour?.tries, 1, 'by the player-detour hold');
    assert.equal(b._avoid ?? null, null, 'not the generic blocker avoidance');
    assert.ok(asks[0].opts?.avoidDynamic, 'the search avoids the moving bodies');
    quiet(() => asks[0].cb([{ x: 100, y: 220 }, { x: 400, y: 160 }]));
    assert.deepEqual(b.currentPath.map(p => p.y), [220, 160], 'the new route is adopted');
    assert.equal(quiet(() => b._handleBlockerAhead(750, b.currentPath[0])), false, 'and walked, not stood on');
    // a second walker: no route found
    const n = walkerAhead('walk');
    quiet(() => n.b._handleBlockerAhead(0, n.wp));
    quiet(() => n.b._handleBlockerAhead(700, n.wp));
    quiet(() => n.asks[0].cb(null));
    quiet(() => n.b._handleBlockerAhead(800, n.wp));
    assert.equal(n.b._playerDetour?.failed, true);
    assert.equal(n.b._playerPass?.since, 0, 'the squeeze clock counts from when the block began');
    assert.equal(n.b._playerPass?.active, false);
    for (let t = 900; t <= 2600; t += 100) quiet(() => n.b._handleBlockerAhead(t, n.wp));
    assert.equal(n.b._playerPass?.active, true, 'squeezing past after AVOID_PLAYER_PASS_MS');
    window.player = undefined;
});
test('m1 (R2): with the player still in the lane of the new route, the walker follows it for 400 ms, then holds', () => {
    const { b, wp, asks } = walkerAhead('walk');
    window.player = { body: { center: { x: 125, y: 160 }, enable: true } };
    quiet(() => b._handleBlockerAhead(0, wp));
    quiet(() => b._handleBlockerAhead(700, wp));
    assert.equal(asks.length, 1, 'asked for a route');
    quiet(() => asks[0].cb([{ x: 100, y: 260 }, { x: 400, y: 160 }]));
    // the player now steps onto the first leg of the route round them (straight down from x 100)
    b._dynamicBlockers = () => [{ x: 100, y: 190, id: null, isPlayer: true }];
    window.player.body.center = { x: 100, y: 190 };
    assert.equal(b._playerDetour.followUntil, 1100, 'follow window set from the answer time');
    const leg = b.currentPath[0];
    assert.equal(quiet(() => b._handleBlockerAhead(750, leg)), false, 'inside the window: follows the new route though the player is in its lane');
    assert.equal(quiet(() => b._handleBlockerAhead(1090, leg)), false, 'still following at the end of the window');
    assert.equal(quiet(() => b._handleBlockerAhead(1150, leg)), true, 'after the window the player in the lane holds the walker again');
    assert.equal(asks.length, 1, 'not asked again at once');
    window.player = undefined;
});
test('M3: a needs-owned move never goes through the player detour hold', () => {
    const { b, wp } = walkerAhead('needs');
    window.player = { body: { center: { x: 125, y: 160 }, enable: true } };
    for (const t of [0, 700, 1500]) quiet(() => b._handleBlockerAhead(t, wp));
    assert.equal(b._playerDetour ?? null, null);
    window.player = undefined;
});

// ── m2, m3: the detour state ends with the move; a stale answer after a cancel is dropped ──
test('m2: cancelMove clears the player detour', () => {
    const b = Object.create(NPCBehavior.prototype);
    b.sprite = { body: { setVelocity() {} } }; b.playAnimation = () => {}; b.config = { patrol: {} };
    b._playerDetour = { failed: true };
    quiet(() => b.cancelMove());
    assert.equal(b._playerDetour, null);
});
test('m3: an answer that arrives after cancelMove is not adopted', () => {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'visitor'; b.sprite = { body: { setVelocity() {} } }; b.playAnimation = () => {}; b.config = { patrol: {} };
    b.npcBodyPos = () => ({ x: 100, y: 160 });
    b.patrolTarget = { x: 200, y: 160 }; b._stopOnArrival = true; b.currentPath = [{ x: 150, y: 160 }];
    let answer; const told = [];
    b.pathfindingManager = { findWorldPath(a, c, d, e, cb) { answer = cb; } };
    b.repathAroundPlayer((f) => told.push(f));
    quiet(() => b.cancelMove());
    quiet(() => answer([{ x: 1, y: 1 }]));
    assert.deepEqual(told, [false]);
    assert.deepEqual(b.currentPath, [], 'the cancelled move is left alone');
    assert.equal(b.pathFollowingActive, false);
    assert.equal(b._pathfindingInProgress, false);
});

// ── 3. visibility sync under the scenario room ──────────────────────────────
test('3: hiding an NPC after a cross-room walk-out syncs her scenario room, not the room she walked to', () => {
    const posts = [];
    window.RoomStateSync = { updateNpcState: (room, id, st) => { posts.push([room, id, st]); return Promise.resolve(); } };
    const npc = { id: 'visitor', roomId: 'lobby', isVisible: true };   // walk-out has moved roomId
    window.npcManager = { getNPC: () => npc, isHiddenByMapping: () => false, recordNpcVisibility() {} };
    window.npcHostileSystem = undefined;
    const sprite = { visible: true, alpha: 1, body: { enable: true }, setVisible(v) { this.visible = v; }, setAlpha(a) { this.alpha = a; } };
    const behavior = { npcId: 'visitor', roomId: 'lobby', homeRoomId: 'reception', sprite, config: { patrol: {} } };
    const mgr = Object.create(NPCBehaviorManager.prototype);
    mgr.behaviors = new Map([['visitor', behavior]]);
    quiet(() => mgr.setNPCVisible('visitor', false));
    assert.deepEqual(posts.map(p => [p[0], p[1], p[2].isVisible]), [['reception', 'visitor', false]]);
    // no sprite yet: still the scenario room when the behaviour knows it
    behavior.sprite = null; posts.length = 0;
    quiet(() => mgr.setNPCVisible('visitor', true));
    assert.equal(posts[0][0], 'reception');
    // no behaviour at all: falls back to the NPC record's room
    mgr.behaviors = new Map(); posts.length = 0;
    quiet(() => mgr.setNPCVisible('visitor', true));
    assert.equal(posts[0][0], 'lobby');
    window.RoomStateSync = undefined;
});

// ── m8: fix 3 through the real hideAndHome ───────────────────────────────────
test('m8: a real cross-room walk-out then hide syncs the scenario room (no 422)', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    b.config = { patrol: {} }; b.sprite.setVisible = function (v) { this.visible = v; };
    const real = Object.create(NPCBehaviorManager.prototype);
    real.behaviors = w.manager.behaviors;
    w.manager.setNPCVisible = (id, v) => quiet(() => real.setNPCVisible(id, v));
    w.manager.scenarioRoomOf = (id) => real.scenarioRoomOf(id);
    const posts = [], refused = [];
    window.npcManager = w.npcManager;
    // the server lists guard in the hall only (Game#npc_in_room?)
    window.RoomStateSync = { updateNpcState: (room, id, st) => { posts.push(room); if (room !== 'hall') refused.push(room); return Promise.resolve(room === 'hall'); } };
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    b.sprite.body.reset(360, 160 - 16);
    b.roomId = 'dock'; w.npcs.get('guard').roomId = 'dock';   // updateCurrentRoom has moved it to the far room
    w.manager._walkTick(0, {});
    assert.equal(await p, 'walked');
    assert.ok(posts.length > 0, 'the hide was synced');
    assert.deepEqual(refused, [], 'no sync named a room that does not list her');
    window.RoomStateSync = undefined; window.npcManager = undefined;
});
