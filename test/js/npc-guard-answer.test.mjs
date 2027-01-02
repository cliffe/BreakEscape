// "Red means stop, ! means hit": answering a counter-jab, a guard held by a press on red, and the open beat after a drop. Real NPCCombat and PlayerCombat.attack() (queueing,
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

test('Tough: a touch player answering 300 to 350 ms after the "!" still breaks the guard', () => {
  toCounter({ difficulty: 'hard' }); // room for a press at 350 ms, even with the slowest punch
  assert.ok(counter().windupMs + NPC_SWING_MS >= 350 + pc.hitDelayMs() + COMBAT_CONFIG.npc.counterAnswerMarginMs);
  for (const rate of [20, 60, 144]) {
    for (const after of [300, 350]) {
      assert.equal(answer(after, { difficulty: 'hard', rate }), true, `${after} ms at ${rate} fps`);
      assert.equal(lost, 0, `${after} ms: the counter never landed`);
    }
  }
});

test('a press too late does not break it, and the counter lands', () => {
  for (const [difficulty, after] of [['standard', 900], ['hard', 800]]) {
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

const C = COMBAT_CONFIG.npc;
/** Cover up and punch into it once; returns once that punch has landed and turned the shield red. */
function toRed(opts) {
  coverUp(opts);
  press();
  while (!combat.shieldRedAt.has(N)) { assert.ok(clock < 10000, 'the shield turns red'); step(); }
  return combat.shieldRedAt.get(N);
}
const until = (t) => { while (clock < t) step(); };
const toBang = () => { while (!counter()) { assert.ok(clock < 10000, 'a counter comes'); step(); } return counter().startedAt; };

test('red lasts at least counterRedMinMs before the "!", however late the punch into the guard', () => {
  for (const rate of [20, 60, 144]) {
    for (const difficulty of DIALS) {
      for (const wait of [0, 100, 200, 300, 350, 400]) {
        coverUp({ difficulty, rate });
        run(wait);
        press();
        while (!combat.shieldRedAt.has(N) && !counter() && clock < 8000) step();
        if (!combat.shieldRedAt.has(N)) continue; // the guard had dropped before it landed
        const redAt = combat.shieldRedAt.get(N);
        const gap = toBang() - redAt;
        assert.ok(gap >= C.counterRedMinMs - 1e-6, `${difficulty} wait ${wait} at ${rate} fps: ${gap}`);
        assert.ok(C.counterRedMinMs - C.counterRedGraceMs >= 350);
      }
    }
  }
});

test('presses before red, or within counterRedGraceMs of it, are forgiven: the "!" can still be answered', () => {
  for (const rate of [20, 60, 144]) {
    for (const difficulty of DIALS) {
      for (const late of [0, 100, 150]) {
        const redAt = toRed({ difficulty, rate });
        until(redAt + late);
        press();
        const bang = toBang();
        assert.equal(counter().held, false, `${difficulty} ${late} ms at ${rate} fps`);
        until(bang + 150);
        press();
        run(1500);
        assert.equal(breaks(), 1, `${difficulty} ${late} ms at ${rate} fps`);
        assert.equal(lost, 0);
      }
    }
  }
});

test('a press on red after the grace holds the guard: the counter comes, and no punch breaks it', () => {
  for (const rate of [20, 60, 144]) {
    for (const difficulty of DIALS) {
      for (const late of [210, 300, 450]) {
        const redAt = toRed({ difficulty, rate });
        const held = [];
        window.eventDispatcher = { emit: (n) => { if (n === 'npc_guard_held') held.push(clock); } };
        until(redAt + late);
        press();
        assert.equal(held.length, 1, `${difficulty} ${late} ms at ${rate} fps: heard at the press`);
        const bang = toBang();
        assert.equal(counter().held, true);
        until(bang + 150);
        press();
        run(1500);
        assert.equal(breaks(), 0, `${difficulty} ${late} ms at ${rate} fps`);
        assert.ok(lost > 0, 'the counter lands');
        assert.equal(held.length, 1, 'said once');
      }
    }
  }
});

test('a red guard never breaks under strain, held or not, and its counter still comes; Light (never red) breaks to strain', () => {
  for (const difficulty of DIALS) {
    for (const hold of [false, true]) {
      const redAt = toRed({ difficulty });
      if (hold) { until(redAt + 250); combat.notePress(clock); }
      for (let i = 0; i < 3; i++) combat.guardIntake(N, 'cross', { pressedAt: 0 });
      assert.equal(breaks(), 0, `${difficulty} held ${hold}`);
      toBang();
      assert.ok(counter(), `${difficulty} held ${hold}: the counter follows`);
    }
  }
  setup({ difficulty: 'story' });
  for (let i = 0; i < G.light.afterHits; i++) pc.applyDamage({ id: N, sprite: foe }, 10, 'jab');
  assert.equal(combat.reactiveGuardActive(N), true, 'covered up');
  assert.equal(combat.shieldRedAt.has(N), false, 'Light: never red');
  for (let i = 0; i < 3; i++) combat.guardIntake(N, 'cross', { pressedAt: 0 });
  assert.equal(breaks(), 1, 'Light: strain breaks it');
});

test('the hold is for that guard only: the next one starts clean', () => {
  const redAt = toRed();
  until(redAt + 300);
  press();
  toBang();
  run(6000);
  assert.equal(combat.guardHeld.size, 0);
  assert.equal(combat.shieldRedAt.size, 0);
  assert.equal(combat.isGuardHeld(N), false);
});

test('after the "!", a press under counterAnswerAfterMs does not count; the first one after that does', () => {
  for (const rate of [20, 60, 144]) {
    for (const difficulty of DIALS) {
      toCounter({ difficulty, rate });
      const bang = counter().startedAt;
      until(bang + 20);
      press();
      run(1500);
      assert.equal(breaks(), 0, `${difficulty} early only at ${rate} fps`);
      toCounter({ difficulty, rate });
      const at = counter().startedAt;
      until(at + 20);
      combat.notePunchThrown(clock);
      assert.equal(counter().answerPressedAt, undefined);
      until(at + C.counterAnswerAfterMs);
      combat.notePunchThrown(clock);
      assert.equal(counter().answerPressedAt, clock);
    }
  }
});

test('only the first punch thrown for a press after the "!" can break it', () => {
  toCounter();
  const real = pc.checkForHits;
  pc.checkForHits = () => { pc.checkForHits = real; }; // the first one misses
  run(120); press(); run(420); press(); run(1500);
  assert.equal(breaks(), 0);
});

/** 60 s against one brawler. mash presses every `every` ms; react also stops on red and presses `after` ms after the "!";
 *  wait stops while any shield is up and never answers a "!". */
function fight(kind, difficulty, { every = 450, after = 250, rate = 60 } = {}) {
  setup({ difficulty, rate });
  let next = 0, counters = 0, answerAt = 0, seen = null, caught = 0;
  const original = combat.breakGuard.bind(combat);
  combat.breakGuard = (id, o = {}) => { if (o.caught && counter()) caught++; return original(id, o); };
  const go = () => { press(); next = clock + every; };
  while (clock < 60000) {
    const c = counter();
    if (c && seen !== c.id) { seen = c.id; counters++; answerAt = c.startedAt + after; }
    if (kind === 'mash') { if (clock >= next) go(); }
    else if (c || combat.counterOwed(N)) { if (kind === 'react' && c && answerAt && clock >= answerAt) { press(); answerAt = 0; } }
    else if (kind === 'wait' && combat.reactiveGuardActive(N)) { /* waits */ }
    else if (clock >= next) go();
    step();
  }
  return { lost, dealt: 1000 - hp, counters, caught };
}

test('in 60 s, mashing costs at least 1.4 times the health of reacting, and reacting beats waiting', () => {
  for (const difficulty of DIALS) {
    const react = fight('react', difficulty);
    const slow = fight('react', difficulty, { after: 350 });
    const wait = fight('wait', difficulty);
    const row = (name, r) => console.error(`${difficulty} ${name}: lost ${r.lost} dealt ${r.dealt} counters ${r.counters} broken ${r.caught}`);
    row('react 250', react); row('react 350', slow); row('wait', wait);
    for (const r of [react, slow]) {
      assert.ok(r.counters > 0 && r.caught === r.counters, `${difficulty}: ${r.caught}/${r.counters}`);
      assert.ok(r.dealt >= wait.dealt * 1.1, `${difficulty}: ${r.dealt} vs ${wait.dealt}`);
    }
    for (const every of [120, 160, 200, 250]) {
      const mash = fight('mash', difficulty, { every });
      row(`mash ${every}`, mash);
      assert.equal(mash.caught, 0, `${difficulty} ${every}`);
      assert.ok(mash.lost >= 1.4 * react.lost, `${difficulty} ${every}: ${mash.lost} vs ${react.lost}`);
    }
  }
});

test('Light: a guard dropped (it owes no counter) leaves the fighter open for a while; Normal and Tough drop into the counter instead', () => {
  for (const rate of [20, 60, 144]) {
    for (const difficulty of DIALS) {
      setup({ difficulty, rate });
      const events = [];
      window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
      for (let i = 0; i < G[difficulty].afterHits; i++) pc.applyDamage({ id: N, sprite: foe }, 10, 'jab');
      while (combat.reactiveGuardUntil.has(N)) step();
      const drop = events.find(([n]) => n === 'npc_guard_dropped')[1];
      assert.deepEqual([drop.counter, drop.openMs], [true, 0], `${difficulty} ${rate}: a counter, no open beat`);
      assert.equal(combat.isOpenAfterDrop(N), false);
    }
    for (const [difficulty, ms] of [['story', G.light.openAfterDropMs]]) {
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
