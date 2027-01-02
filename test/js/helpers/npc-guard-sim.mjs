// A fight simulation on the real engine: NPCCombat and PlayerCombat.applyDamage with a manual 50 ms clock (20 fps).
// One player (masher, average or good) against one foe (brawler, guarded or slugger) until the foe is knocked out.
// Reports the time taken and the health the player lost. Used by npc-guard-sim.test.mjs to tune COMBAT_CONFIG.npcGuard.
//
// A push (a punch that knocks the foe back) puts it out of reach for PUSH_OUT_MS while it walks back in. A swing that lands
// unblocked knocks the player back (utils/knockback.js: 200 px/s for 200 ms, 40 px) and the player is out of reach for
// PLAYER_KNOCK_OUT_MS while they walk back (40 px at 150 px/s, about 270 ms). The engine has no other hit stun on the player.
// The masher presses as fast as the game takes a punch (the jab and cross cooldowns); the others press a little late.
// What it leaves out: real walking and chasing, and parries. Reading a swing means holding block from its wind-up until it is over (20% gets through).
import { engineModuleUrl } from './engine-module-url.mjs';

globalThis.window = globalThis;
const quiet = () => {};
if (!process.env.GUARD_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = quiet; });
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
if (!globalThis.Phaser) globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });

const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js'));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js'));
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));
export { COMBAT_CONFIG };

const STEP_MS = 50;
const SWING_ANIM_MS = 450;
const IN_REACH_X = 132;   // 32 px from the foe at 100 (attack range 40)
const COMBO = ['jab', 'jab', 'cross'];
const PUSH_OUT_MS = 400;
const PLAYER_KNOCK_OUT_MS = 450;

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
    scene.timers = scene.timers.filter((t) => !t.dead);
    scene.time.now = end;
  };
  scene.anims = { exists: () => true, get: () => ({ duration: SWING_ANIM_MS }) };
  return scene;
}

function makeSprite(scene, npcId) {
  const listeners = new Set();
  const sprite = {
    npcId, x: 100, y: 100, active: true, destroyed: false, visible: true, played: [], scene,
    anims: { isPlaying: false, stop() {}, timeScale: 1 },
    play(k) { sprite.played.push(k); },
    once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
    off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
    complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } },
    setTint() {}, clearTint() {}
  };
  sprite.body = { setVelocity(x, y) { if (x || y) sprite.pushedAt = scene.time.now; }, velocity: { x: 0, y: 0 } };
  sprite.pushedAt = -Infinity;
  return sprite;
}

/** A small seeded generator, so the average player's choices repeat. */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * One fight. policy: 'mash' | 'average' | 'good'; style: 'brawler' | 'guarded' | 'slugger'.
 * dial: 'story' | 'standard' | 'hard'. Returns { timeMs, lost, ko, guardsRaised, counters, guardBreaks, swingsLanded }.
 */
export function fight({ policy, style, seed = 1, dial = 'standard', maxMs = 90000, npcHP = 100, npcDamage = 10, scenarioCombat = {}, trace = null, attackCooldown = 2000 }) {
  const npcId = `foe${seed}`;
  const scene = makeScene();
  const combat = new NPCCombat(scene);
  const pc = new PlayerCombat(scene);
  const sprite = makeSprite(scene, npcId);
  const preset = COMBAT_CONFIG.fightDifficulty[dial];
  let hp = npcHP;
  let lost = 0;
  const state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown, attackDamage: Math.round(npcDamage * preset.damage),
    bystander: false, poiseScale: preset.poise, reactivityScale: preset.guardReactivity, glanceScales: preset.glanceScales,
    dialOpenAfterSwingMs: preset.openAfterSwingMs, cleaveShare: preset.cleaveShare };
  const hostileCfg = { fightStyle: style };
  window.player = { x: IN_REACH_X, y: 100, lastDirection: 'left', body: null };
  let playerOutUntil = -Infinity;
  const guardUp = { isBlocking: false, showBlockedHit() {} };
  window.playerHealth = { damage: (a) => { lost += a; if (!guardUp.isBlocking) playerOutUntil = scene.time.now + PLAYER_KNOCK_OUT_MS; },
    isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = guardUp;
  window.npcHostileSystem = { getState: () => state, isNPCKO: () => hp <= 0, isNPCHostile: () => true, fightDifficulty: () => dial,
    damageNPC: (id, d) => { hp -= d; return true; }, takeCrossing: () => 0 };
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', isMoving: false, config: { hostile: hostileCfg } }) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = { r: { npcSprites: [sprite] } };
  window.npcAreaAttacks = null;
  window.npcCombat = combat;
  window.attackTelegraph = null;
  window.spriteEffects = { flashDamage() {}, flashTint() {}, applyAttackTint() {}, clearAttackTint() {} };
  window.soundManager = null;
  window.damageNumbers = { show() {} };
  window.screenEffects = null;
  window.gameScenario = { combat: scenarioCombat };
  window.eventDispatcher = null;

  const coin = rng(seed * 7919 + 13);
  let step = -1;              // last combo step thrown
  // A person does not press like a metronome: the first press comes 0 to 1.5 s in, and each later one 0 to 150 ms late
  let readyAt = Math.floor(coin() * 30) * STEP_MS;
  let lastThrowAt = -Infinity;
  let carryOpen = false;      // the combo began on an open foe: its later punches are open too
  let dodging = false;
  let dodgeDecided = null;    // the attack record id the average player has decided about
  let swingsLanded = 0;
  const before = combat.outcomesFor ? combat.outcomesFor(npcId).landed : 0;

  const inReach = () => sprite.x === 100 && window.player.x === IN_REACH_X;
  const throwPunch = (now) => {
    const next = (step < 0 || step >= 2 || now - (lastThrowAt + 500) > 700) ? 0 : step + 1;
    const kind = COMBO[next];
    const openNow = combat.isOpenNow(npcId);
    if (next === 0) carryOpen = openNow;
    const open = openNow || carryOpen;
    step = next; lastThrowAt = now;
    readyAt = now + COMBAT_CONFIG.interactionModes[kind].cooldown + (policy === 'mash' ? 0 : Math.floor(coin() * 4) * STEP_MS);
    const hpBefore = hp;
    if (inReach()) pc.applyDamage({ id: npcId, sprite }, COMBAT_CONFIG.interactionModes[kind].damage, kind, { open });
    trace?.push(`${now} ${kind}${inReach() ? '' : ' (out of reach)'} open=${open} rec=${combat.attacks.get(npcId)?.phase ?? '-'} dmg=${hpBefore - hp} guard=${combat.isGuarding(npcId)}`);
    return kind;
  };
  const nextKind = (now) => COMBO[(step < 0 || step >= 2 || now - (lastThrowAt + 500) > 700) ? 0 : step + 1];

  while (scene.time.now < maxMs && hp > 0) {
    const now = scene.time.now;
    // A pushed foe is out of reach until it has walked back
    sprite.x = now - sprite.pushedAt < PUSH_OUT_MS ? 40 : 100;
    window.player.x = now < playerOutUntil ? IN_REACH_X + 40 : IN_REACH_X;
    const rec = combat.attacks.get(npcId);
    const windingUp = rec?.phase === 'windup';
    // Let go of block once the swing is over
    if (dodging && !rec) { dodging = false; guardUp.isBlocking = false; }
    if (policy === 'mash') {
      if (now >= readyAt) throwPunch(now);
    } else if (policy === 'average') {
      // Half the wind-ups are read and blocked; punches wait while the guard is up, otherwise they keep coming
      if (windingUp && dodgeDecided !== rec.id) { dodgeDecided = rec.id; if (coin() < 0.5) { dodging = true; guardUp.isBlocking = true; } }
      if (!dodging && now >= readyAt && !combat.isGuarding(npcId)) throwPunch(now);
    } else {
      // Good: a cross in hand goes into a counter's wind-up; any other wind-up is blocked; punches only land open
      if (windingUp && rec.kind === 'counter' && nextKind(now) === 'cross' && now >= readyAt && !dodging) throwPunch(now);
      else if (windingUp && !dodging) { dodging = true; guardUp.isBlocking = true; }
      if (!dodging && now >= readyAt && !windingUp) {
        const open = combat.isOpenNow(npcId) || (carryOpen && step >= 0 && step < 2 && now - (lastThrowAt + 500) <= 700);
        if (open) throwPunch(now);
      }
    }
    const lostBefore = lost;
    if (combat.attemptAttack(npcId, sprite)) trace?.push(`${now} NPC starts ${combat.attacks.get(npcId)?.kind}`);
    // The swing animation finishes SWING_ANIM_MS after it starts
    const r = combat.attacks.get(npcId);
    if (r?.phase === 'swing' && r.swingStartedAt != null && now - r.swingStartedAt >= SWING_ANIM_MS) {
      const key = sprite.played[sprite.played.length - 1];
      sprite.complete(key);
    }
    scene.tick(STEP_MS);
    if (lost > lostBefore) trace?.push(`${scene.time.now} player hit for ${lost - lostBefore}`);
  }
  if (combat.outcomesFor) swingsLanded = combat.outcomesFor(npcId).landed - before;
  const ev = combat.eventsFor(npcId);
  return { timeMs: scene.time.now, lost, ko: hp <= 0, guardsRaised: ev.guardsRaised, counters: ev.counters, guardBreaks: ev.guardBreaks, swingsLanded };
}

/** The mean of `runs` fights (seeds 1..runs). */
export function cell(opts, runs = 12) {
  const rows = Array.from({ length: runs }, (_, i) => fight({ ...opts, seed: i + 1 }));
  const mean = (k) => Math.round(rows.reduce((s, r) => s + r[k], 0) / runs * 10) / 10;
  return { timeS: Math.round(mean('timeMs') / 100) / 10, lost: mean('lost'), guardsRaised: mean('guardsRaised'), counters: mean('counters'),
    guardBreaks: mean('guardBreaks'), swingsLanded: mean('swingsLanded'), allKO: rows.every((r) => r.ko) };
}

/** The whole table: every policy against every style. */
export function table(opts = {}, runs = 12) {
  const out = {};
  for (const style of ['brawler', 'guarded', 'slugger']) {
    for (const policy of ['mash', 'average', 'good']) out[`${style}/${policy}`] = cell({ style, policy, ...opts }, runs);
  }
  return out;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()) && process.env.SIM_PRINT) {
  console.table(table({ dial: process.env.SIM_DIAL || 'standard' }));
}
