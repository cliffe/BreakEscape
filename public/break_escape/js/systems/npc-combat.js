/**
 * NPC Combat System
 * Handles NPC attacks on the player
 */

import { COMBAT_CONFIG } from '../config/combat-config.js';
import { applyKnockback } from '../utils/knockback.js';
import { getNPCDirection } from './npc-sprites.js';
import { playerCanBeAttacked, attacksPausedByUI, minigameBlocksAttacks, ATTACK_RESUME_GRACE_MS } from './npc-attack-guard.js';
import { feetClear, playerFeet } from './interaction-walls.js';
import { resolveFightStyle, npcIsGuarding, blockedDamage, facingCovers } from './fight-styles.js';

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

export class NPCCombat {
  /** Can this NPC's blow land on the player now? (the chase code keeps closing in when it can't) */
  canReachPlayer(npcSprite) {
    return window.player ? npcReachesPlayer(npcSprite) : true;
  }

  constructor(scene) {
    this.scene = scene;
    this.npcAttackTimers = new Map(); // npcId -> last attack time
    this.npcAttacking = new Set(); // Track NPCs currently in attack animation
    this.lastMinigameOpenAt = 0; // When a minigame was last seen open (7.1b grace)
    this.npcOpenUntil = new Map(); // npcId -> time its recovery ends (guards again after)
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
   * Intended (R1 m3): the NPC is free to move from the hit, not from the end of its flinch; the
   * attack cooldown (counted from the wind-up start) is what keeps it from swinging again at once.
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
      now: Date.now(),
      openUntil: this.npcOpenUntil.get(npcId) || 0
    });
  }

  /** Whether the NPC is winding up or swinging with armour: hits don't stop it. */
  isArmoured(npcId) {
    return this.npcAttacking.has(npcId) && this.styleFor(npcId).armouredWindup === true;
  }

  /** The attack is over (landed, missed or called off): open for its recovery. */
  endAttack(npcId) {
    if (this.npcAttacking.delete(npcId)) {
      this.npcOpenUntil.set(npcId, Date.now() + this.styleFor(npcId).recoveryMs);
    }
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

    // Check cooldown
    const lastAttackTime = this.npcAttackTimers.get(npcId) || 0;
    const now = Date.now();
    const timeSinceLast = now - lastAttackTime;

    return timeSinceLast >= state.attackCooldown;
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
    
    // Update attack timer
    this.npcAttackTimers.set(npcId, Date.now());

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
