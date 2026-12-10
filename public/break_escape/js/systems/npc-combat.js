/**
 * NPC Combat System
 * Handles NPC attacks on the player
 */

import { COMBAT_CONFIG } from '../config/combat-config.js';
import { applyKnockback } from '../utils/knockback.js';
import { getNPCDirection } from './npc-sprites.js';
import { playerCanBeAttacked, attacksPausedByUI, minigameBlocksAttacks, ATTACK_RESUME_GRACE_MS } from './npc-attack-guard.js';
import { feetClear, playerFeet } from './interaction-walls.js';
import { resolveFightStyle, npcIsGuarding, blockedDamage, facingCovers, resolvePoise, resolveStaggerMs, restAfterSwing, restJitterFactor } from './fight-styles.js';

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
  'cancelledByGuardBreak', 'cancelledByPhase', 'missedRange', 'missedWall', 'pausedByUI', 'timeout'];
const CANCEL_REASON_KEYS = {
  hit: 'cancelledByHit', poise: 'cancelledByPoise', guardBreak: 'cancelledByGuardBreak', phase: 'cancelledByPhase',
  parry: 'parried', ko: 'cancelledByHit', ui: 'pausedByUI', timeout: 'timeout', range: 'missedRange', wall: 'missedWall'
};
export function emptyOutcomes() {
  return Object.fromEntries(OUTCOME_KEYS.map((k) => [k, 0]));
}

const DEFAULT_SWING_MS = 750; // a 6-frame swing at 8 fps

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
    this.poise = new Map(); // npcId -> { value, at }
    this.firstArrivalAt = new Map();
    this.swingMs = new Map();
    this.attackCount = new Map();
    this.lastPushAt = new Map();
    this.npcAttacking = new Set(); // Track NPCs currently in attack animation
    this.lastMinigameOpenAt = 0; // When a minigame was last seen open (7.1b grace)
    this.npcOpenUntil = new Map(); // npcId -> scene time its recovery ends (guards again after)
    // One record per attack in flight: npcId -> { id, kind, phase: 'windup' | 'swing', windupTimer,
    // safetyTimer, landTimer, onComplete, animSprite, startedAt, landAt }. Every way an attack stops
    // early goes through cancelAttack, so no timer or listener of a dead attack can land damage.
    this.attacks = new Map();
    this.attackSeq = 0;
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
    if (npcId) this.outcomes.delete(npcId);
    else this.outcomes.clear();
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
   * @param {string} reason 'hit' | 'ko' | 'poise' | 'guardBreak' | 'phase' | 'ui' | 'timeout' | 'range' | 'wall'
   * @returns {boolean} whether there was an attack to cancel
   */
  cancelAttack(npcId, reason = 'phase') {
    if (window.attackTelegraph && typeof window.attackTelegraph.hide === 'function') {
      window.attackTelegraph.hide(npcId);
    }
    const rec = this.detachAttack(npcId);
    if (rec) this.countOutcome(npcId, CANCEL_REASON_KEYS[reason] || 'cancelledByPhase');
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
    const name = window.npcBehaviorManager?.getBehavior?.(npcId)?.config?.hostile?.fightStyle;
    return resolveFightStyle(name);
  }

  /**
   * Whether the NPC has its guard up: a guarding style that is hostile,
   * standing (not walking in), not winding up or swinging, and past its recovery.
   * @param {string} npcId
   */
  isGuarding(npcId) {
    const style = this.styleFor(npcId);
    if (!style.guards) return false;
    const state = window.npcHostileSystem?.getState?.(npcId);
    if (!state?.isHostile || state.isKO) return false;
    const behavior = window.npcBehaviorManager?.getBehavior?.(npcId);
    return npcIsGuarding({
      style,
      attacking: this.npcAttacking.has(npcId),
      moving: behavior?.isMoving === true,
      now: this.sceneNow(),
      openUntil: this.npcOpenUntil.get(npcId) || 0
    });
  }

  /** Whether the NPC is winding up or swinging with armour: hits don't stop it. */
  isArmoured(npcId) {
    return this.npcAttacking.has(npcId) && this.styleFor(npcId).armouredWindup === true;
  }

  /** Forget an NPC's first arrival and rest (it stopped being hostile, or came back from a leash): its next wind-up waits firstSwingDelayMs again. */
  resetArrival(npcId) {
    this.firstArrivalAt.delete(npcId);
    this.restUntil.delete(npcId);
    this.attackCount.delete(npcId);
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
  }

  /** An NPC with no authored behavior.hostile block (every ca* episode person): it keeps the pre-rework timing. */
  isBystander(npcId) {
    return window.npcHostileSystem?.getState?.(npcId)?.bystander !== false;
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
    const until = this.sceneNow() + ms;
    this.staggeredUntil.set(npcId, until);
    // The rest (set when the swing was called off) now starts at the end of the stagger
    this.restUntil.set(npcId, Math.max(this.restUntil.get(npcId) ?? 0, this.sceneNow()) + ms);
    return true;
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
  canAttack(npcId) {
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
    if (now < (this.restUntil.get(npcId) || 0)) return false;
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
    if (!this.canAttack(npcId)) {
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
    if (!this.isBystander(npcId) && !this.restUntil.has(npcId) && !this.attackCount.get(npcId)) {
      const now = this.sceneNow();
      if (!this.firstArrivalAt.has(npcId)) this.firstArrivalAt.set(npcId, now);
      if (now - this.firstArrivalAt.get(npcId) < COMBAT_CONFIG.npc.firstSwingDelayMs) return false;
    }

    // Start attack sequence
    this.performAttack(npcId, npcSprite, state);
    return true;
  }

  /**
   * Perform attack sequence
   * @param {string} npcId
   * @param {Phaser.GameObjects.Sprite} npcSprite
   * @param {Object} state - NPC hostile state
   */
  performAttack(npcId, npcSprite, state) {
    // Mark NPC as attacking
    this.npcAttacking.add(npcId);
    console.log(`🥊 ${npcId} starting attack sequence, added to attacking set (size: ${this.npcAttacking.size})`);
    
    this.attackCount.set(npcId, (this.attackCount.get(npcId) || 0) + 1);
    // Bystander: the next swing may start one attackCooldown after this one started (start to start, as before the rework)
    if (this.isBystander(npcId)) {
      this.restUntil.set(npcId, this.sceneNow() + (state?.attackCooldown ?? COMBAT_CONFIG.npc.defaultAttackCooldown));
    }

    // Show telegraph, as long as the NPC's style winds up for
    const windup = this.styleFor(npcId).windupMs || COMBAT_CONFIG.npc.attackWindupDuration;
    if (window.attackTelegraph) {
      window.attackTelegraph.show(npcId, npcSprite, windup);
    }

    // A stale record (should not exist: canAttack refuses while attacking) is closed first, and counted
    if (this.detachAttack(npcId)) {
      console.warn(`⚠️ ${npcId} had a leftover attack record; closing it as cancelledByPhase`);
      this.countOutcome(npcId, 'cancelledByPhase');
    }
    const id = ++this.attackSeq;
    const rec = { id, kind: 'melee', phase: 'windup', windupTimer: null, safetyTimer: null, landTimer: null,
      onComplete: null, animSprite: null, startedAt: this.sceneNow(), landAt: null };
    this.attacks.set(npcId, rec);
    this.countOutcome(npcId, 'started');

    // Play attack animation after windup, unless the attack was called off meanwhile
    rec.windupTimer = this.scene.time.delayedCall(windup, () => {
      if (this.attacks.get(npcId)?.id !== id) return;
      this.startAttackAnimation(npcId, npcSprite, state);
    });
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
    if (!npcSprite || npcSprite.destroyed) {
      console.log(`${npcId} sprite destroyed during attack`);
      this.cancelAttack(npcId, 'phase');
      return;
    }

    // The player was knocked out during the windup: stand down (CF-D)
    if (!playerCanBeAttacked()) {
      this.cancelAttack(npcId, 'ui'); // one key for "the player cannot be attacked": pausedByUI (also at the landing)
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

    if (distance > state.attackRange) {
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
    if (rec) rec.phase = 'swing';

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
    // Clear attacking flag - must be first to ensure it's always cleared. The record is closed
    // here (timers and listener gone) and counted once, under the outcome reached below.
    const had = this.detachAttack(npcId) !== null;
    this.endAttack(npcId);
    let outcome = 'cancelledByPhase';
    try {
      this.resolveAttackDamage(npcId, npcSprite, state, (key) => { outcome = key; });
    } finally {
      if (had) this.countOutcome(npcId, outcome);
    }
  }

  /** The body of applyAttackDamage: sets the outcome through `setOutcome` as it learns it. */
  resolveAttackDamage(npcId, npcSprite, state, setOutcome) {
    console.log(`🥊 ${npcId} applying attack damage, cleared attacking flag`);
    
    if (!window.player || !window.playerHealth) {
      console.log(`⚠️ ${npcId} attack aborted - no player or health system`);
      return;
    }

    // Check if sprite is still valid
    if (!npcSprite || npcSprite.destroyed) {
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

    if (distance > state.attackRange * 1.5) { // 1.5x range for leniency during animation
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
      console.log(`${npcId} attack held - the player cannot be attacked now (KO or ending)`);
      setOutcome('pausedByUI');
      return;
    }

    // A conversation or a cutscene opened mid-swing: no damage (7.1b)
    if (attacksPausedByUI()) {
      console.log(`${npcId} attack held - conversation or cutscene open`);
      setOutcome('pausedByUI');
      return;
    }

    // The player's block (Q or the block button) takes a punch from the front
    const player = window.player;
    const blocked = window.playerCombat?.isBlocking === true &&
      facingCovers(player.lastDirection || 'down', npcSprite.x - player.x, npcSprite.y - player.y,
                   COMBAT_CONFIG.block.coverHalfAngle);
    if (blocked) {
      const through = blockedDamage(state.attackDamage, COMBAT_CONFIG.block.damageScale);
      window.playerHealth.damage(through, attackerSource(npcId));
      window.playerCombat.showBlockedHit?.(player, through);
      console.log(`🛡️ Player blocked ${npcId}: ${through} of ${state.attackDamage} damage got through`);
      setOutcome('blocked');
      return;
    }

    // Apply damage to player
    setOutcome('landed');
    const damage = state.attackDamage;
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
      applyKnockback(window.player, npcSprite.x, npcSprite.y);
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
      // player.js registers the atlas 'taking-punch' as 'hit_<compass>'
      const hitAnimKey = playerHitAnimKey(direction);

      if (sprite.scene.anims.exists(hitAnimKey)) {
        sprite.play(hitAnimKey);
        // The hit does not repeat: go back to walking or idle when it ends, unless
        // something else (a KO, a punch) has taken over the sprite meanwhile.
        sprite.once('animationcomplete', (anim) => {
          if (anim.key !== hitAnimKey || sprite.destroyed || !sprite.anims) return;
          if (sprite.anims.currentAnim?.key !== hitAnimKey) return;
          const dir = sprite.direction || direction;
          const resumeKey = playerResumeAnimKey(sprite.isMoving, dir, (k) => sprite.scene.anims.exists(k));
          if (resumeKey) sprite.anims.play(resumeKey, true);
        });
      }
    } else {
      // NPC hit animations
      const npcId = sprite.npcId;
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
    // 'attack' is the cross-punch; a jabbing style uses lead-jab when the sprite has it
    let attackAnimKey = `npc-${npcId}-attack-${direction}`;
    if (this.styleFor(npcId).attack === 'jab' && npcSprite.scene.anims.exists(`npc-${npcId}-jab-${direction}`)) {
      attackAnimKey = `npc-${npcId}-jab-${direction}`;
    }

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
        if (anim.key === attackAnimKey && !npcSprite.destroyed) {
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

        if (window.spriteEffects && npcSprite && !npcSprite.destroyed) {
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
