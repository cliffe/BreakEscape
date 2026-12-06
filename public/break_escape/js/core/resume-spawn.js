// Where the player spawns after a reload (batch 13, E13 kiosk).
//
// A fresh game puts the player at the scenario's `startPosition` in `startRoom`, and so does a
// reload: the game has no saved player position. An awareness episode played at a kiosk wants a
// reloaded learner back by the kiosk, not at the room's entrance. A scenario opts in with a
// top-level key, in the same tile units as `startPosition`:
//
//   "resumeSpawn": { "x": 6, "y": 3.2, "whenGlobal": "episode_e13_ai_assistant_state" }
//
// It applies only to a resumed game (the server sent saved globals) and, when `whenGlobal` is
// named, only once that global is set (true, a non-zero number, a non-empty string or list, or an
// object with at least one key). The room is `startRoom` unless the entry names one:
//
//   "resumeSpawn": { "room": "lodge_foyer", "x": 2, "y": 6, "whenGlobal": "lodge_inside" }
//
// A reload then builds that room first (game.js boots it the way combat.respawnCheckpoint does:
// a room the server refuses falls back to startRoom and startPosition, and the start room's NPCs
// still register). `resumeSpawn` may also be a list of such entries: the last one whose
// `whenGlobal` holds (no `whenGlobal` always holds) wins. Without the key, or on a fresh
// game, nothing changes: missions m01-m10 never author it.

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Whether a global's value counts as "set" for `whenGlobal`. */
export function globalIsSet(value) {
    if (value === true) return true;
    if (isNum(value)) return value !== 0;
    if (typeof value === 'string') return value.length > 0;
    if (Array.isArray(value)) return value.length > 0;
    if (isObj(value)) return Object.keys(value).length > 0;
    return false;
}

/** A spawn key's entries: a single object is a list of one; a list keeps its objects; else none. */
export function spawnEntries(spec) {
    if (Array.isArray(spec)) return spec.filter(isObj);
    return isObj(spec) ? [spec] : [];
}

/**
 * Whether an entry's `whenGlobal` holds (an entry without one always does). The live globals win;
 * the saved ones answer for a global the live state does not carry yet.
 */
export function whenGlobalHolds(entry, scenario, globals) {
    if (typeof entry?.whenGlobal !== 'string' || !entry.whenGlobal) return true;
    const saved = scenario?.savedGlobalVariables;
    const value = isObj(globals) && entry.whenGlobal in globals ? globals[entry.whenGlobal]
        : (isObj(saved) ? saved[entry.whenGlobal] : undefined);
    return globalIsSet(value);
}

/**
 * The tile position (and optional room) to spawn at after a reload, or null for the usual spawn.
 * An entry naming a room the scenario does not have is skipped, so a typo never boots a blank game.
 * @param {object} scenario  the bootstrap scenario (resumeSpawn, savedGlobalVariables)
 * @param {object} globals   the live globals after the saved ones were merged in
 * @returns {{x:number, y:number, room?:string} | null}
 */
export function resumeSpawnFor(scenario, globals) {
    const entries = spawnEntries(scenario?.resumeSpawn);
    if (!entries.length) return null;
    const saved = scenario?.savedGlobalVariables;
    if (!isObj(saved) || Object.keys(saved).length === 0) return null; // a fresh game
    let pick = null;
    for (const e of entries) {
        if (!isNum(e.x) || !isNum(e.y)) continue;
        if (e.room !== undefined && (typeof e.room !== 'string' || !e.room || !isObj(scenario?.rooms) || !isObj(scenario.rooms[e.room]))) continue;
        if (whenGlobalHolds(e, scenario, globals)) pick = e;
    }
    if (!pick) return null;
    return pick.room !== undefined ? { room: pick.room, x: pick.x, y: pick.y } : { x: pick.x, y: pick.y };
}
