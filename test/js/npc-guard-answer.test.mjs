// Answering a counter-jab's "!" and the open beat after a guard drops. Real NPCCombat and PlayerCombat.attack() (queueing,
// cooldowns, punch animations of 250 ms jab and 500 ms cross), on a clock that advances one frame at a time.
// Run with: node test/js/npc-guard-answer.test.mjs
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
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));
const G = COMBAT_CONFIG.npcGuard;
const N = 'n2';
const NPC_SWING_MS = 450;
const DIALS = ['standard', 'hard'];
let clock = 0;
Date.now = () => 1e12 + clock;

let scene, combat, pc, foe, player, fps, lost, hp;
function makeEmitter() {
  const once = new Set();
  return { once: (e, fn) => once.add(fn), off: (e, fn) => once.delete(fn),
    complete: (key) => { for (const fn of [...once]) { once.delete(fn); fn({ key }); } } };
}
function setup({ difficulty = 'standard', npcGuard, style = 'brawler', rate = 60 } = {}) {
  clock = 0; fps = rate; lost = 0; hp = 1000;
  let timers = [];
  scene = { time: { now: 0, delayedCall: (ms, fn) => { const t = { at: clock + ms, fn, remove() { t.dead = true; } }; timers.push(t); return t; } } };
  scene.frame = () => {
    clock += 1000 / fps; scene.time.now = clock;
    for (const t of [...timers].sort((a, b) => a.at - b.at)) if (!t.dead && t.at <= clock) { t.dead = true; t.fn(); }
    timers = timers.filter((t) => !t.dead);
  };
  scene.anims = { exists: () => true, get: (k) => ({ duration: k.startsWith('lead-jab') ? 250 : k.startsWith('cross-punch') ? 500 : NPC_SWING_MS }) };
  const npcFx = makeEmitter(), fx = makeEmitter();
  foe = { npcId: N, x: 100, y: 100, active: true, scene, anims: { stop() {} }, body: { setVelocity() {}, velocity: { x: 0, y: 0 } },
    once: npcFx.once, off: npcFx.off,
    play(k) { if (!k.includes('idle')) scene.time.delayedCall(NPC_SWING_MS, () => npcFx.complete(k)); } };
  player = { x: 110, y: 100, lastDirection: 'left', body: null, once: fx.once, off: fx.off,
    anims: { play(k) { const d = scene.anims.get(k).duration; if (!k.startsWith('idle')) scene.time.delayedCall(d, () => fx.complete(k)); } } };
  window.player = player;
  combat = new NPCCombat(scene);
  pc = new PlayerCombat(scene);
  pc.checkForHits = () => {
    const info = pc.classifyHits([{ npcId: N, isHostile: true }]).get(N);
    pc.applyDamage({ id: N, sprite: foe }, pc.getCurrentModeConfig().damage, pc.currentPunch, info);
  };
  const state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage: 10, bystander: false, poiseScale: 1 };
  window.playerHealth = { damage: (a) => { lost += a; }, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = pc;
  window.npcCombat = combat;
  window.npcHostileSystem = { getState: () => state, isNPCKO: () => false, isNPCHostile: () => true, fightDifficulty: () => difficulty,
    damageNPC: (id, d) => { hp -= d; return true; } };
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', isMoving: false, config: { hostile: { fightStyle: style } } }) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = {};
  window.gameScenario = npcGuard ? { combat: { npcGuard } } : {};
  window.eventDispatcher = null;
  window.npcAreaAttacks = window.attackTelegraph = window.spriteEffects = window.soundManager = window.damageNumbers = window.screenEffects = null;
}
const press = () => pc.attack({ x: 100, y: 100 });
/** One frame, with the behaviour loop's call. */
const step = () => { scene.frame(); combat.attemptAttack(N, foe); };
const run = (ms) => { const end = clock + ms; while (clock < end) step(); };
const rec = () => combat.attackRecord(N);
const counter = () => (rec()?.kind === 'counter' ? rec() : null);
const breaks = () => combat.eventsFor(N).guardBreaks;

/** Two jabs with the NPC held from swinging (a counter ignores rest), so the cover-up goes up. */
function coverUp(opts) {
  setup(opts);
  combat.restUntil.set(N, 5000);
  for (let i = 0; i < 2; i++) { press(); run(i ? 300 : 450); }
}

/** Cover up, punch into it once, stop: returns with the counter's "!" just up. `early` presses that long before it. */
function toCounter({ early = null, ...opts } = {}) {
  coverUp(opts);
  assert.equal(combat.reactiveGuardActive(N), true, 'covered up');
  press();
  let dueAt = null;
  if (early !== null) { // measure when the "!" comes without the press, then replay
    toCounter(opts);
    dueAt = counter().startedAt - early;
    coverUp(opts);
    press();
    while (clock < dueAt) step();
    press();
  }
  while (!counter()) { assert.ok(clock < 10000, 'a counter comes'); step(); }
}
/** Press `after` ms after the "!"; returns whether the guard broke. */
function answer(after, opts) {
  toCounter(opts);
  const at = counter().startedAt + after;
  while (clock < at) step();
  press();
  run(1500);
  return breaks() === 1;
}

test('a punch pressed after the "!" breaks the guard before the counter lands, at any frame rate', () => {
  for (const rate of [20, 60, 144]) {
    for (const difficulty of DIALS) {
      for (const after of difficulty === 'standard' ? [100, 250, 400] : [100, 250]) {
        assert.equal(answer(after, { difficulty, rate }), true, `${difficulty} ${after} ms at ${rate} fps`);
        assert.equal(lost, 0, `${difficulty} ${after} ms: the counter never landed`);
      }
    }
  }
});

test('a press too late does not break it, and the counter lands', () => {
  for (const [difficulty, after] of [['standard', 900], ['hard', 700]]) {
    assert.equal(answer(after, { difficulty }), false, difficulty);
    assert.ok(lost > 0, difficulty);
  }
});

test('Light throws no counter, so there is no "!" to answer', () => {
  for (const opts of [{ difficulty: 'story' }, { npcGuard: 'light' }]) {
    setup(opts);
    for (let i = 0; i < 3; i++) { press(); run(450); }
    press();
    run(3000);
    assert.equal(combat.eventsFor(N).counters, 0);
  }
});

test('after a press just before the "!", a second press 150 ms or more after it still breaks the guard', () => {
  for (const rate of [20, 60, 144]) {
    for (const difficulty of DIALS) {
      for (const early of [20, 80, 140]) {
        for (const after of difficulty === 'standard' ? [150, 250, 400] : [150, 250]) {
          assert.equal(answer(after, { difficulty, rate, early }), true, `${difficulty} early ${early} after ${after} at ${rate} fps`);
          assert.equal(lost, 0);
        }
      }
    }
  }
});

test('the press before the "!" is no answer on its own, nor one pressed under 150 ms after it, nor a burst', () => {
  for (const difficulty of DIALS) {
    toCounter({ difficulty, early: 80 });
    assert.equal(counter().spoiled, true, difficulty);
    run(1500);
    assert.equal(breaks(), 0, difficulty);
    assert.equal(answer(50, { difficulty, early: 80 }), false, difficulty);
    toCounter({ difficulty, early: 80 });
    run(40); press(); run(120); press(); run(120); press(); run(1500); // three presses in the wind-up
    assert.equal(breaks(), 0, difficulty);
  }
});

test('only the first punch thrown after the "!" can break it', () => {
  toCounter();
  player.lastDirection = 'left';
  const real = pc.checkForHits;
  pc.checkForHits = () => { pc.checkForHits = real; }; // the first one misses
  run(50); press(); run(420); press(); run(1500);
  assert.equal(breaks(), 0);
});

test('mashing every 120 ms through the "!" never breaks a counter, and costs more health than reacting', () => {
  const fight = (react, difficulty) => {
    setup({ difficulty });
    let next = 0, counters = 0, answered = 0, caught = 0, seen = null;
    const original = combat.breakGuard.bind(combat);
    combat.breakGuard = (id, o = {}) => { if (o.caught && counter()) caught++; return original(id, o); };
    while (clock < 60000) {
      const c = counter();
      if (c && seen !== c.id) { seen = c.id; counters++; answered = c.startedAt + 250; }
      if (!react) {
        if (clock >= next) { press(); next = clock + 120; }
      } else if (c || combat.counterOwed(N)) { // stop at the red shield, press 250 ms after the "!"
        if (c && answered && clock >= answered) { press(); answered = 0; }
      } else if (clock >= next) { press(); next = clock + 450; }
      step();
    }
    return { counters, caught, lost, dealt: 1000 - hp };
  };
  for (const difficulty of DIALS) {
    const mash = fight(false, difficulty);
    const react = fight(true, difficulty);
    console.error(`${difficulty} mash ${JSON.stringify(mash)} react ${JSON.stringify(react)}`);
    assert.equal(mash.caught, 0, difficulty);
    assert.ok(react.counters > 0 && react.caught === react.counters, `${difficulty}: ${react.caught}/${react.counters}`);
    assert.ok(mash.lost > react.lost, `${difficulty}: ${mash.lost} vs ${react.lost}`);
  }
});

test('a guard dropped with no counter leaves the fighter open for a while: no swing, no cover-up, and it shows', () => {
  for (const rate of [20, 60, 144]) {
    for (const [difficulty, ms] of [['story', 700], ['standard', 500], ['hard', 350]]) {
      setup({ difficulty, rate });
      const events = [];
      window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
      const jab = () => pc.applyDamage({ id: N, sprite: foe }, 10, 'jab');
      for (let i = 0; i < G[difficulty === 'story' ? 'light' : difficulty].afterHits; i++) jab();
      while (combat.reactiveGuardUntil.has(N)) step();
      const droppedAt = clock;
      assert.equal(events.find(([n]) => n === 'npc_guard_dropped')[1].openMs, ms);
      while (clock < droppedAt + ms - 1000 / fps) {
        assert.equal(combat.isOpenNow(N), true);
        jab();
        step();
        assert.equal(rec(), null, `${difficulty} ${rate}: no wind-up`);
        assert.equal(combat.reactiveGuardActive(N), false, `${difficulty} ${rate}: no cover-up`);
      }
      assert.ok(clock - droppedAt >= ms - 2000 / fps);
    }
  }
});

test('with npcGuard off nothing changes: no guard, no open beat, no answer kept', () => {
  setup({ npcGuard: 'off' });
  for (let i = 0; i < 8; i++) { press(); run(450); }
  assert.equal(combat.eventsFor(N).guardsRaised, 0);
  assert.equal(combat.isOpenAfterDrop(N), false);
  assert.equal(combat.dropOpenUntil.size, 0);
});
