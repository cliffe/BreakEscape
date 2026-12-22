/**
 * Horizontal stacking of 11-, 16- and 21-tile-wide room sheets (R4 plan, section 4).
 *
 * A sheet whose width in tiles leaves a remainder of 1 when divided by 5 is placed as if it were one
 * tile narrower: its last wall column overlaps the first column of the room to its east, so the two
 * rooms share that column. The east room OWNS it (door art, wall cut, who is "in" the room, all logic);
 * the west room PAINTS on top of it, so its east wall frame (grey|white|grey) shows at the seam
 * (seamDepthBias below). Light does not follow ownership: it follows the art that shows, so the west room's
 * ambient lights the column wherever its rect covers it and the east room's lights the rows only it covers
 * (lighting.js fillAreas; its byOwner option returns the ownership pieces for logic). ownsPoint keeps its own
 * rule, the east room owns the column. Sheets of 10, 15 and 20 tiles behave as they always did.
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

// Painting the shared column. The depth bias above only orders the two rooms when they sit at the same y: rooms
// placed by positionEastMultiple / positionWestMultiple are centred, so two neighbours can differ in y, and the
// lower room's layers then outrank the higher room's whatever the bias. So the east room's copy of the column is
// not painted at all where the west room's last column covers the same world rows. Paint only: the tiles stay
// in their layers (collision, doors, lighting and ownsPoint never look at tile.visible).

/**
 * The east room's tile rows (0-based, in its own map) whose first-column tile lies wholly inside the rows the
 * west room's last column covers. Empty unless the west room is stacked and the east room starts exactly at its
 * stacking width. All in world pixels, so equal-y and different-y seams use the same rule.
 * @param {{x:number,y:number,h:number,stacked:boolean,stackW:number}} west
 * @param {{x:number,y:number,h:number}} east
 * @returns {number[]}
 */
export function seamHideRows(west, east) {
    if (!west || !east || !west.stacked || east.x !== west.x + west.stackW) return [];
    const rows = [];
    const eastRows = Math.round(east.h / STACK_TILE_PX);
    for (let r = 0; r < eastRows; r++) {
        const top = east.y + r * STACK_TILE_PX;
        if (top >= west.y && top + STACK_TILE_PX <= west.y + west.h) rows.push(r);
    }
    return rows;
}

/**
 * Every seam the room takes part in, among the loaded rooms: as the west room (east neighbour) and as the east
 * room (west neighbour). Run it when either room of a pair loads, so load order does not matter.
 * @param {string} roomId
 * @param {Object} rooms window.rooms-like
 * @param {Object} [dims] window.roomDimensions-like
 * @returns {{westId:string, eastId:string, rows:number[]}[]} pairs with at least one shared row
 */
export function seamPairsFor(roomId, rooms, dims) {
    const me = rectOf(roomId, rooms, dims);
    if (!me) return [];
    const pairs = [];
    for (const id of Object.keys(rooms || {})) {
        if (id === roomId) continue;
        const o = rectOf(id, rooms, dims);
        if (!o) continue;
        const [westId, eastId, w, e] = (me.stacked && o.x === me.x + me.stackW) ? [roomId, id, me, o]
            : (o.stacked && me.x === o.x + o.stackW) ? [id, roomId, o, me] : [];
        if (!westId) continue;
        const rows = seamHideRows(w, e);
        if (rows.length) pairs.push({ westId, eastId, rows });
    }
    return pairs;
}

/**
 * Hide the first-column tile of the given rows in every tile layer of the east room (floor, collision, walls,
 * props, other). Uses tile.visible and alpha 0; nothing is removed and no collision body is touched.
 * @param {Object} layers id -> tilemap layer (anything without getTileAt, such as a backdrop image, is skipped)
 * @param {number[]} rows
 * @returns {{tile:Object, alpha:number}[]} what was hidden, to hand to restoreSeamTiles
 */
export function hideSeamTiles(layers, rows) {
    const hidden = [];
    for (const layer of Object.values(layers || {})) {
        if (typeof layer?.getTileAt !== 'function') continue;
        for (const r of rows) {
            const tile = layer.getTileAt(0, r);
            if (!tile || tile.index === -1 || tile.__seamHidden) continue;
            // Recorded even when the behind-wall fade has already hidden it (visible === false). __seamHidden tells
            // the fade's restore (systems/behind-wall-fade.js) to leave the tile hidden.
            hidden.push({ tile, alpha: tile.alpha });
            tile.__seamHidden = true;
            tile.visible = false;
            tile.alpha = 0;
        }
    }
    return hidden;
}

/** Undo hideSeamTiles. Returns the number of tiles shown again. */
export function restoreSeamTiles(hidden) {
    let n = 0;
    for (const h of hidden || []) {
        h.tile.__seamHidden = false;
        h.tile.visible = !h.tile.__fadeHidden;   // the fade may still be hiding it; its own restore shows it
        h.tile.alpha = h.alpha;
        n++;
    }
    return n;
}

/**
 * Hide the seams one room takes part in and remember them in `hides` ("west>east" -> what hideSeamTiles hid), so a
 * second run for the same pair first shows the old tiles again. Pure apart from the tiles and `hides`; rooms.js
 * applySeamHiding calls it with window.rooms, window.roomDimensions and its own map.
 * Placement floors y to whole 128 px steps, so a pair whose y differ by a part row should not happen: it warns once.
 * @param {string} roomId
 * @param {Object} rooms window.rooms-like
 * @param {Object} dims window.roomDimensions-like
 * @param {Map<string, Object[]>} hides
 * @param {(msg:string)=>void} [warn]
 * @returns {number} tiles hidden
 */
export function applySeamHidingFor(roomId, rooms, dims, hides, warn = console.warn) {
    let n = 0;
    for (const { westId, eastId, rows } of seamPairsFor(roomId, rooms, dims)) {
        const key = `${westId}>${eastId}`;
        const dy = (rooms[eastId].position?.y ?? 0) - (rooms[westId].position?.y ?? 0);
        if (dy % STACK_TILE_PX !== 0) warn(`Seam ${westId} | ${eastId}: rooms differ in y by ${dy} px, not a whole number of 32 px rows`);
        restoreSeamTiles(hides.get(key));
        const hidden = hideSeamTiles(rooms[eastId].layers, rows);
        hides.set(key, hidden);
        n += hidden.length;
    }
    return n;
}

/** Give back every seam the room is the west side of. Returns the number of tiles shown again. */
export function restoreSeamHidingFor(westId, hides) {
    let n = 0;
    for (const [key, hidden] of [...hides]) {
        if (!key.startsWith(`${westId}>`)) continue;
        n += restoreSeamTiles(hidden);
        hides.delete(key);
    }
    return n;
}
