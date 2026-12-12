// Slice 2 of the combat rework: committed swings, poise and stagger, rest from the swing's end, first swing delay,
// push cooldown and hit-stop. Real NPCCombat, PlayerCombat and combat-feedback; the scene is a manual clock.
// Run with: bin/test-js test/js/combat-poise.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
if (!process.env.POISE_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { NPCCombat } = await imp('systems/npc-combat.js');
const { PlayerCombat } = await imp('systems/player-combat.js');
const { COMBAT_CONFIG } = await imp('config/combat-config.js');
const fs = await imp('systems/fight-styles.js');
const fb = await imp('systems/combat-feedback.js');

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
  scene.anims = { exists: () => true, get: () => ({ duration: 750 }) };
  return scene;
}

function makeSprite(scene, id = 'n') {
  const listeners = new Set();
  const sprite = {
    npcId: id, x: 100, y: 100, active: true, destroyed: false, played: [], scene,
    anims: { isPlaying: false, stop() {}, timeScale: 1 },
    play(k) { sprite.played.push(k); },
    once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
    off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
    complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }
  };
  return sprite;
}

let scene, combat, pc, sprite, state, dmg, hostileCfg, hp, pushes, flashes;
function setup({ style = 'brawler', hostile = {}, bystander = false, cooldown = 2000, difficulty = 'standard' } = {}) {
  scene = makeScene();
  combat = new NPCCombat(scene);
  pc = new PlayerCombat(scene);
  sprite = makeSprite(scene);
  dmg = [];
  pushes = [];
  flashes = [];
  hp = 100;
  state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: cooldown, attackDamage: 10, bystander, poiseScale: COMBAT_CONFIG.fightDifficulty[difficulty].poise };
  hostileCfg = { fightStyle: style, guardReactivity: 0, ...hostile }; // the slice 2 rules are tested with the reactive guard off (combat-reactive-guard.test.mjs covers it)
  window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
  window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = {};
  window.npcHostileSystem = {
    getState: () => state, isNPCKO: () => hp <= 0, fightDifficulty: () => difficulty,
    damageNPC: (id, d) => { hp -= d; }
  };
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: { hostile: hostileCfg } }) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = {};
  window.npcAreaAttacks = null;
  window.npcCombat = combat;
  window.attackTelegraph = null;
  window.spriteEffects = { flashDamage: () => flashes.push('dmg'), flashTint: () => flashes.push('tint') };
  window.soundManager = null;
  window.damageNumbers = null;
  window.screenEffects = null;
  window.gameScenario = {};
  // knockback is observed through the real util: record the velocity it sets
  sprite.body = { setVelocity: (x, y) => pushes.push([x, y]), velocity: { x: 0, y: 0 } };
}

const hit = (kind, damage) => pc.applyDamage({ id: 'n', sprite }, damage ?? (kind === 'cross' ? 25 : 10), kind);
const startSwing = () => { combat.performAttack('n', sprite, state); };

test('rule 4: a punch in the swing does not cancel it, and the swing lands (full damage to the NPC)', () => {
  setup();
  startSwing(); scene.tick(600);
  assert.equal(combat.isInSwing('n'), true);
  hit('jab'); hit('jab'); hit('cross');
  assert.equal(combat.isInSwing('n'), true, 'still swinging');
  assert.equal(hp, 100 - 10 - 10 - 25, 'full damage taken');
  assert.deepEqual(sprite.played, ['npc-n-attack-down'], 'no hit animation replaced the swing');
  sprite.complete('npc-n-attack-down');
  assert.deepEqual(dmg, [10]);
  const c = combat.outcomesFor('n');
  assert.equal(c.landed, 1); assert.equal(c.cancelledByHit, 0);
});

test('rule 5: jabs in a brawler wind-up do not flinch it; a cross breaks poise and cancels the swing', () => {
  setup();
  startSwing(); scene.tick(100);
  hit('jab');
  assert.equal(combat.isInWindup('n'), true, 'a jab holds: below the poise of 25');
  assert.deepEqual(sprite.played, [], 'no flinch');
  hit('cross');
  assert.equal(combat.attackRecord('n'), null, 'the cross broke it');
  assert.equal(combat.isStaggered('n'), true);
  const c = combat.outcomesFor('n');
  assert.equal(c.cancelledByPoise, 1);
  scene.tick(5000);
  assert.deepEqual(dmg, [], 'the scheduled swing never played and damage was never called');
  assert.equal(sprite.played.filter((k) => k.includes('attack')).length, 0);
});

test('poise drains: two jabs far apart never break a brawler', () => {
  setup();
  startSwing(); scene.tick(50);
  hit('jab');
  scene.tick(300); // drains 7.5 of 10
  hit('jab');
  assert.equal(combat.isInWindup('n'), true);
  assert.ok(combat.poiseValue('n') < 25);
});

test('two jabs in quick succession (20) stay under 25; three in the same wind-up would need to land within the drain', () => {
  setup();
  startSwing(); scene.tick(10);
  hit('jab'); hit('jab');
  assert.equal(combat.poiseValue('n') <= 20, true);
  assert.equal(combat.isInWindup('n'), true);
});

test('a slugger breaks on exactly one cross (30)', () => {
  setup({ style: 'slugger' });
  startSwing(); scene.tick(100);
  for (let i = 0; i < 3; i++) { hit('jab'); scene.tick(140); }
  assert.equal(combat.isInWindup('n'), true, 'jabs alone (one every 140 ms) never break a slugger');
  setup({ style: 'slugger' });
  startSwing(); scene.tick(100);
  hit('cross');
  assert.equal(combat.isStaggered('n'), true);
  assert.equal(combat.outcomesFor('n').cancelledByPoise, 1);
});

test('the guarded wind-up is unbreakable: full damage and it keeps winding up', () => {
  setup({ style: 'guarded' });
  startSwing(); scene.tick(100);
  hit('cross'); hit('cross');
  assert.equal(combat.isInWindup('n'), true);
  assert.equal(combat.isStaggered('n'), false);
  assert.equal(hp, 100 - 50);
  assert.equal(fs.resolvePoise(fs.resolveFightStyle('guarded'), { poise: 10 }), 0);
});

test('cower has no poise: a hit in the wind-up flinches it as before and never staggers', () => {
  setup({ style: 'cower' });
  startSwing(); scene.tick(100);
  hit('jab');
  assert.equal(combat.isStaggered('n'), false);
  assert.ok(sprite.played.includes('npc-n-hit-down'), 'the hit animation played');
});

test('the stagger is not extended by a further hit, and a hit in it is full damage, no hit animation', () => {
  setup();
  startSwing(); scene.tick(100);
  hit('cross');
  const until = combat.staggeredUntil.get('n');
  const played = sprite.played.length;
  scene.tick(100);
  hit('cross');
  assert.equal(combat.staggeredUntil.get('n'), until);
  assert.equal(sprite.played.length, played, 'no new hit animation');
  assert.equal(hp, 100 - 50);
});

test('rule 3: no poise and no flinch during a ring wind-up, whatever the style', () => {
  setup();
  startSwing(); scene.tick(100);
  window.npcAreaAttacks = { isWindingUp: () => true };
  hit('cross'); hit('cross');
  assert.equal(combat.isStaggered('n'), false);
  assert.equal(combat.poiseValue('n'), 0);
  assert.deepEqual(sprite.played, []);
  assert.equal(hp, 50);
});

test('rule 6: an idle hostile is pushed at most once per second; hits between it are full damage with a flash', () => {
  setup();
  hit('jab');
  assert.equal(sprite.played.filter((k) => k === 'npc-n-hit-down').length, 1);
  scene.tick(500);
  hit('jab');
  assert.equal(sprite.played.filter((k) => k === 'npc-n-hit-down').length, 1, 'inside the cooldown: no hit animation');
  assert.equal(hp, 80);
  scene.tick(600);
  hit('jab');
  assert.equal(sprite.played.filter((k) => k === 'npc-n-hit-down').length, 2);
});

test('a bystander keeps today: flinch in the wind-up, cancel in the swing, no push cooldown, no poise', () => {
  setup({ bystander: true });
  startSwing(); scene.tick(100);
  hit('cross');
  assert.ok(sprite.played.includes('npc-n-hit-down'), 'flinched in the wind-up');
  assert.equal(combat.isStaggered('n'), false);
  assert.equal(combat.poiseValue('n'), 0);
  scene.tick(600); // into the swing
  assert.equal(combat.isInSwing('n'), true);
  hit('jab');
  assert.equal(combat.attackRecord('n'), null, 'the swing was cancelled by the hit');
  assert.equal(combat.outcomesFor('n').cancelledByHit, 1);
  const n = sprite.played.filter((k) => k === 'npc-n-hit-down').length;
  hit('jab'); hit('jab');
  assert.equal(sprite.played.filter((k) => k === 'npc-n-hit-down').length, n + 2, 'every hit flinches: no push cooldown');
});

test('a per-NPC poise value changes the break point, and the dial scales it', () => {
  setup({ hostile: { poise: 12 } });
  startSwing(); scene.tick(10);
  hit('jab'); hit('jab');
  assert.equal(combat.isStaggered('n'), true, 'two jabs (20) break a poise of 12');
  setup({ difficulty: 'story' }); // brawler 25 x 0.5 = 12.5
  assert.equal(combat.poiseLimit('n'), 12.5);
  setup({ hostile: { poise: 0 } });
  assert.equal(combat.poiseLimit('n'), 0);
});

test('a staggerMs override is used', () => {
  setup({ hostile: { staggerMs: 1500 } });
  startSwing(); scene.tick(10);
  hit('cross');
  assert.equal(combat.staggeredUntil.get('n') - scene.time.now, 1500);
});

test('rest runs from the end of the swing: a landed swing repeats at the authored rhythm', () => {
  setup();
  combat.attackCount.set('n', 1);
  // restFor uses the seeded jitter of the attack count; take it out for a clean number
  const j = fs.restJitterFactor('n', 1, COMBAT_CONFIG.npc.restJitter);
  assert.equal(combat.restFor('n'), Math.round(750 * j));
  startSwing(); scene.tick(600);
  const swungAt = scene.time.now;
  scene.tick(750); sprite.complete('npc-n-attack-down');
  const rest = combat.restUntil.get('n') - scene.time.now;
  assert.ok(rest >= 750 * 0.85 - 1 && rest <= 750 * 1.15 + 1, `rest ${rest} is about 750 ms`);
  assert.ok(swungAt > 0);
});

test('restAfterSwing: floors, and the guard stays up 600 ms or more per cycle', () => {
  const b = fs.resolveFightStyle('brawler');
  assert.equal(fs.restAfterSwing({ attackCooldown: 2000, windupMs: 500, swingMs: 750, style: b }), 750);
  assert.equal(fs.restAfterSwing({ attackCooldown: 900, windupMs: 500, swingMs: 750, style: b }), 400, 'the floor');
  const g = fs.resolveFightStyle('guarded');
  assert.equal(fs.restAfterSwing({ attackCooldown: 2000, windupMs: 650, swingMs: 750, style: g }), 1600, 'a 2000 ms guarded fighter: floor recovery 1000 + 600');
  assert.equal(fs.restAfterSwing({ attackCooldown: 3200, windupMs: 650, swingMs: 750, style: g }), 1800, 'Derek rhythm kept');
  const j = fs.restJitterFactor('x', 3); assert.ok(j >= 0.85 && j <= 1.15);
  assert.equal(fs.restJitterFactor('x', 3), j, 'deterministic');
});

test('a cancelled swing rests from the cancel, and from the end of a stagger after a poise break', () => {
  setup();
  startSwing(); scene.tick(100);
  combat.cancelAttack('n', 'range');
  const rest = combat.restUntil.get('n') - scene.time.now;
  assert.ok(rest >= 600 && rest <= 900);
  assert.equal(combat.canAttack('n'), false);
  setup();
  startSwing(); scene.tick(100);
  hit('cross');
  const until = combat.staggeredUntil.get('n');
  assert.ok(combat.restUntil.get('n') > until + 500, 'the rest starts after the stagger');
  scene.tick(699);
  assert.equal(combat.canAttack('n'), false);
});

test('the first wind-up waits firstSwingDelayMs after arrival, and is not re-armed by walking back in', () => {
  setup();
  assert.equal(combat.attemptAttack('n', sprite), false, 'arrival at t=0');
  scene.tick(200);
  assert.equal(combat.attemptAttack('n', sprite), false);
  scene.tick(150);
  assert.equal(combat.attemptAttack('n', sprite), true, 'after 300 ms');
  combat.cancelAttack('n', 'range');
  scene.tick(5000);
  window.player.x = 400;
  assert.equal(combat.attemptAttack('n', sprite), false); // out of range
  window.player.x = 110;
  assert.equal(combat.attemptAttack('n', sprite), true, 'no new delay: it has attacked before');
  combat.resetArrival('n');
  combat.cancelAttack('n', 'phase'); combat.npcAttacking.delete('n');
  assert.equal(combat.attemptAttack('n', sprite), false, 'a leash return arms the delay again');
});

test('hit-stop holds the animation, restores timeScale, never writes velocity and calls onEnd', () => {
  const s = makeScene();
  const spr = makeSprite(s);
  spr.body = { setVelocity: () => { throw new Error('velocity written'); } };
  let ended = 0;
  const h = fb.hitStop([spr], 80, () => { ended++; }, { timeApi: s.time });
  assert.ok(h);
  assert.equal(spr.anims.timeScale, 0);
  assert.equal(fb.isHitStopped(spr), true);
  s.tick(79); assert.equal(spr.anims.timeScale, 0); assert.equal(ended, 0);
  s.tick(2);
  assert.equal(spr.anims.timeScale, 1);
  assert.equal(ended, 1);
  assert.equal(fb.isHitStopped(spr), false);
});

test('hit-stop is skipped while paused: onEnd runs at once and nothing is held', () => {
  const s = makeScene();
  const spr = makeSprite(s);
  let ended = 0;
  const h = fb.hitStop([spr], 80, () => { ended++; }, { timeApi: s.time, paused: true });
  assert.equal(h, null);
  assert.equal(ended, 1);
  assert.equal(spr.anims.timeScale, 1);
});

test('a hit with a push starts the push when the hit-stop ends', () => {
  setup();
  hit('jab'); // rule 6, a push
  assert.equal(pushes.length, 0, 'held for the hit-stop');
  assert.equal(sprite.anims.timeScale, 0);
  scene.tick(51);
  assert.equal(sprite.anims.timeScale, 1);
  assert.equal(pushes.length, 1, 'the push (through the real applyKnockback and its room clamp) starts at the end of the hit-stop');
  assert.ok(pushes[0][0] < 0, 'away from the player');
});

test('a cross that breaks poise holds for 110 ms then pushes a short way', () => {
  setup();
  startSwing(); scene.tick(100);
  hit('cross');
  assert.equal(sprite.anims.timeScale, 0);
  scene.tick(109); assert.equal(pushes.length, 0);
  scene.tick(2);
  assert.equal(pushes.length, 1);
  assert.ok(Math.hypot(...pushes[0]) <= 120.001, 'a short push');
});

test('R1 M1: through restFor with real jitter, a guarded fighter keeps a guard window of 600 ms or more and a brawler rests 400 ms or more', () => {
  const rolls = new Set();
  for (const [style, cooldown] of [['guarded', 2000], ['guarded', 3200], ['brawler', 1300], ['brawler', 2000], ['slugger', 2000]]) {
    setup({ style, cooldown });
    const st = fs.resolveFightStyle(style);
    combat.swingMs.set('n', 750);
    for (let count = 1; count <= 60; count++) {
      combat.attackCount.set('n', count);
      const rest = combat.restFor('n');
      rolls.add(fs.restJitterFactor('n', count) < 1);
      if (st.guards) assert.ok(rest - st.recoveryMs >= 600, `${style}/${cooldown} count ${count}: guard window ${rest - st.recoveryMs}`);
      else assert.ok(rest >= 400, `${style}/${cooldown} count ${count}: rest ${rest}`);
    }
  }
  assert.ok(rolls.has(true), 'the test saw jitter rolls under 1');
});

test('R1 m1: the poise scale follows the state, not the live difficulty, so a toggle mid-fight changes nothing', () => {
  setup({ difficulty: 'story' }); // brawler 25 x 0.5 = 12.5
  assert.equal(combat.poiseLimit('n'), 12.5);
  window.npcHostileSystem.fightDifficulty = () => 'hard';
  assert.equal(combat.poiseLimit('n'), 12.5);
});

test('R1 M2: a bystander rest is stamped at the swing start with seeded jitter, no first-swing gate', () => {
  setup({ bystander: true, cooldown: 2000 });
  const sp = sprite; sp.x = 100;
  // no first-swing gate: the first attemptAttack starts a swing at once
  assert.equal(combat.attemptAttack('n', sp), true);
  const due = Math.round(2000 * fs.restJitterFactor('n', 1, COMBAT_CONFIG.npc.restJitter));
  assert.equal(combat.restUntil.get('n'), due, 'jittered cooldown counted from the start');
  scene.tick(100);
  combat.cancelAttack('n', 'hit'); // a punch cancels the swing at 100 ms
  assert.equal(combat.restUntil.get('n'), due, 'cancel does not restart the rest');
  scene.tick(due - 101);
  assert.equal(combat.canAttack('n'), false);
  scene.tick(1);
  assert.equal(combat.canAttack('n'), true);
  // an authored NPC for contrast waits the first-swing delay
  setup({ bystander: false });
  assert.equal(combat.attemptAttack('n', sprite), false);
});

test('R1 m7: a hit-stop followed by a push keeps the room clamp (m03 F2, m06 R4)', () => {
  setup();
  window.rooms = { hall: { position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 256 } } };
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', roomId: 'hall', config: { hostile: hostileCfg } }) };
  let onStep = null;
  scene.physics = { world: { on: (ev, fn) => { if (ev === 'worldstep') onStep = fn; }, off: () => { onStep = null; } } };
  const vel = { x: 0, y: 0 };
  sprite.body = { x: 50, y: 130, width: 20, height: 20, velocity: vel, setVelocity: (x, y) => { vel.x = x; vel.y = y; pushes.push([x, y]); } };
  startSwing(); scene.tick(100);
  hit('cross');
  assert.equal(pushes.length, 0, 'held for the hit-stop');
  scene.tick(120);
  assert.ok(pushes.length >= 1 && pushes[0][0] < 0, 'pushed towards the west wall once the hold ends');
  assert.ok(onStep, 'the per-step clamp watcher is running');
  sprite.body.x -= 25; // 25 px west: past the 20 px that the margin allows
  onStep();
  assert.deepEqual(pushes[pushes.length - 1], [0, 0], 'stopped at the wall margin');
});

test('R1 m7: a committed swing hit by a punch still counts as landed', () => {
  setup();
  startSwing(); scene.tick(600);
  hit('jab');
  sprite.complete('npc-n-attack-down');
  const c = combat.outcomesFor('n');
  assert.equal(c.started, 1); assert.equal(c.landed, 1); assert.equal(c.cancelledByHit, 0);
});
