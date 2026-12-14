/**
 * Horizontal stacking of 11-, 16- and 21-tile-wide room sheets (R4 plan, section 4).
 *
 * A sheet whose width in tiles leaves a remainder of 1 when divided by 5 is placed as if it were one
 * tile narrower: its last wall column overlaps the first column of the room to its east, so the two
 * rooms share that column. The east room owns it (door art, wall cut, who is "in" the room, ambient
 * light). Sheets of 10, 15 and 20 tiles behave as they always did.
 *
 * Pure helpers with no imports, so node can test them and any module can reach them through
 * window.roomOwnsPoint (set by core/rooms.js).
 */

export const STACK_TILE_PX = 32;
export const STACK_GRID_TILES = 5;

/** True for sheet widths that share their last column with an east neighbour (11, 16, 21, ...). */
export function isStackedWidthTiles(widthTiles) {
    return Number.isFinite(widthTiles) && widthTiles > 1 && widthTiles % STACK_GRID_TILES === 1;
}

/** The width in tiles a sheet takes up when placed: w - 1 for a stacked sheet, else w. */
export function stackingWidthTiles(widthTiles) {
    return isStackedWidthTiles(widthTiles) ? widthTiles - 1 : widthTiles;
}

// A room's rect and stacking facts, from a loaded room (position, map) with the dimension record as backup
function rectOf(id, rooms, dims) {
    const r = rooms?.[id];
    const pos = r?.position;
    if (!pos) return null;
    const d = dims?.[id];
    const w = r.map?.widthInPixels ?? d?.widthPx;
    const h = r.map?.heightInPixels ?? d?.heightPx;
    if (!Number.isFinite(w) || !Number.isFinite(h)) return null;
    const tiles = d?.widthTiles ?? Math.round(w / STACK_TILE_PX);
    const stacked = d?.sharedEastWall ?? isStackedWidthTiles(tiles);
    const stackW = d?.stackingWidthPx ?? stackingWidthTiles(tiles) * STACK_TILE_PX;
    return { x: pos.x, y: pos.y, w, h, stacked, stackW };
}

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/**
 * Whether a room holds a point as its own. The point must be in the room's rect, and the room must not
 * cede it: a stacked room cedes a point in its last column to a loaded east neighbour (a room whose x is
 * this room's x plus its stacking width) that also contains the point. So the east room owns the shared
 * column whatever order the rooms loaded in. A room that is not stacked never cedes anything, so a set of
 * 10/15/20-wide rooms answers exactly as it did before.
 * @param {string} roomId
 * @param {number} x
 * @param {number} y
 * @param {Object} rooms window.rooms-like: id -> { position:{x,y}, map:{widthInPixels,heightInPixels} }
 * @param {Object} [dims] window.roomDimensions-like: id -> { widthTiles, widthPx, stackingWidthPx, sharedEastWall }
 */
export function ownsPoint(roomId, x, y, rooms, dims) {
    const me = rectOf(roomId, rooms, dims);
    if (!me || !inside(me, x, y)) return false;
    if (!me.stacked || x < me.x + me.stackW) return true;
    const eastX = me.x + me.stackW;
    for (const id of Object.keys(rooms)) {
        if (id === roomId) continue;
        const o = rectOf(id, rooms, dims);
        if (o && o.x === eastX && inside(o, x, y)) return false;
    }
    return true;
}
