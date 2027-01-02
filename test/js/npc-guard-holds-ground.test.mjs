// A fighter with a red shield holds its ground (npc-combat.js holdsGround, npc-behavior.js updateHostileBehavior):
// out of reach it stands in its guard facing the player, so a push-back or the player stepping off does not drop the
// guard unseen as 'moved'. A push under way and a wall escape keep their velocity. Light is never red, so it still
// walks in and loses its guard. Real NPCCombat, with NPCBehavior on stubs.
// Run with: node test/js/npc-guard-holds-ground.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'npc-guard-holds-ground-'));
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'pathfinding-stub.mjs'), 'export class NPCPathfindingManager {}');
writeFileSync(join(dir, 'combat-config.mjs'), readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
writeFileSync(join(dir, 'npc-chase-leash.mjs'), readFileSync(join(js, 'systems/npc-chase-leash.js'), 'utf8'));
writeFileSync(join(dir, 'hostile-config.mjs'), readFileSync(join(js, 'systems/hostile-config.js'), 'utf8'));
writeFileSync(join(dir, 'fight-styles.mjs'), readFileSync(join(js, 'systems/fight-styles.js'), 'utf8'));
writeFileSync(join(dir, 'npc-behavior.mjs'), readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants-stub.mjs'")
    .replace("'./npc-pathfinding.js'", "'./pathfinding-stub.mjs'")
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'")
    .replace("'./hostile-config.js'", "'./hostile-config.mjs'")
    .replace("'./npc-chase-leash.js'", "'./npc-chase-leash.mjs'")
    .replace("'./fight-styles.js'", "'./fight-styles.mjs'"));

['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
window.gameState = { globalVariables: {} };
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });

const { default: behaviorModule } = await import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href);
const { NPCBehavior } = behaviorModule;
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js'));
const N = 'n2';
const FAR = { x: 60, y: 0 }; // out of the 40 px attack range

// A hostile brawler at (0, 0) with a clear line to the player, so a chase walks straight at close range
function brawler() {
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, { npcId: N, chasePath: [], chasePathIndex: 0, chasePathPending: false, lastChasePathRequest: 0,
        chasePathUpdateInterval: 500, direction: 'down', velocity: null, anim: null, poses: 0, isMoving: true });
    b.sprite = { x: 0, y: 0, body: { center: { x: 0, y: 0 }, setVelocity: (x, y) => { b.velocity = { x, y }; } } };
    b.config = b.parseConfig({ hostile: { chaseSpeed: 110, fightStyle: 'brawler' } });
    b.npcBodyPos = () => ({ x: 0, y: 0 });
    b.playAnimation = (anim) => { b.anim = anim; };
    b.showGuardPose = () => { b.poses++; };
    b.pathfindingManager = { hasWorldPhysicsLineOfSight: () => true, findNearestWalkableStartCell: (x, y) => ({ x, y }),
        findNearestWalkableWorldCell: (x, y) => ({ x, y }), findWorldPath: (sx, sy, ex, ey, cb) => cb([]),
        smoothWorldPathForPlayer: (x, y, p) => p };
    return b;
}

function stubbed(holds) {
    window.npcHostileSystem = { getState: () => ({ attackRange: 40 }) };
    window.npcCombat = { npcAttacking: new Set(), holdsGround: () => holds };
    return brawler();
}

test('red guard, player out of reach: stands in its guard facing the player', () => {
    const b = stubbed(true);
    b.chasePath = [{ x: 100, y: 0 }];
    b.updateHostileBehavior(FAR, 16);
    assert.deepEqual(b.velocity, { x: 0, y: 0 });
    assert.equal(b.isMoving, false);
    assert.equal(b.direction, 'right');
    assert.equal(b.poses, 1);
    assert.equal(b.anim, null, 'no walk animation');
    assert.deepEqual(b.chasePath, []);
});

test('red guard during a push or a wall escape: the velocity is left alone', () => {
    for (const set of [(b) => { b.sprite.knockbackTimer = {}; }, (b) => { b.stuckInWall = true; }]) {
        const b = stubbed(true);
        set(b);
        b.updateHostileBehavior(FAR, 16);
        assert.equal(b.velocity, null);
        assert.equal(b.isMoving, false);
    }
});

test('no red guard: walks in', () => {
    const b = stubbed(false);
    b.updateHostileBehavior(FAR, 16);
    assert.equal(b.anim, 'walk');
    assert.ok(b.velocity.x > 0);
    assert.equal(b.isMoving, true);
});

/** The real engine with this behaviour, its guard just risen on the given dial. */
function covered(dial) {
    const scene = { time: { now: 1000, delayedCall: () => ({ remove() {} }) } };
    const combat = new NPCCombat(scene);
    const b = brawler();
    b.isMoving = false;
    window.npcCombat = combat;
    window.npcHostileSystem = { getState: () => ({ isHostile: true, isKO: false, attackRange: 40, bystander: false }), isNPCKO: () => false,
        isNPCHostile: () => true, fightDifficulty: () => dial };
    window.npcBehaviorManager = { getBehavior: () => b };
    window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
    window.rooms = {};
    window.gameScenario = {};
    window.player = { x: 30, y: 0 };
    window.npcAreaAttacks = window.eventDispatcher = window.soundManager = null;
    assert.equal(combat.raiseCoverUp(N, scene.time.now, combat.guardRowFor(N), 0), true, 'covered up');
    // One frame, in the game's order: the look settles guards on the scene's update event, then scene.update runs behaviour
    const frame = (ms = 50) => { scene.time.now += ms; combat.settleGuard(N); b.updateHostileBehavior(FAR, ms); };
    return { scene, combat, b, frame };
}

test('real engine, Normal: holds from the rise until the guard drops, then walks in with its counter owed', () => {
    const { combat, b, frame } = covered('standard');
    assert.equal(combat.holdsGround(N), true);
    frame();
    assert.equal(b.isMoving, false);
    assert.deepEqual(b.velocity, { x: 0, y: 0 });
    assert.equal(combat.reactiveGuardActive(N), true, 'the guard survived the step-off');
    for (let i = 0; i < 100 && combat.holdsGround(N); i++) frame();
    assert.equal(combat.holdsGround(N), false, 'the guard dropped');
    assert.equal(combat.counterOwed(N), true);
    frame();
    assert.equal(b.isMoving, true);
    assert.equal(b.anim, 'walk');
    assert.equal(combat.counterOwed(N), true, 'still owed as it walks in');
});

test('real engine, Story (the Light row): never red, walks in and the guard drops as moved', () => {
    const { combat, b, frame } = covered('story');
    assert.equal(combat.holdsGround(N), false);
    frame();
    assert.equal(b.isMoving, true);
    frame();
    assert.equal(combat.reactiveGuardActive(N), false);
    assert.equal(combat.counterOwed(N), false);
});
