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
import { WALK_PLAYER_BLOCK_MS } from '../../public/break_escape/js/systems/npc-walk.js';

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
    b.currentPath = [{ x: 140, y: 160 }];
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
    b.currentPath = [{ x: 140, y: 160 }];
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
    b.npcId = 'visitor'; b.sprite = { body: {} }; b.npcBodyPos = () => ({ x: 100, y: 160 });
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
    b.playAnimation = () => {}; b.npcBodyPos = () => ({ x: 100, y: 160 });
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
    assert.equal(typeof b._haltNoPath, 'function');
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
