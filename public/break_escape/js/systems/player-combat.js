/**
 * Player Combat System
 * Handles player punch attacks on hostile NPCs
 */

import { COMBAT_CONFIG } from '../config/combat-config.js';
import { overheadLift } from '../utils/constants.js';
import { applyKnockback, punchKnockbackFor } from '../utils/knockback.js';
import { wallClearFrom, playerFeet } from './interaction-walls.js';
import { nextComboStep, PUNCH_COMBO, directionToward, blockedDamage } from './fight-styles.js';
import { hitStop, poiseBreak, guardBreak, frozenMsSince } from './combat-feedback.js';
import { attacksPausedByUI } from './npc-attack-guard.js';
import { isAuthoredFighter } from './hostile-config.js';
import { parryWindowFor, inParryWindow, classifyPress, registerMiss, topLockFloor, isLocked, strainGain, strainDrained } from './parry.js';
import { isGone } from '../utils/phaser-alive.js';
import { punchIsOpen, nextCarry, cleaveSplit, glanceScale, glancedDamage, isLonePress, resolveLonePressMs } from './glancing-hits.js';
import { CombatEvents } from '../events/combat-events.js';

/**
 * True when the scenario turns player attacks off (top-level
 * "disableAttacks": true, e.g. the SIS serious games). The player stays in
 * interact mode: no punching, no mode toggle, no combat tutorial step.
 */
export function attacksDisabled() {
  return window.gameScenario?.disableAttacks === true;
}

/** True while the tutorial's step on screen asks for a punch (TutorialManager.isPractisingAttack). */
function practisingAttack() {
  return window.getTutorialManager?.()?.isPractisingAttack?.() === true;
}

/** Half-angle of the punch cone in degrees (combat-config.js, 7.1h). */
export function punchConeHalfAngle() {
  const a = COMBAT_CONFIG.player.punchConeHalfAngle;
  return (typeof a === 'number' && a > 0 && a <= 90) ? a : 40;
}

// cueTooFar: how far off a hostile can be and still be what the punch was meant for, and the gap between cues
const TOO_FAR_NOTICE_RANGE = 200;
const TOO_FAR_GAP_MS = 4000;
// cueFacingAway: the gap between "Turn to face them" cues
const FACING_AWAY_GAP_MS = 2500;

// A press turns to a calm foe only when no hit or chair kick has landed for this long and no fight is on this close (calmFoeToFace)
const CALM_FACE_AFTER_HIT_MS = 2000;
// After a foe goes down, presses left over from the fight never open "Accuse X?" on a suspect standing by, for this long
const SLIP_AFTER_KO_MS = 2000;
const CALM_FACE_FIGHT_RANGE = 300;
const CALM_FACE_SETTLE_MS = 350; // presses this soon after such a turn do nothing: a double tap must not punch who it turned to

const CLICK_KICK_SLACK = 16; // px of extra reach for a chair the player clicked

/** True when the NPC's sprite is a static prop (staticSprite: a patient in a bed). */
function isStaticNpc(npcId, npcSprite) {
  if (npcSprite) return npcSprite._staticNpc === true; // the sprite the swing already holds
  for (const roomId in window.rooms || {}) {
    for (const sprite of window.rooms[roomId]?.npcSprites || []) {
      if (sprite?.npcId === npcId) return sprite._staticNpc === true;
    }
  }
  const npc = window.npcManager?.getNPC?.(npcId); // the manager stores the sprite as _sprite
  return (npc?._sprite || npc?.sprite)?._staticNpc === true;
}

/**
 * One punch landing on one NPC: a calm NPC turns hostile and emits npc_attacked:<id>, then damage.
 * Shared by the ordinary swing and the fresh hit after a deduction fight confirm (EP1), which
 * re-checks that the NPC can still be hit (not KO, not koImmune) and reads its hostility afresh.
 */
export function landPunch(combat, npcId, damage, wasHostile, npcSprite, kind, info) {
  const hostile = window.npcHostileSystem;
  if (!hostile) return;
  // A non-combatant is not a punch target (the swing skips it); this covers a caller that names one directly
  if (hostile.isNPCNonCombatant?.(npcId)) return;
  if (wasHostile === undefined) {
    if (hostile.isNPCKO(npcId) || hostile.isNPCKOImmune?.(npcId) || hostile.isNPCWakeHeld?.(npcId)) return;
    wasHostile = hostile.isNPCHostile(npcId);
  }
  // If NPC is not hostile, convert them to hostile, unless it is a static prop sprite (a patient
  // in a bed): it cannot fight back, and a hostile patient could never be talked to again
  // (threat music, fight-mode input, "past talking"). Damage and the event still happen.
  if (!wasHostile) {
    if (isStaticNpc(npcId, npcSprite)) {
      console.log(`💢 Player attacked static NPC ${npcId} - staying calm (cannot fight back)`);
    } else {
      console.log(`💢 Player attacked non-hostile NPC ${npcId} - converting to hostile!`);
      hostile.setNPCHostile(npcId, true);
    }
    // NPC behavior system automatically detects hostile state changes

    // Emit specific event so handler NPCs (e.g. Agent 0x99) can react
    if (window.eventDispatcher) {
      window.eventDispatcher.emit(`npc_attacked:${npcId}`, { npcId, wasFriendly: true });
    }
  }

  // Damage the NPC (now hostile or was already hostile)
  if (damage > 0) {
    // The calm-after-leash clock counts from the last hit, so a player punching from just outside the leash keeps the fight
    try { window.npcBehaviorManager?.getBehavior?.(npcId)?.noteHit?.(); } catch (e) { /* the clock is optional */ }
    combat.applyDamage(npcId, damage, kind, info);
  }
}

/**
 * How far the player's collision-box centre sits below the sprite centre, from the body's own offset:
 * 31 for an 80px sprite (offset 66, height 10), 23 for the legacy 64px one. The game never sets
 * `isAtlas` on the player, so that flag only decides when there is no body to read.
 */
function footOffsetY(player) {
  const { offset, height } = player.body || {};
  const dy = offset?.y + height / 2 - player.height / 2;
  return Number.isFinite(dy) ? dy : (player.isAtlas ? 31 : 23);
}

/** The punch cone's origin: the player's foot / collision-box centre, not the sprite centre (EP1-R2-1). */
export function punchOrigin(player) {
  return { x: player.x, y: player.y + footOffsetY(player) };
}

/** How much further ahead a punch thrown up or down (or diagonally) also reaches, px. */
const VERTICAL_REACH_PX = 8;

/**
 * Does a punch from `origin` reach this body? The cone from the feet, or the same cone started a little
 * ahead when it is thrown up or down. Bodies are wider than they are deep, so a foe above or below is
 * further off, feet to feet, than one beside the player: without this, one that stops at its own attack
 * range (40 px) above or below can hit the player and not be hit back.
 */
export function punchReachesBody(combat, body, origin, direction, range) {
  if (combat.bodyOverlapsCone(body, origin.x, origin.y, direction, range)) return true;
  const ahead = /^up/.test(direction) ? -VERTICAL_REACH_PX : /^down/.test(direction) ? VERTICAL_REACH_PX : 0;
  return ahead !== 0 && combat.bodyOverlapsCone(body, origin.x, origin.y + ahead, direction, range);
}

export class PlayerCombat {
  /** Is this NPC (still) inside the punch cone with a clear line from the player's feet? */
  stillInReach(npcSprite, punchRange) {
    try {
      if (!npcSprite || !window.player) return false;
      const feet = playerFeet(window.player) || { x: window.player.x, y: window.player.y };
      const direction = window.player.lastDirection || 'down';
      const origin = punchOrigin(window.player);
      if (!punchReachesBody(this, npcSprite.body, origin, direction, punchRange)) return false;
      return wallClearFrom(feet, npcSprite, { combat: true });
    } catch (e) { return false; }
  }

  constructor(scene) {
    this.scene = scene;
    this.lastPunchTime = 0;
    this.lastHitLandedAt = 0; // Date.now() of the last punch that landed on an NPC
    this.lastFoeDownAt = 0; // Date.now() of the last punch that knocked a hostile NPC out
    this.isPunching = false;
    // The punch being thrown: 'jab' or 'cross' (COMBAT_CONFIG.interactionModes)
    this.currentPunch = 'jab';
    // The combo (fight-styles.js PUNCH_COMBO): the step last thrown, when it
    // ended, and a press made mid-punch that is thrown as soon as it can be
    this.comboStep = -1;
    this.lastPunchEndedAt = 0;
    this.queuedPress = false;
    // The punch animation in flight: a token (newest punch wins) and its animationcomplete listener (playPunchAnimation)
    this.punchAnimToken = 0;
    this.punchAnimListener = null;
    this.punchAnimTimeout = null;
    // Open hits and glancing hits (glancing-hits.js), in memory only: the throw being prepared by attack() (moved to throwRecord by
    // punch(), cleared by finishPunch()) and the combo credit a fresh open combo opener carries to its next punches
    this.pendingThrow = null;
    this.throwRecord = null;
    this.comboCarry = null;
    // Every real punch press ({ seq, t } in scene time) and the seq the last throw used up: a queued press that is alone counts as fresh
    this.pressLog = [];
    this.pressSeq = 0;
    this.thrownSeq = 0;
    this.loneArmed = false; // set by a cross and by a block release, spent by the next throw (the lone-press rule's one credit per combo)
    this.isBlocking = false;
    // Parry (slice 4): the last fresh block press, the miss lock, and the guard strain meter
    this.blockPress = null;       // { at, source, canParry, used } (scene time); latched whether or not Q is still held
    this.lastPressAt = null;
    this.earlyRecId = null;
    this.parryLock = null;        // { level, lastMissAt, until }
    this.strain = { value: 0, from: 0, lastBlockedAt: null };
    this.stunUntil = 0;
    // R3 m2: a KO or a fight starting begins with a clean lock. A reload (respawn, room change) builds a fresh PlayerCombat, so this
    // covers the in-page cases. Stale instances ignore the events.
    window.eventDispatcher?.on?.('player_ko', () => { if (window.playerCombat === this) { this.clearParryLock(); this.comboCarry = null; this.loneArmed = false; this.dropQueuedPress(); } });
    window.eventDispatcher?.on?.('npc_hostile_state_changed', (d) => { if (d?.isHostile && !d.restored && window.playerCombat === this) this.clearParryLock(); });

    console.log('✅ Player combat system initialized');
  }

  /**
   * Click and tap always move or interact now; the old toggle's modes are
   * gone. Kept so older callers and the test bridge still get an answer.
   * @returns {string}
   */
  getInteractionMode() {
    return 'interact';
  }

  /** The settings (damage, cooldown, animation) of the punch being thrown. */
  getCurrentModeConfig() {
    return COMBAT_CONFIG.interactionModes[this.currentPunch] || COMBAT_CONFIG.interactionModes.jab;
  }

  /**
   * Check if the player can throw a punch of this kind now (cooldown)
   * @param {string} [kind] - 'jab' or 'cross'
   * @returns {boolean}
   */
  canPunch() {
    if (attacksDisabled() || this.isBlocking) {
      return false;
    }
    return Date.now() - this.lastPunchTime >= this.recoveryAfterLastPunch();
  }

  /**
   * A punch's cooldown is the recovery after it: a jab is quickly followed,
   * a cross holds the player for longer. (Measuring the next punch's own
   * cooldown made the cross wait so long the combo window closed first.)
   */
  recoveryAfterLastPunch() {
    if (!this.lastPunchTime) return 0;
    const modeConfig = COMBAT_CONFIG.interactionModes[this.currentPunch] || COMBAT_CONFIG.interactionModes.jab;
    return modeConfig.cooldown || COMBAT_CONFIG.player.punchCooldown;
  }

  /**
   * Fists stay down while a minigame or overlay is open (the title screen,
   * a conversation, the phone): click and tap don't reach the game then either.
   */
  fightingPaused() {
    return !!window.MinigameFramework?.currentMinigame || window.playerHealth?.isKO?.() === true;
  }

  /**
   * The punch button, F and right-click: throws the next punch of the combo
   * (jab, jab, cross for three presses in a row). A press while a punch is
   * still playing is kept and thrown when it ends, so quick presses aren't lost.
   * @param {{x:number, y:number}} [toward] - world point to face (right-click);
   *   without it the player turns to the nearest hostile in reach, if any, or else to a calm foe (calmFoeToFace)
   * @returns {boolean} true if a punch was thrown or queued
   */
  attack(toward = null, { queued = false } = {}) {
    if (attacksDisabled() || this.isBlocking || !window.player) return false;
    if (this.isStunned()) return false;
    if (this.fightingPaused()) return false;
    window.seating?.standUp(); // punching gets the player off a chair
    if (!queued) {
      this.notePress();
      this.practicePress = practisingAttack(); // a kept press stays practice if the step ends before it is thrown
    }

    if (this.isPunching) {
      this.queuedPress = true;
      return true;
    }

    const step = nextComboStep(this.comboStep, Date.now() - this.lastPunchEndedAt);
    const kind = PUNCH_COMBO[step];
    const hadQueuedPress = this.queuedPress;
    if (!this.canPunch()) {
      this.queuedPress = true;
      this.scheduleQueuedPress();
      return true;
    }

    if (toward) {
      window.player.lastDirection = directionToward(toward.x - window.player.x, toward.y - window.player.y);
      window.player.direction = window.player.lastDirection;
    } else {
      const reach = COMBAT_CONFIG.player.punchRange + 32;
      // Beside a calm foe but facing away: this press only turns the player, so nobody is hit by a stray one. The next press throws.
      // Not for the tutorial's practice punch: it reaches nobody calm, and must be thrown to count.
      if (!this.faceNearestHostile(reach) && !queued && !practisingAttack()) {
        const settling = Date.now() - (this.calmTurnAt || 0) < CALM_FACE_SETTLE_MS;
        const turned = !settling && this.faceCalmFoe(reach);
        if (turned) this.cueTurned();
        if (settling || turned) {
          this.dropQueuedPress();
          return false;
        }
      }
    }

    const before = { comboStep: this.comboStep, comboCarry: this.comboCarry, loneArmed: this.loneArmed };
    this.comboStep = step;
    // From here this call really throws (the call that only queued a press returned above), so only it sets, clears or spends the carry.
    // A fresh press is a real press that throws at once (not from the queued-press timer, nothing already queued), or a queued press
    // that is a lone deliberate press (isLonePress: a touch player's early reply tap, not a mash).
    const lone = queued && this.loneArmed && isLonePress(this.pressLog, this.thrownSeq, this.lonePressMs());
    this.pendingThrow = this.makeThrow(step, lone || (!queued && !hadQueuedPress));
    this.thrownSeq = this.pressSeq;
    // one lone credit per combo: only the press after a cross or a block release can use it (it is spent by every throw)
    this.loneArmed = kind === 'cross';
    const thrown = this.punch(kind);
    if (!thrown) { this.pendingThrow = null; Object.assign(this, before); } // a throw that did not happen spends no carry and arms no credit
    if (thrown && !queued && !this.cueTooFar()) this.cueFacingAway();
    if (thrown && window.getTutorialManager) window.getTutorialManager().notifyAttackedInCombatMode();
    return thrown;
  }

  /**
   * A press that swings at air while a standing hostile is in sight but beyond the punch says so,
   * in the damage numbers' floating text over the player, at most once every few seconds. True when it said so.
   */
  cueTooFar() {
    const now = Date.now();
    if (now - (this.tooFarAt || 0) < TOO_FAR_GAP_MS || this.swingHasTarget()) return false;
    const foe = this.nearestHostile(TOO_FAR_NOTICE_RANGE);
    const { player } = window;
    // Within the punch's own length it is an angle or a wall that missed, not the distance
    if (!foe || Math.hypot(foe.x - player.x, foe.y + (foe._reachDy || 0) - player.y) <= COMBAT_CONFIG.player.punchRange) return false;
    this.tooFarAt = now;
    window.damageNumbers?.show?.(player.x, player.y - 40, 'Too far away', 'blocked');
    return true;
  }

  /**
   * A press that swings at air while someone it could hit stands within reach to the side or behind says so
   * ("Turn to face them"), at most once every FACING_AWAY_GAP_MS. Only words: the hit rules, reach and timing are
   * the same. Not with something already in the swing, after a "Too far away" from the same press (attack() asks
   * only when that one stayed quiet), or for the tutorial's practice punch. Who counts: a hostile or a calm authored foe
   * (isCalmFoe) that a punch thrown their way would reach (swingReaches, the hit test); friendly or staff NPCs never.
   */
  cueFacingAway() {
    const now = Date.now();
    const { player } = window;
    if (!player || now - (this.facingAwayAt || 0) < FACING_AWAY_GAP_MS) return;
    if (practisingAttack() || this.swingHasTarget()) return;
    const facing = player.lastDirection || 'down';
    const hostile = window.npcHostileSystem;
    let behind = false;
    for (const roomId in window.rooms || {}) {
      if (behind) break;
      if (window.roomDormancy?.isDormant?.(roomId)) continue; // previewed: nothing there can be hit
      for (const sprite of window.rooms[roomId]?.npcSprites || []) {
        if (!sprite?.npcId || !sprite.visible || isGone(sprite)) continue;
        if (hostile?.isNPCNonCombatant?.(sprite.npcId) || hostile?.isNPCKO?.(sprite.npcId)) continue; // a punch passes through them
        // Only a foe: a hostile, or a calm NPC the scenario wrote as able to fight. Friendly staff behind you are not a target.
        if (hostile?.isNPCHostile?.(sprite.npcId) !== true && !this.isCalmFoe?.(sprite)) continue;
        const direction = this.directionTo(sprite);
        if (direction !== facing && this.swingReaches(sprite, direction)) { behind = true; break; }
      }
    }
    if (!behind) return;
    this.facingAwayAt = now;
    window.damageNumbers?.show?.(player.x, player.y - 40, 'Turn to face them', 'blocked');
  }

  /** Throw a queued press once the cooldown of the next punch allows it. */
  scheduleQueuedPress() {
    if (this._queuedTimer) return;
    const wait = Math.max(0, this.recoveryAfterLastPunch() - (Date.now() - this.lastPunchTime));
    this._queuedTimer = this.scene.time.delayedCall(wait, () => {
      this._queuedTimer = null;
      if (this.queuedPress && !this.isPunching) {
        this.queuedPress = false;
        if (!this.attack(undefined, { queued: true })) this.dropQueuedPress(); // dropped (paused, blocking, stunned): forget the press
      }
    });
  }

  /** A queued press is discarded (a block, a guard break, a paused timer): take the presses still waiting out of the log so they do not count against the next lone reply. */
  dropQueuedPress() {
    this.queuedPress = false;
    this.pressLog = this.pressLog.filter((e) => e.seq <= this.thrownSeq);
  }

  /** Log one real press (the queued-press timer's own call is not a press). */
  notePress() {
    this.pressLog.push({ seq: ++this.pressSeq, t: this.sceneNow() });
    if (this.pressLog.length > 12) this.pressLog.shift();
    window.npcCombat?.notePress?.(this.pressLog.at(-1).t); // pressing on a red shield makes that guard hold
  }

  /** The lone-press window (ms): the scenario's combat.lonePressMs, else the dial's column. */
  lonePressMs() {
    return resolveLonePressMs({ dialValue: this.dialRow().lonePressMs, scenarioValue: window.gameScenario?.combat?.lonePressMs });
  }

  /** Scene time for the glancing rules (never Date.now()). */
  sceneNow() {
    return window.npcCombat?.sceneNow?.() ?? this.scene?.time?.now ?? 0;
  }

  /**
   * The throw record of a punch about to be thrown: { fresh, snapshot, snapshotOpen, thrownAt, carryOpen }. The snapshot holds every
   * authored, hostile, visible, standing foe within punchRange + 32 (the faceNearestHostile radius) and which of them are open now.
   * It is only taken for a fresh press; the combo credit is set, cleared or spent here (nextCarry).
   */
  makeThrow(step, fresh) {
    const snapshot = new Set();
    const snapshotOpen = new Set();
    const player = window.player;
    const npcCombat = window.npcCombat;
    if (fresh && player && npcCombat && window.npcHostileSystem) {
      const radius = COMBAT_CONFIG.player.punchRange + 32;
      for (const roomId in window.rooms || {}) {
        // A previewed (dormant) room is hidden by a camera filter, so its sprites still read visible: nothing there can be hit
        if (window.roomDormancy?.isDormant?.(roomId)) continue;
        for (const sprite of window.rooms[roomId]?.npcSprites || []) {
          if (!sprite?.npcId || !sprite.visible || isGone(sprite)) continue;
          const id = sprite.npcId;
          if (window.npcHostileSystem.isNPCNonCombatant?.(id)) continue;
          if (window.npcHostileSystem.getState?.(id)?.bystander !== false) continue;
          if (!window.npcHostileSystem.isNPCHostile(id) || window.npcHostileSystem.isNPCKO(id)) continue;
          if (Math.hypot(sprite.x - player.x, sprite.y + (sprite._reachDy || 0) - player.y) > radius) continue;
          snapshot.add(id);
          if (npcCombat.isOpenNow(id)) snapshotOpen.add(id);
        }
      }
    }
    const { carry, carryOpen } = nextCarry(this.comboCarry, { step, fresh, openIds: [...snapshotOpen], length: PUNCH_COMBO.length });
    this.comboCarry = carry;
    // pressedAt: the latest real press behind this throw (a queued punch was pressed before it is thrown)
    return { fresh, snapshot, snapshotOpen, thrownAt: this.sceneNow(), carryOpen, pressedAt: this.pressLog?.at(-1)?.t };
  }

  /**
   * Decide, with no side effects, how each hit of this punch lands on an authored hostile foe: { open, cleaveSplit } per npcId.
   * A foe not in the map (a bystander, a calm NPC) takes today's hit resolution. The cleave count is the foes this punch will
   * glance off: authored, closed, and with no guard already up.
   */
  classifyHits(hits) {
    const out = new Map();
    const npcCombat = window.npcCombat;
    if (!npcCombat) return out;
    const rec = this.throwRecord;
    let closedCount = 0;
    for (const h of hits) {
      if (!h.isHostile || window.npcHostileSystem?.getState?.(h.npcId)?.bystander !== false) continue;
      const open = punchIsOpen({
        openAtLanding: npcCombat.isOpenNow(h.npcId),
        fresh: rec?.fresh === true,
        openAtThrow: rec?.snapshotOpen?.has(h.npcId) === true,
        carried: rec?.carryOpen?.has(h.npcId) === true
      });
      // A foe in a phase change's beat counts as guarded: it never takes a cleave split
      const unguarded = !npcCombat.isGuarding(h.npcId) && !npcCombat.inPhaseBeat?.(h.npcId);
      const closed = !open && unguarded;
      if (closed) closedCount++;
      out.set(h.npcId, { open, closed, pressedAt: rec?.pressedAt });
    }
    const split = cleaveSplit(closedCount);
    for (const info of out.values()) { info.cleaveSplit = split && info.closed; delete info.closed; }
    return out;
  }

  /** A punch finished (or was cut short): note it, then throw any queued press. */
  /**
   * Drop the punch in progress without landing it (the avatar is changing: removing the
   * animation emits no 'animationcomplete'). The next punch is free to start.
   */
  cancelPunch() {
    if (!this.isPunching) return false;
    this.punchAnimToken = (this.punchAnimToken || 0) + 1;
    if (this.punchAnimListener) window.player?.off?.('animationcomplete', this.punchAnimListener);
    this.punchAnimListener = null;
    this.punchAnimTimeout?.remove?.();
    this.punchAnimTimeout = null;
    this.finishPunch();
    return true;
  }

  finishPunch() {
    this.isPunching = false;
    this.throwRecord = null;
    this.lastPunchEndedAt = Date.now();
    if (this.comboStep >= PUNCH_COMBO.length - 1) this.comboStep = -1; // cross ends the combo
    if (this.queuedPress) {
      this.scheduleQueuedPress();
    }
  }

  /**
   * The nearest visible, standing hostile NPC within `range` px of the player,
   * or null. Used to turn the player towards a fight on a punch or a block.
   * `skip(npcId)`, when given, leaves out the NPCs it answers true for.
   */
  nearestHostile(range, skip) {
    const player = window.player;
    if (!player || !window.rooms || !window.npcHostileSystem) return null;
    let best = null;
    let bestDist = range;
    for (const roomId in window.rooms) {
      for (const sprite of window.rooms[roomId]?.npcSprites || []) {
        if (!sprite?.npcId || !sprite.visible || isGone(sprite)) continue;
        if (window.npcHostileSystem.isNPCNonCombatant?.(sprite.npcId)) continue;
        if (!window.npcHostileSystem.isNPCHostile(sprite.npcId)) continue;
        if (window.npcHostileSystem.isNPCKO(sprite.npcId)) continue;
        if (skip?.(sprite.npcId)) continue;
        const d = Math.hypot(sprite.x - player.x, sprite.y + (sprite._reachDy || 0) - player.y);
        if (d <= bestDist) {
          // Don't turn to face a hostile through a wall, or in another room
          if (!wallClearFrom(playerFeet(player), sprite, { combat: true })) continue;
          best = sprite;
          bestDist = d;
        }
      }
    }
    return best;
  }

  faceNearestHostile(range) {
    const target = this.nearestHostile(range);
    if (!target || !window.player) return false;
    const dir = directionToward(target.x - window.player.x, target.y + (target._reachDy || 0) - window.player.y);
    window.player.lastDirection = dir;
    window.player.direction = dir;
    return true;
  }

  /**
   * The nearest calm NPC a press should turn to, or null. Without this a player standing beside a calm guard but
   * facing away swings at nothing, with no sign why (m04 Relay). Kept narrow:
   * - only an NPC the scenario gave a behavior.hostile block, who does not cower and is not walking out;
   * - only when the punch would then reach them, and nobody else who is not such an NPC;
   * - never while walking (the walk sets the facing again on the next frame);
   * - never when the swing already has something in front of it (an NPC, or a chair to kick);
   * - never just after a landed hit or kick, or with a fight on nearby, so presses left over don't pick a bystander.
   */
  calmFoeToFace(range) {
    const player = window.player;
    if (!player || player.isMoving || !window.rooms || !window.npcHostileSystem) return null;
    if (Date.now() - (this.lastHitLandedAt || 0) < CALM_FACE_AFTER_HIT_MS) return null;
    if (this.nearestHostile(CALM_FACE_FIGHT_RANGE)) return null;
    if (this.swingHasTarget()) return null;
    let best = null;
    let bestDist = range;
    for (const roomId in window.rooms) {
      if (window.roomDormancy?.isDormant?.(roomId)) continue; // previewed: nothing there can be hit
      for (const sprite of window.rooms[roomId]?.npcSprites || []) {
        if (!this.isCalmFoe(sprite)) continue;
        const d = Math.hypot(sprite.x - player.x, sprite.y + (sprite._reachDy || 0) - player.y);
        if (d > bestDist) continue;
        const direction = this.directionTo(sprite);
        const reached = this.npcsInSwing(direction);
        if (!reached.includes(sprite) || !reached.every(s => this.isCalmFoe(s))) continue;
        best = { sprite, direction };
        bestDist = d;
      }
    }
    return best;
  }

  /** A visible, standing, calm NPC the scenario wrote as able to fight (calmFoeToFace). */
  isCalmFoe(sprite) {
    const hostile = window.npcHostileSystem;
    if (!sprite?.npcId || !sprite.visible || isGone(sprite) || isStaticNpc(sprite.npcId, sprite)) return false;
    const id = sprite.npcId;
    const authored = window.npcManager?.getNPC?.(id)?.behavior?.hostile;
    if (!isAuthoredFighter(authored)) return false;
    const working = window.npcBehaviorManager?.getBehavior?.(id)?.config?.hostile; // a difficulty or phase can change the style
    if ((working?.fightStyle ?? authored.fightStyle) === 'cower') return false;
    if (window.npcBehaviorManager?.isWalkingOut?.(id)) return false;
    return !hostile.isNPCHostile(id) && !hostile.isNPCKO(id) && !hostile.isNPCNonCombatant?.(id) &&
      !hostile.isNPCKOImmune?.(id) && !hostile.isNPCWakeHeld?.(id);
  }

  directionTo(sprite) {
    return directionToward(sprite.x - window.player.x, sprite.y + (sprite._reachDy || 0) - window.player.y);
  }

  /** Would a punch thrown in `direction` reach this body? The same cone and wall tests as checkForHits. */
  swingReaches(target, direction) {
    const player = window.player;
    const { x, y } = punchOrigin(player);
    return punchReachesBody(this, target.body, { x, y }, direction, COMBAT_CONFIG.player.punchRange) &&
      wallClearFrom(playerFeet(player) || { x, y }, target, { combat: true });
  }

  /** The NPC sprites a punch in `direction` would reach. */
  npcsInSwing(direction) {
    const out = [];
    for (const roomId in window.rooms || {}) {
      for (const sprite of window.rooms[roomId]?.npcSprites || []) {
        if (!sprite?.npcId || !sprite.visible || isGone(sprite)) continue;
        if (window.npcHostileSystem.isNPCNonCombatant?.(sprite.npcId) || window.npcHostileSystem.isNPCKO(sprite.npcId)) continue;
        if (this.swingReaches(sprite, direction)) out.push(sprite);
      }
    }
    return out;
  }

  /**
   * The press only turned the player to the calm foe beside them: say so, at most once every FACING_AWAY_GAP_MS.
   * cueFacingAway does not follow it within that gap, so the two never stack that way round. Only words.
   */
  cueTurned() {
    const now = Date.now();
    const { player } = window;
    // Its own gap: a recent "Turn to face them" must not leave this turn without words
    if (now - (this.turnedCueAt || 0) < FACING_AWAY_GAP_MS) return;
    this.turnedCueAt = now;
    this.facingAwayAt = now; // and that one does not follow straight after
    window.damageNumbers?.show?.(player.x, player.y - 40, 'Facing them. Press again', 'blocked');
  }

  /** True when a punch thrown the way the player faces now would reach an NPC or a chair it can kick. */
  swingHasTarget() {
    const direction = window.player.lastDirection || 'down';
    if (this.clickedChair && Date.now() < this.clickedChairUntil) return true;
    if (this.npcsInSwing(direction).length) return true;
    return (window.chairs || []).some(c => c.isSwivelChair && c.body && !c.seatedBy && !c.fixedChair && this.swingReaches(c, direction));
  }

  /** Turn to the calm foe beside the player, if there is one (calmFoeToFace). Returns whether the player turned. */
  faceCalmFoe(range) {
    const foe = this.calmFoeToFace(range);
    if (!foe) return false;
    window.player.lastDirection = foe.direction;
    window.player.direction = foe.direction;
    this.calmTurnAt = Date.now();
    // No swing follows, so show the turn. Legacy sprites have no left poses; they flip the right one instead
    const native = this.scene.anims.exists(`idle-${foe.direction}`);
    window.player.setFlipX?.(!native && foe.direction.includes('left'));
    this.resumeMovementAnimation(native ? foe.direction : foe.direction.replace('left', 'right'));
    return true;
  }

  /**
   * Raise the guard (Q held, or the block button held). The player stands in
   * guard, turned to the nearest hostile, and can't walk or punch until
   * endBlock(). Hits from the front do a fifth of their damage (npc-combat.js).
   */
  startBlock(source = 'key') {
    if (attacksDisabled() || this.isBlocking || !window.player) return false;
    if (this.fightingPaused()) return false;
    if (this.isStunned()) return false;
    window.seating?.standUp(); // so does blocking
    this.settleStrain();
    this.isBlocking = true;
    this.hasBlocked = true; // since this page load: the KO card's Block line is then not owed (game-over-screen.js)
    this.dropQueuedPress();
    window.__clearPendingTapUse?.(); // the use first, or stopping the walk looks like stopping short
    window.cancelClickToMove?.();
    window.player.body?.setVelocity(0, 0);
    window.player.isMoving = false;
    this.faceNearestHostile(COMBAT_CONFIG.block.autoFaceRange);
    this.showGuardPose();
    this.registerPress(source);
    window.getTutorialManager?.()?.notifyBlocked?.();
    return true;
  }

  /** Forget the miss lock and the level (KO, respawn, a fight starting). */
  clearParryLock() { this.parryLock = null; this.lastPressAt = null; this.earlyRecId = null; }

  /** Is the parry locked out right now? (the HUD greys the block button) */
  parryLocked() { return isLocked(this.parryLock, this.now()); }

  /** Scene time in ms (the clock the NPC side uses). */
  now() { return this.scene?.time?.now ?? Date.now(); }

  /** The dial's row (story, standard, hard) from COMBAT_CONFIG.fightDifficulty. */
  dialRow() {
    const name = window.npcHostileSystem?.fightDifficulty?.() || 'standard';
    return COMBAT_CONFIG.fightDifficulty[name] || COMBAT_CONFIG.fightDifficulty.standard;
  }

  /** Parry window in ms for a press source, with the dial. */
  parryWindow(source = this.blockPress?.source || 'key') {
    return parryWindowFor(source, COMBAT_CONFIG.block, this.dialRow().parryWindow);
  }

  /** The window the white step of the "!" uses: the touch window whenever the touch HUD buttons are shown, else the last press's source. */
  cueWindowMs() {
    const touchHud = window.playerHUD?.touchButtonsShown?.() === true;
    return this.parryWindow(touchHud ? 'touch' : (this.blockPress?.source || 'key'));
  }

  /**
   * A fresh block press: a parry candidate, an isolated early guess (never locks), or a miss (locks parry for a while).
   * A locked press still blocks, but cannot parry.
   */
  registerPress(source) {
    const now = this.now();
    const cfg = COMBAT_CONFIG.block;
    // The cue is the contract: judge the press on the larger of its own window and the cue's, as they stand now (R1 M2: a hybrid
    // laptop shows the 450 ms cue while a key press was judged on 350)
    const windowMs = Math.max(this.parryWindow(source), this.cueWindowMs());
    const pending = window.npcCombat?.pendingAttack?.() ?? null;
    const kind = classifyPress({ now, lastPressAt: this.lastPressAt, pending, windowMs, earlyRecId: this.earlyRecId, quietMs: cfg.parryEarlyQuietMs });
    // R3 m1 (kept on purpose): the lock is judged at the press, not at the landing. A press a few tens of ms before the lock ends
    // is dead for that swing. The sim's honest-reader numbers already count those swings, and judging at the landing would move the
    // tapper sweep, so it stays unless the sweep is re-run with it.
    const locked = isLocked(this.parryLock, now);
    this.lastPressAt = now;
    if (kind === 'early') this.earlyRecId = pending.recId;
    // Only a true miss counts (and extends the lock). A locked press at the cue just cannot parry: renewing the lock for it trapped an
    // honest reader whose lock outlasted the swing cycle (R2 M1)
    if (kind === 'miss') {
      this.parryLock = registerMiss(this.parryLock, now, this.dialRow().parryLockoutMs, cfg.parryLockoutResetMs, topLockFloor(windowMs, cfg.parryTopLockMult));
    }
    this.blockPress = { at: now, source, windowMs, recId: pending?.recId ?? null, canParry: !locked && kind !== 'miss', used: false, kind };
  }

  /**
   * Called by the NPC side at a real landing: was the press made in the window and is it unspent? Spends it.
   * `landing` is { recId, sprite } of the swing that lands: a press the cue called a candidate for that swing is credited the
   * time the swing's sprite was frozen by hit-stops since the press (the freeze delays the landing without moving the cue).
   */
  consumeParry(landAt, landing = {}) {
    const bp = this.blockPress;
    if (!bp || bp.used || !bp.canParry || this.isStunned()) return false;
    const win = bp.windowMs ?? this.parryWindow(bp.source);
    const frozen = bp.kind === 'candidate' && landing.recId != null && landing.recId === bp.recId && landing.sprite
      ? frozenMsSince(landing.sprite, bp.at, landAt) : 0;
    if (!inParryWindow(bp.at, landAt, win + frozen)) return false;
    bp.used = true;
    return true;
  }

  /** The strain at which the guard breaks (the HUD's pips are quarters of it). */
  strainMax() { return COMBAT_CONFIG.block.strainMax; }

  /** Guard strain now (drains while the block is not held). */
  strainValue() { this.settleStrain(); return this.strain.value; }

  settleStrain() {
    const now = this.now();
    const st = this.strain;
    st.value = strainDrained({ value: st.value, from: st.from, now, lastBlockedAt: st.lastBlockedAt, blocking: this.isBlocking, cfg: COMBAT_CONFIG.block });
    st.from = now;
    return st.value;
  }

  /** A blocked hit of `rawDamage` (after the dial) adds strain. Returns true when it broke the guard. */
  addStrain(rawDamage) {
    this.settleStrain();
    const cfg = COMBAT_CONFIG.block;
    const st = this.strain;
    st.value += strainGain(rawDamage, cfg, this.dialRow().playerStrain);
    st.lastBlockedAt = this.now();
    if (st.value < cfg.strainMax) return false;
    st.value = 0;
    this.breakPlayerGuard();
    return true;
  }

  isStunned() { return this.now() < this.stunUntil; }

  /** The guard breaks: block drops, no block or punch for guardBreakStunMs, a grey tint, a sound. */
  breakPlayerGuard() {
    const ms = COMBAT_CONFIG.block.guardBreakStunMs;
    this.stunUntil = this.now() + ms;
    this.endBlock();
    this.dropQueuedPress();
    const sprite = window.player;
    sprite?.setTint?.(0x888888);
    this.scene?.time?.delayedCall?.(ms, () => { if (window.player && this.now() >= this.stunUntil) window.player.clearTint?.(); });
    window.soundManager?.play?.(window.soundManager?.sounds?.combat_guard_break ? 'combat_guard_break' : 'hit_impact');
    window.damageNumbers?.show?.(sprite?.x ?? 0, (sprite?.y ?? 0) - 40, 'BREAK', 'blocked');
    console.log(`💥 Player guard broken, stunned for ${ms} ms`);
  }

  endBlock() {
    if (!this.isBlocking) return false;
    this.settleStrain(); // what was held until now does not drain
    this.isBlocking = false;
    this.loneArmed = true; // the press that follows a block release may be a lone reply
    const player = window.player;
    if (player?.anims && !window.playerHealth?.isKO?.()) {
      const idleKey = `idle-${player.lastDirection || 'down'}`;
      if (this.scene.anims.exists(idleKey)) player.anims.play(idleKey, true);
    }
    return true;
  }

  /**
   * Hold the guard pose: the first frame of lead-jab (fists up, knees bent)
   * in the way the player faces. Called each frame while blocking, so a hit
   * from behind (which plays taking-punch) returns to guard afterwards.
   */
  showGuardPose() {
    const player = window.player;
    if (!player?.anims || isGone(player)) return;
    // A punch thrown just before the guard went up finishes (and lands) first
    if (this.isPunching) return;
    const current = player.anims.currentAnim?.key || '';
    if (player.anims.isPlaying && (current.includes('taking-punch') || current.startsWith('hit_'))) return;
    const jab = this.scene.anims.get(`lead-jab_${this.mapDirectionToCompass(player.lastDirection || 'down')}`);
    const frame = jab?.frames?.[0];
    if (!frame) return;
    if (player.anims.isPlaying) player.anims.stop();
    if (player.frame?.name !== frame.textureFrame || player.texture?.key !== frame.textureKey) {
      player.setTexture(frame.textureKey, frame.textureFrame);
    }
  }

  /**
   * Throw one punch of the given kind in the way the player faces.
   * Damage applies to all NPCs in punch range and facing direction.
   * @param {string} [kind] - 'jab' (default) or 'cross'
   */
  punch(kind = 'jab') {
    if (attacksDisabled()) {
      return false;
    }

    if (this.isPunching) {
      console.log('🥊 Punch blocked - already punching');
      return false;
    }

    if (!this.canPunch()) {
      console.log('🥊 Punch blocked - on cooldown or blocking');
      return false;
    }

    if (!window.player) {
      console.error('Player not found');
      return false;
    }

    this.currentPunch = COMBAT_CONFIG.interactionModes[kind] ? kind : 'jab';
    this.throwRecord = this.pendingThrow || null; // a direct punch() (the chair kick) has none: judged at its landing only
    this.pendingThrow = null;
    // Kept to the landing, which can come after Continue or Skip
    this.practicePunch = practisingAttack() || (!!this.throwRecord && this.practicePress === true);
    this.isPunching = true;
    this.lastPunchTime = Date.now();
    window.notePlayerPunched?.();   // the "Tap Punch" hint goes (ui/combat-hint-callout.js)

    window.npcCombat?.notePunchThrown?.(this.throwRecord?.pressedAt); // it may answer a counter's "!"

    // Play punch animation and wait for completion
    this.playPunchAnimation();

    return true;
  }

  /** Ms from a punch being thrown to its hit: the longer of the jab's and cross's animations, the way the player faces. */
  hitDelayMs() {
    const compass = this.mapDirectionToCompass(window.player?.lastDirection || 'down');
    return Math.max(...['jab', 'cross'].map((kind) => {
      const ms = this.scene?.anims?.get?.(`${COMBAT_CONFIG.interactionModes[kind].animationKey}_${compass}`)?.duration;
      return typeof ms === 'number' && ms > 0 ? ms : COMBAT_CONFIG.player.punchAnimationDuration;
    }));
  }

  /** Ms before the last punch lets another be thrown. */
  recoveryLeftMs() {
    return this.lastPunchTime ? Math.max(0, this.recoveryAfterLastPunch() - (Date.now() - this.lastPunchTime)) : 0;
  }

  /**
   * Map player directions to atlas compass directions
   */
  mapDirectionToCompass(direction) {
    const directionMap = {
      'right': 'east',
      'left': 'west',
      'up': 'north',
      'down': 'south',
      'up-right': 'north-east',
      'up-left': 'north-west',
      'down-right': 'south-east',
      'down-left': 'south-west'
    };
    return directionMap[direction] || 'south';
  }

  /**
   * After a punch, walk on if the player is still moving (click-to-move or a
   * held key), else stand idle. The movement code only starts the walk cycle
   * when movement starts or turns, so it won't restart it by itself.
   * @param {string} idleDirection - the way the punch was thrown
   */
  resumeMovementAnimation(idleDirection) {
    const player = window.player;
    if (!player?.anims || isGone(player)) return;
    if (player.isMoving) {
      const dir = player.direction || idleDirection;
      // Legacy sprites have no left walks; they flip the right one instead
      const walkKey = [`walk-${dir}`, `walk-${dir.replace('left', 'right')}`]
        .find(key => this.scene.anims.exists(key));
      if (walkKey) {
        player.anims.play(walkKey, true);
        player.lastDirection = dir;
        return;
      }
    }
    const idleKey = `idle-${idleDirection}`;
    if (this.scene.anims.exists(idleKey)) player.anims.play(idleKey, true);
  }

  /**
   * Play punch animation for the punch being thrown (lead-jab or cross-punch)
   */
  playPunchAnimation() {
    if (!window.player) return;

    const player = window.player;
    const direction = player.lastDirection || 'down';
    const compassDir = this.mapDirectionToCompass(direction);

    const modeConfig = this.getCurrentModeConfig();
    const animationBase = modeConfig.animationKey; // 'lead-jab' or 'cross-punch'
    const animKey = `${animationBase}_${compassDir}`;

    if (window.soundManager) {
      window.soundManager.play(animationBase === 'lead-jab' ? 'punch_swipe_jab' : 'punch_swipe_cross');
    }

    // Per-punch token: a punch cut short leaves its animationcomplete listener
    // behind, and the next punch's completion would fire both (a double landing
    // that advances the glancing chain twice). Every punch, animated or fallback,
    // drops the stale listener and timeout; only the newest punch acts.
    const token = this.punchAnimToken = (this.punchAnimToken || 0) + 1;
    if (this.punchAnimListener) player.off?.('animationcomplete', this.punchAnimListener);
    this.punchAnimListener = null;
    if (this.punchAnimTimeout) this.punchAnimTimeout.remove?.();
    this.punchAnimTimeout = null;

    if (this.scene.anims.exists(animKey)) {
      player.anims.play(animKey, true);

      // Safety timeout to ensure flag is cleared even if animation is interrupted
      const safetyTimeout = this.punchAnimTimeout = this.scene.time.delayedCall(2000, () => {
        if (token !== this.punchAnimToken) return;
        // Retire this punch's listener so a later taking-punch completion cannot land a hit
        player.off?.('animationcomplete', this.punchAnimListener);
        this.punchAnimListener = null;
        this.punchAnimToken++;
        if (this.isPunching) {
          console.warn(`⚠️ Player punch animation timeout, clearing isPunching flag`);
          this.finishPunch();
        }
      });

      // Apply damage when the animation completes, then return to idle
      const onComplete = (anim) => {
        if (safetyTimeout) {
          safetyTimeout.remove();
        }
        if (token !== this.punchAnimToken) return;
        this.punchAnimListener = null;

        if (anim.key === animKey) {
          this.checkForHits();
          this.finishPunch();
          if (!this.isBlocking) this.resumeMovementAnimation(direction);
        } else if (this.isPunching) {
          // Animation was different (interrupted), just clear the flag
          console.warn(`⚠️ Player punch interrupted - animation changed to: ${anim.key}`);
          this.finishPunch();
        }
      };
      this.punchAnimListener = onComplete;
      player.once('animationcomplete', onComplete);
    } else {
      // Fallback: red tint, then damage after the usual punch duration
      console.log(`⚠️ No punch animation found (tried ${animKey}), using fallback (red tint)`);
      if (window.spriteEffects) {
        window.spriteEffects.applyAttackTint(player);
      }

      this.scene.time.delayedCall(COMBAT_CONFIG.player.punchAnimationDuration, () => {
        // The tint goes whether or not this punch is still the newest
        if (window.spriteEffects && player && !isGone(player)) {
          window.spriteEffects.clearAttackTint(player);
        }
        if (token !== this.punchAnimToken) return;
        this.checkForHits();
        this.finishPunch();
      });
    }
  }

  /**
   * Check for hits on NPCs in range and direction
   * Applies AOE damage to all NPCs in punch range AND facing direction.
   *
   * Origin is the player's foot / collision-box centre (not the sprite centre):
   *   Atlas 80x80  → body.setOffset(31, 66), size 18x10  → foot centre Y = sprite.y + 31
   *   Legacy 64x64 → body.setOffset(23, 50), size 18x10  → foot centre Y = sprite.y + 23
   */
  checkForHits() {
    if (!window.player) {
      return;
    }

    // Foot-centre origin (sprite uses 0.5 anchor = centre); shared with stillInReach
    const { x: playerX, y: playerY } = punchOrigin(window.player);
    const punchRange = COMBAT_CONFIG.player.punchRange;
    
    // Get damage from current mode
    const modeConfig = this.getCurrentModeConfig();
    const punchDamage = modeConfig.damage || COMBAT_CONFIG.player.punchDamage;

    // Get player facing direction
    const direction = window.player.lastDirection || 'down';
    const feet = playerFeet(window.player) || { x: playerX, y: playerY };

    // Draw debug hit area (only when debug mode is on)
    if (window.breakEscapeDebug) {
      this.drawPunchHitbox(playerX, playerY, punchRange, direction);
    } else if (this.hitboxGraphics) {
      this.hitboxGraphics.clear(); // ensure no stale overlay if debug was just toggled off
    }

    // Get all NPCs from rooms
    let hitCount = 0;
    const hits = [];
    const shrugs = []; // koImmune NPCs the punch reached: no damage, but they get npc_shrugged_off
    const tethered = []; // "stay"-tethered NPCs hit from outside their room: no damage, the blocked feedback shows
    const practice = this.practicePunch === true || practisingAttack();
    
    if (window.rooms) {
      for (const roomId in window.rooms) {
        const room = window.rooms[roomId];
        if (!room.npcSprites) continue;

        room.npcSprites.forEach(npcSprite => {
          if (!npcSprite || !npcSprite.npcId) return;

          const npcId = npcSprite.npcId;

          // A "nonCombatant": true NPC is not a target: the swing passes through it, with no damage,
          // hostility, npc_attacked or shrug, and it takes no cleave share or blocks no one behind it
          if (window.npcHostileSystem.isNPCNonCombatant?.(npcId)) return;

          const isHostile = window.npcHostileSystem.isNPCHostile(npcId);

          // The tutorial asked for this punch: it passes through anyone calm, with no damage, hostility,
          // event or case confirm. Someone already hostile can still be hit.
          if (practice && !isHostile) return;

          // Don't damage NPCs that are invisible (not yet revealed)
          if (!npcSprite.visible) {
            return;
          }

          // Don't damage NPCs that are already KO
          if (window.npcHostileSystem.isNPCKO(npcId)) {
            return;
          }

          // "koImmune": true NPCs can't be fought: the punch passes over them without damage,
          // hostility or npc_attacked. One in reach (cone, clear of walls) is collected as a shrug
          // and gets npc_shrugged_off:<id> after the swing resolves (below), so staff can bark.
          const kimmune = window.npcHostileSystem.isNPCKOImmune?.(npcId);

          // A boss held asleep (hostile.wakeHoldGlobal) is the same: nothing to hit until the hold ends
          if (window.npcHostileSystem.isNPCWakeHeld?.(npcId)) {
            return;
          }

          if (!punchReachesBody(this, npcSprite.body, { x: playerX, y: playerY }, direction, punchRange)) {
            return; // Outside cone
          }

          // Nobody punches through a wall, or from behind a back wall into the room below
          if (!wallClearFrom(feet, npcSprite, { combat: true })) {
            return;
          }

          if (kimmune) {
            shrugs.push(npcId);
            return;
          }

          // hostile.roomTether "stay": from outside its room the punch does nothing (no free hits from the doorway)
          if (window.npcBehaviorManager?.isTetheredAway?.(npcId)) {
            tethered.push(npcSprite);
            return;
          }

          // Hit detected: collected first, so a deduction case can hold the whole swing (EP1)
          hits.push({ npcId, isHostile, npcSprite });
        });
      }
    }

    // EP1 (deduction, lodge plan §8.1, d17): a punch at a calm case suspect with no verdict is a
    // naming. The whole swing is held (no damage, no hostility, no npc_attacked for anyone in it) and
    // one confirm opens for the nearest such suspect; on "Fight" the server records the verdict and a
    // fresh hit lands on that suspect only. While a fight is on (a hostile NPC in the swing, or one standing
    // within punchRange + 160 px with no wall between: a landed punch knocks the foe well past punch reach)
    // a stray calm suspect is a slip, not a decision: they are dropped from the swing (no confirm, damage,
    // hostility or event) and the rest of it lands. So is one hit within SLIP_AFTER_KO_MS of the last foe going down. A hostile held asleep, koImmune, or walking
    // home after giving up its chase is no fight.
    // No deduction runtime (no case), no gate: unchanged (§4.10).
    const ded = window.deductionRuntime;
    if (hits.length && ded && typeof ded.fightGate === 'function') {
      // A suspect whose fight request is still pending is held: dropped from the swing, the rest lands as normal (EP1-R3-2)
      for (let i = hits.length - 1; i >= 0; i--) {
        if (!hits[i].isHostile && ded.fightGate(hits[i].npcId) === 'hold') {
          if (typeof ded.fightHeld === 'function') ded.fightHeld(hits[i].npcId);
          hits.splice(i, 1);
        }
      }
      let gated = hits.filter(h => !h.isHostile && ded.fightGate(h.npcId) === 'confirm');
      const unfightable = (id) => window.npcHostileSystem.isNPCWakeHeld?.(id) || window.npcHostileSystem.isNPCKOImmune?.(id)
        || window.npcBehaviorManager?.getBehavior?.(id)?._gaveUpChase === true;
      const justWon = Date.now() - (this.lastFoeDownAt || 0) < SLIP_AFTER_KO_MS;
      if (gated.length && (justWon || hits.some(h => h.isHostile) || this.nearestHostile(punchRange + 160, unfightable))) {
        for (const h of gated) hits.splice(hits.indexOf(h), 1);
        gated = [];
      }
      if (gated.length) {
        const away = (h) => {
          const d = Math.hypot((h.npcSprite.x ?? 0) - playerX, (h.npcSprite.y ?? 0) + (h.npcSprite._reachDy || 0) - playerY);
          return Number.isFinite(d) ? d : Infinity;
        };
        const nearest = gated.reduce((a, b) => (away(b) < away(a) ? b : a));
        console.log(`Punch held: ${nearest.npcId} is a case suspect; asking first`);
        if (typeof ded.startFight === 'function') {
          Promise.resolve(ded.startFight(nearest.npcId)).then((r) => {
            if (!r || r.started !== true) return;
            // The confirm can stay up while the suspect walks off: the verdict stands and the fight is on,
            // but the fresh hit only lands when they are still in reach (EP1-R1-3)
            if (this.stillInReach(nearest.npcSprite, punchRange)) landPunch(this, nearest.npcId, punchDamage, undefined, nearest.npcSprite, this.currentPunch);
            else landPunch(this, nearest.npcId, 0, undefined, nearest.npcSprite);
          }).catch((e) => console.warn('Fight confirm failed', e));
        }
        return; // the whole swing is held: no shrug events either
      }
    }

    // koImmune NPCs in reach shrug the punch off: once per NPC per swing, same route as npc_attacked
    if (window.eventDispatcher) {
      for (const npcId of new Set(shrugs)) {
        window.eventDispatcher.emit(`npc_shrugged_off:${npcId}`, { npcId });
      }
    }

    for (const sprite of new Set(tethered)) this.showBlockedHit(sprite, 0);

    const infos = this.classifyHits(hits);
    for (const h of hits) {
      landPunch(this, h.npcId, punchDamage, h.isHostile, h.npcSprite, this.currentPunch, infos.get(h.npcId));
      hitCount++;
      if (h.isHostile && window.npcHostileSystem.isNPCKO(h.npcId)) this.lastFoeDownAt = Date.now();
    }

    // Check for chairs in range and direction
    let chairsHit = 0;
    if (window.chairs && window.chairs.length > 0) {
      window.chairs.forEach(chair => {
        // Only kick swivel chairs with physics bodies, and not one someone sits on (seating.js)
        if (!chair.isSwivelChair || !chair.body || chair.seatedBy || chair.fixedChair) {
          return;
        }

        const clicked = chair === this.clickedChair && Date.now() < this.clickedChairUntil;
        if (!punchReachesBody(this, chair.body, { x: playerX, y: playerY }, direction, punchRange) &&
            !(clicked && this.nearBody(chair.body, playerX, playerY, punchRange + CLICK_KICK_SLACK))) {
          return; // Outside cone
        }

        if (!wallClearFrom(feet, chair, { combat: true })) {
          return; // another room, or a wall in the way
        }

        // Hit landed! Kick the chair
        this.kickChair(chair);
        chairsHit++;
      });
    }

    if (hitCount > 0 || chairsHit > 0) this.lastHitLandedAt = Date.now(); // a kicked chair slides away: the next press must not turn to staff
    if (hitCount > 0) {
      console.log(`Player punch hit ${hitCount} NPC(s)`);
    }
    if (chairsHit > 0) {
      console.log(`Player punch hit ${chairsHit} chair(s)`);
    }
    if (hitCount === 0 && chairsHit === 0) {
      console.log('Player punch missed');
    }
  }

  /**
   * Check if a target falls inside the player's punch cone.
   * The cone extends `range` px from the punch origin and spans
   * ±COMBAT_CONFIG.player.punchConeHalfAngle (40°) around the
   * facing direction.  All 8 movement directions are supported.
   *
   * @param {number} originX  - Punch origin X (foot centre)
   * @param {number} originY  - Punch origin Y (foot centre)
   * @param {number} targetX  - Target X
   * @param {number} targetY  - Target Y
   * @param {string} direction - Player last direction (e.g. 'down', 'up-right')
   * @param {number} range    - Max reach in pixels
   * @returns {boolean}
   */
  isInCone(originX, originY, targetX, targetY, direction, range) {
    const dx = targetX - originX;
    const dy = targetY - originY;
    const distSq = dx * dx + dy * dy;
    if (distSq > range * range) return false;

    // Facing angle in degrees (Phaser / canvas: right=0°, clockwise positive)
    const facingAngles = {
      'right':      0,
      'down-right': 45,
      'down':       90,
      'down-left':  135,
      'left':       180,
      'up-left':    225,
      'up':         270,
      'up-right':   315
    };

    const facingDeg = facingAngles[direction] ?? 90; // default: down
    const targetDeg = (Math.atan2(dy, dx) * (180 / Math.PI) + 360) % 360;

    // Angular difference (shortest path around the circle)
    let diff = Math.abs(targetDeg - facingDeg);
    if (diff > 180) diff = 360 - diff;

    return diff <= punchConeHalfAngle(); // ±40° by default (7.1h)
  }

  /** True when the point is within `range` px of the body's box (0 inside it). */
  nearBody(body, x, y, range) {
    if (!body) return false;
    const dx = Math.max(body.left - x, 0, x - body.right);
    const dy = Math.max(body.top - y, 0, y - body.bottom);
    return Math.hypot(dx, dy) <= range;
  }

  /**
   * A click on a chair in reach: face it (feet to its body, which sits well below
   * the sprite centre) and let the next punch land on it whatever the cone says.
   */
  aimAtChair(chair) {
    const player = window.player;
    const feet = playerFeet(player);
    if (!chair?.body || !feet) return;
    const bc = chair.body.center;
    const dir = directionToward(bc.x - feet.x, bc.y - feet.y);
    player.lastDirection = dir;
    player.direction = dir;
    this.clickedChair = chair;
    this.clickedChairUntil = Date.now() + 1500;
  }

  /**
   * Check whether a Phaser Arcade physics body's bounding box overlaps the punch cone.
   * Samples the 4 corners and centre of the body AABB — if any sample falls inside
   * the cone (correct distance AND angle) the body counts as hit.
   *
   * Also returns true when the punch origin is inside the body itself (zero-distance
   * edge case where atan2 is unreliable).
   *
   * @param {Phaser.Physics.Arcade.Body} body
   * @param {number} originX  - Punch origin X (player foot centre)
   * @param {number} originY  - Punch origin Y (player foot centre)
   * @param {string} direction
   * @param {number} range
   * @returns {boolean}
   */
  bodyOverlapsCone(body, originX, originY, direction, range) {
    if (!body) return false;

    // If the punch origin is inside the body, always count as a hit
    if (originX >= body.left && originX <= body.right &&
        originY >= body.top  && originY <= body.bottom) {
      return true;
    }

    // Sample the 4 AABB corners + centre
    const cx = body.left + body.width  * 0.5;
    const cy = body.top  + body.height * 0.5;
    const samples = [
      { x: body.left,  y: body.top },
      { x: body.right, y: body.top },
      { x: body.left,  y: body.bottom },
      { x: body.right, y: body.bottom },
      { x: cx,         y: cy }
    ];

    return samples.some(p => this.isInCone(originX, originY, p.x, p.y, direction, range));
  }

  /**
   * Draw the punch hit area for debugging.
   * Shows a filled cone at the foot-centre origin for ~500 ms.
   *
   * @param {number} originX
   * @param {number} originY
   * @param {number} range
   * @param {string} direction
   */
  drawPunchHitbox(originX, originY, range, direction) {
    if (!this.scene) return;

    // Reuse or create the graphics layer
    if (!this.hitboxGraphics) {
      this.hitboxGraphics = this.scene.add.graphics();
      this.hitboxGraphics.setDepth(9999);
      this.hitboxGraphics.setScrollFactor(1);
    }
    this.hitboxGraphics.clear();

    const facingAngles = {
      'right':      0,
      'down-right': 45,
      'down':       90,
      'down-left':  135,
      'left':       180,
      'up-left':    225,
      'up':         270,
      'up-right':   315
    };

    const facingDeg = facingAngles[direction] ?? 90;
    const facingRad = facingDeg * (Math.PI / 180);
    const halfAngle = punchConeHalfAngle() * (Math.PI / 180); // same cone as isInCone
    const steps = 24;

    // --- Filled cone ---
    this.hitboxGraphics.fillStyle(0xff4400, 0.25);
    this.hitboxGraphics.beginPath();
    this.hitboxGraphics.moveTo(originX, originY);
    for (let i = 0; i <= steps; i++) {
      const a = (facingRad - halfAngle) + (i / steps) * halfAngle * 2;
      this.hitboxGraphics.lineTo(
        originX + Math.cos(a) * range,
        originY + Math.sin(a) * range
      );
    }
    this.hitboxGraphics.closePath();
    this.hitboxGraphics.fillPath();

    // --- Cone outline ---
    this.hitboxGraphics.lineStyle(2, 0xff2200, 0.9);
    this.hitboxGraphics.beginPath();
    this.hitboxGraphics.moveTo(originX, originY);
    for (let i = 0; i <= steps; i++) {
      const a = (facingRad - halfAngle) + (i / steps) * halfAngle * 2;
      this.hitboxGraphics.lineTo(
        originX + Math.cos(a) * range,
        originY + Math.sin(a) * range
      );
    }
    this.hitboxGraphics.closePath();
    this.hitboxGraphics.strokePath();

    // --- Origin dot ---
    this.hitboxGraphics.fillStyle(0xffff00, 1);
    this.hitboxGraphics.fillCircle(originX, originY, 4);

    // Auto-clear after 500 ms
    if (this._hitboxClearTimer) this._hitboxClearTimer.remove();
    this._hitboxClearTimer = this.scene.time.delayedCall(500, () => {
      if (this.hitboxGraphics) this.hitboxGraphics.clear();
    });
  }

  /**
   * Apply damage to NPC
   * @param {string|Object} npcIdOrNPC - NPC ID string or NPC object
   * @param {number} damage - Damage amount
   * @param {string} [kind] - the punch that landed: 'jab' or 'cross' (poise damage and hit-stop); defaults to the current punch
   */
  applyDamage(npcIdOrNPC, damage, kind, info) {
    if (!window.npcHostileSystem) return;

    // Get npcId
    let npcId;
    let npcSprite = null;
    
    if (typeof npcIdOrNPC === 'string') {
      npcId = npcIdOrNPC;
      // Find the sprite for this NPC
      if (window.rooms) {
        for (const roomId in window.rooms) {
          const room = window.rooms[roomId];
          if (!room.npcSprites) continue;
          for (const sprite of room.npcSprites) {
            if (sprite.npcId === npcId) {
              npcSprite = sprite;
              break;
            }
          }
          if (npcSprite) break;
        }
      }
    } else {
      npcId = npcIdOrNPC.id;
      npcSprite = npcIdOrNPC.sprite;
    }

    const npcCombat = window.npcCombat;
    const punchKind = kind || this.currentPunch || 'jab';

    // Rule 1: a guarded fighter (fight-styles.js, or an authored NPC's reactive guard, slice 3) takes a share of the
    // punch on its guard and isn't pushed back; one that is armoured in its windup takes the full punch but
    // carries on with its swing. Punches into a guard add strain, and enough of it breaks the guard.
    const authored = window.npcHostileSystem?.getState?.(npcId)?.bystander === false && !!npcCombat;
    // The riposte after a parry (any fight, bystanders too): its multiplier once, inside the stagger
    // A punch inside a boss phase change's beat spends no riposte or guard-break double
    const inBeat = authored && npcCombat.inPhaseBeat?.(npcId) === true;
    // A revolver round (info.exact, player-gun.js) takes exactly its damage: no riposte, double, guard share or glance,
    // and it spends none of them; the stagger, flash and phase crossing below still follow
    const exact = info?.exact === true;
    const riposte = !exact && !inBeat && npcCombat?.takeRiposte?.(npcId) === true;
    // The punch after a guard break does double damage. A riposte replaces it and the double stays unspent for the next punch (R1 m3)
    const doubled = !exact && authored && !inBeat && !riposte && npcCombat.takeDoublePunch?.(npcId);
    if (doubled || riposte) damage *= (riposte ? COMBAT_CONFIG.block.parryRiposteMult : 2);
    let guarded = false;
    let guardBroke = false;
    let looked = null;
    if (exact) {
      // the round goes through the guard untouched
    } else if (authored && npcCombat.guardIntake) {
      const g = npcCombat.guardIntake(npcId, punchKind, { open: info?.open === true, pressedAt: info?.pressedAt });
      // The guard look (npc-guard-look.js) has already played the clink or the break from the guard events
      looked = window.npcGuardLook?.take?.(npcId) || null;
      guarded = g.guarded;
      guardBroke = g.broke;
      if (guarded) damage = blockedDamage(damage, g.scale);
    } else {
      guarded = npcCombat?.isGuarding?.(npcId) === true;
      if (guarded) damage = blockedDamage(damage, npcCombat.styleFor(npcId).guardDamageScale);
    }
    const armoured = !guarded && npcCombat?.isArmoured?.(npcId) === true;

    // Open hits and glancing hits (glancing-hits.js): only a punch decided by checkForHits (info) on an authored hostile foe.
    // A guarded hit keeps its own scale and does not advance the chain; an open or forced-open hit keeps the chain alive.
    let glanced = false;
    let flashDue = false;
    const hostileState = window.npcHostileSystem?.getState?.(npcId);
    if (authored && info && hostileState?.isHostile) {
      const cfg = window.npcBehaviorManager?.getBehavior?.(npcId)?.config?.hostile;
      const floor = typeof cfg?.glanceFloor === 'number' && cfg.glanceFloor > 0 ? cfg.glanceFloor : null;
      const ruleOn = window.gameScenario?.combat?.glancingHits !== false && window.__test?.combat?.glancingRuleOff !== true && !(floor !== null && floor >= 1);
      const open = info.open || exact || riposte || doubled;
      if (guarded) {
        // a beat hit leaves the chain alone: it times out exactly as if the hit had not landed
        npcCombat.landedChain(npcId, { advances: false, refresh: !inBeat });
        npcCombat.countGlance(npcId, 'guardedHits');
      } else if (open || !ruleOn) {
        npcCombat.landedChain(npcId, { advances: false });
        flashDue = npcCombat.takeFlash(npcId);
        if (ruleOn) npcCombat.countGlance(npcId, 'openHits');
        if (armoured) npcCombat.countGlance(npcId, 'windupHits');
      } else {
        const step = npcCombat.landedChain(npcId, { advances: true });
        const g = COMBAT_CONFIG.player.glancing;
        const scale = glanceScale(step, hostileState.glanceScales || COMBAT_CONFIG.fightDifficulty.standard.glanceScales, floor);
        damage = glancedDamage(damage, scale, info.cleaveSplit, hostileState.cleaveShare ?? COMBAT_CONFIG.fightDifficulty.standard.cleaveShare, g.minDamage);
        glanced = true;
        npcCombat.countGlance(npcId, 'glanceHits');
        if (info.cleaveSplit) npcCombat.countGlance(npcId, 'cleaveGlances');
        if (armoured) npcCombat.countGlance(npcId, 'windupHits');
      }
    }

    // Apply damage. A hit that landed (damageNPC took it: not koImmune, nonCombatant, held or already down) is
    // announced once, after the damage, so a listener reads the NPC's new state (a knockout hit reads as KO)
    const landed = window.npcHostileSystem.damageNPC(npcId, damage);
    if (landed === true && damage > 0) window.eventDispatcher?.emit?.(CombatEvents.NPC_HIT_BY_PLAYER, { npcId, damage });

    // Check if NPC is now KO (after damage)
    const isKO = window.npcHostileSystem && window.npcHostileSystem.isNPCKO(npcId);
    // A hit that took a boss across a phase threshold (read once; never on a KO). It takes the flash mode below, so the
    // boss is not shoved or flinched as the beat starts (a committed swing is not called off; it resolves and the beat follows it)
    const crossed = !isKO && (window.npcHostileSystem.takeCrossing?.(npcId) || 0) > 0;

    // A crossing hit that also breaks the guard takes this branch and returns: the guard-break stagger and hit animation play at the
    // crossing. That is chosen (the stagger is earned); only a crossing hit that breaks nothing takes the flash mode below.
    if (guarded && !isKO) {
      if (guardBroke) {
        // The guard breaks: a grey flash, the heavy knock, the hit animation and a hit-stop, no push (it stays in reach)
        if (npcSprite) this.playHitAnimation(npcSprite, npcId);
        if (looked === 'broken') {
          // flash, shake (not with reduced motion), sound and the cracked shield came from the guard look; the number stays here
          if (npcSprite && damage > 0) window.damageNumbers?.show?.(npcSprite.x, npcSprite.y - 30 - overheadLift(npcSprite), damage, 'poise');
        } else {
          guardBreak(npcSprite, damage, { effects: window.spriteEffects, sound: window.soundManager, numbers: window.damageNumbers, y: npcSprite ? npcSprite.y - 30 - overheadLift(npcSprite) : undefined });
          if (window.screenEffects) window.screenEffects.shakeNPCHit?.();
        }
        if (npcSprite) hitStop([npcSprite], COMBAT_CONFIG.hitStop.breakMs, null, { timeApi: this.scene?.time, paused: attacksPausedByUI() });
        console.log(`💥 ${npcId} guard broken: ${damage} damage`);
      } else if (looked === 'hit') {
        // The clink and spark came from the guard look: no thud, no flash, no shake; a small grey number when anything got through
        if (npcSprite && damage >= 1) window.damageNumbers?.show?.(npcSprite.x, npcSprite.y - 30 - overheadLift(npcSprite), damage, 'blocked');
        console.log(`🛡️ ${npcId} blocked the punch: ${damage} damage got through`);
      } else {
        this.showBlockedHit(npcSprite, damage);
        console.log(`🛡️ ${npcId} blocked the punch: ${damage} damage got through`);
      }
      return;
    }

    // How the punch is taken (rules 2 to 6, COMBAT_PLAN slice 2). Only an authored hostile NPC follows them; a
    // bystander (a calm NPC punched into a fight, no hostile block) keeps the old rule: hit animation, push,
    // swing cancelled. Outcomes: 'flash' (full damage, hit-flash only), 'break' (poise broke: stagger),
    // 'hit' (hit animation and a push; rule 6 limits it to one push per pushCooldownMs).
    let mode = 'hit';
    if (!isKO) {
      if (crossed) {
        mode = 'flash';
      } else if (armoured) {
        mode = 'flash';
      } else if (window.npcHostileSystem?.getState?.(npcId)?.bystander === false && npcCombat) {
        if (npcCombat.isStaggered?.(npcId)) mode = 'flash';                                // rule 2
        else if (window.npcAreaAttacks?.isWindingUp?.(npcId)) mode = 'flash';              // rule 3
        else if (npcCombat.isInSwing?.(npcId)) mode = 'flash';                             // rule 4: committed
        else if (npcCombat.isInWindup?.(npcId)) {                                          // rule 5
          const poise = npcCombat.poiseHit?.(npcId, punchKind);
          mode = poise === 'broken' ? 'break' : poise === 'held' ? 'flash' : 'hit';
        } else {
          mode = npcCombat.claimPush?.(npcId) === false ? 'flash' : 'hit';
        }
      }
    }

    // Play hit animation if available (only if not KO - death anim takes priority; not when the swing
    // goes on: a flash leaves the animation alone)
    if (npcSprite && !isKO && mode !== 'flash') {
      // A hit that replaces the swing's animation calls the swing off (one route, with its record)
      if (this.playHitAnimation(npcSprite, npcId) && mode === 'hit') npcCombat?.cancelSwingOnHit?.(npcId);
    }

    // A knockout ends any swing still in flight (its record, timers and listener); the punch defused it, so it counts as a hit
    if (isKO) npcCombat?.cancelAttack?.(npcId, 'ko');

    // Visual + audio feedback on hit
    if (mode === 'break') {
      poiseBreak(npcSprite, damage, { effects: window.spriteEffects, sound: window.soundManager, numbers: window.damageNumbers, y: npcSprite.y - 30 - overheadLift(npcSprite) });
    } else {
      if (npcSprite && window.spriteEffects) {
        window.spriteEffects.flashDamage(npcSprite);
      }
      if (!isKO && window.soundManager && glanced) {
        // A glancing hit: a quiet impact and no grunt (the grunt sells a real hit)
        window.soundManager.play('hit_impact', { volume: COMBAT_CONFIG.player.glancing.glanceSoundVolume });
      } else if (!isKO && window.soundManager) {
        window.soundManager.play('hit_impact');
        // Play gender-matched grunt for the NPC being hit
        const npcData = window.npcManager?.getNPC(npcId);
        const isFemale = npcData?.spriteSheet?.startsWith('female_');
        const isHeavyHit = damage > 5;
        const gruntKey = isFemale
          ? (isHeavyHit ? 'grunt_female_heavy' : 'grunt_female_soft')
          : (isHeavyHit ? 'grunt_male_heavy'   : 'grunt_male_soft');
        window.soundManager.play(gruntKey);
      }
      // Damage numbers
      if (npcSprite && window.damageNumbers) {
        window.damageNumbers.show(npcSprite.x, npcSprite.y - 30 - overheadLift(npcSprite), damage, glanced ? 'glance' : 'damage');
      }
      // The first open hit after a run of two or more glancing hits: one white flash
      if (!glanced && flashDue && npcSprite && window.spriteEffects) window.spriteEffects.flashTint(npcSprite, 0xffffff, 120);
    }

    // Knockback (only if NPC is not KO, nor armoured, nor holding its swing). It starts when the hit-stop ends,
    // so the room clamp in applyKnockback watches the whole push.
    const push = () => {
      if (!npcSprite || isGone(npcSprite) || !window.player) return;
      if (window.npcHostileSystem?.isNPCKO?.(npcId)) return; // down before the hit-stop ended: it lies where it was judged
      const kb = punchKnockbackFor(window.gameScenario);
      // Push away from the NPC's reach point (sprite y + _reachDy, 0 for 80 px sprites), as the landing in npc-combat.js does:
      // the source y is shifted by the same amount, so the push direction is reach point minus player.
      const srcY = window.player.y - (npcSprite._reachDy || 0);
      if (mode === 'break') {
        const strength = Math.min(kb ? kb.strength : 120, 120); // a short push
        applyKnockback(npcSprite, window.player.x, srcY, strength, kb ? kb.duration : 250);
      } else if (kb) applyKnockback(npcSprite, window.player.x, srcY, kb.strength, kb.duration);
      else applyKnockback(npcSprite, window.player.x, srcY);
    };
    const pushes = !!npcSprite && !isKO && mode !== 'flash';
    if (npcSprite && !isKO) {
      const hs = COMBAT_CONFIG.hitStop;
      const ms = mode === 'break' ? hs.breakMs : glanced ? COMBAT_CONFIG.player.glancing.glanceHitStopMs : punchKind === 'cross' ? hs.crossMs : hs.jabMs;
      // A bystander keeps today's hit resolution exactly: its push starts at once, only the animation is held (R1 m2)
      const bystander = window.npcHostileSystem?.getState?.(npcId)?.bystander !== false;
      if (bystander && pushes) push();
      hitStop([npcSprite], ms, pushes && !bystander ? push : null, { timeApi: this.scene?.time, paused: attacksPausedByUI() });
    }

    // Screen shake (light)
    if (window.screenEffects && !glanced) {
      window.screenEffects.shakeNPCHit();
    }

    console.log(`Dealt ${damage} damage to ${npcId}`);
  }

  /**
   * A punch that landed on a guard: a dull knock, a grey number, a small
   * shake and no knockback. Used for NPC guards here and the player's own
   * block in npc-combat.js.
   * @param {Phaser.GameObjects.Sprite} sprite - the one who blocked
   * @param {number} damage - what got through
   */
  showBlockedHit(sprite, damage) {
    if (window.soundManager) window.soundManager.play('hit_impact', { volume: 0.3 });
    if (sprite && window.spriteEffects) window.spriteEffects.flashTint(sprite, 0xbbbbbb, 120);
    if (sprite && window.damageNumbers) window.damageNumbers.show(sprite.x, sprite.y - 30 - overheadLift(sprite), damage, 'blocked');
    if (window.screenEffects) window.screenEffects.shake?.(1, 80);
  }

  /**
   * Play hit/taking-punch animation on NPC sprite
   * @param {Phaser.GameObjects.Sprite} sprite - The NPC sprite
   * @param {string} npcId - The NPC ID
   */
  playHitAnimation(sprite, npcId) {
    if (!sprite || !sprite.scene || !npcId) return false;
    // A hit during an area attack's stomp wind-up leaves the stomp frames playing (npc-area-attack.js)
    // (they are held frame by frame through the wind-up and the rest, so isPlaying is not enough)
    if ((sprite.anims?.isPlaying || window.npcAreaAttacks?.isWindingUp?.(npcId) || window.npcAreaAttacks?.isResting?.(npcId)) && sprite.anims?.currentAnim?.key?.startsWith(`npc-${npcId}-stomp-`)) return false;

    // Get NPC's current direction from behavior or animation
    let direction = 'down';
    
    if (window.npcBehaviorManager) {
      const behavior = window.npcBehaviorManager.getBehavior(npcId);
      if (behavior && behavior.direction) {
        direction = behavior.direction;
      }
    }
    
    // If no behavior direction, try to extract from current animation
    if (!direction && sprite.anims && sprite.anims.currentAnim) {
      const animKey = sprite.anims.currentAnim.key;
      const parts = animKey.split('-');
      if (parts.length >= 3) {
        direction = parts[parts.length - 1];
      }
    }
    
    const hitAnimKey = `npc-${npcId}-hit-${direction}`;
    
    if (sprite.scene.anims.exists(hitAnimKey)) {
      sprite.play(hitAnimKey);
      return true;
    }
    return false;
  }

  /**
   * Apply kick velocity to chair
   * @param {Phaser.GameObjects.Sprite} chair - Chair sprite
   */
  kickChair(chair) {
    if (!chair || !chair.body || !window.player || chair.fixedChair) {   // a fixed chair is never kicked
      return;
    }

    // Calculate direction from player to chair
    const dx = chair.x - window.player.x;
    const dy = chair.y - window.player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > 0) {
      // Normalize the direction vector
      const dirX = dx / distance;
      const dirY = dy / distance;

      // Apply a strong kick velocity
      const kickForce = 1200; // Pixels per second
      chair.body.setVelocity(dirX * kickForce, dirY * kickForce);

      // Trigger spin direction calculation for visual rotation
      if (window.calculateChairSpinDirection) {
        window.calculateChairSpinDirection(window.player, chair);
      }

      // Visual feedback - flash the chair
      if (window.spriteEffects) {
        window.spriteEffects.flashHit(chair);
      }

      // Light screen shake
      if (window.screenEffects) {
        window.screenEffects.shake(2, 150);
      }

      console.log('CHAIR KICKED', {
        chairName: chair.name,
        velocity: { x: dirX * kickForce, y: dirY * kickForce }
      });
    }
  }
}
