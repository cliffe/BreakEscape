// hostile.revealGraceMs: a hidden startHostile foe that is revealed holds every swing (a counter-jab included) until
// that long after it turned hostile, so the player sees it before it can hit. Later swings are not held; no grace set
// is today's behaviour; a reload (restored hostile) counts the grace again from when its sprite appears.
// Real NPCCombat and the real npc-hostile system; the scene is a manual clock.
// Run with: bin/test-js test/js/hostile-reveal-grace.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
if (!process.env.GRACE_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { NPCCombat } = await imp('systems/npc-combat.js');
const hostileMod = await imp('systems/npc-hostile.js');
const { COMBAT_CONFIG } = await imp('config/combat-config.js');

function makeScene() {
  const scene = { time: { now: 1000 }, timers: [] };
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
  scene.anims = { exists: () => true, get: () => ({ duration: 750 }) };
  return scene;
}

function makeSprite(scene, id) {
  return {
    npcId: id, x: 100, y: 100, active: true, destroyed: false, scene, visible: true,
    anims: { isPlaying: false, stop() {}, timeScale: 1 },
    play() {}, once() {}, off() {}
  };
}

let scene, combat, hostileCfg, nextId = 0;
// A fresh NPC id per test: the real hostile system keeps its states for the life of the module
function setup(hostile = {}) {
  const id = `grace_${++nextId}`;
  scene = makeScene();
  combat = new NPCCombat(scene);
  hostileCfg = { startHostile: true, fightStyle: 'slugger', guardReactivity: 0, maxHP: 30, attackDamage: 6, ...hostile };
  const sprite = makeSprite(scene, id);
  window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
  window.playerHealth = { damage: () => {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = {};
  window.npcBehaviorManager = { getBehavior: (n) => (n === id ? { direction: 'down', sprite, config: { hostile: hostileCfg } } : null) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }), isHiddenByMapping: () => false };
  window.eventDispatcher = { emit: () => {} };
  window.gameState = { globalVariables: {} };
  window.rooms = {};
  window.npcAreaAttacks = null;
  window.attackTelegraph = null;
  window.spriteEffects = null; window.soundManager = null; window.damageNumbers = null; window.screenEffects = null;
  window.gameScenario = {};
  window.npcCombat = combat;
  if (!window.npcHostileSystem) window.npcHostileSystem = hostileMod.initNPCHostileSystem();
  return { id, sprite };
}

const turn = (id) => window.npcHostileSystem.setNPCHostile(id, true, hostileCfg);

test('the turn stamps hostileSinceAt in scene time', () => {
  const { id } = setup({ revealGraceMs: 1500 });
  turn(id);
  assert.equal(window.npcHostileSystem.getState(id).hostileSinceAt, scene.time.now);
});

test('held inside the grace even in reach, released after it', () => {
  const { id, sprite } = setup({ revealGraceMs: 1500 });
  turn(id);
  assert.equal(combat.canAttack(id), false, 'at the reveal');
  scene.tick(1499);
  assert.equal(combat.canAttack(id), false, 'just inside 1500 ms');
  assert.equal(combat.attemptAttack(id, sprite), false);
  scene.tick(1);
  assert.equal(combat.canAttack(id), true, 'at 1500 ms');
  // After the grace it swings, at most the ordinary first-swing delay later (an authored foe waits it from arrival)
  const swung = combat.attemptAttack(id, sprite) || (scene.tick(COMBAT_CONFIG.npc.firstSwingDelayMs), combat.attemptAttack(id, sprite));
  assert.equal(swung, true, 'swings once the grace is over');
});

test('a counter-jab is held inside the grace too', () => {
  const { id, sprite } = setup({ revealGraceMs: 1200 });
  turn(id);
  combat.counterDueAt.set(id, scene.time.now);
  assert.equal(combat.canAttack(id, { counter: true }), false);
  assert.equal(combat.attemptAttack(id, sprite), false, 'the owed counter does not start');
  scene.tick(1200);
  assert.equal(combat.canAttack(id, { counter: true }), true);
});

test('once it has started an attack, later swings are not held by the grace', () => {
  const { id } = setup({ revealGraceMs: 1500 });
  turn(id);
  combat.attackCount.set(id, 1);
  assert.equal(combat.inRevealGrace(id, window.npcHostileSystem.getState(id)), false);
  assert.equal(combat.canAttack(id), true);
});

test('no revealGraceMs, or 0, keeps today\'s behaviour', () => {
  for (const hostile of [{}, { revealGraceMs: 0 }]) {
    const { id } = setup(hostile);
    turn(id);
    assert.equal(combat.canAttack(id), true, JSON.stringify(hostile));
  }
});

test('a repeat hostile set does not restart the grace', () => {
  const { id } = setup({ revealGraceMs: 1500 });
  turn(id);
  scene.tick(1500);
  turn(id);
  assert.equal(combat.canAttack(id), true);
});

test('reload: a restored hostile counts its grace again from when its sprite appears', () => {
  const { id } = setup({ revealGraceMs: 1500 });
  hostileMod.restoreHostility({ [id]: { hostile: true, ko: false } });
  scene.tick(10000); // the page loads; the room with the NPC comes in later
  assert.equal(hostileMod.announceRestoredHostile(id, hostileCfg, window.npcBehaviorManager.getBehavior(id)), true);
  assert.equal(combat.canAttack(id), false, 'held as the restored foe appears');
  scene.tick(1500);
  assert.equal(combat.canAttack(id), true);
});
