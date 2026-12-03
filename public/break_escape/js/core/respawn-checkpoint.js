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

/**
 * Whether the title card may skip its "Continue?" click: this load follows a KO Respawn that boots into
 * a combat.respawnCheckpoint (window.loadFollowsRespawn, set by game.js only then) AND the browser has
 * already seen a user gesture on this page, which is what unlocks audio and TTS. Where the browser does
 * not say (no navigator.userActivation) or a gesture has not carried over the reload, the card keeps
 * its click, a lightweight "Continue?", so music and voice still start.
 * @param {object} [win] window, for tests
 * @param {object} [nav] navigator, for tests
 */
export function respawnMayAutoContinue(win = globalThis.window, nav = globalThis.navigator) {
    if (!win || win.loadFollowsRespawn !== true) return false;
    return nav?.userActivation?.hasBeenActive === true;
}
