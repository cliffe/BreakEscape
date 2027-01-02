/**
 * Outdoor rooms: open sides, open joins, void guards, backdrops (pure geometry).
 *
 * A room opts in with an `outdoor` block in the scenario. Without it (or with an empty
 * openSides) nothing in this file changes anything: every caller starts with
 * `if (!open.size) return`, so existing rooms are built exactly as before.
 *
 *   "lodge_quay": {
 *     "type": "room_lodge_quay",
 *     "connections": { "north": "lodge_porch", "east": "lodge_boathouse" },
 *     "outdoor": {
 *       "openSides": ["south", "east"],   // any of north, south, east, west
 *       "backdrop": "lodge_sky_strip"      // optional texture key; needs north open and no north connection
 *     }
 *   }
 *
 * `joinFeatherPx` (lighting blend width at joins) is accepted and stored but not used yet:
 * lighting.js is not changed by this slice.
 *
 * What an open side does
 *   - Its wall tiles are removed (isOpenSideWallTile), so the wall art, the wall collision boxes
 *     and the sight/interaction blockers that read the same tiles all go with them. A corner tile
 *     goes only when every side it belongs to is open, so a closed side keeps its full length.
 *   - Void guards (voidGuardRects) stand on the lines the wall boxes use today, so the player,
 *     NPCs and pushables stop where a wall would stop them. Scenery (water, rail, cliff) is art
 *     plus a collision rectangle placed by the room template inside that line.
 *   - A connection on an open side is an OPEN JOIN when the neighbour also opens the facing side,
 *     both rooms are on a single (non-array) connection to each other and the neighbour is not
 *     locked. The join has no door sprite and no wall cut: the guard leaves the shared span free.
 *     Until the neighbour is loaded the span is closed by a join guard (joinGuardRect), so the
 *     player never meets an unloaded room. Rooms.js removes the join guard once the neighbour exists.
 *   - A backdrop (backdropRect) covers the top two rows of a room whose north side is open and
 *     has no north connection. The guard on the foot of row 1 keeps the player off it.
 *
 * Rects are { x, y, w, h } in world pixels (top-left origin). A room rect is the map rect:
 * { x: position.x, y: position.y, w: widthTiles * 32, h: heightTiles * 32 }.
 *
 * Load-ahead (scenario `outdoorLoadAhead: true`, off otherwise): the player's room loads its open
 * joins as always, and each of those neighbours then loads its own open joins, one step beyond the
 * direct neighbours and no further. At most LOAD_AHEAD_CAP ahead loads are in progress at once; the
 * rest wait. The ahead room is built and drawn like any neighbour, not visited, and its people's
 * timed messages and conversations wait until it is next to the player.
 *
 * No imports, so node tests load this file on its own.
 */

export const TILE = 32;
export const BACK_WALL_ROWS = 2;
export const GUARD_THICKNESS = 8;
export const SIDES = ['north', 'south', 'east', 'west'];
export const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };

/** The set of open sides of a scenario room. Empty for no config, bad values or duplicates. */
export function openSidesOf(roomData) {
    const out = new Set();
    const list = roomData && roomData.outdoor && roomData.outdoor.openSides;
    if (!Array.isArray(list)) return out;
    for (const s of list) {
        if (typeof s === 'string' && SIDES.includes(s)) out.add(s);
    }
    return out;
}

/** The room's backdrop texture key, or null. Valid only on an open north side with no north connection. */
export function backdropOf(roomData) {
    const key = roomData && roomData.outdoor && roomData.outdoor.backdrop;
    if (typeof key !== 'string' || !key) return null;
    if (!openSidesOf(roomData).has('north')) return null;
    if (roomData.connections && roomData.connections.north) return null;
    return key;
}

/**
 * Is the wall tile at (tx, ty) removed by the open sides? North band is rows 0-1, south is the
 * last row, west is column 0, east is the last column. A tile on two sides needs both open.
 */
export function isOpenSideWallTile(tx, ty, cols, rows, open) {
    if (!open || !open.size) return false;
    const sides = [];
    if (ty < BACK_WALL_ROWS) sides.push('north');
    if (ty === rows - 1) sides.push('south');
    if (tx === 0) sides.push('west');
    if (tx === cols - 1) sides.push('east');
    if (!sides.length) return false;
    return sides.every(s => open.has(s));
}

/**
 * Remove the wall tiles of the open sides from a tilemap layer (getTilesWithin + removeTileAt).
 * Returns how many were removed; 0, with the layer untouched, when no side is open.
 */
export function removeOpenSideTiles(layer, cols, rows, open) {
    if (!open || !open.size || !layer) return 0;
    let removed = 0;
    layer.getTilesWithin(0, 0, cols, rows, { isNotEmpty: true }).forEach(tile => {
        if (isOpenSideWallTile(tile.x, tile.y, cols, rows, open)) {
            layer.removeTileAt(tile.x, tile.y);
            removed++;
        }
    });
    return removed;
}

/**
 * The overlap of room A's edge on `side` with the facing edge of room B, as { from, to } along
 * the shared axis (x for north/south, y for east/west), or null when they do not overlap.
 */
export function sharedSpan(rectA, rectB, side) {
    const horizontal = side === 'north' || side === 'south';
    const a0 = horizontal ? rectA.x : rectA.y;
    const a1 = a0 + (horizontal ? rectA.w : rectA.h);
    const b0 = horizontal ? rectB.x : rectB.y;
    const b1 = b0 + (horizontal ? rectB.w : rectB.h);
    const from = Math.max(a0, b0);
    const to = Math.min(a1, b1);
    return to > from ? { from, to } : null;
}

/**
 * The neighbour id when `side` of `roomId` is an open join, else null: both rooms open the facing
 * side, each holds the other as its single connection on that side, and the neighbour is not locked.
 */
export function openJoinPair(scenarioRooms, roomId, side) {
    const room = scenarioRooms && scenarioRooms[roomId];
    if (!room || !openSidesOf(room).has(side) || !room.connections) return null;
    const to = room.connections[side];
    if (typeof to !== 'string' || !to) return null; // one connection per open side in v1
    // A locked room never joins: its door must stay a door (the server refuses `unlocked` for it), and a
    // lock that an open join would hide could not be picked up on reload (the bootstrap sends locked:false).
    if (room.locked) return null;
    const other = scenarioRooms[to];
    if (!other || other.locked) return null;
    if (!openSidesOf(other).has(OPPOSITE[side])) return null;
    if (!other.connections || other.connections[OPPOSITE[side]] !== roomId) return null;
    return to;
}

/**
 * The open joins of room `roomId`: [{ side, to, span }]. `scenarioRooms` is gameScenario.rooms,
 * `rectOf(id)` returns the map rect of any room (loaded or not) or null.
 */
export function openJoins(scenarioRooms, roomId, rectOf) {
    const out = [];
    const room = scenarioRooms && scenarioRooms[roomId];
    for (const side of openSidesOf(room)) {
        const to = openJoinPair(scenarioRooms, roomId, side);
        if (!to) continue;
        const a = rectOf(roomId), b = rectOf(to);
        if (!a || !b) continue;
        const span = sharedSpan(a, b, side);
        if (span) out.push({ side, to, span });
    }
    return out;
}

/** The guard line of one side of a room rect (the lines collision.js puts wall boxes on). */
function guardLine(rect, side) {
    const t = GUARD_THICKNESS;
    switch (side) {
        case 'north': return { x: rect.x, y: rect.y + (BACK_WALL_ROWS * TILE - t), w: rect.w, h: t };
        case 'south': return { x: rect.x, y: rect.y + rect.h - t, w: rect.w, h: t };
        case 'west': return { x: rect.x + (TILE - t), y: rect.y, w: t, h: rect.h };
        case 'east': return { x: rect.x + rect.w - TILE, y: rect.y, w: t, h: rect.h };
        default: return null;
    }
}

function cut(line, side, spans) {
    const horizontal = side === 'north' || side === 'south';
    const start = horizontal ? line.x : line.y;
    const end = start + (horizontal ? line.w : line.h);
    const sorted = spans.filter(Boolean).slice().sort((p, q) => p.from - q.from);
    const pieces = [];
    let cursor = start;
    for (const s of sorted) {
        const from = Math.max(s.from, start);
        const to = Math.min(s.to, end);
        if (to <= from) continue;
        if (from > cursor) pieces.push([cursor, from]);
        cursor = Math.max(cursor, to);
    }
    if (cursor < end) pieces.push([cursor, end]);
    return pieces.map(([p0, p1]) => (horizontal
        ? { side, x: p0, y: line.y, w: p1 - p0, h: line.h }
        : { side, x: line.x, y: p0, w: line.w, h: p1 - p0 }));
}

/** Half the width of the gap a door position leaves in a guard line (the door tile is 32 px). */
export const DOOR_GAP_HALF = 16;

/**
 * Gap spans for ordinary doors on open sides. `doorPositions` is calculateDoorPositionsForRoom()
 * output ({ direction, x, y }); each door leaves a one-tile gap so the door can be reached and used
 * (its own sprite body then decides whether it is shut). Returns [{ side, from, to }].
 */
export function doorGapSpans(doorPositions) {
    const out = [];
    for (const d of doorPositions || []) {
        if (!d || !SIDES.includes(d.direction)) continue;
        const c = (d.direction === 'north' || d.direction === 'south') ? d.x : d.y;
        if (Number.isFinite(c)) out.push({ side: d.direction, from: c - DOOR_GAP_HALF, to: c + DOOR_GAP_HALF });
    }
    return out;
}

/**
 * Void guards: for each open side, the side's guard line minus the shared spans of its open
 * joins and the gaps of its ordinary doors. `joins` is the openJoins() list, `gaps` the
 * doorGapSpans() list. Each rect carries its `side`.
 */
export function voidGuardRects(rect, open, joins, gaps) {
    const out = [];
    if (!open || !open.size) return out;
    for (const side of SIDES) {
        if (!open.has(side)) continue;
        const spans = [...(joins || []).filter(j => j.side === side).map(j => j.span),
            ...(gaps || []).filter(g => g.side === side)];
        out.push(...cut(guardLine(rect, side), side, spans));
    }
    return out;
}

/** The temporary gate over an open join's shared span, on the same line as the side's guard. */
export function joinGuardRect(rect, join) {
    const line = guardLine(rect, join.side);
    if (!line) return null;
    const horizontal = join.side === 'north' || join.side === 'south';
    return horizontal
        ? { side: join.side, x: join.span.from, y: line.y, w: join.span.to - join.span.from, h: line.h }
        : { side: join.side, x: line.x, y: join.span.from, w: line.w, h: join.span.to - join.span.from };
}

/** The backdrop image rect: the top two rows of the room. */
export function backdropRect(rect) {
    return { x: rect.x, y: rect.y, w: rect.w, h: BACK_WALL_ROWS * TILE };
}

/**
 * The side of room `a` that is an open join with room `b`, or null. For sound and needs: an open join
 * is an open doorway in both directions.
 */
export function joinSideBetween(scenarioRooms, a, b) {
    for (const side of openSidesOf(scenarioRooms && scenarioRooms[a])) {
        if (openJoinPair(scenarioRooms, a, side) === b) return side;
    }
    return null;
}

/**
 * The rect a reach line must cross to count as passing through an open join (interaction-walls.js,
 * as a doorway). It spans the join's shared span and the strip between the two rooms' facing edges
 * (the stack overlap for north/south, the seam for east/west), padded by `pad`.
 * `side` is the side of room A (rectA) facing room B (rectB); `span` from sharedSpan.
 */
export function joinCrossRect(rectA, rectB, side, span, pad = 16) {
    const edges = side === 'south' ? [rectA.y + rectA.h, rectB.y]
        : side === 'north' ? [rectA.y, rectB.y + rectB.h]
            : side === 'east' ? [rectA.x + rectA.w, rectB.x]
                : [rectA.x, rectB.x + rectB.w];
    const lo = Math.min(...edges) - pad, hi = Math.max(...edges) + pad;
    return (side === 'north' || side === 'south')
        ? { left: span.from, right: span.to, top: lo, bottom: hi }
        : { left: lo, right: hi, top: span.from, bottom: span.to };
}

/**
 * Corner caps. Removing an open side's wall tiles also removes the collision that the perpendicular
 * closed wall's last tile relied on (the closed wall's boxes stop short of the corner), which left a
 * 16 px gap at the corner that a diagonal push could slip through, into the strip behind the back
 * wall and off the map (live proof 5). One small box per closed side next to an open side keeps it shut.
 * `rect` is { x, y, w, h } in world px; `open` a Set of sides.
 */
export function cornerCapRects(rect, open) {
    const caps = [];
    if (!open || !open.size) return caps;
    const { x, y, w, h } = rect;
    const horizontal = (closed, yy, hh) => ['west', 'east'].forEach(o => {
        if (open.has(o) && !open.has(closed)) caps.push({ x: o === 'west' ? x : x + w - 32, y: yy, w: 32, h: hh, side: closed });
    });
    horizontal('north', y + 56, 8);
    horizontal('south', y + h - 8, 8);
    const vertical = (closed, xx) => ['north', 'south'].forEach(o => {
        if (open.has(o) && !open.has(closed)) caps.push({ x: xx, y: o === 'north' ? y : y + h - 32, w: 8, h: o === 'north' ? 64 : 32, side: closed });  // short, so a door near the corner stays clear
    });
    vertical('west', x + 24);          // the closed wall boxes are 8 px wide: x+24..32 (west), x+w-32..-24 (east)
    vertical('east', x + w - 32);
    return caps;
}

/** A bump-triggered (immediate) retry is ignored when the last attempt for the same join started under this many ms ago. */
export const MIN_IMMEDIATE_GAP_MS = 2000;
/** Give up the timed retries after this many tries (a later bump on the guard retries again). */
export const MAX_RETRY_ATTEMPTS = 20;
export function immediateRetryAllowed(lastStartMs, nowMs) {
    if (!Number.isFinite(lastStartMs)) return true;
    return nowMs - lastStartMs >= MIN_IMMEDIATE_GAP_MS;
}
/**
 * Distance in whole rooms between two rooms, largest axis: 0 when they share a position on that axis, 1 when
 * they touch, +1 for each further room-width of gap. Each room is measured by its own size
 * (dimA, dimB = { w, h } in px), so rooms of different sizes are not judged by one room's step.
 */
export function roomGridDistance(posA, posB, dimA, dimB) {
    if (!posA || !posB || !dimA || !dimB) return 0;
    const axis = (pa, pb, sa, sb) => {
        if (!(sa > 0) || !(sb > 0)) return 0;
        const d = Math.abs(pa - pb);
        if (d < Math.min(sa, sb) / 2) return 0;
        const sLow = pa <= pb ? sa : sb, sHigh = pa <= pb ? sb : sa;
        return 1 + Math.round(Math.max(0, d - sLow) / sHigh);
    };
    return Math.max(axis(posA.x, posB.x, dimA.w, dimB.w), axis(posA.y, posB.y, dimA.h, dimB.h));
}
/** Timed retries stop once the player is more than one room from the neighbour, or after MAX_RETRY_ATTEMPTS. */
export function shouldStopRetrying(attempt, roomsAway) {
    return attempt + 1 >= MAX_RETRY_ATTEMPTS || roomsAway > 1;
}

/** Backoff before retry number `attempt` (0-based) of a failed neighbour load, in ms: 1, 2, 4, 8, then every 15 s. */
export const RETRY_MS = [1000, 2000, 4000, 8000, 15000];
export function retryDelay(attempt) {
    const i = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0;
    return RETRY_MS[Math.min(i, RETRY_MS.length - 1)];
}

/**
 * What a join guard may do about its neighbour room: 'ready' (built: release the guard), 'failed' (the build
 * threw: keep the guard, never retry, tell the player) or 'pending' (not built yet: retry). A half-built room
 * is kept in `rooms` and marked buildFailed (never torn down: rooms are not unloaded), so it must never
 * release a guard or be rebuilt.
 */
export function joinNeighbourState(room) {
    if (room && room.buildComplete) return 'ready';
    if (room && room.buildFailed) return 'failed';
    return 'pending';
}

export const JOIN_LOADING_MESSAGE = 'The way ahead is still loading. Give it a moment.';
export const JOIN_FAILED_MESSAGE = 'The way ahead is blocked. Something went wrong loading it; try another route.';
/** The toast for a player bumping a join guard whose neighbour is in `state`. */
export function joinBumpMessage(state) {
    return state === 'failed' ? JOIN_FAILED_MESSAGE : JOIN_LOADING_MESSAGE;
}

/** With load-ahead on, the most ahead loads in progress at once. */
export const LOAD_AHEAD_CAP = 3;

/** Load-ahead is on only for a literal `outdoorLoadAhead: true` in the scenario. */
export function loadAheadOn(scenario) {
    return scenario?.outdoorLoadAhead === true;
}

/** Open joins from room `from` to room `to`: 0, 1 or 2, else Infinity. `joinsOf(id)` gives [{ to }]. */
export function openJoinSteps(joinsOf, from, to) {
    if (!from || !to) return Infinity;
    if (from === to) return 0;
    const near = joinsOf(from).map(j => j.to);
    if (near.includes(to)) return 1;
    return near.some(id => joinsOf(id).some(j => j.to === to)) ? 2 : Infinity;
}

/** With load-ahead on, the most doorways of one room previewed. */
export const DOORWAY_PREVIEW_CAP = 3;

/**
 * The area behind a doorway (door sprite properties `p`) that may be loaded early from room `fromId`:
 * both rooms outdoor and nothing on the way in (lock, gate, second step). Null otherwise. The server
 * checks again (Game#outdoor_doorway_previewable?).
 */
export function doorwayPreviewTarget(scenarioRooms, fromId, p, isGate) {
    const to = p?.connectedRoom;
    if (!to || !openSidesOf(scenarioRooms?.[fromId]).size || !openSidesOf(scenarioRooms[to]).size) return null;
    if (p.locked !== false || p.open === true || isGate || p.gate || scenarioRooms[to].secondStep) return null;
    return to;
}
