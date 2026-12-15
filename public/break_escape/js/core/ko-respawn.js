// KO respawn beside the fight (plan: tmp/handover/missions/ko_respawn/PLAN.md).
// Pure helpers that pick the room a knocked-out player wakes in, plus a little sessionStorage and a room trail.
// No imports, so no test harness copy list needs this file. The wiring is in core/game.js and
// ui/game-over-screen.js.

const KO_SPOT_KEY = 'break_escape_ko_respawn';
const MAX_WAKE_ROOMS = 4;
const MAX_WIDER_STEPS = 3;

const own = (obj, key) => !!obj && typeof key === 'string' && Object.hasOwn(obj, key);
const toSet = (list) => (list instanceof Set ? list : new Set(Array.isArray(list) ? list : []));

function connectionIds(room) {
  const out = [];
  const conns = room && typeof room === 'object' ? room.connections : null;
  if (!conns || typeof conns !== 'object') return out;
  for (const value of Object.values(conns)) {
    for (const id of Array.isArray(value) ? value : [value]) {
      if (typeof id === 'string' && id && !out.includes(id)) out.push(id);
    }
  }
  return out;
}

/**
 * Rooms next to roomId: those it names in `connections` (any direction, string or list) in scenario order,
 * then those whose `connections` name it. Only rooms that exist in the scenario.
 * @returns {string[]}
 */
export function neighboursOf(scenarioRooms, roomId) {
  const out = [];
  if (!scenarioRooms || !own(scenarioRooms, roomId)) return out;
  for (const id of connectionIds(scenarioRooms[roomId])) {
    if (id !== roomId && own(scenarioRooms, id) && !out.includes(id)) out.push(id);
  }
  for (const [id, room] of Object.entries(scenarioRooms)) {
    if (id !== roomId && !out.includes(id) && connectionIds(room).includes(roomId)) out.push(id);
  }
  return out;
}

/**
 * The rooms the fight counts as being in, primary first. In a room: that room. In a doorway (currentRoom blank):
 * lastRoom first, then the other room of the doorway pair (doorwayRooms, found by the caller from the nearest door).
 * @returns {string[]}
 */
export function fightRoomsAt({ currentRoom, lastRoom, doorwayRooms } = {}) {
  if (typeof currentRoom === 'string' && currentRoom) return [currentRoom];
  const out = [];
  const add = (id) => { if (typeof id === 'string' && id && !out.includes(id)) out.push(id); };
  add(lastRoom);
  for (const id of Array.isArray(doorwayRooms) ? doorwayRooms : []) add(id);
  return out;
}

/**
 * Rooms where a will-be-hostile NPC is, or will be after a reload: its post room and every room of its patrol route
 * (the reload puts every NPC back at its post, so where its sprite stands mid-fight does not count).
 * Each entry: { id, postRoom, routeRooms, willBeHostile }.
 * @returns {string[]}
 */
export function unsafeRooms(npcs) {
  const out = [];
  const add = (id) => { if (typeof id === 'string' && id && !out.includes(id)) out.push(id); };
  for (const npc of Array.isArray(npcs) ? npcs : []) {
    if (!npc || npc.willBeHostile !== true) continue;
    add(npc.postRoom);
    for (const id of Array.isArray(npc.routeRooms) ? npc.routeRooms : []) add(id);
  }
  return out;
}

/**
 * The ordered wake rooms (up to 4), or { start: true } when the scenario turns the nearby wake off.
 * trail runs oldest to newest. servedRooms and knownRooms are arrays or Sets of room ids.
 * @returns {string[]|{start: true}}
 */
export function wakeCandidates({ scenario, fightRooms, trail, npcs, servedRooms, knownRooms } = {}) {
  if (scenario?.combat?.koRespawn === 'start') return { start: true };
  const rooms = scenario?.rooms;
  const fights = Array.isArray(fightRooms) ? fightRooms.filter((id) => typeof id === 'string' && id) : [];
  if (!rooms || fights.length === 0) return [];
  const served = toSet(servedRooms);
  const known = toSet(knownRooms);
  const unsafe = new Set(unsafeRooms(npcs));
  const trailList = Array.isArray(trail) ? trail.filter((id) => typeof id === 'string') : [];
  const newestFirst = [...trailList].reverse().filter((id, i, arr) => arr.indexOf(id) === i);
  const qualifies = (id) => own(rooms, id) && !fights.includes(id) && served.has(id) && known.has(id) && !unsafe.has(id);

  const neighbours = [];
  for (const f of fights) for (const id of neighboursOf(rooms, f)) if (!neighbours.includes(id)) neighbours.push(id);

  const out = [];
  const take = (id) => { if (out.length < MAX_WAKE_ROOMS && !out.includes(id) && qualifies(id)) out.push(id); };

  // 1 and 2: trail neighbours, newest first (the room the player came from leads)
  for (const id of newestFirst) if (neighbours.includes(id)) take(id);

  // 3: trail rooms within three steps of the primary fight room, nearest first, ties newest on the trail
  const dist = new Map([[fights[0], 0]]);
  let frontier = [fights[0]];
  for (let step = 1; step <= MAX_WIDER_STEPS; step++) {
    const next = [];
    for (const id of frontier) {
      for (const n of neighboursOf(rooms, id)) {
        if (!dist.has(n)) { dist.set(n, step); next.push(n); }
      }
    }
    frontier = next;
  }
  const wider = newestFirst.filter((id) => dist.has(id) && dist.get(id) > 0);
  wider.sort((a, b) => dist.get(a) - dist.get(b)); // Array.sort is stable: equal distances keep newest-first
  for (const id of wider) take(id);

  // 4: neighbours not on the trail, in scenario order of the primary fight room's connections
  for (const id of neighbours) if (!trailList.includes(id)) take(id);
  return out;
}

/**
 * Whether an NPC will be hostile once Respawn's reset has run (npc-hostile.js resetHostilesForRespawn).
 * With a state: hostile and not KO, and then it is kept (keepHostile, read from its behaviour) or startHostile;
 * with no behaviour (hasBehavior false) only the keep list can keep it. With no state yet: startHostile.
 * @returns {boolean}
 */
export function willBeHostileAfterReset({ hasState, isHostile, isKO, startHostile, keepHostile, onKeepList, hasBehavior } = {}) {
  if (!hasState) return startHostile === true;
  if (isHostile !== true || isKO === true) return false;
  if (hasBehavior === false) return onKeepList === true;
  return keepHostile === true || startHostile === true;
}

/**
 * One NPC's entry for wakeCandidates, built the same way for the KO card's preview (afterReset false, the reset has
 * not run) and for capture (afterReset true, it has). Only things that survive Respawn go in: the post room and the
 * patrol route rooms, because the reload puts every NPC back at its post. Where its sprite stands mid-fight is left
 * out on purpose: a keeper that chased the player to the door made the card say "at the start" (its room was unsafe),
 * and by the time Respawn was pressed it had gone home, so capture found a wake room. Same inputs, same answer.
 * @returns {{id: string, willBeHostile: boolean, postRoom: string|undefined, routeRooms: string[]}}
 */
export function npcWakeEntry({ id, afterReset, hasState, isHostile, isKO, startHostile, hasBehavior, onKeepList, keepHostile, postRoom, routeRooms } = {}) {
  const willBeHostile = afterReset
    ? (hasState ? (isHostile === true && isKO !== true) : startHostile === true)
    : willBeHostileAfterReset({ hasState, isHostile, isKO, startHostile, hasBehavior, onKeepList, keepHostile });
  return { id, willBeHostile, postRoom, routeRooms: Array.isArray(routeRooms) ? routeRooms : [] };
}

/**
 * The wake logic behind window.koRespawn, with the live reads passed in so node can test it. `snapshot()` is called at
 * the KO moment (player-health.js, before any knockback, reset or hostility event) and keeps one copy of the inputs;
 * `preview()` (the card, at show()) and `capture()` (the Respawn press) both use that copy, so the card and the boot
 * cannot disagree because the fight moved in between. With no snapshot (a KO path that never took one) each reads the
 * live game: the preview rule before the reset, the capture rule after it. The copy lives in memory only, never in
 * gameState.
 * read(afterReset) returns { scenario, fightRooms, trail, npcs, servedRooms, knownRooms }.
 * onResult(kind, inputs, got, usedSnapshot) is for the console lines.
 * @returns {{snapshot: Function, preview: Function, capture: Function, hasSnapshot: Function}}
 */
export function createKoWake({ read, startOnly, hasCheckpoint, saveSpot, onResult } = {}) {
  let snap = null;
  const copy = (inputs) => ({
    scenario: inputs.scenario,
    fightRooms: [...(inputs.fightRooms || [])],
    trail: [...(inputs.trail || [])],
    npcs: (inputs.npcs || []).map((n) => ({ ...n, routeRooms: [...(n.routeRooms || [])] })),
    servedRooms: [...(inputs.servedRooms || [])],
    knownRooms: [...(inputs.knownRooms || [])]
  });
  const note = (kind, inputs, got, used) => { try { onResult?.(kind, inputs, got, used); } catch (e) { /* logging only */ } };
  return {
    snapshot() {
      try { snap = copy(read(false)); } catch (e) { snap = null; }
      return snap !== null;
    },
    hasSnapshot: () => snap !== null,
    preview() {
      if (startOnly?.()) return false;
      if (hasCheckpoint?.()) return false;
      const inputs = snap || read(false);
      const got = wakeCandidates(inputs);
      note('preview', inputs, got, !!snap);
      return Array.isArray(got) && got.length > 0;
    },
    capture() {
      const used = !!snap;
      const inputs = snap || read(true);
      snap = null; // a later KO takes a new one
      const got = wakeCandidates(inputs);
      const list = Array.isArray(got) ? got : [];
      note('capture', inputs, got, used);
      if (list.length) saveSpot?.({ fightRooms: inputs.fightRooms, rooms: list });
      return list;
    }
  };
}

/**
 * Stored wake rooms that are safe to use: strings that are own keys of both the scenario's rooms and roomPositions
 * (so `constructor`, `toString` and `__proto__` fall out), no duplicates, at most four.
 * @returns {string[]}
 */
export function usableWakeRooms(ids, { scenarioRooms, roomPositions } = {}) {
  const out = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    if (typeof id !== 'string' || out.includes(id)) continue;
    if (!own(scenarioRooms, id) || !own(roomPositions, id)) continue;
    out.push(id);
    if (out.length >= MAX_WAKE_ROOMS) break;
  }
  return out;
}

/**
 * Picks the boot room and fetches it. fetchRoom(id) returns the fetch Response. Order: checkpoint, KO wake rooms,
 * a resumeSpawn room (only when there was no checkpoint), startRoom. A room with no own entry in roomPositions is
 * skipped before any fetch; a refusal or a thrown fetch moves on to the next candidate, except on startRoom, where
 * a throw is rethrown and a refusal comes back as the response for the caller to log.
 * @returns {Promise<{roomId: string, mode: 'checkpoint'|'ko'|'resume'|'start', response: Response, resumeAt: object|null, loadFollowsRespawn: boolean}>}
 */
export async function chooseBootRoom({ checkpoint, koRooms, resumeAt, startRoom, roomPositions, fetchRoom }) {
  const attempt = async (id) => {
    if (!own(roomPositions, id)) return null;
    try {
      const response = await fetchRoom(id);
      return response && response.ok ? response : null;
    } catch (e) {
      return null;
    }
  };

  if (checkpoint?.room) {
    const response = await attempt(checkpoint.room);
    if (response) return { roomId: checkpoint.room, mode: 'checkpoint', response, resumeAt: null, loadFollowsRespawn: true };
  }
  for (const id of Array.isArray(koRooms) ? koRooms : []) {
    const response = await attempt(id);
    if (response) return { roomId: id, mode: 'ko', response, resumeAt: null, loadFollowsRespawn: true };
  }
  if (!checkpoint && resumeAt?.room) {
    const response = await attempt(resumeAt.room);
    if (response) return { roomId: resumeAt.room, mode: 'resume', response, resumeAt, loadFollowsRespawn: false };
  }
  // A room-less resumeSpawn (x,y only) still applies to the start room, as today; a refused room one does not
  const keptResume = resumeAt && !resumeAt.room && !checkpoint ? resumeAt : null;
  const response = await fetchRoom(startRoom);
  return { roomId: startRoom, mode: 'start', response, resumeAt: keptResume, loadFollowsRespawn: false };
}

/**
 * The feet point beside a door, moved insetPx into the room against the door's direction, then clamped into the
 * floor rectangle. door: { x, y, direction } in world px; floor: { left, right, top, bottom }.
 * @returns {{x: number, y: number}}
 */
export function spawnBesideDoor({ door, floor, insetPx }) {
  let { x, y } = door;
  switch (door.direction) {
    case 'north': y += insetPx; break;
    case 'south': y -= insetPx; break;
    case 'east': x -= insetPx; break;
    case 'west': x += insetPx; break;
    default: break;
  }
  return {
    x: Math.min(Math.max(x, floor.left), floor.right),
    y: Math.min(Math.max(y, floor.top), floor.bottom)
  };
}

/** The centre of a floor rectangle (feet point). */
export function floorCentre(floor) {
  return { x: (floor.left + floor.right) / 2, y: (floor.top + floor.bottom) / 2 };
}

/**
 * Where the player (sprite centre, which is what setPosition takes) wakes in a room, and the point to face.
 * The plan works in feet (body centre); feetOffset is { x, y } = feet minus sprite centre, so the sprite
 * sits that far above the feet. With no floor rectangle the room's default spawn (a sprite-centre point,
 * origin + 160, 144) is used as it is, with no second offset. `face` is the door point shifted by the same
 * offset, so facePlayerToward (which compares with the sprite centre) sees feet against door.
 * door: { x, y, direction } in world px or null; snap(feet) may return a nearer walkable feet point or null.
 * @returns {{x: number, y: number, face: {x: number, y: number}|null}}
 */
export function koWakeSpot({ origin, floor, door, insetPx, feetOffset, snap } = {}) {
  const offX = Number.isFinite(feetOffset?.x) ? feetOffset.x : 0;
  const offY = Number.isFinite(feetOffset?.y) ? feetOffset.y : 0;
  let feet;
  if (!floor) feet = { x: origin.x + 160 + offX, y: origin.y + 144 + offY }; // the default spawn is a sprite centre
  else if (door) feet = spawnBesideDoor({ door, floor, insetPx });
  else feet = floorCentre(floor);
  const snapped = typeof snap === 'function' ? snap(feet) : null;
  if (snapped && Number.isFinite(snapped.x) && Number.isFinite(snapped.y)) feet = { x: snapped.x, y: snapped.y };
  return { x: feet.x - offX, y: feet.y - offY, face: door ? { x: door.x - offX, y: door.y - offY } : null };
}

function sessionStore(storage) {
  if (storage) return storage;
  try { return globalThis.sessionStorage || null; } catch (e) { return null; }
}

function currentGameId(gameId) {
  if (gameId !== undefined && gameId !== null) return String(gameId);
  const id = globalThis.window?.breakEscapeConfig?.gameId;
  return id === undefined || id === null ? null : String(id);
}

/** Saves the KO spot { fightRooms, rooms } for this game (same pattern as markRespawn). */
export function saveKoSpot(value, storage = null, gameId = null) {
  const store = sessionStore(storage);
  const id = currentGameId(gameId);
  if (!store || !id || !value) return false;
  try {
    store.setItem(KO_SPOT_KEY, JSON.stringify({ gameId: id, fightRooms: value.fightRooms || [], rooms: value.rooms || [] }));
    return true;
  } catch (e) { return false; }
}

/** Reads and removes the KO spot. Null for bad JSON, another game or no spot; the key is removed every time. */
export function takeKoSpot(storage = null, gameId = null) {
  const store = sessionStore(storage);
  const id = currentGameId(gameId);
  if (!store) return null;
  let raw = null;
  try { raw = store.getItem(KO_SPOT_KEY); store.removeItem(KO_SPOT_KEY); } catch (e) { return null; }
  if (!id || !raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || String(parsed.gameId) !== id) return null;
    return {
      fightRooms: Array.isArray(parsed.fightRooms) ? parsed.fightRooms : [],
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : []
    };
  } catch (e) { return null; }
}

/**
 * The rooms the player has stood in on this page load, newest last (re-entering moves a room to the end).
 * Listens to room_entered on the dispatcher. In memory only.
 */
export function createKoTrail(dispatcher) {
  const rooms = [];
  const push = (roomId) => {
    if (typeof roomId !== 'string' || !roomId) return;
    const i = rooms.indexOf(roomId);
    if (i !== -1) rooms.splice(i, 1);
    rooms.push(roomId);
  };
  dispatcher?.on?.('room_entered', (data) => push(data?.roomId));
  return { trail: () => [...rooms], push };
}
