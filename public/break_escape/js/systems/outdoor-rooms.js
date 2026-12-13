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

/**
 * Void guards: for each open side, the side's guard line minus the shared spans of its open
 * joins. `joins` is the openJoins() list. Each rect carries its `side`.
 */
export function voidGuardRects(rect, open, joins) {
    const out = [];
    if (!open || !open.size) return out;
    for (const side of SIDES) {
        if (!open.has(side)) continue;
        const spans = (joins || []).filter(j => j.side === side).map(j => j.span);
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
