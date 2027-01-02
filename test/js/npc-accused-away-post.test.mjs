// A deduction suspect accused (a fight) while away from their usual place fights where they stand: the fight spot
// and room are their home for the fight, so the leash, a walk back after giving up and the home push point there and
// not at their desk in another room. Calm and standing again, their own home comes back. Nobody else changes.
// Drives the real NPCBehavior: _stepAccusedPost, checkAndHandleHomePush, _chasePost and determineState.
// Run with: node test/js/npc-accused-away-post.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis.window || {};
const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');

// 10x10 rooms side by side: bridge (the suspect's own room) and deck
const room = (worldX, worldY) => ({ worldX, worldY, mapWidth: 10, mapHeight: 10 });
const ROOMS = new Map([['bridge', room(0, 0)], ['deck', room(320, 0)]]);
const DESK = { x: 160, y: 160 };

function npc({ at = DESK, roomId = 'bridge', hostile = {}, patrol = null } = {}) {
    const body = {
        center: { ...at },
        get bottom() { return this.center.y + 5; },
        setVelocity() {},
        reset() {}
    };
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, {
        npcId: 'jun', sprite: { body, visible: true, x: at.x, y: at.y }, roomId, homeRoomId: 'bridge',
        homePosition: { ...DESK }, homeReturnThreshold: 32, pathfindingManager: { roomBounds: ROOMS },
        direction: 'down', currentPath: [], pathIndex: 0, isMoving: false, returningHome: false,
        chasePath: [], chasePathIndex: 0, _chaseAnchor: null, _lastChaseAt: 0, _gaveUpChase: false,
        _leashOutSince: null, _lastHitAt: null
    });
    b.config = b.parseConfig({ hostile: { leash: true, ...hostile }, ...(patrol ? { patrol } : {}) });
    b.playAnimation = () => {};
    b._clearPatrolPathDebug = () => {};
    return b;
}

const world = { hostile: true, ko: false, accused: new Set(['jun']), runtime: true };
function setWorld(over = {}) {
    Object.assign(world, { hostile: true, ko: false, accused: new Set(['jun']), runtime: true }, over);
    window.npcHostileSystem = { isNPCHostile: () => world.hostile, isNPCKO: () => world.ko };
    if (world.runtime) window.deductionRuntime = { accusedFight: (id) => world.accused.has(id) };
    else delete window.deductionRuntime;
}
// One update's worth of the parts that matter, in update()'s order: the accused post, the home push, the state
function tick(b, playerRoom, playerPos) {
    window.currentPlayerRoom = playerRoom;
    b._stepAccusedPost();
    b.checkAndHandleHomePush();
    return b.determineState(playerPos);
}
const onDeck = { x: 420, y: 160 };
const waypointAt = (b) => b.config.patrol.waypoints?.[0] && { x: b.config.patrol.waypoints[0].worldX, y: b.config.patrol.waypoints[0].worldY };

test('accused on the deck, home on the bridge: fights on the deck, and does not walk home', () => {
    setWorld();
    const b = npc({ at: onDeck, roomId: 'deck' });
    assert.equal(tick(b, 'deck', { x: 450, y: 160 }), 'chase');
    assert.deepEqual(b.homePosition, { x: 420, y: 160, roomId: 'deck' });
    assert.equal(b._chaseAnchor.roomId, 'deck');
    assert.equal(b.returningHome, false, 'no walk to the bridge');
});

test('the same without the fix would have walked home: a suspect not accused (or no case) keeps today\'s behaviour', () => {
    for (const over of [{ accused: new Set() }, { runtime: false }]) {
        setWorld(over);
        const b = npc({ at: onDeck, roomId: 'deck' });
        assert.notEqual(tick(b, 'deck', { x: 450, y: 160 }), 'chase');
        assert.deepEqual(b.homePosition, DESK);
        assert.equal(b.returningHome, true, 'walks back to the bridge, as before');
    }
});

test('accused at their usual place: nothing changes (home kept, same object)', () => {
    setWorld();
    const b = npc({ at: { x: 170, y: 165 } });
    const home = b.homePosition;
    assert.equal(tick(b, 'bridge', { x: 200, y: 160 }), 'chase');
    assert.equal(b.homePosition, home);
    assert.equal(b._accusedPost, undefined);
});

test('the player flees to the bridge and comes back: it waits at the fight spot, then fights again', () => {
    setWorld();
    const b = npc({ at: onDeck, roomId: 'deck' });
    tick(b, 'deck', { x: 450, y: 160 });
    b.sprite.body.center = { x: 380, y: 160 };   // chased a few steps
    assert.notEqual(tick(b, 'bridge', { x: 300, y: 160 }), 'chase');
    assert.equal(b._gaveUpChase, true);
    assert.equal(b.returningHome, true);
    assert.deepEqual(waypointAt(b), { x: 420, y: 160 }, 'walks back to where the fight began, not the bridge');
    b.sprite.body.center = { x: 420, y: 160 };
    b._chaseAnchor = null; b._lastChaseAt = 0;
    tick(b, 'bridge', { x: 300, y: 160 });
    assert.equal(tick(b, 'deck', { x: 450, y: 160 }), 'chase');
});

test('calm and standing: their own home again, and a walk back to the fight spot turns into the walk home', () => {
    setWorld();
    const b = npc({ at: onDeck, roomId: 'deck' });
    tick(b, 'deck', { x: 450, y: 160 });
    b.sprite.body.center = { x: 380, y: 160 };
    tick(b, 'bridge', { x: 300, y: 160 });       // gave up, walking back to the fight spot
    world.hostile = false;
    tick(b, 'bridge', { x: 300, y: 160 });
    assert.deepEqual(b.homePosition, DESK);
    assert.equal(b._accusedPost, null);
    assert.equal(b.returningHome, true);
    assert.deepEqual(waypointAt(b), DESK, 'today\'s walk home');
    // A later fight decides afresh
    world.hostile = true;
    b.returningHome = false; b.config.patrol.enabled = false;
    b.sprite.body.center = { ...onDeck };
    tick(b, 'deck', { x: 450, y: 160 });
    assert.equal(b.homePosition.roomId, 'deck');
});

test('knocked out away from home: the post stays while down; up and calm, home comes back', () => {
    setWorld();
    const b = npc({ at: onDeck, roomId: 'deck' });
    tick(b, 'deck', { x: 450, y: 160 });
    Object.assign(world, { ko: true, hostile: false });
    assert.equal(tick(b, 'deck', { x: 450, y: 160 }), 'idle');
    assert.equal(b.homePosition.roomId, 'deck');
    assert.equal(b.returningHome, false, 'stays where they fell');
    world.ko = false;
    tick(b, 'deck', { x: 450, y: 160 });
    assert.deepEqual(b.homePosition, DESK);
});

test('a needs walk under way is stopped where it is; a script\'s own move and an npc-walk walk are left alone', () => {
    setWorld();
    const walking = (owner) => {
        const b = npc({ at: onDeck, roomId: 'deck' });
        Object.assign(b, { _stopOnArrival: true, _moveOwner: owner, _goToStayDest: { x: 160, y: 160 } });
        b.config.patrol.enabled = true;
        return b;
    };
    const needs = walking('needs');
    tick(needs, 'deck', { x: 450, y: 160 });
    assert.equal(needs._stopOnArrival, false, 'the needs move is cancelled');
    assert.equal(needs.config.patrol.enabled, false);
    assert.equal(needs.homePosition.roomId, 'deck');
    const script = walking(undefined);
    tick(script, 'deck', { x: 450, y: 160 });
    assert.equal(script._stopOnArrival, true, 'a script keeps its move');
    assert.equal(script.homePosition.roomId, 'deck');
    const walk = walking('walk');
    tick(walk, 'deck', { x: 450, y: 160 });
    assert.deepEqual(walk.homePosition, DESK, 'npc-walk.js sets its own walker\'s home');
});

test('already walking home when accused: stops and fights there', () => {
    setWorld();
    const b = npc({ at: onDeck, roomId: 'deck' });
    b._beginReturnHome();
    assert.equal(b.returningHome, true);
    assert.equal(tick(b, 'deck', { x: 450, y: 160 }), 'chase');
    assert.equal(b.returningHome, false);
    assert.equal(b.homePosition.roomId, 'deck');
});

test('a home given during the fight (an arrival somewhere) is kept when it ends', () => {
    setWorld();
    const b = npc({ at: onDeck, roomId: 'deck' });
    tick(b, 'deck', { x: 450, y: 160 });
    const arrived = { x: 500, y: 200, roomId: 'deck' };
    b.homePosition = arrived;
    world.hostile = false;
    tick(b, 'deck', { x: 450, y: 160 });
    assert.equal(b.homePosition, arrived);
});

test('an accused with a patrol of its own keeps its route as its post', () => {
    setWorld();
    const b = npc({ at: onDeck, roomId: 'deck', patrol: { enabled: true, waypoints: [{ x: 13, y: 5 }] } });
    b.config.patrol.enabled = true;
    const home = b.homePosition;
    b._stepAccusedPost();
    assert.equal(b.homePosition, home);
});

test('a reload mid-fight: hostile again before the open accusation is back, so a "no" is asked again', () => {
    setWorld({ accused: new Set() });
    const b = npc({ at: onDeck, roomId: 'deck' });
    for (let i = 0; i < 3; i++) b._stepAccusedPost();
    assert.ok(!b._accusedPostDecided, 'not decided while the accusation is missing');
    world.accused.add('jun');
    assert.equal(tick(b, 'deck', { x: 450, y: 160 }), 'chase');
    assert.deepEqual(b.homePosition, { x: 420, y: 160, roomId: 'deck' });
    assert.equal(b.returningHome, false);
});

test('the case runtime not installed yet (a reload): decided later, once it answers', () => {
    setWorld({ runtime: false });
    const b = npc({ at: onDeck, roomId: 'deck' });
    b._stepAccusedPost();
    assert.equal(b._accusedPostDecided, undefined);
    setWorld();
    b._stepAccusedPost();
    assert.equal(b.homePosition.roomId, 'deck');
});
