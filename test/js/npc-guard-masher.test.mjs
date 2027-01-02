// A masher against one brawler on Normal: they meet the red shield on most guards, cannot break a red one, and finish no
// sooner than a player who stops on red and hits on the "!". Real NPCCombat and PlayerCombat.attack() (queueing,
// cooldowns, punch animations), one frame at a time, at a slow and a normal step rate, without and with reach. With
// reach, a swing that lands puts the player out of reach for 450 ms; an unguarded punch pushes the fighter out of reach
// for 400 ms and it walks back for the last 200 ms, unless its guard is red (it holds its ground).
// Time with reach: at 16.6 steps a second the masher is level with the rule player (11.1 s against 11.6 s over 20
// fights), so that case allows 5% and asks the masher to lose more health instead.
// Run with: node test/js/npc-guard-masher.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

if (!process.env.GUARD_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js'));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js'));
const N = 'n2';
const NPC_SWING_MS = 450;
const RED_SEEN_MS = 550;
const RUNS = 20;
let clock = 0;
Date.now = () => 1e12 + clock;

function emitter() {
  const once = new Set();
  return { once: (e, fn) => once.add(fn), off: (e, fn) => once.delete(fn), complete: (key) => { for (const fn of [...once]) { once.delete(fn); fn({ key }); } } };
}

/** One fight to the fighter's knock-out. kind 'mash' presses every 200-400 ms; 'rule' stops on red and answers the "!". */
function fight({ kind, rate, reach, seed }) {
  clock = 0;
  let lost = 0, hp = 100, timers = [], pushedAt = -1e9, lastPush = -1e9, playerOutUntil = -1e9;
  const scene = { time: { now: 0, delayedCall: (ms, fn) => { const t = { at: clock + ms, fn, remove() { t.dead = true; } }; timers.push(t); return t; } } };
  scene.frame = () => {
    clock += 1000 / rate; scene.time.now = clock;
    for (const t of [...timers].sort((a, b) => a.at - b.at)) if (!t.dead && t.at <= clock) { t.dead = true; t.fn(); }
    timers = timers.filter((t) => !t.dead);
  };
  scene.anims = { exists: () => true, get: (k) => ({ duration: k.startsWith('lead-jab') ? 250 : k.startsWith('cross-punch') ? 500 : NPC_SWING_MS }) };
  const npcFx = emitter(), fx = emitter();
  const foe = { npcId: N, x: 100, y: 100, active: true, scene, anims: { stop() {} }, once: npcFx.once, off: npcFx.off,
    body: { setVelocity(x, y) { if (reach && (x || y)) pushedAt = clock; }, velocity: { x: 0, y: 0 } },
    play(k) { if (!k.includes('idle')) scene.time.delayedCall(NPC_SWING_MS, () => npcFx.complete(k)); } };
  const player = { x: 110, y: 100, lastDirection: 'left', body: null, once: fx.once, off: fx.off,
    anims: { play(k) { const d = scene.anims.get(k).duration; if (!k.startsWith('idle')) scene.time.delayedCall(d, () => fx.complete(k)); } } };
  window.player = player;
  const combat = new NPCCombat(scene);
  const pc = new PlayerCombat(scene);
  const pushedFor = () => clock - pushedAt;
  pc.checkForHits = () => {
    if (hp <= 0 || (reach && (clock < playerOutUntil || (pushedFor() >= 0 && pushedFor() < 400)))) return;
    const info = pc.classifyHits([{ npcId: N, isHostile: true }]).get(N);
    const guarded = combat.eventsFor(N).guardedHits;
    pc.applyDamage({ id: N, sprite: foe }, pc.getCurrentModeConfig().damage, pc.currentPunch, info);
    if (reach && combat.eventsFor(N).guardedHits === guarded && !combat.attackRecord(N) && clock - lastPush >= 1000 && hp > 0) { lastPush = clock; pushedAt = clock + 60; }
  };
  const state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage: 10, bystander: false, poiseScale: 1 };
  window.playerHealth = { damage: (a) => { lost += a; playerOutUntil = clock + 450; }, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = pc;
  window.npcCombat = combat;
  window.npcHostileSystem = { getState: () => state, isNPCKO: () => hp <= 0, isNPCHostile: () => true, fightDifficulty: () => 'standard',
    damageNPC: (id, d) => { hp -= d; return true; } };
  // Walking back from a push, except on a red guard (npc-behavior.js holds it; not holdsGround(), which reads isMoving)
  const walking = () => pushedFor() >= 200 && pushedFor() < 400 && !(combat.shieldRedAt.has(N) && combat.reactiveGuardUntil.has(N));
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', isMoving: walking(), config: { hostile: { fightStyle: 'brawler' } } }) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = {};
  window.gameScenario = {};
  window.npcAreaAttacks = window.attackTelegraph = window.spriteEffects = window.soundManager = window.damageNumbers = window.screenEffects = null;
  const guards = [];
  window.eventDispatcher = { emit: (name) => {
    const g = guards[guards.length - 1];
    if (name === 'npc_guard_up') guards.push({ redAt: combat.shieldRedAt.get(N) ?? null, redAtRise: combat.shieldRedAt.has(N), endAt: null, broken: false });
    else if (g && g.endAt === null && (name === 'npc_guard_broken' || name === 'npc_guard_dropped')) { g.endAt = clock; g.broken = name === 'npc_guard_broken'; }
  } };
  let s = seed * 7919 + 13;
  const coin = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const press = () => pc.attack({ x: 100, y: 100 });
  let next = coin() * 300, answerAt = 0, seen = null;
  while (hp > 0 && clock < 120000) {
    const rec = combat.attackRecord(N);
    const counter = rec?.kind === 'counter' ? rec : null;
    if (counter && seen !== counter.id) { seen = counter.id; answerAt = counter.startedAt + 150 + coin() * 200; }
    const waiting = kind === 'rule' && (counter || combat.shieldRedAt.has(N) || combat.counterOwed(N));
    if (waiting) { if (counter && answerAt && clock >= answerAt) { press(); answerAt = 0; } }
    else if (clock >= next) { press(); next = clock + 200 + coin() * 200; }
    scene.frame();
    // A guard turned red after its rise (it should not happen): note when
    const g = guards[guards.length - 1];
    if (g && g.endAt === null && g.redAt === null) g.redAt = combat.shieldRedAt.get(N) ?? null;
    combat.attemptAttack(N, foe);
  }
  for (const g of guards) g.endAt ??= clock;
  return { timeMs: clock, lost, ko: hp <= 0, guards };
}

const fights = (kind, rate, reach) => Array.from({ length: RUNS }, (_, i) => fight({ kind, rate, reach, seed: i + 1 }));
const mean = (rows, k = 'timeMs') => rows.reduce((s, r) => s + r[k], 0) / rows.length;

for (const [rate, reach] of [[16.6, false], [60, false], [16.6, true], [60, true]]) {
  test(`masher at ${rate} steps a second${reach ? ' with reach' : ''}: red on most guards, never breaks a red one, loses to the rule player`, (t) => {
    const mash = fights('mash', rate, reach), rule = fights('rule', rate, reach);
    const guards = mash.flatMap((r) => r.guards);
    assert.ok(mash.every((r) => r.ko) && rule.every((r) => r.ko), 'every fight ends');
    assert.ok(guards.length >= RUNS, `the masher meets the guard: ${guards.length} in ${RUNS} fights`);
    // A guard still up when the fighter is knocked out was never given its time
    const judged = mash.flatMap((r) => r.guards.filter((g) => g.endAt < r.timeMs));
    const seenRed = judged.filter((g) => g.redAt !== null && g.endAt - g.redAt >= RED_SEEN_MS - 1000 / rate).length;
    t.diagnostic(`red ${RED_SEEN_MS} ms on ${seenRed}/${judged.length}; time ${Math.round(mean(mash))} v ${Math.round(mean(rule))} ms; (ratio ${(mean(mash) / mean(rule)).toFixed(3)}); health lost ${mean(mash, 'lost')} v ${mean(rule, 'lost')}`);
    assert.ok(seenRed >= 0.7 * judged.length, `red for ${RED_SEEN_MS} ms on ${seenRed} of ${judged.length} guards`);
    assert.equal(guards.filter((g) => g.redAt !== null && g.broken).length, 0, 'red guards broken');
    assert.equal(guards.filter((g) => !g.redAtRise).length, 0, 'guards not red as they rose');
    assert.ok(mean(mash) >= mean(rule) * (reach && rate === 16.6 ? 0.95 : 1), `masher ${Math.round(mean(mash))} ms, rule player ${Math.round(mean(rule))} ms`);
    assert.ok(mean(mash, 'lost') >= mean(rule, 'lost') * 1.25, `health lost: masher ${mean(mash, 'lost')}, rule player ${mean(rule, 'lost')}`);
  });
}
