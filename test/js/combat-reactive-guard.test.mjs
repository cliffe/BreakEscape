// Slice 3 of the combat rework: reactive guard, counter-jab and guard strain. Real NPCCombat, PlayerCombat and
// fight-styles through the data-URL helper; the scene is a manual clock.
// Run with: bin/test-js test/js/combat-reactive-guard.test.mjs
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
const fs = await import(engineModuleUrl('systems/fight-styles.js'));
const cfg = COMBAT_CONFIG.npc;
// What gets through a covered-up guard on Normal
const through = (damage) => Math.round(damage * COMBAT_CONFIG.npcGuard.standard.guardDamageScale);
// Strain breaks a guard only on the Light row (never red); it covers up on the afterHits-th cold jab, which is absorbed
const LIGHT = COMBAT_CONFIG.npcGuard.light;
const throughLight = (damage) => Math.round(damage * LIGHT.guardDamageScale);
const raiseLight = () => { for (let i = 0; i < LIGHT.afterHits; i++) hit('jab'); assert.equal(combat.reactiveGuardActive('n'), true, 'covered up'); };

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

function makeSprite(scene) {
  const listeners = new Set();
  const sprite = {
    npcId: 'n', x: 100, y: 100, active: true, destroyed: false, played: [], scene,
    anims: { isPlaying: false, stop() {}, timeScale: 1 },
    play(k) { sprite.played.push(k); },
    once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
    off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
    complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }
  };
  return sprite;
}

let moving = false;
let scene, combat, pc, sprite, state, dmg, hostileCfg, hp, pushes, tints, numbers;
function setup({ style = 'brawler', hostile = {}, bystander = false, reactivityScale = 1, dial = 'standard', npcGuard } = {}) {
  moving = false;
  scene = makeScene();
  combat = new NPCCombat(scene);
  pc = new PlayerCombat(scene);
  sprite = makeSprite(scene);
  dmg = []; pushes = []; tints = []; numbers = [];
  hp = 1000;
  state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage: 10, bystander, poiseScale: 1, reactivityScale };
  hostileCfg = { fightStyle: style, guardReactivity: 1, ...hostile };
  window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
  window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = {};
  window.npcHostileSystem = { getState: () => state, isNPCKO: () => hp <= 0, fightDifficulty: () => dial, damageNPC: (id, d) => { hp -= d; } };
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', isMoving: moving, config: { hostile: hostileCfg } }) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = {};
  window.npcAreaAttacks = null;
  window.npcCombat = combat;
  window.attackTelegraph = null;
  window.spriteEffects = { flashDamage: () => tints.push('dmg'), flashTint: (s, c) => tints.push(c) };
  window.soundManager = null;
  window.damageNumbers = { show: (x, y, d, type) => numbers.push([d, type]) };
  window.screenEffects = null;
  window.gameScenario = npcGuard ? { combat: { npcGuard } } : {};
  sprite.body = { setVelocity: (x, y) => pushes.push([x, y]), velocity: { x: 0, y: 0 } };
}
// a push sets a velocity and later resets it to 0: count only the non-zero ones
const pushCount = () => pushes.filter((p) => p[0] || p[1]).length;
const hit = (kind, damage) => pc.applyDamage({ id: 'n', sprite }, damage ?? (kind === 'cross' ? 25 : 10), kind);

test('pure: shouldReactGuard needs the hits in the window, the roll and no cooldown', () => {
  const base = { afterHits: 2, windowMs: 1200, reactivity: 0.5, cooldownUntil: 0, rng: 0.2 };
  assert.equal(fs.shouldReactGuard({ ...base, hits: [1000], now: 1000 }), 'wait');
  assert.equal(fs.shouldReactGuard({ ...base, hits: [0, 1300], now: 1300 }), 'wait', 'the first hit left the window');
  assert.equal(fs.shouldReactGuard({ ...base, hits: [500, 1000], now: 1000 }), 'raise');
  assert.equal(fs.shouldReactGuard({ ...base, rng: 0.7, hits: [500, 1000], now: 1000 }), 'miss');
  assert.equal(fs.shouldReactGuard({ ...base, cooldownUntil: 2000, hits: [500, 1000], now: 1000 }), 'wait');
  assert.equal(fs.shouldReactGuard({ ...base, reactivity: 0, hits: [500, 1000], now: 1000 }), 'wait');
});

test('pure: the seeded roll repeats, spreads, and resolveGuardReactivity reads the NPC, style and dial', () => {
  assert.equal(fs.seededUnit('a', 1), fs.seededUnit('a', 1));
  const rolls = Array.from({ length: 200 }, (_, i) => fs.seededUnit('npc', i));
  const below = rolls.filter((r) => r < 0.5).length;
  assert.ok(below > 70 && below < 130, `about half under 0.5, got ${below}`);
  const brawler = fs.resolveFightStyle('brawler');
  assert.equal(fs.resolveGuardReactivity(brawler, {}, 1), 0.5);
  assert.equal(fs.resolveGuardReactivity(brawler, { guardReactivity: 0.8 }, 1), 0.8);
  assert.equal(fs.resolveGuardReactivity(brawler, {}, 0), 0, 'Story');
  assert.equal(fs.resolveGuardReactivity(brawler, {}, 1.3), 0.65, 'Hard');
  assert.equal(fs.resolveGuardReactivity(fs.resolveFightStyle('slugger'), {}, 1), 0);
  assert.equal(fs.resolveGuardReactivity(fs.resolveFightStyle('guarded'), {}, 1.3), 1, 'capped at 1');
  assert.equal(fs.resolveGuardBreakAt(brawler, {}, cfg, false), 30);
  assert.equal(fs.resolveGuardBreakAt(fs.resolveFightStyle('guarded'), {}, cfg, true), 50);
  assert.equal(fs.resolveGuardBreakAt(brawler, { guardBreakAt: 80 }, cfg, false), 80);
});

test('brawler, two jabs in 1200 ms: the second is absorbed and not pushed, the third takes the row guard share', () => {
  setup();
  hit('jab');
  assert.equal(hp, 990, 'the first jab is a normal hit');
  scene.tick(60); // the hit-stop ends and the push starts
  assert.equal(pushCount(), 1, 'and it pushes');
  scene.tick(240);
  hit('jab');
  assert.equal(combat.reactiveGuardActive('n'), true, 'the second hit raised the guard');
  assert.ok(through(10) < 10);
  assert.equal(hp, 990 - through(10), 'absorbed: guardDamageScale of 10, rounded');
  assert.equal(pushCount(), 1, 'no new push');
  assert.equal(sprite.played.filter((k) => k.includes('hit')).length <= 1, true, 'no hit animation for the absorbed hit');
  scene.tick(300);
  hit('jab');
  assert.equal(hp, 990 - 2 * through(10), 'the third also takes the guard share');
  assert.equal(pushCount(), 1);
  assert.equal(combat.isGuarding('n'), true);
  assert.deepEqual(combat.eventsFor('n').guardsRaised, 1);
});

test('hits more than 1200 ms apart never raise a guard', () => {
  setup();
  hit('jab'); scene.tick(1300); hit('jab'); scene.tick(1300); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 0);
});

test('a per-NPC guardReactivity of 0, the Story scale, a slugger and a bystander never raise a guard', () => {
  setup({ hostile: { guardReactivity: 0 } });
  hit('jab'); hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 0);
  setup({ npcGuard: 'off' });
  hit('jab'); hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 0, 'combat.npcGuard off');
  setup({ style: 'slugger', hostile: { guardReactivity: undefined } });
  hit('jab'); hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 0, 'slugger default 0');
  setup({ bystander: true });
  hit('jab'); hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 0, 'bystander');
  assert.equal(combat.eventsFor('n').guardedHits, 0);
});

test('there is no roll: any guardReactivity above 0 covers up on the second cold hit', () => {
  setup({ hostile: { guardReactivity: 0.01 } });
  hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 1);
  assert.equal((combat.hitHistory.get('n') || []).length, 0, 'the raise clears the history');
});

test('the guard comes at most once per swing cycle, however long the wait', () => {
  const row = COMBAT_CONFIG.npcGuard.standard;
  setup();
  hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 1);
  scene.tick(row.holdMs + 800); // the guard has dropped
  assert.equal(combat.reactiveGuardActive('n'), false);
  hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 1, 'same swing cycle');
  scene.tick(10000);
  hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 1, 'waiting alone starts no new cycle');
  // an ordinary swing starts one: take the first cycle the skip pattern does not pass over
  let cycle = 1;
  while (fs.coverUpSkipped('n', cycle, row.skipEvery)) cycle++;
  for (let i = 0; i < cycle; i++) { combat.performAttack('n', sprite, state); combat.cancelAttack('n', 'phase'); }
  scene.tick(2000);
  hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 2);
});

test('the guard drops after 700 ms, or once the player stops punching, or when the NPC attacks', () => {
  const row = COMBAT_CONFIG.npcGuard.standard;
  setup();
  hit('jab'); hit('jab');
  assert.equal(combat.reactiveGuardActive('n'), true);
  scene.tick(row.holdMs - 50);
  assert.equal(combat.reactiveGuardActive('n'), true, 'left alone it stays up for its base hold');
  scene.tick(60);
  assert.equal(combat.reactiveGuardActive('n'), false, 'and drops at holdMs');
  setup();
  hit('jab'); hit('jab'); scene.tick(100); hit('jab');
  scene.tick(cfg.reactiveGuardIdleMs + 10);
  assert.equal(combat.reactiveGuardActive('n'), false, 'punched into, it drops the idle limit after the last punch');
  setup();
  hit('jab'); hit('jab');
  for (let i = 0; i < 10; i++) { scene.tick(250); hit('jab', 0); pc.applyDamage({ id: 'n', sprite }, 0, 'jab'); }
  assert.ok(2500 > row.holdMaxMs);
  assert.equal(combat.reactiveGuardActive('n'), false, 'the holdMaxMs cap ends it however long the player punches');
  assert.equal(combat.eventsFor('n').guardBreaks, 0, 'the cap, not strain: a red guard never breaks under strain');
  setup();
  hit('jab'); hit('jab');
  combat.performAttack('n', sprite, state);
  assert.equal(combat.reactiveGuardActive('n'), false, 'its own attack drops it');
  combat.cancelAttack('n', 'phase');
  assert.equal(combat.counterDueAt.has('n'), false, 'and owes no counter');
});

test('a hit landed during its swing counts toward the two quick hits, though the guard rises only while it is idle', () => {
  setup();
  combat.npcAttacking.add('n');
  hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 0, 'attacking: no guard');
  combat.npcAttacking.delete('n');
  scene.tick(300);
  hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 1, 'the idle hit is the second inside 1200 ms');
});

test('a raised guard holds the ordinary swing back, so it ends in the counter-jab', () => {
  setup();
  hit('jab'); hit('jab'); hit('jab'); // the third punches into the guard: a counter is owed
  assert.equal(combat.reactiveGuardActive('n'), true);
  assert.equal(combat.canAttack('n'), false, 'rested and in reach, but the guard is up');
  assert.equal(combat.canAttack('n', { counter: true }), true, 'the counter is not held');
  scene.tick(800);
  assert.equal(combat.reactiveGuardActive('n'), false);
  assert.equal(combat.attemptAttack('n', sprite), true);
  assert.equal(combat.attackRecord('n').kind, 'counter');
});

test('after the guard drops the NPC counter-jabs: a wind-up long enough to answer, jab animation, its counterDamageScale of its damage, skipping the rest', () => {
  setup();
  state.attackDamage = 10;
  hit('jab'); hit('jab'); hit('jab'); // the third punches into the guard: a counter is owed
  combat.restUntil.set('n', scene.time.now + 5000); // a long rest: a counter ignores it
  scene.tick(800);
  assert.equal(combat.attemptAttack('n', sprite), true, 'the counter starts');
  const rec = combat.attackRecord('n');
  assert.equal(rec.kind, 'counter');
  assert.equal(rec.phase, 'windup');
  assert.ok(rec.windupMs >= COMBAT_CONFIG.npcGuard.standard.counterWindupMs);
  scene.tick(rec.windupMs - 1);
  assert.equal(combat.attackRecord('n').phase, 'windup');
  scene.tick(2);
  assert.equal(combat.attackRecord('n').phase, 'swing', 'the swing starts when the wind-up ends');
  assert.ok(sprite.played.includes('npc-n-jab-down'), 'the jab animation');
  sprite.complete('npc-n-jab-down');
  assert.deepEqual(dmg, [Math.round(10 * COMBAT_CONFIG.npcGuard.standard.counterDamageScale)], 'the row\'s counterDamageScale x 10');
  assert.equal(combat.outcomesFor('n').landed, 1);
  assert.equal(combat.eventsFor('n').counters, 1);
  // the counter does not repeat
  assert.equal(combat.counterDueAt.has('n'), false);
});

test('a counter-jab owed but not started within the window is forgotten', () => {
  setup();
  hit('jab'); hit('jab'); hit('jab'); // the third punches into the guard: a counter is owed
  scene.tick(800);
  combat.tickReactiveGuard('n');
  assert.equal(combat.counterDueAt.has('n'), true);
  scene.tick(cfg.counterWindowMs + 100);
  combat.restUntil.set('n', scene.time.now + 5000);
  assert.equal(combat.attemptAttack('n', sprite), false);
  assert.equal(combat.counterDueAt.has('n'), false);
});

test('the absorbed hit is not pushed, and the counter-jab then lands (player in range at 32 px)', () => {
  setup();
  window.player.x = 132; // 32 px from the NPC at 100, range 40
  hit('jab'); scene.tick(60); hit('jab'); scene.tick(60); hit('jab'); scene.tick(60); // the third punches into the guard
  assert.equal(pushCount(), 1, 'only the first hit pushed');
  scene.tick(800);
  assert.equal(combat.attemptAttack('n', sprite), true);
  scene.tick(combat.attackRecord('n').windupMs);
  sprite.complete('npc-n-jab-down');
  assert.equal(combat.outcomesFor('n').landed, 1);
  assert.equal(combat.outcomesFor('n').missedRange, 0);
});

test('a blocked counter-jab lets 20% of its damage through', () => {
  setup();
  hit('jab'); hit('jab'); hit('jab'); // the third punches into the guard: a counter is owed
  scene.tick(800);
  combat.attemptAttack('n', sprite);
  window.playerCombat = { isBlocking: true, showBlockedHit() {} };
  scene.tick(combat.attackRecord('n').windupMs);
  sprite.complete('npc-n-jab-down');
  assert.deepEqual(dmg, [Math.max(1, Math.round(Math.round(10 * COMBAT_CONFIG.npcGuard.standard.counterDamageScale) * COMBAT_CONFIG.block.damageScale))]);
  assert.equal(combat.outcomesFor('n').blocked, 1);
});

test('no reactive guard while a ring winds up', () => {
  setup();
  window.npcAreaAttacks = { isWindingUp: () => true };
  hit('jab'); hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 0);
});

test('guard strain (Light): the absorbed trigger jab (10) plus a cross (40) 500 ms later breaks a reactive guard at 30', () => {
  setup({ npcGuard: 'light', hostile: { guardBreakAt: 30 } }); // a fighter's own break point (the npcGuard rows use 30, 70 and 80)
  raiseLight(); // the trigger jab adds 10
  assert.equal(combat.strainValue('n'), 10);
  scene.tick(500);
  const before = hp;
  hit('cross');
  assert.equal(combat.eventsFor('n').guardBreaks, 1);
  assert.equal(combat.strainValue('n'), 0, 'strain resets');
  assert.equal(combat.isStaggered('n'), true);
  assert.equal(combat.reactiveGuardActive('n'), false);
  assert.equal(combat.isGuarding('n'), false);
  assert.ok(throughLight(25) < 25);
  assert.equal(before - hp, throughLight(25), 'the break punch itself is guarded: guardDamageScale of 25, rounded');
  assert.deepEqual(tints.slice(-1), [0x9a9a9a], 'a grey flash');
  assert.equal(numbers.slice(-1)[0][1], 'blocked');
});

test('Light: a cross alone breaks a reactive guard; two jabs alone do not, and the next punch does double damage. Normal: red, no break', () => {
  setup({ npcGuard: 'light', hostile: { guardBreakAt: 30 } });
  raiseLight(); scene.tick(100); hit('jab'); // 10 + 10 = 20 of 30 on the guard
  assert.equal(combat.eventsFor('n').guardBreaks, 0);
  assert.equal(combat.strainValue('n'), 30 - 10, 'trigger jab, plus one into the guard: 20');
  setup({ hostile: { guardBreakAt: 30 } });
  hit('jab'); hit('jab'); scene.tick(100); hit('cross'); // 50 >= 30, but red on Normal
  assert.equal(combat.eventsFor('n').guardBreaks, 0, 'Normal: strain never breaks a red guard');
  assert.equal(combat.shieldRedAt.has('n'), true);
  setup({ npcGuard: 'light', hostile: { guardBreakAt: 30 } });
  raiseLight(); // 10
  scene.tick(100);
  hit('cross'); // 50 >= 30
  assert.equal(combat.eventsFor('n').guardBreaks, 1);
  const before = hp;
  scene.tick(100);
  hit('jab');
  assert.equal(before - hp, 20, 'double damage on the next punch (staggered: full)');
  scene.tick(100);
  const b2 = hp;
  hit('jab');
  assert.equal(b2 - hp, 10, 'only the next one');
});

test('a guard break (Light) starts an 800 ms stagger that is not extended', () => {
  setup({ npcGuard: 'light', hostile: { guardBreakAt: 30 } });
  raiseLight();
  combat.guardIntake('n', 'cross');
  assert.equal(combat.isStaggered('n'), true);
  const until = combat.staggeredUntil.get('n');
  assert.equal(until, scene.time.now + cfg.guardBreakStaggerMs);
  scene.tick(400);
  combat.breakGuard('n');
  assert.equal(combat.staggeredUntil.get('n'), until, 'not extended');
  scene.tick(500);
  assert.equal(combat.isStaggered('n'), false);
});

test('strain is held across a gap in the guard and drains only after guardStrainHoldMs', () => {
  setup({ style: 'guarded', hostile: { guardReactivity: 0 } });
  combat.npcOpenUntil.set('n', 0);
  hit('cross'); // own guard up: 40 of 50
  assert.equal(combat.strainValue('n'), 40);
  scene.tick(3000); // a whole guarded cycle later
  assert.equal(combat.strainValue('n'), 40, 'held');
  scene.tick(1000);
  assert.equal(combat.strainValue('n'), 40, 'exactly at the hold limit');
  scene.tick(2000);
  assert.equal(combat.strainValue('n'), 20, 'then 10 per second');
  scene.tick(5000);
  assert.equal(combat.strainValue('n'), 0);
});

// The punch sequence the player can throw, built from nextComboStep and 500 ms landings (the plan's table)
function comboKinds(n) {
  const kinds = []; let last = -1;
  for (let i = 0; i < n; i++) { last = fs.nextComboStep(last, 0); kinds.push(fs.PUNCH_COMBO[last]); }
  return kinds;
}

test('guarded style (600 ms guard): a cross alone is 40; an early jab plus the cross reaches 50 and breaks; slack of about 100 ms', () => {
  assert.deepEqual(comboKinds(3), ['jab', 'jab', 'cross']);
  setup({ style: 'guarded', hostile: { guardReactivity: 0 } });
  hit('cross');
  assert.equal(combat.strainValue('n'), 40);
  assert.equal(combat.eventsFor('n').guardBreaks, 0);
  setup({ style: 'guarded', hostile: { guardReactivity: 0 } });
  scene.tick(50);
  hit('jab'); // lands at 50 ms into the 600 ms window
  scene.tick(500);
  hit('cross'); // 500 ms later, at 550 ms
  assert.equal(combat.eventsFor('n').guardBreaks, 1, '10 + 40 = 50 breaks it');
});

test('guarded style: a cross in one window plus a later landing in the next breaks it inside the 4000 ms hold', () => {
  setup({ style: 'guarded', hostile: { guardReactivity: 0 } });
  hit('cross');
  scene.tick(2800); // the next guard window of a 3 s cycle
  assert.equal(combat.strainValue('n'), 40);
  hit('jab');
  assert.equal(combat.eventsFor('n').guardBreaks, 1);
});

test('arena_guarded (800 ms guard) breaks in one window with a jab at the start and the cross 500 ms later, 300 ms of slack', () => {
  setup({ style: 'guarded', hostile: { guardReactivity: 0 } });
  scene.tick(250);
  hit('jab');
  scene.tick(500);
  hit('cross');
  assert.equal(combat.eventsFor('n').guardBreaks, 1);
});

test('Dagon stands (guardBreakAt 60): one window of 50 does not break; a second window with a cross does', () => {
  setup({ style: 'guarded', hostile: { guardReactivity: 0, guardBreakAt: 60 } });
  hit('jab'); scene.tick(500); hit('cross');
  assert.equal(combat.eventsFor('n').guardBreaks, 0);
  assert.equal(combat.strainValue('n'), 50);
  scene.tick(2400);
  hit('cross');
  assert.equal(combat.eventsFor('n').guardBreaks, 1);
});

test('the guarded style keeps its own 0.2 scale and a reactive raise on it only extends the guard', () => {
  setup({ style: 'guarded' });
  hit('cross', 25);
  assert.equal(hp, 1000 - 5, '20% of 25');
  hit('cross', 25);
  assert.equal(combat.eventsFor('n').guardsRaised, 1);
  assert.equal(hp, 1000 - 10);
});

test('a guard break cancels the pending attack of a counter in flight', () => {
  setup();
  combat.performAttack('n', sprite, state, { kind: 'counter' });
  combat.breakGuard('n');
  assert.equal(combat.attackRecord('n'), null);
  assert.equal(combat.outcomesFor('n').cancelledByGuardBreak, 1);
});

test('hostile.guardReactivity and guardBreakAt are read from the behaviour config (parseHostileConfig)', async () => {
  const hc = await import(engineModuleUrl('systems/hostile-config.js'));
  const out = hc.parseHostileConfig({ hostile: { guardReactivity: 0.3, guardBreakAt: 70 } }, { combatConfig: COMBAT_CONFIG, resolveChaseRange: () => 400 });
  assert.equal(out.guardReactivity, 0.3);
  assert.equal(out.guardBreakAt, 70);
  const none = hc.parseHostileConfig({}, { combatConfig: COMBAT_CONFIG, resolveChaseRange: () => 400 });
  assert.equal(none.guardReactivity, undefined);
});

test('a counter-jab is armoured once it starts: jabs and poise do not cancel its wind-up, they still deal damage', () => {
  setup({ hostile: { poise: 1 } });
  combat.performAttack('n', sprite, state, { kind: 'counter' });
  assert.equal(combat.attackRecord('n').kind, 'counter');
  assert.equal(combat.attackRecord('n').phase, 'windup');
  assert.equal(combat.isArmoured('n'), true);
  scene.tick(100);
  const before = hp;
  hit('jab', 10);
  hit('jab', 10);
  assert.equal(hp, before - 20, 'the hits deal their damage');
  assert.equal(combat.attackRecord('n')?.kind, 'counter', 'the counter is not cancelled by a hit or by poise');
  assert.equal(combat.outcomesFor('n').cancelledByHit, 0);
  assert.equal(combat.outcomesFor('n').cancelledByPoise, 0);
  assert.equal(pushCount(), 0, 'no push');
  scene.tick(combat.attackRecord('n').windupMs - 100);
  assert.ok(['swing', 'landed'].includes(combat.attackRecord('n')?.phase) || combat.attackRecord('n') === null, 'it went on to swing');
  assert.ok(combat.outcomesFor('n').cancelledByHit === 0);
});

test('an ordinary swing is not armoured for a brawler (so the counter is the only armoured one)', () => {
  setup();
  combat.performAttack('n', sprite, state, {});
  assert.equal(combat.isArmoured('n'), false);
});

test('M1: a counter owed while the player was out of range for 5 s is forgotten, not thrown on re-engagement', () => {
  setup();
  hit('jab'); hit('jab'); hit('jab'); // the third punches into the guard: a counter is owed
  combat.restUntil.set('n', scene.time.now + 20000);
  scene.tick(5000); // the player stepped away; nothing called attemptAttack
  assert.equal(combat.attemptAttack('n', sprite), false);
  assert.equal(combat.counterDueAt.has('n'), false, 'the stale counter is gone');
  assert.ok(!combat.attackRecord('n'));
  // a counter owed from the real drop time, not from when it was noticed
  setup();
  hit('jab'); hit('jab'); hit('jab'); // the third punches into the guard: a counter is owed
  const rec = scene.time.now;
  scene.tick(5000);
  combat.tickReactiveGuard('n');
  assert.ok(combat.counterDueAt.get('n') <= rec + cfg.reactiveGuardMs, 'due at the drop, not at 5000 ms');
});

test('m2: a guarded style hit twice in its own open recovery window raises no reactive guard', () => {
  setup({ style: 'guarded' });
  combat.npcOpenUntil.set('n', scene.time.now + 1000);
  hit('cross', 25); scene.tick(100); hit('jab'); scene.tick(100); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 0);
  assert.equal(combat.reactiveGuardActive('n'), false);
  assert.equal(hp, 1000 - 25 - 10 - 10, 'every hit lands in full while it is open');
  // outside the window the same hits still raise it
  setup({ style: 'guarded' });
  combat.npcOpenUntil.set('n', 0);
  hit('jab'); hit('jab');
  assert.equal(combat.eventsFor('n').guardsRaised, 1);
});

test('m3: the reactive guard drops for good when the NPC starts walking, with no counter owed', () => {
  setup();
  hit('jab'); hit('jab');
  assert.equal(combat.reactiveGuardActive('n'), true);
  moving = true;
  assert.equal(combat.reactiveGuardActive('n'), false);
  assert.equal(combat.isGuarding('n'), false);
  moving = false;
  assert.equal(combat.reactiveGuardActive('n'), false, 'it does not come back when the walk ends');
  combat.tickReactiveGuard('n');
  assert.equal(combat.counterDueAt.has('n'), false);
});

test('S3 R2 m1: tickReactiveGuard reads isMoving first, so a guard dropped by walking owes no counter', () => {
  setup();
  hit('jab'); hit('jab');
  assert.equal(combat.reactiveGuardUntil.has('n'), true, 'the guard is up');
  scene.tick(800);
  moving = true;
  combat.tickReactiveGuard('n');
  assert.equal(combat.counterDueAt.has('n'), false, 'no counter owed to a walker');
  assert.equal(combat.reactiveGuardUntil.has('n'), false, 'the record is dropped');
});

test('S3 R2 m2: tryRaiseReactive ignores a walking NPC and burns no guard cooldown, though the hits still count', () => {
  setup();
  moving = true;
  hit('jab'); hit('jab');
  assert.equal(combat.reactiveGuardUntil.has('n'), false, 'no guard rises while walking');
  assert.equal(combat.reactiveGuardCooldownUntil.has('n'), false, 'no cooldown burned');
  assert.equal((combat.hitHistory.get('n') || []).length, 2, 'the hits counted');
  moving = false;
  hit('jab');
  assert.equal(combat.reactiveGuardUntil.has('n'), true, 'once it stops, the next hit raises the guard');
});

test('a revolver round (info.exact) goes through a guard untouched and spends no guard-break double', () => {
  setup({ style: 'guarded' });
  pc.applyDamage({ id: 'n', sprite }, 20, 'cross', { exact: true });
  assert.equal(hp, 1000 - 20, 'the guarded 0.2 scale does not apply');
  setup({ npcGuard: 'light', hostile: { guardBreakAt: 30 } });
  raiseLight(); scene.tick(100); hit('cross');                     // breaks the guard: the next punch is doubled
  assert.equal(combat.eventsFor('n').guardBreaks, 1);
  scene.tick(100);
  let before = hp;
  pc.applyDamage({ id: 'n', sprite }, 20, 'cross', { exact: true });
  assert.equal(before - hp, 20, 'the round is not doubled');
  scene.tick(100);
  before = hp;
  hit('jab');
  assert.equal(before - hp, 20, 'the double is still there for the next punch');
});
