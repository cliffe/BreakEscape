// Combat slice 5 R1 fixes, proved by behaviour and not by matching source text: the real NPCBehavior.updateHostileBehavior
// drives the hold (waiting fighter), the real NPCCombat holds the tokens, and the real npc-hostile calm/respawn paths
// close the record. Each test fails if its part is undone.
// Run with: bin/test-js test/js/attack-tokens-behavior.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'attack-tokens-behavior-'));
if (!process.env.REC_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });

// npc-behavior.js with its imports stubbed (as npc-chase-close-in.test.mjs does), the rest real
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'pathfinding-stub.mjs'), 'export class NPCPathfindingManager {}');
for (const [out, src] of [['combat-config', 'config/combat-config.js'], ['npc-chase-leash', 'systems/npc-chase-leash.js'],
    ['hostile-config', 'systems/hostile-config.js'], ['fight-styles', 'systems/fight-styles.js']]) {
    writeFileSync(join(dir, `${out}.mjs`), readFileSync(join(js, src), 'utf8'));
}
writeFileSync(join(dir, 'npc-behavior.mjs'), readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants-stub.mjs'")
    .replace("'./npc-pathfinding.js'", "'./pathfinding-stub.mjs'")
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'")
    .replace("'./hostile-config.js'", "'./hostile-config.mjs'")
    .replace("'./npc-chase-leash.js'", "'./npc-chase-leash.mjs'")
    .replace("'./fight-styles.js'", "'./fight-styles.mjs'"));

globalThis.window = globalThis;
globalThis.gameState = { globalVariables: {} };
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { default: behaviorModule } = await import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href);
const { NPCBehavior } = behaviorModule;
const { NPCCombat } = await imp('systems/npc-combat.js');
const T = await imp('systems/attack-tokens.js');
const H = await imp('systems/npc-hostile.js');

function makeScene() {
    const scene = { time: { now: 0 }, timers: [] };
    scene.time.delayedCall = (ms, fn) => {
        const t = { at: scene.time.now + ms, fn, dead: false, remove() { t.dead = true; } };
        scene.timers.push(t);
        return t;
    };
    scene.tick = (ms) => {
        const end = scene.time.now + ms;
        for (;;) {
            const due = scene.timers.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            scene.time.now = due.at; due.dead = true; due.fn();
        }
        scene.time.now = end;
    };
    return scene;
}

let scene, combat, behaviors, states, dial;
const PLAYER = { x: 500, y: 500 };

/** A hostile fighter at (x, y) with a real NPCBehavior. */
function fighter(id, x, y, { style = 'brawler', attackRange = 40 } = {}) {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = id; b.roomId = 'r';
    b.chasePath = []; b.chasePathIndex = 0; b.chasePathPending = false; b.lastChasePathRequest = 0; b.chasePathUpdateInterval = 500;
    b.direction = 'down'; b.isMoving = false; b.anim = null; b.pose = 0;
    const sprite = {
        npcId: id, x, y, active: true, destroyed: false, played: [],
        scene: { anims: { exists: () => true } }, anims: { isPlaying: false, stop() {} },
        body: { center: { x, y }, velocity: { x: 0, y: 0 }, setVelocity(vx, vy) { this.velocity = { x: vx, y: vy }; } },
        play(k) { this.played.push(k); }, once() {}, off() {}
    };
    b.sprite = sprite;
    b.config = b.parseConfig({ hostile: { chaseSpeed: 145, fightStyle: style } });
    b.npcBodyPos = () => ({ x: sprite.x, y: sprite.y });
    b.playAnimation = (a, d) => { b.anim = `${a}-${d}`; };
    b.showGuardPose = () => { b.pose += 1; b.anim = 'guard'; };
    b.pathfindingManager = {
        hasWorldPhysicsLineOfSight: () => true,
        findNearestWalkableStartCell: (px, py) => ({ x: px, y: py }),
        findNearestWalkableWorldCell: (px, py) => ({ x: px, y: py }),
        findWorldPath: (sx, sy, ex, ey, cb) => cb([]),
        smoothWorldPathForPlayer: (px, py, p) => p
    };
    behaviors[id] = b;
    states[id] = { isHostile: true, isKO: false, attackRange, attackCooldown: 0, attackDamage: 10, bystander: false };
    return b;
}

function setup({ scenarioCombat, difficulty = 'standard', story = false } = {}) {
    scene = makeScene(); dial = difficulty; behaviors = {}; states = {};
    window.player = { x: PLAYER.x, y: PLAYER.y, lastDirection: 'left', body: null };
    window.playerHealth = { damage() {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
    window.playerCombat = {};
    window.npcHostileSystem = { getState: (id) => states[id], isNPCKO: () => false, fightDifficulty: () => dial };
    window.npcBehaviorManager = { getBehavior: (id) => behaviors[id] };
    window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
    window.rooms = {}; window.npcAreaAttacks = null; window.attackTelegraph = null;
    window.gameScenario = scenarioCombat ? { combat: scenarioCombat } : {};
    window.beStoryMode = story;
    combat = new NPCCombat(scene);
    window.npcCombat = combat;
}
/** One behaviour frame for `id`, with the scene clock moved on by `ms`. */
function frame(id, ms = 50) {
    scene.tick(ms);
    return behaviors[id].updateHostileBehavior({ x: window.player.x, y: window.player.y }, ms);
}
/** Another fighter holds the only token for the whole test (no timers: its wind-up never lands or ends). */
function holder(id = 'a') {
    combat.attackTokens.holders.add(id);
    combat.attackTokens.audit = () => [];
}

test('M1: a token-less fighter inside attackRange back-pedals away, facing the player, and does not count as moving', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    const b = fighter('b', 520, 500);
    frame('b');
    assert.ok(b.sprite.body.velocity.x > 100 && Math.abs(b.sprite.body.velocity.y) < 1, `steps back away from the player: ${JSON.stringify(b.sprite.body.velocity)}`);
    assert.equal(b.direction, 'left', 'faces the player while it back-pedals');
    assert.equal(b.anim, 'walk-left');
    assert.equal(b.isMoving, false, 'a back-pedal in the hold is not "moving" for guard purposes');
    assert.equal(combat.attackTokens.holds('b'), false);
});

test('M1: a guarded-style waiter keeps its guard through the back-pedal, so a punch is blocked', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    const g = fighter('g', 520, 500, { style: 'guarded' });
    scene.time.now = 5000;
    frame('g');
    assert.ok(g.sprite.body.velocity.x > 100, 'it is stepping back');
    assert.equal(combat.isGuarding('g'), true, 'guard up while it backs off');
    assert.equal(g.anim, 'guard');
    assert.equal(window.npcCombat.ownGuardUp('g'), true);
});

test('M1: the reactive guard rises on a waiting fighter and drops into the owed counter, thrown with no token', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    const b = fighter('b', 520, 500);
    scene.time.now = 5000;
    frame('b');
    // the guard rises (as tryRaiseReactive would set it) and the player stops punching
    combat.reactiveGuardUntil.set('b', scene.time.now + 300);
    combat.lastPunchAt.set('b', scene.time.now);
    combat.guardHits.set('b', 1); // punched into after it rose, so a counter is owed
    frame('b');
    assert.equal(combat.reactiveGuardActive('b'), true, 'a back-pedalling fighter keeps its reactive guard (it was cleared by "moving" before)');
    frame('b', 700); // the guard drops by time
    assert.equal(combat.attacks.get('b')?.kind, 'counter', 'the owed counter fires from the hold');
    assert.equal(combat.attackTokens.holds('b'), false, 'a counter takes no token');
    assert.equal(b.sprite.body.velocity.x, 0, 'it stands to throw it');
    assert.equal(combat.attackTokens.count(), 1, 'the counter took no token');
});

test('M1: a counter owed to a waiter inside attackRange is thrown, but an ordinary swing is not (no token)', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 520, 500);
    scene.time.now = 9000;
    frame('b');
    assert.equal(combat.attacks.has('b'), false, 'no ordinary swing without a token');
    combat.counterDueAt.set('b', scene.time.now);
    frame('b');
    assert.equal(combat.attacks.get('b')?.kind, 'counter');
});

test('M1: out of reach, a waiter does not attack or tick a guard', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    const b = fighter('b', 572, 500); // on the ring, 72 px away: attackRange 40
    combat.counterDueAt.set('b', 0);
    frame('b');
    assert.equal(combat.attacks.has('b'), false);
    assert.deepEqual(b.sprite.body.velocity, { x: 0, y: 0 });
});

test('m3: hysteresis at the hold edge: once a step back starts it runs to the ring (+32), not to the edge (+24)', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 572, 500);
    const at = (d) => combat.holdPlan('b', { x: 500 + d, y: 500 }, PLAYER, 40, 'r');
    assert.equal(at(70).atSpot, true, 'on the ring: stands');
    assert.equal(at(65).atSpot, true, 'a little short of the ring is still within the edge');
    assert.equal(at(63).atSpot, false, 'under the edge (64): a step back starts');
    for (const d of [64, 66, 68, 69]) assert.equal(at(d).atSpot, false, `${d} px: the step keeps going (no walk/stand flicker)`);
    assert.equal(at(70).atSpot, true, 'back on the ring: it stops');
    assert.equal(at(65).atSpot, true, 'and a fresh approach to 65 does not start another step');
    // driven through updateHostileBehavior with the player walking in 2 px a frame: it settles at the ring, not at +24
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    const b = fighter('b', 572, 500);
    for (let i = 0; i < 14; i++) {
        window.player.x += 2;
        frame('b');
        b.sprite.x += b.sprite.body.velocity.x * 0.05;
    }
    const settled = b.sprite.x - window.player.x;
    assert.ok(settled >= 68 && settled <= 76, `settles on the ring (72): ${settled}`);
});

test('m4: two waiters on one bearing take distinct hold spots, at least 26 px apart', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 520, 500); fighter('c', 521, 500);
    const p1 = combat.holdPlan('b', { x: 520, y: 500 }, PLAYER, 40, 'r');
    const p2 = combat.holdPlan('c', { x: 521, y: 500 }, PLAYER, 40, 'r');
    assert.equal(p1.atSpot, false); assert.equal(p2.atSpot, false);
    assert.ok(Math.hypot(p1.spot.x - p2.spot.x, p1.spot.y - p2.spot.y) >= 26, 'distinct spots');
    // both on the ring
    for (const p of [p1, p2]) assert.ok(Math.abs(Math.hypot(p.spot.x - 500, p.spot.y - 500) - 72) < 1e-6);
});

test('m4: a waiter standing on another waiter\'s spot is told to move, so they never stack', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 572, 500); fighter('c', 574, 500);
    assert.deepEqual(combat.holdPlan('b', { x: 572, y: 500 }, PLAYER, 40, 'r'), { spot: null, atSpot: true });
    const c = combat.holdPlan('c', { x: 574, y: 500 }, PLAYER, 40, 'r');
    assert.equal(c.atSpot, false, 'c is on b\'s spot');
    assert.ok(Math.hypot(c.spot.x - 572, c.spot.y - 500) >= 26);
});

test('m4: when a token frees, only the longest waiter may leave the ring; the next waits', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 572, 500); fighter('c', 500, 572);
    frame('b'); scene.tick(50); frame('c'); // b waits first
    combat.attackTokens.release('a');
    scene.time.now += 50;
    assert.equal(combat.tokenFree('b'), true, 'the longest waiter goes');
    assert.equal(combat.tokenFree('c'), false, 'the next waits for another token');
    assert.ok(combat.holdPlan('c', { x: 500, y: 572 }, PLAYER, 40, 'r'), 'c still holds at the ring');
    assert.equal(combat.holdPlan('b', { x: 572, y: 500 }, PLAYER, 40, 'r'), null, 'b is let in');
    assert.equal(combat.canAttack('c'), false, 'and c cannot swing');
    assert.equal(combat.canAttack('b'), true);
});

test('m6: a story dial forces 1 over an explicit maxAttackers; standard and hard honour it', () => {
    assert.equal(T.resolveMaxAttackers({ dialName: 'story', scenarioValue: 3, dialValue: 1 }), 1);
    for (const d of ['story', 'standard', 'hard']) {
        setup({ scenarioCombat: { maxAttackers: 3 }, difficulty: d });
        assert.equal(combat.attackTokens.getMax(), d === 'story' ? 1 : 3, d);
    }
});

test('m1: calming an NPC mid wind-up closes its record and gives the token to the next fighter at once', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    const sys = H.initNPCHostileSystem();
    sys.setNPCHostile('a', true, {}); sys.setNPCHostile('b', true, {});
    sys.getState('a').bystander = false; sys.getState('b').bystander = false;
    states = { a: sys.getState('a'), b: sys.getState('b') };
    behaviors.a = fighter('a', 520, 500); behaviors.b = fighter('b', 480, 500);
    states.a = sys.getState('a'); states.b = sys.getState('b');
    window.npcHostileSystem = { ...sys, getState: (id) => states[id], fightDifficulty: () => dial };
    scene.time.now = 5000;
    combat.performAttack('a', behaviors.a.sprite, states.a);
    assert.equal(combat.attackTokens.holds('a'), true);
    assert.equal(combat.canAttack('b'), false);
    sys.setNPCHostile('a', false);
    assert.equal(combat.attacks.has('a'), false, 'the open wind-up is called off, not left to land');
    assert.equal(combat.attackTokens.count(), 0);
    assert.equal(combat.canAttack('b'), true);
});

test('m1: a respawn reset closes an open wind-up too', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    const sys = H.initNPCHostileSystem();
    sys.setNPCHostile('r1', true, {});
    states = { r1: sys.getState('r1') };
    states.r1.bystander = false;
    behaviors.r1 = fighter('r1', 520, 500);
    states.r1 = sys.getState('r1');
    window.npcHostileSystem = { ...sys, getState: (id) => states[id], fightDifficulty: () => dial };
    scene.time.now = 5000;
    combat.performAttack('r1', behaviors.r1.sprite, states.r1);
    assert.equal(combat.attacks.has('r1'), true);
    H.resetHostilesForRespawn();
    assert.equal(combat.attacks.has('r1'), false);
    assert.equal(combat.attackTokens.count(), 0);
});

test('R2 m1: removeNpcFromScene on a fighter mid wind-up closes its record, frees the token at once and clears its hold', async () => {
    // The real bridge method, with the real combat: this is the one live path that destroys a fighter's sprite.
    // (core/rooms.js unloadNPCSprites and npc-manager unregisterNPC have no caller in play, so they are not tested here.)
    setup({ scenarioCombat: { maxAttackers: 1 } });
    const { NPCGameBridge } = await imp('systems/npc-game-bridge.js');
    fighter('a', 520, 500); fighter('b', 480, 500);
    const spriteA = behaviors.a.sprite;
    spriteA.destroy = function () { this.destroyed = true; };
    window.npcManager = { getNPC: (id) => ({ id, roomId: 'r', sprite: id === 'a' ? spriteA : null }) };
    window.RoomStateSync = null;
    scene.time.now = 5000;
    combat.performAttack('a', spriteA, states.a);
    combat.waitSince.set('a', { since: 0, seenAt: 5000 });
    assert.equal(combat.attackTokens.holds('a'), true);
    assert.equal(combat.canAttack('b'), false, 'a holds the only token');
    const bridge = Object.create(NPCGameBridge.prototype);
    bridge._logAction = () => {};
    const res = await bridge.removeNpcFromScene('a');
    assert.equal(res.success, true);
    assert.equal(spriteA.destroyed, true);
    assert.equal(combat.attacks.has('a'), false, 'the record is gone');
    assert.equal(combat.attackTokens.holds('a'), false, 'the token is free at once');
    assert.equal(combat.waitSince.has('a'), false, 'and its hold is cleared');
    assert.equal(combat.attackTokens.audit().length, 0);
    assert.equal(combat.attackTokens.unheldOpen, 0);
    assert.equal(combat.canAttack('b'), true, 'the next fighter can swing now, not after the 2 s safety timer');
});

test('R2 m2: an admitted head that cannot swing drops out of the queue after 1.5 s and the next waiter is let in', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 572, 500); fighter('c', 500, 572);
    frame('b'); scene.tick(50); frame('c'); // b is senior
    combat.attackTokens.release('a');
    scene.time.now += 50;
    assert.equal(combat.holdPlan('b', { x: 572, y: 500 }, PLAYER, 40, 'r'), null, 'b is let in');
    assert.equal(combat.tokenFree('c'), false, 'c waits behind b');
    // b cannot swing (resting) and keeps being seen; c keeps waiting
    combat.restUntil.set('b', 1e9);
    for (let t = 0; t < 1400; t += 100) {
        scene.time.now += 100;
        combat.holdPlan('b', { x: 572, y: 500 }, PLAYER, 40, 'r');
        combat.holdPlan('c', { x: 500, y: 572 }, PLAYER, 40, 'r');
    }
    assert.equal(combat.tokenFree('c'), false, 'still held at 1.4 s');
    for (let t = 0; t < 300; t += 100) {
        scene.time.now += 100;
        combat.holdPlan('b', { x: 572, y: 500 }, PLAYER, 40, 'r');
        combat.holdPlan('c', { x: 500, y: 572 }, PLAYER, 40, 'r');
    }
    assert.equal(combat.tokenFree('c'), true, 'b dropped out after 1.5 s, so c is let in');
});

test('R2 m2: a spot claim and a waiter not renewed for 400 ms stop counting', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 572, 500); fighter('c', 574, 500);
    assert.deepEqual(combat.holdPlan('b', { x: 572, y: 500 }, PLAYER, 40, 'r'), { spot: null, atSpot: true });
    assert.equal(combat.holdPlan('c', { x: 574, y: 500 }, PLAYER, 40, 'r').atSpot, false, 'b\'s fresh claim blocks c');
    assert.deepEqual(combat.freshWaiters('c').map(([id]) => id), ['b']);
    scene.time.now += 350; // c's claim moved to its new spot; b not seen for 350 ms: still fresh
    assert.deepEqual(combat.freshWaiters('c').map(([id]) => id), ['b']);
    scene.time.now += 100; // 450 ms: b is stale (KO'd, gone)
    assert.deepEqual(combat.freshWaiters('c'), [], 'a waiter not seen for 400 ms is forgotten');
    assert.deepEqual(combat.holdPlan('c', { x: 574, y: 500 }, PLAYER, 40, 'r'), { spot: null, atSpot: true }, 'b\'s stale claim no longer takes the spot');
});

test('R2 n1: performAttack starts nothing when the token cannot be taken', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 520, 500);
    scene.time.now = 5000;
    assert.equal(combat.performAttack('b', behaviors.b.sprite, states.b), false);
    assert.equal(combat.attacks.has('b'), false, 'no record');
    assert.equal(combat.npcAttacking.has('b'), false, 'not marked as attacking');
    assert.equal(combat.attackTokens.holds('b'), false);
    assert.equal(scene.timers.length, 0, 'no timers scheduled');
});

test('R2 n2: a waiter that steps just past the outer ring edge and back keeps its place in the queue', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    holder('a');
    fighter('b', 572, 500); fighter('c', 500, 572);
    frame('b'); scene.tick(50); frame('c'); // b senior
    behaviors.b.sprite.x = 582; // 82 px out: past holdD + 6
    frame('b');
    scene.tick(50);
    behaviors.b.sprite.x = 572;
    frame('b'); frame('c');
    combat.attackTokens.release('a');
    scene.time.now += 50;
    assert.equal(combat.tokenFree('b'), true, 'b is still first');
    assert.equal(combat.tokenFree('c'), false);
});

test('R2 n3: one stuck token-less wind-up counts once in unheldOpen however many audits see it', () => {
    setup({ scenarioCombat: { maxAttackers: 2 } });
    fighter('a', 520, 500);
    scene.time.now = 5000;
    combat.performAttack('a', behaviors.a.sprite, states.a);
    combat.attackTokens.release('a');
    for (let i = 0; i < 4; i++) combat.attackTokens.audit();
    assert.equal(combat.attackTokens.unheldOpen, 1);
    assert.deepEqual(combat.attackTokens.unheldNow, ['a']);
});

test('m8: the audit reports an open melee wind-up that holds no token', () => {
    setup({ scenarioCombat: { maxAttackers: 2 } });
    fighter('a', 520, 500);
    scene.time.now = 5000;
    combat.performAttack('a', behaviors.a.sprite, states.a);
    assert.deepEqual(combat.attackTokens.audit(), [], 'a holder with a record is fine');
    assert.equal(combat.attackTokens.unheldOpen, 0);
    combat.attackTokens.release('a'); // the fault: the token went back early, the record is still open
    assert.deepEqual(combat.attackTokens.audit(), ['a']);
    assert.equal(combat.attackTokens.unheldOpen, 1);
    assert.deepEqual(combat.attackTokens.unheldNow, ['a']);
});

test('holdSpot: a blocked callback that rejects the NPC\'s own bearing sends the spot round the ring', () => {
    const npc = { x: 572, y: 500 };
    const own = T.holdSpot(npc, PLAYER, 40);
    const moved = T.holdSpot(npc, PLAYER, 40, { blocked: (x, y) => Math.hypot(x - own.x, y - own.y) < 20 });
    assert.ok(moved && Math.hypot(moved.x - own.x, moved.y - own.y) >= 20);
    assert.ok(Math.abs(Math.hypot(moved.x - 500, moved.y - 500) - 72) < 1e-6);
});

test('m5: the door-gap rect of a real north door covers floor in front of it (16 px in), and east and west doors reach a body length too', async () => {
    const W = await imp('systems/interaction-walls.js');
    const D = await imp('systems/doors.js');
    // one 10 x 8 tile room under a north neighbour: the north door sits at the room's top + 32, in a two-row back wall
    const pos = { room: { x: 0, y: 0 }, up: { x: 0, y: -256 } };
    const dims = { room: { widthPx: 320, heightPx: 256 }, up: { widthPx: 320, heightPx: 256 } };
    const scenario = { rooms: { room: { connections: { north: 'up' } }, up: { connections: { south: 'room' } } } };
    const doors = D.calculateDoorPositionsForRoom('room', pos.room, dims.room, scenario.rooms.room.connections, pos, dims, scenario);
    const north = doors.find((d) => d.direction === 'north');
    assert.ok(north, 'a north door');
    W.setDoorwayProvider(() => doors.map((d) => ({ to: d.connectedRoom, direction: d.direction, x: d.x, y: d.y })));
    const gaps = W.doorGapRects('room', 0);
    const floorTop = pos.room.y + 64; // BACK_WALL_ROWS 2 x 32
    assert.ok(T.inAnyRect(north.x, floorTop + 16, gaps), 'a point 16 px into the floor in front of the door is in the gap');
    assert.ok(T.inAnyRect(north.x, floorTop + 22, gaps));
    assert.ok(!T.inAnyRect(north.x, floorTop + 40, gaps), 'but the gap does not swallow the room');
    W.setDoorwayProvider(null);
});
