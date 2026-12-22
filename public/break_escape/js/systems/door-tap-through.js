/**
 * DOOR TAP THROUGH
 * ================
 *
 * A tap on a spot in the next room, past a shut door that is not locked, used to walk the player up to
 * the door and stop him there: the doorway is on the path grid (doors.js marks an unlocked door walkable
 * while it is shut) but the door's body is solid, and a far room that has not loaded has no grid cells at
 * all, so the walk ended at the nearest reachable cell, by the door. Getting through took a second tap on
 * the door and a third on the spot (live, eh_lodge vestry to undercroft).
 *
 * shutDoorForTap() finds that door. game.js then treats the tap as a tap on the door (walk to it, open it
 * through doors.js handleDoorInteraction, exactly as a hand tap does, so the server check, noise, door
 * hearing and NPC sight all run as before) with the tapped spot as the onward target (door-walk-in.js).
 *
 * Only a door the tap asks to go through counts:
 * - it is in the player's own room, shut, not locked (`locked === false`, the same test doors.js uses for
 *   its unlocked path) and not a gate (gates keep their own credential rules: never opened this way);
 * - the tap is inside the room on the other side of it (from the scenario layout, so an unloaded room is
 *   found without loading it), beyond the doorway's centre line, and not inside the player's own room
 *   (rooms overlap at the doorway rows: a tap there is a tap on the wall, not a request to go through).
 * A route that merely passes near a door never opens it. Two rooms away is not handled: such a tap walks
 * as before. A locked door is left alone for a ground tap: the walk stops at it as it did, with no new
 * message. With `allowLocked` (a tap on an object or person past it), a locked door is found too, and
 * game.js treats the tap as a tap on that door alone: its lock message or screen, nothing used after.
 * game.js's `fits` keeps that to a door into the target's room with the target in line with it
 * (targetInLineWithDoor); a locked door far along a long shared wall is not picked.
 *
 * Nor is a shut door opened when the tapped room can already be walked to through open ways (opened
 * doors, gates that let him by, built outdoor joins), directly or through other rooms: openWays() and
 * openlyReachable(). Such a tap goes to the old walking code, which takes the open route.
 *
 * No imports, so the node tests load this file on its own.
 */

/** How far beyond the doorway's centre line the tap must be. */
export const FAR_SIDE_PX = 8;

/**
 * The open ways between loaded rooms, as [roomA, roomB] pairs (walked either way).
 * An opened door's sprite stays in the opening room's list with `open` true (doors.js openDoor removes
 * only the far room's twin), so one side's record is enough.
 *
 * @param {object} a
 * @param {object} a.rooms - window.rooms (loaded rooms, each with doorSprites)
 * @param {function(object): boolean} [a.isOpenGate] - this sprite's gate is open and lets the player by
 * @param {function(string): Array<{to:string}>} [a.joinsOf] - the open outdoor joins of a room
 * @param {function(string): boolean} [a.isBuilt] - a room is there to walk into; both ends of a door or join must be
 * @returns {Array<[string,string]>}
 */
export function openWays({ rooms, isOpenGate, joinsOf, isBuilt } = {}) {
    const ways = [];
    for (const [id, room] of Object.entries(rooms || {})) {
        for (const d of room?.doorSprites || []) {
            const pr = d?.doorProperties;
            if (!pr?.roomId || !pr.connectedRoom) continue;
            if (pr.open !== true && !isOpenGate?.(d)) continue;
            // An open door into a dormant or half-built room is no way through yet
            if (isBuilt && !(isBuilt(pr.roomId) && isBuilt(pr.connectedRoom))) continue;
            ways.push([pr.roomId, pr.connectedRoom]);
        }
        if (!isBuilt?.(id)) continue;
        for (const j of joinsOf?.(id) || []) if (j?.to && isBuilt(j.to)) ways.push([id, j.to]);
    }
    return ways;
}

/** Whether room `to` can be reached from room `from` over `ways`, through any number of rooms. */
export function openlyReachable(from, to, ways) {
    if (!from || !to || !Array.isArray(ways)) return false;
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length) {
        const at = queue.shift();
        if (at === to) return true;
        for (const [a, b] of ways) {
            const next = a === at ? b : (b === at ? a : null);
            if (next && !seen.has(next)) { seen.add(next); queue.push(next); }
        }
    }
    return false;
}

function inRect(p, r) {
    return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** Whether `tap` is on the far side of the door's doorway, as seen from the door's own room. */
export function beyondDoorway(door, tap) {
    const pr = door?.doorProperties;
    if (!pr || !tap) return false;
    const x = pr.worldX ?? door.x, y = pr.worldY ?? door.y;
    switch (pr.direction) {
        case 'north': return tap.y < y - FAR_SIDE_PX;
        case 'south': return tap.y > y + FAR_SIDE_PX;
        // A side door's opening is centred 16 px out from its sprite (path-doorways.js canonicalDoorway), or
        // on the sprite itself for a shared column; the sprite's own x is the safe line for both
        case 'east': return tap.x > x + FAR_SIDE_PX;
        case 'west': return tap.x < x - FAR_SIDE_PX;
        default: return false;
    }
}

/** How far along the wall (px, two tiles) a target may sit from a locked door's centre and still be "just past" it. */
export const IN_LINE_PX = 64;

/**
 * Whether `target` sits in line with the door's opening: along the wall (x for a north or south door, y for an
 * east or west one), its sprite bounds (a person's x or y alone, not her empty frame) come within IN_LINE_PX of
 * the door's centre. A tap on a target past a LOCKED door is a tap on that door only when this holds.
 */
export function targetInLineWithDoor(door, target) {
    const pr = door?.doorProperties;
    if (!pr || !target) return false;
    const side = pr.direction === 'east' || pr.direction === 'west';
    const c = side ? (pr.worldY ?? door.y) : (pr.worldX ?? door.x);
    const b = !target._isNPC ? target.getBounds?.() : null;
    const lo = b ? (side ? b.top : b.left) : (side ? target.y : target.x);
    const hi = b ? (side ? b.bottom : b.right) : lo;
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || !Number.isFinite(c)) return false;
    return Math.max(0, lo - c, c - hi) <= IN_LINE_PX;
}

/**
 * The shut, unlocked, ordinary door of the player's room that a tap on a spot in the next room asks to go
 * through, or null.
 *
 * @param {object} a
 * @param {{x:number,y:number}} a.tap - the world point tapped
 * @param {string} a.playerRoom - window.currentPlayerRoom
 * @param {Array<object>} a.doors - door sprites of the player's room (rooms[id].doorSprites)
 * @param {function(string): ?{x:number,y:number,w:number,h:number}} a.roomRect - any room's world rect, loaded or not
 * @param {function(object): boolean} [a.isGate] - door-gates.js knows this doorway as a gate
 * @param {function(): Array<[string,string]>} [a.ways] - openWays(), asked only once a door qualifies
 * @param {boolean} [a.allowLocked] - a locked door (`locked !== false`) counts too; gates never do
 * @param {function(object): boolean} [a.fits] - a further test a door must pass (a tapped target's room and line)
 * @returns {?object}
 */
export function shutDoorForTap({ tap, playerRoom, doors, roomRect, isGate, ways, allowLocked = false, fits } = {}) {
    if (!tap || !Number.isFinite(tap.x) || !Number.isFinite(tap.y) || !playerRoom || !Array.isArray(doors)) return null;
    if (inRect(tap, roomRect?.(playerRoom))) return null;
    let best = null, bestD = Infinity;
    for (const d of doors) {
        const pr = d?.doorProperties;
        if (!pr || d.active === false || d.scene === null) continue;
        if (pr.roomId !== playerRoom || !pr.connectedRoom || pr.connectedRoom === playerRoom) continue;
        if (pr.open === true || (pr.locked !== false && !allowLocked)) continue;
        if (pr.gate || pr.gateKey) continue;
        let gate = false;
        try { gate = !!isGate?.(d); } catch (e) { gate = true; }
        if (gate) continue;
        if (!inRect(tap, roomRect?.(pr.connectedRoom))) continue;
        if (!beyondDoorway(d, tap)) continue;
        if (fits && !fits(d)) continue;
        const dist = Math.hypot(tap.x - (pr.worldX ?? d.x), tap.y - (pr.worldY ?? d.y));
        if (dist < bestD) { bestD = dist; best = d; }
    }
    // Already open another way round: the old walking code takes him there, this door stays shut
    if (best && openlyReachable(playerRoom, best.doorProperties.connectedRoom, ways?.())) return null;
    return best;
}
