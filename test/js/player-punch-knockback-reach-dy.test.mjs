// A player's punch on a tall NPC (Dagon, _reachDy 25) pushes it away from its reach point (sprite y + _reachDy), the
// centre the swing, the cover test and the NPC-to-player knockback all use, not from the raw sprite centre.
// With the NPC's centre a little above the player but its reach point below the player, the old push sent the NPC UP, into
// the player's side of the reach point. Fails with the push in player-combat.js reverted to `window.player.y`.
// Run with: bin/test-js test/js/player-punch-knockback-reach-dy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

if (!process.env.GUARD_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const stubs = {
  'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => ({ x: p.x, y: p.y + 31 }); export const feetClear = () => true; export const doorGapRects = () => [];',
  'systems/npc-sprites.js': STUB_NPC_SPRITES
};
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs }));
const hostileMod = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));

function punchVelocity({ npcY, reachDy }) {
  const scene = { time: { now: 10000 }, timers: [], anims: { exists: () => true, get: () => ({ duration: 450 }) } };
  scene.time.delayedCall = (ms, fn) => { const t = { at: scene.time.now + ms, fn, dead: false, remove() { t.dead = true; }, cancel() { t.dead = true; } }; scene.timers.push(t); return t; };
  scene.tick = (ms) => {
    const end = scene.time.now + ms;
    for (;;) {
      const due = scene.timers.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      scene.time.now = due.at; due.dead = true; due.fn();
    }
    scene.time.now = end;
  };
  const vel = [];
  const id = 'tall';
  const sprite = { npcId: id, x: 100, y: npcY, _reachDy: reachDy, visible: true, active: true, scene,
    body: { x: 92, y: npcY - 8, width: 16, height: 16, velocity: { x: 0, y: 0 }, setVelocity: (vx, vy) => vel.push([vx, vy]) },
    anims: { isPlaying: false, stop() {}, timeScale: 1 }, play() {}, once() {}, off() {} };
  const base = { authored: true, attackDamage: 10, maxHP: 1000, attackCooldown: 3000, attackRange: 40, fightStyle: 'slugger' };
  window.npcBehaviorManager = { getBehavior: () => ({ npcId: id, sprite, direction: 'down', isMoving: false, config: { hostile: base, hostileBase: base } }), isWakeHeld: () => false };
  window.npcManager = { getNPC: () => ({ displayName: 'B' }) };
  window.gameState = { globalVariables: {} };
  window.gameScenario = { combat: { resolvedFightDifficulty: 'standard' } };
  window.beStoryMode = false;
  window.spriteEffects = { setPhaseTint() {}, flashTint() {}, flashDamage() {} };
  window.npcAreaAttacks = { cancel() {}, isWindingUp: () => false };
  window.currentPlayerRoom = undefined;
  window.eventDispatcher = { on() {}, emit() {} };
  window.player = { x: 100, y: 200, lastDirection: 'up', scene, body: null, anims: { timeScale: 1, play() {}, isPlaying: false } };
  window.playerHealth = { damage() {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.rooms = {}; window.attackTelegraph = null; window.soundManager = null; window.screenEffects = null;
  window.damageNumbers = { show() {} }; window.MinigameFramework = null;
  const sys = hostileMod.initNPCHostileSystem();
  window.npcHostileSystem = sys;
  sys.setNPCHostile(id, true, base);
  const pc = new PlayerCombat(scene);
  pc.playHitAnimation = () => true;
  window.playerCombat = pc;
  pc.applyDamage({ id, sprite }, 5, 'jab');
  scene.tick(3000);
  return vel;
}

test('a tall NPC whose centre is above the player but whose reach point is below it is pushed down, away', () => {
  const vel = punchVelocity({ npcY: 190, reachDy: 25 });
  assert.ok(vel.length >= 1, 'a knockback push happened');
  assert.ok(vel[0][1] > 0, `pushed away from the reach point (down), got vy ${vel[0][1]}`);
});

test('control: an 80 px NPC (reachDy 0) above the player is pushed up, away, as before', () => {
  const vel = punchVelocity({ npcY: 190, reachDy: 0 });
  assert.ok(vel.length >= 1, 'a knockback push happened');
  assert.ok(vel[0][1] < 0, `pushed up, got vy ${vel[0][1]}`);
});
