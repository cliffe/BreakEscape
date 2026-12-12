// The cycle sim for open hits and glancing hits (SLICE_COMBO_PLAN "Cycle sim (G6)"). Pure and deterministic: a seed fixes every roll.
// One or two foes against one player, stepped at STEP_MS (20 fps) with landing jitter and mash whiffs. It imports the real rules
// (glancing-hits.js, fight-styles.js, combat-config.js) and models only the cycle: it leaves out push, walking and reach.
// Used by test/js/glancing-cycle-sim.test.mjs and test/js/lodge-tide-sim.test.mjs.
// Boss model (combat slice 7, SLICE_DAGON_PLAN section 6): a foe whose spec carries a `hostile` block (the same shape as behavior.hostile:
// fightStyle, attackDamage, attackCooldown, poise, guardReactivity, guardBreakAt, windupScale, recoveryMs, openAfterSwingMs, areaAttack, phases,
// byDifficulty) plays the game's phases: its config at each moment is resolveWorkingHostile (the engine's own function), its ring goes through
// normaliseAreaAttack, a crossing switches config, cancels a running melee swing and ring (the ring's cooldown starts over) and starts the phase beat
// (no attack, never open, punches at phaseBeatDamageScale with no chain advance, no chain refresh). `spec.add` raises a second foe once, at a phase.
import { COMBAT_CONFIG } from '../../../public/break_escape/js/config/combat-config.js';
import { resolveWorkingHostile, phaseForFraction } from '../../../public/break_escape/js/systems/hostile-phases.js';
import { normaliseAreaAttack } from '../../../public/break_escape/js/systems/npc-area-attack.js';
import {
  resolveFightStyle, resolvePoise, resolveStaggerMs, resolveGuardReactivity, resolveGuardBreakAt, restAfterSwing, restJitterFactor, seededUnit,
  shouldReactGuard, strainAfter, nextComboStep, blockedDamage, PUNCH_COMBO, COMBO_WINDOW_MS
} from '../../../public/break_escape/js/systems/fight-styles.js';
import {
  punchIsOpen, punishWindow, inWindow, nextChain, glanceScale, glancedDamage, cleaveSplit, nextCarry, isLonePress
} from '../../../public/break_escape/js/systems/glancing-hits.js';

export const SWING_MS = 750;      // npc-combat.js DEFAULT_SWING_MS (the tests pin it by reading the source)
export const PUNCH_LAND_MS = 500; // the player's punch animation: the landing is this long after the throw
export const STEP_MS = 50;
export const MAX_MS = 120000;
// the eh_lodge crowd's scenario cleaveShare (scenarios/eh_lodge combat.cleaveShare); the sim's crowd rows use it, the dial's 0.5 otherwise
export const CROWD_CLEAVE = 0.2;

/** The foes the plan's table names (standard numbers). */
export const FOES = {
  arena_brawler: { style: 'brawler', hp: 100, cooldown: 2000, dmg: 10 },
  arena_slugger: { style: 'slugger', hp: 100, cooldown: 2600, dmg: 30 },
  arena_guarded: { style: 'guarded', hp: 150, cooldown: 3200, dmg: 30 },
  crowd_fighter: { style: 'brawler', hp: 30, cooldown: 3600, dmg: 5 }
};
export const GROUPS = {
  arena_brawler: ['arena_brawler'], arena_slugger: ['arena_slugger'], arena_guarded: ['arena_guarded'],
  crowd_one: ['crowd_fighter'], crowd_pair: ['crowd_fighter', 'crowd_fighter']
};

const rng = (seed, key) => seededUnit(`s${seed}:${key}`, 0);

// Policies that take every ring wave (stay in it and keep punching); every other policy steps out of each ring.
const STAYS_IN_RING = new Set(['mash', 'no-defence']);
// Policies that take every melee swing as a masher does
const TAKES_SWINGS = new Set(['mash', 'no-defence']);
// Share of swings parried by a mixed policy; the rest are blocked
const PARRY_SHARE = { careful: 0.5, 'read-human': 0.4 };
export const RING_STEP_OUT_MS = 350; // a reader steps out of the ring and turns before the punch on the wind-up

/** The foe's config for its current phase: everything the cycle reads from the working hostile. Mirrors installWorkingHostile + styleFor. */
function applyWorking(f, dial, hostileOverrides) {
  const w = resolveWorkingHostile(f.base, { phase: f.phase, dial: f.dialName });
  let style = resolveFightStyle(w.fightStyle);
  if (typeof w.windupScale === 'number' || typeof w.recoveryMs === 'number') {
    // the engine's per-NPC copy (npc-combat.js styleFor): the rest floor keeps the style's own recoveryMs
    const own = style.recoveryMs;
    style = { ...style, restRecoveryMs: own };
    if (typeof w.windupScale === 'number' && style.windupMs) style.windupMs = Math.round(style.windupMs * w.windupScale);
    if (typeof w.recoveryMs === 'number') style.recoveryMs = w.recoveryMs;
  }
  f.working = w; f.style = style;
  f.dmg = Math.round((w.attackDamage ?? f.spec.dmg) * dial.damage);
  f.cooldown = w.attackCooldown ?? f.spec.cooldown;
  f.poiseMax = resolvePoise(style, w, dial.poise);
  f.staggerMs = resolveStaggerMs(style, w);
  f.reactivity = resolveGuardReactivity(style, w, dial.guardReactivity);
  f.openMs = w.openAfterSwingMs ?? hostileOverrides?.openAfterSwingMs ?? dial.openAfterSwingMs;
  f.breakAt = resolveGuardBreakAt(style, w, COMBAT_CONFIG.npc, !!style.guards);
  f.area = w.areaAttack ? normaliseAreaAttack(w.areaAttack) : null;
}

function makeFoe(spec, idx, dial, hostileOverrides, dialName = 'standard') {
  const id = `${spec.id || spec.style || 'boss'}_${idx}`;
  const base = spec.hostile ?? { fightStyle: spec.style, attackDamage: spec.dmg, attackCooldown: spec.cooldown };
  const maxHp = spec.maxHp ?? spec.hp;
  const hp = spec.startHp ?? spec.hp;
  const f = {
    id, spec, base, dialName, boss: !!spec.hostile, maxHp, hp,
    poise: 0, poiseAt: 0,
    count: 0, record: null, nextWindupAt: 300, staggerUntil: 0, winFrom: null, riposte: false, doubled: false,
    chain: { n: 0, lastLandedAt: null }, hits: [], guardUntil: 0, guardCool: 0, lastPunchAt: -1e9, counterAt: null,
    strain: 0, strainAt: 0, guardEnd: 0, dead: false, t: { open: 0, glance: 0, guarded: 0, resets: 0 },
    beatFrom: null, beatUntil: null, ring: { winding: false, landAt: 0, n: 0, lastLandedAt: null, readyAt: 300 },
    addSpawned: false
  };
  f.phase = phaseForFraction(base.phases, hp / maxHp);
  applyWorking(f, dial, hostileOverrides);
  return f;
}

const inBeat = (f, t) => f.beatFrom !== null && f.beatFrom <= t && t < f.beatUntil;
const isGuardingStyle = (f, t) => f.style.guards && !f.record && !f.ring.winding && t >= (f.winFrom ?? 0) + f.style.recoveryMs && t >= f.staggerUntil;
const isStaggered = (f, t) => t < f.staggerUntil;
function windowLen(f) { return Math.max(f.style.recoveryMs || 0, f.openMs || 0); }
function isOpenNow(f, t) {
  if (f.dead || f.record || inBeat(f, t)) return false;
  if (isStaggered(f, t)) return true;
  if (f.ring.winding) return true; // a ring wind-up is open (npc-combat.js isOpen)
  if (f.winFrom === null) return false;
  const w = punishWindow({ endedAt: f.winFrom, recoveryMs: f.style.recoveryMs, openAfterSwingMs: f.openMs, nextWindupAt: f.nextWindupAt > f.winFrom ? f.nextWindupAt : null });
  return inWindow(w, t);
}

/**
 * Run one fight. opts: { foes: [FOES key], policy, difficulty, seed, glancing (default true), comboCredit, queuedFresh (the G6i variant),
 * chainGapMs, mashMs, whiff (mash whiff rate), readWhiff, coneShare (a neighbour is in the cone this share of punches), cleaveShare,
 * stepMs, maxAttackers, openAfterSwingMs }.
 * Returns { timeMs, hpTaken, swingsLanded, openHits, glanceHits, guardedHits, resets, landings, glanceDamage, fullDamage, ko }.
 */
export function simulate(opts) {
  if (!opts.keepDamage) return runOnce(opts, null);
  // Kept damage: a KO'd player starts a new bar against the boss as it was left (its HP and, once risen, its add at full HP), up to maxAttempts.
  const maxAttempts = opts.maxAttempts ?? 5;
  let carry = null; let total = null; let attempts = 0; const attemptLog = [];
  while (attempts < maxAttempts) {
    const r = runOnce(opts, carry); attempts++;
    attemptLog.push({ startHp: r.startBossHp, hpLeft: r.bossHpLeft, ko: r.ko, hpTaken: r.hpTaken, addSpawns: r.addSpawns });
    if (!total) total = { ...r }; else for (const k of Object.keys(r)) if (typeof r[k] === 'number' && typeof total[k] === 'number') total[k] += r[k];
    total.ko = r.ko; total.barHp = r.hpTaken; total.bossHpLeft = r.bossHpLeft; total.phase = r.phase;
    if (!r.ko) break;
    carry = { bossHp: Math.max(1, r.bossHpLeft), addSpawned: r.addSpawned };
  }
  total.attempts = attempts; total.attemptLog = attemptLog;
  return total;
}

function runOnce(opts, carry) {
  const {
    foes: foeKeys, policy = 'mash', difficulty = 'standard', seed = 0, glancing = true, comboCredit = true, queuedFresh = false,
    mashMs = 140, whiff = (policy === 'mash' || policy === 'no-defence') ? 0.08 : 0, coneShare = 1, stepMs = STEP_MS, jitterMs = stepMs === STEP_MS ? 50 : 0
  } = opts;
  const dial = COMBAT_CONFIG.fightDifficulty[difficulty];
  const cfg = COMBAT_CONFIG;
  const chainGapMs = opts.chainGapMs ?? cfg.player.glancing.chainGapMs;
  const cleaveShare = opts.cleaveShare ?? dial.cleaveShare;
  const maxAttackers = opts.maxAttackers ?? dial.maxAttackers;
  // a foe is a FOES key or an inline spec ({ style, hp, cooldown, dmg } or a boss with a `hostile` block)
  const foes = foeKeys.map((k, i) => makeFoe(typeof k === 'string' ? { id: k, ...FOES[k] } : k, i, dial, opts, difficulty));
  const P = { hp: 0, isPunching: false, queued: false, timer: null, lastThrow: -1e9, lastKind: null, lastEnded: -1e9, comboStep: -1, thrownSeq: 0, armed: false, carry: null, rec: null, landAt: null, n: 0, thrown: 0 };
  const out = { timeMs: 0, hpTaken: 0, swingsLanded: 0, openHits: 0, glanceHits: 0, guardedHits: 0, resets: 0, landings: 0, glanceDamage: 0, fullDamage: 0, ko: false, beatDamage: 0, beatHits: 0, waves: 0, ringHits: 0, ringDamage: 0, crossings: 0, addSpawns: 0, bossHpLeft: 0, addSpawned: false, phase: 1, attacksInBeat: 0, beatClosed: 0, ringWindupHits: 0, bossDownAt: null, startBossHp: null, events: opts.events ? [] : null, punches: 0, ratioSum: 0, ratioN: 0, tSum: 0, tN: 0, nSum: 0, nN: 0 };
  const alive = () => foes.filter((f) => !f.dead);
  const ev = (type, data) => { if (out.events) out.events.push({ t, type, ...data }); };
  const stepsOut = !STAYS_IN_RING.has(policy);
  const takesSwings = TAKES_SWINGS.has(policy);
  const parryShare = policy === 'read' ? 1 : (PARRY_SHARE[policy] ?? 0);
  // the add of a boss: a second foe raised once, at the phase the spec names (the trigger of the game's reveal)
  function spawnAdd(boss, at) {
    const a = boss.spec.add; if (!a || boss.addSpawned) return;
    boss.addSpawned = true; out.addSpawns++; out.addSpawned = true;
    const add = makeFoe({ id: 'add', ...a.spec }, foes.length, dial, opts, difficulty);
    add.nextWindupAt = at + (a.arriveMs ?? 1500); add.isAdd = true; add.owner = boss;
    foes.push(add); ev('addSpawn', { phase: boss.phase });
  }
  const recoveryOf = (kind) => (cfg.interactionModes[kind] || cfg.interactionModes.jab).cooldown;
  const dmgOf = (kind) => cfg.interactionModes[kind].damage;
  const presses = []; // [time] of pending scripted presses
  const pressLog = []; let pressSeq = 0; // every real press, for the lone-press rule
  const lonePressMs = opts.lonePressMs ?? dial.lonePressMs ?? 0;
  const reads = []; // reader/blocker: foes whose swing landed, awaiting the reply
  let t = 0;
  let replyLeft = 0; // punches the reader/blocker still has to throw in this reply

  function takeDamage(d) { out.hpTaken += d; if (out.hpTaken >= 100) out.ko = true; }

  function killCheck(f) {
    if (f.hp <= 0) {
      f.dead = true; f.record = null; f.ring.winding = false;
      if (f.boss) { out.bossDownAt = t; ev('bossDown', {}); }
      // the add goes with its boss (the lodge's collapse mapping hides it)
      if (f.boss) for (const o of foes) if (o.owner === f) { o.dead = true; o.record = null; }
    }
  }

  function startWindup(f) {
    if (inBeat(f, t)) out.attacksInBeat++;
    ev('swingStart', { id: f.id, phase: f.phase });
    f.record = { startAt: t, windupEnd: t + f.style.windupMs, landAt: t + f.style.windupMs + SWING_MS, cancelled: false };
    f.winFrom = null;
  }

  function landSwing(f) {
    f.record = null; f.count++; ev('swingLand', { id: f.id, phase: f.phase });
    const rest = restAfterSwing({ attackCooldown: f.cooldown, windupMs: f.style.windupMs, swingMs: SWING_MS, style: f.style, jitter: restJitterFactor(f.id, f.count, cfg.npc.restJitter) });
    f.winFrom = t; f.nextWindupAt = t + rest;
    out.swingsLanded++;
    if (takesSwings) { takeDamage(f.dmg); return; }
    // a mixed policy (careful, read-human) parries its share of swings and blocks the rest
    const parry = parryShare >= 1 || (parryShare > 0 && rng(seed, `parry${f.id}${f.count}`) < parryShare);
    if (parry) {
      // a perfect parry: no damage, the foe is staggered, the reply starts 150 to 350 ms later
      f.staggerUntil = t + cfg.block.parryStaggerMs; f.riposte = true; f.winFrom = f.staggerUntil; f.nextWindupAt = Math.max(f.nextWindupAt, f.staggerUntil + 400);
      out.swingsLanded--;
      scheduleReply(f, 3);
      return;
    }
    // block-combo, block-one and the blocked share of a mixed policy: the block takes a share; a guard-break-free burst follows
    takeDamage(blockedDamage(f.dmg, cfg.block.damageScale));
    scheduleReply(f, policy === 'block-one' ? 1 : 3);
  }

  function scheduleReply(f, count) {
    const delay = 150 + Math.floor(rng(seed, `reply${f.id}${f.count}`) * 200);
    // Sim limit: the engine arms at the release (150 to 350 ms after the landing) and has dropQueuedPress; the sim arms at the landing and never drops a press. Fine for the current policies; a policy that drops a queued press would diverge.
    P.armed = true; // a block release (a parry or a block) arms the one lone credit
    reads.push({ at: t + delay, count });
  }

  // ---- the player's punches
  function throwPunch(fromTimer) {
    const step = nextComboStep(P.comboStep, t - P.lastEnded);
    const kind = PUNCH_COMBO[step];
    const hadQueued = P.queued;
    const recovery = P.lastKind ? recoveryOf(P.lastKind) : 0;
    if (t - P.lastThrow < recovery) { P.queued = true; scheduleTimer(P.lastThrow + recovery); return; }
    P.comboStep = step;
    const lone = fromTimer && P.armed && isLonePress(pressLog, P.thrownSeq, lonePressMs);
    const fresh = queuedFresh ? true : (lone || (!fromTimer && !hadQueued));
    P.thrownSeq = pressSeq;
    P.armed = kind === 'cross'; // one lone credit per combo: only the press after a cross or a block release
    const snapshotOpen = [];
    if (fresh) for (const f of alive()) if (isOpenNow(f, t)) snapshotOpen.push(f.id);
    let carryOpen = null;
    if (comboCredit) {
      const r = nextCarry(P.carry, { step, fresh, openIds: snapshotOpen, length: PUNCH_COMBO.length });
      P.carry = r.carry; carryOpen = r.carryOpen;
    }
    P.rec = { fresh, snapshotOpen: new Set(snapshotOpen), carryOpen };
    P.isPunching = true; P.lastThrow = t; P.lastKind = kind; P.n++;
    P.landAt = t + PUNCH_LAND_MS + Math.floor(rng(seed, `jit${P.n}`) * (jitterMs + 1));
    P.kind = kind; out.punches++;
  }
  function scheduleTimer(at) { if (P.timer === null) P.timer = at; }
  function notePress() { pressLog.push({ seq: ++pressSeq, t }); if (pressLog.length > 12) pressLog.shift(); }
  // Mirrors PlayerCombat.attack(): a press while a punch plays is kept; finishPunch() schedules the timer, which throws it as queued.
  function press() {
    notePress();
    if (P.isPunching) { P.queued = true; return; }
    throwPunch(false);
  }

  function landPunch() {
    const kind = P.kind; const rec = P.rec; const base = dmgOf(kind);
    P.isPunching = false; P.rec = null; P.lastEnded = t;
    if (P.comboStep >= PUNCH_COMBO.length - 1) P.comboStep = -1;
    out.landings++;
    const whiffRate = takesSwings ? whiff : (opts.readWhiff || 0);
    const missed = whiffRate > 0 && rng(seed, `whiff${P.n}`) < whiffRate;
    if (!missed) {
      const live = alive();
      const hits = [];
      if (live.length) hits.push(live[0]);
      for (const o of live.slice(1)) if (coneShare >= 1 || rng(seed, `cone${P.n}${o.id}`) < coneShare) hits.push(o);
      const info = new Map(); let closed = 0;
      for (const f of hits) {
        const open = punchIsOpen({ openAtLanding: isOpenNow(f, t), fresh: rec.fresh, openAtThrow: rec.snapshotOpen.has(f.id), carried: !!rec.carryOpen && rec.carryOpen.has(f.id) });
        if (opts.trace) opts.trace({ t, kind, fresh: rec.fresh, atThrow: rec.snapshotOpen.has(f.id), carried: !!rec.carryOpen && rec.carryOpen.has(f.id), atLanding: isOpenNow(f, t), staggered: isStaggered(f, t), open, winFrom: f.winFrom, nextWindupAt: f.nextWindupAt, hasRecord: !!f.record, ringWinding: f.ring.winding, inBeat: inBeat(f, t) });
        const guarding = isGuardingStyle(f, t) || t < f.guardUntil || inBeat(f, t); // a beat target is a guarded hit: no cleave split
        const c = !open && !guarding; if (c) closed++;
        if (c && inBeat(f, t)) out.beatClosed++; // a beat target must never count as closed: it would hand its neighbour a cleave split
        info.set(f.id, { open, closed: c });
      }
      const split = cleaveSplit(closed);
      hits.forEach((f, i) => applyHit(f, kind, base, info.get(f.id), split, i === 0));
    }
    if (P.queued) scheduleTimer(Math.max(t, P.lastThrow + recoveryOf(P.lastKind))); // finishPunch: keep the queued press, the timer throws it
  }

  // A live crossing (plan 2.2): new phase's config, a running swing and ring called off (the ring's cooldown starts over), no counter owed,
  // the punish window closed, and the beat (it waits for an earned stagger to end; a running beat is not restarted or extended).
  function crossPhase(f, phase) {
    const wasStaggered = isStaggered(f, t);
    f.phase = phase; out.crossings++; out.phase = phase;
    applyWorking(f, dial, opts);
    f.record = null;
    if (f.ring.winding) { f.ring.winding = false; f.ring.lastLandedAt = t; ev('ringCancel', {}); }
    f.winFrom = null; f.counterAt = null; f.guardUntil = 0; f.hits = [];
    if (!inBeat(f, t) && !(f.beatFrom !== null && f.beatFrom > t)) {
      f.beatFrom = Math.max(t, f.staggerUntil); f.beatUntil = f.beatFrom + cfg.npc.phaseBeatMs;
    }
    // the rest timer runs to at least the end of the beat
    f.nextWindupAt = Math.max(f.nextWindupAt, f.beatUntil);
    ev('cross', { phase, chainN: f.chain.n, chainLast: f.chain.lastLandedAt, strain: f.strain, wasStaggered, beatFrom: f.beatFrom, beatUntil: f.beatUntil, staggerUntil: f.staggerUntil, openAfterBeat: isOpenNow(f, f.beatUntil) });
    if (f.spec.add && phase >= f.spec.add.atPhase) spawnAdd(f, t);
  }

  function applyHit(f, kind, base, info, split, isTarget = true) {
    if (inBeat(f, t)) {
      // a punch in the beat: a guarded hit at phaseBeatDamageScale, no strain, no poise, no chain advance or refresh, no riposte or double spent
      const damage = blockedDamage(base, cfg.npc.phaseBeatDamageScale);
      out.guardedHits++; out.beatHits++; out.beatDamage += damage; ev('beatHit', { damage, chainN: f.chain.n, chainLast: f.chain.lastLandedAt, strain: f.strain });
      f.hp -= damage;
      if (f.hp <= 0) { killCheck(f); return; }
      const ph = phaseForFraction(f.base.phases, f.hp / f.maxHp);
      if (ph > f.phase) crossPhase(f, ph);
      return;
    }
    if (f.boss && f.doubled && !isStaggered(f, t)) f.doubled = false; // the engine's double lasts the stagger; the old foes' sim keeps it
    let damage = base; let mult = 1; // mult: a riposte or a double, which is not part of the glancing rule's ratio
    const riposte = f.riposte && isStaggered(f, t);
    if (riposte) { mult = cfg.block.parryRiposteMult; damage *= mult; f.riposte = false; }
    const doubled = !riposte && f.doubled; if (doubled) { mult = 2; damage *= 2; f.doubled = false; }
    let guarded = false;
    // a guarded style's own guard, or a reactive guard that is up
    if (!isStaggered(f, t) && (isGuardingStyle(f, t) || t < f.guardUntil)) {
      guarded = true; damage = blockedDamage(damage, t < f.guardUntil ? cfg.npc.reactiveGuardDamageScale : f.style.guardDamageScale);
      const add = cfg.npc.guardStrain[kind];
      f.strain = strainAfter({ value: f.strain, lastAddAt: f.strainAt, now: t, holdMs: cfg.npc.guardStrainHoldMs, drainPerSec: cfg.npc.guardStrainDrainPerSec }) + add; f.strainAt = t;
      if (f.strain >= f.breakAt) { f.strain = 0; f.guardUntil = 0; f.staggerUntil = t + cfg.npc.guardBreakStaggerMs; f.winFrom = f.staggerUntil; f.doubled = true; f.record = null; f.nextWindupAt = Math.max(f.nextWindupAt, f.staggerUntil + 400); }
    }
    let scale = 1;
    const open = info.open || riposte || doubled;
    if (open && f.ring.winding) out.ringWindupHits++;
    if (guarded) { out.guardedHits++; f.chain.lastLandedAt = t; } else if (open || !glancing) {
      out.openHits++; f.chain.lastLandedAt = t;
    } else {
      const c = nextChain(f.chain, t, chainGapMs); if (c.reset) { f.chain.n = 0; out.resets++; }
      scale = glanceScale(f.chain.n, opts.glanceScales || dial.glanceScales); f.chain.n++; f.chain.lastLandedAt = t;
      damage = glancedDamage(damage, scale, info.closed && split, cleaveShare, cfg.player.glancing.minDamage);
      out.glanceHits++; out.glanceDamage += damage;
    }
    if (!guarded && (open || !glancing)) out.fullDamage += damage;
    if (!guarded) { const rr = damage / (base * mult); out.ratioSum += rr; out.ratioN++; if (isTarget) { out.tSum += rr; out.tN++; } else { out.nSum += rr; out.nN++; } }
    f.hp -= damage; f.lastPunchAt = t;
    if (f.hp <= 0) { killCheck(f); return; }
    // a hit that crosses a threshold is a flash hit: no poise stagger, no reactive roll, the crossing clears what they would set
    const ph = f.boss ? phaseForFraction(f.base.phases, f.hp / f.maxHp) : f.phase;
    if (ph > f.phase) { crossPhase(f, ph); return; }
    // poise: a hit in the wind-up adds to the meter; a break staggers and calls the swing off
    if (f.record && t < f.record.windupEnd && f.poiseMax > 0 && !guarded) {
      f.poise = Math.max(0, f.poise - (t - f.poiseAt) / 1000 * cfg.npc.poiseDrainPerSec) + cfg.npc.poiseDamage[kind]; f.poiseAt = t;
      if (f.poise >= f.poiseMax) { f.poise = 0; f.record = null; f.staggerUntil = t + f.staggerMs; f.winFrom = f.staggerUntil; f.nextWindupAt = f.staggerUntil + restAfterSwing({ attackCooldown: f.cooldown, windupMs: f.style.windupMs, swingMs: SWING_MS, style: f.style }); }
    }
    // reactive guard roll. A boss's own guard also counts its hits toward a roll (the guard is held longer and ends in a counter-jab, as in the engine);
    // the older arena_guarded rows keep the calibrated model where a guarded style never rolls
    const ownGuardHit = f.boss && guarded && f.style.guards && !isStaggered(f, t) && t >= f.guardUntil;
    if ((ownGuardHit || (!guarded && !f.style.guards)) && f.reactivity > 0 && !isStaggered(f, t)) {
      f.hits.push(t); f.hits = f.hits.filter((h) => t - h <= cfg.npc.guardHitWindowMs);
      f.rolls = (f.rolls || 0) + 1;
      const r = shouldReactGuard({ hits: f.hits, now: t, afterHits: cfg.npc.guardAfterHits, windowMs: cfg.npc.guardHitWindowMs, reactivity: f.reactivity, cooldownUntil: f.guardCool, rng: seededUnit(f.id, f.rolls) });
      if (r === 'raise' && !f.record) { f.guardUntil = t + cfg.npc.reactiveGuardMs; f.guardCool = t + cfg.npc.reactiveGuardCooldownMs; f.counterAt = f.guardUntil + cfg.npc.counterWindupMs; f.hits = []; } else if (r === 'miss') f.hits = [];
    }
  }

  if (carry) {
    const boss = foes.find((f) => f.boss);
    if (boss) {
      boss.hp = Math.min(boss.hp, carry.bossHp);
      boss.phase = phaseForFraction(boss.base.phases, boss.hp / boss.maxHp); applyWorking(boss, dial, opts);
      if (carry.addSpawned) { spawnAdd(boss, 0); out.addSpawns-- };
    }
  }

  { const b0 = foes.find((f) => f.boss); if (b0) out.startBossHp = b0.hp; }

  // ---- rings (npc-area-attack.js): a wave winds up and lands; the player either stays in it (takes it) or has stepped out
  function ringWindUp(f) {
    if (inBeat(f, t)) out.attacksInBeat++;
    ev('ringStart', { n: f.ring.n + 1, phase: f.phase });
    f.ring.winding = true; f.ring.landAt = t + f.area.windUpMs; f.ring.n++;
    // a foe that steps out of the ring punches the wind-up once it is out and turned (replies lapse when the wave lands)
    if (stepsOut) reads.push({ at: t + RING_STEP_OUT_MS, count: 2, until: f.ring.landAt - PUNCH_LAND_MS });
  }
  function ringTick(f) {
    if (!f.area) return;
    const r = f.ring;
    if (r.winding) {
      if (t < r.landAt) return;
      const hit = !stepsOut;
      if (hit) { takeDamage(f.area.damage); out.ringHits++; out.ringDamage += f.area.damage; }
      if (r.n < f.area.rings) { r.winding = false; ringWindUp(f); return; }
      r.winding = false; r.n = 0; r.lastLandedAt = t; out.waves++; ev('waveLand', {});
      return;
    }
    if (f.record || isStaggered(f, t) || inBeat(f, t)) return;
    if (r.lastLandedAt === null ? t < r.readyAt : t - r.lastLandedAt < f.area.cooldownMs) return;
    r.n = 0; ringWindUp(f);
  }

  // ---- the loop
  for (t = 0; t <= MAX_MS && alive().length; t += stepMs) {
    // foes: landings, windups, counters
    for (const f of alive()) {
      ringTick(f);
      if (f.record && t >= f.record.landAt) landSwing(f);
      if (f.guardUntil && f.guardUntil > 0 && t >= f.guardUntil && t - f.lastPunchAt >= cfg.npc.reactiveGuardIdleMs) f.guardUntil = Math.min(f.guardUntil, t);
      if (f.counterAt !== null && t >= f.counterAt) { f.counterAt = null; if (takesSwings) takeDamage(Math.round(f.dmg * cfg.npc.counterDamageScale)); else takeDamage(blockedDamage(Math.round(f.dmg * cfg.npc.counterDamageScale), cfg.block.damageScale)); }
      if (!f.record && !f.ring.winding && !inBeat(f, t) && !isStaggered(f, t) && t >= f.nextWindupAt && !(t < f.guardUntil)) {
        const holding = foes.filter((o) => o.record && !o.dead).length;
        if (holding < maxAttackers) startWindup(f);
      }
    }
    // the player
    if (takesSwings) { if (t % Math.max(stepMs, Math.round(mashMs / stepMs) * stepMs) === 0) press(); }
    // A deliberate reply (reader or blocker) presses once the player is free, so the press is fresh: a press while the last combo's
    // cross cooldown is still running would queue and be thrown by the timer, which the engine never counts as fresh (that is the
    // masher's case, not a reader's). The plan's "block, then one fresh jab, jab, cross" means exactly this.
    const free = !P.isPunching && !P.queued && P.timer === null && t - P.lastThrow >= (P.lastKind ? recoveryOf(P.lastKind) : 0);
    for (let i = reads.length - 1; i >= 0; i--) if (reads[i].until !== undefined && t > reads[i].until) reads.splice(i, 1);
    for (let i = reads.length - 1; i >= 0; i--) if (t >= reads[i].at && free) { replyLeft = reads[i].count; reads.splice(i, 1); press(); break; }
    if (P.timer !== null && t >= P.timer) { P.timer = null; if (P.queued && !P.isPunching) { P.queued = false; throwPunch(true); } }
    if (P.isPunching && t >= P.landAt) {
      landPunch();
      // the reader's and the blocker's reply: the remaining presses arrive while each punch plays, so they are queued, never fresh
      if (!takesSwings && replyLeft > 0) {
        replyLeft--;
        if (replyLeft > 0) { notePress(); P.queued = true; scheduleTimer(Math.max(t, P.lastThrow + recoveryOf(P.lastKind))); }
      }
    }
    if (out.ko) break;
  }
  out.timeMs = t; out.ko = out.ko || out.hpTaken >= 100;
  const boss = foes.find((f) => f.boss);
  if (boss) { out.finalConfig = { style: boss.style.name, windupMs: boss.style.windupMs, recoveryMs: boss.style.recoveryMs, restRecoveryMs: boss.style.restRecoveryMs ?? null, cooldown: boss.cooldown, dmg: boss.dmg, ring: boss.area, breakAt: boss.breakAt, reactivity: boss.reactivity, poiseMax: boss.poiseMax };
    out.bossHpLeft = Math.max(0, boss.hp); out.phase = boss.phase; out.addSpawned = boss.addSpawned; }
  return out;
}

/** Means over seeds 0..runs-1. */
export function cell(opts, runs = 120) {
  const acc = { timeMs: 0, hpTaken: 0, swingsLanded: 0, openHits: 0, glanceHits: 0, resets: 0, glanceDamage: 0, glanceCount: 0, fullDamage: 0, ko: 0, landings: 0, beatDamage: 0, beatHits: 0, waves: 0, ringHits: 0, crossings: 0, addSpawns: 0, attempts: 0, barHp: 0, ratioSum: 0, ratioN: 0, tSum: 0, tN: 0, nSum: 0, nN: 0 };
  for (let s = 0; s < runs; s++) {
    const r = simulate({ ...opts, seed: s });
    for (const k of Object.keys(acc)) acc[k] += k === 'ko' ? (r.ko ? 1 : 0) : (k === 'glanceCount' ? r.glanceHits : (r[k] ?? (k === 'attempts' ? 1 : k === 'barHp' ? r.hpTaken : 0)));
  }
  for (const k of Object.keys(acc)) acc[k] /= runs;
  acc.openShare = acc.openHits + acc.glanceHits > 0 ? acc.openHits / (acc.openHits + acc.glanceHits) : 1;
  acc.targetOverFull = acc.tN > 0 ? acc.tSum / acc.tN : 1; acc.neighbourOverFull = acc.nN > 0 ? acc.nSum / acc.nN : 1;
  acc.perLandingOverFull = acc.ratioN > 0 ? acc.ratioSum / acc.ratioN : 1; // mean damage per unguarded landing over its full value
  return acc;
}

/**
 * Neighbour values for the tide sim (lodge-tide-sim.test.mjs), standard difficulty, crowd cleaveShare CROWD_CLEAVE, the neighbour in the cone for
 * CONE_SHARE of the punches (a neighbour always in the cone would read lower and understate its damage). Each is a mean damage per landing over its
 * full value: MASH_TARGET a masher's target, MASH_NEIGHBOUR a masher's neighbour, READ_NEIGHBOUR a reader's neighbour.
 */
export const CONE_SHARE = 0.5;
let neighbourCache = null;
export function neighbourValues(runs = 120) {
  if (neighbourCache) return neighbourCache;
  const base = { foes: GROUPS.crowd_pair, cleaveShare: CROWD_CLEAVE, coneShare: CONE_SHARE };
  const mash = cell({ ...base, policy: 'mash' }, runs);
  const read = cell({ ...base, policy: 'read' }, runs);
  neighbourCache = { MASH_TARGET: mash.targetOverFull, MASH_NEIGHBOUR: mash.neighbourOverFull, READ_NEIGHBOUR: read.neighbourOverFull };
  return neighbourCache;
}
