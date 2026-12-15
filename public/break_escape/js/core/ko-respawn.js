// KO respawn boot (plan: tmp/handover/missions/ko_respawn/PLAN.md, follow-up 16 Dec).
// After a KO Respawn the player wakes in the start room, or in combat.respawnCheckpoint when the mission defines one.
// Pure helpers for the boot: which room to load, and which rooms stay on the map. No imports, so no test harness
// copy list needs this file. The wiring is in core/game.js.

const own = (obj, key) => !!obj && typeof key === 'string' && Object.hasOwn(obj, key);

/**
 * Picks the boot room and fetches it. fetchRoom(id) returns the fetch Response. Order: checkpoint, a resumeSpawn
 * room (only when there was no checkpoint), startRoom. A room with no own entry in roomPositions is skipped before
 * any fetch; a refusal or a thrown fetch moves on to the next candidate, except on startRoom, where a throw is
 * rethrown and a refusal comes back as the response for the caller to log.
 * @returns {Promise<{roomId: string, mode: 'checkpoint'|'resume'|'start', response: Response, resumeAt: object|null, loadFollowsRespawn: boolean}>}
 */
export async function chooseBootRoom({ checkpoint, resumeAt, startRoom, roomPositions, fetchRoom }) {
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
 * The rooms to put back in window.discoveredRooms on a respawn boot: the start room and every room the bootstrap
 * marks `locked: false` (the server sets that for each room in the save's unlockedRooms, and the room route adds a
 * room there the first time it is served, so this is the server's list of rooms the player has been to). The boot
 * room is left out, so it is a first visit as it is on any reload. Rooms are not built here: they build lazily as
 * the player walks, as on any load.
 * @returns {string[]}
 */
export function visitedRoomsForBoot(scenarioRooms, startRoom, bootRoom) {
  const out = [];
  const add = (id) => { if (typeof id === 'string' && id && id !== bootRoom && !out.includes(id)) out.push(id); };
  add(startRoom);
  if (scenarioRooms && typeof scenarioRooms === 'object') {
    for (const [id, room] of Object.entries(scenarioRooms)) {
      if (room && typeof room === 'object' && room.locked === false) add(id);
    }
  }
  return out;
}
