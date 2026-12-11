// The cycle sim for open hits and glancing hits (SLICE_COMBO_PLAN "Cycle sim (G6)"). Pure and deterministic: a seed fixes every roll.
// One or two foes against one player, stepped at STEP_MS (20 fps) with landing jitter and mash whiffs. It imports the real rules
// (glancing-hits.js, fight-styles.js, combat-config.js) and models only the cycle: it leaves out push, walking and reach.
// Used by test/js/glancing-cycle-sim.test.mjs and test/js/lodge-tide-sim.test.mjs. No tests of its own.
import { COMBAT_CONFIG } from '../../../public/break_escape/js/config/combat-config.js';
import {
  resolveFightStyle, resolvePoise, resolveStaggerMs, resolveGuardReactivity, restAfterSwing, restJitterFactor, seededUnit,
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

function makeFoe(spec, idx, dial, hostileOverrides) {
  const style = resolveFightStyle(spec.style);
  const id = `${spec.id || spec.style}_${idx}`;
  return {
    id, spec, style, hp: spec.hp, dmg: Math.round(spec.dmg * dial.damage),
    poiseMax: resolvePoise(style, {}, dial.poise), poise: 0, poiseAt: 0, staggerMs: resolveStaggerMs(style, {}),
    reactivity: resolveGuardReactivity(style, {}, dial.guardReactivity),
    openMs: hostileOverrides?.openAfterSwingMs ?? dial.openAfterSwingMs,
    count: 0, record: null, nextWindupAt: 300, staggerUntil: 0, winFrom: null, riposte: false, doubled: false,
    chain: { n: 0, lastLandedAt: null }, hits: [], guardUntil: 0, guardCool: 0, lastPunchAt: -1e9, counterAt: null,
    strain: 0, strainAt: 0, guardEnd: 0, dead: false, t: { open: 0, glance: 0, guarded: 0, resets: 0 }
  };
}

const isGuardingStyle = (f, t) => f.style.guards && !f.record && t >= (f.winFrom ?? 0) + f.style.recoveryMs && t >= f.staggerUntil;
const isStaggered = (f, t) => t < f.staggerUntil;
function windowLen(f) { return Math.max(f.style.recoveryMs || 0, f.openMs || 0); }
function isOpenNow(f, t) {
  if (f.dead || f.record) return false;
  if (isStaggered(f, t)) return true;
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
  const {
    foes: foeKeys, policy = 'mash', difficulty = 'standard', seed = 0, glancing = true, comboCredit = true, queuedFresh = false,
    mashMs = 140, whiff = policy === 'mash' ? 0.08 : 0, coneShare = 1, stepMs = STEP_MS, jitterMs = stepMs === STEP_MS ? 50 : 0
  } = opts;
  const dial = COMBAT_CONFIG.fightDifficulty[difficulty];
  const cfg = COMBAT_CONFIG;
  const chainGapMs = opts.chainGapMs ?? cfg.player.glancing.chainGapMs;
  const cleaveShare = opts.cleaveShare ?? dial.cleaveShare;
  const maxAttackers = opts.maxAttackers ?? dial.maxAttackers;
  const foes = foeKeys.map((k, i) => makeFoe({ id: k, ...FOES[k] }, i, dial, opts));
  const P = { hp: 0, isPunching: false, queued: false, timer: null, lastThrow: -1e9, lastKind: null, lastEnded: -1e9, comboStep: -1, thrownSeq: 0, armed: false, carry: null, rec: null, landAt: null, n: 0, thrown: 0 };
  const out = { timeMs: 0, hpTaken: 0, swingsLanded: 0, openHits: 0, glanceHits: 0, guardedHits: 0, resets: 0, landings: 0, glanceDamage: 0, fullDamage: 0, ko: false, punches: 0, ratioSum: 0, ratioN: 0, tSum: 0, tN: 0, nSum: 0, nN: 0 };
  const alive = () => foes.filter((f) => !f.dead);
  const recoveryOf = (kind) => (cfg.interactionModes[kind] || cfg.interactionModes.jab).cooldown;
  const dmgOf = (kind) => cfg.interactionModes[kind].damage;
  const presses = []; // [time] of pending scripted presses
  const pressLog = []; let pressSeq = 0; // every real press, for the lone-press rule
  const lonePressMs = opts.lonePressMs ?? dial.lonePressMs ?? 0;
  const reads = []; // reader/blocker: foes whose swing landed, awaiting the reply
  let t = 0;
  let replyLeft = 0; // punches the reader/blocker still has to throw in this reply

  function takeDamage(d) { out.hpTaken += d; if (out.hpTaken >= 100) out.ko = true; }

  function killCheck(f) { if (f.hp <= 0) { f.dead = true; f.record = null; } }

  function startWindup(f) {
    f.record = { startAt: t, windupEnd: t + f.style.windupMs, landAt: t + f.style.windupMs + SWING_MS, cancelled: false };
    f.winFrom = null;
  }

  function landSwing(f) {
    f.record = null; f.count++;
    const rest = restAfterSwing({ attackCooldown: f.spec.cooldown, windupMs: f.style.windupMs, swingMs: SWING_MS, style: f.style, jitter: restJitterFactor(f.id, f.count, cfg.npc.restJitter) });
    f.winFrom = t; f.nextWindupAt = t + rest;
    out.swingsLanded++;
    if (policy === 'mash') { takeDamage(f.dmg); return; }
    if (policy === 'read') {
      // a perfect parry: no damage, the foe is staggered, the reply starts 150 to 350 ms later
      f.staggerUntil = t + cfg.block.parryStaggerMs; f.riposte = true; f.winFrom = f.staggerUntil; f.nextWindupAt = Math.max(f.nextWindupAt, f.staggerUntil + 400);
      out.swingsLanded--;
      scheduleReply(f, 3);
      return;
    }
    // block-combo, block-one: the block takes a share; a guard-break-free burst follows
    takeDamage(blockedDamage(f.dmg, cfg.block.damageScale));
    scheduleReply(f, policy === 'block-one' ? 1 : 3);
  }

  function scheduleReply(f, count) {
    const delay = 150 + Math.floor(rng(seed, `reply${f.id}${f.count}`) * 200);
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
    const whiffRate = policy === 'mash' ? whiff : (opts.readWhiff || 0);
    const missed = whiffRate > 0 && rng(seed, `whiff${P.n}`) < whiffRate;
    if (!missed) {
      const live = alive();
      const hits = [];
      if (live.length) hits.push(live[0]);
      for (const o of live.slice(1)) if (coneShare >= 1 || rng(seed, `cone${P.n}${o.id}`) < coneShare) hits.push(o);
      const info = new Map(); let closed = 0;
      for (const f of hits) {
        const open = punchIsOpen({ openAtLanding: isOpenNow(f, t), fresh: rec.fresh, openAtThrow: rec.snapshotOpen.has(f.id), carried: !!rec.carryOpen && rec.carryOpen.has(f.id) });
        if (opts.trace) opts.trace({ t, kind, fresh: rec.fresh, atThrow: rec.snapshotOpen.has(f.id), carried: !!rec.carryOpen && rec.carryOpen.has(f.id), atLanding: isOpenNow(f, t), staggered: isStaggered(f, t), open, winFrom: f.winFrom, nextWindupAt: f.nextWindupAt, hasRecord: !!f.record });
        const guarding = isGuardingStyle(f, t) || t < f.guardUntil;
        const c = !open && !guarding; if (c) closed++;
        info.set(f.id, { open, closed: c });
      }
      const split = cleaveSplit(closed);
      hits.forEach((f, i) => applyHit(f, kind, base, info.get(f.id), split, i === 0));
    }
    if (P.queued) scheduleTimer(Math.max(t, P.lastThrow + recoveryOf(P.lastKind))); // finishPunch: keep the queued press, the timer throws it
  }

  function applyHit(f, kind, base, info, split, isTarget = true) {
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
      const breakAt = f.style.guards ? cfg.npc.guardBreakAtGuarded : cfg.npc.guardBreakAtReactive;
      if (f.strain >= breakAt) { f.strain = 0; f.guardUntil = 0; f.staggerUntil = t + cfg.npc.guardBreakStaggerMs; f.winFrom = f.staggerUntil; f.doubled = true; f.record = null; f.nextWindupAt = Math.max(f.nextWindupAt, f.staggerUntil + 400); }
    }
    let scale = 1;
    const open = info.open || riposte || doubled;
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
    // poise: a hit in the wind-up adds to the meter; a break staggers and calls the swing off
    if (f.record && t < f.record.windupEnd && f.poiseMax > 0 && !guarded) {
      f.poise = Math.max(0, f.poise - (t - f.poiseAt) / 1000 * cfg.npc.poiseDrainPerSec) + cfg.npc.poiseDamage[kind]; f.poiseAt = t;
      if (f.poise >= f.poiseMax) { f.poise = 0; f.record = null; f.staggerUntil = t + f.staggerMs; f.winFrom = f.staggerUntil; f.nextWindupAt = f.staggerUntil + restAfterSwing({ attackCooldown: f.spec.cooldown, windupMs: f.style.windupMs, swingMs: SWING_MS, style: f.style }); }
    }
    // reactive guard roll
    if (!guarded && f.reactivity > 0 && !f.style.guards && !isStaggered(f, t)) {
      f.hits.push(t); f.hits = f.hits.filter((h) => t - h <= cfg.npc.guardHitWindowMs);
      f.rolls = (f.rolls || 0) + 1;
      const r = shouldReactGuard({ hits: f.hits, now: t, afterHits: cfg.npc.guardAfterHits, windowMs: cfg.npc.guardHitWindowMs, reactivity: f.reactivity, cooldownUntil: f.guardCool, rng: seededUnit(f.id, f.rolls) });
      if (r === 'raise' && !f.record) { f.guardUntil = t + cfg.npc.reactiveGuardMs; f.guardCool = t + cfg.npc.reactiveGuardCooldownMs; f.counterAt = f.guardUntil + cfg.npc.counterWindupMs; f.hits = []; } else if (r === 'miss') f.hits = [];
    }
  }

  // ---- the loop
  for (t = 0; t <= MAX_MS && alive().length; t += stepMs) {
    // foes: landings, windups, counters
    for (const f of alive()) {
      if (f.record && t >= f.record.landAt) landSwing(f);
      if (f.guardUntil && f.guardUntil > 0 && t >= f.guardUntil && t - f.lastPunchAt >= cfg.npc.reactiveGuardIdleMs) f.guardUntil = Math.min(f.guardUntil, t);
      if (f.counterAt !== null && t >= f.counterAt) { f.counterAt = null; if (policy === 'mash') takeDamage(Math.round(f.dmg * cfg.npc.counterDamageScale)); else takeDamage(blockedDamage(Math.round(f.dmg * cfg.npc.counterDamageScale), cfg.block.damageScale)); }
      if (!f.record && !isStaggered(f, t) && t >= f.nextWindupAt && !(t < f.guardUntil)) {
        const holding = foes.filter((o) => o.record && !o.dead).length;
        if (holding < maxAttackers) startWindup(f);
      }
    }
    // the player
    if (policy === 'mash') { if (t % Math.max(stepMs, Math.round(mashMs / stepMs) * stepMs) === 0) press(); }
    // A deliberate reply (reader or blocker) presses once the player is free, so the press is fresh: a press while the last combo's
    // cross cooldown is still running would queue and be thrown by the timer, which the engine never counts as fresh (that is the
    // masher's case, not a reader's). The plan's "block, then one fresh jab, jab, cross" means exactly this.
    const free = !P.isPunching && !P.queued && P.timer === null && t - P.lastThrow >= (P.lastKind ? recoveryOf(P.lastKind) : 0);
    for (let i = reads.length - 1; i >= 0; i--) if (t >= reads[i].at && free) { replyLeft = reads[i].count; reads.splice(i, 1); press(); break; }
    if (P.timer !== null && t >= P.timer) { P.timer = null; if (P.queued && !P.isPunching) { P.queued = false; throwPunch(true); } }
    if (P.isPunching && t >= P.landAt) {
      landPunch();
      // the reader's and the blocker's reply: the remaining presses arrive while each punch plays, so they are queued, never fresh
      if (policy !== 'mash' && replyLeft > 0) {
        replyLeft--;
        if (replyLeft > 0) { notePress(); P.queued = true; scheduleTimer(Math.max(t, P.lastThrow + recoveryOf(P.lastKind))); }
      }
    }
    if (out.ko) break;
  }
  out.timeMs = t; out.ko = out.ko || out.hpTaken >= 100;
  return out;
}

/** Means over seeds 0..runs-1. */
export function cell(opts, runs = 120) {
  const acc = { timeMs: 0, hpTaken: 0, swingsLanded: 0, openHits: 0, glanceHits: 0, resets: 0, glanceDamage: 0, glanceCount: 0, fullDamage: 0, ko: 0, landings: 0, ratioSum: 0, ratioN: 0, tSum: 0, tN: 0, nSum: 0, nN: 0 };
  for (let s = 0; s < runs; s++) {
    const r = simulate({ ...opts, seed: s });
    for (const k of Object.keys(acc)) acc[k] += k === 'ko' ? (r.ko ? 1 : 0) : (k === 'glanceCount' ? r.glanceHits : r[k]);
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
