// Slice 4 of the combat rework: parry window, miss lockout, riposte, guard strain. Pure rules from parry.js, then the real
// NPCCombat and PlayerCombat on a manual clock.
// Run with: bin/test-js test/js/combat-parry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

if (!process.env.PARRY_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js'));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js'));
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));
const P = await import(engineModuleUrl('systems/parry.js'));
const B = COMBAT_CONFIG.block;

test('pure: windows by source and dial, and the edges are inclusive at the window and never after the landing', () => {
  assert.equal(P.parryWindowFor('key', B, 1), 350);
  assert.equal(P.parryWindowFor('mouse', B, 1), 350);
  assert.equal(P.parryWindowFor('touch', B, 1), 450);
  assert.equal(P.parryWindowFor('key', B, 1.5), 525);
  assert.equal(P.parryWindowFor('touch', B, 1.5), 675);
  assert.equal(P.parryWindowFor('key', B, 0.85), 298);
  assert.equal(P.inParryWindow(650, 1000, 350), true, 'exactly 350 ms before');
  assert.equal(P.inParryWindow(649, 1000, 350), false, '351 ms before');
  assert.equal(P.inParryWindow(1000, 1000, 350), true);
  assert.equal(P.inParryWindow(1001, 1000, 350), false, 'after the landing');
  assert.equal(P.inParryWindow(550, 1000, 450), true);
  assert.equal(P.inParryWindow(549, 1000, 450), false);
});

test('pure: press classes, escalation and the 4 s reset', () => {
  const pend = { recId: 1, toLandMs: 600 };
  const base = { now: 5000, lastPressAt: null, windowMs: 350, earlyRecId: null };
  assert.equal(P.classifyPress({ ...base, pending: { recId: 1, toLandMs: 350 } }), 'candidate');
  assert.equal(P.classifyPress({ ...base, pending: pend }), 'early', 'isolated early guess');
  assert.equal(P.classifyPress({ ...base, pending: pend, earlyRecId: 1 }), 'miss', 'a second early press for the same swing');
  assert.equal(P.classifyPress({ ...base, pending: pend, lastPressAt: 4000 }), 'miss', 'a press within 1500 ms of the last');
  assert.equal(P.classifyPress({ ...base, pending: pend, lastPressAt: 3400 }), 'early');
  assert.equal(P.classifyPress({ ...base, pending: null }), 'miss', 'nothing pending');
  const ladder = [600, 900, 1350];
  let l = P.registerMiss(null, 1000, ladder);
  assert.deepEqual([l.level, l.until], [0, 1600]);
  l = P.registerMiss(l, 1599, ladder);
  assert.deepEqual([l.level, l.until], [1, 2499], 'a press at 599 ms extends the lock');
  l = P.registerMiss(l, 2000, ladder);
  assert.deepEqual([l.level, l.until], [2, 3350]);
  l = P.registerMiss(l, 3000, ladder);
  assert.equal(l.level, 2, 'capped');
  l = P.registerMiss(l, 3000 + 4001, ladder);
  assert.equal(l.level, 0, 'forgotten after 4 s without a miss');
  assert.equal(P.isLocked({ until: 1600 }, 1599), true);
  assert.equal(P.isLocked({ until: 1600 }, 1601), false);
});

test('pure: strain per block and the drain rule', () => {
  assert.equal(P.strainGain(30, B, 1), 25);
  assert.equal(P.strainGain(10, B, 1), 15);
  assert.equal(P.strainGain(30, B, 0.5), 12.5);
  const drain = (o) => P.strainDrained({ value: 50, from: 0, lastBlockedAt: 0, blocking: false, cfg: B, ...o });
  assert.equal(drain({ now: 1000 }), 50, 'held for 1000 ms');
  assert.equal(drain({ now: 2000 }), 30, '20 per second after that');
  assert.equal(drain({ now: 2000, blocking: true }), 50, 'no drain while the block is held');
  assert.equal(drain({ now: 99999 }), 0);
  assert.equal(P.animRemainingMs({ currentAnim: { frames: [1, 2, 3, 4] }, currentFrame: 2, msPerFrame: 100, nextTick: 100, accumulator: 40, timeScale: 1 }), 60 + 200);
  assert.equal(P.animRemainingMs({ currentAnim: { frames: [1, 2, 3, 4] }, currentFrame: 2, msPerFrame: 100, timeScale: 0 }), 300, 'a hit-stop counts as 1: the swing is frozen, not nearer');
});

function makeScene() {
  const scene = { time: { now: 0 }, timers: [] };
  scene.time.delayedCall = (ms, fn) => { const t = { at: scene.time.now + ms, fn, dead: false, remove() { t.dead = true; } }; scene.timers.push(t); return t; };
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
function makeSprite(scene, id = 'n') {
  const listeners = new Set();
  const s = { npcId: id, x: 100, y: 100, active: true, destroyed: false, played: [], scene, anims: { isPlaying: false, stop() {}, timeScale: 1 },
    play(k) { s.played.push(k); }, once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); }, off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
    complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } } };
  return s;
}

let scene, combat, pc, sprite, state, dmg, numbers, tints, dial, hp, bystander;
function setup({ attackDamage = 30, dialName = 'standard', isBystander = false } = {}) {
  scene = makeScene(); combat = new NPCCombat(scene); pc = new PlayerCombat(scene); sprite = makeSprite(scene);
  dmg = []; numbers = []; tints = []; hp = 1000; dial = dialName; bystander = isBystander;
  state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage, bystander: isBystander, poiseScale: 1, reactivityScale: 1 };
  window.player = { x: 110, y: 100, lastDirection: 'left', body: null, anims: { timeScale: 1, play() {}, isPlaying: false } };
  window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = pc;
  window.npcHostileSystem = { getState: () => state, isNPCKO: () => hp <= 0, fightDifficulty: () => dial, damageNPC: (id, d) => { hp -= d; } };
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', isMoving: false, config: { hostile: { fightStyle: 'brawler', guardReactivity: 0 } } }) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = {}; window.npcAreaAttacks = null; window.npcCombat = combat; window.attackTelegraph = null;
  window.spriteEffects = { flashDamage: () => tints.push('dmg'), flashTint: (s, c) => tints.push(c) };
  window.soundManager = null;
  window.damageNumbers = { show: (x, y, d, type) => numbers.push([d, type]) };
  window.screenEffects = null; window.gameScenario = {}; window.MinigameFramework = null;
  sprite.body = { setVelocity() {}, velocity: { x: 0, y: 0 } };
}
// Start a swing; the landing is windup + 450 after this call. Returns the landing time.
function swing() {
  combat.performAttack('n', sprite, state);
  const rec = combat.attackRecord('n');
  scene.tick(rec.windupMs);
  return scene.time.now + 450;
}
const land = (at) => { scene.tick(at - scene.time.now); sprite.complete('npc-n-attack-down'); };
const pressAt = (landAt, lead, source = 'key') => { scene.tick(landAt - lead - scene.time.now); return pc.startBlock(source); };

test('a press exactly 350 ms before the landing parries; 351 ms does not (it blocks)', () => {
  setup();
  let at = swing();
  pressAt(at, 350); land(at);
  assert.deepEqual(dmg, [], 'no damage call on a parry');
  assert.equal(combat.outcomesFor('n').parried, 1);
  assert.ok(numbers.some(([d, t]) => d === 'PARRY' && t === 'parry'));
  setup();
  at = swing();
  pressAt(at, 351); land(at);
  assert.deepEqual(dmg, [6], 'a held block: 20% of 30');
});

test('touch window is 450 ms: 450 parries, 451 does not', () => {
  setup();
  let at = swing(); pressAt(at, 450, 'touch'); land(at);
  assert.deepEqual(dmg, []);
  setup();
  at = swing(); pressAt(at, 451, 'touch'); land(at);
  assert.deepEqual(dmg, [6]);
});

test('a simulated reactor at 250 ms plus or minus 100 parries at every offset, keyboard and touch', () => {
  for (const source of ['key', 'touch']) {
    for (let off = -100; off <= 100; off += 25) {
      setup();
      const at = swing();
      // the cue opens at the window's start; the reactor presses 250 + off after it
      const win = P.parryWindowFor(source, B, 1);
      const lead = win - (250 + off);
      pressAt(at, lead, source); land(at);
      assert.deepEqual(dmg, [], `${source} offset ${off} (lead ${lead})`);
    }
  }
});

test('a tap released before the landing still parries; a block held from before the window does not', () => {
  setup();
  let at = swing(); pressAt(at, 200); pc.endBlock(); land(at);
  assert.deepEqual(dmg, []);
  setup();
  at = swing(); scene.tick(at - 800 - scene.time.now); pc.startBlock('key'); land(at);
  assert.deepEqual(dmg, [6], 'held through: an ordinary block');
});

test('a parry staggers the attacker for 1200 ms, ignores armour, and opens one riposte at the config multiplier', () => {
  setup();
  const at = swing(); pressAt(at, 200); land(at);
  assert.equal(combat.isStaggered('n'), true);
  scene.tick(B.parryStaggerMs - 100);
  assert.equal(combat.isStaggered('n'), true);
  pc.endBlock();
  pc.applyDamage({ id: 'n', sprite }, 20, 'jab');
  assert.equal(hp, 1000 - B.parryRiposteMult * 20, 'riposte: multiplier x 20');
  pc.applyDamage({ id: 'n', sprite }, 20, 'jab');
  assert.equal(hp, 1000 - B.parryRiposteMult * 20 - 20, 'once only');
  scene.tick(200);
  assert.equal(combat.isStaggered('n'), false);
});

test('a parry works on a counter-jab and on a bystander', () => {
  setup();
  combat.performAttack('n', sprite, state, { kind: 'counter' });
  scene.tick(COMBAT_CONFIG.npc.counterWindupMs);
  const at = scene.time.now + 450;
  pressAt(at, 300); land(at);
  assert.deepEqual(dmg, []);
  setup({ isBystander: true, attackDamage: 8 });
  const at2 = swing(); pressAt(at2, 300); land(at2);
  assert.deepEqual(dmg, []);
  assert.equal(combat.isStaggered('n'), true);
});

test('an isolated early guess never locks: a second press at the cue parries', () => {
  setup();
  const at = swing();
  pressAt(at, 600); // window not open yet, first press, nothing before it
  assert.equal(pc.blockPress.kind, 'early');
  pc.endBlock();
  assert.equal(P.isLocked(pc.parryLock, scene.time.now), false);
  scene.tick(at - 250 - scene.time.now); pc.startBlock('key'); land(at);
  assert.deepEqual(dmg, [], 'parried');
});

test('a press with nothing pending is a miss and locks parry; a second early press for one swing is a miss', () => {
  setup();
  pc.startBlock('key');
  assert.equal(pc.blockPress.kind, 'miss');
  const t0 = scene.time.now;
  assert.equal(pc.parryLock.until, t0 + 600);
  pc.endBlock();
  scene.tick(599);
  pc.startBlock('key'); // 599 ms after: still locked, cannot parry, and extends the lock
  assert.equal(pc.blockPress.canParry, false);
  assert.equal(pc.parryLock.until, t0 + 599 + 900);
  pc.endBlock();
  scene.tick(901);
  pc.startBlock('key');
  assert.equal(pc.blockPress.canParry, false, 'a press with nothing pending is a miss again');
  setup();
  const at2 = swing();
  pressAt(at2, 700); pc.endBlock();
  scene.tick(100); pc.startBlock('key');
  assert.equal(pc.blockPress.kind, 'miss', 'the second early press for the same swing');
});

test('a tap every 150 ms never parries: it stays locked and only blocks', () => {
  setup();
  const at = swing();
  for (let t = at - 1000; t <= at - 100; t += 150) {
    scene.tick(t - scene.time.now);
    if (pc.startBlock('key')) { assert.equal(pc.blockPress.canParry === true && pc.blockPress.kind === 'candidate', false, `tap at ${t}`); pc.endBlock(); }
  }
  scene.tick(at - 50 - scene.time.now); pc.startBlock('key'); // a held block at the landing
  land(at);
  assert.equal(combat.outcomesFor('n').parried, 0);
  assert.deepEqual(dmg, [6], 'only blocked');
});

test('guard strain: a held Q breaks the guard on the fourth 30-damage swing and the seventh 10-damage swing', () => {
  for (const [damage, n] of [[30, 4], [10, 7]]) {
    setup({ attackDamage: damage });
    pc.startBlock('key');
    let swings = 0;
    while (pc.isBlocking && swings < 12) {
      const at = swing(); land(at); swings++;
      if (pc.isBlocking) scene.tick(1500);
    }
    assert.equal(swings, n, `${damage} damage breaks at swing ${n}`);
    assert.equal(pc.isBlocking, false);
    assert.equal(pc.isStunned(), true);
    assert.equal(pc.strainValue(), 0, 'reset after a break');
    assert.equal(pc.startBlock('key'), false, 'no block while stunned');
    assert.equal(pc.attack(), false, 'no punch while stunned');
    scene.tick(700);
    assert.equal(pc.isStunned(), false);
  }
});

test('guard strain drains at 20 per second after a 1000 ms hold, not while Q is held, and a parry adds none', () => {
  setup();
  pc.startBlock('key');
  const at = swing(); land(at);
  assert.equal(pc.strainValue(), 25);
  scene.tick(3000);
  assert.equal(pc.strainValue(), 25, 'held Q: no drain');
  pc.endBlock();
  scene.tick(1000);
  assert.equal(pc.strainValue(), 5, 'the 1000 ms hold ran out while Q was held, so it drains from the release');
  setup();
  pc.startBlock('key');
  const at3 = swing(); land(at3);
  pc.endBlock();
  scene.tick(1000);
  assert.equal(pc.strainValue(), 25, 'within the 1000 ms hold');
  scene.tick(500);
  assert.equal(pc.strainValue(), 15);
  setup();
  const at2 = swing(); pressAt(at2, 200); land(at2);
  assert.equal(pc.strainValue(), 0);
});

test('story gives a 1.5 times window and gentler lockout; hard 0.85 times', () => {
  setup({ dialName: 'story' });
  assert.equal(pc.parryWindow('key'), 525);
  assert.equal(pc.parryWindow('touch'), 675);
  pc.startBlock('key'); // a miss
  assert.equal(pc.parryLock.until - scene.time.now, 400);
  setup({ dialName: 'hard' });
  assert.equal(pc.parryWindow('key'), 298);
});

test('BE0 decision: the cue window is the touch window whenever the touch HUD buttons are shown, even before any touch press', () => {
  setup();
  assert.equal(pc.blockPress, null, 'no press yet');
  window.playerHUD = { touchButtonsShown: () => false };
  assert.equal(pc.cueWindowMs(), 350, 'no touch buttons: the key window');
  window.playerHUD = { touchButtonsShown: () => true };
  assert.equal(pc.cueWindowMs(), 450, 'touch buttons shown: 450 ms, with no press at all');
  pc.blockPress = { at: 0, source: 'key', canParry: true, used: false, kind: 'miss' };
  assert.equal(pc.cueWindowMs(), 450, 'still 450 ms after a key press while the touch buttons are shown');
  window.playerHUD = null;
  assert.equal(pc.cueWindowMs(), 350);
});

test('a hit-stop between the white cue and the landing delays the landing, and a press made when the cue turned white still parries', () => {
  setup();
  const at = swing();
  pressAt(at, 350); // the press the cue called a candidate (time to landing inside the window)
  assert.equal(pc.blockPress.kind, 'candidate');
  land(at + 110);   // the swing froze for 110 ms: the real lead is 460 ms
  assert.deepEqual(dmg, [], 'parried');
  assert.equal(combat.outcomesFor('n').parried, 1);
  // a miss is not helped: an early press (outside the window at press time) stays a miss through the same delay
  setup();
  const at2 = swing();
  pressAt(at2, 450);
  assert.notEqual(pc.blockPress.kind, 'candidate');
  land(at2 + 110);
  assert.deepEqual(dmg, [6]);
  // the slack is bounded: a lead more than two hit-stops over the window is still a miss
  setup();
  const at3 = swing();
  pressAt(at3, 350);
  land(at3 + 2 * B.parryHitStopMs + 20);
  assert.deepEqual(dmg, [6]);
});
