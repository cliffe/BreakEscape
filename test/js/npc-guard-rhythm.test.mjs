// NPC blocking, the rhythm (npc-combat.js, COMBAT_CONFIG.npcGuard): wind-up, swing, open, cover up, drop, then the next
// wind-up or a counter-jab. Real NPCCombat and PlayerCombat on a manual clock, with one or two fighters.
// Run with: node test/js/npc-guard-rhythm.test.mjs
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
const { coverUpSkipped, resolveFightStyle, guardsAtAll } = await import(engineModuleUrl('systems/fight-styles.js'));
const cfg = COMBAT_CONFIG.npc;
const G = COMBAT_CONFIG.npcGuard;
const STEP = 50;
// The main fighter. The skip pattern is seeded from the id; this one's first swing cycle is not skipped (checked below).
const N = 'n2';
assert.equal(coverUpSkipped(N, 1, G.standard.skipEvery), false);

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
  scene.anims = { exists: () => true, get: () => ({ duration: 450 }) };
  return scene;
}

function makeSprite(scene, npcId) {
  const listeners = new Set();
  const sprite = {
    npcId, x: 100, y: 100, active: true, destroyed: false, played: [], scene,
    anims: { isPlaying: false, stop() {}, timeScale: 1 },
    body: { setVelocity() {}, velocity: { x: 0, y: 0 } },
    play(k) { sprite.played.push(k); },
    once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
    off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
    complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }
  };
  return sprite;
}

let scene, combat, pc, fighters, dial, events;

/** A world of fighters: { id: { style, hostile, bystander } }. The default is one brawler, N. */
function setup({ npcs = { [N]: {} }, difficulty = 'standard', npcGuard } = {}) {
  scene = makeScene();
  combat = new NPCCombat(scene);
  pc = new PlayerCombat(scene);
  dial = difficulty;
  events = [];
  fighters = {};
  for (const [id, { style = 'brawler', hostile = {}, bystander = false }] of Object.entries(npcs)) {
    fighters[id] = {
      sprite: makeSprite(scene, id), hp: 1000,
      state: { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage: 10, bystander, poiseScale: 1 },
      hostile: { fightStyle: style, ...hostile }
    };
  }
  window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
  window.playerHealth = { damage() {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = {};
  window.npcHostileSystem = {
    getState: (id) => fighters[id]?.state, isNPCKO: (id) => fighters[id].state.isKO, fightDifficulty: () => dial,
    damageNPC: (id, d) => { fighters[id].hp -= d; return true; }
  };
  window.npcBehaviorManager = { getBehavior: (id) => (fighters[id] ? { direction: 'down', isMoving: false, config: { hostile: fighters[id].hostile } } : null) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = {};
  window.npcAreaAttacks = null;
  window.npcCombat = combat;
  window.attackTelegraph = null;
  window.spriteEffects = { flashDamage() {}, flashTint() {} };
  window.soundManager = null;
  window.damageNumbers = { show() {} };
  window.screenEffects = null;
  window.gameScenario = npcGuard ? { combat: { npcGuard } } : {};
  window.eventDispatcher = { emit: (name, data) => events.push([name, data]) };
}

const hit = (kind = 'jab', id = N) => pc.applyDamage({ id, sprite: fighters[id].sprite }, COMBAT_CONFIG.interactionModes[kind].damage, kind);
const jabs = (n, id = N) => { for (let i = 0; i < n; i++) hit('jab', id); };
const raised = (id = N) => combat.eventsFor(id).guardsRaised;
const up = (id = N) => combat.reactiveGuardActive(id);
/** Time passes in frames, each ticking every fighter's guard as the behaviour loop does. */
function run(ms) {
  for (let t = 0; t < ms; t += STEP) {
    scene.tick(Math.min(STEP, ms - t));
    for (const id of Object.keys(fighters)) combat.tickReactiveGuard(id);
  }
}
/** One ordinary swing from wind-up to its end; leaves the fighter open. */
function swing(id = N) {
  const { sprite, state } = fighters[id];
  assert.notEqual(combat.performAttack(id, sprite, state), false, 'the swing starts');
  for (let t = 0; t < 3000 && combat.attackRecord(id)?.phase === 'windup'; t += 10) scene.tick(10);
  sprite.complete(sprite.played.at(-1));
  assert.equal(combat.attackRecord(id), null, 'the swing is over');
  assert.equal(combat.isOpenNow(id), true, 'and it is open');
}
/** Swing, land `n` jabs in the open window, then wait until the window and any combo carry are over. */
function exchange(n, id = N) {
  swing(id);
  jabs(n, id);
  run(G.openCarryMs + 100);
}
/** Put a guard up on an idle fighter with cold hits. */
function coldRaise(id = N, n = G.standard.afterHits) {
  jabs(n, id);
  assert.equal(up(id), true, 'covered up');
}

test('it covers up when the open window ends after enough hits, and not after one too few', () => {
  setup();
  exchange(G.standard.afterHits - 1);
  assert.equal(raised(), 0);
  setup();
  exchange(G.standard.afterHits);
  assert.equal(raised(), 1);
});

test('it never covers up inside its own open window, nor during a combo begun in it', () => {
  setup();
  swing();
  for (let i = 0; i < 4 && combat.isOpenNow(N); i++) { hit('jab'); run(100); assert.equal(raised(), 0); }
  // a combo begun late in the window lands in full past the window's end
  setup();
  swing();
  while (combat.punishWindowFor(N).until - scene.time.now > STEP) run(STEP);
  assert.equal(combat.isOpenNow(N), true);
  const before = fighters[N].hp;
  hit('jab');
  run(300);
  assert.equal(combat.isOpenNow(N), false, 'the window has run out');
  hit('jab'); run(300); hit('cross');
  const full = 2 * COMBAT_CONFIG.interactionModes.jab.damage + COMBAT_CONFIG.interactionModes.cross.damage;
  assert.equal(before - fighters[N].hp, full, 'every punch of the combo in full');
  assert.equal(raised(), 0);
  run(G.openCarryMs);
  assert.equal(raised(), 1, 'then it covers up');
});

test('a fighter nobody hits never covers up', () => {
  setup();
  for (let i = 0; i < 6; i++) { swing(); run(3000); }
  assert.equal(raised(), 0);
  assert.equal(combat.eventsFor(N).counters, 0);
});

test('slugger and cower cover up only with guardReactivity above 0; a bystander never does', () => {
  for (const style of ['slugger', 'cower']) {
    assert.equal(guardsAtAll(resolveFightStyle(style), {}), false, style);
    setup({ npcs: { [N]: { style } } });
    jabs(3);
    exchange(3);
    assert.equal(raised(), 0, `${style} by default`);
    setup({ npcs: { [N]: { style, hostile: { guardReactivity: 0.1 } } } });
    jabs(G.standard.afterHits);
    assert.equal(raised(), 1, `${style} opted in`);
  }
  for (const hostile of [{}, { guardReactivity: 1 }]) {
    setup({ npcs: { [N]: { bystander: true, hostile } } });
    jabs(4);
    run(3000);
    assert.equal(raised(), 0);
    assert.equal(combat.guardRowFor(N), null);
  }
});

test('guardReactivity 0 turns it off, on cold hits and at the window end', () => {
  setup({ npcs: { [N]: { hostile: { guardReactivity: 0 } } } });
  jabs(4);
  exchange(4);
  assert.equal(raised(), 0);
});

test('left alone it drops after holdMs; punched it holds longer; never past holdMaxMs', () => {
  const row = G.standard;
  const tough = { npcs: { [N]: { hostile: { guardBreakAt: 400 } } } }; // so the guard does not break under the punches
  setup(tough);
  coldRaise();
  scene.tick(row.holdMs - 1);
  assert.equal(up(), true);
  scene.tick(1);
  assert.equal(up(), false);

  setup(tough);
  coldRaise();
  scene.tick(row.holdMs - 200);
  hit('jab');
  scene.tick(200 + row.extendMs - 1);
  assert.equal(up(), true, 'one punch adds extendMs');
  scene.tick(1);
  assert.equal(up(), false);

  // Red from the rise: red at once, and the base hold already covers counterRedMinMs; a punch late on adds only extendMs
  setup(tough);
  coldRaise();
  assert.equal(combat.shieldRedAt.get(N), scene.time.now, 'red as it rises');
  assert.ok(row.holdMs >= COMBAT_CONFIG.npc.counterRedMinMs, 'red for long enough to see it');
  scene.tick(row.holdMs - 100);
  hit('jab');
  assert.ok(100 + row.extendMs < COMBAT_CONFIG.npc.counterRedMinMs);
  scene.tick(100 + row.extendMs - 1);
  assert.equal(up(), true);
  scene.tick(1);
  assert.equal(up(), false, 'holdMs + extendMs from the raise: no second red minimum from a late punch');

  setup(tough);
  coldRaise();
  const from = scene.time.now;
  while (scene.time.now - from + 200 < row.holdMaxMs) { scene.tick(200); hit('jab'); assert.equal(up(), true); }
  scene.tick(from + row.holdMaxMs - 1 - scene.time.now);
  hit('jab');
  assert.equal(up(), true);
  scene.tick(1);
  assert.equal(up(), false, 'the cap, however long the punching goes on');
});

/** Tick until the guard is down (at most a second). */
const untilDown = () => { for (let i = 0; i < 100 && combat.reactiveGuardUntil.has(N); i++) run(10); assert.equal(up(), false); };

test('every guard on Normal and Tough ends in a counter, left alone or punched into; Light never does', () => {
  for (const difficulty of ['standard', 'hard']) {
    for (const how of ['window end, left alone', 'cold hit, left alone', 'punched into']) {
      setup({ difficulty });
      if (how === 'cold hit, left alone') coldRaise(); else exchange(2);
      assert.equal(raised(), 1, `${difficulty} ${how}`);
      if (how === 'punched into') hit('jab');
      untilDown();
      assert.equal(combat.counterDueAt.has(N), true, `${difficulty} ${how}`);
      combat.attemptAttack(N, fighters[N].sprite);
      assert.equal(combat.attackRecord(N)?.kind, 'counter', `${difficulty} ${how}`);
    }
  }
  setup({ difficulty: 'story' });
  coldRaise(N, G.light.afterHits);
  hit('jab');
  untilDown();
  assert.equal(combat.counterDueAt.has(N), false, 'Light: no counter, even punched into');
});

test('one jab, jab, cross never breaks a fresh guard', () => {
  for (const [difficulty, row] of [['standard', G.standard], ['hard', G.hard]]) {
    const strain = 2 * cfg.guardStrain.jab + cfg.guardStrain.cross;
    assert.ok(strain < row.breakAtReactive);
    setup({ difficulty });
    exchange(2); // a fresh guard with no strain on it
    assert.equal(up(), true, difficulty);
    hit('jab'); scene.tick(200); hit('jab'); scene.tick(200); hit('cross');
    assert.equal(combat.eventsFor(N).guardBreaks, 0, difficulty);
    assert.equal(combat.strainValue(N), strain);
  }
});

test('a cross in the counter wind-up staggers it', () => {
  setup();
  coldRaise();
  hit('jab');
  run(G.standard.holdMs + 100);
  assert.equal(combat.attemptAttack(N, fighters[N].sprite), true);
  assert.equal(combat.attackRecord(N).kind, 'counter');
  scene.tick(100);
  combat.notePunchThrown(scene.time.now);
  combat.guardIntake(N, 'cross', { pressedAt: scene.time.now });
  assert.equal(combat.isStaggered(N), true);
  assert.equal(combat.attackRecord(N), null, 'the counter is called off');
  assert.equal(combat.eventsFor(N).guardBreaks, 1);
});

test('Light: a cross as the guard drops staggers it; a jab, or a late cross, does not. Normal and Tough owe a counter, so never', () => {
  const dropped = (difficulty = 'story') => {
    setup({ difficulty });
    coldRaise(N, combat.guardRowFor(N).afterHits);
    untilDown();
  };
  dropped();
  scene.tick(G.caughtAfterDropMs - 20);
  hit('cross');
  assert.equal(combat.isStaggered(N), true);
  assert.equal(combat.counterDueAt.has(N), false, 'and no counter follows');
  for (const difficulty of ['standard', 'hard']) {
    dropped(difficulty);
    hit('cross');
    assert.equal(combat.isStaggered(N), false, `${difficulty}: a counter is owed, so a cross on the drop is not its answer`);
  }
  dropped();
  hit('jab');
  assert.equal(combat.isStaggered(N), false, 'a jab');
  dropped();
  scene.tick(G.caughtAfterDropMs + 50);
  hit('cross');
  assert.equal(combat.isStaggered(N), false, 'too late');
});

/** Which swing cycles 0..count-1 covered up, on the real engine. */
function pattern(id, difficulty, count = 12) {
  setup({ npcs: { [id]: {} }, difficulty });
  const row = combat.guardRowFor(id);
  const covered = [];
  for (let cycle = 0; cycle < count; cycle++) {
    const before = raised(id);
    if (cycle === 0) jabs(row.afterHits, id); else exchange(row.afterHits, id);
    covered.push(raised(id) > before);
    run(3000);
  }
  return covered;
}

test('skips: Normal one cycle in three, Story every second, Tough never; never the first, never two running', () => {
  const ids = ['a', 'b', 'guard_7', 'thug', 'n'];
  for (const id of ids) {
    for (const [difficulty, every] of [['standard', 3], ['story', 2], ['hard', 0]]) {
      const covered = pattern(id, difficulty);
      assert.equal(covered[0], true, `${id} ${difficulty}: first cycle`);
      covered.forEach((c, i) => assert.equal(c, !coverUpSkipped(id, i, every), `${id} ${difficulty} cycle ${i}`));
      assert.equal(covered.filter((c) => !c).length, every ? covered.length / every : 0, `${id} ${difficulty}`);
      assert.ok(covered.every((c, i) => c || covered[i - 1] !== false), `${id} ${difficulty}: never two running`);
    }
  }
  assert.equal(G.standard.skipEvery, 3);
  assert.equal(G.light.skipEvery, 2);
  assert.equal(G.hard.skipEvery, 0);
});

test('off, light and full: which row each difficulty gets', () => {
  const cases = [
    ['story', undefined, G.light], ['story', 'full', G.light], ['standard', undefined, G.standard], ['standard', 'full', G.standard],
    ['standard', 'light', G.light], ['hard', 'light', G.light], ['hard', 'full', G.hard], ['story', 'off', null], ['hard', 'off', null]
  ];
  for (const [difficulty, npcGuard, row] of cases) {
    setup({ difficulty, npcGuard });
    assert.equal(combat.guardRowFor(N), row, `${difficulty} ${npcGuard}`);
  }
  setup({ npcGuard: 'off' });
  jabs(4);
  exchange(4);
  assert.equal(raised(), 0);
  setup({ npcGuard: 'light' });
  jabs(G.light.afterHits - 1);
  assert.equal(raised(), 0, 'light needs more hits');
  jabs(1);
  assert.equal(raised(), 1);
  hit('jab');
  run(G.light.holdMs + 100);
  assert.equal(up(), false);
  assert.equal(combat.counterDueAt.has(N), false, 'light owes no counter, even when punched');
});

test('with two attackers only one is covered up at a time', () => {
  setup({ npcs: { a: {}, [N]: {} } });
  coldRaise('a');
  jabs(3, N);
  assert.equal(raised(N), 0, 'cold hits');
  exchange(2, N); // a's guard, left alone, has dropped by the time b's window ends
  assert.equal(raised(N), 1);
  setup({ npcs: { a: {}, [N]: {} } });
  swing(N);
  jabs(2, N);
  // when b's cover-up is due: its window over and the combo carry too
  const due = Math.max(combat.punishWindowFor(N).until, combat.openCarryUntil.get(N));
  run(due - scene.time.now - 200);
  coldRaise('a');
  run(300);
  assert.equal(up('a'), true);
  assert.ok(scene.time.now > due);
  assert.equal(raised(N), 0, 'window end while the other is covered up');
});

/** Nothing of a guard is left: no guard, no counter, no held swing, and another fighter may cover up. */
function assertClear() {
  assert.equal(combat.isGuarding(N), false);
  assert.equal(up(), false);
  assert.equal(combat.coverUpPending(N), false);
  // the behaviour loop's next call: a counter owed from long ago is forgotten there, never thrown
  combat.attemptAttack(N, fighters[N].sprite);
  assert.equal(combat.counterDueAt.has(N), false);
  assert.equal(combat.eventsFor(N).counters, 0);
  assert.equal(combat.anotherGuardUp('m'), false);
  coldRaise('m');
}
const midGuard = () => { setup({ npcs: { [N]: {}, m: {} } }); coldRaise(); hit('jab'); };

test('a knockout mid-guard leaves nothing stuck', () => {
  midGuard();
  fighters[N].state.isKO = true;
  combat.cancelAttack(N, 'ko');
  assert.equal(combat.isGuarding(N), false, 'at once');
  assert.equal(combat.attemptAttack(N, fighters[N].sprite), false);
  run(G.standard.holdMaxMs + cfg.counterWindowMs + 100);
  assert.equal(combat.attemptAttack(N, fighters[N].sprite), false);
  assertClear();
});

test('leaving the room mid-guard leaves nothing stuck, whether it is reset or simply not ticked', () => {
  midGuard();
  combat.resetArrival(N); // a leash return
  assert.equal(combat.reactiveGuardUntil.has(N), false);
  assert.deepEqual(events.filter(([e]) => e === 'npc_guard_dropped').map(([, d]) => d.reason), ['reset']);
  assertClear();

  midGuard();
  combat.cancelAttack(N, 'phase'); // the room goes dormant: no more ticks for a while
  scene.tick(10000);
  assert.equal(combat.attemptAttack(N, fighters[N].sprite), false, 'no stale counter on re-entry (the first wind-up waits)');
  assert.equal(combat.attackRecord(N), null);
  assertClear();
});

test('a fight that ends mid-guard leaves nothing stuck, and the next fight covers up again', () => {
  midGuard();
  fighters[N].state.isHostile = false;
  combat.cancelAttack(N, 'phase');
  combat.clearBeat(N);
  assert.equal(combat.isGuarding(N), false, 'at once');
  assert.equal(combat.attemptAttack(N, fighters[N].sprite), false);
  run(10000);
  assertClear();
  run(10000);
  fighters[N].state.isHostile = true;
  exchange(2);
  assert.equal(raised(), 2);
});

// ---- review round 1 ----------------------------------------------------------

const hits = () => events.filter(([e]) => e === 'npc_guard_hit');

test('a counter is owed from the moment a cover-up rises until the counter starts; never on Story', () => {
  for (const difficulty of ['standard', 'hard']) {
    setup({ difficulty });
    exchange(2);
    assert.equal(combat.counterOwed(N), true, 'from the rise, left alone');
    assert.equal(combat.shieldRedAt.has(N), true, 'so it is red');
    hit('jab');
    assert.equal(combat.counterOwed(N), true, 'punched into');
    run(G[difficulty].holdMs + G[difficulty].extendMs);
    assert.equal(up(), false);
    assert.equal(combat.counterOwed(N), true, 'dropped, not yet thrown');
    combat.attemptAttack(N, fighters[N].sprite);
    assert.equal(combat.attackRecord(N).kind, 'counter');
    assert.equal(combat.attackRecord(N).windupMs, difficulty === 'hard' ? 450 : 570);
    assert.equal(combat.counterOwed(N), false, 'thrown');
  }
  setup({ difficulty: 'story' });
  jabs(G.light.afterHits);
  hit('jab');
  assert.equal(up(), true);
  assert.equal(combat.counterOwed(N), false, 'Story');
  assert.equal(combat.shieldRedAt.has(N), false, 'Story: never red');
});

test('an owed counter is called off by a break, by running, and by time', () => {
  const owed = () => { setup(); coldRaise(); hit('jab'); assert.equal(combat.counterOwed(N), true); };
  owed();
  hit('cross'); hit('cross');
  assert.equal(combat.counterOwed(N), true, 'strain alone never breaks a red guard');
  untilDown();
  combat.attemptAttack(N, fighters[N].sprite);
  assert.equal(combat.attackRecord(N)?.kind, 'counter');
  scene.tick(COMBAT_CONFIG.npc.counterAnswerAfterMs + 10);
  combat.notePunchThrown(scene.time.now);
  combat.guardIntake(N, 'jab', { pressedAt: scene.time.now });
  assert.equal(combat.eventsFor(N).guardBreaks, 1, 'the answer to the "!" breaks it');
  assert.equal(combat.counterOwed(N), false, 'broken');
  owed();
  window.npcBehaviorManager = { getBehavior: () => ({ isMoving: true, config: { hostile: {} } }) };
  assert.equal(combat.counterOwed(N), false, 'running');
  owed();
  scene.tick(G.standard.holdMaxMs + cfg.counterWindowMs);
  assert.equal(combat.counterOwed(N), false, 'out of reach too long');
});

test('a punch pressed before the shield rose (a queued one) never holds the guard, and the counter follows as for any guard', () => {
  setup();
  exchange(2);
  const raisedAt = combat.guardRaisedAt.get(N);
  combat.notePress(raisedAt - 100);
  combat.guardIntake(N, 'jab', { pressedAt: raisedAt - 100 });
  assert.equal(combat.counterOwed(N), true);
  assert.equal(combat.isGuardHeld(N), false, 'pressed before red: not held, so the "!" can still be answered');
  untilDown();
  assert.equal(combat.counterDueAt.has(N), true);
});

test('a guarded fighter with no guardBreakAt breaks to jab, jab, cross on every difficulty unless its cover-up is red; its own setting still wins', () => {
  for (const difficulty of ['story', 'standard', 'hard']) {
    // Its own guard alone (no cover-up): the style's break point on every difficulty
    setup({ difficulty, npcs: { [N]: { style: 'guarded', hostile: { guardReactivity: 0 } } } });
    hit('jab'); scene.tick(200); hit('jab'); scene.tick(200); hit('cross');
    assert.equal(combat.eventsFor(N).guardBreaks, 1, `${difficulty}, own guard`);
    // With its cover-up: the second jab raises it; red on Normal and Tough, so only the answer breaks it
    setup({ difficulty, npcs: { [N]: { style: 'guarded' } } });
    hit('jab'); scene.tick(200); hit('jab'); scene.tick(200); hit('cross');
    assert.equal(combat.eventsFor(N).guardBreaks, difficulty === 'story' ? 1 : 0, `${difficulty}, with its cover-up`);
  }
  setup({ npcs: { [N]: { style: 'guarded', hostile: { guardBreakAt: 70 } } } });
  hit('jab'); scene.tick(200); hit('jab'); scene.tick(200); hit('cross');
  assert.equal(combat.eventsFor(N).guardBreaks, 0);
});

test('the punch that breaks a guard is not also a guard hit (Light, where strain breaks one)', () => {
  setup({ difficulty: 'story', npcs: { [N]: { hostile: { guardBreakAt: 30 } } } });
  coldRaise(N, G.light.afterHits);
  hit('jab');
  assert.equal(hits().length, 2, 'the raising punch and one into it');
  hit('jab');
  assert.equal(combat.eventsFor(N).guardBreaks, 1);
  assert.equal(hits().length, 2);
});

test('a knocked-out or calmed fighter no longer stops the group covering up', () => {
  for (const out of [{ isKO: true }, { isHostile: false }]) {
    setup({ npcs: { a: {}, [N]: {} } });
    coldRaise('a');
    Object.assign(fighters.a.state, out);
    jabs(G.standard.afterHits);
    assert.equal(raised(N), 1, JSON.stringify(out));
  }
});

test('a fighter waiting for an attack token gets past a skip cycle', () => {
  setup();
  combat.needsToken = () => true;
  combat.tokenFree = () => false;
  const row = G.standard;
  const skipCycle = [0, 1, 2, 3].find((c) => coverUpSkipped(N, c, row.skipEvery));
  combat.swingCycle.set(N, skipCycle);
  jabs(row.afterHits);
  assert.equal(raised(), 0, 'skipped');
  scene.tick(row.cycleMaxMs);
  jabs(row.afterHits);
  assert.equal(raised(), 1);
});

test('a window-end cover-up noticed late is dropped, not made on arrival', () => {
  setup();
  swing();
  jabs(2);
  scene.tick(5000); // out of reach: nothing ticks
  combat.tickReactiveGuard(N);
  assert.equal(raised(), 0);
});

test('a guard noticed late is stamped when it dropped, so there is no fresh caught window', () => {
  setup();
  exchange(2);
  scene.tick(3000);
  combat.tickReactiveGuard(N);
  hit('cross');
  assert.equal(combat.isStaggered(N), false);
});

test('the guard row follows the dial the fighter was set up with, not a toggle mid-fight', () => {
  setup();
  fighters[N].state.guardDial = 'story';
  assert.equal(combat.guardRowFor(N), G.light);
  fighters[N].state.guardDial = 'hard';
  dial = 'story';
  assert.equal(combat.guardRowFor(N), G.hard);
});

test('Tough lets less through the guard than Normal and holds it at least as long', () => {
  assert.equal(G.hard.guardDamageScale, 0.10);
  assert.ok(G.hard.guardDamageScale < G.standard.guardDamageScale);
  for (const k of ['holdMs', 'extendMs', 'holdMaxMs']) assert.ok(G.hard[k] >= G.standard[k], k);
});

// ---- review round 2 ----------------------------------------------------------

/** One ask to cover up, with no earlier guard or cooldown in the way. null when this cycle has already been decided. */
function askCover(row) {
  combat.reactiveGuardUntil.delete(N);
  combat.reactiveGuardCooldownUntil.delete(N);
  const before = combat.coverCycle.get(N);
  const covered = combat.raiseCoverUp(N, scene.time.now, row, 0);
  return combat.coverCycle.get(N) === before ? null : covered;
}

test('a waiter is never passed over twice running on Normal, through waits of any length and swings', () => {
  setup();
  let waiting = true;
  combat.needsToken = () => waiting;
  combat.tokenFree = () => !waiting;
  const row = G.standard;
  const decided = [];
  let cycle = 0;
  for (let i = 0; i < 90; i++) {
    waiting = i % 5 !== 4;
    if (waiting) scene.tick(row.cycleMaxMs * [1, 3, 2, 1][i % 4]); // some waits cover several periods
    else combat.swingCycle.set(N, ++cycle);                        // it got its turn and swung
    const covered = askCover(row);
    if (covered !== null) decided.push(covered);
  }
  assert.ok(decided.length >= 30, `${decided.length} cycles`);
  assert.ok(decided.includes(false), 'the pattern still skips');
  decided.forEach((c, i) => assert.ok(c || decided[i - 1] !== false, `cycle ${i}: skipped twice running`));
});

test("a lone fighter's skip pattern follows its real swing cycle, cycles it never asked in included", () => {
  for (const [difficulty, row] of [['standard', G.standard], ['story', G.light], ['hard', G.hard]]) {
    setup({ difficulty });
    let cycle = 0;
    for (let i = 0; i < 40; i++) {
      cycle += [1, 1, 3, 2, 1, 5][i % 6];
      combat.swingCycle.set(N, cycle);
      scene.tick(row.cycleMaxMs * 3);
      assert.equal(askCover(row), !coverUpSkipped(N, cycle, row.skipEvery), `${difficulty} cycle ${cycle}`);
      scene.tick(row.cycleMaxMs * 3);
      assert.equal(askCover(row), null, `${difficulty} cycle ${cycle}: once per cycle`);
    }
  }
});
