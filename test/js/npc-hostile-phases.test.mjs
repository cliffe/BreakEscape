// Boss phases (combat slice 7), the engine wiring: damageNPC crossing a threshold through the real npc-hostile.js and the real
// NPCCombat, on a fake scene clock with fake sprites. The pure resolver is in hostile-phases.test.mjs.
// Run with: bin/test-js test/js/npc-hostile-phases.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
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
const here = dirname(fileURLToPath(import.meta.url));
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js', { stubs }));
const hostileMod = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));
const { blockedHit } = await import(engineModuleUrl('systems/fight-styles.js'));
const { resolveWorkingHostile } =await import(engineModuleUrl('systems/hostile-phases.js'));
const realDateNow = Date.now;
const T0 = 10000;

let scene, combat, sys, behaviors, emitted, tints, ringCancels, nextId = 0;
const handlers = {};   // one bus for the whole file: the hostile system registers its room_entered listener once

function makeScene() {
  const s = { time: { now: T0 }, timers: [] };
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

/** The boss base as the parsed hostile block gives it: authored, 100 HP, three phases, a story patch. */
function bossBase(extra = {}) {
  return {
    authored: true, attackDamage: 10, maxHP: 100, attackCooldown: 3000, attackRange: 40, fightStyle: 'guarded',
    areaAttack: { radius: 2, cooldownMs: 7000, damage: 8, windUpMs: 1400 },
    phases: [
      { atHPFraction: 0.66, set: { attackDamage: 12, tint: '#aa3322', areaAttack: { cooldownMs: 6500 } } },
      { atHPFraction: 0.33, set: { attackDamage: 14, windupScale: 0.75, recoveryMs: 1400, tint: '#ff0000', areaAttack: { cooldownMs: 6000, windUpMs: 1200 } } }
    ],
    byDifficulty: { story: { areaAttack: { cooldownMs: 9000 } } },
    ...extra
  };
}

/** A boss in the manager, already hostile: base as hostileBase, config.hostile the base until the system installs. */
function setup({ base = bossBase(), dial = 'standard', enter = true, id = `boss${nextId++}`, hp, turn = true } = {}) {
  scene = makeScene();
  Date.now = () => scene.time.now;
  emitted = []; tints = []; ringCancels = [];
  window.eventDispatcher = { on: (ev, fn) => { (handlers[ev] ||= []).push(fn); }, emit: (ev, d) => { emitted.push({ ev, d }); (handlers[ev] || []).forEach((fn) => fn(d)); } };
  behaviors = window.__behaviors || (window.__behaviors = {});
  combat = new NPCCombat(scene);
  window.npcCombat = combat;
  const sprite = { npcId: id, x: 100, y: 100, visible: true, active: true, scene, body: { setVelocity() {}, velocity: { x: 0, y: 0 } }, anims: { isPlaying: false, stop() {} } };
  behaviors[id] = { npcId: id, sprite, direction: 'down', isMoving: false, config: { hostile: base, hostileBase: base } };
  window.npcBehaviorManager = { getBehavior: (i) => behaviors[i], isWakeHeld: () => false };
  window.npcManager = { getNPC: () => ({ displayName: 'B' }) };
  window.gameState = { globalVariables: {} };
  window.gameScenario = { combat: { resolvedFightDifficulty: dial } };
  window.beStoryMode = false;
  window.spriteEffects = { setPhaseTint: (s, t) => { if (s.npcId === window.__mine) tints.push(t); }, flashTint: () => {}, flashDamage: () => {} };
  window.npcAreaAttacks = { cancel: (i, s, o) => ringCancels.push([i, o]), isWindingUp: () => false };
  window.__mine = id;
  window.npcHostileSystem = sys ||= hostileMod.initNPCHostileSystem();
  if (turn) sys.setNPCHostile(id, true, base);
  if (hp !== undefined) sys.getState(id).currentHP = hp;
  if (enter) window.eventDispatcher.emit('room_entered', {});
  emitted.length = 0; tints.length = 0;
  return { id, sprite, beh: behaviors[id], st: sys.getState(id) };
}
const phaseEv = () => emitted.filter((e) => e.ev.startsWith('npc_phase:')).map((e) => e.ev);

test.afterEach(() => { Date.now = realDateNow; });

test('a crossing applies once: new damage, one event pair, a second hit in the same phase adds nothing', () => {
  const { id, st, beh } = setup();
  assert.equal(st.attackDamage, 10);
  sys.damageNPC(id, 35);                // 65 HP: below 0.66
  assert.equal(st.phase, 2);
  assert.equal(beh.config.hostile.phase, 2);
  assert.equal(st.attackDamage, 12);
  assert.deepEqual(phaseEv(), [`npc_phase:${id}`, `npc_phase:${id}:2`]);
  sys.damageNPC(id, 5);
  assert.deepEqual(phaseEv(), [`npc_phase:${id}`, `npc_phase:${id}:2`], 'no second event');
  assert.deepEqual(hostileMod.phaseEvents().filter((e) => e.npcId === id).map((e) => e.phase), [2]);
});

test('two thresholds crossed by one hit apply in order, both events, one beat', () => {
  const { id, st } = setup();
  sys.damageNPC(id, 70);                // 30 HP: phase 3
  assert.equal(st.phase, 3);
  assert.deepEqual(phaseEv(), [`npc_phase:${id}`, `npc_phase:${id}:2`, `npc_phase:${id}`, `npc_phase:${id}:3`]);
  assert.equal(combat.beatUntil.get(id) - combat.beatFrom.get(id), COMBAT_CONFIG.npc.phaseBeatMs, 'one beat, not two');
  assert.equal(sys.takeCrossing(id), 3);
  assert.equal(sys.takeCrossing(id), 0, 'read once');
});

test('the next landed swing after a crossing uses the new phase damage times the dial', () => {
  const { id, st } = setup({ dial: 'standard' });
  sys.damageNPC(id, 70);
  const scale = COMBAT_CONFIG.fightDifficulty.standard.damage;
  assert.equal(st.attackDamage, Math.max(1, Math.round(14 * scale)));
  const { id: id2, st: st2 } = setup({ dial: 'hard' });
  sys.damageNPC(id2, 70);
  assert.equal(st2.attackDamage, Math.max(1, Math.round(14 * COMBAT_CONFIG.fightDifficulty.hard.damage)));
});

test('room_entered after a crossing to phase 3 leaves the phase-3 damage, cooldown and tint in place', () => {
  const base = bossBase({ phases: [{ atHPFraction: 0.66, set: { attackDamage: 12 } }, { atHPFraction: 0.33, set: { attackDamage: 14, attackCooldown: 2400, tint: '#ff0000' } }] });
  const { id, st, beh } = setup({ base });
  sys.damageNPC(id, 70);
  const dmg = st.attackDamage;
  assert.equal(st.attackCooldown, 2400);
  tints.length = 0; emitted.length = 0;
  window.eventDispatcher.emit('room_entered', {});
  assert.equal(st.attackDamage, dmg);
  assert.equal(st.attackCooldown, 2400);
  assert.equal(st.phase, 3);
  assert.equal(beh.config.hostile.phase, 3);
  assert.deepEqual(tints, [0xff0000], 'the tint is put back, silently');
  assert.deepEqual(phaseEv(), [], 'room entry adds no phase event');
});

test('a reload in phase 3 restores the phase-3 damage and tint with zero events', () => {
  const id = `reload${nextId++}`;
  const { beh } = setup({ id, enter: false, turn: false });
  const saved = { [id]: { hostile: true, ko: false, hp: 30, maxHP: 100 } };
  // a fresh state for this id, as after a page load
  sys.restoreHostility(saved);
  emitted.length = 0; tints.length = 0;
  sys.applyRestoredStats(id, beh.config.hostile, beh);
  assert.equal(sys.getState(id).phase, 3, 'the restore alone (a hidden restored hostile is never announced) takes the phase');
  sys.announceRestoredHostile(id, beh.config.hostile, beh);
  const st = sys.getState(id);
  assert.equal(st.phase, 3);
  assert.equal(st.attackDamage, Math.max(1, Math.round(14 * COMBAT_CONFIG.fightDifficulty.standard.damage)));
  assert.ok(tints.includes(0xff0000), 'enrage tint back on');
  assert.deepEqual(phaseEv(), [], 'no phase event on a restore');
  assert.equal(combat.inPhaseBeat(id), false, 'no beat on a restore');
});

test('a dial toggle between room entry and a crossing changes nothing until the next room entry', () => {
  const base = bossBase({ areaAttack: { radius: 2, cooldownMs: 7000, damage: 8, windUpMs: 1400 } });
  const { id, st, beh } = setup({ base, dial: 'standard' });
  const before = { poise: st.poiseScale, react: st.reactivityScale, glance: st.glanceScales, open: st.dialOpenAfterSwingMs, cleave: st.cleaveShare };
  window.beStoryMode = true;            // the menu toggle, mid-fight
  sys.damageNPC(id, 70);
  assert.equal(st.attackDamage, Math.max(1, Math.round(14 * COMBAT_CONFIG.fightDifficulty.standard.damage)), 'melee damage keeps the room-entry dial');
  assert.equal(st.poiseScale, before.poise);
  assert.equal(st.reactivityScale, before.react);
  assert.deepEqual(st.glanceScales, before.glance);
  assert.ok(typeof before.open === 'number', 'the dial copy is on the state');
  assert.equal(st.dialOpenAfterSwingMs, before.open);
  assert.equal(st.cleaveShare, before.cleave);
  assert.equal(beh.config.hostile.areaAttack.cooldownMs, 6000, 'no story patch (9000) at the crossing');
  window.eventDispatcher.emit('room_entered', {});
  assert.equal(st.attackDamage, Math.max(1, Math.round(14 * COMBAT_CONFIG.fightDifficulty.story.damage)), 'the next room entry takes the toggle');
  assert.equal(beh.config.hostile.areaAttack.cooldownMs, 9000, 'story patch, final over the phase value');
});

test('an areaAttack patch changes the ring the next wave reads', () => {
  const { id, beh } = setup();
  assert.equal(beh.config.hostile.areaAttack.cooldownMs, 7000);
  sys.damageNPC(id, 35);
  assert.equal(beh.config.hostile.areaAttack.cooldownMs, 6500);
  assert.equal(beh.config.hostileBase.areaAttack.cooldownMs, 7000, 'the base is untouched');
  sys.damageNPC(id, 35);
  assert.equal(beh.config.hostile.areaAttack.cooldownMs, 6000);
  assert.equal(beh.config.hostile.areaAttack.windUpMs, 1200);
});

test('the resolver returns the identical object for the same phase and dial, a new one after a crossing', () => {
  const { id, beh } = setup();
  const w1 = beh.config.hostile;
  window.eventDispatcher.emit('room_entered', {});
  assert.equal(beh.config.hostile, w1, 'room entry in the same phase and dial keeps the object');
  sys.damageNPC(id, 35);
  assert.notEqual(beh.config.hostile, w1);
  assert.equal(beh.config.hostile, resolveWorkingHostile(beh.config.hostileBase, { phase: 2, dial: 'standard' }));
});

test('a crossing leaves a committed melee wind-up alone: no cancel, the beat waits until the swing resolves (R7c)', () => {
  const { id } = setup();
  combat.attacks.set(id, { phase: 'windup', startedAt: scene.time.now });
  combat.npcAttacking.add(id);
  assert.ok(combat.attackRecord(id));
  sys.damageNPC(id, 35);
  assert.ok(combat.attackRecord(id), 'the swing is still open');
  assert.equal(combat.npcAttacking.has(id), true);
  assert.equal(combat.outcomesFor(id).cancelledByPhase, 0);
  assert.equal(combat.inPhaseBeat(id), false, 'no beat yet');
  assert.equal(combat.beatPending.has(id), true);
  combat.cancelAttack(id, 'range'); // the swing ends
  assert.equal(combat.inPhaseBeat(id), true, 'the beat starts at resolution');
  assert.equal(combat.beatPending.has(id), false);
});

// R7c: a crossing no longer cancels a committed melee swing. Real performAttack, real timers, a fake sprite that can finish its swing.
function armSwing(opts) {
  const s = setup(opts);
  const listeners = [];
  const played = [];
  s.sprite.play = (k) => played.push(k);
  s.sprite.once = (ev, fn) => { if (ev === 'animationcomplete') listeners.push(fn); };
  s.sprite.off = (ev, fn) => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  s.sprite.scene = scene;
  window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
  const dmg = [];
  window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = {};
  window.rooms = {};
  const finishSwing = () => { const key = played[played.length - 1]; [...listeners].forEach((fn) => fn({ key })); };
  const untilSwing = () => { for (let i = 0; i < 80 && !combat.isInSwing(s.id); i++) scene.tick(50); };
  return { ...s, dmg, finishSwing, untilSwing };
}

test('R7c: a crossing mid-windup keeps the swing; it lands with the old numbers; the beat starts at the landing', () => {
  const { id, st, sprite, dmg, finishSwing, untilSwing } = armSwing();
  assert.equal(st.attackDamage, 10);
  combat.performAttack(id, sprite, st);
  assert.equal(combat.isInWindup(id), true);
  sys.damageNPC(id, 35);                 // phase 2: attackDamage 12
  assert.equal(st.attackDamage, 12);
  assert.deepEqual(phaseEv(), [`npc_phase:${id}`, `npc_phase:${id}:2`], 'the phase change shows at once');
  assert.equal(hostileMod.phaseEvents().filter((e) => e.npcId === id).length >= 1, true);
  assert.ok(combat.attackRecord(id), 'the windup is not cancelled');
  assert.equal(combat.outcomesFor(id).cancelledByPhase, 0);
  assert.equal(combat.inPhaseBeat(id), false, 'the beat waits for the swing');
  untilSwing();
  assert.equal(combat.isInSwing(id), true);
  assert.equal(combat.inPhaseBeat(id), false);
  finishSwing();
  assert.deepEqual(dmg, [10], 'the committed swing used the stats it started with');
  assert.equal(combat.outcomesFor(id).landed, 1);
  assert.equal(combat.outcomesFor(id).cancelledByPhase, 0);
  assert.equal(combat.inPhaseBeat(id), true, 'the beat starts when the swing resolves');
  assert.equal(combat.beatFrom.get(id), scene.time.now);
  assert.equal(combat.beatUntil.get(id) - combat.beatFrom.get(id), COMBAT_CONFIG.npc.phaseBeatMs);
  // the next swing uses the new phase's numbers
  scene.tick(COMBAT_CONFIG.npc.phaseBeatMs + 10);
  combat.performAttack(id, sprite, st);
  untilSwing();
  finishSwing();
  assert.deepEqual(dmg, [10, 12]);
});

test('R7c: a crossing mid-swing keeps the swing too', () => {
  const { id, st, sprite, dmg, finishSwing, untilSwing } = armSwing();
  combat.performAttack(id, sprite, st);
  untilSwing();
  assert.equal(combat.isInSwing(id), true);
  sys.damageNPC(id, 35);
  assert.equal(combat.isInSwing(id), true, 'the swing carries on');
  assert.equal(combat.inPhaseBeat(id), false);
  finishSwing();
  assert.deepEqual(dmg, [10]);
  assert.equal(combat.inPhaseBeat(id), true);
});

test('R7c: two phases crossed during one windup give one beat and both phase entries', () => {
  const { id, st, sprite, dmg, finishSwing, untilSwing } = armSwing();
  combat.performAttack(id, sprite, st);
  sys.damageNPC(id, 35);                 // phase 2
  sys.damageNPC(id, 35);                 // 30 HP: phase 3
  assert.equal(st.phase, 3);
  assert.deepEqual(hostileMod.phaseEvents().filter((e) => e.npcId === id).map((e) => e.phase), [2, 3]);
  assert.equal(combat.beatPending.size, 1);
  untilSwing();
  finishSwing();
  assert.deepEqual(dmg, [10]);
  assert.equal(combat.beatUntil.get(id) - combat.beatFrom.get(id), COMBAT_CONFIG.npc.phaseBeatMs, 'one beat, not two');
  assert.equal(combat.beatPending.size, 0);
});

test('R7c: a swing that ends by a miss or a cancel still starts the deferred beat', () => {
  for (const reason of ['hit', 'poise', 'guardBreak', 'ui', 'grace', 'timeout', 'range', 'wall', 'phase']) {
    const { id, st, sprite } = armSwing();
    combat.performAttack(id, sprite, st);
    sys.damageNPC(id, 35);
    assert.equal(combat.beatPending.has(id), true, reason);
    combat.cancelAttack(id, reason);
    const staggers = reason === 'poise' || reason === 'guardBreak';
    if (staggers) combat.stagger(id, 700); // the engine staggers right after the cancel (poiseHit, guard break)
    if (staggers) {
      // R7c R1 M1: the earned stagger comes first; the beat starts when it ends
      assert.equal(combat.staggeredUntil.get(id), scene.time.now + 700, reason);
      assert.equal(combat.beatFrom.get(id), combat.staggeredUntil.get(id), `${reason}: the beat starts after the stagger`);
      assert.equal(combat.inPhaseBeat(id), false, `${reason}: no beat inside the stagger`);
      scene.tick(700);
    }
    assert.equal(combat.inPhaseBeat(id), true, `${reason}: the beat starts`);
    assert.equal(combat.beatPending.has(id), false, reason);
  }
});

test('R7c R1 M1: a poise break on a deferred swing staggers first, the beat starts at the end of the stagger', () => {
  const { id, st, sprite } = armSwing({ base: bossBase({ fightStyle: 'brawler' }) }); // a style with poise (guarded is armoured)
  combat.performAttack(id, sprite, st);
  sys.damageNPC(id, 35);
  assert.equal(combat.beatPending.has(id), true);
  let broken = 'none';
  for (let i = 0; i < 20 && broken !== 'broken'; i++) broken = combat.poiseHit(id, 'cross');
  assert.equal(broken, 'broken');
  const until = combat.staggeredUntil.get(id);
  assert.ok(until > scene.time.now);
  assert.equal(combat.beatFrom.get(id), until, 'the beat follows the stagger');
  assert.equal(combat.beatUntil.get(id), until + COMBAT_CONFIG.npc.phaseBeatMs);
  assert.equal(combat.inPhaseBeat(id), false, 'the stagger is not eaten by the beat');
});

test('R7c R1 M1: a parry on a deferred swing: the beat follows the parry stagger and the riposte is open', () => {
  const { id, st, sprite, untilSwing, finishSwing, dmg } = armSwing();
  window.playerCombat = { consumeParry: () => true, playHitAnimation() {}, isBlocking: false };
  combat.performAttack(id, sprite, st);
  sys.damageNPC(id, 35);
  untilSwing();
  finishSwing();
  assert.equal(combat.outcomesFor(id).parried, 1);
  assert.deepEqual(dmg, [], 'a parry takes no damage');
  const until = combat.staggeredUntil.get(id);
  assert.equal(until, scene.time.now + COMBAT_CONFIG.block.parryStaggerMs);
  assert.equal(combat.beatFrom.get(id), until, 'the beat starts when the parry stagger ends');
  assert.equal(combat.inPhaseBeat(id), false, 'player-combat gives the riposte only outside the beat');
  assert.equal(combat.takeRiposte(id), true, 'the riposte is open');
  scene.tick(COMBAT_CONFIG.block.parryStaggerMs);
  assert.equal(combat.inPhaseBeat(id), true, 'the beat runs after the stagger');
});

test('R7c R1 m5: a blocked deferred swing chips from the damage it started with, then the beat starts', () => {
  const { id, st, sprite, untilSwing, finishSwing, dmg } = armSwing();
  window.playerCombat = { consumeParry: () => false, playHitAnimation() {}, isBlocking: true, addStrain() {}, showBlockedHit() {} };
  const startDamage = st.attackDamage;
  combat.performAttack(id, sprite, st);
  sys.damageNPC(id, 35);                 // phase 2: more damage
  assert.ok(st.attackDamage > startDamage);
  untilSwing();
  finishSwing();
  assert.equal(combat.outcomesFor(id).blocked, 1);
  const chip = combat.hostileConfigFor(id)?.blockChip;
  assert.deepEqual(dmg, [blockedHit(startDamage, COMBAT_CONFIG.block.damageScale, chip).through]);
  assert.equal(combat.inPhaseBeat(id), true, 'the beat starts when the blocked swing resolves');
  assert.equal(combat.beatFrom.get(id), scene.time.now);
});

test('R7c: a crossing with no attack starts the beat at once, as before', () => {
  const { id } = setup();
  sys.damageNPC(id, 35);
  assert.equal(combat.inPhaseBeat(id), true);
  assert.equal(combat.beatPending.size, 0);
  assert.equal(combat.beatFrom.get(id), scene.time.now);
});

test('R7c: a KO or a dormant boss drops the pending beat and never starts one', () => {
  // KO'd during the deferred windup
  let a = armSwing();
  combat.performAttack(a.id, a.sprite, a.st);
  sys.damageNPC(a.id, 35);
  assert.equal(combat.beatPending.has(a.id), true);
  sys.damageNPC(a.id, 500);              // KO
  assert.equal(a.st.isKO, true);
  scene.tick(5000);
  assert.equal(combat.beatPending.has(a.id), false);
  assert.equal(combat.inPhaseBeat(a.id), false);
  assert.equal(combat.beatUntil.has(a.id), false);
  // a KO cancel on its own
  a = armSwing();
  combat.performAttack(a.id, a.sprite, a.st);
  sys.damageNPC(a.id, 35);
  combat.cancelAttack(a.id, 'ko');
  assert.equal(combat.beatPending.has(a.id), false);
  assert.equal(combat.inPhaseBeat(a.id), false);
  // goes dormant (calm) mid-swing
  a = armSwing();
  combat.performAttack(a.id, a.sprite, a.st);
  sys.damageNPC(a.id, 35);
  sys.setNPCHostile(a.id, false);
  assert.equal(combat.beatPending.has(a.id), false);
  scene.tick(5000);
  assert.equal(combat.inPhaseBeat(a.id), false);
  assert.equal(combat.beatUntil.has(a.id), false);
  // not hostile at the moment the swing resolves: no beat even if the flag was somehow left
  a = armSwing();
  combat.performAttack(a.id, a.sprite, a.st);
  sys.damageNPC(a.id, 35);
  a.st.isHostile = false;
  combat.cancelAttack(a.id, 'range');
  assert.equal(combat.inPhaseBeat(a.id), false);
  assert.equal(combat.beatPending.has(a.id), false);
});

test('a crossing calls off a ring wind-up and restarts its cooldown', () => {
  const { id } = setup();
  sys.damageNPC(id, 35);
  assert.deepEqual(ringCancels, [[id, { restartCooldown: true }]]);
});

test('the beat is two deadlines: it runs, then it is over; calm, respawn and cancelAttack leave none', () => {
  const { id } = setup();
  sys.damageNPC(id, 35);
  assert.equal(combat.inPhaseBeat(id), true);
  scene.tick(COMBAT_CONFIG.npc.phaseBeatMs - 1);
  assert.equal(combat.inPhaseBeat(id), true);
  scene.tick(1);
  assert.equal(combat.inPhaseBeat(id), false);
  // calm
  sys.damageNPC(id, 35);
  assert.equal(combat.inPhaseBeat(id), true);
  sys.setNPCHostile(id, false);
  assert.equal(combat.inPhaseBeat(id), false, 'a calm leaves no beat');
  // cancelAttack
  const b = setup();
  sys.damageNPC(b.id, 35);
  assert.equal(combat.inPhaseBeat(b.id), true);
  combat.cancelAttack(b.id, 'phase');
  assert.equal(combat.inPhaseBeat(b.id), false);
});

test('a respawn leaves no beat', () => {
  const { id } = setup({ base: bossBase() });
  sys.damageNPC(id, 35);
  assert.equal(combat.inPhaseBeat(id), true);
  sys.resetHostilesForRespawn();
  assert.equal(combat.inPhaseBeat(id), false);
});

test('the beat holds every swing, closes the open states and never opens the boss', () => {
  const { id } = setup();
  combat.punishEnd.set(id, scene.time.now + 500);
  combat.counterDueAt.set(id, scene.time.now + 100);
  combat.reactiveGuardUntil.set(id, scene.time.now + 600);
  sys.damageNPC(id, 35);
  assert.equal(combat.punishEnd.has(id), false);
  assert.equal(combat.counterDueAt.has(id), false);
  assert.equal(combat.reactiveGuardUntil.has(id), false);
  assert.equal(combat.canAttack(id, { counter: true }), false, 'no counter-jab');
  assert.equal(combat.canAttack(id, {}), false);
  assert.equal(combat.isOpenNow(id), false);
  scene.tick(COMBAT_CONFIG.npc.phaseBeatMs + 1);
  assert.equal(combat.isOpenNow(id), false, 'no punish window opens at its end');
  assert.ok(combat.restUntil.get(id) >= combat.beatUntil.get(id), 'the rest runs to the end of the beat');
});

test('a punch in the beat is a guarded hit at the beat scale: no strain, no poise', () => {
  const { id } = setup();
  sys.damageNPC(id, 35);
  const r = combat.guardIntake(id, 'cross');
  assert.deepEqual(r, { guarded: true, scale: COMBAT_CONFIG.npc.phaseBeatDamageScale, broke: false, raised: false });
  assert.equal(combat.strainValue(id), 0);
  scene.tick(COMBAT_CONFIG.npc.phaseBeatMs + 1);
  combat.guardIntake(id, 'cross');
  assert.ok(combat.strainValue(id) > 0, 'outside the beat the usual intake adds guard strain');
});

test('landedChain with refresh:false leaves the chain alone and returns its step', () => {
  const { id } = setup();
  combat.landedChain(id, { advances: true });
  assert.equal(combat.glanceChain.get(id).n, 1);
  const lastAt = combat.glanceChain.get(id).lastLandedAt;
  scene.tick(COMBAT_CONFIG.player.glancing.chainGapMs + 50);
  const n = combat.landedChain(id, { advances: false, refresh: false });
  assert.equal(n, 1, 'returns the chain step, mutating nothing');
  assert.equal(combat.glanceChain.get(id).n, 1);
  assert.equal(combat.glanceChain.get(id).lastLandedAt, lastAt, 'lastLandedAt not refreshed');
  assert.equal(combat.landedChain(id, { advances: true }), 0, 'the chain still times out as if the beat hit had not landed');
});

test('a beat hit still deals at least 1 and can KO the boss', () => {
  const { id, st } = setup({ hp: 40 });
  sys.damageNPC(id, 10);                // 30: phase 2? 30/100 = 0.30 < 0.33: phase 3
  assert.equal(combat.inPhaseBeat(id), true);
  sys.damageNPC(id, 29);
  sys.damageNPC(id, 1);
  assert.equal(st.isKO, true);
});

test('a crossing inside a parry stagger starts the beat when the stagger ends', () => {
  const { id } = setup();
  combat.staggeredUntil.set(id, scene.time.now + 900);
  sys.damageNPC(id, 35);
  assert.equal(combat.beatFrom.get(id), scene.time.now + 900);
  assert.equal(combat.inPhaseBeat(id), false, 'the earned stagger runs first');
  assert.equal(combat.isOpenNow(id), true, 'and it is open as usual');
  scene.tick(900);
  assert.equal(combat.inPhaseBeat(id), true);
  assert.equal(combat.beatUntil.get(id), scene.time.now + COMBAT_CONFIG.npc.phaseBeatMs);
});

test('a crossing during a beat applies at once and does not extend or restart the beat', () => {
  const { id, st } = setup();
  sys.damageNPC(id, 35);
  const until = combat.beatUntil.get(id);
  scene.tick(300);
  sys.damageNPC(id, 35);                // 30: phase 3
  assert.equal(st.phase, 3);
  assert.equal(combat.beatUntil.get(id), until);
  assert.equal(combat.beatFrom.get(id), T0);
});

test('a KO hit runs no phase logic', () => {
  const { id } = setup();
  sys.damageNPC(id, 500);
  assert.deepEqual(phaseEv(), []);
  assert.equal(combat.inPhaseBeat(id), false);
  assert.equal(sys.takeCrossing(id), 0);
});

test('a hit crossing on an NPC that never ran a room entry installs lazily and reads the dial once', () => {
  const { id, st, beh } = setup({ enter: false, dial: 'standard' });
  beh._hostileDial = undefined;
  window.gameScenario.combat.resolvedFightDifficulty = 'hard';
  sys.damageNPC(id, 35);
  assert.equal(beh._hostileDial, 'hard');
  const dmg = st.attackDamage;
  window.beStoryMode = true;
  sys.damageNPC(id, 35);
  assert.equal(beh._hostileDial, 'hard', 'stored, a later toggle changes nothing');
  assert.equal(st.attackDamage, Math.max(1, Math.round(14 * COMBAT_CONFIG.fightDifficulty.hard.damage)));
  assert.notEqual(dmg, undefined);
});

test('a crossing adds nothing to the synced hostility state', () => {
  const { id } = setup();
  const keys = (o) => Object.keys(o[id]).sort();
  sys.damageNPC(id, 5);                 // the first hurt: hp and maxHP join the record
  const before = sys.exportHostility();
  const beforeKeys = keys(before);
  sys.damageNPC(id, 65);
  const after = sys.exportHostility();
  assert.deepEqual(keys(after), beforeKeys, 'same keys');
  assert.deepEqual(Object.keys(after[id]).filter((k) => /phase|beat|tint/i.test(k)), []);
  assert.equal(after[id].hp, 30, 'only the HP moved');
  assert.equal(sys.getState(id).phase, 3, 'and a crossing did happen');
});

test('a punch 1200 ms into a phase-3 recovery is open (the widened punish window)', () => {
  const { id } = setup();
  sys.damageNPC(id, 70);
  scene.tick(COMBAT_CONFIG.npc.phaseBeatMs + 1);
  combat.punishEnd.set(id, scene.time.now - 1200);   // the swing ended 1200 ms ago
  assert.equal(combat.isInPunishWindow(id), true, 'phase-3 recoveryMs 1400 leaves it open');
  const { id: id1 } = setup();
  combat.punishEnd.set(id1, scene.time.now - 1200);
  assert.equal(combat.isInPunishWindow(id1), false, 'phase 1 (guarded recovery 1000) is closed by then');
});

test('respawn order: a boss that opts out (keepDamageOnRespawn: false) in phase 3 is back in phase 1 at full HP in process, with no reload', () => {
  const { id, st, beh } = setup({ base: { ...bossBase(), keepDamageOnRespawn: false } });
  sys.damageNPC(id, 70);
  assert.equal(st.phase, 3);
  sys.resetHostilesForRespawn();
  assert.equal(st.currentHP, st.maxHP);
  assert.equal(st.phase, 1);
  assert.equal(beh.config.hostile.phase, 1);
  assert.equal(st.attackDamage, Math.max(1, Math.round(10 * COMBAT_CONFIG.fightDifficulty.standard.damage)));
});

test('respawn default: a boss with no keepDamageOnRespawn key in phase 3 stays in phase 3 at its kept HP', () => {
  const { id, st, beh } = setup({ base: bossBase() });
  sys.damageNPC(id, 70);
  assert.equal(st.phase, 3);
  const hp = st.currentHP;
  sys.resetHostilesForRespawn();
  assert.equal(st.currentHP, hp, 'HP kept');
  assert.equal(st.phase, 3, 'phase kept');
  assert.equal(beh.config.hostile.phase, 3);
});

test('the punch path: a crossing takes the flash mode ahead of the armoured and poise ladder, read after damageNPC (source order)', () => {
  const src = readFileSync(join(here, '../../public/break_escape/js/systems/player-combat.js'), 'utf8');
  const dmg = src.indexOf('window.npcHostileSystem.damageNPC(');
  const cross = src.indexOf('takeCrossing', dmg);
  const crossMode = src.indexOf("if (crossed) {", cross);
  const armoured = src.indexOf('} else if (armoured) {', crossMode);
  assert.ok(dmg > 0 && cross > dmg && crossMode > cross && armoured > crossMode, 'order: damageNPC, takeCrossing, crossed branch, armoured branch');
  assert.match(src.slice(crossMode, armoured), /mode = 'flash'/);
});
