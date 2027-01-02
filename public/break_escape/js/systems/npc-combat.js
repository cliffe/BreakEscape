/**
 * NPC Combat System
 * Handles NPC attacks on the player
 */

import { COMBAT_CONFIG } from '../config/combat-config.js';
import { applyKnockback } from '../utils/knockback.js';
import { getNPCDirection } from './npc-sprites.js';
import { playerCanBeAttacked, attackHeldByGrace, attacksPausedByUI, minigameBlocksAttacks, ATTACK_RESUME_GRACE_MS } from './npc-attack-guard.js';
import { feetClear, playerFeet, doorGapRects } from './interaction-walls.js';
import { overheadLift } from '../utils/constants.js';
import { animRemainingMs } from './parry.js';
import { punishWindow, inWindow, nextChain } from './glancing-hits.js';
import { AttackTokens, resolveMaxAttackers, holdDistance, holdSpot, inAnyRect } from './attack-tokens.js';
import { hitStop, parryFeedback } from './combat-feedback.js';
import { resolveFightStyle, npcIsGuarding, blockedDamage, blockedHit, facingCovers, resolvePoise, resolveStaggerMs, restAfterSwing, restJitterFactor, resolveGuardReactivity, resolveGuardBreakAt, shouldReactGuard, strainAfter, npcGuardMode, guardsAtAll, coverUpSkipped } from './fight-styles.js';
import { CombatEvents } from '../events/combat-events.js';
import { isGone } from '../utils/phaser-alive.js';

const HOLD_FRESH_MS = 400;   // a waiter or a spot claim not renewed for this long is forgotten
const HOLD_LET_IN_MS = 1500; // a waiter let in that has not swung by now stops holding the queue
const HOLD_SPACING_PX = 26;  // waiters keep this far from each other's hold spots
const COVER_UP_LATE_MS = 200; // a window-end cover-up noticed later than this is dropped

const HIT_COMPASS = {
  'down': 'south', 'up': 'north', 'left': 'west', 'right': 'east',
  'down-left': 'south-west', 'down-right': 'south-east',
  'up-left': 'north-west', 'up-right': 'north-east'
};

/** The player's hit animation key for a facing ('down', 'up-left', ...): hit_south, hit_north-west, ... */
export function playerHitAnimKey(direction) {
  return `hit_${HIT_COMPASS[direction] || 'south'}`;
}

/** The animation to resume after a hit: walk if moving, else idle; null when neither exists. */
export function playerResumeAnimKey(isMoving, direction, exists) {
  const dir = direction || 'down';
  const candidates = isMoving ? [`walk-${dir}`, `walk-${dir.replace('left', 'right')}`, `idle-${dir}`] : [`idle-${dir}`];
  return candidates.find(exists) || null;
}

/** True when the NPC's feet and the player's feet share a room (or an open doorway) with no wall between. */
export function npcReachesPlayer(npcSprite) {
  const bc = npcSprite?.body?.center;
  const half = npcSprite?.body?.halfHeight;
  const a = bc && Number.isFinite(bc.x)
    ? { x: bc.x, y: bc.y, half, fallback: npcSprite.roomId }
    : { x: npcSprite.x, y: npcSprite.y, fallback: npcSprite.roomId };
  return feetClear(a, playerFeet(window.player));
}

/**
 * The attacker as the player's health system records it, so a knockout can say who did it.
 * The name is the NPC's display name from the scenario (plain text; the KO screen sets it
 * with textContent). Without a name the knockout screen keeps its generic line.
 */
export function attackerSource(npcId) {
  const npc = window.npcManager?.getNPC?.(npcId);
  const src = { npcId, name: npc?.displayName || null };
  if (npc?.roleLabel === true) src.roleLabel = true;
  return src;
}

/** The fixed shape of the debug counters (the probe JSON is the same in every slice). */
export const OUTCOME_KEYS = ['started', 'landed', 'blocked', 'parried', 'cancelledByHit', 'cancelledByPoise',
  'cancelledByGuardBreak', 'cancelledByPhase', 'missedRange', 'missedWall', 'pausedByUI', 'heldByGrace', 'timeout'];
const CANCEL_REASON_KEYS = {
  hit: 'cancelledByHit', poise: 'cancelledByPoise', guardBreak: 'cancelledByGuardBreak', phase: 'cancelledByPhase',
  parry: 'parried', ko: 'cancelledByHit', ui: 'pausedByUI', grace: 'heldByGrace', timeout: 'timeout', range: 'missedRange', wall: 'missedWall'
};
export function emptyOutcomes() {
  return Object.fromEntries(OUTCOME_KEYS.map((k) => [k, 0]));
}

const DEFAULT_SWING_MS = 750; // a 6-frame swing at 8 fps
const styleCopies = new WeakMap(); // working hostile config -> its per-NPC fight style (a speed cache only)

export class NPCCombat {
  /** Can this NPC's blow land on the player now? (the chase code keeps closing in when it can't) */
  canReachPlayer(npcSprite) {
    return window.player ? npcReachesPlayer(npcSprite) : true;
  }

  constructor(scene) {
    this.scene = scene;
    // Scene-time clocks (the game menu's pause freezes them): when an NPC may wind up again, when its recovery
    // ends (guards again after), how long it is staggered for, its poise meter, its first arrival in range,
    // the swing length it last played and how many attacks it has started (the seed of the rest jitter)
    this.restUntil = new Map();
    this.staggeredUntil = new Map();
    this.riposteUntil = new Map(); // npcId -> scene time until which the player's next punch is a riposte (slice 4)
    this.poise = new Map(); // npcId -> { value, at }
    this.firstArrivalAt = new Map();
    this.swingMs = new Map();
    this.attackCount = new Map();
    // Boss phase beat (hostile-phases.js): two scene-time deadlines per NPC, never a flag, so nothing can leave it stuck
    this.beatFrom = new Map();
    this.beatUntil = new Map();
    // A crossing during a committed melee wind-up or swing leaves the swing alone; the beat waits here until it resolves
    this.beatPending = new Set();
    this.lastPushAt = new Map();
    // Reactive guard and guard strain (slice 3), all in scene time
    this.reactiveGuardUntil = new Map(); // npcId -> when its reactive guard ends
    this.reactiveGuardCooldownUntil = new Map();
    this.hitHistory = new Map();         // npcId -> scene times of recent hits (while it was not attacking)
    this.lastPunchAt = new Map();        // npcId -> scene time of the last punch that landed on it
    this.guardRaisedAt = new Map();      // npcId -> when its reactive guard rose (holdMaxMs counts from here)
    this.guardHits = new Map();          // npcId -> punches taken on the reactive guard now up
    this.openCarryUntil = new Map();     // npcId -> hits before this time count as open (a combo begun on an open foe)
    this.guardHitsBase = new Map();      // npcId -> guardHits at the raise after the raising punch (more means it was punched into)
    this.hitsSinceSwing = new Map();     // npcId -> punches landed on it since its last ordinary swing began
    this.swingCycle = new Map();         // npcId -> ordinary swings started (the cycle a cover-up belongs to)
    this.coverCycle = new Map();         // npcId -> { cycle, at }: the cycle and time of its last cover-up
    this.coverChecked = new Map();       // npcId -> the punishEnd whose window-end cover-up was already decided
    this.guardDroppedAt = new Map();     // npcId -> when a covered-up guard last dropped on its time or the player going idle
    this.counterDueAt = new Map();       // npcId -> when its guard dropped and a counter-jab is owed
    this.dropOpenUntil = new Map();      // npcId -> open until then after a guard dropped with no counter
    this.shieldRedAt = new Map();        // npcId -> when its shield turned red (a counter owed)
    this.guardHeld = new Set();          // npcIds pressed on red: nothing breaks that guard or its counter
    this.strain = new Map();             // npcId -> { value, lastAddAt }
    this.doublePunchUntil = new Map();   // npcId -> the next punch does double damage until this time (after a guard break)
    this.events = new Map();             // npcId -> { guardsRaised, guardedHits, guardBreaks, counters } (debug counters)
    // Open hits and glancing hits (glancing-hits.js), in scene time and in memory only: when a swing or stagger last ended
    // (the punish window starts there, or at the end of a later stagger), the glancing chain of each foe and the debug counters
    this.punishEnd = new Map();   // npcId -> scene time a swing really ended (landed, missed, cut short) or a stagger began
    this.glanceChain = new Map(); // npcId -> { n, lastLandedAt }
    this.glanceCounts = new Map(); // npcId -> { openHits, glanceHits, guardedHits, maxChain, chainResets, cleaveGlances, windupHits }
    this.npcAttacking = new Set(); // Track NPCs currently in attack animation
    this.lastMinigameOpenAt = 0; // When a minigame was last seen open (7.1b grace)
    this.npcOpenUntil = new Map(); // npcId -> scene time its recovery ends (guards again after)
    this.restOpenUntil = new Map(); // npcId -> scene time an area attack's rest ends: open at least until then
    // One record per attack in flight: npcId -> { id, kind, phase: 'windup' | 'swing', windupTimer,
    // safetyTimer, landTimer, onComplete, animSprite, startedAt, landAt }. Every way an attack stops
    // early goes through cancelAttack, so no timer or listener of a dead attack can land damage.
    this.attacks = new Map();
    this.attackSeq = 0;
    // The token-less hold (slice 5): who is waiting since when, who is mid step-back, and the spot each waiter claims
    this.waitSince = new Map();   // npcId -> { since, seenAt } scene ms; stale after HOLD_FRESH_MS without a holdPlan call
    this.holdStepping = new Set(); // npcId -> stepping back to the ring (hysteresis: it keeps going until it reaches it)
    this.holdClaims = new Map();  // npcId -> { x, y, seenAt }
    // Attack tokens (slice 5): at most maxAttackers authored fighters hold a melee wind-up at once. The count is read
    // every time, so the Story toggle applies at once; a scenario's combat.maxAttackers wins over the dial.
    this.attackTokens = new AttackTokens({
      getMax: () => resolveMaxAttackers({
        storyToggle: window.beStoryMode === true,
        dialName: window.npcHostileSystem?.fightDifficulty?.() || 'standard',
        scenarioValue: window.gameScenario?.combat?.maxAttackers,
        dialValue: COMBAT_CONFIG.fightDifficulty?.[window.npcHostileSystem?.fightDifficulty?.() || 'standard']?.maxAttackers
      }),
      hasOpenRecord: (id) => this.attacks.has(id),
      recordKey: (id) => this.attacks.get(id)?.id,
      listOpenMelee: () => [...this.attacks].filter(([id, r]) => r.kind === 'melee' && this.needsToken(id)).map(([id]) => id),
      now: () => this.sceneNow()
    });
    // Debug counters: npcId -> one fixed shape, each attack counted once when its record closes.
    this.outcomes = new Map();

    console.log('✅ NPC combat system initialized');
  }

  /** Scene time in ms (falls back to the wall clock for a scene with no clock). */
  sceneNow() {
    return this.scene?.time?.now ?? Date.now();
  }

  /** The attack record of an NPC, or null. */
  attackRecord(npcId) {
    return this.attacks.get(npcId) || null;
  }

  /** In the melee wind-up (the "!" is up, nothing has swung yet). A ring wind-up is not a melee wind-up. */
  isInWindup(npcId) {
    return this.attacks.get(npcId)?.phase === 'windup' && !window.npcAreaAttacks?.isWindingUp?.(npcId);
  }

  /** In the swing (the attack animation or its fallback is running). */
  isInSwing(npcId) {
    return this.attacks.get(npcId)?.phase === 'swing' && !window.npcAreaAttacks?.isWindingUp?.(npcId);
  }

  /** The counters of an NPC (a copy), with every key present. */
  outcomesFor(npcId) {
    return { ...(this.outcomes.get(npcId) || emptyOutcomes()) };
  }

  /** Zero the counters of one NPC, or of all with no id. */
  resetOutcomes(npcId) {
    if (npcId) { this.outcomes.delete(npcId); this.events.delete(npcId); }
    else { this.outcomes.clear(); this.events.clear(); }
  }

  countOutcome(npcId, key) {
    if (!OUTCOME_KEYS.includes(key)) return;
    let c = this.outcomes.get(npcId);
    if (!c) { c = emptyOutcomes(); this.outcomes.set(npcId, c); }
    c[key] += 1;
  }

  /**
   * Take the record out of the map and stop everything it scheduled: the wind-up timer, the safety
   * timer, the fallback landing timer and the animationcomplete listener. Returns the record, or null.
   */
  detachAttack(npcId) {
    const rec = this.attacks.get(npcId);
    if (!rec) return null;
    this.attacks.delete(npcId);
    this.attackTokens.release(npcId); // every way a record closes comes through here
    rec.windupTimer?.remove?.();
    rec.safetyTimer?.remove?.();
    rec.landTimer?.remove?.();
    if (rec.onComplete && rec.animSprite?.off) rec.animSprite.off('animationcomplete', rec.onComplete);
    rec.windupTimer = rec.safetyTimer = rec.landTimer = rec.onComplete = null;
    return rec;
  }

  /**
   * The single route for an attack that stops early (a punch that interrupts the swing, and later
   * poise, guard breaks, parries, phase changes). Hides the telegraph, drops every timer and listener,
   * counts the outcome under `reason` and opens the NPC's recovery.
   * @param {string} npcId
   * @param {string} reason 'hit' | 'ko' | 'poise' | 'guardBreak' | 'phase' | 'ui' | 'grace' | 'timeout' | 'range' | 'wall'
   * @returns {boolean} whether there was an attack to cancel
   */
  cancelAttack(npcId, reason = 'phase') {
    if (window.attackTelegraph && typeof window.attackTelegraph.hide === 'function') {
      window.attackTelegraph.hide(npcId);
    }
    this.clearBeatTimes(npcId); // an attack called off leaves no running beat behind (a waiting one starts in endAttack)
    if (reason === 'ko') this.beatPending.delete(npcId); // a knocked-out boss gets no beat
    const rec = this.detachAttack(npcId);
    if (rec) this.countOutcome(npcId, CANCEL_REASON_KEYS[reason] || 'cancelledByPhase');
    // A swing called off for range, wall, ui, timeout or phase earned no punish window; a hit, poise break, guard break or KO did
    if (rec && (reason === 'hit' || reason === 'poise' || reason === 'guardBreak' || reason === 'ko')) this.punishEnd.set(npcId, this.sceneNow());
    this.endAttack(npcId);
    return !!rec;
  }

  /**
   * A punch interrupted a swing in progress (the hit animation replaced the attack animation).
   * Intended (R1 m3): the NPC is free to move from the hit, not from the end of its flinch. For an authored
   * fighter the rest runs from the cancel (restAfterSwing); for a bystander the cooldown runs from the
   * wind-up start, as it always did.
   */
  cancelSwingOnHit(npcId) {
    if (this.attacks.get(npcId)?.phase !== 'swing') return false;
    return this.cancelAttack(npcId, 'hit');
  }

  /**
   * The NPC's fight style (fight-styles.js), from behavior.hostile.fightStyle.
   * @param {string} npcId
   */
  styleFor(npcId) {
    const hostile = window.npcBehaviorManager?.getBehavior?.(npcId)?.config?.hostile;
    const style = resolveFightStyle(hostile?.fightStyle);
    if (!hostile || (typeof hostile.windupScale !== 'number' && typeof hostile.recoveryMs !== 'number')) return style;
    // A boss phase's windupScale and recoveryMs make a per-NPC copy (the shared styles are never written to). The copy is
    // kept while the working config is the same object; a crossing installs a new one and so a fresh copy.
    let copy = styleCopies.get(hostile);
    if (copy) return copy;
    copy = { ...style, restRecoveryMs: style.recoveryMs };
    if (typeof hostile.windupScale === 'number' && style.windupMs) copy.windupMs = Math.round(style.windupMs * hostile.windupScale);
    if (typeof hostile.recoveryMs === 'number') copy.recoveryMs = hostile.recoveryMs;
    styleCopies.set(hostile, copy);
    return copy;
  }

  /** Is the NPC inside a boss phase change's beat (beatFrom <= now < beatUntil)? */
  inPhaseBeat(npcId) {
    const from = this.beatFrom.get(npcId);
    const until = this.beatUntil.get(npcId);
    if (from === undefined || until === undefined) return false;
    const now = this.sceneNow();
    return from <= now && now < until;
  }

  /**
   * Is the NPC still inside its reveal grace? hostile.revealGraceMs (ms, scene time) counts from state.hostileSinceAt,
   * stamped by npc-hostile.js when the NPC turns hostile or a restored hostile's sprite appears. Ends early once it
   * has started an attack. No grace set, or no stamp, is no hold (today's behaviour).
   */
  inRevealGrace(npcId, state, now = this.sceneNow()) {
    const config = window.npcBehaviorManager?.getBehavior?.(npcId)?.config;
    const g = config?.hostile?.revealGraceMs ?? config?.hostileBase?.revealGraceMs;
    if (!(typeof g === 'number' && g > 0)) return false;
    if (this.attackCount.get(npcId)) return false;
    const since = state?.hostileSinceAt;
    if (typeof since !== 'number') return false;
    return now - since < g;
  }

  /** Forget an NPC's phase beat, running or waiting for a swing to resolve (calm, respawn, a leash return). */
  clearBeat(npcId) {
    this.clearBeatTimes(npcId);
    this.beatPending.delete(npcId);
  }

  /** Forget the running beat's two deadlines only (cancelAttack: a beat waiting for the swing to resolve stays). */
  clearBeatTimes(npcId) {
    this.beatFrom.delete(npcId);
    this.beatUntil.delete(npcId);
  }

  /** Start a beat at `now` (after any stagger the boss is in); the rest runs at least to its end. */
  startBeat(npcId, now) {
    const from = Math.max(now, this.staggeredUntil.get(npcId) || 0);
    this.beatFrom.set(npcId, from);
    this.beatUntil.set(npcId, from + COMBAT_CONFIG.npc.phaseBeatMs);
    this.restUntil.set(npcId, Math.max(this.restUntil.get(npcId) ?? 0, from + COMBAT_CONFIG.npc.phaseBeatMs));
  }

  /**
   * The swing a crossing waited for has resolved (landed, blocked, parried, missed or called off): start the beat now.
   * Nothing starts on a boss that is knocked out or no longer hostile (dormant, calmed), and nothing while a swing is still open.
   */
  startPendingBeat(npcId) {
    if (!this.beatPending.has(npcId) || this.attacks.has(npcId)) return;
    this.beatPending.delete(npcId);
    const st = window.npcHostileSystem?.getState?.(npcId);
    if (!st || !st.isHostile || st.isKO) return;
    this.startBeat(npcId, this.sceneNow());
  }

  /**
   * A live phase crossing, after the engine has installed the new phase's numbers: call off a ring wind-up (its
   * cooldown starts over), owe no counter-jab, close the punish window, give the feedback and start the beat.
   * A melee wind-up or swing already committed is NOT called off: it resolves with the stats it started with, and
   * the beat starts when it does (beatPending, started by endAttack; dropped on KO or calm, not hostile).
   * Callers that remove or hide the boss (room dormancy, etc.) start it at once, which is harmless because restUntil only extends.
   * The beat is not restarted or extended when one is running or waiting (two thresholds in one hit, or a hit
   * during the beat). A boss already staggered keeps that stagger: the beat starts when it ends, in place of the punish window.
   * @param {string} npcId
   * @param {{ tint: (number|null) }} opts the phase's tint, or null for a white flash
   */
  phaseCrossed(npcId, { tint = null } = {}) {
    const now = this.sceneNow();
    const sprite = window.npcBehaviorManager?.getBehavior?.(npcId)?.sprite;
    // cancelAttack forgets a beat, so a running or waiting one is put back after it
    const running = this.beatUntil.get(npcId);
    const runningFrom = this.beatFrom.get(npcId);
    // A committed melee wind-up or swing is not called off: it resolves as normal, with the stats it started with,
    // and the beat starts when it does (endAttack). A ring wind-up is still cancelled below.
    const committed = this.attacks.has(npcId) && !window.npcAreaAttacks?.isWindingUp?.(npcId);
    if (!committed) this.cancelAttack(npcId, 'phase');
    window.npcAreaAttacks?.cancel?.(npcId, sprite, { restartCooldown: true });
    this.punishEnd.delete(npcId);
    this.restOpenUntil.delete(npcId);
    this.counterDueAt.delete(npcId);
    this.dropReactiveGuard(npcId, 'beat', false);
    if (running !== undefined && now < running) {
      this.beatFrom.set(npcId, runningFrom);
      this.beatUntil.set(npcId, running);
    } else if (committed) {
      this.beatPending.add(npcId); // one beat however many thresholds the hit crossed
    } else {
      this.startBeat(npcId, now);
    }
    if (sprite && !isGone(sprite)) {
      hitStop([sprite], COMBAT_CONFIG.npc.phaseHitStopMs, null, { timeApi: this.scene?.time, paused: attacksPausedByUI() });
      if (typeof tint !== 'number') window.spriteEffects?.flashTint?.(sprite, 0xffffff, 120);
    }
  }

  /**
   * Whether the NPC has its guard up: a guarding style that is hostile,
   * standing (not walking in), not winding up or swinging, and past its recovery.
   * @param {string} npcId
   */
  isGuarding(npcId) {
    const state = window.npcHostileSystem?.getState?.(npcId);
    if (!state?.isHostile || state.isKO) return false;
    if (this.isStaggered(npcId) || window.npcAreaAttacks?.isResting?.(npcId)) return false;
    // A reactive guard (slice 3) works for any style
    return this.reactiveGuardActive(npcId) || this.ownGuardUp(npcId);
  }

  /** Is the NPC's reactive guard up now? It drops on its time, 650 ms after the player's last punch, when the NPC attacks, staggers or a ring winds up. */
  reactiveGuardActive(npcId) {
    const until = this.reactiveGuardUntil.get(npcId);
    if (until === undefined) return false;
    const now = this.sceneNow();
    if (this.npcAttacking.has(npcId) || this.isStaggered(npcId) || window.npcAreaAttacks?.isWindingUp?.(npcId)) return false;
    // Walking or repositioning drops the guard for good, so a guard is never up without the guard pose (which only shows standing)
    if (window.npcBehaviorManager?.getBehavior?.(npcId)?.isMoving === true) {
      this.dropReactiveGuard(npcId, 'moved', false);
      return false;
    }
    return now < until && now < this.guardIdleAt(npcId);
  }

  /**
   * When a covered-up guard drops for want of punches: reactiveGuardIdleMs after the last punch into it, but never before
   * the row's holdMs from the raise, so a guard nobody touches stays up for its base hold.
   */
  guardIdleAt(npcId) {
    const idleMs = COMBAT_CONFIG.npc.reactiveGuardIdleMs;
    const raisedAt = this.guardRaisedAt.get(npcId);
    const holdMs = this.guardRowFor(npcId)?.holdMs ?? 0;
    const from = Math.max(this.lastPunchAt.get(npcId) ?? -Infinity, raisedAt === undefined ? -Infinity : raisedAt + holdMs - idleMs);
    return from + idleMs;
  }

  /** The debug event counters of an NPC (a copy). */
  eventsFor(npcId) {
    return { guardsRaised: 0, guardedHits: 0, guardBreaks: 0, counters: 0, ...(this.events.get(npcId) || {}) };
  }

  countEvent(npcId, key) {
    const e = this.events.get(npcId) || {};
    e[key] = (e[key] || 0) + 1;
    this.events.set(npcId, e);
  }

  /** The guard strain of an NPC now (held, then drained). */
  strainValue(npcId) {
    const st = this.strain.get(npcId);
    if (!st) return 0;
    const cfg = COMBAT_CONFIG.npc;
    return strainAfter({ value: st.value, lastAddAt: st.lastAddAt, now: this.sceneNow(), holdMs: cfg.guardStrainHoldMs, drainPerSec: cfg.guardStrainDrainPerSec });
  }

  /** The hostile reactivity of this NPC (0 to 1): its authored value or its style's, times the fight difficulty's scale (Story 0). */
  reactivityFor(npcId) {
    const scale = window.npcHostileSystem?.getState?.(npcId)?.reactivityScale;
    return resolveGuardReactivity(this.styleFor(npcId), this.hostileConfigFor(npcId), scale);
  }

  /**
   * The COMBAT_CONFIG.npcGuard mode of this NPC: 'off', 'light', 'standard' or 'hard', from the scenario's combat.npcGuard and
   * the fight difficulty its state was set up with (room load, respawn, as poise), so a menu toggle never changes it mid-fight.
   */
  guardMode(npcId) {
    const dial = window.npcHostileSystem?.getState?.(npcId)?.guardDial || window.npcHostileSystem?.fightDifficulty?.() || 'standard';
    return npcGuardMode(dial, window.gameScenario?.combat?.npcGuard);
  }

  /**
   * The npcGuard row this NPC covers up with, or null when it never does: the mode is off, or it is a bystander, a
   * colleague (nonCombatant), koImmune, or its style or own guardReactivity is 0 (slugger, cower).
   */
  guardRowFor(npcId) {
    const mode = this.guardMode(npcId);
    if (mode === 'off') return null;
    if (this.isBystander(npcId)) return null;
    if (window.npcHostileSystem?.isNPCNonCombatant?.(npcId) === true) return null;
    if (window.npcManager?.getNPC?.(npcId)?.koImmune === true) return null;
    if (!guardsAtAll(this.styleFor(npcId), this.hostileConfigFor(npcId))) return null;
    return COMBAT_CONFIG.npcGuard[mode];
  }

  /** Tell the look (and anything else listening) about the guard. */
  emitGuard(event, payload) {
    window.eventDispatcher?.emit?.(event, payload);
  }

  /** Drop a reactive guard now: the record goes, strain clears (unless the style guards on its own), and the look hears why. */
  dropReactiveGuard(npcId, reason, counter) {
    if (!this.reactiveGuardUntil.has(npcId)) return;
    // When it really dropped (its time, or the player going idle), which may be before anything noticed
    const droppedAt = Math.min(this.sceneNow(), this.reactiveGuardUntil.get(npcId), this.guardIdleAt(npcId));
    this.reactiveGuardUntil.delete(npcId);
    this.guardRaisedAt.delete(npcId);
    this.guardHits.delete(npcId);
    this.guardHitsBase.delete(npcId);
    if (counter !== true) this.forgetRed(npcId);
    if (reason === 'time' || reason === 'idle') this.guardDroppedAt.set(npcId, droppedAt);
    if (!this.styleFor(npcId).guards) this.strain.delete(npcId);
    const openMs = counter !== true && (reason === 'time' || reason === 'idle') ? this.openAfterDrop(npcId, droppedAt) : 0;
    this.emitGuard(CombatEvents.NPC_GUARD_DROPPED, { npcId, reason, counter: counter === true, openMs });
  }

  /**
   * A guard has just dropped with no counter to follow: for the row's openAfterDropMs the fighter is open (hits land in
   * full), starts no swing and raises no guard. Returns that time, or 0 when the drop was noticed too late to matter.
   */
  openAfterDrop(npcId, droppedAt) {
    const ms = this.guardRowFor(npcId)?.openAfterDropMs ?? 0;
    const now = this.sceneNow();
    if (!(ms > 0) || now - droppedAt > COVER_UP_LATE_MS) return 0;
    const until = now + ms;
    this.dropOpenUntil.set(npcId, until);
    this.npcOpenUntil.set(npcId, Math.max(this.npcOpenUntil.get(npcId) || 0, until));
    this.restUntil.set(npcId, Math.max(this.restUntil.get(npcId) ?? 0, until));
    return ms;
  }

  /** Inside the open beat after a guard dropped with no counter. */
  isOpenAfterDrop(npcId) {
    return this.sceneNow() < (this.dropOpenUntil.get(npcId) || 0);
  }

  /**
   * A punch is landing on an authored NPC: work out how its guard takes it. Updates the last-punch time, the
   * hit history (a second quick hit may raise a reactive guard, absorbing this punch) and the guard strain
   * (a guard that reaches its break point breaks: a stagger, and the next punch does double damage).
   * Returns { guarded, scale, broke, raised }; scale is the share of the damage that gets through.
   * Call once per landed punch, before the damage is dealt. Not for bystanders.
   * @param {string} npcId
   * @param {string} kind 'jab' or 'cross'
   */
  guardIntake(npcId, kind, opts = {}) {
    const cfg = COMBAT_CONFIG.npc;
    // A punch inside a phase change's beat is a guarded hit at a small share: no strain, no poise, no raised guard
    if (this.inPhaseBeat(npcId)) return { guarded: true, scale: cfg.phaseBeatDamageScale, broke: false, raised: false };
    const now = this.sceneNow();
    this.lastPunchAt.set(npcId, now);
    const style = this.styleFor(npcId);
    this.hitsSinceSwing.set(npcId, (this.hitsSinceSwing.get(npcId) || 0) + 1);
    // Caught dropping: the punch that answers a counter-jab's "!" (any kind, notePunchThrown) landing before the counter
    // does, unless the guard is holding (a press on red, notePress), or a cross just as a guard drops with no counter owed, breaks the guard (full damage, then the stagger and double)
    const rec = this.attacks.get(npcId);
    const answered = rec?.kind === 'counter' && !rec.held && rec.answerPressedAt !== undefined && opts.pressedAt === rec.answerPressedAt;
    const justDropped = kind === 'cross' && !rec && !this.counterDueAt.has(npcId) &&
      now - (this.guardDroppedAt.get(npcId) ?? -Infinity) <= COMBAT_CONFIG.npcGuard.caughtAfterDropMs;
    if ((answered || justDropped) && this.guardRowFor(npcId)) {
      this.guardDroppedAt.delete(npcId);
      this.strain.delete(npcId);
      this.breakGuard(npcId, { caught: true });
      return { guarded: true, scale: 1, broke: true, raised: false, caught: true };
    }
    const own = this.ownGuardUp(npcId);
    // A hit on a guarded style's own guard can still raise the reactive guard, which holds the guard a little
    // longer and ends in a counter-jab; on any other NPC it raises the guard this hit lands on
    const raised = this.tryRaiseReactive(npcId, now, opts);
    const reactive = raised || this.reactiveGuardActive(npcId);
    if (!own && !reactive) return { guarded: false, scale: 1, broke: false, raised: false };
    const row = this.guardRowFor(npcId);
    // Each punch into a covered-up guard holds it up a little longer, never past holdMaxMs from the raise
    if (reactive && !raised && row) {
      const cap = (this.guardRaisedAt.get(npcId) ?? now) + row.holdMaxMs;
      this.reactiveGuardUntil.set(npcId, Math.min(cap, Math.max(this.reactiveGuardUntil.get(npcId) ?? now, now) + row.extendMs));
    }
    this.countEvent(npcId, 'guardedHits');
    const scale = own ? style.guardDamageScale : (row?.guardDamageScale ?? cfg.reactiveGuardDamageScale);
    const add = cfg.guardStrain[kind] ?? cfg.guardStrain.jab;
    const value = this.strainValue(npcId) + add;
    // The break point: the fighter's own guardBreakAt, else for its style's own guard the npc block's, else the npcGuard row's
    const points = row ? { guardBreakAtReactive: row.breakAtReactive, guardBreakAtGuarded: cfg.guardBreakAtGuarded } : cfg;
    const limit = resolveGuardBreakAt(style, this.hostileConfigFor(npcId), points, own);
    const count = reactive ? (this.guardHits.get(npcId) || 0) + 1 : 1;
    if (reactive) this.guardHits.set(npcId, count);
    // A punch pressed before the shield rose (a queued one) was never a choice to punch into it: it earns no counter
    if (reactive && !raised && opts.pressedAt < this.guardRaisedAt.get(npcId)) this.guardHitsBase.set(npcId, (this.guardHitsBase.get(npcId) || 0) + 1);
    if (reactive) this.turnRed(npcId, now);
    // A red guard (a counter owed) never breaks under strain: only the answer to its "!" breaks it
    if (value >= limit && !this.shieldRedAt.has(npcId)) {
      this.strain.delete(npcId);
      this.breakGuard(npcId);
      return { guarded: true, scale, broke: true, raised };
    }
    this.strain.set(npcId, { value, lastAddAt: now });
    // Only a guard that holds: a break has its own event
    this.emitGuard(CombatEvents.NPC_GUARD_HIT, { npcId, count, kind, strain: value, breakAt: limit });
    return { guarded: true, scale, broke: false, raised };
  }

  /**
   * Is this hit cold (the foe is not open)? Hits while it is open, or within openCarryMs of the first open hit of a run
   * (so a punish combo begun in the window lands in full), are not; `opts.open` is the player's own open call for the punch.
   */
  isColdHit(npcId, now, opts = {}) {
    const carry = this.openCarryUntil.get(npcId) ?? -Infinity;
    if (now < carry) return false;
    // Only a foe that is really open starts a carry: the player's own open call (its combo carry) must not keep re-arming it
    if (this.isOpenNow(npcId)) {
      this.openCarryUntil.set(npcId, now + COMBAT_CONFIG.npcGuard.openCarryMs);
      return false;
    }
    return opts.open !== true;
  }

  /** Is another fighter covered up now? Only one in a group covers up at a time. */
  anotherGuardUp(npcId) {
    for (const other of this.reactiveGuardUntil.keys()) {
      const state = window.npcHostileSystem?.getState?.(other);
      if (state && (state.isKO || !state.isHostile)) continue; // knocked out or calmed: its guard holds nobody back
      if (other !== npcId && this.reactiveGuardActive(other)) return true;
    }
    return false;
  }

  /** A guarded style's own guard is up (not counting a reactive one). */
  ownGuardUp(npcId) {
    const style = this.styleFor(npcId);
    if (!style.guards) return false;
    const state = window.npcHostileSystem?.getState?.(npcId);
    if (!state?.isHostile || state.isKO || this.isStaggered(npcId)) return false;
    const behavior = window.npcBehaviorManager?.getBehavior?.(npcId);
    return npcIsGuarding({ style, attacking: this.npcAttacking.has(npcId), moving: behavior?.isMoving === true,
      now: this.sceneNow(), openUntil: this.npcOpenUntil.get(npcId) || 0 });
  }

  /** Record a hit on an NPC that is not attacking and maybe raise its reactive guard (the hit is then absorbed). */
  tryRaiseReactive(npcId, now, opts = {}) {
    const cfg = COMBAT_CONFIG.npc;
    const row = this.guardRowFor(npcId);
    if (!row) return false;
    // Only cold hits count: never one while the foe is open, or in a combo begun while it was open
    if (!this.isColdHit(npcId, now, opts)) return false;
    // Every cold hit counts toward the window, including ones that land while the NPC winds up or swings (it rests for under a second
    // between swings, so a masher lands one or two hits in a rest); the guard itself only rises while the NPC is idle
    const hits = (this.hitHistory.get(npcId) || []).filter((t) => now - t <= cfg.guardHitWindowMs);
    hits.push(now);
    this.hitHistory.set(npcId, hits);
    // An NPC still walking in raises no guard (ownGuardUp already says the same); the hit still counted (S3 R2 m2)
    if (window.npcBehaviorManager?.getBehavior?.(npcId)?.isMoving === true) return false;
    if (this.npcAttacking.has(npcId) || this.isStaggered(npcId) || window.npcAreaAttacks?.isWindingUp?.(npcId)) return false;
    if (window.npcAreaAttacks?.isResting?.(npcId)) return false;
    // A guarded style's open recovery window is the reader's reward: no reactive guard inside it
    if (this.styleFor(npcId).guards && now < (this.npcOpenUntil.get(npcId) || 0)) return false;
    // No roll: the afterHits-th cold hit inside the window raises it, unless it is cooling down
    const verdict = shouldReactGuard({ hits, now, afterHits: row.afterHits, windowMs: cfg.guardHitWindowMs, reactivity: 1,
      cooldownUntil: 0, rng: 0 });
    if (verdict !== 'raise') return false;
    if (!this.raiseCoverUp(npcId, now, row, 1)) return false;
    this.hitHistory.set(npcId, []);
    return true;
  }

  /**
   * The swing cycle a cover-up now would belong to: ordinary swings started. A fighter held back by the attack tokens (it
   * waits its turn in a group) starts a new one every cycleMaxMs after its last cover-up or skip; `virtual` counts those
   * too, and is what the skip pattern is asked about. A waiter moves on one at a time, and a later swing never takes it back
   * or repeats a number, so it is not passed over twice running. A fighter that never waited has virtual === cycle.
   */
  coverCycleNow(npcId, now, row) {
    const cycle = this.swingCycle.get(npcId) || 0;
    const last = this.coverCycle.get(npcId);
    if (!last) return { cycle, virtual: cycle, fresh: true };
    if (last.cycle !== cycle) return { cycle, virtual: Math.max(cycle, last.virtual + 1), fresh: true };
    const waiting = this.needsToken(npcId) && !this.tokenFree(npcId);
    const fresh = waiting && now - last.at >= row.cycleMaxMs;
    return { cycle, virtual: last.virtual + (fresh ? 1 : 0), fresh };
  }

  /**
   * Cover up now if nothing stops it: not attacking, staggered, resting or walking; no guard up already, nobody else in
   * the group covered up; this swing cycle has had none and is not one the skip pattern passes over.
   * hitsInRaise: 1 when the punch landing now raised it (that punch does not count as punching into it), else 0.
   */
  raiseCoverUp(npcId, now, row, hitsInRaise) {
    if (window.npcBehaviorManager?.getBehavior?.(npcId)?.isMoving === true) return false;
    if (this.npcAttacking.has(npcId) || this.isStaggered(npcId) || window.npcAreaAttacks?.isWindingUp?.(npcId)) return false;
    if (window.npcAreaAttacks?.isResting?.(npcId) || this.isOpenAfterDrop(npcId)) return false;
    if (this.reactiveGuardUntil.has(npcId) && this.reactiveGuardActive(npcId)) return false;
    if (this.anotherGuardUp(npcId)) return false;
    if (now < (this.reactiveGuardCooldownUntil.get(npcId) || 0)) return false;
    const { cycle, virtual, fresh } = this.coverCycleNow(npcId, now, row);
    if (!fresh) return false;
    this.coverCycle.set(npcId, { cycle, virtual, at: now }); // a skipped cycle is remembered too, for a waiter's next one
    if (coverUpSkipped(npcId, virtual, row.skipEvery)) return false;
    this.reactiveGuardUntil.set(npcId, now + row.holdMs);
    this.guardRaisedAt.set(npcId, now);
    this.guardHits.set(npcId, 0);
    this.guardHitsBase.set(npcId, hitsInRaise);
    this.forgetRed(npcId);
    this.guardDroppedAt.delete(npcId);
    this.reactiveGuardCooldownUntil.set(npcId, now + row.cooldownMs);
    this.countEvent(npcId, 'guardsRaised');
    // A guard that will counter is red from the moment it rises, so every player sees red before the "!", however they punch
    this.turnRed(npcId, now);
    this.emitGuard(CombatEvents.NPC_GUARD_UP, { npcId, own: this.ownGuardUp(npcId) });
    return true;
  }

  /**
   * The open window after a swing (or a stagger) has just run out: cover up if it took afterHits punches since its last
   * swing began. Waits for a combo begun in the window (openCarryMs) to finish. Decided once per window.
   */
  tickCoverUp(npcId) {
    const endedAt = this.punishEnd.get(npcId);
    if (endedAt === undefined || this.coverChecked.get(npcId) === endedAt) return;
    const row = this.guardRowFor(npcId);
    if (!row) return;
    const win = this.punishWindowFor(npcId);
    if (!win) return;
    const now = this.sceneNow();
    const due = Math.max(win.until, this.openCarryUntil.get(npcId) ?? -Infinity);
    if (now < due) return;
    this.coverChecked.set(npcId, endedAt);
    // Noticed late (the fighter was out of reach): that moment has passed, so no cover-up on arrival
    if (now - due > COVER_UP_LATE_MS) return;
    if ((this.hitsSinceSwing.get(npcId) || 0) < row.afterHits) return;
    this.raiseCoverUp(npcId, now, row, 0);
  }

  /**
   * Its open window is over but a combo begun in it is still landing, and the cover-up will follow: the next ordinary swing
   * waits for it, so the rest running out mid-combo does not skip the cover-up.
   */
  coverUpPending(npcId) {
    const endedAt = this.punishEnd.get(npcId);
    if (endedAt === undefined || this.coverChecked.get(npcId) === endedAt) return false;
    const row = this.guardRowFor(npcId);
    if (!row || (this.hitsSinceSwing.get(npcId) || 0) < row.afterHits) return false;
    const win = this.punishWindowFor(npcId);
    const now = this.sceneNow();
    return !!win && now >= win.until && now < (this.openCarryUntil.get(npcId) ?? -Infinity);
  }

  /** The guard breaks: anything pending is cancelled, the NPC staggers and its next punch does double damage. */
  breakGuard(npcId, { caught = false } = {}) {
    const cfg = COMBAT_CONFIG.npc;
    this.reactiveGuardUntil.delete(npcId);
    this.guardRaisedAt.delete(npcId);
    this.guardHits.delete(npcId);
    this.guardHitsBase.delete(npcId);
    this.counterDueAt.delete(npcId);
    this.forgetRed(npcId);
    this.emitGuard(CombatEvents.NPC_GUARD_BROKEN, { npcId, caught });
    this.countEvent(npcId, 'guardBreaks');
    if (this.attacks.has(npcId)) this.cancelAttack(npcId, 'guardBreak');
    this.stagger(npcId, cfg.guardBreakStaggerMs);
    this.doublePunchUntil.set(npcId, this.sceneNow() + cfg.guardBreakStaggerMs);
  }

  /** The next punch after a guard break does double damage, once, while the stagger lasts. */
  takeDoublePunch(npcId) {
    const until = this.doublePunchUntil.get(npcId);
    if (until === undefined) return false;
    this.doublePunchUntil.delete(npcId);
    return this.sceneNow() < until;
  }

  /** The guard's clock, from attemptAttack each tick: cover up at the end of an open window, then settle a guard that has dropped. */
  tickReactiveGuard(npcId) {
    this.tickCoverUp(npcId);
    this.settleGuard(npcId);
  }

  /**
   * Is a counter-jab owed: a covered-up guard of a row that counters, standing still (or one just dropped that has not yet
   * thrown it)? The shield is red for as long as this is true, from the moment the guard rises.
   */
  counterOwed(npcId) {
    const now = this.sceneNow();
    const windowMs = COMBAT_CONFIG.npc.counterWindowMs;
    const due = this.counterDueAt.get(npcId);
    if (due !== undefined) return now - due <= windowMs;
    const until = this.reactiveGuardUntil.get(npcId);
    if (until === undefined) return false;
    if (window.npcBehaviorManager?.getBehavior?.(npcId)?.isMoving === true) return false;
    if (this.guardRowFor(npcId)?.counter !== true) return false;
    return now - Math.min(until, this.guardIdleAt(npcId)) <= windowMs;
  }

  /**
   * The guard has just risen (or a punch landed on it): if a counter is owed the shield is red; note when, and keep the guard
   * up long enough after it (counterRedMinMs) for a player to see red and stop before the "!".
   */
  turnRed(npcId, now) {
    if (this.shieldRedAt.has(npcId) || !this.counterOwed(npcId)) return;
    this.shieldRedAt.set(npcId, now);
    this.reactiveGuardUntil.set(npcId, Math.max(this.reactiveGuardUntil.get(npcId) ?? now, now + COMBAT_CONFIG.npc.counterRedMinMs));
  }

  forgetRed(npcId) {
    this.shieldRedAt.delete(npcId);
    this.guardHeld.delete(npcId);
  }

  /**
   * A red guard holds its ground: while its shield is red and the guard is up, the fighter stands (npc-behavior.js) rather
   * than walk in after a push-back or the player stepping off, which would drop the guard as 'moved' with no counter.
   */
  holdsGround(npcId) {
    return this.shieldRedAt.has(npcId) && this.reactiveGuardUntil.has(npcId) && this.reactiveGuardActive(npcId);
  }

  /** Is this guard holding because the player pressed on red? */
  isGuardHeld(npcId) {
    return this.guardHeld.has(npcId) || this.attacks.get(npcId)?.held === true;
  }

  /**
   * The player pressed attack at `pressedAt` (scene time). "Red means stop": a press made counterRedGraceMs or more
   * after a shield turned red, before its "!", makes that guard hold.
   */
  notePress(pressedAt) {
    for (const [npcId, redAt] of this.shieldRedAt) {
      if (this.guardHeld.has(npcId) || pressedAt - redAt < COMBAT_CONFIG.npc.counterRedGraceMs || !this.counterOwed(npcId)) continue;
      this.guardHeld.add(npcId);
      this.emitGuard(CombatEvents.NPC_GUARD_HELD, { npcId });
    }
  }

  /**
   * If the reactive guard has just dropped, owe a counter-jab; drop the record. Also called each frame by the look
   * (npc-guard-look.js), so the shield goes the moment the guard does while the fighter chases, out of reach of attemptAttack.
   */
  settleGuard(npcId) {
    const until = this.reactiveGuardUntil.get(npcId);
    if (until === undefined) return;
    // A guard dropped by walking owes no counter: read isMoving before reactiveGuardActive deletes the record (S3 R2 m1)
    if (window.npcBehaviorManager?.getBehavior?.(npcId)?.isMoving === true) { this.dropReactiveGuard(npcId, 'moved', false); return; }
    if (this.reactiveGuardActive(npcId)) return;
    // Dropped by its own attack, a stagger or a ring wind-up: no counter. Dropped by time or the player stopping: counter
    // (light mode owes none).
    if (this.npcAttacking.has(npcId)) { this.dropReactiveGuard(npcId, 'attack', false); return; }
    if (this.isStaggered(npcId) || window.npcAreaAttacks?.isWindingUp?.(npcId)) { this.dropReactiveGuard(npcId, 'stagger', false); return; }
    // The counter is owed from when the guard really dropped (time, or the player going idle), not from when this tick noticed,
    // so counterWindowMs forgets a counter the NPC could not throw because the player was out of range
    const idleAt = this.guardIdleAt(npcId);
    const dropAt = Math.min(until, idleAt);
    // Every guard of a row that counters owes one from the moment it rises (it was red all along)
    const counter = this.guardRowFor(npcId)?.counter === true;
    this.dropReactiveGuard(npcId, idleAt < until ? 'idle' : 'time', counter);
    if (counter) this.counterDueAt.set(npcId, Number.isFinite(dropAt) ? dropAt : this.sceneNow());
  }

  /**
   * Ms until the open attack of this NPC lands (wind-up left plus the swing, or the swing's frames still to play), or null.
   * The telegraph's white step and the parry window both read this, so they agree through a hit-stop.
   */
  timeToLanding(npcId) {
    const rec = this.attacks.get(npcId);
    if (!rec) return null;
    const now = this.sceneNow();
    if (rec.phase === 'windup') return Math.max(0, (rec.startedAt + (rec.windupMs ?? 0)) - now) + (rec.expectedSwingMs ?? this.swingMs.get(npcId) ?? COMBAT_CONFIG.player.punchAnimationDuration);
    if (rec.landAt != null && !rec.animSprite) return Math.max(0, rec.landAt - now);
    const left = animRemainingMs(rec.animSprite?.anims);
    if (left != null) return left;
    return Math.max(0, (rec.swingStartedAt ?? now) + (this.swingMs.get(npcId) ?? COMBAT_CONFIG.player.punchAnimationDuration) - now);
  }

  /** The soonest attack aimed at the player: { npcId, recId, toLandMs } or null. */
  pendingAttack() {
    let best = null;
    for (const [npcId, rec] of this.attacks) {
      const t = this.timeToLanding(npcId);
      if (t == null) continue;
      if (!best || t < best.toLandMs) best = { npcId, recId: rec.id, toLandMs: t };
    }
    return best;
  }

  /** A parry: the attacker is staggered (ignoring poise and armour), open to a riposte, and the feedback plays. */
  resolveParry(npcId, npcSprite) {
    const ms = COMBAT_CONFIG.block.parryStaggerMs;
    const now = this.sceneNow();
    this.staggeredUntil.set(npcId, Math.max(this.staggeredUntil.get(npcId) || 0, now + ms));
    this.moveBeatAfterStagger(npcId); // a beat deferred to this swing's end starts after the parry stagger
    if (this.isBystander(npcId)) {
      // A bystander's rest stays on its own path, stamped from the swing start: the stagger only holds it back (R1 m2)
      this.restUntil.set(npcId, Math.max(this.restUntil.get(npcId) ?? 0, now + ms));
    } else {
      this.restUntil.set(npcId, Math.max(this.restUntil.get(npcId) ?? 0, now) + ms);
      // A guarded style's open window (its recovery) runs after the stagger, not from the landing (R1 M3)
      this.npcOpenUntil.set(npcId, Math.max(this.npcOpenUntil.get(npcId) || 0, now + ms + this.styleFor(npcId).recoveryMs));
    }
    this.riposteUntil.set(npcId, now + ms);
    this.dropReactiveGuard(npcId, 'parry', false);
    window.playerCombat?.playHitAnimation?.(npcSprite, npcId);
    const stopMs = COMBAT_CONFIG.block.parryHitStopMs;
    hitStop([npcSprite, window.player], stopMs, null, { timeApi: this.scene?.time, paused: attacksPausedByUI() });
    parryFeedback(npcSprite, { effects: window.spriteEffects, sound: window.soundManager, numbers: window.damageNumbers, y: npcSprite.y - 44 - overheadLift(npcSprite) });
    console.log(`⚔️ Player parried ${npcId}: staggered ${ms} ms`);
  }

  /** The player's next punch inside a parry's stagger is a riposte (once). */
  takeRiposte(npcId) {
    const until = this.riposteUntil.get(npcId);
    if (until === undefined) return false;
    this.riposteUntil.delete(npcId);
    return this.sceneNow() < until;
  }

  /** Whether the NPC is winding up or swinging with armour: hits don't stop it. A counter-jab is always armoured once it starts. */
  isArmoured(npcId) {
    if (!this.npcAttacking.has(npcId)) return false;
    if (this.attacks.get(npcId)?.kind === 'counter') return true;
    return this.styleFor(npcId).armouredWindup === true;
  }

  /** Forget an NPC's first arrival and rest (it stopped being hostile, or came back from a leash): its next wind-up waits firstSwingDelayMs again. */
  resetArrival(npcId) {
    this.firstArrivalAt.delete(npcId);
    this.restUntil.delete(npcId);
    this.attackCount.delete(npcId);
    this.clearBeat(npcId);
    this.dropReactiveGuard(npcId, 'reset', false);
    this.counterDueAt.delete(npcId);
    this.hitHistory.delete(npcId);
    this.openCarryUntil.delete(npcId);
    this.hitsSinceSwing.delete(npcId);
    this.swingCycle.delete(npcId);
    this.coverCycle.delete(npcId);
    this.coverChecked.delete(npcId);
    this.guardDroppedAt.delete(npcId);
    this.dropOpenUntil.delete(npcId);
    this.forgetRed(npcId);
    this.strain.delete(npcId);
    this.resetGlancing(npcId);
    this.attackTokens.release(npcId);
    this.clearHold(npcId);
  }

  /** Forget an NPC's punish window and glancing chain (calm, respawn, a leash return). The debug counters stay until resetGlancingCounts. */
  resetGlancing(npcId) {
    this.punishEnd.delete(npcId);
    this.restOpenUntil.delete(npcId);
    this.glanceChain.delete(npcId);
  }

  /**
   * Is the NPC's punish window open now? It starts when a swing really ends or a stagger ends (never inside a stagger) and lasts
   * the longer of its style's recoveryMs and openAfterSwingMs (its own, or the fight difficulty's); its next wind-up closes it.
   */
  punishWindowFor(npcId) {
    const endedAt = this.punishEnd.get(npcId);
    if (endedAt === undefined || this.npcAttacking.has(npcId)) return null;
    const state = window.npcHostileSystem?.getState?.(npcId);
    const own = this.hostileConfigFor(npcId)?.openAfterSwingMs;
    const afterMs = typeof own === 'number' && own >= 0 ? own
      : (typeof state?.dialOpenAfterSwingMs === 'number' ? state.dialOpenAfterSwingMs : COMBAT_CONFIG.player.glancing.openAfterSwingMs);
    const win = punishWindow({ endedAt: Math.max(endedAt, this.staggeredUntil.get(npcId) || 0),
      recoveryMs: this.styleFor(npcId).recoveryMs, openAfterSwingMs: afterMs });
    win.until = Math.max(win.until, this.restOpenUntil.get(npcId) || 0);
    return win;
  }

  /** An area attack has landed and the NPC rests for `ms`: open, with no guard or counter, for at least that long. */
  openForRest(npcId, ms) {
    const now = this.sceneNow();
    this.punishEnd.set(npcId, now);
    this.restOpenUntil.set(npcId, now + ms);
    this.npcOpenUntil.set(npcId, Math.max(this.npcOpenUntil.get(npcId) || 0, now + ms));
    this.dropReactiveGuard(npcId, 'rest', false);
    this.counterDueAt.delete(npcId);
  }

  isInPunishWindow(npcId) {
    return inWindow(this.punishWindowFor(npcId), this.sceneNow());
  }

  /** Is the foe open now: staggered, in a ring wind-up, or inside its punish window. */
  isOpenNow(npcId) {
    return this.isStaggered(npcId) || window.npcAreaAttacks?.isWindingUp?.(npcId) === true || this.isInPunishWindow(npcId) ||
      this.isOpenAfterDrop(npcId);
  }

  /** The debug counters of glancing hits for an NPC (a copy). */
  glancingFor(npcId) {
    return { openHits: 0, glanceHits: 0, guardedHits: 0, maxChain: 0, chainResets: 0, cleaveGlances: 0, windupHits: 0, ...(this.glanceCounts.get(npcId) || {}) };
  }

  resetGlancingCounts(npcId) {
    if (npcId === undefined) this.glanceCounts.clear(); else this.glanceCounts.delete(npcId);
  }

  countGlance(npcId, key, by = 1) {
    const c = this.glancingFor(npcId);
    c[key] += by;
    this.glanceCounts.set(npcId, c);
  }

  /** A punch landed on an authored foe: advance or keep the glancing chain. Returns the chain step this punch glances at (and counts a reset). */
  landedChain(npcId, { advances, refresh = true }) {
    // A beat hit leaves the chain exactly as it was, so the chain times out as if the hit had not landed
    if (refresh === false) return this.glanceChain.get(npcId)?.n || 0;
    const now = this.sceneNow();
    const gap = COMBAT_CONFIG.player.glancing.chainGapMs;
    const cur = this.glanceChain.get(npcId) || { n: 0, lastLandedAt: null };
    const next = nextChain(cur, now, gap);
    if (next.reset) this.countGlance(npcId, 'chainResets');
    // flashOwed: one white flash is owed to the first open hit after the chain steps up to 2 or more; a gap that resets the chain drops it
    const owed = !next.reset && cur.flashOwed === true;
    const n = advances ? next.n + 1 : next.n;
    this.glanceChain.set(npcId, { n, lastLandedAt: now, flashOwed: owed || (advances && n >= 2) });
    if (advances) {
      const c = this.glancingFor(npcId);
      if (next.n + 1 > c.maxChain) { c.maxChain = next.n + 1; this.glanceCounts.set(npcId, c); }
    }
    return next.n;
  }

  /** True once per run: the first open hit after the glancing chain stepped up to 2 or more takes the flash that is owed. */
  takeFlash(npcId) {
    const cur = this.glanceChain.get(npcId);
    if (!cur || !cur.flashOwed) return false;
    cur.flashOwed = false;
    return true;
  }

  /** Forget everything the token-less hold knows about this NPC. */
  clearHold(npcId) {
    this.waitSince.delete(npcId);
    this.holdStepping.delete(npcId);
    this.holdClaims.delete(npcId);
  }

  /** NPCs that are waiting now (called holdPlan within the last HOLD_FRESH_MS), other than `npcId`. */
  freshWaiters(npcId) {
    const now = this.sceneNow();
    const out = [];
    for (const [id, w] of this.waitSince) {
      if (id !== npcId && now - w.seenAt <= HOLD_FRESH_MS && !(w.freeAt !== undefined && now - w.freeAt > HOLD_LET_IN_MS)) out.push([id, w]);
    }
    return out;
  }

  /**
   * Is this NPC next in line for a free token? Waiters go in the order they began to wait, so when a token frees
   * only as many leave the ring as there are free tokens, not all of them at once. One that is not waiting yet
   * queues behind every fresh waiter. (This is not a reserved token: the token is still taken at the wind-up.)
   */
  queueAllows(npcId) {
    const free = this.attackTokens.getMax() - this.attackTokens.count();
    const mine = this.waitSince.get(npcId);
    let ahead = 0;
    for (const [id, w] of this.freshWaiters(npcId)) {
      if (!mine || w.since < mine.since || (w.since === mine.since && id < npcId)) ahead += 1;
    }
    return ahead < free;
  }

  /** May this authored NPC start a melee wind-up now: a token is free and the queue lets it go first. */
  tokenFree(npcId) {
    return this.attackTokens.canAcquire(npcId) && (this.attackTokens.holds(npcId) || this.queueAllows(npcId));
  }

  /**
   * The attack is over (landed, missed or called off): open for its recovery, and rest until the next
   * wind-up is due (restAfterSwing: counted from here, not from the start of the swing).
   */
  endAttack(npcId) {
    if (this.npcAttacking.delete(npcId)) {
      const now = this.sceneNow();
      const style = this.styleFor(npcId);
      this.npcOpenUntil.set(npcId, now + style.recoveryMs);
      // A bystander keeps today's cooldown, stamped when the swing started (performAttack): no jitter, no new rest
      if (!this.isBystander(npcId)) this.restUntil.set(npcId, now + this.restFor(npcId));
    }
    this.startPendingBeat(npcId); // a crossing that waited for this swing starts its beat now
  }

  /** An NPC with no authored behavior.hostile block (every ca* episode person): it keeps the pre-rework timing. */
  isBystander(npcId) {
    return window.npcHostileSystem?.getState?.(npcId)?.bystander !== false;
  }

  /** Does this NPC's melee wind-up take an attack token? Authored fighters only. */
  needsToken(npcId) {
    return !this.isBystander(npcId);
  }

  /**
   * The token-less hold (slice 5). Null when the NPC may carry on as it was (bystander, holds or can take a token,
   * or is still far off). Otherwise { spot, atSpot }: the NPC waits at attackRange + 32 px from the player, never in
   * a door gap. `spot` is null when no spot could be found (it carries on); `atSpot` means it is already there and
   * only needs to stand, facing the player.
   * @param {string} npcId
   * @param {{x:number,y:number}} pos body centre of the NPC
   * @param {{x:number,y:number}} playerPos
   * @param {number} attackRange
   * @param {string} roomId the NPC's room (for its door gaps)
   * @param {(x:number,y:number)=>boolean} [blocked] extra rejection of a candidate spot (a wall)
   */
  holdPlan(npcId, pos, playerPos, attackRange, roomId, blocked) {
    if (!this.needsToken(npcId)) return null;
    if (this.tokenFree(npcId)) {
      // Let in: it leaves the ring but stays at the head of the queue until it takes the token (performAttack clears it),
      // so the next waiter does not follow it out. A head that cannot swing for HOLD_LET_IN_MS drops out of the queue.
      const w = this.waitSince.get(npcId);
      if (w) { w.seenAt = this.sceneNow(); w.freeAt = w.freeAt ?? w.seenAt; }
      this.holdStepping.delete(npcId); this.holdClaims.delete(npcId);
      return null;
    }
    const dist = Math.hypot(playerPos.x - pos.x, playerPos.y - pos.y);
    const holdD = holdDistance(attackRange);
    if (dist > holdD + 6) { // keeps waitSince: a waiter that steps just past the edge and back keeps its place in the queue (R2 n2)
      this.holdStepping.delete(npcId); this.holdClaims.delete(npcId);
      return null;
    } // still on its way in: it keeps chasing until it reaches the ring
    const now = this.sceneNow();
    const w = this.waitSince.get(npcId);
    this.waitSince.set(npcId, { since: w && now - w.seenAt <= HOLD_FRESH_MS ? w.since : now, seenAt: now });
    // (a waiter put back on the ring has not been let in)
    const gaps = doorGapRects(roomId, 8);
    const inGap = inAnyRect(pos.x, pos.y, gaps);
    // Another waiter's spot (or body) within HOLD_SPACING_PX is taken: the lower id keeps it, so two waiters never share one
    const others = [];
    for (const [id, c] of this.holdClaims) {
      if (id !== npcId && now - c.seenAt <= HOLD_FRESH_MS) others.push([id, c]);
    }
    const crowded = others.some(([id, c]) => id < npcId && Math.hypot(c.x - pos.x, c.y - pos.y) < HOLD_SPACING_PX);
    // Hysteresis: it starts a step back below holdD - 8 and keeps going until it is on the ring (holdD), so it settles
    // at the margin and does not flip between walking and standing at the edge
    const stepping = this.holdStepping.has(npcId);
    if (!inGap && !crowded && (stepping ? dist >= holdD - 2 : dist >= holdD - 8)) {
      this.holdStepping.delete(npcId);
      this.holdClaims.set(npcId, { x: pos.x, y: pos.y, seenAt: now });
      return { spot: null, atSpot: true };
    }
    const taken = (x, y) => others.some(([, c]) => Math.hypot(c.x - x, c.y - y) < HOLD_SPACING_PX) ||
      (typeof blocked === 'function' && blocked(x, y));
    const spot = holdSpot(pos, playerPos, attackRange, { gapRects: gaps, blocked: taken });
    if (spot) {
      this.holdStepping.add(npcId);
      this.holdClaims.set(npcId, { x: spot.x, y: spot.y, seenAt: now });
    }
    return { spot, atSpot: false };
  }

  /** The rest after this NPC's swing, with the seeded jitter for its attack count. */
  restFor(npcId) {
    const cfg = COMBAT_CONFIG.npc;
    const style = this.styleFor(npcId);
    const state = window.npcHostileSystem?.getState?.(npcId);
    return restAfterSwing({
      attackCooldown: state?.attackCooldown ?? cfg.defaultAttackCooldown,
      windupMs: style.windupMs || cfg.attackWindupDuration,
      swingMs: this.swingMs.get(npcId) ?? DEFAULT_SWING_MS,
      style,
      floorMs: cfg.restFloorMs,
      jitter: restJitterFactor(npcId, this.attackCount.get(npcId) || 0, cfg.restJitter)
    });
  }

  /** Is the NPC staggered now (a poise break): hits do full damage and it is not pushed or flinched again. */
  isStaggered(npcId) {
    return this.sceneNow() < (this.staggeredUntil.get(npcId) || 0);
  }

  /** The hostile config block of an NPC (hostile.poise, hostile.staggerMs), or undefined. */
  hostileConfigFor(npcId) {
    return window.npcBehaviorManager?.getBehavior?.(npcId)?.config?.hostile;
  }

  /** The poise this NPC's wind-up can take: its authored value or its style's, scaled by the fight difficulty. */
  poiseLimit(npcId) {
    // Read from the state: it follows the fight difficulty at room load or respawn, never mid-fight (R1 m1)
    const scale = window.npcHostileSystem?.getState?.(npcId)?.poiseScale;
    return resolvePoise(this.styleFor(npcId), this.hostileConfigFor(npcId), scale);
  }

  /** The current poise meter of an NPC, after its drain. */
  poiseValue(npcId) {
    const m = this.poise.get(npcId);
    if (!m) return 0;
    const drained = Math.max(0, m.value - COMBAT_CONFIG.npc.poiseDrainPerSec * (this.sceneNow() - m.at) / 1000);
    return drained;
  }

  /**
   * A punch landed on an NPC in its melee wind-up: add the punch's poise damage to its meter.
   * Returns 'none' (no meter: the NPC flinches as before), 'held' (below the limit, it keeps winding up)
   * or 'broken' (the meter reached the limit: the swing is cancelled and the NPC staggers).
   * @param {string} npcId
   * @param {string} kind 'jab' or 'cross'
   */
  poiseHit(npcId, kind) {
    const limit = this.poiseLimit(npcId);
    if (!(limit > 0)) return 'none';
    const add = COMBAT_CONFIG.npc.poiseDamage[kind] ?? COMBAT_CONFIG.npc.poiseDamage.jab;
    const value = this.poiseValue(npcId) + add;
    if (value < limit) {
      this.poise.set(npcId, { value, at: this.sceneNow() });
      return 'held';
    }
    this.poise.delete(npcId);
    this.cancelAttack(npcId, 'poise');
    this.stagger(npcId, resolveStaggerMs(this.styleFor(npcId), this.hostileConfigFor(npcId)));
    return 'broken';
  }

  /** Stagger an NPC for ms; its rest timer runs from the end of the stagger. Not extended while staggered. */
  stagger(npcId, ms) {
    if (this.isStaggered(npcId)) return false;
    if (!this.punishEnd.has(npcId)) this.punishEnd.set(npcId, this.sceneNow());
    const until = this.sceneNow() + ms;
    this.staggeredUntil.set(npcId, until);
    // The rest (set when the swing was called off) now starts at the end of the stagger
    this.restUntil.set(npcId, Math.max(this.restUntil.get(npcId) ?? 0, this.sceneNow()) + ms);
    this.moveBeatAfterStagger(npcId);
    return true;
  }

  /**
   * A deferred phase beat starts when the swing ends (endAttack), which for a poise break, a guard break or a parry
   * is just before the stagger is set. If the beat started this very moment, start it again so it runs after the
   * earned stagger (the stagger keeps its full length, the riposte stays open, the beat follows).
   */
  moveBeatAfterStagger(npcId) {
    const now = this.sceneNow();
    if (this.beatFrom.get(npcId) === now) this.startBeat(npcId, now);
  }

  /** May this NPC be pushed by a punch now? At most once per pushCooldownMs. Records the push when it says yes. */
  claimPush(npcId) {
    const now = this.sceneNow();
    const last = this.lastPushAt.get(npcId);
    if (last !== undefined && now - last < COMBAT_CONFIG.npc.pushCooldownMs) return false;
    this.lastPushAt.set(npcId, now);
    return true;
  }

  /**
   * Check if NPC can attack player
   * @param {string} npcId
   * @returns {boolean}
   */
  canAttack(npcId, opts = {}) {
    if (!window.npcHostileSystem) return false;

    const state = window.npcHostileSystem.getState(npcId);
    if (!state || !state.isHostile || state.isKO) {
      if (this.firstArrivalAt.has(npcId)) this.resetArrival(npcId);
      // If NPC is KO, make sure they're not stuck in attacking state
      if (state && state.isKO) {
        this.cancelAttack(npcId, 'ko');
      }
      return false;
    }

    // Don't start an attack on a knocked-out player (CF-D)
    if (!playerCanBeAttacked()) {
      return false;
    }

    // Nothing, not even a counter, while he rests after an area attack
    if (window.npcAreaAttacks?.isResting?.(npcId)) return false;

    // Don't attack if already attacking
    if (this.npcAttacking.has(npcId)) {
      console.log(`🥊 ${npcId} already attacking, skipping`);
      return false;
    }

    // Don't attack while a minigame is active (conversation, lock, etc.), nor
    // for a moment after it closes, so the player can step away (7.1b). The
    // phone is the exception: attacks carry on and a hit doesn't close it
    // (m07 U12), so it is no free shield.
    if (minigameBlocksAttacks()) {
      this.lastMinigameOpenAt = Date.now();
      return false;
    }
    if (Date.now() - this.lastMinigameOpenAt < ATTACK_RESUME_GRACE_MS) {
      return false;
    }

    // Rest from the end of the last swing (scene time), and never while staggered
    const now = this.sceneNow();
    if (this.isStaggered(npcId)) return false;
    if (!opts.counter && now < (this.restUntil.get(npcId) || 0)) return false;
    // A raised reactive guard holds the NPC's ordinary swing back until it drops, so a guard ends in its counter-jab and not in a swing that cancels it
    if (!opts.counter && this.reactiveGuardActive(npcId)) return false;
    // ... and a cover-up still due after a combo begun in its open window
    if (!opts.counter && this.coverUpPending(npcId)) return false;
    // A boss phase change holds every swing for its beat, a counter-jab included
    if (this.inPhaseBeat(npcId)) return false;
    // Reveal grace (hostile.revealGraceMs): no swing, a counter-jab included, until that long after the NPC turned
    // hostile, so a foe that comes out of the dark is seen before it can hit. Only before its first attack; absent or 0 is no hold
    if (this.inRevealGrace(npcId, state, now)) return false;
    // A melee wind-up by an authored NPC needs a token (slice 5); bystanders and counter-jabs take none
    if (!opts.counter && this.needsToken(npcId) && !this.tokenFree(npcId)) return false;
    return true;
  }

  /**
   * Attempt NPC attack on player
   * Called by hostile behavior when NPC is in range
   * @param {string} npcId
   * @param {Phaser.GameObjects.Sprite} npcSprite
   * @returns {boolean} - True if attack was initiated
   */
  attemptAttack(npcId, npcSprite) {
    this.tickReactiveGuard(npcId);
    // A counter-jab owed after a reactive guard: it skips the rest and the first-swing wait, and is forgotten if not started soon
    const due = this.counterDueAt.get(npcId);
    if (due !== undefined && this.sceneNow() - due > COMBAT_CONFIG.npc.counterWindowMs) this.counterDueAt.delete(npcId);
    const counter = this.counterDueAt.has(npcId);
    if (!this.canAttack(npcId, { counter })) {
      return false;
    }

    if (!window.player) {
      return false;
    }

    const state = window.npcHostileSystem.getState(npcId);
    if (!state) return false;

    // Check if player is in range
    const distance = Phaser.Math.Distance.Between(
      npcSprite.x,
      npcSprite.y + (npcSprite._reachDy || 0), // 0 for 80px sprites; a tall sprite's centre sits above its feet
      window.player.x,
      window.player.y
    );

    if (distance > state.attackRange) {
      return false;
    }

    // No punch through a wall, or from the strip behind a back wall into the room below
    if (!npcReachesPlayer(npcSprite)) {
      return false;
    }

    // The first wind-up waits firstSwingDelayMs after the NPC first arrives in range. Not re-armed by a
    // push or by walking back in; cleared when it stops being hostile or returns from a leash.
    if (!counter && !this.isBystander(npcId) && !this.restUntil.has(npcId) && !this.attackCount.get(npcId)) {
      const now = this.sceneNow();
      if (!this.firstArrivalAt.has(npcId)) this.firstArrivalAt.set(npcId, now);
      if (now - this.firstArrivalAt.get(npcId) < COMBAT_CONFIG.npc.firstSwingDelayMs) return false;
    }

    // Start attack sequence
    if (counter) {
      this.counterDueAt.delete(npcId);
      this.countEvent(npcId, 'counters');
      this.performAttack(npcId, npcSprite, state, { kind: 'counter' });
    } else if (this.performAttack(npcId, npcSprite, state) === false) return false; // no token after all: nothing was started
    return true;
  }

  /**
   * Perform attack sequence
   * @param {string} npcId
   * @param {Phaser.GameObjects.Sprite} npcSprite
   * @param {Object} state - NPC hostile state
   */
  performAttack(npcId, npcSprite, state, opts = {}) {
    const kind = opts.kind === 'counter' ? 'counter' : 'melee';
    // A stale record (should not exist: canAttack refuses while attacking) is closed first, and counted
    if (this.detachAttack(npcId)) {
      console.warn(`⚠️ ${npcId} had a leftover attack record; closing it as cancelledByPhase`);
      this.countOutcome(npcId, 'cancelledByPhase');
    }
    // The token is taken before anything else starts, so a refusal leaves no half-open swing (R2 n1). acquire may run the
    // audit, which must not see an open record still waiting for its token, so the record opens after this
    if (kind === 'melee' && this.needsToken(npcId)) {
      if (!this.attackTokens.acquire(npcId)) {
        console.warn(`⚠️ ${npcId} could not take an attack token after canAttack allowed it; not starting the swing`);
        return false;
      }
      this.clearHold(npcId);
    }
    // Its own attack drops a reactive guard (no counter owed on top of this one)
    this.dropReactiveGuard(npcId, 'attack', false);
    this.punishEnd.delete(npcId); // the next wind-up closes the punish window early
    this.guardDroppedAt.delete(npcId);
    // An ordinary swing starts a new cycle (one cover-up each); a counter-jab belongs to the cycle it answers
    if (kind === 'melee') {
      this.swingCycle.set(npcId, (this.swingCycle.get(npcId) || 0) + 1);
      this.hitsSinceSwing.set(npcId, 0);
    }
    // Mark NPC as attacking
    this.npcAttacking.add(npcId);
    console.log(`🥊 ${npcId} starting attack sequence, added to attacking set (size: ${this.npcAttacking.size})`);
    
    this.attackCount.set(npcId, (this.attackCount.get(npcId) || 0) + 1);
    // Bystander: the next swing may start one attackCooldown after this one started (start to start, as before the rework),
    // with the same seeded jitter an authored NPC's rest has, so a metronome tapper cannot lock onto a fixed 2000 ms (R2 m3)
    if (this.isBystander(npcId)) {
      const cooldown = state?.attackCooldown ?? COMBAT_CONFIG.npc.defaultAttackCooldown;
      this.restUntil.set(npcId, this.sceneNow() + Math.round(cooldown * restJitterFactor(npcId, this.attackCount.get(npcId) || 0, COMBAT_CONFIG.npc.restJitter)));
    }

    // Show telegraph, as long as the NPC's style winds up for (a counter-jab: long enough to be answered)
    const answer = kind === 'counter' ? this.counterWindupFor(npcId, npcSprite) : null;
    const windup = answer ? answer.windupMs : (this.styleFor(npcId).windupMs || COMBAT_CONFIG.npc.attackWindupDuration);
    if (window.attackTelegraph) {
      window.attackTelegraph.show(npcId, npcSprite, { holdUntilLanding: true });
    }

    const id = ++this.attackSeq;
    const rec = { id, kind, phase: 'windup', windupTimer: null, safetyTimer: null, landTimer: null,
      onComplete: null, animSprite: null, startedAt: this.sceneNow(), landAt: null, windupMs: windup, swingStartedAt: null,
      // The stats the swing started with: a boss phase crossed mid-swing applies from the next one.
      // isArmoured, poiseLimit, the jab/cross choice and resolveStaggerMs are still read live mid-windup, which is
      // fine while phases don't change fightStyle or poise.
      attackDamage: state?.attackDamage, attackRange: state?.attackRange };
    if (answer) {
      // Only the first punch thrown for a press made counterAnswerAfterMs or more after the "!" can break the guard,
      // and none can if the player pressed on red (notePress)
      rec.held = this.guardHeld.has(npcId);
      rec.expectedSwingMs = answer.swingMs;
      rec.answerPressedAt = undefined;
    }
    this.attacks.set(npcId, rec);
    this.forgetRed(npcId); // the "!" has taken the red shield's place
    this.countOutcome(npcId, 'started');

    // Play attack animation after windup, unless the attack was called off meanwhile
    rec.windupTimer = this.scene.time.delayedCall(windup, () => {
      if (this.attacks.get(npcId)?.id !== id) return;
      this.startAttackAnimation(npcId, npcSprite, state);
    });
  }

  /** The animation this NPC's swing plays: 'attack' is the cross-punch; a jabbing style or a counter uses lead-jab when it has one. */
  attackAnimKeyFor(npcId, npcSprite, kind) {
    const direction = getNPCDirection(npcId, npcSprite);
    if ((this.styleFor(npcId).attack === 'jab' || kind === 'counter') && npcSprite.scene.anims.exists(`npc-${npcId}-jab-${direction}`)) {
      return `npc-${npcId}-jab-${direction}`;
    }
    return `npc-${npcId}-attack-${direction}`;
  }

  /**
   * A counter-jab's wind-up: the row's counterWindupMs, stretched so that a punch pressed counterAnswerMs after the "!"
   * (or as soon as the player's last punch lets one be thrown) lands before the counter does.
   * Returns { windupMs, swingMs }.
   */
  counterWindupFor(npcId, npcSprite) {
    const cfg = COMBAT_CONFIG.npc;
    const row = this.guardRowFor(npcId);
    const base = row?.counterWindupMs ?? cfg.counterWindupMs;
    const anims = npcSprite?.scene?.anims;
    const own = anims ? anims.get?.(this.attackAnimKeyFor(npcId, npcSprite, 'counter'))?.duration : undefined;
    const swingMs = typeof own === 'number' && own > 0 ? own : COMBAT_CONFIG.player.punchAnimationDuration;
    const pc = window.playerCombat;
    if (!row) return { windupMs: base, swingMs };
    const pressBy = Math.max(row.counterAnswerMs, pc?.recoveryLeftMs?.() ?? 0);
    const hitMs = pc?.hitDelayMs?.() ?? COMBAT_CONFIG.player.punchAnimationDuration;
    return { windupMs: Math.max(base, Math.round(pressBy + hitMs + cfg.counterAnswerMarginMs - swingMs)), swingMs };
  }

  /**
   * The player has thrown a punch for the press made at `pressedAt` (scene time): the first one pressed
   * counterAnswerAfterMs or more after a "!" is its answer.
   */
  notePunchThrown(pressedAt) {
    if (pressedAt === undefined) return;
    for (const rec of this.attacks.values()) {
      const from = rec.startedAt + COMBAT_CONFIG.npc.counterAnswerAfterMs;
      if (rec.kind === 'counter' && rec.answerPressedAt === undefined && pressedAt >= from) rec.answerPressedAt = pressedAt;
    }
  }

  /**
   * Start attack animation and setup damage application
   * @param {string} npcId
   * @param {Phaser.GameObjects.Sprite} npcSprite
   * @param {Object} state - NPC hostile state
   */
  startAttackAnimation(npcId, npcSprite, state) {
    if (!window.player || !window.playerHealth) {
      this.cancelAttack(npcId, 'phase');
      return;
    }

    // Check if NPC is still valid and not destroyed
    if (!npcSprite || isGone(npcSprite)) {
      console.log(`${npcId} sprite destroyed during attack`);
      this.cancelAttack(npcId, 'phase');
      return;
    }

    // The player was knocked out during the windup: stand down (CF-D)
    if (!playerCanBeAttacked()) {
      // one key for "the player cannot be attacked": pausedByUI (also at the landing); the wake grace has its own, heldByGrace
      this.cancelAttack(npcId, attackHeldByGrace() ? 'grace' : 'ui');
      return;
    }

    // A conversation or a cutscene opened during the windup: the swing
    // doesn't land, so the hit doesn't close it (7.1b)
    if (attacksPausedByUI()) {
      this.cancelAttack(npcId, 'ui');
      return;
    }

    // Check if NPC became KO during windup
    if (window.npcHostileSystem && window.npcHostileSystem.isNPCKO(npcId)) {
      console.log(`${npcId} became KO during attack windup`);
      this.cancelAttack(npcId, 'ko');
      return;
    }

    // Check if player is still in range
    const distance = Phaser.Math.Distance.Between(
      npcSprite.x,
      npcSprite.y + (npcSprite._reachDy || 0), // 0 for 80px sprites; a tall sprite's centre sits above its feet
      window.player.x,
      window.player.y
    );

    if (distance > (this.attacks.get(npcId)?.attackRange ?? state.attackRange)) {
      console.log(`${npcId} attack missed - player moved out of range`);
      this.cancelAttack(npcId, 'range');
      return;
    }

    if (!npcReachesPlayer(npcSprite)) {
      console.log(`${npcId} attack missed - a wall is in the way`);
      this.cancelAttack(npcId, 'wall');
      return;
    }

    // The swing begins: a punch from here on cancels it
    const rec = this.attacks.get(npcId);
    if (rec) { rec.phase = 'swing'; rec.swingStartedAt = this.sceneNow(); }

    // Play attack animation
    this.playAttackAnimation(npcSprite, npcId, state);
  }

  /**
   * Apply damage to player (called when attack animation completes)
   * @param {string} npcId
   * @param {Phaser.GameObjects.Sprite} npcSprite
   * @param {Object} state - NPC hostile state
   */
  applyAttackDamage(npcId, npcSprite, state) {
    // The "!" is held to the landing (slice 4): gone as the swing lands
    window.attackTelegraph?.hide?.(npcId);
    // Clear attacking flag - must be first to ensure it's always cleared. The record is closed
    // here (timers and listener gone) and counted once, under the outcome reached below.
    const rec = this.detachAttack(npcId);
    const had = rec !== null;
    this.endAttack(npcId);
    if (had) this.punishEnd.set(npcId, this.sceneNow()); // landed or missed: the swing really ended
    let outcome = 'cancelledByPhase';
    try {
      // A counter-jab hits for the npcGuard row's counterDamageScale times the NPC's damage
      const baseDmg = rec?.attackDamage ?? state.attackDamage;
      const counterScale = this.guardRowFor(npcId)?.counterDamageScale ?? COMBAT_CONFIG.npc.counterDamageScale;
      const dmg = rec?.kind === 'counter'
        ? Math.max(1, Math.round(baseDmg * counterScale)) : baseDmg;
      this.resolveAttackDamage(npcId, npcSprite, state, (key) => { outcome = key; }, dmg, rec);
    } finally {
      if (had) this.countOutcome(npcId, outcome);
    }
  }

  /** The body of applyAttackDamage: sets the outcome through `setOutcome` as it learns it. */
  resolveAttackDamage(npcId, npcSprite, state, setOutcome, damageToDeal = state.attackDamage, rec = null) {
    console.log(`🥊 ${npcId} applying attack damage, cleared attacking flag`);
    
    if (!window.player || !window.playerHealth) {
      console.log(`⚠️ ${npcId} attack aborted - no player or health system`);
      return;
    }

    // Check if sprite is still valid
    if (!npcSprite || isGone(npcSprite)) {
      console.log(`⚠️ ${npcId} attack aborted - sprite invalid`);
      return;
    }

    // Check if player is still in range (they might have moved during animation)
    const distance = Phaser.Math.Distance.Between(
      npcSprite.x,
      npcSprite.y + (npcSprite._reachDy || 0), // 0 for 80px sprites; a tall sprite's centre sits above its feet
      window.player.x,
      window.player.y
    );

    if (distance > (rec?.attackRange ?? state.attackRange) * 1.5) { // 1.5x range for leniency during animation
      console.log(`${npcId} attack missed - player moved away during animation`);
      setOutcome('missedRange');
      return;
    }

    if (!npcReachesPlayer(npcSprite)) {
      console.log(`${npcId} attack missed - a wall is in the way`);
      setOutcome('missedWall');
      return;
    }

    // The ending was committed mid-swing: no damage
    if (!playerCanBeAttacked()) {
      console.log(`${npcId} attack held - the player cannot be attacked now (KO, ending or wake grace)`);
      setOutcome(attackHeldByGrace() ? 'heldByGrace' : 'pausedByUI');
      return;
    }

    // A conversation or a cutscene opened mid-swing: no damage (7.1b)
    if (attacksPausedByUI()) {
      console.log(`${npcId} attack held - conversation or cutscene open`);
      setOutcome('pausedByUI');
      return;
    }

    // A parry: a press made in the window before this real landing, with the NPC in front. No damage at all, no strain.
    const player = window.player;
    const covers = facingCovers(player.lastDirection || 'down', npcSprite.x - player.x,
                                npcSprite.y + (npcSprite._reachDy || 0) - player.y, // 0 for 80px sprites; a tall sprite's centre sits above its feet
                                COMBAT_CONFIG.block.coverHalfAngle);
    if (covers && window.playerCombat?.consumeParry?.(this.sceneNow(), { recId: rec?.id, sprite: npcSprite })) {
      this.resolveParry(npcId, npcSprite);
      setOutcome('parried');
      return;
    }

    // The player's block (Q or the block button) takes a punch from the front
    const blocked = window.playerCombat?.isBlocking === true && covers;
    if (blocked) {
      const { through, strainRaw } = blockedHit(damageToDeal, COMBAT_CONFIG.block.damageScale, this.hostileConfigFor(npcId)?.blockChip);
      window.playerHealth.damage(through, attackerSource(npcId));
      window.playerCombat.addStrain?.(strainRaw);
      window.playerCombat.showBlockedHit?.(player, through);
      console.log(`🛡️ Player blocked ${npcId}: ${through} of ${damageToDeal} damage got through`);
      setOutcome('blocked');
      return;
    }

    // Apply damage to player
    setOutcome('landed');
    const damage = damageToDeal;
    window.playerHealth.damage(damage, attackerSource(npcId));

    // Play hit animation if available
    this.playHitAnimation(window.player);

    // Visual + audio feedback on hit
    if (window.spriteEffects) {
      window.spriteEffects.flashDamage(window.player);
    }
    if (window.soundManager) {
      window.soundManager.play('hit_impact');
      // Play gender-matched grunt for the player being hit
      const playerSheet = window.breakEscapeConfig?.playerSprite
        || window.gameScenario?.player?.spriteSheet
        || 'male_hacker_hood_v2';
      const isPlayerFemale = playerSheet.startsWith('female_');
      const hpAfter = window.playerHealth?.getHP() ?? Infinity;
      const maxHP   = window.playerHealth?.getMaxHP() ?? 100;
      const isHeavyHit = damage > 5 || hpAfter / maxHP <= 0.25;
      const gruntKey = isPlayerFemale
        ? (isHeavyHit ? 'grunt_female_heavy' : 'grunt_female_soft')
        : (isHeavyHit ? 'grunt_male_heavy'   : 'grunt_male_soft');
      window.soundManager.play(gruntKey);
    }

    // Damage numbers
    if (window.damageNumbers) {
      window.damageNumbers.show(window.player.x, window.player.y - 30, damage, 'damage');
    }

    // Knockback
    if (window.player) {
      // Push from the NPC's reach centre (the point the swing, the cover test and the facing all use), not the raw
      // sprite centre: a tall NPC's centre sits above its feet, so a player between the two was pushed into it.
      applyKnockback(window.player, npcSprite.x, npcSprite.y + (npcSprite._reachDy || 0));
    }

    // Screen effects
    if (window.screenEffects) {
      window.screenEffects.flashDamage();
      window.screenEffects.shakePlayerHit();
    }

    console.log(`${npcId} dealt ${damage} damage to player`);
  }

  /**
   * Play hit/taking-punch animation on a sprite
   * @param {Phaser.GameObjects.Sprite} sprite - The sprite taking damage
   */
  playHitAnimation(sprite) {
    if (!sprite || !sprite.scene) return;

    // Get sprite's current direction
    const direction = sprite.lastDirection || 'down';
    
    // Check if this is player or NPC
    const isPlayer = sprite === window.player;
    
    if (isPlayer) {
      // The hit that knocked the player out: the fall (player-health.js) stays on the sprite
      if (window.playerHealth?.isKO?.()) return;
      // player.js registers the atlas 'taking-punch' as 'hit_<compass>'
      const hitAnimKey = playerHitAnimKey(direction);

      if (sprite.scene.anims.exists(hitAnimKey)) {
        sprite.play(hitAnimKey);
        // The hit does not repeat: go back to walking or idle when it ends, unless
        // something else (a KO, a punch) has taken over the sprite meanwhile.
        sprite.once('animationcomplete', (anim) => {
          if (anim.key !== hitAnimKey || isGone(sprite) || !sprite.anims) return;
          if (sprite.anims.currentAnim?.key !== hitAnimKey) return;
          const dir = sprite.direction || direction;
          const resumeKey = playerResumeAnimKey(sprite.isMoving, dir, (k) => sprite.scene.anims.exists(k));
          if (resumeKey) sprite.anims.play(resumeKey, true);
        });
      }
    } else {
      // NPC hit animations
      const npcId = sprite.npcId;
      if ((sprite.anims?.isPlaying || window.npcAreaAttacks?.isWindingUp?.(npcId) || window.npcAreaAttacks?.isResting?.(npcId)) &&
          sprite.anims?.currentAnim?.key?.startsWith(`npc-${npcId}-stomp-`)) return;
      if (npcId) {
        const hitAnimKey = `npc-${npcId}-hit-${direction}`;
        
        if (sprite.scene.anims.exists(hitAnimKey)) {
          sprite.play(hitAnimKey);
        }
      }
    }
  }

  /**
   * Play attack animation
   * @param {Phaser.GameObjects.Sprite} npcSprite
   * @param {string} npcId
   * @param {Object} state - NPC hostile state
   */
  playAttackAnimation(npcSprite, npcId, state) {
    if (!npcSprite || !npcId) {
      this.cancelAttack(npcId, 'phase');
      return;
    }
    // Everything scheduled below belongs to this record; a cancel removes it all, and a stale
    // callback that still fires finds a different (or no) record and does nothing
    const rec = this.attacks.get(npcId);
    const id = rec?.id;
    const current = () => !!rec && this.attacks.get(npcId)?.id === id;

    const direction = getNPCDirection(npcId, npcSprite);
    const attackAnimKey = this.attackAnimKeyFor(npcId, npcSprite, rec?.kind);

    console.log(`🥊 NPC ${npcId} attempting attack animation: ${attackAnimKey}`);

    // Try to play cross-punch animation
    if (npcSprite.scene.anims.exists(attackAnimKey)) {
      // Stop any current animation
      if (npcSprite.anims.isPlaying) {
        npcSprite.anims.stop();
      }

      npcSprite.play(attackAnimKey);
      const anim = npcSprite.scene.anims.get?.(attackAnimKey);
      if (typeof anim?.duration === 'number' && anim.duration > 0) this.swingMs.set(npcId, anim.duration);
      console.log(`🥊 Playing NPC attack animation: ${attackAnimKey}`);

      // Safety timeout to ensure flag is cleared even if animation doesn't complete
      const maxAttackDuration = 2000; // 2 seconds max
      const safetyTimeout = this.scene.time.delayedCall(maxAttackDuration, () => {
        // No record (a caller that never opened one): still free the NPC, as before records existed
        if (!rec) { this.endAttack(npcId); return; }
        if (!current()) return;
        console.warn(`⚠️ Attack animation timeout for ${npcId}, clearing flag`);
        this.cancelAttack(npcId, 'timeout');
      });

      // Apply damage when animation completes, then return to idle
      const onComplete = (anim) => {
        if (!current()) return; // a stale listener from a swing that was called off
        if (anim.key === attackAnimKey && !isGone(npcSprite)) {
          // Apply damage on animation complete (closes the record, with the safety timer and listener)
          this.applyAttackDamage(npcId, npcSprite, state);

          const idleAnimKey = `npc-${npcId}-idle-${direction}`;
          if (npcSprite.scene.anims.exists(idleAnimKey)) {
            npcSprite.play(idleAnimKey);
          }
        } else {
          // A different animation took over, or the sprite is gone: the swing is over
          this.cancelAttack(npcId, 'phase');
        }
      };
      if (rec) {
        rec.safetyTimer = safetyTimeout;
        rec.onComplete = onComplete;
        rec.animSprite = npcSprite;
      }
      npcSprite.once('animationcomplete', onComplete);
    } else {
      console.warn(`⚠️ Attack animation not found: ${attackAnimKey}, using fallback`);

      // Fallback: red tint + delayed damage
      console.log(`🥊 Using fallback attack for ${npcId}`);
      if (window.spriteEffects) {
        window.spriteEffects.applyAttackTint(npcSprite);
      }

      // Safety timeout to ensure flag is cleared
      const maxAttackDuration = 2000;
      const safetyTimeout = this.scene.time.delayedCall(maxAttackDuration, () => {
        // No record (a caller that never opened one): still free the NPC, as before records existed
        if (!rec) { this.endAttack(npcId); return; }
        if (!current()) return;
        console.warn(`⚠️ Fallback attack timeout for ${npcId}, clearing flag`);
        this.cancelAttack(npcId, 'timeout');
      });

      // Apply damage and remove tint after animation duration
      const landMs = COMBAT_CONFIG.player.punchAnimationDuration;
      this.swingMs.set(npcId, landMs);
      const landTimer = this.scene.time.delayedCall(landMs, () => {
        if (!current()) return;
        this.applyAttackDamage(npcId, npcSprite, state);

        if (window.spriteEffects && npcSprite && !isGone(npcSprite)) {
          window.spriteEffects.clearAttackTint(npcSprite);
        }
      });
      if (rec) {
        rec.safetyTimer = safetyTimeout;
        rec.landTimer = landTimer;
        rec.landAt = this.sceneNow() + landMs;
      }
    }
  }

  /**
   * Called from game update loop for NPCs in hostile behavior
   * @param {string} npcId
   * @param {Phaser.GameObjects.Sprite} npcSprite
   */
  update(npcId, npcSprite) {
    // Attempt attack if possible
    this.attemptAttack(npcId, npcSprite);
  }
}
