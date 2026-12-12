// Dagon build review R1 (M1, M4): the real PlayerCombat.applyDamage on the real npc-hostile.js and NPCCombat with a phased boss.
// M1: a punch inside a phase beat spends neither the riposte nor the guard-break double.
// M3: updateHostileBehavior holds a boss still in its beat and turns it to the player.
// M4: a hit that crosses no threshold reports no crossing and takes the normal hit path (animation, push, poise).
// Run with: bin/test-js test/js/dagon-r1-punch-path.test.mjs
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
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
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js', { stubs }));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs }));
const hostileMod = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));

const handlers = {};
let scene, combat, pc, sys, sprite, behaviors, hitAnims, claims, poises, nextId = 0;

function makeScene() {
  const s = { time: { now: 10000 }, timers: [] };
  s.time.delayedCall = (ms, fn) => { const t = { at: s.time.now + ms, fn, dead: false, remove() { t.dead = true; }, cancel() { t.dead = true; } }; s.timers.push(t); return t; };
  s.tick = (ms) => {
    const end = s.time.now + ms;
    for (;;) {
      const due = s.timers.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      s.time.now = due.at; due.dead = true; due.fn();
    }
    s.time.now = end;
  };
  s.anims = { exists: () => true, get: () => ({ duration: 450 }) };
  return s;
}

const BASE = {
  authored: true, attackDamage: 10, maxHP: 100, attackCooldown: 3000, attackRange: 40, fightStyle: 'slugger',
  phases: [{ atHPFraction: 0.66, set: { attackDamage: 12 } }, { atHPFraction: 0.33, set: { attackDamage: 14 } }]
};

function setup() {
  scene = makeScene();
  const id = `boss${nextId++}`;
  window.eventDispatcher = { on: (ev, fn) => { (handlers[ev] ||= []).push(fn); }, emit: (ev, d) => { (handlers[ev] || []).forEach((fn) => fn(d)); } };
  combat = new NPCCombat(scene);
  pc = new PlayerCombat(scene);
  sprite = { npcId: id, x: 100, y: 100, visible: true, active: true, scene, body: { setVelocity() {}, velocity: { x: 0, y: 0 } }, anims: { isPlaying: false, stop() {}, timeScale: 1 }, play() {}, once() {}, off() {} };
  behaviors = window.__behaviors || (window.__behaviors = {});
  behaviors[id] = { npcId: id, sprite, direction: 'down', isMoving: false, config: { hostile: BASE, hostileBase: BASE } };
  window.npcBehaviorManager = { getBehavior: (i) => behaviors[i], isWakeHeld: () => false };
  window.npcManager = { getNPC: () => ({ displayName: 'B' }) };
  window.gameState = { globalVariables: {} };
  window.gameScenario = { combat: { resolvedFightDifficulty: 'standard' } };
  window.beStoryMode = false;
  window.spriteEffects = { setPhaseTint() {}, flashTint() {}, flashDamage() {} };
  window.npcAreaAttacks = { cancel() {}, isWindingUp: () => false };
  window.npcCombat = combat;
  window.playerCombat = pc;
  window.player = { x: 110, y: 100, lastDirection: 'left', body: null, anims: { timeScale: 1, play() {}, isPlaying: false } };
  window.playerHealth = { damage() {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.rooms = {}; window.attackTelegraph = null; window.soundManager = null; window.screenEffects = null;
  window.damageNumbers = { show() {} }; window.MinigameFramework = null;
  window.npcHostileSystem = sys ||= hostileMod.initNPCHostileSystem();
  sys.setNPCHostile(id, true, BASE);
  window.eventDispatcher.emit('room_entered', {});
  hitAnims = []; claims = []; poises = [];
  pc.playHitAnimation = (s, i) => { hitAnims.push(i); return true; };
  const claim = combat.claimPush.bind(combat); combat.claimPush = (i) => { claims.push(i); return claim(i); };
  const poise = combat.poiseHit.bind(combat); combat.poiseHit = (i, k) => { const r = poise(i, k); poises.push(r); return r; };
  return { id, st: sys.getState(id) };
}
const punch = (id, dmg = 5) => pc.applyDamage({ id, sprite }, dmg, 'jab');

test('M1: a punch in the beat spends no riposte', () => {
  const { id } = setup();
  sys.damageNPC(id, 35);                                   // crosses 0.66: the beat starts
  assert.equal(combat.inPhaseBeat(id), true);
  combat.riposteUntil.set(id, scene.time.now + 5000);
  punch(id);
  assert.equal(combat.riposteUntil.has(id), true, 'the riposte is still pending after a beat hit');
  scene.tick(COMBAT_CONFIG.npc.phaseBeatMs + 1);
  assert.equal(combat.inPhaseBeat(id), false);
  punch(id);
  assert.equal(combat.riposteUntil.has(id), false, 'outside the beat the riposte is spent');
});

test('M1: a punch in the beat spends no guard-break double', () => {
  const { id } = setup();
  sys.damageNPC(id, 35);
  assert.equal(combat.inPhaseBeat(id), true);
  combat.doublePunchUntil.set(id, scene.time.now + 5000);
  punch(id);
  assert.equal(combat.doublePunchUntil.has(id), true, 'the double is still pending after a beat hit');
  scene.tick(COMBAT_CONFIG.npc.phaseBeatMs + 1);
  punch(id);
  assert.equal(combat.doublePunchUntil.has(id), false, 'outside the beat the double is spent');
});

test('M4: a hit that crosses no threshold reports no crossing, and a crossing hit reports one', () => {
  const { id } = setup();
  sys.damageNPC(id, 5);                                    // 95 HP: no threshold
  assert.equal(sys.takeCrossing(id), 0);
  sys.damageNPC(id, 35);                                   // 60 HP: crosses 0.66
  assert.ok(sys.takeCrossing(id) > 0);
  sys.damageNPC(id, 5);                                    // 55 HP: still phase 2
  assert.equal(sys.takeCrossing(id), 0);
});

test('M4: a punch that crosses nothing plays the hit animation, claims the push and takes the poise check in a wind-up', () => {
  const { id } = setup();
  punch(id);
  assert.deepEqual(hitAnims, [id], 'normal hit animation');
  assert.deepEqual(claims, [id], 'the push is claimed');
  // in a melee wind-up the poise check runs
  setup();
  const s2 = Object.keys(behaviors).pop();
  combat.performAttack(s2, sprite, sys.getState(s2));
  assert.equal(combat.isInWindup(s2), true);
  pc.applyDamage({ id: s2, sprite }, 5, 'jab');
  assert.equal(poises.length, 1, 'poise was checked');
});

test('M4: a punch that does cross takes the flash mode: no hit animation, no push claim, no poise', () => {
  const { id } = setup();
  punch(id, 35);                                           // 65 HP: crosses 0.66
  assert.deepEqual(hitAnims, []);
  assert.deepEqual(claims, []);
  assert.deepEqual(poises, []);
});

// ---- M3: the beat branch of updateHostileBehavior, run from the real source up to the next branch ---------------------
const here = dirname(fileURLToPath(import.meta.url));
const behaviorSrc = readFileSync(join(here, '../../public/break_escape/js/systems/npc-behavior.js'), 'utf8');
const head = '    updateHostileBehavior(playerPos, delta) {';
const from = behaviorSrc.indexOf(head);
const upTo = behaviorSrc.indexOf("        // Don't move if currently attacking", from);
assert.ok(from > 0 && upTo > from, 'the beat branch sits before the pause-to-attack branch');
const beatBranch = new Function('playerPos', 'delta', 'window', behaviorSrc.slice(from + head.length, upTo) + '\n return "past";');

function chaser(extra = {}) {
  const vel = [];
  return {
    vel,
    self: {
      npcId: 'b', isMoving: true, direction: 'down', sprite: { body: { setVelocity: (x, y) => vel.push([x, y]) } },
      npcBodyPos: () => ({ x: 100, y: 100 }),
      calculateDirection: (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')),
      ...extra
    }
  };
}

test('M3: in a beat the boss stops (velocity 0), is not moving, faces the player and the branch returns true', () => {
  const { self, vel } = chaser();
  const w = { npcCombat: { isStaggered: () => false, inPhaseBeat: (id) => id === 'b' } };
  assert.equal(beatBranch.call(self, { x: 300, y: 100 }, 16, w), true);
  assert.deepEqual(vel, [[0, 0]]);
  assert.equal(self.isMoving, false);
  assert.equal(self.direction, 'right', 'turned to a player on its right');
  beatBranch.call(self, { x: 100, y: 10 }, 16, w);
  assert.equal(self.direction, 'up');
});

test('M3: a knockback in flight is left to run, and outside a beat the branch does nothing', () => {
  const { self, vel } = chaser();
  self.sprite.knockbackTimer = {};
  const w = { npcCombat: { isStaggered: () => false, inPhaseBeat: () => true } };
  assert.equal(beatBranch.call(self, { x: 300, y: 100 }, 16, w), true);
  assert.deepEqual(vel, [], 'no velocity reset over a push');
  const c = chaser();
  const out = { npcCombat: { isStaggered: () => false, inPhaseBeat: () => false } };
  assert.equal(beatBranch.call(c.self, { x: 300, y: 100 }, 16, out), 'past');
  assert.deepEqual(c.vel, []);
  assert.equal(c.self.direction, 'down');
});
