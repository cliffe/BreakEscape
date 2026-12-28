/**
 * NPC PATHFINDING SYSTEM - EasyStar.js Integration
 * ================================================
 *
 * Pathfinding for the player and every NPC using EasyStar.js.
 *
 * Key Concepts:
 * - One unified world grid (PATHFINDING_STEP px cells) spanning every loaded
 *   room, built from all immovable/static physics bodies (rebuildWorldGrid)
 * - Per-room data is only the patrol bounds (2 tiles in from the room edges)
 * - Random patrol targets are walkable world-grid cells inside those bounds
 *
 * @module npc-pathfinding
 */

import { TILE_SIZE, PATHFINDING_STEP } from '../utils/constants.js';
import { addDoorway } from './path-doorways.js';
import { AVOID_CELL_COST, collectAvoidRects, avoidCells, crossesAvoidRect, roomFloorRect, onFloor, floorRingCells, seatedAvoidCells, seatedBodyCellKeys, cellInBoxes, cellsOutsideBoxes } from './path-avoid.js';
import { isGone } from '../utils/phaser-alive.js';

const PATROL_EDGE_OFFSET = 2; // Distance from room edge (2 tiles)

/**
 * Carve an opened east/west door's corridor into `grid` (bounds { minX, minY, cols, rows, step }).
 *
 * Each side of the doorway has a 1×1 tile (32×32 px = 4×4 grid cells at 8 px
 * step). We span BOTH tiles (current room + adjacent room, one TILE_SIZE apart
 * in the door direction) and clear only the middle 2 rows, leaving the top and
 * bottom rows blocked to prevent corner clipping.
 *
 *   BBBBBBBB   ← top row stays blocked  (both tiles)
 *   ........   ← cleared (walkable)
 *   ........   ← cleared (walkable)
 *   BBBBBBBB   ← bottom row stays blocked (both tiles)
 *
 * The range is clamped to the grid (a full world grid always contains it). Returns the cell range.
 *
 * `shared` (an 11/16/21-wide room's shared wall column, utils/room-stacking.js): the door tile is
 * the one wall column both rooms stand on, and the floor of each room starts at its edges, so the
 * span is that one tile. Two tiles would put a blocked guard row on the far room's first floor
 * tile (m04 ops|control: a desk beside that tile closed the way in, art1 fix, 27 Dec).
 */
export function sideDoorCorridorSpan(worldX, direction, shared = false) {
    const halfTile = TILE_SIZE / 2;
    if (shared) return { spanLeft: worldX - halfTile, spanWidth: TILE_SIZE };
    // The adjacent room's tile is one TILE_SIZE away in the door direction: east, this tile is
    // left of the wall and the adjacent one to the right; west, the other way round.
    return direction === 'east'
        ? { spanLeft: worldX - halfTile, spanWidth: TILE_SIZE * 2 }
        : { spanLeft: worldX - halfTile - TILE_SIZE, spanWidth: TILE_SIZE * 2 };
}

export function carveSideDoorCorridor(grid, bounds, worldX, worldY, direction, shared = false) {
    const { minX, minY, cols, rows, step } = bounds;

    const halfTile = TILE_SIZE / 2;
    const top = worldY - halfTile;
    const { spanLeft, spanWidth } = sideDoorCorridorSpan(worldX, direction, shared);

    // Grid cell range covering both tiles (8 columns × 4 rows at 8 px step).
    const cx1 = Math.max(0,        Math.floor((spanLeft               - minX) / step));
    const cy1 = Math.max(0,        Math.floor((top                    - minY) / step));
    const cx2 = Math.min(cols - 1, Math.floor((spanLeft + spanWidth - 1 - minX) / step));
    const cy2 = Math.min(rows - 1, Math.floor((top  + TILE_SIZE    - 1 - minY) / step));

    // Clear the middle rows (skip first and last row of the tile height).
    for (let cy = cy1 + 1; cy <= cy2 - 1; cy++) {
        for (let cx = cx1; cx <= cx2; cx++) grid[cy][cx] = 0;
    }
    // Ensure top and bottom rows stay blocked across both tiles.
    for (let cx = cx1; cx <= cx2; cx++) grid[cy1][cx] = 1;
    for (let cx = cx1; cx <= cx2; cx++) grid[cy2][cx] = 1;
    return { cx1, cy1, cx2, cy2 };
}

/**
 * The cell range of an N/S doorway's opening in a grid with `bounds` { minX, minY, cols, rows, step }:
 * the one tile at (doorWorldX, doorWorldY) and no wider (doors.js: the sprite is 32 px wide and
 * 64 px tall). Shared by carveNSDoorOpening (a door opening) and the shut-gate pass carve
 * (NPCPathfindingManager._gateOpeningCells), so the two cannot drift apart.
 *
 * Width: the outermost cell each side is left out, as buildWorldGrid pads a wall body by one
 * cell, so the range is the door tile's interior.
 * Depth: the door tile (the lower of the two wall rows) plus one cell. removeTilesUnderDoor cuts
 * the wall column, so the upper wall row of the doorway holds no body once the door is open,
 * and only the door's 8 px body strip (rows 6..8 for a north door at room y 0) needs opening.
 * Do not deepen this to two tiles: a rebuild leaves the rest of the column as it is.
 *
 * Assumes the grid origin is 8-aligned to the door tile ((doorWorldX - minX) % step === 0).
 * calculateWorldBounds gives -2000 or roomX - 200 with roomX a multiple of 160, so it is. An offset
 * of 4 would open one padded wall cell each side that a rebuild blocks.
 */
export function nsDoorOpeningRange(bounds, doorWorldX, doorWorldY) {
    const { minX, minY, cols, rows, step } = bounds;
    return {
        cx1: Math.max(0, Math.floor((doorWorldX - minX) / step) + 1),
        cx2: Math.min(cols - 1, Math.floor((doorWorldX + TILE_SIZE - 1 - minX) / step) - 1),
        cy1: Math.max(0, Math.floor((doorWorldY - minY) / step)),
        cy2: Math.min(rows - 1, Math.ceil((doorWorldY + TILE_SIZE - minY) / step)),
    };
}

/**
 * Carve an opened N/S door's opening into `grid` (see nsDoorOpeningRange for the width, depth and
 * alignment). It equals what the next rebuild gives. (It used to open two tiles: the extra tile is
 * wall, and a walker planned across it in the moment before the rebuild was routed through the
 * wall beside the door and stalled there.)
 * Returns the cell range carved: { cx1, cx2, cy1, cy2 }.
 */
export function carveNSDoorOpening(grid, bounds, doorWorldX, doorWorldY) {
    const r = nsDoorOpeningRange(bounds, doorWorldX, doorWorldY);
    for (let cy = r.cy1; cy <= r.cy2; cy++) {
        for (let cx = r.cx1; cx <= r.cx2; cx++) if (grid[cy]) grid[cy][cx] = 0;
    }
    return r;
}

/**
 * The corner indices { cx1, cx2, cy2 } applyNSDoorCornerBlocks blocks: pure, no grid read or copy.
 *
 * Legacy from the two-tile opening. For a one-tile N/S doorway (nsDoorOpeningRange) these cells lie
 * on the padding of the wall tiles either side, which a rebuild already blocks, so for a door with
 * wall on both sides this changes nothing. Between two adjacent doorways there is no wall, and the
 * block closes one cell a rebuild would leave open (R1 n3, harmless: each doorway still passes).
 * Kept because the golden grids (npc-pathfinding-build-grid, seat-box) record it.
 */
export function nsDoorCornerCells(bounds, doorWorldX, doorWorldY) {
    const { minX, minY, cols, rows, step } = bounds;

    const doorW = TILE_SIZE * 2;   // sized for the old two-tile opening, see above
    const doorH = TILE_SIZE;

    const cx1 = Math.max(0,        Math.floor((doorWorldX          - minX) / step));
    const cx2 = Math.min(cols - 1, Math.ceil( (doorWorldX + doorW  - minX) / step));
    const cy2 = Math.min(rows - 1, Math.ceil( (doorWorldY + doorH  - minY) / step));
    return { cx1, cx2, cy2 };
}

/**
 * Re-block the outermost cell on each side of the south edge of an opened N/S door in `grid`
 * (see NPCPathfindingManager._applyNSDoorCornerBlocks). Returns the cells blocked.
 */
export function applyNSDoorCornerBlocks(grid, bounds, doorWorldX, doorWorldY) {
    const { cx1, cx2, cy2 } = nsDoorCornerCells(bounds, doorWorldX, doorWorldY);
    if (grid[cy2]) {
        grid[cy2][cx1] = 1;
        grid[cy2][cx2] = 1;
    }
    return { cx1, cx2, cy2 };
}

/**
 * Set window.pathfindingDebug = true in the browser console to enable
 * verbose per-check logging for player pathfinding.
 * Automatically respects the existing visualDebugMode toggle (backtick key).
 */
/**
 * A gate door that shows open (door-gates.js). Its body can stay on while it is open,
 * solid for a player the gate does not let through, but the walk grid and its line of
 * sight follow `open` alone, so a guard (and a click-to-walk path) sees an open door.
 */
function gateShowsOpen(body) {
    const props = body?.gameObject?.doorProperties;
    return !!props && !!props.gateKey && props.open === true;
}

/** Seated chairs (seatedBy, held still): their bodies, which a seated NPC's body overlaps. */
function seatedChairBodies() {
    const chairs = (typeof window !== 'undefined' && Array.isArray(window.chairs)) ? window.chairs : [];
    return chairs.filter(c => c && !isGone(c) && c.seatedBy && c.body?.enable && c.body.immovable).map(c => c.body);
}

/**
 * Bodies a per-search avoid set treats as seated: the seated chairs, plus the body of every NPC
 * that is seated (behavior._seat, held immovable). A seated NPC's chair is normally in
 * window.chairs, but a room whose chairs are not there (m05 break room, game 7430) left the
 * sitter invisible: the world grid is built while it still walked, so planned paths ran through
 * it and relied on the bump. An NPC body already overlapping a listed chair is skipped (the chair
 * covers it). Only the per-search avoid and goal snap use this; the world grid keeps chairs only.
 */
function seatedAvoidBodies() {
    const out = seatedChairBodies();
    const mgr = (typeof window !== 'undefined') ? window.npcBehaviorManager : null;
    if (!mgr?.behaviors?.values) return out;
    const chairs = out.slice();
    for (const beh of mgr.behaviors.values()) {
        const b = beh?._seat ? beh.sprite?.body : null;
        if (!b || !b.enable || !b.immovable || isGone(beh.sprite)) continue;
        if (chairs.some(c => b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top)) continue;
        out.push(b);
    }
    return out;
}

function isDebug() {
    return !!window.pathfindingDebug;
}

/**
 * NPCPathfindingManager - Manages pathfinding for all NPCs across all rooms
 */
export class NPCPathfindingManager {
    constructor(scene) {
        this.scene = scene;
        this.roomBounds = new Map();   // Map<roomId, {x, y, width, height, mapWidth, mapHeight}>

        // Unified world-level pathfinding grid (finer resolution, spans all rooms)
        this.worldGrid       = null;
        this.worldPathfinder = null;
        this.worldGridBounds = null; // {minX, minY, cols, rows, step}
        this.gridSeq         = 0;    // bumped each time rebuildWorldGrid installs a new grid
        this._worldGridDebugGraphics = null;
        // Room preload (ROOM_PRELOAD_PLAN 4.3): while a batch of previews builds, rebuild
        // requests only set a flag; flushRebuilds runs one rebuild when the batch ends.
        this._deferDepth = 0;
        this._rebuildPending = false;
        this._rebuildTimer = null;
        this.rebuildWatchdogMs = 2000;

        // East/West doors use a teleport mechanism and sit inside the wall geometry,
        // so they are blocked by wall physics bodies even when open.  We track each
        // opened side-door corridor here and re-carve it after every grid rebuild.
        this.openSideDoorCorridors = []; // [{worldX, worldY}]

        // North/South doors: track opened positions so we can re-apply the south-edge
        // corner blocks after every rebuildWorldGrid() call.
        this.openNSDoors = []; // [{worldX, worldY}]

        // Every opened doorway, one entry per opening (both rooms' doors share
        // it). The player's paths pin waypoints on its centre line so the feet
        // collider enters and leaves square (path-doorways.js).
        this.openDoorways = []; // [{axis, cx, cy}]

        console.log('✅ NPCPathfindingManager initialized');
    }

    /**
     * Register a room's patrol bounds and schedule a world-grid rebuild.
     * Called when room is loaded (from rooms.js)
     *
     * @param {string} roomId - Room identifier
     * @param {Object} roomData - Room data from window.rooms[roomId]
     * @param {Object} roomPosition - {x, y} world position of room
     */
    initializeRoomPathfinding(roomId, roomData, roomPosition) {
        try {
            console.log(`📍 initializeRoomPathfinding called for room: ${roomId}`);
            
            if (!roomData) {
                console.warn(`⚠️ Room data is null/undefined for ${roomId}`);
                return;
            }
            
            if (!roomData.map) {
                console.warn(`⚠️ Room ${roomId} has no tilemap, skipping pathfinding init`);
                console.warn(`   roomData keys: ${Object.keys(roomData).join(', ')}`);
                return;
            }

            const mapWidth = roomData.map.width;
            const mapHeight = roomData.map.height;

            console.log(`🔧 Initializing pathfinding for room ${roomId}...`);
            console.log(`   Map dimensions: ${mapWidth}x${mapHeight}`);
            console.log(`   WallsLayers count: ${roomData.wallsLayers ? roomData.wallsLayers.length : 0}`);

            // Calculate patrol bounds (2 tiles from edges)
            const bounds = {
                x: PATROL_EDGE_OFFSET,
                y: PATROL_EDGE_OFFSET,
                width: Math.max(1, mapWidth - PATROL_EDGE_OFFSET * 2),
                height: Math.max(1, mapHeight - PATROL_EDGE_OFFSET * 2),
                mapWidth: mapWidth,
                mapHeight: mapHeight,
                worldX: roomPosition.x,
                worldY: roomPosition.y
            };

            this.roomBounds.set(roomId, bounds);

            console.log(`✅ Pathfinding initialized for room ${roomId}`);
            console.log(`   Grid: ${mapWidth}x${mapHeight} tiles | Patrol bounds: (${bounds.x}, ${bounds.y}) to (${bounds.x + bounds.width}, ${bounds.y + bounds.height})`);

            // Rebuild the unified world grid AFTER a short delay so that all
            // delayedCall(0, ...) callbacks (table setSize/setOffset, wall immovable
            // assignment, etc.) have had a chance to fire first.  Without the delay
            // the grid sees full sprite bounds instead of the trimmed collision strips.
            // (a preview build's rebuild is held while its batch runs, see requestRebuild)
            const fromPreview = !!window.roomPreload?.isPreviewing?.(roomId);
            this.scene.time.delayedCall(200, () => this.requestRebuild({ fromPreview }));

        } catch (error) {
            console.error(`❌ Failed to initialize pathfinding for room ${roomId}:`, error);
            console.error('Error stack:', error.stack);
        }
    }

    /**
     * Forget a room's patrol bounds (room preload: a discarded preview is built again, and its
     * sprites are gone). Schedules a world-grid rebuild so the grid stops carrying the old
     * room's blockers. Returns true if the room was registered.
     */
    removeRoom(roomId) {
        const had = this.roomBounds.delete(roomId);
        // Held, never synchronous: inside a preview batch it joins the one flush; outside one it waits for the
        // watchdog (or the next room's own rebuild, which covers it), so a discard costs no frame (S3a R2 N5)
        if (had) { try { this.requestRebuild({ fromPreview: true, later: true }); } catch (e) { /* no scene yet */ } }
        return had;
    }

    /**
     * Random patrol target inside the room's patrol bounds (2 tiles in from
     * each edge), on the unified world grid so the target is a cell every
     * other route can reach. A random tile centre that lands on a blocked
     * cell is moved to the nearest walkable cell within 2 cells (16px);
     * otherwise another tile is tried.
     *
     * @param {string} roomId - Room identifier
     * @returns {Object|null} - {x, y} world position (a walkable world-grid cell centre), or null
     */
    getRandomPatrolTarget(roomId) {
        const bounds = this.roomBounds.get(roomId);

        if (!bounds || !this.worldGrid) {
            console.warn(`⚠️ No bounds/world grid for room ${roomId} (bounds: ${bounds ? 'ok' : 'MISSING'}, world grid: ${this.worldGrid ? 'ok' : 'not built yet'})`);
            return null;
        }

        const maxAttempts = 20;
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const randTileX = bounds.x + Math.floor(Math.random() * bounds.width);
            const randTileY = bounds.y + Math.floor(Math.random() * bounds.height);
            if (randTileX < 0 || randTileX >= bounds.mapWidth || randTileY < 0 || randTileY >= bounds.mapHeight) {
                continue;
            }

            const worldX = bounds.worldX + randTileX * TILE_SIZE + TILE_SIZE / 2;
            const worldY = bounds.worldY + randTileY * TILE_SIZE + TILE_SIZE / 2;
            const cell = this.findNearestWalkableWorldCell(worldX, worldY, 2);
            if (cell) {
                console.log(`✅ Random patrol target for ${roomId}: tile (${randTileX}, ${randTileY}) → (${cell.x}, ${cell.y})`);
                return cell;
            }
        }

        console.warn(`⚠️ Could not find valid random position in ${roomId} after ${maxAttempts} attempts`);
        console.warn(`   Bounds: x=${bounds.x}, y=${bounds.y}, width=${bounds.width}, height=${bounds.height}`);
        return null;
    }

    /**
     * Get bounds for a room (for debugging)
     */
    getBounds(roomId) {
        return this.roomBounds.get(roomId);
    }

    /**
     * Mark an opened door walkable on the world grid (and record the doorway)
     * Called when a door is unlocked/opened
     * 
     * @param {string} roomId - Room containing the door
     * @param {number} worldX - World X position of door
     * @param {number} worldY - World Y position of door
     * @param {string} direction - Door direction (north/south/east/west)
     * @param {boolean} [shut=false] - The door is unlocked but its sprite body is still solid
     *   (doors.js creation). Paths may cross it, but the player's door catch ignores it until a
     *   later call without `shut` (the real open) clears the flag.
     */
    markDoorWalkable(roomId, worldX, worldY, direction, shut = false) {
        // Record an N/S opening before the room-bounds check below: the far
        // room is often not loaded yet, but the doorway is open either way.
        // (openDoor also calls this for the far room with the direction
        // flipped but the same sprite position, which is the same N/S doorway.
        // Side doors are recorded in markSideDoorCorridor, which gets the
        // door's own direction; a flipped one would put the opening 32px off.)
        if (direction === 'north' || direction === 'south') {
            addDoorway(this.openDoorways, { x: worldX, y: worldY, direction, shut });
        }

        const bounds = this.roomBounds.get(roomId);

        if (!bounds) {
            console.warn(`⚠️ Cannot update door pathfinding - room ${roomId} not initialized`);
            return;
        }

        // Convert world coordinates to tile coordinates
        const tileX = Math.floor((worldX - bounds.worldX) / TILE_SIZE);
        const tileY = Math.floor((worldY - bounds.worldY) / TILE_SIZE);

        // Unblock the door's cells in the world grid
        const doorWorldX = bounds.worldX + tileX * TILE_SIZE;
        const doorWorldY = bounds.worldY + tileY * TILE_SIZE;
        const isNS = direction === 'north' || direction === 'south';
        if (isNS) {
            if (this.worldGrid && this.worldGridBounds) {
                carveNSDoorOpening(this.worldGrid, this.worldGridBounds, doorWorldX, doorWorldY);
                this.worldPathfinder?.setGrid(this.worldGrid);
            }
            // Recorded so a rebuild re-applies the corner blocks, and unmarkDoor can drop it again.
            if (!this.openNSDoors.some(d => d.worldX === doorWorldX && d.worldY === doorWorldY)) {
                this.openNSDoors.push({ worldX: doorWorldX, worldY: doorWorldY });
            }
            // Re-block the outer cells of the south edge; they survive a later rebuild (see
            // nsDoorCornerCells: redundant for a door with wall each side).
            this._applyNSDoorCornerBlocks(doorWorldX, doorWorldY);
        } else if (this.worldGrid && this.worldGridBounds) {
            this._openSideDoorTile(doorWorldX, doorWorldY);
        }
    }

    // =========================================================================
    // UNIFIED WORLD GRID
    // One EasyStar grid at PATHFINDING_STEP (16px) resolution covering all rooms.
    // Built from every immovable/static physics body in the scene, so walls,
    // furniture and locked doors are all blocked automatically.
    // Rebuilt each time a new room is initialised and when a door is opened.
    // =========================================================================

    /**
     * Build a world grid from the live physics bodies without touching the live one.
     * Marks every enabled static body and every enabled immovable dynamic body (padded one
     * cell sideways and 2 px up and down), skipping any body whose gameObject is in
     * `exclude`, then applies the open side-door corridors and the N/S door corner blocks.
     * Always the full world rectangle. Returns { grid, bounds } or null when the physics
     * world has no bounds yet. Used by rebuildWorldGrid (no options), the walk audit and
     * the seat stand-up grid (SEAT_BOX_PLAN.md slice 0).
     *
     * @param {{ exclude?: Iterable<object> }} [opts] game objects whose bodies are left out
     */
    buildWorldGrid({ exclude = null, skipSeated = false } = {}) {
        const scene = this.scene;
        if (!scene?.physics?.world) return null;

        const wb = scene.physics.world.bounds;
        if (!wb || wb.width === 0 || wb.height === 0) {
            console.warn('⚠️ buildWorldGrid: physics world bounds not set yet');
            return null;
        }

        const step = PATHFINDING_STEP;
        const minX = wb.x;
        const minY = wb.y;
        const cols = Math.ceil(wb.width  / step) + 2; // +2 safety margin
        const rows = Math.ceil(wb.height / step) + 2;
        const bounds = { minX, minY, cols, rows, step };

        const grid = Array.from({ length: rows }, () => new Array(cols).fill(0));
        const skip = exclude ? new Set(exclude) : null;
        // skipSeated (the live grid, sims tidy item 1): seated chairs and the NPCs on them stay out,
        // as they move once the NPC stands; findWorldPath avoids them per search while seated.
        const seated = skipSeated ? seatedChairBodies() : [];
        const onSeat = b => seated.some(c => c === b || (b.gameObject?.npcId
            && b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top));
        const left = body => (!!skip && !!body.gameObject && skip.has(body.gameObject)) || gateShowsOpen(body)
            || (seated.length > 0 && body.immovable && onSeat(body));

        // Mark every grid cell that substantially overlaps an immovable physics body.
        // Subtracting 1 before flooring the right/bottom edge prevents a body whose
        // edge sits exactly on a boundary from blocking the adjacent walkable cell.
        const markBlocked = (left, top, right, bottom) => {
            // Expand by 1 extra cell horizontally — the player body is wider than
            // tall, so a gap that fits vertically may not fit the collision box.
            const cx1 = Math.max(0, Math.floor((left   - minX) / step) - 1);
            // The feet collider is 10px tall and a cell is 8px, so a cell
            // whose centre is 4px from an obstacle's top or bottom edge would
            // put the body 1px into it. Pad 2px vertically: a free cell's centre
            // is then at least 6px clear, more than half the body.
            const padY = 2;
            const cy1 = Math.max(0, Math.floor((top - padY - minY) / step));
            const cx2 = Math.min(cols - 1, Math.floor((right  - minX - 1) / step) + 1);
            const cy2 = Math.min(rows - 1, Math.floor((bottom + padY - minY - 1) / step));
            for (let cy = cy1; cy <= cy2; cy++) {
                for (let cx = cx1; cx <= cx2; cx++) grid[cy][cx] = 1;
            }
        };

        // Phaser static bodies (StaticGroups etc.)
        scene.physics.world.staticBodies.iterate(body => {
            if (body.enable && !left(body)) markBlocked(body.left, body.top, body.right, body.bottom);
        });

        // Dynamic-but-immovable bodies: wall strips, locked doors, furniture
        scene.physics.world.bodies.iterate(body => {
            if (body.enable && body.immovable && !left(body)) {
                markBlocked(body.left, body.top, body.right, body.bottom);
            }
        });

        // Re-carve any east/west door corridors that were opened before this build.
        for (const corridor of this.openSideDoorCorridors) {
            carveSideDoorCorridor(grid, bounds, corridor.worldX, corridor.worldY, corridor.direction, !!corridor.shared);
        }

        // Re-apply south-edge corner blocks for any opened N/S doors.
        for (const door of this.openNSDoors) {
            applyNSDoorCornerBlocks(grid, bounds, door.worldX, door.worldY);
        }

        return { grid, bounds };
    }

    /**
     * Start (or nest) a batch of room previews. Only the rebuilds a preview build causes are held
     * (requestRebuild with fromPreview); gate, door and player-load rebuilds run at once.
     */
    deferRebuilds() {
        this._deferDepth += 1;
    }

    /** End a batch (call in `finally`); at depth zero with a rebuild wanted, run exactly one. */
    flushRebuilds() {
        if (this._deferDepth === 0) return;
        this._deferDepth -= 1;
        if (this._deferDepth === 0) this._runPendingRebuild();
    }

    _runPendingRebuild() {
        if (this._rebuildTimer) { clearTimeout(this._rebuildTimer); this._rebuildTimer = null; }
        if (this._rebuildPending) {
            this._rebuildPending = false;
            this.rebuildWorldGrid();
        }
    }

    /**
     * A rebuild asked for after a room is built. One a preview build causes is held while a batch
     * runs, with a watchdog so a stalled batch (a hung fetch) cannot leave the grid stale for long;
     * every other rebuild runs now.
     */
    requestRebuild({ fromPreview = false, later = false } = {}) {
        // `later` holds the rebuild even with no batch open (it waits for the watchdog timer); preview-off callers never pass it
        if (!(fromPreview && (this._deferDepth > 0 || later))) { this.rebuildWorldGrid(); return; }
        this._rebuildPending = true;
        if (this._rebuildTimer) return;
        this._rebuildTimer = setTimeout(() => {
            this._rebuildTimer = null;
            this._runPendingRebuild();
        }, this.rebuildWatchdogMs);
        this._rebuildTimer.unref?.();
    }

    /**
     * (Re)build the unified world-level EasyStar grid from all physics bodies.
     * Called automatically at the end of initializeRoomPathfinding().
     */
    rebuildWorldGrid() {
        this._rebuildPending = false; // this rebuild covers any that was being held
        const built = this.buildWorldGrid({ skipSeated: true });
        if (!built) return;
        const { grid, bounds } = built;

        this.worldGridBounds = bounds;
        this.worldGrid = grid;

        const pf = new EasyStar.js();
        pf.setGrid(grid);
        pf.setAcceptableTiles([0]);
        pf.enableDiagonals();
        // No diagonal step past a blocked cell: by default EasyStar takes a
        // diagonal when only one of the two orthogonal neighbours is free, and
        // that step clips the corner of whatever the blocked cell holds (a desk,
        // a stall, a door frame) with the 18x10 feet collider.
        pf.disableCornerCutting();
        this.worldPathfinder = pf;
        this.gridSeq++;   // a new grid was installed (the needs system compares it; a failed build leaves it)

        const blocked = grid.reduce((n, row) => n + row.filter(v => v === 1).length, 0);
        console.log(`✅ World grid rebuilt: ${bounds.cols}×${bounds.rows} @${bounds.step}px — ${blocked} blocked, ${this.openSideDoorCorridors.length} side-door corridors, ${this.openNSDoors.length} N/S door corner blocks`);
    }

    /**
     * The cells (as "cx,cy" keys) of every seated chair and sitter. The live grid leaves them out and each
     * search blocks them again (findWorldPath, findNearestWalkableWorldCell avoidSeated); the tap's all-sides
     * stand search reads them here so it does not pick or cross a seat.
     */
    seatedCellKeys() {
        if (!this.worldGridBounds) return new Set();
        return seatedBodyCellKeys(seatedAvoidBodies(), this.worldGridBounds);
    }

    /**
     * The cell boxes the player's search keeps clear round every movable NPC body (every room's
     * npcSprites, enabled, not immovable): 2 cells either side (1 for the player's width, 1 padding)
     * and 1 above and below, clamped to the grid. The one definition of the berth, shared by
     * _avoidNPCPositions (the search) and isPlayerAvoidedCell (the overlap walk's stand points).
     */
    _npcBerthBoxes() {
        const boxes = [];
        if (!this.worldGridBounds || !window.rooms) return boxes;
        const { minX, minY, cols, rows, step } = this.worldGridBounds;
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        for (const roomId in window.rooms) {
            for (const sprite of window.rooms[roomId]?.npcSprites || []) {
                const body = sprite.body;
                if (!body || !body.enable || body.immovable) continue;
                boxes.push({
                    cx1: clamp(Math.floor((body.left   - minX) / step) - 2, 0, cols - 1),
                    cy1: clamp(Math.floor((body.top    - minY) / step) - 1, 0, rows - 1),
                    cx2: clamp(Math.floor((body.right  - minX - 1) / step) + 2, 0, cols - 1),
                    cy2: clamp(Math.floor((body.bottom - minY - 1) / step) + 1, 0, rows - 1)
                });
            }
        }
        return boxes;
    }

    /**
     * Whether the player's click-to-move search avoids the cell holding (worldX, worldY): inside the
     * berth of a movable NPC body. The goal cell of such a search is blocked, so EasyStar finds no
     * path and the player walks to some other reachable cell instead (overlap walk stand points).
     * fromX/fromY: the player's feet; their cell is never avoided (the search skips the start cell).
     */
    isPlayerAvoidedCell(worldX, worldY, fromX = NaN, fromY = NaN) {
        if (!this.worldGridBounds) return false;
        const { minX, minY, step } = this.worldGridBounds;
        const cx = Math.floor((worldX - minX) / step), cy = Math.floor((worldY - minY) / step);
        if (Number.isFinite(fromX) && Number.isFinite(fromY)
            && cx === Math.floor((fromX - minX) / step) && cy === Math.floor((fromY - minY) / step)) return false;
        return this._npcBerthBoxes().some(b => cx >= b.cx1 && cx <= b.cx2 && cy >= b.cy1 && cy <= b.cy2);
    }

    /**
     * When the player's start cell (sx, sy) lies inside a movable NPC's berth, the nearest walkable
     * cell outside every berth that the feet can walk to in a straight line without crossing an NPC
     * body, as { cx, cy }. null when the start is outside every berth or no such cell is in range
     * (the search then runs as before).
     */
    _berthExitStart(worldX, worldY, sx, sy) {
        if (!this.worldGrid || !this.worldGridBounds) return null;
        const boxes = this._npcBerthBoxes();
        if (!cellInBoxes(sx, sy, boxes)) return null;
        // One covered-retry search asks once per stand candidate from the same feet; reuse the
        // answer for the same feet and start cell within one tick (NPCs and walls do not move
        // inside it).
        const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        const memo = this._berthExitMemo;
        if (memo && memo.x === worldX && memo.y === worldY && memo.sx === sx && memo.sy === sy
            && now - memo.at < 20) return memo.exit;
        const exit = this._berthExitCompute(worldX, worldY, sx, sy, boxes);
        this._berthExitMemo = { x: worldX, y: worldY, sx, sy, at: now, exit };
        return exit;
    }

    _berthExitCompute(worldX, worldY, sx, sy, boxes) {
        const { minX, minY, cols, rows, step } = this.worldGridBounds;
        const isOpen = (cx, cy) => cx >= 0 && cy >= 0 && cx < cols && cy < rows && this.worldGrid[cy][cx] === 0;
        const bodies = this.getNpcBodyRects();
        const cells = cellsOutsideBoxes(sx, sy, boxes, isOpen);
        for (const c of cells) {
            const x = minX + c.cx * step + step / 2, y = minY + c.cy * step + step / 2;
            if (!this.hasWorldPhysicsLineOfSight(worldX, worldY, x, y, 0, 0)) continue;
            // crossesAvoidRect ignores a rect the start is within 6 px of, which is exactly the
            // pressed-against case, so sample the line against the bodies here.
            const len = Math.hypot(x - worldX, y - worldY);
            let through = false;
            for (let s = 2; s < len && !through; s += 2) {
                const px = worldX + (x - worldX) * s / len, py = worldY + (y - worldY) * s / len;
                through = bodies.some(r => px >= r.left && px <= r.right && py >= r.top && py <= r.bottom);
            }
            if (through) continue;
            return { cx: c.cx, cy: c.cy };
        }
        return null;
    }

    /**
     * Temporarily mark grid cells occupied by active (movable) NPCs as avoided
     * on the world pathfinder, so the player routes around them.
     * skipCX/skipCY: grid cell to never avoid (the player's start cell).
     */
    _avoidNPCPositions(skipCX, skipCY) {
        if (!this.worldPathfinder || !this.worldGridBounds || !window.rooms) return;
        for (const { cx1, cy1, cx2, cy2 } of this._npcBerthBoxes()) {
            for (let cy = cy1; cy <= cy2; cy++) {
                for (let cx = cx1; cx <= cx2; cx++) {
                    if (cx === skipCX && cy === skipCY) continue; // never block start cell
                    if (this.worldGrid[cy]?.[cx] === 0) {         // only avoid walkable cells
                        this.worldPathfinder.avoidAdditionalPoint(cx, cy);
                    }
                }
            }
        }
    }

    /**
     * Temporarily mark grid cells occupied by the player and every active NPC
     * body EXCEPT `exceptSprite` as avoided, so a walking NPC can re-plan a
     * detour round whoever is in its way (npc-behavior.js local avoidance).
     * Unlike _avoidNPCPositions (player routing) this also avoids the player's
     * body and skips the walker's own sprite. skipCX/skipCY: never avoid the
     * walker's own start cell.
     */
    _avoidDynamicPositions(exceptSprite, skipCX, skipCY, { includeHeld = false, endCX = -1, endCY = -1, tight = false, laneHalf = null } = {}) {
        if (!this.worldPathfinder || !this.worldGridBounds) return;
        const { minX, minY, cols, rows, step } = this.worldGridBounds;
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        // includeHeld (a stalled needs walk, OFFICE_LIFE_STUCK_RETURN.md): NPC bodies held
        // immovable (seated, using an object) are avoided too; the world grid never has them.
        // Round 7 (game 5439): the clearance ring round a body is soft near the walker's start and
        // goal. With includeHeld a home cell always has the NPC's own chair (and often a seated
        // neighbour) beside it, and their rings closed every cell round the goal, so the search found
        // nothing, fell back to the plain path, and that ran Marek into a player standing on it. A
        // body's own cells stay avoided; only ring cells within END_RING_CELLS of an end are kept open.
        // That softening is for held bodies (chairs, seated or held NPCs) and the player only. A
        // standing NPC keeps its whole ring: local avoidance (_handleBlockerAhead) stops for any
        // movable NPC within AVOID_LANE_HALF_PX (13) of the path, and a ring opened beside one put
        // the path 11 px from Vector, so every re-plan and detour gave the walker the same path it
        // stopped on (m08, docs/achitechture/reviews/return-stall/DIAGNOSIS_M08.md: return_stuck at (506,164)).
        const END_RING_CELLS = 2;
        const nearStart = (cx, cy) => includeHeld && Math.abs(cx - skipCX) <= END_RING_CELLS && Math.abs(cy - skipCY) <= END_RING_CELLS;
        const nearGoal = (cx, cy) => includeHeld && endCX >= 0 && Math.abs(cx - endCX) <= END_RING_CELLS && Math.abs(cy - endCY) <= END_RING_CELLS;
        const nearEnd = (cx, cy) => nearStart(cx, cy) || nearGoal(cx, cy);
        // Near the goal only (never the start, the m08 case) a standing NPC gets the lane rule
        // instead of its whole ring: a ring cell stays avoided only when the walker's box there
        // would overlap his, or the cell is within the lane (AVOID_LANE_HALF_PX 13, plus 1) of his
        // centre on both axes. A standing NPC 20 px from a home with a chair on the far side then
        // no longer closes the home's neighbours and forces the plain path (return stall R2, m1);
        // the 32 px arrival guard (updatePatrol) ends a return walk at once if the lane check stops
        // it close in. The lane width comes from the caller (npc-behavior.js AVOID_LANE_HALF_PX,
        // passed as avoidDynamic.laneHalf) so the two cannot drift; without it the whole ring stays.
        const LANE_PX = (laneHalf ?? 0) + 1;
        const standingRing = (body, wx, wy) => {
            const hw = (exceptSprite?.body?.width || 20) / 2, hh = (exceptSprite?.body?.height || 10) / 2;
            const dx = Math.abs(wx - (body.left + body.right) / 2), dy = Math.abs(wy - (body.top + body.bottom) / 2);
            const overlap = dx < (body.right - body.left) / 2 + hw && dy < (body.bottom - body.top) / 2 + hh;
            return overlap || (dx <= LANE_PX && dy <= LANE_PX);
        };
        // soft: the body's ring (or tight reach) may open near the start and goal. keepRing: the
        // tight tier still rings this body.
        const avoidBody = (body, npc = false, soft = true, keepRing = false) => {
            if (!body || !body.enable || (body.immovable && !(includeHeld && npc))) return;
            if (tight && !keepRing) { avoidTight(body, soft); return; }
            // One cell of clearance either side, as _avoidNPCPositions uses.
            const bx1 = Math.floor((body.left - minX) / step), bx2 = Math.floor((body.right - minX - 1) / step);
            const by1 = Math.floor((body.top - minY) / step), by2 = Math.floor((body.bottom - minY - 1) / step);
            const cx1 = clamp(bx1 - 1, 0, cols - 1);
            const cy1 = clamp(by1 - 1, 0, rows - 1);
            const cx2 = clamp(bx2 + 1, 0, cols - 1);
            const cy2 = clamp(by2 + 1, 0, rows - 1);
            for (let cy = cy1; cy <= cy2; cy++) {
                for (let cx = cx1; cx <= cx2; cx++) {
                    if ((cx === skipCX && cy === skipCY) || (cx === endCX && cy === endCY)) continue;
                    const ring = cx < bx1 || cx > bx2 || cy < by1 || cy > by2;
                    if (ring && soft && nearEnd(cx, cy)) continue;
                    if (ring && !soft && npc && laneHalf !== null && nearGoal(cx, cy) && !nearStart(cx, cy) &&
                        !standingRing(body, minX + cx * step + step / 2, minY + cy * step + step / 2)) continue;
                    if (this.worldGrid[cy]?.[cx] === 0) this.worldPathfinder.avoidAdditionalPoint(cx, cy);
                }
            }
        };
        // tight (the last held-aware re-route before the plain path): avoid exactly the cells whose
        // centre would put the walker's body on the other body (the two half-extents summed), and no
        // clearance ring. The ring (8 px plus the cell rounding) closes a gap two bodies can pass
        // through: a 20x10 body standing mid-way in a 40 px aisle left no route, the search fell back
        // to the plain path, and the walker bumped the standing body for ever (m08, game 9155).
        const mine = exceptSprite?.body;
        const halfW = (mine?.width || 20) / 2, halfH = (mine?.height || 10) / 2;
        // Near the start and goal a soft body (a chair, a seated colleague) avoids only the cells its
        // own box covers, as the ring tier does: a home between two chairs is not sealed (code
        // review R1, M1). A standing NPC keeps its whole reach there: it is wider than the
        // avoidance lane, so the walker is never routed where local avoidance stops it.
        const avoidTight = (body, soft) => {
            const cxMid = (body.left + body.right) / 2, cyMid = (body.top + body.bottom) / 2;
            const bx1 = Math.floor((body.left - minX) / step), bx2 = Math.floor((body.right - minX - 1) / step);
            const by1 = Math.floor((body.top - minY) / step), by2 = Math.floor((body.bottom - minY - 1) / step);
            // Half a cell more than the bodies' reach: a step between two cell centres cuts across the
            // cell between them, so a cell at exactly the reach would clip the body on the way.
            const reachX = (body.right - body.left) / 2 + halfW + step / 2, reachY = (body.bottom - body.top) / 2 + halfH + step / 2;
            const cx1 = clamp(Math.floor((cxMid - reachX - minX) / step), 0, cols - 1), cx2 = clamp(Math.floor((cxMid + reachX - minX) / step), 0, cols - 1);
            const cy1 = clamp(Math.floor((cyMid - reachY - minY) / step), 0, rows - 1), cy2 = clamp(Math.floor((cyMid + reachY - minY) / step), 0, rows - 1);
            for (let cy = cy1; cy <= cy2; cy++) {
                for (let cx = cx1; cx <= cx2; cx++) {
                    if ((cx === skipCX && cy === skipCY) || (cx === endCX && cy === endCY)) continue;
                    const wx = minX + cx * step + step / 2, wy = minY + cy * step + step / 2;
                    if (Math.abs(wx - cxMid) >= reachX || Math.abs(wy - cyMid) >= reachY) continue;
                    const ring = cx < bx1 || cx > bx2 || cy < by1 || cy > by2;
                    if (soft && ring && nearEnd(cx, cy)) continue;
                    if (!soft && ring && laneHalf !== null && nearGoal(cx, cy) && !nearStart(cx, cy) && !standingRing(body, wx, wy)) continue;
                    if (this.worldGrid[cy]?.[cx] === 0) this.worldPathfinder.avoidAdditionalPoint(cx, cy);
                }
            }
        };
        // The player is a blocker too (a needs NPC routes round them). The tight tier keeps the
        // player's ring: a player standing in an aisle still holds the walk up and is passed by the
        // body-block rules (_notePlayerBlock), not stepped round 4 px away (code review R1, m4).
        const pb = window.player?.body;
        if (pb && exceptSprite !== window.player) avoidBody(pb, false, true, true);
        for (const roomId in (window.rooms || {})) {
            const sprites = window.rooms[roomId]?.npcSprites;
            if (!sprites) continue;
            for (const sprite of sprites) {
                if (sprite === exceptSprite) continue;
                avoidBody(sprite.body, true, !!sprite.body?.immovable);
            }
        }
        // A stalled needs walk also routes round chairs. A loose chair is a dynamic body, so the
        // world grid never has it, and one pinned against a desk or a seated colleague's chair
        // cannot be pushed: the walk bumped it, settled and bumped it again (game 5347, Marek
        // north-east of Sanjay's seat). A seated chair may have moved since the grid was built.
        if (includeHeld && Array.isArray(window.chairs)) {
            for (const chair of window.chairs) {
                if (chair && !isGone(chair) && chair.body) avoidBody(chair.body, true);
            }
        }
    }

    /**
     * Find a path via the unified world grid (works across any rooms).
     * Callback receives an array of world {x,y} waypoints, or null on failure.
     * Pass avoidNPCs=true (player only) to route around active NPC bodies.
     * opts.avoidRooms: room ids the path must not enter (the needs room leash, OFFICE_LIFE_PLAN
     * 7.2). Each loaded one except the room whose floor holds the start gets its floor's inner
     * ring avoided for this search only.
     * opts.avoidDynamic = { exceptSprite }: route round the player and every other active NPC
     * body (npc-behavior.js local detour); exceptSprite is the walking NPC's own sprite.
     * includeHeld: true also avoids seated and held (immovable) NPC bodies and every chair,
     * and never avoids the goal cell. tight: true (with includeHeld) swaps the one-cell clearance
     * ring round NPCs and chairs for the walker's exact body reach plus half a cell, so a gap two
     * bodies can pass is not closed; the player keeps the ring.
     */
    findWorldPath(startX, startY, endX, endY, callback, avoidNPCs = false, opts = null) {
        if (!this.worldPathfinder || !this.worldGridBounds) {
            console.warn('⚠️ findWorldPath: world grid not ready');
            callback(null);
            return;
        }
        const { minX, minY, cols, rows, step } = this.worldGridBounds;
        const clamp  = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const toCX   = wx => clamp(Math.floor((wx - minX) / step), 0, cols - 1);
        const toCY   = wy => clamp(Math.floor((wy - minY) / step), 0, rows - 1);
        const toWorld = (cx, cy) => ({
            x: minX + cx * step + step / 2,
            y: minY + cy * step + step / 2
        });

        // Temporarily avoid cells occupied by active NPCs so the player routes
        // around them. Cleared inside the callback once calculate() has run.
        // The grid keeps a body's clearance round every obstacle, so a body
        // can be standing (legally, a few px from a wall or desk) in a cell the
        // grid calls blocked, and EasyStar finds nothing from a blocked start.
        // Start from the nearest walkable cell the body can walk straight to.
        let sx = toCX(startX), sy = toCY(startY);
        if (this.worldGrid[sy]?.[sx] !== 0) {
            const near = this.findNearestWalkableStartCell(startX, startY);
            if (near) { sx = toCX(near.x); sy = toCY(near.y); }
        }

        // A player pressed against a standing NPC is inside her berth, and the search never avoids
        // only the start cell, so all eight neighbours are avoided and EasyStar finds nothing
        // (far tap past a standing NPC). Start from the nearest cell outside every berth instead;
        // the walk's first leg is player -> that cell.
        if (avoidNPCs) {
            const exit = this._berthExitStart(startX, startY, sx, sy);
            if (exit) { sx = exit.cx; sy = exit.cy; }
        }

        if (avoidNPCs) this._avoidNPCPositions(sx, sy);
        const avoidDyn = opts?.avoidDynamic || null;
        if (avoidDyn) this._avoidDynamicPositions(avoidDyn.exceptSprite, sx, sy,
            avoidDyn.includeHeld ? { includeHeld: true, endCX: toCX(endX), endCY: toCY(endY), tight: !!avoidDyn.tight, laneHalf: avoidDyn.laneHalf ?? null } : undefined);
        // Player paths also pay extra to cross "prefer to route around" objects
        // (path-avoid.js). calculate() runs every queued search to the end
        // before it returns, so the costs are cleared straight after it.
        const costed = avoidNPCs ? this._applyPreferAvoidCosts() : 0;

        // Room leash: calculate() runs every queued search to the end before it returns, so the
        // rings are removed in the finally straight after it (never in the callback, which runs a
        // tick later in async mode), cell by cell so the player's NPC-avoid set is kept.
        const ringed = opts?.avoidRooms?.length ? this._avoidRoomRings(opts.avoidRooms, startX, startY) : null;
        // Let an openFor NPC plan through his own shut gate: carve the doorway cells to walkable
        // for this search only. EasyStar reads the grid by reference during calculate(), so the
        // in-place edit is seen without a setGrid(); the finally restores every cell's prior value.
        // The carve itself happens inside the try (just before findPath), so nothing between here
        // and the search can throw with the cells left carved (E-Gate R1 m1).
        const passed = [];   // owned here, filled by the carve before each write (R2 m3)
        // Seated chairs are out of the grid (rebuildWorldGrid), so every search avoids them while
        // seated. A search that then finds nothing runs again without them (opts.ignoreSeated), so
        // no home or seat becomes unreachable; in sync mode the callback runs inside calculate(),
        // so that retry waits until calculate() has returned. The seated cells are blocked with
        // a directional condition that allows no direction, so EasyStar reads it (the length
        // below) only when the search reaches a cell next to one: the rerun runs only when the
        // failed search touched a seated cell (sims tidy R1 m2). The condition goes on the chair
        // body cells only (what a collider must never clip); the padding is an avoid point,
        // which EasyStar's no-corner-cutting test ignores, so a diagonal step past the padding
        // still works as it did before the conditions (R2 m2). opts.keepSeated: chair bodies
        // the walk may end in (the seat being walked to).
        const seatCells = opts?.ignoreSeated ? [] : seatedAvoidCells(seatedAvoidBodies(), this.worldGridBounds,
            this.worldGrid, [{ x: startX, y: startY }, { x: endX, y: endY }], { keep: opts?.keepSeated || [] });
        const probe = { touched: false };
        let padCosted = false;
        const byCondition = seatCells.length > 0 && typeof this.worldPathfinder.setDirectionalCondition === 'function';
        if (byCondition) {
            const none = { get length() { probe.touched = true; return 0; } };
            // A padding avoid point is never entered, so EasyStar never reads anything off it; its
            // extra cost is read for every neighbour a search expands (1 * cost), avoided or not,
            // so a cost whose valueOf flags the probe tells "the search got next to the padding".
            // Without that an untouched failure beside blocking padding would skip the rerun.
            const trip = this.worldPathfinder.setAdditionalPointCost ? { valueOf() { probe.touched = true; return 1; } } : null;
            if (!trip) probe.touched = true;
            for (const { cx, cy, pad } of seatCells) {
                if (pad) {
                    this.worldPathfinder.avoidAdditionalPoint(cx, cy);
                    if (trip) { this.worldPathfinder.setAdditionalPointCost(cx, cy, trip); padCosted = true; }
                } else this.worldPathfinder.setDirectionalCondition(cx, cy, none);
            }
        } else {
            probe.touched = true; // no way to tell: always rerun
            for (const { cx, cy } of seatCells) this.worldPathfinder.avoidAdditionalPoint(cx, cy);
        }
        let retry = false;
        const again = () => this.findWorldPath(startX, startY, endX, endY, callback, avoidNPCs, { ...(opts || {}), ignoreSeated: true });
        this._calcDepth = (this._calcDepth || 0) + 1;
        try {
            if (opts?.passGatesFor) this._carveGatesForPass(opts.passGatesFor, passed);
            this.worldPathfinder.findPath(sx, sy, toCX(endX), toCY(endY), (tilePath) => {
                if (avoidNPCs || avoidDyn) this.worldPathfinder.stopAvoidingAllAdditionalPoints();
                if (!(tilePath?.length > 0) && seatCells.length && probe.touched) { if (this._calcDepth > 0) retry = true; else again(); return; }
                callback(tilePath?.length > 0 ? tilePath.map(p => toWorld(p.x, p.y)) : null);
            });
            this.worldPathfinder.calculate();
        } finally {
            this._calcDepth--;
            if (ringed) for (const { cx, cy } of ringed) this.worldPathfinder.stopAvoidingAdditionalPoint(cx, cy);
            for (const { cx, cy, prev } of passed) { const row = this.worldGrid[cy]; if (row) row[cx] = prev; }
            if (byCondition) this.worldPathfinder.removeAllDirectionalConditions();
            for (const { cx, cy, pad } of seatCells) if (pad || !byCondition) this.worldPathfinder.stopAvoidingAdditionalPoint(cx, cy);
            if (costed || padCosted) this.worldPathfinder.removeAllAdditionalPointCosts();
        }
        if (retry) again();
    }

    /**
     * Avoid the inner floor ring of each loaded room in roomIds, except the room whose floor holds
     * (x, y): an NPC left inside a forbidden room can walk out. Returns the cells avoided. No
     * walkability filter and no cache: doors.js edits the grid in place when a door opens, and an
     * avoid point on a blocked cell does nothing.
     */
    /**
     * Carve the doorway cells of every shut gate `npcId` may pass (door-gates shutGatesFor) to
     * walkable in the world grid, saving each cell's prior value into `saved` (owned by findWorldPath)
     * BEFORE each write, so a throw part-way still leaves findWorldPath's finally able to restore. The grid is edited in place; EasyStar reads it by
     * reference during calculate(), so no setGrid() is needed.
     */
    _carveGatesForPass(npcId, saved = []) {
        if (!this.worldGrid || !this.worldGridBounds) return saved;
        const W = (typeof window !== 'undefined') ? window : {};
        const gates = W.doorGates?.shutGatesFor?.(npcId);
        if (!gates || !gates.length) return saved;
        const seen = new Set();
        for (const gate of gates) {
            for (const { cx, cy } of this._gateOpeningCells(gate)) {
                const key = cx + ',' + cy;
                if (seen.has(key)) continue;
                seen.add(key);
                const row = this.worldGrid[cy];
                if (!row) continue;
                saved.push({ cx, cy, prev: row[cx] });
                row[cx] = 0;
            }
        }
        // A real open keeps the outer corners of a N/S doorway's south edge blocked
        // (applyNSDoorCornerBlocks); so does this carve, or planning could pass a corner the walk
        // cannot use (E-Gate R1 m2). Cells the carve changed back to blocked are re-saved as 'prev'.
        for (const gate of gates) {
            if (gate.side) continue;
            for (const roomId of [gate.roomId, gate.connectedRoom]) {
                const rb = this.roomBounds.get(roomId);
                if (!rb) continue;
                const doorWorldX = rb.worldX + Math.floor((gate.x - rb.worldX) / TILE_SIZE) * TILE_SIZE;
                const doorWorldY = rb.worldY + Math.floor((gate.y - rb.worldY) / TILE_SIZE) * TILE_SIZE;
                const c = this._nsCornerCells(doorWorldX, doorWorldY);
                for (const { cx, cy } of c) {
                    const row = this.worldGrid[cy];
                    if (!row) continue;
                    if (!seen.has(cx + ',' + cy)) { seen.add(cx + ',' + cy); saved.push({ cx, cy, prev: row[cx] }); }
                    row[cx] = 1;
                }
            }
        }
        return saved;
    }

    /** The two corner cells applyNSDoorCornerBlocks blocks for a N/S doorway at this door origin. */
    _nsCornerCells(doorWorldX, doorWorldY) {
        const c = nsDoorCornerCells(this.worldGridBounds, doorWorldX, doorWorldY);
        return [{ cx: c.cx1, cy: c.cy2 }, { cx: c.cx2, cy: c.cy2 }];
    }

    /**
     * The world-grid cells a shut gate's doorway occupies (mirrors carveNSDoorOpening for N/S and
     * carveSideDoorCorridor for a side door). `gate` is a shutGatesFor() record.
     */
    _gateOpeningCells(gate) {
        if (!this.worldGridBounds) return [];
        const { minX, minY, cols, rows, step } = this.worldGridBounds;
        const cells = [];
        if (gate.side) {
            // Side door: the two tiles either side of the boundary; clear the middle rows only,
            // as carveSideDoorCorridor does (top and bottom rows stay blocked).
            const halfTile = TILE_SIZE / 2;
            const top = gate.y - halfTile;
            const { spanLeft, spanWidth } = sideDoorCorridorSpan(gate.x, gate.direction, !!gate.shared);
            const cx1 = Math.max(0, Math.floor((spanLeft - minX) / step));
            const cy1 = Math.max(0, Math.floor((top - minY) / step));
            const cx2 = Math.min(cols - 1, Math.floor((spanLeft + spanWidth - 1 - minX) / step));
            const cy2 = Math.min(rows - 1, Math.floor((top + TILE_SIZE - 1 - minY) / step));
            for (let cy = cy1 + 1; cy <= cy2 - 1; cy++) {
                for (let cx = cx1; cx <= cx2; cx++) cells.push({ cx, cy });
            }
            return cells;
        }
        // N/S door: the same one-tile opening a real open carves (nsDoorOpeningRange), read from each
        // joined room's own bounds (the far room may not be loaded). The wall tile beside the gate
        // stays blocked, as in a rebuild with the door open.
        for (const roomId of [gate.roomId, gate.connectedRoom]) {
            const rb = this.roomBounds.get(roomId);
            if (!rb) continue;
            const tileX = Math.floor((gate.x - rb.worldX) / TILE_SIZE);
            const tileY = Math.floor((gate.y - rb.worldY) / TILE_SIZE);
            const r = nsDoorOpeningRange(this.worldGridBounds, rb.worldX + tileX * TILE_SIZE, rb.worldY + tileY * TILE_SIZE);
            for (let cy = r.cy1; cy <= r.cy2; cy++) {
                for (let cx = r.cx1; cx <= r.cx2; cx++) cells.push({ cx, cy });
            }
        }
        return cells;
    }

    _avoidRoomRings(roomIds, x, y) {
        const rooms = (typeof window !== 'undefined' && window.rooms) || {};
        const out = [];
        for (const id of roomIds) {
            const rect = roomFloorRect(rooms[id], TILE_SIZE);
            if (!rect || onFloor(rect, x, y)) continue;
            for (const c of floorRingCells(rect, this.worldGridBounds)) {
                this.worldPathfinder.avoidAdditionalPoint(c.cx, c.cy);
                out.push(c);
            }
        }
        return out;
    }

    /** Footprints of every "prefer to route around" object in the loaded rooms. */
    getPreferAvoidRects() {
        const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        if (this._avoidRectCache && now - this._avoidRectCache.at < 100) return this._avoidRectCache.rects;
        const sprites = [];
        for (const roomId in (window.rooms || {})) {
            const objs = window.rooms[roomId]?.objects;
            if (objs) for (const k in objs) sprites.push(objs[k]);
        }
        if (Array.isArray(window.chairs)) sprites.push(...window.chairs);
        const rects = collectAvoidRects(sprites);
        this._avoidRectCache = { at: now, rects };
        return rects;
    }

    /** Put AVOID_CELL_COST on the world pathfinder for every avoided cell; returns the count. */
    _applyPreferAvoidCosts() {
        if (!this.worldPathfinder?.setAdditionalPointCost || !this.worldGrid) return 0;
        const cells = avoidCells(this.getPreferAvoidRects(), this.worldGridBounds, this.worldGrid);
        for (const { cx, cy } of cells) this.worldPathfinder.setAdditionalPointCost(cx, cy, AVOID_CELL_COST);
        return cells.length;
    }

    /**
     * Player LOS: hasWorldPhysicsLineOfSight, and the line doesn't cross a
     * "prefer to route around" object (path-avoid.js). `via`: raw route points
     * between the two ends; an object the route goes through anyway is allowed.
     */
    hasPlayerLineOfSight(x1, y1, x2, y2, via = null, opts = null) {
        if (!this.hasWorldPhysicsLineOfSight(x1, y1, x2, y2)) return false;
        if (crossesAvoidRect(x1, y1, x2, y2, this.getPreferAvoidRects(), { via })) return false;
        // NPC bodies: a start pressed against one (feet 5px off her edge from N or S) does not
        // exempt a line that heads into her.
        return !(opts?.avoidNpcs && crossesAvoidRect(x1, y1, x2, y2, this.getNpcBodyRects(), { via, startAway: true }));
    }

    /**
     * Body rects of the NPCs standing in the loaded rooms (visible, enabled, not knocked out).
     * A far tap's walk (core/game.js walkToObjectThenUse) passes { avoidNpcs: true } to
     * hasPlayerLineOfSight, so its straight-line shortcuts do not run into someone the
     * EasyStar route went round (tap pick code review R3 m1).
     */
    getNpcBodyRects() {
        const ko = (typeof window !== 'undefined') ? window.npcHostileSystem : null;
        const out = [];
        for (const roomId in ((typeof window !== 'undefined' && window.rooms) || {})) {
            for (const s of window.rooms[roomId]?.npcSprites || []) {
                const b = s?.body;
                if (!b || !b.enable || s.active === false || s.visible === false || isGone(s)) continue;
                if (ko?.isNPCKO && s.npcId && ko.isNPCKO(s.npcId)) continue;
                out.push({ left: b.left, top: b.top, right: b.right, bottom: b.bottom });
            }
        }
        return out;
    }

    /**
     * Find the nearest walkable cell in the world grid to a world position.
     * Returns the Euclidean-closest walkable cell, or null if none within maxRadius.
     */
    findNearestWalkableWorldCell(worldX, worldY, maxRadius = 8, { avoidSeated = false, accept = null } = {}) {
        if (!this.worldGrid || !this.worldGridBounds) return null;
        const { minX, minY, cols, rows, step } = this.worldGridBounds;

        const centerCX = Math.floor((worldX - minX) / step);
        const centerCY = Math.floor((worldY - minY) / step);
        // avoidSeated: the live grid leaves seated chairs out, so a goal snap marks their cells
        // blocked itself and moves a goal off someone's seat (sims tidy R1 m3)
        const seated = avoidSeated ? seatedBodyCellKeys(seatedAvoidBodies(), this.worldGridBounds) : null;
        // accept: an extra test on a cell centre ({x, y}); a refused cell is skipped like a blocked one
        const open = (cx, cy) => this.worldGrid[cy][cx] === 0 && !(seated && seated.has(`${cx},${cy}`)) &&
            (!accept || accept({ x: minX + cx * step + step / 2, y: minY + cy * step + step / 2 }));

        if (centerCY >= 0 && centerCY < rows && centerCX >= 0 && centerCX < cols &&
            open(centerCX, centerCY)) {
            return { x: minX + centerCX * step + step / 2, y: minY + centerCY * step + step / 2 };
        }

        let best = null, bestDistSq = Infinity;
        for (let r = 1; r <= maxRadius; r++) {
            for (let dy = -r; dy <= r; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
                    const cx = centerCX + dx, cy = centerCY + dy;
                    if (cy < 0 || cy >= rows || cx < 0 || cx >= cols) continue;
                    if (!open(cx, cy)) continue;
                    const wx = minX + cx * step + step / 2;
                    const wy = minY + cy * step + step / 2;
                    const distSq = (wx - worldX) ** 2 + (wy - worldY) ** 2;
                    if (distSq < bestDistSq) { bestDistSq = distSq; best = { x: wx, y: wy }; }
                }
            }
            if (best !== null) break;
        }
        return best;
    }

    /**
     * Where a body standing at (worldX, worldY) should start a path from: the
     * nearest walkable cell it can walk to in a straight line. The grid keeps a
     * body's clearance round every obstacle, so a narrow open gap (behind m01's
     * reception desk, against the back wall) is all blocked cells; the nearest
     * walkable cell there is often on the far side of the desk, and an NPC sent
     * to it walks into the desk and stays (m01: Sarah punched behind her desk).
     * Only the centre line is tested: the gap is narrower than the body-width
     * sweep, and the physics slides the body along an edge it grazes.
     * Falls back to the plain nearest cell when nothing in range has a line.
     */
    findNearestWalkableStartCell(worldX, worldY, maxRadius = 10) {
        if (!this.worldGrid || !this.worldGridBounds) return null;
        const { minX, minY, cols, rows, step } = this.worldGridBounds;
        const centerCX = Math.floor((worldX - minX) / step);
        const centerCY = Math.floor((worldY - minY) / step);
        if (this.worldGrid[centerCY]?.[centerCX] === 0) {
            return { x: minX + centerCX * step + step / 2, y: minY + centerCY * step + step / 2 };
        }

        const candidates = [];
        for (let dy = -maxRadius; dy <= maxRadius; dy++) {
            for (let dx = -maxRadius; dx <= maxRadius; dx++) {
                const cx = centerCX + dx, cy = centerCY + dy;
                if (cy < 0 || cy >= rows || cx < 0 || cx >= cols) continue;
                if (this.worldGrid[cy][cx] !== 0) continue;
                const x = minX + cx * step + step / 2;
                const y = minY + cy * step + step / 2;
                candidates.push({ x, y, d: (x - worldX) ** 2 + (y - worldY) ** 2 });
            }
        }
        candidates.sort((a, b) => a.d - b.d);
        for (const c of candidates) {
            if (this.hasWorldPhysicsLineOfSight(worldX, worldY, c.x, c.y, 0, 0)) {
                return { x: c.x, y: c.y };
            }
        }
        return this.findNearestWalkableWorldCell(worldX, worldY, maxRadius);
    }

    /**
     * Find the walkable cell that is (a) actually reachable from a start position
     * and (b) Euclidean-closest to a desired target world position.
     *
     * Unlike findNearestWalkableWorldCell (which only checks walkability and may
     * return a cell in a disconnected region the player can never path to), this
     * flood-fills the connected component containing the start cell, then picks the
     * reachable cell nearest the target. Used when an exact click target is
     * unreachable so the player walks as close as possible instead of bee-lining.
     *
     * Returns a world {x, y}, or null if no walkable start cell can be found.
     * `accept` (a test on a cell centre {x, y}): only cells it passes are picked, measured centre to
     * target; a refused cell is still walked through. Null when none passes. Without it the pick is as it always was.
     */
    findNearestReachableWorldCell(startX, startY, targetX, targetY, { accept = null } = {}) {
        if (!this.worldGrid || !this.worldGridBounds) return null;
        const { minX, minY, cols, rows, step } = this.worldGridBounds;

        let startCX = Math.floor((startX - minX) / step);
        let startCY = Math.floor((startY - minY) / step);
        if (startCX < 0 || startCX >= cols || startCY < 0 || startCY >= rows) return null;

        // The player's feet often sit in a blocked cell (right against a wall or in
        // a doorway). Snap the flood-fill origin to the nearest walkable cell so we
        // still find a reachable component instead of bailing out (which would let
        // the caller fall back to bee-lining straight at the unreachable target).
        if (this.worldGrid[startCY][startCX] !== 0) {
            const snapped = this.findNearestWalkableWorldCell(startX, startY);
            if (!snapped) return null;
            startCX = Math.floor((snapped.x - minX) / step);
            startCY = Math.floor((snapped.y - minY) / step);
            if (this.worldGrid[startCY][startCX] !== 0) return null;
        }

        const targetCX = (targetX - minX) / step;
        const targetCY = (targetY - minY) / step;

        const visited = new Uint8Array(cols * rows);
        const idx = (cx, cy) => cy * cols + cx;
        const queue = [[startCX, startCY]];
        visited[idx(startCX, startCY)] = 1;

        let best = null, bestDistSq = Infinity;
        // 8-connected flood (grid pathfinder uses diagonals).
        const neighbours = [
            [-1, 0], [1, 0], [0, -1], [0, 1],
            [-1, -1], [-1, 1], [1, -1], [1, 1]
        ];

        const off = accept ? 0.5 : 0;
        for (let head = 0; head < queue.length; head++) {
            const [cx, cy] = queue[head];
            const distSq = (cx + off - targetCX) ** 2 + (cy + off - targetCY) ** 2;
            if (distSq < bestDistSq) {
                const centre = { x: minX + cx * step + step / 2, y: minY + cy * step + step / 2 };
                if (!accept || accept(centre)) {
                    bestDistSq = distSq;
                    best = centre;
                }
            }
            for (const [dx, dy] of neighbours) {
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
                const ni = idx(nx, ny);
                if (visited[ni] || this.worldGrid[ny][nx] !== 0) continue;
                visited[ni] = 1;
                queue.push([nx, ny]);
            }
        }
        return best;
    }

    /**
     * Whether `people` (NPC sprites who won't give way) are all that keeps a start from a goal: on a fresh grid the
     * goal can't be reached with their bodies in it, and can (or the cell beside it) with them left out. Walls and
     * shut doors stay in both. Asked only when a tap found no route (BL1).
     */
    peopleHoldTheWay(startX, startY, goalX, goalY, people) {
        if (!people?.length) return false;
        const reached = (options) => {
            const built = this.buildWorldGrid({ ...options, skipSeated: true });
            if (!built) return null;
            const fresh = Object.create(this);   // the same flood, on that grid
            fresh.worldGrid = built.grid;
            fresh.worldGridBounds = built.bounds;
            const cell = fresh.findNearestReachableWorldCell(startX, startY, goalX, goalY);
            // the flood's pick can be the goal's neighbour (it measures from cell corners)
            return !!cell && Math.hypot(cell.x - goalX, cell.y - goalY) < built.bounds.step * 2;
        };
        return reached({ exclude: people }) === true && reached({}) === false;
    }

    /**
     * Mark a rectangular area as walkable in the world grid.
     * Used when a door is unlocked (removes the door body's blocked cells).
     */
    /**
     * Register and immediately carve a walkable corridor for an opened east/west
     * (side) door.  East/West doors sit inside the shared wall geometry so the
     * grid would otherwise block the path even when the door is open.
     *
     * Spans both the door tile in the current room and the adjacent door tile in
     * the connected room (one TILE_SIZE away in the door direction).
     * The top and bottom rows of the combined span stay blocked to prevent corner clipping.
     */
    /**
     * Forget an opened doorway (a gate door shutting again, door-gates.js): drop it
     * from openDoorways, openNSDoors and openSideDoorCorridors so the next
     * rebuildWorldGrid() bakes the re-enabled door body back in and stops carving
     * the gap. The caller rebuilds the grid.
     *
     * @param {number} worldX - Door sprite centre X (as given to markDoorWalkable)
     * @param {number} worldY - Door sprite centre Y
     * @param {string} direction - Door direction (either room's; N/S and E/W are matched by axis)
     */
    unmarkDoor(worldX, worldY, direction) {
        const ns = direction === 'north' || direction === 'south';
        // openDoorways holds canonical centres: for N/S the sprite centre; for E/W ±16px
        this.openDoorways = this.openDoorways.filter(d => {
            if (ns) return !(d.axis === 'y' && Math.abs(d.cx - worldX) < 2 && Math.abs(d.cy - worldY) < 2);
            return !(d.axis === 'x' && Math.abs(d.cx - worldX) <= 18 && Math.abs(d.cy - worldY) < 2);
        });
        if (ns) {
            // markDoorWalkable stored the top-left of the tile holding the centre, per room
            this.openNSDoors = this.openNSDoors.filter(d =>
                !(worldX - d.worldX >= 0 && worldX - d.worldX < TILE_SIZE &&
                  worldY - d.worldY >= 0 && worldY - d.worldY < TILE_SIZE));
        } else {
            this.openSideDoorCorridors = this.openSideDoorCorridors.filter(c =>
                !(Math.abs(c.worldX - worldX) < 2 && Math.abs(c.worldY - worldY) < 2));
        }
    }

    markSideDoorCorridor(worldX, worldY, direction, shared = false) {
        // `shared`: the door is in a wall column both rooms own, so the doorway is at x itself and the
        // two rooms' calls dedup to one (R4 plan section 5)
        addDoorway(this.openDoorways, { x: worldX, y: worldY, direction, shared: !!shared });
        // Store so rebuildWorldGrid() can reapply after future rebuilds.
        if (!this.openSideDoorCorridors.some(c => c.worldX === worldX && c.worldY === worldY)) {
            this.openSideDoorCorridors.push({ worldX, worldY, direction, ...(shared ? { shared: true } : {}) });
        }
        this._carveSideDoorCorridor(worldX, worldY, direction, !!shared);
    }

    /** Internal: carve the corridor cells without storing (used by rebuild too).
     *
     * Each side of the doorway has a 1×1 tile (32×32 px = 4×4 grid cells at 8 px
     * step). We span BOTH tiles (current room + adjacent room, one TILE_SIZE apart
     * in the door direction) and clear only the middle 2 rows, leaving the top and
     * bottom rows blocked to prevent corner clipping. For a `shared` door (one wall
     * column both rooms stand on) the span is that single tile: see
     * sideDoorCorridorSpan.
     *
     *   BBBBBBBB   ← top row stays blocked  (both tiles)
     *   ........   ← cleared (walkable)
     *   ........   ← cleared (walkable)
     *   BBBBBBBB   ← bottom row stays blocked (both tiles)
     */
    _carveSideDoorCorridor(worldX, worldY, direction, shared = false) {
        if (!this.worldGrid || !this.worldGridBounds) return;
        const c = carveSideDoorCorridor(this.worldGrid, this.worldGridBounds, worldX, worldY, direction, shared);
        this.worldPathfinder?.setGrid(this.worldGrid);
        console.log(`🚪 Side-door corridor carved at (${worldX.toFixed(0)},${worldY.toFixed(0)}) dir=${direction} — cells (${c.cx1},${c.cy1})→(${c.cx2},${c.cy2}), cleared rows ${c.cy1+1}–${c.cy2-1}`);
    }

    /**
     * East/west door opened: copy what a rebuild gives for the door tile's own cells into the live grid.
     * The corridor (markSideDoorCorridor, called first by openDoor and door-gates) owns the carve and keeps
     * its top and bottom guard rows blocked. What is left is the one-cell padding the door's 32 x 32 body
     * put on the floor tile beside it, which a rebuild frees once the body is disabled. Only the corridor
     * rows (the door tile's rows without its first and last) of the padded door tile are copied, from a
     * fresh build, so another body next to the door (a desk) stays blocked, the guard rows and the wall
     * below stay as they are, and a door that still has its body (starts unlocked) stays blocked.
     * (The old carve of a whole tile plus one cell reopened the guard rows and the wall below, R1 m1.)
     */
    _openSideDoorTile(doorWorldX, doorWorldY) {
        const built = this.buildWorldGrid({ skipSeated: true });
        const b = this.worldGridBounds;
        if (!built || built.bounds.minX !== b.minX || built.bounds.minY !== b.minY
            || built.bounds.cols !== b.cols || built.bounds.rows !== b.rows || built.bounds.step !== b.step) return;
        const { minX, minY, cols, rows, step } = b;
        const cx1 = Math.max(0, Math.floor((doorWorldX - minX) / step) - 1);
        const cx2 = Math.min(cols - 1, Math.floor((doorWorldX + TILE_SIZE - 1 - minX) / step) + 1);
        const cy1 = Math.max(0, Math.floor((doorWorldY - minY) / step) + 1);
        const cy2 = Math.min(rows - 1, Math.floor((doorWorldY + TILE_SIZE - 1 - minY) / step) - 1);
        for (let cy = cy1; cy <= cy2; cy++) {
            for (let cx = cx1; cx <= cx2; cx++) this.worldGrid[cy][cx] = built.grid[cy][cx];
        }
        this.worldPathfinder?.setGrid(this.worldGrid);
    }

    /**
     * Re-block the single outermost grid cell on each side of the south (bottom)
     * edge of an opened N/S door opening.  The two interior cells remain walkable;
     * only the very first and very last column of the bottom row are blocked.
     *
     * The opening is one tile wide (nsDoorOpeningRange). The blocked cells are those of
     * nsDoorCornerCells, which lie on the wall tiles' padding either side, so for a door with wall
     * on both sides a rebuild already blocks them and this changes nothing (see nsDoorCornerCells).
     */
    _applyNSDoorCornerBlocks(doorWorldX, doorWorldY) {
        if (!this.worldGrid || !this.worldGridBounds) return;
        const c = applyNSDoorCornerBlocks(this.worldGrid, this.worldGridBounds, doorWorldX, doorWorldY);
        this.worldPathfinder?.setGrid(this.worldGrid);
        console.log(`🚪 N/S door corner blocks applied at (${doorWorldX.toFixed(0)},${doorWorldY.toFixed(0)}) — blocked (${c.cx1},${c.cy2}) and (${c.cx2},${c.cy2})`);
    }

    markWorldCellsWalkable(worldX, worldY, width, height) {
        if (!this.worldGrid || !this.worldGridBounds) return;
        const { minX, minY, cols, rows, step } = this.worldGridBounds;
        const cx1 = Math.max(0, Math.floor((worldX         - minX) / step));
        const cy1 = Math.max(0, Math.floor((worldY         - minY) / step));
        const cx2 = Math.min(cols - 1, Math.ceil((worldX + width  - minX) / step));
        const cy2 = Math.min(rows - 1, Math.ceil((worldY + height - minY) / step));
        for (let cy = cy1; cy <= cy2; cy++) {
            for (let cx = cx1; cx <= cx2; cx++) this.worldGrid[cy][cx] = 0;
        }
        this.worldPathfinder?.setGrid(this.worldGrid);
    }

    /**
     * Physics LOS check that works across ALL loaded rooms.
     * Uses the same immovable-body sources as rebuildWorldGrid(), so walls AND
     * furniture are both tested, with a fat 3-ray sweep (centre line plus ±bodyHalfWidth).
     */
    hasWorldPhysicsLineOfSight(x1, y1, x2, y2, bodyMargin = 2, bodyHalfWidth = 9) {
        const scene = this.scene;
        if (!scene?.physics?.world) return true;

        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy);
        const px = len > 0.001 ? -dy / len : 1;
        const py = len > 0.001 ?  dx / len : 0;

        const rays = [
            { ax: x1,                      ay: y1,                      bx: x2,                      by: y2 },
            { ax: x1 + px * bodyHalfWidth, ay: y1 + py * bodyHalfWidth, bx: x2 + px * bodyHalfWidth, by: y2 + py * bodyHalfWidth },
            { ax: x1 - px * bodyHalfWidth, ay: y1 - py * bodyHalfWidth, bx: x2 - px * bodyHalfWidth, by: y2 - py * bodyHalfWidth },
        ];

        const testBody = (body) => {
            if (!body.enable || gateShowsOpen(body)) return false;
            const left   = body.left   - bodyMargin;
            const right  = body.right  + bodyMargin;
            const top    = body.top    - bodyMargin;
            const bottom = body.bottom + bodyMargin;
            for (const ray of rays) {
                if (_segmentIntersectsAABB(ray.ax, ray.ay, ray.bx, ray.by, left, top, right, bottom)) {
                    if (isDebug()) console.log(`🧱 worldLOS BLOCKED (${left.toFixed(0)},${top.toFixed(0)})→(${right.toFixed(0)},${bottom.toFixed(0)})`);
                    return true;
                }
            }
            return false;
        };

        // Static bodies (Phaser StaticGroups etc.)
        let blocked = false;
        scene.physics.world.staticBodies.iterate(body => {
            if (!blocked && testBody(body)) blocked = true;
        });
        if (blocked) return false;

        // Dynamic-but-immovable bodies: wall strips, furniture, locked doors
        scene.physics.world.bodies.iterate(body => {
            if (!blocked && body.immovable && testBody(body)) blocked = true;
        });

        return !blocked;
    }

    /**
     * Greedy string-pull using hasWorldPhysicsLineOfSight — no roomId needed.
     * Should be used for all player path smoothing.
     * avoidProps (player click-to-move): also keep shortcuts off "prefer to
     * route around" objects the raw route went round (path-avoid.js).
     * losOpts: passed to hasPlayerLineOfSight ({ avoidNpcs } for a far tap's walk).
     */
    smoothWorldPathForPlayer(startX, startY, path, avoidProps = false, losOpts = null) {
        if (!path || path.length <= 1) return path;
        const debug = isDebug();
        const smoothed = [];
        let cx = startX, cy = startY, i = 0;

        while (i < path.length) {
            let farthest = i;
            // A pinned waypoint (a doorway's centre line, path-doorways.js) must
            // be visited, so never look past the next one.
            let limit = path.length - 1;
            for (let k = i; k < path.length; k++) if (path[k].pinned) { limit = k; break; }
            for (let j = limit; j > i; j--) {
                const clear = avoidProps
                    ? this.hasPlayerLineOfSight(cx, cy, path[j].x, path[j].y, path.slice(i, j), losOpts)
                    : this.hasWorldPhysicsLineOfSight(cx, cy, path[j].x, path[j].y);
                if (clear) {
                    farthest = j; break;
                }
            }
            if (debug) {
                const p = path[farthest];
                console.log(`  smooth: (${cx.toFixed(0)},${cy.toFixed(0)}) → [${farthest}](${p.x.toFixed(0)},${p.y.toFixed(0)})`);
            }
            smoothed.push(path[farthest]);
            cx = path[farthest].x; cy = path[farthest].y;
            i = farthest + 1;
        }
        return smoothed.length > 0 ? smoothed : path;
    }

    /**
     * Draw a colour-coded overlay of the unified world grid.
     * Red = blocked, faint green = walkable.
     */
    drawWorldGridDebug(scene) {
        this.clearWorldGridDebug();
        if (!this.worldGrid || !this.worldGridBounds || !scene) {
            console.warn('drawWorldGridDebug: world grid not ready — try window.refreshPathfindingGrid() first');
            return null;
        }
        const { minX, minY, cols, rows, step } = this.worldGridBounds;
        const g = scene.add.graphics();
        g.setDepth(851);
        this._worldGridDebugGraphics = g;

        for (let cy = 0; cy < rows; cy++) {
            for (let cx = 0; cx < cols; cx++) {
                const wx = minX + cx * step;
                const wy = minY + cy * step;
                if (this.worldGrid[cy][cx] === 1) {
                    g.fillStyle(0xff2222, 0.45);
                } else {
                    g.fillStyle(0x22ff44, 0.08);
                }
                g.fillRect(wx + 1, wy + 1, step - 2, step - 2);
            }
        }
        console.log(`🗺️ World grid debug: ${cols}×${rows} @${step}px`);
        return g;
    }

    clearWorldGridDebug() {
        if (this._worldGridDebugGraphics) {
            this._worldGridDebugGraphics.destroy();
            this._worldGridDebugGraphics = null;
        }
    }

    /**
     * Remove the legacy per-room grid overlay, if one is still on screen
     * (window.hidePathfindingGrid calls this alongside clearWorldGridDebug).
     */
    clearGridDebug() {
        if (this._gridDebugGraphics) {
            this._gridDebugGraphics.destroy();
            this._gridDebugGraphics = null;
        }
    }

}

/**
 * Segment vs AABB intersection test (slab method).
 * Returns true if the segment from (x1,y1)→(x2,y2) passes through the
 * rectangle defined by [left,right] × [top,bottom].
 *
 * @private
 */
function _segmentIntersectsAABB(x1, y1, x2, y2, left, top, right, bottom) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let tmin = 0;
    let tmax = 1;

    // X slab
    if (Math.abs(dx) < 1e-9) {
        if (x1 < left || x1 > right) return false;
    } else {
        const tx1 = (left  - x1) / dx;
        const tx2 = (right - x1) / dx;
        tmin = Math.max(tmin, Math.min(tx1, tx2));
        tmax = Math.min(tmax, Math.max(tx1, tx2));
        if (tmin > tmax) return false;
    }

    // Y slab
    if (Math.abs(dy) < 1e-9) {
        if (y1 < top || y1 > bottom) return false;
    } else {
        const ty1 = (top    - y1) / dy;
        const ty2 = (bottom - y1) / dy;
        tmin = Math.max(tmin, Math.min(ty1, ty2));
        tmax = Math.min(tmax, Math.max(ty1, ty2));
        if (tmin > tmax) return false;
    }

    return true;
}

// Export as global for easy access
window.NPCPathfindingManager = NPCPathfindingManager;

/**
 * Console helpers for visualising/debugging the unified world pathfinding grid.
 *
 * Usage:
 *   window.showPathfindingGrid()     // draw world grid overlay (red=blocked, green=walkable)
 *   window.hidePathfindingGrid()     // remove overlay
 *   window.refreshPathfindingGrid()  // rebuild from current physics bodies then redraw
 */
window.showPathfindingGrid = () => {
    const pm    = window.pathfindingManager;
    const scene = pm?.scene;
    if (!pm || !scene) { console.warn('showPathfindingGrid: not ready', { pm: !!pm, scene: !!scene }); return; }
    pm.drawWorldGridDebug(scene);
    console.log('🗺️ World grid overlay shown — red=blocked, green=walkable');
};

window.hidePathfindingGrid = () => {
    const pm = window.pathfindingManager;
    pm?.clearGridDebug();
    pm?.clearWorldGridDebug();
};

window.refreshPathfindingGrid = () => {
    const pm = window.pathfindingManager;
    if (!pm) { console.warn('refreshPathfindingGrid: not ready'); return; }
    pm.rebuildWorldGrid();
    window.showPathfindingGrid();
};
