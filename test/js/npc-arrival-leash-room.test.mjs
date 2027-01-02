// A leashed NPC who walked to another room (goToAndStay: a scripted move, an errand) and turns hostile there is
// leashed to that room. Its home after an arrival had no room, so the leash used the scenario's room: it stood still
// while hit where it was, and would only chase a player who was back in the room it had left.
// Drives the real NPCBehavior: _triggerGoToStayArrival, _chasePost and determineState.
// Run with: node test/js/npc-arrival-leash-room.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { floorRoomAt, bossLostFight } from '../../public/break_escape/js/systems/npc-chase-leash.js';

['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis.window || {};
const { NPCBehavior, NPCBehaviorManager } = await import('../../public/break_escape/js/systems/npc-behavior.js');

// 10x10 rooms. office and hall side by side; store is stacked under office, its two wall rows over office's last rows
const room = (worldX, worldY) => ({ worldX, worldY, mapWidth: 10, mapHeight: 10 });
const OFFICE = ['office', room(0, 0)], HALL = ['hall', room(320, 0)], STORE = ['store', room(0, 256)];
const bounds = (...rooms) => new Map(rooms);

function npc({ hostile = {}, rooms = bounds(OFFICE, HALL, STORE) } = {}) {
    const body = {
        center: { x: 160, y: 160 },
        get bottom() { return this.center.y + 5; },
        setVelocity() {}
    };
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, {
        npcId: 'guard', sprite: { body, visible: true }, roomId: 'office', homeRoomId: 'office',
        homePosition: { x: 160, y: 160 }, pathfindingManager: { roomBounds: rooms },
        direction: 'down', currentPath: [], pathIndex: 0, isMoving: false, returningHome: false,
        chasePath: [], chasePathIndex: 0, _chaseAnchor: null, _lastChaseAt: 0, _gaveUpChase: false,
        _leashOutSince: null, _lastHitAt: null
    });
    b.config = b.parseConfig({ hostile: { leash: true, chaseRange: 200, ...hostile } });
    b.playAnimation = () => {};
    b._clearPatrolPathDebug = () => {};
    return b;
}
// As a finished walk leaves it: the body on the spot, roomId as updateCurrentRoom tracked it, then the arrival
function arrive(b, x, y, trackedRoom) {
    b.sprite.body.center = { x, y };
    b.roomId = trackedRoom;
    b._triggerGoToStayArrival();
}
let hostileNow = true;
function stateWith(b, playerRoom, playerPos) {
    window.npcHostileSystem = { isNPCHostile: () => hostileNow, isNPCKO: () => false };
    window.currentPlayerRoom = playerRoom;
    return b.determineState(playerPos);
}

test('walked to the hall and attacked there: it fights in the hall, and not from the office', () => {
    const b = npc();
    arrive(b, 480, 160, 'hall');
    assert.deepEqual(b.homePosition, { x: 480, y: 160, roomId: 'hall' });
    assert.equal(stateWith(b, 'hall', { x: 510, y: 160 }), 'chase');
    assert.equal(b._chaseAnchor.roomId, 'hall');
    const c = npc();
    arrive(c, 480, 160, 'hall');
    assert.notEqual(stateWith(c, 'office', { x: 300, y: 160 }), 'chase', 'the office is outside its leash now');
});

test('walked back to its own room: leashed to its own room again', () => {
    const b = npc();
    arrive(b, 480, 160, 'hall');
    arrive(b, 160, 160, 'office');
    assert.equal(b.homePosition.roomId, 'office');
    assert.equal(stateWith(b, 'office', { x: 190, y: 160 }), 'chase');
});

test('never walked: the scenario room, as before', () => {
    const b = npc();
    assert.equal(b._chasePost().roomId, 'office');
    assert.equal(stateWith(b, 'office', { x: 190, y: 160 }), 'chase');
});

test('stacked rooms: home in the last floor rows is the north room, whichever loaded first and whatever was tracked', () => {
    for (const rooms of [bounds(OFFICE, STORE), bounds(STORE, OFFICE)]) {
        const b = npc({ rooms });
        arrive(b, 160, 290, 'store');       // updateCurrentRoom may name the room below here
        assert.equal(b.homePosition.roomId, 'office');
        assert.equal(stateWith(b, 'office', { x: 190, y: 285 }), 'chase');
        arrive(b, 160, 400, 'store');
        assert.equal(b.homePosition.roomId, 'store');
    }
});

test('an arrival on no floor (a doorway), or with no room bounds, keeps the tracked room', () => {
    const b = npc();
    arrive(b, 480, 30, 'hall');
    assert.equal(b.homePosition.roomId, 'hall');
    const c = npc({ rooms: null });
    arrive(c, 480, 160, 'hall');
    assert.equal(c.homePosition.roomId, 'hall');
});

test('a "stay" fighter: the room it turned hostile in, even if a script walks it elsewhere mid fight', () => {
    const b = npc({ hostile: { roomTether: 'stay' } });
    arrive(b, 480, 160, 'hall');
    assert.equal(stateWith(b, 'hall', { x: 510, y: 160 }), 'chase', 'turned hostile where it had walked to');
    assert.equal(b._tetherHome(), 'hall');
    b._chaseAnchor = null;
    arrive(b, 160, 160, 'office');
    assert.equal(b._tetherHome(), 'hall');
    assert.equal(b._chasePost().roomId, 'hall', 'the leash and the tether name one room');
    assert.notEqual(stateWith(b, 'office', { x: 190, y: 160 }), 'chase');
    assert.equal(b._playerOutsideTether(), true);
    hostileNow = false;
    stateWith(b, 'office', { x: 190, y: 160 });
    hostileNow = true;
    assert.equal(b._chasePost().roomId, 'office', 'calm again: where it stands');
});

// A boss with no room tether, moved by a script or an errand before its fight. Its home room was the scenario's.
function manager(...behaviors) {
    const m = Object.create(NPCBehaviorManager.prototype);
    m.behaviors = new Map(behaviors.map((b) => [b.npcId, b]));
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
    return m;
}
const TIP = 'Step back when it lifts its arm.';
function fightLost(boss, playerRoom) {
    const saved = new Map();
    const store = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) };
    boss._wakeStore = () => store;
    boss._engaged = true;
    window.breakEscapeConfig = { gameId: 1 };
    window.currentPlayerRoom = playerRoom;
    manager(boss).noteFightsLost();
    return bossLostFight(store, 1, TIP);
}

test('a moved boss with no tether: a knock-out counts in the room it fights in, not the one it left', () => {
    const moved = npc({ hostile: { fightTip: TIP } });
    arrive(moved, 480, 160, 'hall');
    assert.equal(fightLost(moved, 'hall'), true);
    assert.equal(fightLost(moved, 'office'), false);
    const still = npc({ hostile: { fightTip: TIP } });
    assert.equal(fightLost(still, 'office'), true, 'a boss nobody moved: as before');
    assert.equal(fightLost(still, 'hall'), false);
});

test('a moved boss with no tether: unnamed helpers who turn hostile beside it count as its helpers', () => {
    const boss = npc();
    arrive(boss, 480, 160, 'hall');
    boss._engaged = true;
    const helper = (room) => {
        const h = npc({ hostile: { roomTether: 'follow' } });
        Object.assign(h, { npcId: 'helper', _tetherRoomId: room, _followEngaged: true, _followReachAt: Date.now() });
        h._noteFollowReach = () => {};
        return h;
    };
    const beside = helper('hall');
    assert.equal(manager(boss, beside)._followerChasing(boss), true);
    assert.equal(manager(boss, beside)._fightLive(boss), true, 'so its fight is still live');
    assert.equal(manager(boss, helper('office'))._followerChasing(boss), false, 'one left in the old room is not its helper');
});

test('floorRoomAt: wall rows belong to no room, a shared column to the room that owns it', () => {
    const all = bounds(OFFICE, HALL, STORE);
    assert.equal(floorRoomAt(all, 100, 40), null);
    assert.equal(floorRoomAt(all, 100, 300), 'office');
    assert.equal(floorRoomAt(all, 320, 200), 'office');
    assert.equal(floorRoomAt(all, 320, 200, (id) => id === 'hall'), 'hall');
    assert.equal(floorRoomAt(null, 100, 200), null);
    assert.equal(floorRoomAt(all, NaN, 200), null);
});
