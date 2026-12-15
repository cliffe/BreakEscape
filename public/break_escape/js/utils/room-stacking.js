/**
 * Horizontal stacking of 11-, 16- and 21-tile-wide room sheets (R4 plan, section 4).
 *
 * A sheet whose width in tiles leaves a remainder of 1 when divided by 5 is placed as if it were one
 * tile narrower: its last wall column overlaps the first column of the room to its east, so the two
 * rooms share that column. The east room OWNS it (door art, wall cut, who is "in" the room, ambient
 * light, all logic); the west room PAINTS on top of it, so its east wall frame (grey|white|grey) shows
 * at the seam (seamDepthBias below). Sheets of 10, 15 and 20 tiles behave as they always did.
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

// Paint order at a shared column. Rooms in a row tie on depth (roomWorldY + layer offset), so the room created
// later used to win. The west room must always win, whichever order the rooms load in, so each stacked room's
// tile-layer depth gets a bias that falls eastward. Paint order only: ownsPoint above is untouched.
//
// A room that is not stacked (the east end of a chain, or a plain 10/15/20 sheet) gets 0. A stacked room gets
// SEAM_DEPTH_LIFT - x * SEAM_DEPTH_PER_PX, so it is above an unstacked east neighbour that loaded first (the
// lift) and above every stacked room to its east (the slope): a|b and b|c never tie. x is clamped to
// +-SEAM_DEPTH_MAX_X, which keeps the bias in [0.0005, 0.0055]: always positive, and far below the 0.1 that is
// the smallest gap between a sprite (bottom y + 0.5) and the highest room layer (+0.4) at whole-pixel y.
export const SEAM_DEPTH_LIFT = 0.003;
export const SEAM_DEPTH_PER_PX = 1e-7;
export const SEAM_DEPTH_MAX_X = 25000;

/**
 * Depth bias to add to a room's tile layers (and its wall-depth side doors).
 * @param {number} widthTiles the room sheet's width in tiles
 * @param {number} x the room's world x
 */
export function seamDepthBias(widthTiles, x) {
    if (!isStackedWidthTiles(widthTiles)) return 0;
    const cx = Math.max(-SEAM_DEPTH_MAX_X, Math.min(SEAM_DEPTH_MAX_X, Number.isFinite(x) ? x : 0));
    return SEAM_DEPTH_LIFT - cx * SEAM_DEPTH_PER_PX;
}

/** Layer offsets above roomWorldY (position.y + 2 tiles), as core/rooms.js has always set them. */
export const ROOM_LAYER_OFFSETS = { floor: 0.1, collision: 0.15, walls: 0.2, props: 0.3, other: 0.4 };

/**
 * Depth of each tile layer of a room: roomWorldY + seamDepthBias + offset. The one place the room layer depths
 * are worked out, so core/rooms.js and the tests agree.
 * @param {number} widthTiles the room sheet's width in tiles
 * @param {{x:number,y:number}} position the room's world position
 */
export function roomLayerDepths(widthTiles, position) {
    const base = position.y + STACK_TILE_PX * 2 + seamDepthBias(widthTiles, position.x);
    const out = {};
    for (const [k, off] of Object.entries(ROOM_LAYER_OFFSETS)) out[k] = base + off;
    return out;
}
