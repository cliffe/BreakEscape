/**
 * Closes the open minigame (lockpicking, person-chat, terminals and so on) when
 * the player takes damage, so the player gets control back and can run or fight.
 *
 * It closes through the same path as Esc: the minigame's own complete(false),
 * which fires minigame_failed and runs endMinigame (cleanup, input restored,
 * onComplete(false)). A lockpick attempt is simply abandoned. If the instance has
 * no complete(), the framework's forceCloseMinigame() does the same end.
 *
 * Deliberately closes minigames opened with disableClose too: a forced scripted
 * conversation is no reason to leave the player defenceless. No scenario or
 * engine path damages the player on purpose except an attacking NPC.
 *
 * Kept free of imports so it can be tested in isolation.
 *
 * The phone is the exception (m07 U12, 2026-10-17): a later hit leaves it open, with
 * a notice giving the HP left, so HaX's fight texts can be read mid-fight.
 * Hostile NPCs keep attacking while it is open (npc-attack-guard.js), so it is
 * no shield: the player pays for reading in hits, and Esc closes it to fight.
 * A knockout still closes it, so the KO screen isn't under the phone.
 *
 * The first hit closes the phone ("first hit closes the phone", m09 PX postmerge238, 20 Dec 2026).
 * A phone chat that is open when a hostile NPC starts hitting (m09 "Grab his arm") showed only toasts,
 * and a player who did not know about Esc died without seeing the threat. So a phone (or a Notepad or
 * Casebook over a call) that was opened in peace closes on the first hit, through the same complete(false)
 * as the low-HP close, and the notice says "You're under attack!". "Opened in peace" is recorded when it
 * opens (noteMinigameOpened: no hit on the player within COMBAT_QUIET_MS). One opened during a fight, on
 * purpose, keeps the U12 behaviour above (it stays open, however slowly the hitter swings; the low-HP and
 * KO closes still apply). A cutscene phone chat keeps its own behaviour.
 *
 * A call cut by that close is not lost. Esc ends a call as "End call", but a hit is not the player's
 * choice, so the phone ringer (phone-ringer.js finishCall, hit-cut branch) holds an answered, non-forced
 * call and rings it again from its knot once the fight is quiet, as it does for a forced call.
 *
 * @param {number} amount - damage dealt (only amount > 0 counts)
 * @param {object} [deps] - overridable for tests; deps.ko: this hit knocked
 *   the player out; deps.hp / deps.maxHP: HP left, for the phone notice
 * @returns {boolean} true if a minigame was closed
 */
// When the last damage close happened (ms). Read by minigameClosedByDamage() so the
// minigame's own failure toasts ("Pick Failed" and the like) can stay quiet: the
// player didn't fail the pick, they were hit (m02 playtest CF-F).
let lastDamageCloseAt = -Infinity;

/**
 * True if a minigame was closed by player damage within the last `withinMs`.
 * onComplete(false) runs synchronously inside the close, so a short window is enough.
 * @param {number} [withinMs=1500]
 * @param {number} [now]
 */
export function minigameClosedByDamage(withinMs = 1500, now = Date.now()) {
  return now - lastDamageCloseAt <= withinMs;
}

// When the player was last hit, on the performance clock (the phone ringer's clock, phone calls
// plan 2.3 rows 16, 22 and 26). Stamped on every hit, whether or not a minigame was open.
let lastPlayerHitAtMs = null;

// When the player was last hit (ms since the epoch), whether or not a minigame was open. Read by
// the container return (container-minigame.js containerReturnBlocked): a hit in the moment between
// a reader closing and its container reopening keeps the player in the world. The epoch is a
// different clock from lastPlayerHitAtMs above (the ringer's performance clock); both are stamped.
let lastHitAt = -Infinity;

/** Performance-clock time of the last hit on the player, or null if none this session. */
export function lastPlayerHitAt() {
  return lastPlayerHitAtMs;
}

/** Wall-clock (epoch ms) time of the last hit on the player, -Infinity if never. */
export function lastPlayerHitAtWall() {
  return lastHitAt;
}

/** How long after the last hit on the player a fight still counts as on (performance clock ms). */
export const COMBAT_QUIET_MS = 4000;
/** A phone opened mid-fight counts as opened in peace again once the last hit on the player is this old. */
export const OPENED_IN_FIGHT_EXPIRY_MS = COMBAT_QUIET_MS * 2.5;
/** A chaser that stops chasing keeps the fight on this long (no flicker at the aggro edge). */
export const COMBAT_LINGER_MS = 1500;
/** A fight held only by a chaser that is getting nowhere (not reaching the player's room, not moving) stops counting after this long, and stays stopped for the rest of that run: the hit window then rules. */
export const COMBAT_CHASE_CAP_MS = 20000;
/** A chaser counts as moving once its sprite is more than this far (px) from where it was up to COMBAT_CHASE_WINDOW_MS ago (net movement, so a back-and-forth swing never counts). */
export const COMBAT_CHASE_MOVE_PX = 16;
/** How long a chaser's anchor position is kept before it is refreshed. */
export const COMBAT_CHASE_WINDOW_MS = 2000;

let chaseRunStart = 0;     // when the current stretch without chaser progress began (0: none)
let lastChaserAt = -Infinity;   // the last sample that saw a chaser
let cappedRun = false;     // the cap has fired in this run; only a new run (a gap over the linger), a chaser newly reaching the player's room, or a room chaser that is making progress clears it
const chaserAnchors = new Map();   // npcId -> { x, y, t } where that chaser's sprite was last anchored
let roomIds = new Set();   // npcIds that were 'room' chasers in the last sample
let lastChaserIds = new Set();   // npcIds of every chaser in the last sample that had any (a won fight ends the linger at once)
const rangeSince = new Map();   // npcId -> when that hostile was first seen in range (hostileInRangeOfPlayer's cap)

/** Forget the chase run, the linger, the latch and the anchors. Nothing in the game calls it (a new run clears them anyway, after any gap over the linger); it is for tests. */
export function resetCombatState() {
  chaseRunStart = 0;
  lastChaserAt = -Infinity;
  cappedRun = false;
  chaserAnchors.clear();
  roomIds = new Set();
  lastChaserIds = new Set();
  rangeSince.clear();
}

/**
 * Every live hostile NPC chasing the player in a way that counts as a fight. Each has to be awake,
 * not hidden by a mapping and not cowering (a cower hostile keeps its distance in chase state
 * without attacking; its hits count through the hit window instead). Returns a list of
 * { kind: 'room' | 'stuck' | 'reach', behavior }. 'room' is a chaser in the player's room that can
 * get to the player; 'stuck' is one in the player's room that cannot (across a partition, wedged),
 * so it is timed like a 'reach'. With deps.anyRoom a chaser in another room also counts, as
 * 'reach', but only if it can get to the player (npcCombat.canReachPlayer, or a non-empty
 * chasePath): a hostile held behind a locked door never holds a call. Room-less (no deps.anyRoom)
 * the other-room chaser is skipped. In the player's room, a reach test that cannot be run (no
 * canReach and no npcCombat) counts as reachable.
 * @param {object} [deps] - overridable for tests: behaviors, hostileSystem, npcManager, playerRoom,
 *   anyRoom, canReach(behavior)
 */
function collectChasers(deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const hostile = deps.hostileSystem ?? w.npcHostileSystem;
  const behaviors = deps.behaviors ?? w.npcBehaviorManager?.behaviors;
  if (!hostile || !behaviors) return [];
  const manager = deps.npcManager ?? w.npcManager;
  const playerRoom = deps.playerRoom ?? w.currentPlayerRoom;
  const list = typeof behaviors.values === 'function' ? behaviors.values() : behaviors;
  const out = [];
  for (const behavior of list) {
    if (!behavior || behavior.currentState !== 'chase') continue;
    const id = behavior.npcId;
    try {
      if (behavior.config?.hostile?.fightStyle === 'cower') continue;
      if (!hostile.isNPCHostile?.(id) || hostile.isNPCKO?.(id)) continue;
      if (manager?.isHiddenByMapping?.(id)) continue;
      const otherRoom = typeof playerRoom === 'string' && behavior.roomId && behavior.roomId !== playerRoom;
      if (otherRoom && !deps.anyRoom) continue;
      // null: the test cannot be run
      let reach = Array.isArray(behavior.chasePath) && behavior.chasePath.length > 0 ? true : null;
      if (reach === null) {
        if (typeof deps.canReach === 'function') reach = !!deps.canReach(behavior);
        else if (w.npcCombat?.canReachPlayer && behavior.sprite) reach = !!w.npcCombat.canReachPlayer(behavior.sprite);
      }
      if (otherRoom) {
        if (!reach) continue;
        out.push({ kind: 'reach', behavior });
      } else {
        out.push({ kind: reach === false ? 'stuck' : 'room', behavior });
      }
    } catch (err) { continue; }
  }
  return out;
}

/** The chaser that matters most: one in the player's room first, then any other. */
function findChaser(deps = {}) {
  const all = collectChasers(deps);
  return all.find(c => c.kind === 'room') || all[0] || null;
}

/**
 * Is a live hostile NPC chasing the player in the player's room (the fighting pose, player-poses.js)?
 * With deps.anyRoom it also counts a chaser in another room that can reach the player (the combat
 * hold sets it, so a call never starts and is then pulled back when the player leaves the room
 * with the chaser still after them).
 * @param {object} [deps] - see collectChasers
 */
export function playerHasChaser(deps = {}) {
  return !!findChaser(deps);
}

/** Where a chaser's sprite is, or null when unknown. */
function chaserPosition(behavior, deps) {
  if (typeof deps.positionOf === 'function') return deps.positionOf(behavior);
  const s = behavior?.sprite;
  if (!s || typeof s.x !== 'number' || typeof s.y !== 'number') return null;
  return { x: s.x, y: s.y };
}

/** Is the chaser within attack range of the player (counts as progress for a chaser in the player's room)? */
function inAttackRange(behavior, deps) {
  if (typeof deps.inAttackRange === 'function') return !!deps.inAttackRange(behavior);
  const w = typeof window !== 'undefined' ? window : {};
  const ps = w.player?.sprite ?? w.player;
  const pos = chaserPosition(behavior, deps);
  if (!pos || !ps || typeof ps.x !== 'number' || typeof ps.y !== 'number') return false;
  const range = w.npcHostileSystem?.getState?.(behavior.npcId)?.attackRange || 32;
  return Math.hypot(pos.x - ps.x, pos.y - ps.y) <= range;
}

/**
 * Is there no hostile NPC left that could land a hit on the player right now? Callers pass this
 * only when nothing is chasing the player (any room), so what is left to check is an awake hostile
 * in the player's room in any state (idle, winding up, resting between swings). One that is KO'd,
 * hidden by a mapping, or dormant (a previewed room, as in anyHostilesAlive) does not count. A
 * hostile left awake in another room does not either: to reach the player it has to start a chase,
 * and collectChasers sees that on the next sample, so the hold returns the moment it does. With no
 * hostile system or behaviours to ask, false, so the quiet window applies.
 * @param {object} [deps] - overridable for tests: behaviors, hostileSystem, npcManager, playerRoom,
 *   roomDormancy
 */
function noThreatInRoom(deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const hostile = deps.hostileSystem ?? w.npcHostileSystem;
  const behaviors = deps.behaviors ?? w.npcBehaviorManager?.behaviors;
  if (!hostile || !behaviors) return false;
  const manager = deps.npcManager ?? w.npcManager;
  const dormancy = deps.roomDormancy ?? w.roomDormancy;
  const playerRoom = deps.playerRoom ?? w.currentPlayerRoom;
  const list = typeof behaviors.values === 'function' ? behaviors.values() : behaviors;
  for (const behavior of list) {
    if (!behavior) continue;
    const id = behavior.npcId;
    try {
      if (!hostile.isNPCHostile?.(id) || hostile.isNPCKO?.(id)) continue;
      if (manager?.isHiddenByMapping?.(id)) continue;
      if (dormancy?.isNpcDormant?.(id)) continue;
      // An unplaced behaviour has roomId 'unknown' (npc-behavior.js): count it as here, not elsewhere.
      const otherRoom = typeof playerRoom === 'string' && behavior.roomId && behavior.roomId !== 'unknown'
        && behavior.roomId !== playerRoom;
      if (otherRoom) continue;
      return false;
    } catch (err) { return false; }
  }
  return true;
}

/** Is every NPC that was chasing in the last sample now KO'd, hidden by a mapping or no longer hostile? True with none. */
function chasersAllDown(deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const hostile = deps.hostileSystem ?? w.npcHostileSystem;
  const manager = deps.npcManager ?? w.npcManager;
  for (const id of lastChaserIds) {
    try {
      const up = hostile?.isNPCHostile?.(id) && !hostile.isNPCKO?.(id) && !manager?.isHiddenByMapping?.(id);
      if (up) return false;
    } catch (err) { return false; }
  }
  return true;
}

/**
 * True while the player is in a fight: a live hostile NPC is chasing the player, in any room (its
 * chase state covers the attack swing) or the player took a hit in the last COMBAT_QUIET_MS.
 * Scripted phone chats and calls wait on this (npc-manager.js _queueScriptedConversation,
 * phone-ringer-dom.js ringBlocked): a popup that locks the world mid-fight leaves the player
 * unable to fight or flee (m04 playtest). These limits keep a hold from outlasting the fight:
 * a chaser has to be hostile, awake and in chase state (a hostile that gave up stops counting), a won fight ends the
 * hold at once (nothing chasing and no awake, visible, non-dormant hostile in the player's room: the hit window and
 * the linger no longer apply, even if a hostile is left awake in another room), the chase term
 * lingers COMBAT_LINGER_MS after the last sighting so a leashed guard flipping at its edge does
 * not stutter the hold, and a chase that reaches the player (a chaser in the player's room that
 * can get to them) counts while it makes progress: it moves (net movement, see
 * COMBAT_CHASE_MOVE_PX), is within attack range, or has only just reached the room. Any chase
 * without progress (a reachable chaser in another room, one that cannot get to the player, or a
 * wedged one in the player's room) stops counting after COMBAT_CHASE_CAP_MS, and stays stopped until
 * a new run, so a held call that has rung is not pulled back by the chaser's later progress. Then
 * only the hit window holds. The player opening their own phone is never asked about this.
 * @param {object} [deps] - overridable for tests: behaviors, hostileSystem, npcManager,
 *   playerRoom, now (performance clock ms), canReach(behavior), positionOf(behavior),
 *   inAttackRange(behavior)
 */
export function playerInCombat(deps = {}) {
  const t = typeof deps.now === 'number' ? deps.now
    : (typeof performance !== 'undefined' ? performance.now() : Date.now());
  // Sample the chase first, so a run keeps being tracked while a hit holds the fight on
  const chasers = collectChasers({ ...deps, anyRoom: true });
  if (chasers.length) {
    if (!chaseRunStart || t - lastChaserAt > COMBAT_LINGER_MS) {
      chaseRunStart = t; cappedRun = false; chaserAnchors.clear(); roomIds = new Set();
    }
    const present = new Set(chasers.map(c => c.behavior.npcId));
    for (const id of [...chaserAnchors.keys()]) if (!present.has(id)) chaserAnchors.delete(id);
    let roomProgress = false;
    let reachProgress = false;
    const nowRoom = new Set();
    for (const { kind, behavior } of chasers) {
      const id = behavior.npcId;
      let moved = false;
      const pos = chaserPosition(behavior, deps);
      if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
        const a = chaserAnchors.get(id);
        if (!a) chaserAnchors.set(id, { x: pos.x, y: pos.y, t });
        else if (Math.hypot(pos.x - a.x, pos.y - a.y) > COMBAT_CHASE_MOVE_PX) {
          chaserAnchors.set(id, { x: pos.x, y: pos.y, t });
          moved = true;
        } else if (t - a.t >= COMBAT_CHASE_WINDOW_MS) {
          chaserAnchors.set(id, { x: pos.x, y: pos.y, t });
        }
      }
      if (kind === 'room') {
        nowRoom.add(id);
        if (!roomIds.has(id) || moved || inAttackRange(behavior, deps)) roomProgress = true;
      } else if (moved) {
        reachProgress = true;
      }
    }
    roomIds = nowRoom;
    lastChaserIds = present;
    // A chaser newly in the player's room, or one there that is closing or fighting, clears a latch
    if (roomProgress) { chaseRunStart = t; cappedRun = false; }
    else if (reachProgress && !cappedRun) chaseRunStart = t;
    if (t - chaseRunStart >= COMBAT_CHASE_CAP_MS) cappedRun = true;
    lastChaserAt = t;
  } else if (chaseRunStart && t - lastChaserAt > COMBAT_LINGER_MS) {
    chaseRunStart = 0;
  }
  // Nothing is chasing the player and no awake hostile is in the player's room: the quiet window
  // and the linger are there to cover a fight still going, and none is. Every hit on the player
  // comes from a hostile NPC, so with none able to reach them nothing can land another one.
  // A chaser that merely flipped out of chase (a leashed guard at its edge) still gets the linger:
  // it ends at once only if every chaser of the last sample is down, hidden or no longer hostile.
  if (!chasers.length && noThreatInRoom(deps) && chasersAllDown(deps)) {
    chaseRunStart = 0; lastChaserIds = new Set(); return false;
  }
  if (playerHitWithin(COMBAT_QUIET_MS, deps.now)) return true;
  if (!chaseRunStart) return false;
  if (t - lastChaserAt > COMBAT_LINGER_MS) return false;
  // Capped: a chaser that has made no progress this long is not a fight, and stays not one
  return !cappedRun;
}

/**
 * Is any live hostile NPC within its own attack range of the player? Any state counts (a hostile
 * that is mid-swing or resting between swings is not in `chase`), but it has to be awake, not hidden
 * by a mapping and in the player's room. The doom confirm wait reads it through playerInFight.
 * Like a chaser it stops counting after COMBAT_CHASE_CAP_MS in range unless the player was hit in that
 * window, and a koImmune hostile (it cannot be fought) never counts.
 * @param {object} [deps] - overridable for tests: behaviors, hostileSystem, npcManager, playerRoom,
 *   inAttackRange(behavior)
 */
export function hostileInRangeOfPlayer(deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const hostile = deps.hostileSystem ?? w.npcHostileSystem;
  const behaviors = deps.behaviors ?? w.npcBehaviorManager?.behaviors;
  if (!hostile || !behaviors) return false;
  const manager = deps.npcManager ?? w.npcManager;
  const playerRoom = deps.playerRoom ?? w.currentPlayerRoom;
  const t = typeof deps.now === 'number' ? deps.now
    : (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const list = typeof behaviors.values === 'function' ? behaviors.values() : behaviors;
  const seen = new Set();
  let held = false;
  for (const behavior of list) {
    if (!behavior) continue;
    const id = behavior.npcId;
    try {
      if (!hostile.isNPCHostile?.(id) || hostile.isNPCKO?.(id)) continue;
      if (manager?.isHiddenByMapping?.(id)) continue;
      if (typeof playerRoom === 'string' && behavior.roomId && behavior.roomId !== playerRoom) continue;
      if (!inAttackRange(behavior, deps)) continue;
      seen.add(id);
      if (!rangeSince.has(id)) rangeSince.set(id, t);
      // Same cap as a chaser: one that cannot hurt the player (koImmune, or a wall between) stops
      // counting after COMBAT_CHASE_CAP_MS in range, unless the player has been hit since
      const immune = typeof deps.koImmune === 'function' ? !!deps.koImmune(id)
        : (typeof hostile.isNPCKOImmune === 'function' ? !!hostile.isNPCKOImmune(id)
          : manager?.getNPC?.(id)?.koImmune === true);
      if (immune) continue;
      if (t - rangeSince.get(id) < COMBAT_CHASE_CAP_MS || playerHitWithin(COMBAT_CHASE_CAP_MS, t)) held = true;
    } catch (err) { continue; }
  }
  for (const id of [...rangeSince.keys()]) if (!seen.has(id)) rangeSince.delete(id);
  return held;
}

/**
 * The fight term of a waiting confirm (player-idle.js `combat`): a hostile NPC is within its attack
 * range of the player, or the player is in combat by playerInCombat's measure (a chaser closing in, or a
 * hit taken in the last COMBAT_QUIET_MS).
 */
export function playerInFight(deps = {}) {
  return hostileInRangeOfPlayer(deps) || playerInCombat(deps);
}

/**
 * True if the player was hit within the last `ms` milliseconds (performance clock).
 * @param {number} ms
 * @param {number} [now] - test seam
 */
export function playerHitWithin(ms, now = (typeof performance !== 'undefined' ? performance.now() : 0)) {
  if (typeof lastPlayerHitAtMs !== 'number') return false;
  const d = now - lastPlayerHitAtMs;
  return d >= 0 && d < ms;
}

/**
 * Record, as a minigame opens, whether a fight is on (the player was hit within COMBAT_QUIET_MS).
 * closeMinigameOnDamage reads it: only a phone opened in peace closes on the first hit.
 * Called by MinigameFramework.startMinigame (through window) for every minigame.
 * @param {object} minigame
 * @param {number} [now] - test seam (performance clock)
 */
export function noteMinigameOpened(minigame, now) {
  if (!minigame || typeof minigame !== 'object') return false;
  minigame._openedInFight = playerHitWithin(COMBAT_QUIET_MS, now);
  return minigame._openedInFight;
}

/** A hit this recent, by an attacker still up, keeps a lock panel from starting (fightRefusesLock). */
export const LOCK_FIGHT_HIT_MS = COMBAT_QUIET_MS;

// npcId -> performance-clock time of that NPC's last hit on the player (fightRefusesLock)
const lastHitByAttacker = new Map();

/** Forget who hit the player when (tests only; nothing in the game needs it). */
export function resetLockFightState() {
  lastHitByAttacker.clear();
}

/** Is this hostile one the player can fight (a koImmune one cannot be)? Same test as hostileInRangeOfPlayer. */
function npcKoImmune(id, hostile, manager, deps) {
  if (typeof deps.koImmune === 'function') return !!deps.koImmune(id);
  if (typeof hostile?.isNPCKOImmune === 'function') return !!hostile.isNPCKOImmune(id);
  return manager?.getNPC?.(id)?.koImmune === true;
}

/**
 * Should a lock minigame refuse to start because the player is in a fight? (unlock-system.js
 * refuseForFight; lock combat plan section 2.) True when either holds:
 *  1. a hostile is within its attack range of the player, in the player's room
 *     (hostileInRangeOfPlayer, with a dormant or wake-held NPC left out as well); or
 *  2. an NPC hit the player within LOCK_FIGHT_HIT_MS and is still hostile, not KO'd, not
 *     hidden by a mapping and not koImmune (knocking out the last attacker clears it at once).
 * A hostile that is only chasing counts for neither. A hit with no attacker named counts for neither.
 * @param {object} [deps] - overridable for tests: behaviors, hostileSystem, npcManager, playerRoom,
 *   roomDormancy, now (performance clock ms), inAttackRange(behavior), koImmune(id)
 */
export function fightRefusesLock(deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const hostile = deps.hostileSystem ?? w.npcHostileSystem;
  if (!hostile) return false;
  const manager = deps.npcManager ?? w.npcManager;
  const t = typeof deps.now === 'number' ? deps.now
    : (typeof performance !== 'undefined' ? performance.now() : Date.now());

  for (const [id, at] of lastHitByAttacker) {
    const d = t - at;
    if (!(d >= 0 && d < LOCK_FIGHT_HIT_MS)) continue;
    try {
      if (!hostile.isNPCHostile?.(id) || hostile.isNPCKO?.(id)) continue;
      if (manager?.isHiddenByMapping?.(id)) continue;
      if (npcKoImmune(id, hostile, manager, deps)) continue;
      return true;
    } catch (err) { continue; }
  }

  // A dormant or wake-held NPC is skipped through the koImmune test, which hostileInRangeOfPlayer
  // runs after it has noted the NPC in range: its in-range timer is kept for the other callers.
  const dormancy = deps.roomDormancy ?? w.roomDormancy;
  const skip = (id) => {
    try {
      if (dormancy?.isNpcDormant?.(id)) return true;
      if (hostile.isNPCWakeHeld?.(id) === true) return true;
    } catch (err) { return true; }
    return npcKoImmune(id, hostile, manager, deps);
  };
  return hostileInRangeOfPlayer({ ...deps, hostileSystem: hostile, now: t, koImmune: skip });
}

export function closeMinigameOnDamage(amount, deps = {}) {
  if (typeof amount !== 'number' || !(amount > 0)) return false;
  lastHitAt = typeof deps.now === 'number' ? deps.now : Date.now();

  const prevHitAtMs = lastPlayerHitAtMs;
  // Stamp first: the ringer reads it from inside the close below (a forced call's re-ring, a hit-cut call)
  lastPlayerHitAtMs = typeof deps.perfNow === 'number'
    ? deps.perfNow
    : (typeof performance !== 'undefined' ? performance.now() : null);
  // Who struck, for fightRefusesLock (player-health.js passes the attacker's npcId)
  if (typeof deps.attackerId === 'string' && deps.attackerId && typeof lastPlayerHitAtMs === 'number') {
    lastHitByAttacker.set(deps.attackerId, lastPlayerHitAtMs);
  }

  // The knockout hit: the last "You're being hit! HP 1/100" notice goes now, not
  // 4 s later over the KO screen (m06 confirmation R4 M1)
  if (deps.ko === true) dismissPhoneHitNotice();

  const framework = deps.framework ?? (typeof window !== 'undefined' ? window.MinigameFramework : null);
  const current = framework?.currentMinigame;
  if (!current || current._ending) return false;

  const notify = deps.notify ?? (typeof window !== 'undefined' ? window.showNotification : null);

  // The first hit: this phone or panel was opened in peace (see noteMinigameOpened). One opened during a
  // fight stays open on later hits, whatever the gap between them.
  // The mid-fight record expires: once the previous hit is OPENED_IN_FIGHT_EXPIRY_MS old, the fight is over
  // and this hit opens a new one, so a phone left open after one fight closes on the first hit of the next.
  const sinceLastHit = (typeof prevHitAtMs === 'number' && typeof lastPlayerHitAtMs === 'number')
    ? lastPlayerHitAtMs - prevHitAtMs : 0;
  const firstHit = current._openedInFight !== true || sinceLastHit >= OPENED_IN_FIGHT_EXPIRY_MS;

  // A forced call (disableClose) has no Esc, so it closes like any other minigame;
  // a re-ring mapping brings it back at the unanswered choice (finale F14)
  // A hit that leaves the player at or below PHONE_CLOSE_HP_FRACTION of max HP closes the phone
  // like any other minigame (complete(false), the same path as the forced call above), so the
  // player can see the world and fight or run. A call it cuts is held by the ringer and rings again
  // after the fight. Above that line, on a phone opened during a fight, the phone stays open with the
  // in-frame signal.
  if (current._sceneType === 'phone-chat' && current.params?.cutscene !== true &&
      current.params?.disableClose !== true && deps.ko !== true && !firstHit && !phoneHitIsLow(deps)) {
    signalPhoneHit(current, deps);
    notifyPhoneHit(notify, deps);
    return false;
  }

  // The fingerprint reader stays open under a hit too (m04 fix round 3): it is a two-step job
  // (pick a lift, wait for the scan) and a chaser lands a hit about every second, so closing it
  // on each hit made a locked reader an unwinnable door while Relay hunted the player (game 25873,
  // KO from 100 HP). Only an attack already in flight can land while the reader is open (it stays open,
  // with an HP notice). No new attack starts while it is open: it is not in ATTACKABLE_SCENES, so
  // minigameBlocksAttacks() holds attacks off (npc-attack-guard.js). Esc steps away, and a knockout closes it.
  if (current._sceneType === 'fingerprint-reader' && deps.ko !== true) {
    notifyReaderHit(notify, deps);
    return false;
  }

  // The Notepad or Casebook opened over a call that a hit would not close (not forced): a hit that
  // lands on the panel (an attack already winding up when it opened) closes the panel as the player's
  // own close, so the call comes back and shows the notice, as it would have with no panel open.
  // A knock-out, a forced call (released with the panel) or a low-HP hit (the phone closes so the
  // player can fight or run, as with no panel open) takes the normal route below.
  const panelBack = current.params?.returnTo;
  const panelCall = panelBack?.onOwnClose === true ? panelBack._parentParams : null;
  const panelOverCall = !!(panelCall && panelCall.ringerCall && current._sceneType !== 'phone-chat');
  {
    const call = panelCall;
    if (panelOverCall && call.cutscene !== true && call.disableClose !== true &&
        deps.ko !== true && !firstHit && !phoneHitIsLow(deps) && typeof current.complete === 'function') {
      try {
        current.closedByPlayer = true;
        current.complete(false);
      } catch (err) {
        console.error('Failed to close the panel over a call on player damage:', err);
        try { framework.forceCloseMinigame(); } catch (e) { /* nothing more to do */ }
      }
      notifyPhoneHit(notify, deps);
      return false;
    }
  }

  // The phone closing because HP is low says so, with the HP left (the plain notice would not)
  // (also with the Notepad or Casebook open over a call: the call goes with the panel)
  const phoneClosedLow = (current._sceneType === 'phone-chat' || panelOverCall) &&
    deps.ko !== true && phoneHitIsLow(deps);
  // The first hit of a fight closes the phone the same way, saying it is under attack
  const phoneClosedFirst = !phoneClosedLow && firstHit && deps.ko !== true &&
    ((current._sceneType === 'phone-chat' && current.params?.cutscene !== true) ||
     (panelOverCall && panelCall.cutscene !== true));
  if (phoneClosedLow || phoneClosedFirst) dismissPhoneHitNotice();

  // Mark before closing: the failure callbacks run inside complete(false).
  lastDamageCloseAt = typeof deps.now === 'number' ? deps.now : Date.now();

  // A ringer call cut by this hit: tell the ringer so it holds the call and re-rings it after the fight
  // (a one-shot latch that finishCall reads and clears; any other end of a call leaves it unset).
  if ((current._sceneType === 'phone-chat' && current.params?.ringerCall) || panelOverCall) {
    try { (deps.phoneRinger ?? (typeof window !== 'undefined' ? window.phoneRinger : null))?.noteHitCut?.(); } catch (e) { /* the call is then missed as before */ }
  }

  // A hit that cuts a scripted phone chat: the NPC manager holds a reopen for after the fight (or Respawn)
  const chatHeld = holdChatCutByDamage(current, deps);
  const backAfter = chatHeld && deps.ko !== true ? ' The chat comes back after the fight.' : '';

  try {
    if (typeof current.complete === 'function') {
      current.complete(false);
    } else {
      framework.forceCloseMinigame();
    }
  } catch (err) {
    console.error('Failed to close minigame on player damage:', err);
    // Last resort so the player is never stuck behind the minigame
    try { framework.forceCloseMinigame(); } catch (e) { /* nothing more to do */ }
  }

  try {
    if (typeof notify === 'function') {
      if (phoneClosedLow || phoneClosedFirst) {
        const health = deps.playerHealth ?? (typeof window !== 'undefined' ? window.playerHealth : null);
        const hp = deps.hp ?? health?.getHP?.();
        const maxHP = deps.maxHP ?? health?.getMaxHP?.();
        const left = Number.isFinite(hp) && Number.isFinite(maxHP) ? ` HP ${hp}/${maxHP}.` : '';
        const lead = phoneClosedLow ? "You're badly hurt!" : "You're under attack!";
        // The fight column of a short sideways phone cuts the long line before its advice; the
        // hearts show the HP there
        if (shortSidewaysPhone(deps)) notify(`${lead} Fight or run.${backAfter}`, 'warning', '', 5000, { whole: true, neverWait: true });
        else notify(`${lead}${left} The phone closed so you can fight or run.${backAfter}`, 'warning', '', 5000, { neverWait: true });
      } else {
        // Say what to do next: a lock or panel opened again would only close on the next hit.
        // A knock-out leaves nothing to do, so it keeps the bare notice.
        notify(deps.ko === true ? 'You were attacked!' : `You were attacked! Get clear first.${backAfter}`, 'warning', '', backAfter ? 5000 : 3000, { neverWait: true });
      }
    }
  } catch (err) {
    console.warn('Damage notice failed:', err);
  }
  return true;
}

// The lane layout's own answer (ui/hud-lanes.js `sideways`), so the compact rule is not restated here
function shortSidewaysPhone(deps = {}) {
  const win = deps.win ?? (typeof window !== 'undefined' ? window : null);
  return win?.__hudLanes?.lanes?.sideways === true;
}

// The phone notice stays up this long after the latest hit. One notice at a time:
// each hit replaces the last with the new HP, so under a beating it stays on screen.
// It used to show for 2.5 s at most once every 3 s, so it was missing for about a
// third of a fight and a screenshot could easily miss it (m06 confirmation R3 N-6-2).
export const PHONE_HIT_NOTICE_MS = 4000;
let lastPhoneToast = null;

/**
 * Take down the phone hit notice, if one is showing. Called when the phone closes
 * (Esc to fight, or the knockout closing it) and when the KO screen shows: it said
 * "Close the phone to fight back", which is no longer true then (m06 R4 M1).
 * @returns {boolean} true if a notice was taken down
 */
export function dismissPhoneHitNotice() {
  const el = lastPhoneToast;
  lastPhoneToast = null;
  if (!el) return false;
  try {
    el.classList?.remove?.('show');
    const drop = () => { try { el.parentNode?.removeChild(el); } catch (e) { /* gone */ } };
    if (typeof setTimeout === 'function') setTimeout(drop, 300); else drop();
  } catch (err) { /* already gone */ }
  return true;
}

/** A hit that leaves HP at or below this share of max HP closes the phone (when it is open). */
export const PHONE_CLOSE_HP_FRACTION = 0.3;

function phoneHitIsLow(deps) {
  const health = deps.playerHealth ?? (typeof window !== 'undefined' ? window.playerHealth : null);
  let hp = deps.hp;
  let maxHP = deps.maxHP;
  try {
    if (hp === undefined) hp = health?.getHP?.();
    if (maxHP === undefined) maxHP = health?.getMaxHP?.();
  } catch (err) { return false; }
  if (!Number.isFinite(hp) || !Number.isFinite(maxHP) || maxHP <= 0) return false;
  return hp <= maxHP * PHONE_CLOSE_HP_FRACTION;
}

/** How long the in-frame hit signal lasts (ms). */
export const PHONE_HIT_SIGNAL_MS = 450;

/**
 * The in-frame signal for a hit while the phone is open: the phone frame shakes and a red
 * edge flashes around the screen, on top of the toast. Square 8px red edge, stepped motion
 * (pixel-art UI: no radius, no smooth easing). A hit never stacks the signals: the last
 * flash is replaced. Does nothing without a DOM (tests, node).
 * @returns {boolean} true if a signal was shown
 */
export function signalPhoneHit(minigame, deps = {}) {
  try {
    const host = minigame?.container;
    const doc = deps.document ?? (typeof document !== 'undefined' ? document : null);
    if (!host || !doc || typeof host.appendChild !== 'function') return false;
    host.querySelector?.('.phone-hit-flash')?.remove?.();
    const flash = doc.createElement('div');
    flash.className = 'phone-hit-flash';
    flash.setAttribute?.('aria-hidden', 'true');
    flash.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:10000;box-sizing:border-box;'
      + 'border:8px solid #e0201c;box-shadow:inset 0 0 0 8px rgba(224,32,28,0.45);border-radius:0;';
    host.appendChild(flash);
    const ms = PHONE_HIT_SIGNAL_MS;
    flash.animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: ms, easing: 'steps(6, end)', fill: 'forwards' });
    setTimeout?.(() => { try { flash.remove?.(); } catch (e) { /* gone */ } }, ms + 50);
    const frame = minigame.gameContainer || host.querySelector?.('.minigame-game-container') || null;
    if (frame?.animate) {
      frame.animate([
        { transform: 'translate(0, 0)' }, { transform: 'translate(-8px, 2px)' }, { transform: 'translate(8px, -2px)' },
        { transform: 'translate(-6px, -2px)' }, { transform: 'translate(6px, 2px)' }, { transform: 'translate(0, 0)' }
      ], { duration: ms, easing: 'steps(1, end)' });
    }
    return true;
  } catch (err) {
    return false;
  }
}

/** Touch-first devices have no Esc key (the same test as the punch hint, combat-input.js). */
function escHint(deps) {
  const tm = deps.tutorial ?? (typeof window !== 'undefined' ? window.getTutorialManager?.() : null);
  return (deps.touch ?? tm?.touchFirst === true) ? '' : ' (Esc)';
}

function notifyPhoneHit(notify, deps) {
  notifyHeldHit(notify, deps, `Close the phone${escHint(deps)} to fight back.`);
}

function notifyReaderHit(notify, deps) {
  notifyHeldHit(notify, deps, `Keep going, or step away${escHint(deps)} to fight back.`);
}

function notifyHeldHit(notify, deps, advice) {
  const health = deps.playerHealth ?? (typeof window !== 'undefined' ? window.playerHealth : null);
  const hp = deps.hp ?? health?.getHP?.();
  const maxHP = deps.maxHP ?? health?.getMaxHP?.();
  const left = Number.isFinite(hp) && Number.isFinite(maxHP) ? ` HP ${hp}/${maxHP}.` : '';
  try {
    if (lastPhoneToast?.parentNode) lastPhoneToast.parentNode.removeChild(lastPhoneToast);
  } catch (err) { /* already gone */ }
  lastPhoneToast = null;
  try {
    if (typeof notify === 'function') {
      // Advice for now (attack toasts never wait behind a panel: shown after a talk it is stale)
      const el = notify(`You're being hit!${left} ${advice}`, 'warning', '', PHONE_HIT_NOTICE_MS, { neverWait: true });
      lastPhoneToast = el && typeof el === 'object' ? el : null;
    }
  } catch (err) {
    console.warn('Damage notice failed:', err);
  }
}

/**
 * True while the player is knocked out. MinigameFramework.startMinigame refuses
 * to open anything then (m04 confirmation R2 N1): the KO screen comes up a second
 * after the knockout and movement is only locked then, so a phone opened in that
 * second, or by a delayed reopen (bark click, return from the notepad), sat
 * under the KNOCKED OUT screen. Restart resets HP before it reloads.
 * @param {object} [deps] - overridable for tests
 */
export function playerIsKnockedOut(deps = {}) {
  const health = deps.playerHealth ?? (typeof window !== 'undefined' ? window.playerHealth : null);
  try {
    return !!health?.isKO?.();
  } catch (err) {
    return false;
  }
}

// A hit cutting a scripted phone chat: npc-manager.js holds a reopen. True when one was held.
function holdChatCutByDamage(current, deps) {
  try {
    return (deps.npcManager ?? (typeof window !== 'undefined' ? window.npcManager : null))?.holdChatCutByDamage?.(current) === true;
  } catch (e) { return false; /* the thread stays resumable from the contact by hand */ }
}

/**
 * Close whatever minigame is open when the KO screen shows, whatever it is and
 * however it opened (the knockout hit closes the one open at that moment, but
 * one can open in the second before the screen). Same close path as a hit.
 * @param {object} [deps] - overridable for tests
 * @returns {boolean} true if a minigame was closed
 */
export function closeMinigameForKnockout(deps = {}) {
  dismissPhoneHitNotice();
  const framework = deps.framework ?? (typeof window !== 'undefined' ? window.MinigameFramework : null);
  const current = framework?.currentMinigame;
  if (!current || current._ending) return false;
  holdChatCutByDamage(current, deps);
  try {
    if (typeof current.complete === 'function') current.complete(false);
    else framework.forceCloseMinigame();
  } catch (err) {
    console.error('Failed to close minigame on knockout:', err);
  }
  // complete() can leave it open (an override that waits, or throws): force it
  if (framework.currentMinigame === current && !current._ending) {
    try { framework.forceCloseMinigame(); } catch (e) { /* nothing more to do */ }
  }
  return true;
}

if (typeof window !== 'undefined') {
  window.minigameClosedByDamage = minigameClosedByDamage;
  window.lastPlayerHitAt = lastPlayerHitAt;
  window.lastPlayerHitAtWall = lastPlayerHitAtWall;
  window.playerHitWithin = playerHitWithin;
  window.noteMinigameOpened = noteMinigameOpened;
  window.playerInCombat = playerInCombat;
  window.playerHasChaser = playerHasChaser;
  window.playerInFight = playerInFight;
  window.fightRefusesLock = fightRefusesLock;
  window.playerIsKnockedOut = playerIsKnockedOut;
  window.closeMinigameForKnockout = closeMinigameForKnockout;
  window.dismissPhoneHitNotice = dismissPhoneHitNotice;
}
