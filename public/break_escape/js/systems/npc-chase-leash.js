/**
 * The leash on a hostile NPC's chase (7.1a; m06 D8, m07 U10, m08 E11).
 *
 * By default a hostile NPC follows the player through doors and across the
 * map for as long as the player stays within its aggro distance. One with
 * behavior.hostile.leash: true chases only while the player is
 *   - within `chaseRange` px of the NPC's post (where it stood, or the point of
 *     its patrol, when the chase began), and
 *   - in the room the NPC started the chase in, unless the scenario sets
 *     behavior.hostile.chaseAcrossRooms: true.
 * Past either limit it gives up and goes back to its post: a stationary NPC
 * walks home (npc-behavior.js checkAndHandleHomePush), a patroller resumes
 * its patrol. It chases again if the player comes back inside the leash.
 *
 * Kept free of imports so it can be tested in isolation.
 *
 * @param {object} p
 * @param {{x:number,y:number}} p.playerPos - player's feet
 * @param {string|null} p.playerRoomId - window.currentPlayerRoom
 * @param {{x:number,y:number,roomId?:string}|null} p.anchor - the NPC's post
 * @param {number} p.chaseRange - px from the post
 * @param {boolean} [p.acrossRooms=false] - follow the player through doors
 * @returns {boolean} true if the NPC may keep chasing
 */
export function hostileMayChase({ playerPos, playerRoomId, anchor, chaseRange, acrossRooms = false, roomsJoined = null }) {
  if (!playerPos || !anchor) return true;
  // Two outdoor rooms with an open join are one space: the player is not "in another room" (roomsJoined(a, b))
  if (!acrossRooms && anchor.roomId && playerRoomId && playerRoomId !== anchor.roomId
      && !(typeof roomsJoined === 'function' && roomsJoined(playerRoomId, anchor.roomId))) {
    return false;
  }
  if (typeof chaseRange === 'number' && chaseRange > 0) {
    const dx = playerPos.x - anchor.x;
    const dy = playerPos.y - anchor.y;
    if (dx * dx + dy * dy > chaseRange * chaseRange) return false;
  }
  return true;
}

/** Wall rows at the top of every room sheet; they lie over the last floor rows of a room to the north. */
const WALL_INSET_PX = 64;

/**
 * The room whose floor a pair of feet is on, worked out as the player's is (core/rooms.js updatePlayerRoom), so a
 * post's room can be compared with window.currentPlayerRoom. An NPC's own roomId cannot: in the rows two stacked
 * rooms share it names whichever room loaded first.
 * @param {Iterable<[string, {worldX:number,worldY:number,mapWidth:number,mapHeight:number}]>|null} roomBounds
 * @param {number} x - px, body centre
 * @param {number} feetY - px, body bottom
 * @param {((id:string, x:number, y:number) => boolean)|null} [owns] - window.roomOwnsPoint (shared wall columns)
 * @returns {string|null} null in a doorway, or with no loaded room there
 */
export function floorRoomAt(roomBounds, x, feetY, owns = null) {
  if (!roomBounds || !Number.isFinite(x) || !Number.isFinite(feetY)) return null;
  for (const [id, b] of roomBounds) {
    if (x < b.worldX || x > b.worldX + b.mapWidth * 32) continue;
    if (feetY < b.worldY + WALL_INSET_PX || feetY > b.worldY + b.mapHeight * 32) continue;
    if (typeof owns !== 'function' || owns(id, x, feetY)) return id;
  }
  return null;
}

/** A patroller that has not chased for this long takes a fresh post when the next chase starts. */
export const ANCHOR_REFRESH_AFTER_MS = 1500;

/**
 * True when a leashed patroller's post is stale and should be re-taken at the NPC's current
 * spot. The post is set when the NPC first comes inside aggro distance, but a patroller keeps
 * walking: after it gave up (or while it walks past), the old post sat in another room or far
 * behind it, so every later chase was refused until 8 s outside aggro distance. A stationary
 * NPC (or one walking home) keeps its home as the post. A chase that is under way refreshes
 * its own timestamp every frame, so the post holds for the whole fight.
 * @param {object} p
 * @param {boolean} p.patrolling - patrol enabled and not walking home
 * @param {boolean} p.hasAnchor
 * @param {number} p.lastChaseAt - ms timestamp of the last chase frame
 * @param {number} p.now - ms
 * @returns {boolean}
 */
export function shouldRefreshChaseAnchor({ patrolling, hasAnchor, lastChaseAt, now, afterMs = ANCHOR_REFRESH_AFTER_MS }) {
  return !!(patrolling && hasAnchor && (now - lastChaseAt) > afterMs);
}

/**
 * The chase post for a single-room patroller: the patrol waypoint nearest to where it stands, so
 * the leash is measured from the route and a player cannot lure it step by step away from it
 * (each give-up plus re-anchor on its own spot would let the post walk). Null when there is no
 * usable waypoint (random or bounds patrol, multi-room route): the caller uses the NPC's spot.
 * @param {Array<{worldX:number,worldY:number}>|null} waypoints
 * @param {{x:number,y:number}} pos - the NPC's body position
 * @returns {{x:number,y:number}|null}
 */
export function nearestPatrolPost(waypoints, pos) {
  if (!Array.isArray(waypoints) || !pos) return null;
  let best = null;
  let bestD = Infinity;
  for (const w of waypoints) {
    if (!Number.isFinite(w?.worldX) || !Number.isFinite(w?.worldY)) continue;
    const d = Math.hypot(w.worldX - pos.x, w.worldY - pos.y);
    if (d < bestD) { bestD = d; best = { x: w.worldX, y: w.worldY }; }
  }
  return best;
}

/**
 * The scenario's chase range for an NPC: behavior.hostile.chaseRange when it is
 * a positive number, otherwise the combat-config.js default.
 */
export function resolveChaseRange(configured, fallback) {
  return (typeof configured === 'number' && configured > 0) ? configured : fallback;
}

/**
 * How far past its attack range a chasing NPC steps straight at the player
 * instead of following a path (m04 confirmation N2, 2026-10-17).
 */
export const CLOSE_IN_MARGIN = 48;

/**
 * True when a chasing NPC is just out of reach and should walk straight at the
 * player. A knockback that left the player 33 px from Cipher (range 32) used to
 * end his attacks: at that distance the NPC's and the player's grid cells are
 * the same or next to each other, the path came back empty or as a waypoint he
 * was already on, and he stood still until the player walked back in.
 * Only with a clear line, so it never walks into a wall or desk.
 * @param {object} p
 * @param {number} p.distance - px, NPC body centre to player
 * @param {number} p.attackRange - px
 * @param {boolean} p.lineOfSight - nothing solid between them
 * @returns {boolean}
 */
export function shouldCloseInDirectly({ distance, attackRange, lineOfSight }) {
  if (!lineOfSight || !Number.isFinite(distance) || !Number.isFinite(attackRange)) return false;
  return distance > attackRange && distance <= attackRange + CLOSE_IN_MARGIN;
}

/**
 * Opt-in calm-down after the leash gave up (behavior.hostile.calmAfterLeashMs, with leash: true).
 * Tracks how long the player has been outside the leash and says when the NPC should turn calm. The
 * clock runs on wall time and is checked first, so an NPC whose room was not ticking while the
 * player was away still calms when the player walks back in. Any frame the player is inside the
 * leash (and the time is not yet up) resets it, so a player who keeps coming back keeps the fight.
 * A punch that lands on the NPC restarts the wait too, so a player hitting from just outside the leash
 * is never calmed mid-beating: the NPC calms calmAfterMs after the later of going out and the last hit.
 * @param {object} p
 * @param {number|null} p.outSince - ms the player went outside the leash, or null
 * @param {boolean} p.mayChase - hostileMayChase for this frame
 * @param {number} p.now - ms
 * @param {number} p.calmAfterMs - the option; 0 or less turns the rule off
 * @param {number|null} [p.lastHitAt] - ms the player last landed a punch on this NPC, or null
 * @returns {{outSince: number|null, calm: boolean}}
 */
export function stepLeashCalm({ outSince, mayChase, now, calmAfterMs, lastHitAt = null }) {
  if (!(calmAfterMs > 0)) return { outSince: null, calm: false };
  const since = outSince != null && lastHitAt != null ? Math.max(outSince, lastHitAt) : outSince;
  if (since != null && now - since >= calmAfterMs) return { outSince: null, calm: true };
  if (mayChase) return { outSince: null, calm: false };
  return { outSince: outSince ?? now, calm: false };
}

// Boss wake latch (EH1 bossreach decisions 4 to 6). Every Respawn reloads the page, and a boss on the new page is
// asleep at his post again: he chased only once the player came inside hostile.aggroDistance, so a player back in
// his room stood out of reach punching air. Once a boss has woken in this game, his home room remembers it (per tab,
// sessionStorage, keyed by game id and room id, not NPC id: the lodge swaps Dagon's id by stage), and in that room
// he chases from chaseRange instead. A boss who has not woken keeps aggroDistance, so the first meeting is unchanged.
// Only what an EARLIER page left counts (wokeAtPageLoad): on the page where he wakes, stepping back past
// aggroDistance still ends the chase. Restart removes the list (clearBossWake).
// No storage (blocked, missing, full) is today's behaviour. Nothing else changes: no speed, damage or range numbers.
export const BOSS_WAKE_KEY = 'break_escape_boss_woke_rooms';

function readWakeRooms(store, gameId, key = BOSS_WAKE_KEY) {
    if (!store || gameId === undefined || gameId === null) return [];
    try {
        const parsed = JSON.parse(store.getItem(key));
        if (parsed && String(parsed.gameId) === String(gameId) && Array.isArray(parsed.rooms)) {
            return parsed.rooms.filter((r) => typeof r === 'string');
        }
    } catch (e) { /* no list */ }
    return [];
}

/** Has a boss woken in this room in this game? A list for another game is ignored (never inherited). */
export function bossWokeInRoom(store, gameId, roomId) {
    if (!roomId) return false;
    return readWakeRooms(store, gameId).includes(roomId);
}

// The list as this page first saw it, before this page wrote to it
let pageLoad = null;   // { store, gameId, rooms }

function pageLoadRooms(store, gameId) {
    if (!pageLoad || pageLoad.store !== store || pageLoad.gameId !== String(gameId)) {
        pageLoad = { store, gameId: String(gameId), rooms: readWakeRooms(store, gameId) };
    }
    return pageLoad.rooms;
}

/** Had a boss woken in this room, in this game, before this page loaded? Read once; this page's own wakes never show. */
export function wokeAtPageLoad(store, gameId, roomId) {
    if (!store || !roomId || gameId === undefined || gameId === null) return false;
    return pageLoadRooms(store, gameId).includes(roomId);
}

/** Forgets the list (Restart keeps the game id and the tab, so the run that follows must not inherit it). */
export function clearBossWake(store) {
    try { (store ?? globalThis.sessionStorage)?.removeItem(BOSS_WAKE_KEY); } catch (e) { /* blocked */ }
    try { (store ?? globalThis.sessionStorage)?.removeItem(BOSS_LOST_KEY); } catch (e) { /* blocked */ }
    try { (store ?? globalThis.sessionStorage)?.removeItem(FIGHT_TIP_SHOWN_KEY); } catch (e) { /* blocked */ }
}

/** Notes that a boss woke in this room in this game. A list for another game is replaced. Returns true if stored. */
export function latchBossWake(store, gameId, roomId) {
    if (!store || !roomId || gameId === undefined || gameId === null) return false;
    pageLoadRooms(store, gameId);   // taken before the first write
    const rooms = readWakeRooms(store, gameId);
    if (rooms.includes(roomId)) return true;
    rooms.push(roomId);
    try { store.setItem(BOSS_WAKE_KEY, JSON.stringify({ gameId: String(gameId), rooms })); return true; } catch (e) { return false; }
}

/**
 * The squared distance at which a hostile starts its chase. A boss that an earlier page left woken (latched for its
 * home room, or below its starting HP when this page loaded) chases from chaseRange while the player is in its home room;
 * every other case keeps aggroDistance. chaseRange never shrinks the range (a boss with a wide aggroDistance keeps it).
 */
export function wakeAggroDistanceSq({ aggroDistanceSq, chaseRange, boss, woke, playerInHome }) {
    if (!boss || !woke || !playerInHome || !(chaseRange > 0)) return aggroDistanceSq;
    return Math.max(aggroDistanceSq, chaseRange * chaseRange);
}

/** Starting HP from the hostile state, as ui/boss-bar.js reads it: startHP when set, else maxHP. */
export function hurtBelowStart(state) {
    if (!state || typeof state.currentHP !== 'number') return false;
    const start = state.startHP > 0 ? state.startHP : state.maxHP;
    return typeof start === 'number' && state.currentHP < start;
}

// Room tether (owner playtest 29 Dec point 31): behavior.hostile.roomTether.
//   "stay"   - the NPC never leaves its home room. While the player is outside that room it takes no damage from
//              the player, and while its fight is on the player's out-of-combat regen is held, so stepping out
//              gains nothing (no free healing, no free hits from the doorway). Inside the room nothing changes.
//   "follow" - once it has chased, it keeps chasing through doors whatever its leash, chaseRange or aggroDistance
//              say, until the player is knocked out or its own fight ends (calm, KO, ending stood down).
// Absent: today's behaviour.
export const ROOM_TETHERS = ['follow', 'stay'];

/** The authored roomTether, or undefined for anything else. */
export function parseRoomTether(value) {
    return ROOM_TETHERS.includes(value) ? value : undefined;
}

/** A "follow" NPC that has chased this page keeps the chase: hostile, the player up, and no stand-down. */
export function followKeepsChase({ tether, engaged, isHostile, playerKO }) {
    return tether === 'follow' && !!engaged && !!isHostile && !playerKO;
}

/**
 * True when a "stay" NPC's player is outside its home room (two outdoor rooms with an open join count as one).
 * No home room or no player room: false (nothing to hold).
 */
export function playerOutsideTether({ tether, homeRoomId, playerRoomId, roomsJoined = null }) {
    if (tether !== 'stay' || !homeRoomId || !playerRoomId || playerRoomId === homeRoomId) return false;
    if (typeof roomsJoined === 'function') {
        try { if (roomsJoined(playerRoomId, homeRoomId)) return false; } catch (e) { /* no join info */ }
    }
    return true;
}

// Fight tip (point 30): behavior.hostile.fightTip, a short line on how to win this fight, shown as an on-screen
// tip when the NPC's chase first starts, once per game. With hint layers on (Easy and Normal) that is the first
// meeting; with them off (Tough) only once the player has lost to that fight. Both lists are remembered per tab
// like the wake latch, keyed by game id and the tip's text (a boss whose NPC id changes by stage keeps one tip),
// and cleared by Restart, so they survive the Respawn reload.
export const FIGHT_TIP_MAX = 160;
export const BOSS_LOST_KEY = 'break_escape_boss_lost_rooms';
export const FIGHT_TIP_SHOWN_KEY = 'break_escape_fight_tips_shown';
// How long the tip must have been up before it counts as seen
export const FIGHT_TIP_SEEN_MS = 2000;
// How long after a "stay" boss last chased the fight still counts as live (regen held, a KO counts as a loss)
export const FIGHT_LIVE_MS = 20000;
// A "follow" NPC with no path to the player tries again after these waits (the last one repeats)
export const FOLLOW_RETRY_MS = [1000, 2000, 4000];

// How long after a Respawn a leashed boss and its helpers leave the player be, and the mark the KO screen's
// Respawn leaves for the next load (player-health.js markRespawn writes the same key)
export const RESPAWN_GRACE_MS = 3000;
export const RESPAWN_GRACE_KEY = 'break_escape_respawn_grace';

/** True once if this load follows a respawn of this game. */
export function takeRespawnGrace(store, gameId) {
    if (!store || gameId === undefined || gameId === null) return false;
    try {
        const marked = store.getItem(RESPAWN_GRACE_KEY);
        if (marked === null || marked === undefined) return false;
        store.removeItem(RESPAWN_GRACE_KEY);
        return marked === String(gameId);
    } catch (e) { return false; }
}

/** The authored tip, trimmed, or undefined when it is not a non-empty string. Longer than FIGHT_TIP_MAX is cut. */
export function parseFightTip(value) {
    if (typeof value !== 'string') return undefined;
    const t = value.trim();
    if (!t) return undefined;
    return t.length > FIGHT_TIP_MAX ? t.slice(0, FIGHT_TIP_MAX).trimEnd() : t;
}

/** Show the tip now? hintLayers is window.beHintLayers (false on Tough); lost is the lost-attempt latch. */
export function shouldShowFightTip({ tip, hintLayers, lost, alreadyShown }) {
    if (!tip || alreadyShown) return false;
    return hintLayers !== false || !!lost;
}

/** Has the player lost this fight (its tip's text) in this game (this tab)? */
export function bossLostFight(store, gameId, fight) {
    if (!fight) return false;
    return readWakeRooms(store, gameId, BOSS_LOST_KEY).includes(fight);
}

/** Has this tip been shown in this game (this tab)? */
export function fightTipShown(store, gameId, tip) {
    if (!tip) return false;
    return readWakeRooms(store, gameId, FIGHT_TIP_SHOWN_KEY).includes(tip);
}

function noteInList(key, store, gameId, entry) {
    if (!store || !entry || gameId === undefined || gameId === null) return false;
    const list = readWakeRooms(store, gameId, key);
    if (list.includes(entry)) return true;
    list.push(entry);
    try { store.setItem(key, JSON.stringify({ gameId: String(gameId), rooms: list })); return true; } catch (e) { return false; }
}

/** Notes that the player lost this fight in this game. A list for another game is replaced. */
export function latchBossLost(store, gameId, fight) {
    return noteInList(BOSS_LOST_KEY, store, gameId, fight);
}

/** Notes that this tip has been shown in this game. */
export function latchFightTipShown(store, gameId, tip) {
    return noteInList(FIGHT_TIP_SHOWN_KEY, store, gameId, tip);
}

/**
 * Where a "follow" NPC with no path to the player waits: on the floor just inside its own room, in front of the
 * doorway that leads to the player's room (or, with none, the doorway nearest the player). doors are
 * door-gaps.js entries ({ to, direction, x, y }, the direction being the wall the door sits in). Null with no doors.
 */
export function doorWaitPoint(doors, playerRoomId, playerPos, inset = 40, walkTo = null) {
    if (!Array.isArray(doors) || !doors.length) return null;
    const valid = doors.filter(d => Number.isFinite(d?.x) && Number.isFinite(d?.y));
    if (!valid.length) return null;
    const spotBy = (d) => {
        const step = { north: [0, inset], south: [0, -inset], east: [-inset, 0], west: [inset, 0] }[d.direction] || [0, 0];
        return { x: d.x + step[0], y: d.y + step[1], to: d.to };
    };
    let door = valid.find(d => playerRoomId && d.to === playerRoomId);
    if (!door && valid.length > 1 && typeof walkTo === 'function') {
        // Shortest walk among the doors a path is known for
        let best = Infinity;
        for (const d of valid) {
            const length = walkTo(spotBy(d));
            if (Number.isFinite(length) && length < best) { best = length; door = d; }
        }
    }
    if (!door) {
        const px = playerPos?.x ?? 0, py = playerPos?.y ?? 0;
        door = valid.reduce((a, b) => (Math.hypot(b.x - px, b.y - py) < Math.hypot(a.x - px, a.y - py) ? b : a));
    }
    return spotBy(door);
}
