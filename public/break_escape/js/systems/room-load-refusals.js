/**
 * Speculative room loads and the server's 403.
 *
 * The server serves a room only once it is open to the player (start room, unlocked, a
 * world room, a route room). A load nobody asked for out loud (an NPC walking in from a room, a
 * route pre-load) can therefore be refused, and that is the server doing its job, not an error:
 * "not yet". This module holds what the client needs to treat it so:
 *
 *  - isKnownLocked: the client already knows the room is shut (the scenario says locked and no
 *    door to it has been opened), so the request is not sent at all.
 *  - the refusal memo: a 403 for a speculative load is remembered, and the same room is not
 *    requested again until it is unlocked (clear) or REFUSAL_TTL_MS passes (the server can open a
 *    room to an NPC route without telling the client).
 *
 * A load the player is making (a door the player opened, after the server's handshake) never uses this:
 * a 403 there is a real failure and is reported as one (core/rooms.js loadRoomOnce).
 * Pure: state is passed in.
 */

export const REFUSAL_TTL_MS = 60000;

/** The doors of every loaded room that lead to `roomId`. */
function doorsTo(roomId, rooms) {
    const out = [];
    for (const r of Object.values(rooms || {})) {
        for (const d of (r && r.doorSprites) || []) {
            if (d?.doorProperties?.connectedRoom === roomId) out.push(d.doorProperties);
        }
    }
    return out;
}

/**
 * True when the client already knows `roomId` is locked to the player. Conservative: any sign it
 * is open (a door to it with locked === false, no `locked` in the scenario) returns false and the
 * request goes ahead, for the server to decide. The scenario's `locked` flag is cleared by the
 * bootstrap (earned rooms) and by the unlock paths, so it is the client's record of opened rooms.
 */
export function isKnownLocked(roomId, { scenario, rooms } = {}) {
    if (!roomId) return false;
    if (scenario?.rooms?.[roomId]?.locked !== true) return false;
    return !doorsTo(roomId, rooms).some(p => p.locked === false);
}

/** A memo of rooms the server has refused a speculative load for. */
export function createRefusalMemo(now = () => Date.now(), ttlMs = REFUSAL_TTL_MS) {
    const refused = new Map();
    const generations = new Map();
    return {
        /** How many times the room has been unlocked (cleared). Read before a request starts. */
        generation(roomId) { return generations.get(roomId) || 0; },
        /**
         * Remember a refusal; returns true the first time (so the caller can log once). Pass the
         * generation read before the request: if the room was unlocked meanwhile the refusal is
         * stale and is not recorded (returns false).
         */
        note(roomId, generation) {
            if (generation !== undefined && generation !== this.generation(roomId)) return false;
            const fresh = !this.has(roomId);
            refused.set(roomId, now());
            return fresh;
        },
        has(roomId) {
            const at = refused.get(roomId);
            if (at === undefined) return false;
            if (now() - at >= ttlMs) { refused.delete(roomId); return false; }
            return true;
        },
        /** The room was unlocked: ask again next time. */
        clear(roomId) { refused.delete(roomId); generations.set(roomId, this.generation(roomId) + 1); },
        get size() { return refused.size; }
    };
}
