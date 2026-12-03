// Cross-room respawn checkpoint (opt-in). After a knock-out and Respawn, a scenario may boot the
// player into another room than startRoom, e.g. beside a finale fight:
//
//   "combat": { "respawnCheckpoint": { "room": "undercroft", "x": 5, "y": 6, "whenGlobal": "finale_started" } }
//
// x and y are tile units, as startPosition. It applies only to a load that follows a KO Respawn
// (the respawn mark, systems/player-health.js) and, when whenGlobal is named, only once that global
// is set. Without the key, or on any other load, the usual startRoom/startPosition spawn applies.
// The room layout is still keyed on startRoom; only the first room built and the spawn change.

import { globalIsSet } from './resume-spawn.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * The checkpoint to boot into, or null for the usual spawn.
 * @param {object} scenario   the bootstrap scenario (combat.respawnCheckpoint, savedGlobalVariables)
 * @param {object} globals    the live globals after the saved ones were merged in
 * @param {boolean} respawned true when this load follows a KO Respawn
 * @returns {{room:string, x:number, y:number} | null}
 */
export function respawnCheckpointFor(scenario, globals, respawned) {
    if (!respawned) return null;
    const spec = scenario?.combat?.respawnCheckpoint;
    if (!isObj(spec) || typeof spec.room !== 'string' || !spec.room || !isNum(spec.x) || !isNum(spec.y)) return null;
    if (!isObj(scenario?.rooms) || !isObj(scenario.rooms[spec.room])) return null;
    if (typeof spec.whenGlobal === 'string' && spec.whenGlobal) {
        const saved = scenario?.savedGlobalVariables;
        const value = isObj(globals) && spec.whenGlobal in globals ? globals[spec.whenGlobal]
            : (isObj(saved) ? saved[spec.whenGlobal] : undefined);
        if (!globalIsSet(value)) return null;
    }
    return { room: spec.room, x: spec.x, y: spec.y };
}
