/**
 * Who is in a room now, for the effects that act on people (cold breath, screen light).
 *
 * A walker's sprite stays in the npcSprites list of the room it was created in while its roomId changes as it
 * crosses rooms, so every loaded room's list is searched and each person is placed by their current room: the
 * behaviour's roomId, else the NPC manager's record, else the room whose list holds them.
 */

/**
 * The sprite that shows the player: the seat sprite while seating.js has window.player hidden, else `p`. The
 * player's position, facing and room are still read from window.player.
 */
export const playerFigure = (p = window.player) => window.seating?.playerFigure?.() || p;

/** Hidden, knocked out, put away with a sleeping room, or removed. */
export function npcHidden(spr) {
    if (!spr || spr.active === false || spr.visible === false || !(spr.alpha > 0.01)) return true;
    if (window.roomDormancy?.isFiltered?.(spr)) return true;
    try { return !!spr.npcId && window.npcHostileSystem?.isNPCKO?.(spr.npcId) === true; } catch (e) { return false; }
}

function roomNow(spr, listRoom) {
    const id = spr?.npcId;
    if (!id) return listRoom;
    return window.npcBehaviorManager?.getBehavior?.(id)?.roomId || window.npcManager?.npcs?.get?.(id)?.roomId || listRoom;
}

/** The NPC sprites in `roomId` now, hidden ones left out, written into `out` (reused). */
export function npcsIn(roomId, out) {
    out.length = 0;
    const rooms = window.rooms;
    for (const listRoom in rooms) {
        const list = rooms[listRoom]?.npcSprites;
        if (!list) continue;
        for (const s of (Array.isArray(list) ? list : Object.values(list))) {
            if (roomNow(s, listRoom) === roomId && !npcHidden(s) && !out.includes(s)) out.push(s);
        }
    }
    return out;
}
