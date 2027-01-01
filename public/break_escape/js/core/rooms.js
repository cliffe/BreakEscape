/**
 * ROOM MANAGEMENT SYSTEM - SIMPLIFIED DEPTH LAYERING APPROACH
 * ===========================================================
 * 
 * This system implements a simplified depth-based layering approach where all elements
 * use their world Y position + layer offset for depth calculation.
 * 
 * DEPTH CALCULATION PHILOSOPHY:
 * -----------------------------
 * 1. **World Y Position**: All depth calculations are based on the world Y position
 *    of the element (bottom of sprites, room ground level).
 * 
 * 2. **Layer Offsets**: Each element type has a fixed layer offset added to its Y position
 *    to create proper layering hierarchy.
 * 
 * 3. **Room Y Offset**: Room Y position is considered to be 2 tiles south of the actual
 *    room position (where door sprites are positioned).
 * 
 * DEPTH HIERARCHY:
 * ----------------
 * Room Layers (world Y + layer offset):
 * - Floor:     roomWorldY + 0.1
 * - Collision: roomWorldY + 0.15
 * - Walls:     roomWorldY + 0.2
 * - Props:     roomWorldY + 0.3
 * - Other:     roomWorldY + 0.4
 *   (a stacked room's roomWorldY includes seamDepthBias, at most 0.0055: the west room of a shared
 *   wall column paints on top of the east room's copy of it)
 * 
 * Interactive Elements (world Y + layer offset):
 * - Doors:     doorY + 0.45 (between room tiles and sprites)
 * - Door Tops: doorY + 0.55 (above doors, below sprites)
 * - Animated Doors: doorBottomY + 0.45 (bottom Y + door layer offset)
 * - Animated Door Tops: doorBottomY + 0.55 (bottom Y + door top layer offset)
 * - Player:    playerBottomY + 0.5 (dynamic based on Y position)
 * - Objects:   objectBottomY + 0.5 (dynamic based on Y position)
 * 
 * OPTIONAL ELEVATION OVERRIDE FOR PRECISE LAYERING:
 * ----------------------------------------------------
 * Objects can specify an explicit elevation value in their position to override automatic calculation.
 * Depth is always: objectBottomY + 0.5 + elevation. Auto-elevation is non-zero only for back-wall
 * items (top 2 tiles of room). Use position.elevation to force items to render in front of furniture.
 * 
 * Example: 
 * ```json
 * {
 *   "type": "notes",
 *   "name": "Document on Desk",
 *   "position": { "x": 3, "y": 2, "elevation": 32 }
 * }
 * ```
 * 
 * DEPTH CALCULATION CONSISTENCY:
 * ------------------------------
 * ✅ All elements use world Y position + layer offset
 * ✅ Room Y is 2 tiles south of room position
 * ✅ Player and objects use bottom Y position
 * ✅ Simple and consistent across all elements
 */

// Room management system
import {
    TILE_SIZE,
    DOOR_ALIGN_OVERLAP,
    GRID_SIZE,
    INTERACTION_RANGE_SQ,
    INTERACTION_CHECK_INTERVAL,
    GRID_UNIT_WIDTH_TILES,
    GRID_UNIT_HEIGHT_TILES,
    VISUAL_TOP_TILES,
    GRID_UNIT_WIDTH_PX,
    GRID_UNIT_HEIGHT_PX
} from '../utils/constants.js';

// Import the new system modules
import { initializeDoors, createDoorSpritesForRoom, updateDoorSpritesVisibility, openOutdoorJoin, calculateDoorPositionsForRoom } from '../systems/doors.js';
import * as outdoorRoomsLib from '../systems/outdoor-rooms.js';
import { initializeObjectPhysics, setupChairCollisions, setupExistingChairsWithNewRoom, calculateChairSpinDirection, updateSwivelChairRotation, updateSpriteDepth } from '../systems/object-physics.js';
import { initializePlayerEffects, createPlayerBumpEffect, createPlantBumpEffect } from '../systems/player-effects.js';
import { initializeCollision, createWallCollisionBoxes, removeTilesUnderDoor, removeWallTilesForDoorInRoom, removeWallTilesAtWorldPosition } from '../systems/collision.js';
import { NPCPathfindingManager } from '../systems/npc-pathfinding.js';
import NPCSpriteManager from '../systems/npc-sprites.js';
import { resolveObjectField } from '../utils/conditional-text.js';
import { drinkableCupName, isObjectConsumed } from '../systems/consumables.js';
import { deskBoxModeFor, tableBodyBox, isFixedChair, isWalkToChair, chairMotion } from '../systems/desk-footprints.js';
import { blockFor, bodyOfBlock } from '../systems/seat-box.js';
import { chooseAmbient } from '../systems/ambient-choice.js';
import { createRefusalMemo, isKnownLocked } from '../systems/room-load-refusals.js';
import { decorDisplayName, decorTypeKey } from '../utils/decor-names.js';
import { dropHandCursorIfInert, isInertScenarioObject, bindCandleTarget, returnToPlay, isBreakableOnlyObject, bindBreakableTarget } from '../utils/inert-object.js';
import { isGone } from '../utils/phaser-alive.js';
import { foundNotePictureKey, slotFitOffset, isFoundNotePicture } from '../systems/found-note-sprite.js';
import { seededRandom, placeKey, pickSpot } from '../utils/stable-place.js';
import { ownsPoint, stackingWidthTiles, isStackedWidthTiles, seamDepthBias, roomLayerDepths, applySeamHidingFor, restoreSeamHidingFor, seamPairsFor } from '../utils/room-stacking.js';

// Shared wall column paint: the east room's col-0 tiles are hidden (visible=false, alpha 0, never removed) in the
// rows the west room's last column covers, whichever room loaded last and whatever the two rooms' y. Keyed by
// "west>east" so the west room's unload can give them back. Rooms are not unloaded today, so nothing calls
// restoreSeamHiding yet: it is also on window for tests and live proof (window.restoreSeamHiding(westId)).
const seamHides = new Map();

export function restoreSeamHiding(westId) {
    const shown = restoreSeamHidingFor(westId, seamHides);
    // A sloped doorway's wall cut copies the west room's column: hide it while that column is given back
    try { window.hideSlopedCutsFor?.(westId); } catch (error) { console.warn('Sloped door cut hide failed:', error); }
    return shown;
}

export function applySeamHiding(roomId) {
    const hidden = applySeamHidingFor(roomId, window.rooms, window.roomDimensions, seamHides);
    // A sleeping room west of this one draws the shared column again, now that this one has given up its copy
    window.roomDormancy?.onRoomLoaded?.();
    return hidden;
}

// True when the saved inventory (restored on reload) holds this room-map item
function heldInSavedInventory(id) {
    const held = window.gameScenario?.playerInventory;
    return !!id && Array.isArray(held) && held.some(i => i && i.id === id);
}

export let rooms = {};
export let currentRoom = '';
export let currentPlayerRoom = '';
// Track which rooms have been DISCOVERED by the player
// NOTE: "Discovered" means the player has ENTERED the room via door transition.
// This is separate from "revealed" (graphics visible). Rooms can be revealed
// (loaded for graphics/performance) without being discovered (player hasn't entered yet).
// This distinction is important for NPC event triggers like "room_discovered".
export let discoveredRooms = new Set();

// Pathfinding manager for NPC patrol routes
export let pathfindingManager = null;

// Helper function to check if a position overlaps with existing items
function isPositionOverlapping(x, y, roomId, itemSize = TILE_SIZE) {
    const room = rooms[roomId];
    if (!room || !room.objects) return false;
    
    // Check against all existing objects in the room
    for (const obj of Object.values(room.objects)) {
        if (!obj || !obj.active) continue;
        
        // Calculate overlap with some padding
        const padding = TILE_SIZE * 0.5; // Half tile padding
        const objLeft = obj.x - padding;
        const objRight = obj.x + obj.width + padding;
        const objTop = obj.y - padding;
        const objBottom = obj.y + obj.height + padding;
        
        const newLeft = x;
        const newRight = x + itemSize;
        const newTop = y;
        const newBottom = y + itemSize;
        
        // Check for overlap
        if (newLeft < objRight && newRight > objLeft && 
            newTop < objBottom && newBottom > objTop) {
            return true; // Overlap detected
        }
    }
    
    return false; // No overlap
}

// Make discoveredRooms available globally
window.discoveredRooms = discoveredRooms;
let gameRef = null;

// Room data cache - stores room data returned from unlock API to avoid duplicate fetches
const roomDataCache = new Map();
window.roomDataCache = roomDataCache; // Make available for unlock system

// Speculative loads (an NPC walking in, a route pre-load) the server refused with 403: not asked
// for again until the room is unlocked (systems/room-load-refusals.js)
const roomRefusals = createRefusalMemo();
window.clearRoomRefusal = (roomId) => roomRefusals.clear(roomId);
// A room's data arriving (the unlock answer carries it) is the room being unlocked
const cacheSet = roomDataCache.set.bind(roomDataCache);
roomDataCache.set = (roomId, data) => { roomRefusals.clear(roomId); return cacheSet(roomId, data); };

// ===== ITEM POOL MANAGEMENT (PHASE 2 IMPROVEMENTS) =====
// Moved to module level to avoid temporal dead zone errors
// and improve performance (defined once, not on every room load)

/**
 * Manages the collection of available Tiled items organized by type
 * Provides unified interface for finding, reserving, and tracking items
 * 
 * This class centralizes item pool logic to improve maintainability
 * while preserving all existing matching behavior
 */
class TiledItemPool {
    constructor(objectsByLayer, map) {
        this.itemsByType = {};              // Regular items (non-table) indexed by type
        this.tableItemsByType = {};         // Regular table items indexed by type
        this.conditionalItemsByType = {};   // Conditional items indexed by type
        this.conditionalTableItemsByType = {}; // Conditional table items indexed by type
        this.reserved = new Set();          // Track reserved items to prevent reuse
        this.map = map;                     // Store map for tileset lookups
        
        this.populateFromLayers(objectsByLayer);
    }
    
    /**
     * Get image name from Tiled object by looking up its GID in tilesets
     */
    getImageNameFromObject(obj) {
        return getImageNameFromObjectWithMap(obj, this.map);
    }
    
    /**
     * Extract base type from image name (e.g., "phone1" -> "phone")
     */
    extractBaseTypeFromImageName(imageName) {
        if (!imageName) {
            return 'unknown';
        }
        
        // Remove numbers and common suffixes to get base type
        let baseType = imageName.replace(/\d+$/, ''); // Remove trailing numbers
        baseType = baseType.replace(/\.png$/, ''); // Remove .png extension
        
        // Handle special cases where scenario uses plural but items use singular
        if (baseType === 'note') {
            const number = imageName.match(/\d+/);
            if (number) {
                baseType = 'notes' + number[0];
            } else {
                baseType = 'notes';
            }
        }
        
        return baseType;
    }
    
    /**
     * Populate pool from Tiled object layers
     * Indexes items by their base type for efficient lookup
     * 
     * Priority order for matching:
     * 1. Regular items (non-table)
     * 2. Regular table items
     * 3. Conditional items (non-table)
     * 4. Conditional table items
     */
    populateFromLayers(objectsByLayer) {
        this.itemsByType = this.indexByType(objectsByLayer.items || []);
        this.tableItemsByType = this.indexByType(objectsByLayer.table_items || []);
        this.conditionalItemsByType = this.indexByType(objectsByLayer.conditional_items || []);
        this.conditionalTableItemsByType = this.indexByType(objectsByLayer.conditional_table_items || []);
    }
    
    /**
     * Index an array of items by their base type
     * Returns object with baseType as keys and arrays of items as values
     */
    indexByType(items) {
        const indexed = {};
        items.forEach(item => {
            const imageName = this.getImageNameFromObject(item);
            if (imageName && imageName !== 'unknown') {
                const baseType = this.extractBaseTypeFromImageName(imageName);
                if (!indexed[baseType]) {
                    indexed[baseType] = [];
                }
                indexed[baseType].push(item);
            }
        });
        return indexed;
    }
    
    /**
     * Find best matching item for a scenario object
     * Searches in strict priority order:
     * 1. Regular items (items layer)
     * 2. Regular table items (table_items layer)
     * 3. Conditional items (conditional_items layer)
     * 4. Conditional table items (conditional_table_items layer)
     * 
     * This ensures unconditional items are ALWAYS used before conditional items.
     * For multiple requests of the same type, exhausts each layer before moving to next.
     * 
     * Skips reserved items to prevent reuse.
     * Returns the matched item or null if no match found
     * 
     * @param {Object} scenarioObj - The scenario object to match
     * @param {string} [overrideType] - Optional type to search for instead of scenarioObj.type
     */
    findMatchFor(scenarioObj, overrideType = null) {
        const searchType = overrideType || scenarioObj.type;
        
        // Search priority: unconditional layers first, then conditional layers
        const searchOrder = [
            this.itemsByType,              // Regular items
            this.tableItemsByType,         // Regular table items (NEW - CRITICAL FIX)
            this.conditionalItemsByType,   // Conditional items
            this.conditionalTableItemsByType // Conditional table items
        ];
        
        for (const indexedItems of searchOrder) {
            const candidates = indexedItems[searchType] || [];
            
            // Find first unreserved item of matching type
            for (const item of candidates) {
                if (!this.isReserved(item)) {
                    return item;
                }
            }
        }
        
        return null;
    }
    
    /**
     * Reserve an item to prevent it from being used again
     * Creates unique identifier from GID and coordinates
     */
    reserve(tiledItem) {
        const itemId = this.getItemId(tiledItem);
        this.reserved.add(itemId);
    }
    
    /**
     * Check if an item has been reserved
     */
    isReserved(tiledItem) {
        const itemId = this.getItemId(tiledItem);
        return this.reserved.has(itemId);
    }
    
    /**
     * Get all unreserved items across all regular (unconditional) layers
     * Used to process background decoration items that weren't used by scenario
     * 
     * NOTE: Returns BOTH regular items AND regular table items, but NOT conditional items.
     * Conditional items should ONLY be created when explicitly requested by scenario.
     * This ensures conditional items stay hidden until the scenario needs them.
     */
    getUnreservedItems() {
        const unreserved = [];
        
        const collectUnreserved = (indexed) => {
            Object.values(indexed).forEach(items => {
                items.forEach(item => {
                    if (!this.isReserved(item)) {
                        unreserved.push(item);
                    }
                });
            });
        };
        
        // Process both regular items and regular table items
        // Exclude conditional items - they should only appear when scenario explicitly requests them
        collectUnreserved(this.itemsByType);
        collectUnreserved(this.tableItemsByType);
        
        return unreserved;
    }
    
    /**
     * Get a unique identifier for an item based on GID and position
     * @private
     */
    getItemId(tiledItem) {
        return `gid_${tiledItem.gid}_x${tiledItem.x}_y${tiledItem.y}`;
    }
}

/**
 * The map slot a scenario object takes: an "as-type:" position's type first, then a string
 * sprite (falling back to the type), else the object's own type. Shared by placed objects and
 * held gaps, so a gap takes exactly the slot its object took.
 */
function matchScenarioSlot(itemPool, scenarioObj) {
    if (typeof scenarioObj.position === 'string' && scenarioObj.position.startsWith('as-type:')) {
        return itemPool.findMatchFor(scenarioObj, scenarioObj.position.substring(8));
    }
    if (scenarioObj.sprite && typeof scenarioObj.sprite === 'string') {
        return itemPool.findMatchFor(scenarioObj, scenarioObj.sprite)
            || itemPool.findMatchFor(scenarioObj, null);
    }
    return itemPool.findMatchFor(scenarioObj, null);
}

/**
 * Hold the slot a taken object had (roomData.slotGaps, from the server): reserved and marked used
 * as when the object was placed, so it is neither given to a later object nor drawn as decoration.
 */
function holdGapSlot(itemPool, gap, usedItems) {
    const tiledItem = matchScenarioSlot(itemPool, gap);
    if (!tiledItem) return null;
    const imageName = itemPool.getImageNameFromObject(tiledItem);
    usedItems.add(imageName);
    usedItems.add(itemPool.extractBaseTypeFromImageName(imageName));
    itemPool.reserve(tiledItem);
    return tiledItem;
}

/**
 * The room's objects in slot order: each served object with its served index (ids and seeds keyed
 * on it are unchanged), and each gap before the served object at its `at`. A malformed gap is
 * ignored; an `at` past the end goes last.
 */
function slotWalkOrder(objects, gaps) {
    const list = Array.isArray(objects) ? objects : [];
    const valid = (Array.isArray(gaps) ? gaps : []).filter(g => g && typeof g === 'object'
        && typeof g.type === 'string' && Number.isInteger(g.at) && g.at >= 0);
    const before = new Map();
    valid.forEach(g => {
        const at = Math.min(g.at, list.length);
        if (!before.has(at)) before.set(at, []);
        before.get(at).push(g);
    });
    const walk = [];
    for (let i = 0; i <= list.length; i++) {
        (before.get(i) || []).forEach(gap => walk.push({ gap }));
        if (i < list.length) walk.push({ obj: list[i], index: i });
    }
    return walk;
}

// For tests (test/js/slot-keep.test.mjs): the real slot code, no Phaser needed
export const slotKeep = { TiledItemPool, matchScenarioSlot, holdGapSlot, slotWalkOrder };

/**
 * Helper: Apply visual/transform properties from Tiled item to sprite
 * Handles rotation, flipping, and other Tiled-specific properties
 */
function applyTiledProperties(sprite, tiledItem) {
    sprite.setOrigin(0, 0);
    
    // Apply rotation if present
    if (tiledItem.rotation) {
        sprite.setRotation(Phaser.Math.DegToRad(tiledItem.rotation));
    }
    
    // Apply flipping if present
    if (tiledItem.flipX) {
        sprite.setFlipX(true);
    }
    if (tiledItem.flipY) {
        sprite.setFlipY(true);
    }
}

/**
 * Helper: Apply game logic properties from scenario to sprite
 * Stores scenario data and makes sprite interactive
 * 
 * IMPORTANT - KeyPins Normalization:
 * ===================================
 * KeyPins are already normalized by normalizeScenarioKeyPins() in game.js during scenario load.
 * This happens BEFORE any sprites are created, converting 0-100 scale to 25-65 pixel range.
 * 
 * Do NOT normalize keyPins here - it would cause double normalization:
 * - Original: [100, 0, 100, 0]
 * - After 1st normalization (game.js): [65, 25, 65, 25] ✓
 * - After 2nd normalization (here): [51, 35, 51, 35] ✗ WRONG!
 * 
 * The sprite simply receives the already-normalized values from scenarioObj.
 */
function applyScenarioProperties(sprite, scenarioObj, roomId, index) {
    
    sprite.scenarioData = scenarioObj;
    sprite.interactable = true; // Mark scenario items as interactable
    sprite.name = scenarioObj.name;
    sprite.roomId = roomId; // Store the originating room so removal is always sent to the right room
    // Prefer the item's own id (set for server-synced dropped items) so that
    // removeItemFromRoom sends the correct id when the player picks it up.
    sprite.objectId = scenarioObj.id || `${roomId}_${scenarioObj.type}_${index}`;
    sprite.setInteractive({ useHandCursor: true });
    sprite.inertDecor = false;   // authored data: the decor default (dropHandCursorIfInert) no longer applies
    // A scenario object with no observation, text or action is undressed decor: no highlight, no hand
    // cursor, no use pose, nothing on click (utils/inert-object.js). The Object.keys copy below can
    // still set interactable from the data, so the verdict is applied after it.
    const inertScenario = isInertScenarioObject(scenarioObj);
    // Its only player action is a spoil or mend entry (affordance.breakable): live only while one is offered.
    const breakableOnly = !inertScenario && isBreakableOnlyObject(scenarioObj);
    
    // Store all scenario properties for interaction system
    // IMPORTANT: Skip Phaser-internal / placement-reserved properties:
    //   'texture' – Phaser TextureFrame object; overwriting breaks sprite.texture.key.
    //   'x' / 'y' – Phaser world position; scenario coordinates are applied separately
    //               by the room-placement logic (room-relative or table-relative),
    //               so copying them here would overwrite the correctly computed position.
    //               The original values remain accessible via sprite.scenarioData.x/y.
    Object.keys(scenarioObj).forEach(key => {
        if (key === 'texture' || key === 'x' || key === 'y') return;
        sprite[key] = scenarioObj[key];
    });
    
    // Ensure phones are always interactable (override scenario data if needed)
    if (scenarioObj.type === 'phone') {
        sprite.interactable = true;
    }

    if (inertScenario && scenarioObj.snuffable) {
        // A candle with nothing else to it: a tap target only while it is out, judged at tap time (no cursor, no
        // E target, no pick-one entry while lit). Setters are ignored so later writes cannot make a lit one live.
        bindCandleTarget(sprite, scenarioObj, () => window.gameState?.globalVariables);
    } else if (breakableOnly) {
        bindBreakableTarget(sprite, scenarioObj);
    } else if (inertScenario || sprite.interactable === false) {   // `interactable: false` in the data is inert too
        sprite.interactable = false;
        sprite.inertDecor = true;
        if (sprite.input) sprite.input.cursor = undefined;   // the zone stays; only the hand goes
    }
    
    // Log applied data for debugging
    console.log(`Applied scenario data to ${scenarioObj.type}:`, {
        name: scenarioObj.name,
        type: scenarioObj.type,
        takeable: scenarioObj.takeable,
        readable: scenarioObj.readable,
        text: scenarioObj.text,
        observations: scenarioObj.observations,
        keyPins: scenarioObj.keyPins,  // Include keyPins in log
        locked: scenarioObj.locked,
        lockType: scenarioObj.lockType
    });
    
    // Verify keyPins are stored on the sprite
    if (scenarioObj.keyPins) {
        console.log(`✓ keyPins stored on ${roomId}_${scenarioObj.type}: [${sprite.keyPins.join(', ')}]`);
    }
}

/**
 * Helper: Calculate and set depth for sprite based on room position
 * Handles elevation for back-wall items and table items
 */
function setDepthAndStore(sprite, position, roomId, isTableItem = false, scenarioObj = null) {
    // Skip depth calculation for table items - already set in table grouping
    if (!isTableItem) {
        const objectBottomY = sprite.y + sprite.height;
        
        // Use explicit elevation from position object if provided, otherwise auto-calculate
        let elevation;
        if (scenarioObj?.position?.elevation !== undefined) {
            // Explicit elevation override (e.g., items placed on top of tables or furniture)
            elevation = scenarioObj.position.elevation;
        } else {
            // Auto-calculate elevation for items on the back wall (top 2 tiles of room)
            const roomTopY = position.y;
            const backWallThreshold = roomTopY + (2 * TILE_SIZE);
            const itemBottomY = objectBottomY;
            elevation = itemBottomY < backWallThreshold && !northOpenAt(roomId) ? (backWallThreshold - itemBottomY) : 0;
        }
        
        // Every back-wall item lands on the same depth (bottom + elevation = threshold),
        // so break the tie by feet position: a sheet pinned over a board's lower edge
        // draws on top of it. At most 0.064, well under the 1px step between floor rows.
        const wallTieBreak = elevation > 0 ? (objectBottomY - position.y) * 0.001 : 0;
        const objectDepth = objectBottomY + 0.5 + elevation + wallTieBreak;
        sprite.setDepth(objectDepth);
        sprite.elevation = elevation;
    }
    
    // Initially hide the object
    sprite.setVisible(false);
    
    // Store the object
    rooms[roomId].objects[sprite.objectId] = sprite;
}

/**
 * Module-level helper: Get image name from Tiled object
 * Used by both TiledItemPool and other helper functions
 * Note: This function needs to be called with map in context where it's available
 */
function getImageNameFromObjectWithMap(obj, map) {
    if (!map || !map.tilesets) {
        return null;
    }
    
    // Find the tileset that contains this GID
    let tileset = null;
    let localTileId = 0;
    let bestMatch = null;
    let bestMatchIndex = -1;
    
    for (let i = 0; i < map.tilesets.length; i++) {
        const ts = map.tilesets[i];
        const maxGid = ts.tilecount ? ts.firstgid + ts.tilecount : ts.firstgid + 1;
        if (obj.gid >= ts.firstgid && obj.gid < maxGid) {
            // Prefer objects tilesets, and among those, prefer the most recent (highest index)
            if (ts.name === 'objects' || ts.name.includes('objects/') || ts.name.includes('tables/')) {
                if (bestMatchIndex < i) {
                    bestMatch = ts;
                    bestMatchIndex = i;
                    tileset = ts;
                    localTileId = obj.gid - ts.firstgid;
                }
            } else if (!bestMatch) {
                // Fallback to any matching tileset if no objects tileset found
                tileset = ts;
                localTileId = obj.gid - ts.firstgid;
            }
        }
    }
    
    if (tileset && (tileset.name === 'objects' || tileset.name.includes('objects/') || tileset.name.includes('tables/'))) {
        let imageName = null;
        
        if (tileset.images && tileset.images[localTileId]) {
            const imageData = tileset.images[localTileId];
            if (imageData && imageData.name) {
                imageName = imageData.name;
            }
        } else if (tileset.tileData && tileset.tileData[localTileId]) {
            const tileData = tileset.tileData[localTileId];
            if (tileData && tileData.image) {
                const imagePath = tileData.image;
                imageName = imagePath.split('/').pop().replace('.png', '');
            }
        } else if (tileset.name.includes('objects/') || tileset.name.includes('tables/')) {
            imageName = tileset.name.split('/').pop().replace('.png', '');
        }
        
        return imageName;
    }
    
    return null;
}

// A found note drawn with notes5 (the Notepad's picture) shows a loose sheet instead
// (systems/found-note-sprite.js); every other key is unchanged.
function notePicture(key, data) {
    return foundNotePictureKey(key, data, window.gameScenario);
}

// Smaller than the slot the maps drew for them: the swapped note pictures on a notes5 slot, and
// the lockpick case on a 26x30 lockpick slot. Centre it across the slot and stand it on the slot's
// foot, so the depth (sorted on the foot) stays the same. An object with any other sprite of its
// own on such a slot keeps the slot's top-left.
function fitSwappedToSlot(sprite, slotWidth, slotHeight) {
    const key = sprite?.texture?.key;
    if (!isFoundNotePicture(key) && key !== 'lockpick' && key !== 'lockpick_set') return;
    const { dx, dy } = slotFitOffset(slotWidth, slotHeight, sprite.width, sprite.height);
    if (dx || dy) sprite.setPosition(sprite.x + dx, sprite.y + dy);
}

/**
 * Helper: Create sprite from a matched Tiled item and scenario object
 * Combines visual data (position, image) with game logic (properties)
 */
function createSpriteFromMatch(tiledItem, scenarioObj, position, roomId, index, map) {
    // Use the map-aware version of getImageNameFromObject
    const imageName = getImageNameFromObjectWithMap(tiledItem, map);
    // Scenario may override the texture with an explicit sprite key (e.g. "vm-launcher-kali").
    // Position still comes from the Tiled item; only the visual is swapped.
    // spriteVariants can further override the texture based on current global variable state.
    const baseKey = notePicture(scenarioObj.sprite || imageName, scenarioObj);
    const resolvedKey = notePicture(resolveObjectField(scenarioObj, 'sprite', baseKey), scenarioObj);

    // Always create with the base key (guaranteed loaded via Tiled preload).
    // If a spriteVariant resolves to a different key at load time, swap it on-demand below.
    const sprite = gameRef.add.sprite(
        Math.round(position.x + tiledItem.x),
        Math.round(position.y + tiledItem.y - tiledItem.height),
        baseKey
    );
    // A found note on a map's notes5 slot: the smaller sheet sits on the slot's foot
    if (imageName === 'notes5' || imageName === 'lockpick') fitSwappedToSlot(sprite, tiledItem.width, tiledItem.height);

    // The texture a spriteVariants swap returns to when no variant holds: the Tiled item's own
    // picture when the scenario names no sprite (bench_pc's pc6, not its type's "pc")
    sprite.variantBaseKey = baseKey;

    // Animated prop (candle flames): a no-op unless the scenario opts in
    window.applyPropAnimation?.(sprite, baseKey, window.gameScenario);

    // Apply Tiled visual properties (rotation, flipping, etc.)
    applyTiledProperties(sprite, tiledItem);

    // Apply scenario properties (name, type, interactive data)
    applyScenarioProperties(sprite, scenarioObj, roomId, index);

    // Apply the resolved variant texture at load time if it differs from base
    if (resolvedKey !== baseKey) {
        if (!gameRef.textures.exists(resolvedKey)) {
            gameRef.load.image(resolvedKey, `objects/${resolvedKey}.png`);
            gameRef.load.once('complete', () => applyLoadTimeVariantTexture(sprite, resolvedKey));
            gameRef.load.start();
        } else {
            applyLoadTimeVariantTexture(sprite, resolvedKey);
        }
    }

    return sprite;
}

// Place a room object from its scenario position. Tile x/y are room-relative and win
// when present (every authored object). Otherwise a stored px/py is the sprite centre
// in absolute world pixels, the form an NPC put-down or KO drop writes to
// objects_added (room-state-sync.js putDownObject/koDropObject): without this a
// reload rebuilt such an object at a random spot instead of where it was set down
// (NPC carried items slice C, T1/T2 live run). Same centring as the live put-down.
// A px/py is accepted only when the centre lies inside the owning room's rectangle
// (roomPos origin, roomSize from the map); a value outside it (tampered, stored under
// the room an NPC was leaving, or stale after a layout change) keeps the random spot.
function roomPixelSize(map) {
    let width = 10 * TILE_SIZE;   // same fallback as createSpriteAtRandomPosition
    let height = 10 * TILE_SIZE;
    const src = map && (map.json || map.data || map);
    if (src && src.width && src.height) {
        width = src.width * TILE_SIZE;
        height = src.height * TILE_SIZE;
    }
    return { width, height };
}

function applyScenarioObjectPosition(sprite, scenarioPos, roomPos, roomSize) {
    if (!sprite || !scenarioPos || typeof scenarioPos !== 'object') return;
    const hasTile = scenarioPos.x !== undefined || scenarioPos.y !== undefined;
    // A tile value outside the room (tampered or stale) keeps the random spot, as px/py does.
    // Without a room size the tile value is trusted, as before.
    const tileOk = (v, limit) => v === undefined
        || (Number.isFinite(v) && (!roomSize || (v >= 0 && v * TILE_SIZE <= limit)));
    const tilesOk = tileOk(scenarioPos.x, roomSize && roomSize.width)
        && tileOk(scenarioPos.y, roomSize && roomSize.height);
    if (hasTile && !tilesOk) return;
    if (scenarioPos.x !== undefined) sprite.x = Math.round(roomPos.x + scenarioPos.x * TILE_SIZE);
    if (scenarioPos.y !== undefined) sprite.y = Math.round(roomPos.y + scenarioPos.y * TILE_SIZE);
    if (!hasTile && Number.isFinite(scenarioPos.px) && Number.isFinite(scenarioPos.py) && roomSize
        && scenarioPos.px >= roomPos.x && scenarioPos.px <= roomPos.x + roomSize.width
        && scenarioPos.py >= roomPos.y && scenarioPos.py <= roomPos.y + roomSize.height) {
        sprite.x = Math.round(scenarioPos.px - (sprite.displayWidth || 0) / 2);
        sprite.y = Math.round(scenarioPos.py - (sprite.displayHeight || 0) / 2);
    }
}

// The number stream for an object with no set place: the same for every player and load
function placeRandom(obj, roomId, index) {
    const mission = window.breakEscapeConfig?.missionDisplayName || window.gameScenario?.scenario_name;
    return seededRandom(placeKey(mission, roomId, obj, index));
}

/**
 * Helper: Create sprite at random position when no matching Tiled item found
 * Ensures position doesn't overlap with existing items
 * Items are placed within room GU boundaries with proper padding:
 * - 1 tile (32px) from left and right sides
 * - 2 tiles (64px) from top
 * - 2 tiles (64px) + 16px from bottom, plus sprite height to prevent overlap with southern room walls
 */
function createSpriteAtRandomPosition(scenarioObj, position, roomId, index, map) {
    // Get actual room dimensions from the tilemap (shared with the position bound)
    const { width: roomWidth, height: roomHeight } = roomPixelSize(map);

    // Get sprite texture dimensions to calculate proper placement
    let spriteHeight = TILE_SIZE;  // fallback to 1 tile if texture not found
    const baseKey = notePicture(scenarioObj.sprite || scenarioObj.type, scenarioObj);
    const resolvedKey = notePicture(resolveObjectField(scenarioObj, 'sprite', baseKey), scenarioObj);
    // Measure the base texture: a variant depends on game state and on what has loaded, and the
    // spot must not
    const textureKey = baseKey;

    if (gameRef && gameRef.textures && gameRef.textures.exists(textureKey)) {
        const texture = gameRef.textures.get(textureKey);
        if (texture) {
            // Try to get frame dimensions - Phaser 3 textures have frames
            if (texture.frames && Object.keys(texture.frames).length > 0) {
                // Get the first frame (usually '__BASE' or the texture key)
                const frameName = texture.frameNames ? texture.frameNames[0] : Object.keys(texture.frames)[0];
                const frame = texture.frames[frameName];
                if (frame && frame.height) {
                    spriteHeight = frame.height;
                }
            }
            // Fallback: try to get from source directly
            if (spriteHeight === TILE_SIZE && texture.source && texture.source.length > 0) {
                if (texture.source[0].height) {
                    spriteHeight = texture.source[0].height;
                }
            }
        }
    }
    
    // Final fallback: create temporary sprite (not added to scene) to get actual dimensions
    if (spriteHeight === TILE_SIZE && gameRef && gameRef.make) {
        try {
            const tempSprite = gameRef.make.sprite({ key: textureKey, add: false });
            if (tempSprite && tempSprite.height) {
                spriteHeight = tempSprite.height;
            }
        } catch (e) {
            // If sprite creation fails, use fallback
            console.warn(`Could not determine sprite height for ${textureKey}, using fallback ${TILE_SIZE}px`);
        }
    }

    // Apply proper padding based on requirements:
    // - 1 tile (32px) from left and right sides
    // - 2 tiles (64px) from top
    // - 2 tiles (64px) + 16px from bottom, plus sprite height to ensure bottom edge doesn't extend too far
    const paddingX = TILE_SIZE * 1;  // 32px from sides
    const paddingYTop = TILE_SIZE * 2;  // 64px from top
    const paddingYBottom = TILE_SIZE * 2 + 16;  // 64px + 16px from bottom
    
    // Calculate maximum Y position: room bottom - bottom padding - sprite height
    // This ensures the sprite's bottom edge is at least paddingYBottom from the room bottom
    const roomBottom = position.y + roomHeight;
    const maxY = roomBottom - paddingYBottom - spriteHeight;
    const minY = position.y + paddingYTop;
    const availableHeight = maxY - minY;

    // Find a valid position that doesn't overlap with existing items
    const { x: randomX, y: randomY, attempts } = pickSpot(
        placeRandom(scenarioObj, roomId, index),
        { minX: position.x + paddingX, width: roomWidth - paddingX * 2, minY, height: availableHeight },
        (x, y) => isPositionOverlapping(x, y, roomId, TILE_SIZE));

    // Always create with base key (guaranteed loaded); apply resolved variant on-demand below
    const sprite = gameRef.add.sprite(Math.round(randomX), Math.round(randomY), baseKey);
    window.applyPropAnimation?.(sprite, baseKey, window.gameScenario);   // animated prop; no-op unless opted in

    console.log(`Created ${scenarioObj.type} at random position (sprite height: ${spriteHeight}px) - no matching item found (attempts: ${attempts})`);

    // Apply properties
    sprite.setOrigin(0, 0);
    applyScenarioProperties(sprite, scenarioObj, roomId, index);

    // Apply the resolved variant texture at load time if it differs from base
    if (resolvedKey !== baseKey) {
        if (!gameRef.textures.exists(resolvedKey)) {
            gameRef.load.image(resolvedKey, `objects/${resolvedKey}.png`);
            gameRef.load.once('complete', () => applyLoadTimeVariantTexture(sprite, resolvedKey));
            gameRef.load.start();
        } else {
            applyLoadTimeVariantTexture(sprite, resolvedKey);
        }
    }

    return sprite;
}

/**
 * Give a just-made sprite its resolved spriteVariants texture. A prop animation (candle flames)
 * is stopped first: Phaser re-sets the frame from a playing animation every tick, so a variant
 * set while the animation still runs would be painted over.
 */
function applyLoadTimeVariantTexture(sprite, resolvedKey) {
    window.stopPropAnimation?.(sprite);
    sprite.setTexture(resolvedKey);
}

/**
 * Register global_variable_changed listeners to live-update a sprite's texture
 * when its spriteVariants conditions change. Called after sprite is stored in rooms[].
 */
function registerSpriteVariantListeners(sprite, scenarioObj, roomId) {
    if (!Array.isArray(scenarioObj.spriteVariants) || scenarioObj.spriteVariants.length === 0) return;

    // Extract all globalVar names referenced across all condition strings
    const watchedVars = new Set();
    for (const variant of scenarioObj.spriteVariants) {
        if (variant.condition) {
            for (const m of variant.condition.matchAll(/globalVars\.(\w+)/g)) {
                watchedVars.add(m[1]);
            }
        }
    }

    // The texture the sprite was created with (a Tiled match keeps the map's picture), else
    // the scenario's own sprite or type
    const baseKey = sprite.variantBaseKey || notePicture(scenarioObj.sprite || scenarioObj.type, scenarioObj);
    const objectId = sprite.objectId;

    console.log('[spriteVariant] registering listener for', objectId, [...watchedVars]);
    console.log('[spriteVariant] rooms entry at registration:', rooms[roomId]?.objects[objectId]);

    for (const varName of watchedVars) {
        window.eventDispatcher?.on(`global_variable_changed:${varName}`, () => {
            const obj = rooms[roomId]?.objects[objectId];
            const newKey = notePicture(resolveObjectField(scenarioObj, 'sprite', baseKey), scenarioObj);
            console.log('[spriteVariant] event fired for', objectId, 'new texture:', newKey);
            // An animated prop shows `<base>__anim`, so its texture key never equals the base key:
            // its base key counts as the current one, or every unrelated change would restart the flame.
            if (!obj || obj.texture?.key === newKey || obj._animBaseKey === newKey) return;
            // The proximity ghost copied the key once when it was made, so it follows the swap
            // (review R4 nit 2), as the locked screen and the jack look do
            const swap = () => {
                // A swap stops a prop animation; swapping back to the base key restarts it
                window.stopPropAnimation?.(obj);
                obj.setTexture(newKey);
                if (newKey === baseKey) window.applyPropAnimation?.(obj, newKey, window.gameScenario);
                if (typeof obj.proximityGhost?.setTexture === 'function') obj.proximityGhost.setTexture(newKey);
            };
            if (!gameRef.textures.exists(newKey)) {
                gameRef.load.image(newKey, `objects/${newKey}.png`);
                gameRef.load.once('complete', swap);
                gameRef.load.start();
            } else {
                swap();
            }
        });
    }
}

/**
 * Put a scenario object into a table group: the group's item list, the room's objects, and
 * its spriteVariants listeners. Ungrouped scenario objects get their listeners where they are
 * stored (setDepthAndStore callers); grouped ones used to be pushed straight into the group and
 * never got them, so a grouped object kept its first texture until a reload (m02's ward
 * terminal). Depth is still set by the caller and the final group pass; a swap changes only the
 * texture, not the depth or the group order.
 */
function addScenarioItemToTableGroup(group, sprite, type, scenarioObj, roomId) {
    sprite.elevation = 0;
    group.items.push({ sprite, type });
    rooms[roomId].objects[sprite.objectId] = sprite;
    registerSpriteVariantListeners(sprite, scenarioObj, roomId);
}

/** How far above a table's top edge an item's bottom may sit and still count as on its back edge. */
const TABLE_BACK_EDGE_PX = 4;

/**
 * The table an item belongs with. Among tables whose sprite rectangle overlaps the item's, the
 * southmost; with none, a table whose top edge is under the item's bottom (within
 * TABLE_BACK_EDGE_PX). Otherwise null when overlapOnly is set, or the nearest table by centre
 * distance (the old fallback).
 */
function findClosestTable(itemSprite, tableObjects, { overlapOnly = false } = {}) {
    const itemLeft   = itemSprite.x;
    const itemRight  = itemSprite.x + itemSprite.width;
    const itemTop    = itemSprite.y;
    const itemBottom = itemSprite.y + itemSprite.height;

    const overlappingTables = tableObjects.filter(table => {
        const tableLeft   = table.sprite.x;
        const tableRight  = table.sprite.x + table.sprite.width;
        const tableTop    = table.sprite.y;
        const tableBottom = table.sprite.y + table.sprite.height;

        return itemLeft < tableRight && itemRight > tableLeft &&
               itemTop  < tableBottom && itemBottom > tableTop;
    });

    if (overlappingTables.length > 0) {
        let southmostTable = overlappingTables[0];
        for (const table of overlappingTables) {
            if (table.sprite.y > southmostTable.sprite.y) {
                southmostTable = table;
            }
        }
        console.log(`Found overlapping table for item ${itemSprite.name} (${overlappingTables.length} overlap(s), using southmost)`);
        return southmostTable;
    }

    // Resting on a back edge: an item whose bottom is on, or up to TABLE_BACK_EDGE_PX above, a
    // table's top edge, across its width, sits on that table's back edge (room_lw_records'
    // laptops and plants). It counts as on that table, the nearest such edge first, so a swivel
    // chair behind the desk doesn't draw over it.
    let backEdgeTable = null, backEdgeGap = Infinity;
    for (const table of tableObjects) {
        const tableLeft  = table.sprite.x;
        const tableRight = table.sprite.x + table.sprite.width;
        const gap = table.sprite.y - itemBottom;
        if (itemLeft < tableRight && itemRight > tableLeft && gap >= 0 && gap <= TABLE_BACK_EDGE_PX && gap < backEdgeGap) {
            backEdgeTable = table;
            backEdgeGap = gap;
        }
    }
    if (backEdgeTable) {
        console.log(`Found table under the back of item ${itemSprite.name} (gap ${backEdgeGap} px)`);
        return backEdgeTable;
    }

    if (overlapOnly) return null;

    let closestTable = null;
    let closestDistance = Infinity;
    tableObjects.forEach(table => {
        const itemCenterX  = itemSprite.x + itemSprite.width  / 2;
        const itemCenterY  = itemSprite.y + itemSprite.height / 2;
        const tableCenterX = table.sprite.x + table.sprite.width  / 2;
        const tableCenterY = table.sprite.y + table.sprite.height / 2;
        const distance = Math.sqrt(
            Math.pow(itemCenterX - tableCenterX, 2) +
            Math.pow(itemCenterY - tableCenterY, 2)
        );
        if (distance < closestDistance) {
            closestDistance = distance;
            closestTable = table;
        }
    });

    console.log(`Found closest table for item ${itemSprite.name} at distance ${closestDistance}`);
    return closestTable;
}

/** The table group of the table an item overlaps, or null (seat box slice 3: overlap only). */
function overlappingTableGroup(sprite, tableObjects, tableGroups) {
    if (!tableObjects || tableObjects.length === 0) return null;
    const table = findClosestTable(sprite, tableObjects, { overlapOnly: true });
    return table ? (tableGroups.find(g => g.table === table) || null) : null;
}

/**
 * A scenario object that took a Tiled placeholder. A match from table_items or
 * conditional_table_items joins a table group only if its final sprite rectangle (after any
 * explicit position) overlaps a table; otherwise it is stored at its own depth like any
 * ungrouped object, with a warning naming it (seat box slice 3; the lab's cable_note, moved off
 * the desks, used to join the nearest desk's group and draw with it). Returns the group or null.
 */
function placeMatchedScenarioItem({ sprite, isTableItem, sourceLayer, placeholder, scenarioObj,
                                    tableObjects, tableGroups, position, roomId }) {
    const group = isTableItem ? overlappingTableGroup(sprite, tableObjects, tableGroups) : null;
    if (group) {
        sprite.setDepth(group.baseDepth + (group.items.length + 1) * 0.01);
        addScenarioItemToTableGroup(group, sprite, sourceLayer, scenarioObj, roomId);
        return group;
    }
    if (isTableItem) {
        console.warn(`[table group] ${scenarioObj.id || scenarioObj.type} took the ${sourceLayer} placeholder ${placeholder} but overlaps no table: stored at its own depth`);
    }
    setDepthAndStore(sprite, position, roomId, false, scenarioObj);
    registerSpriteVariantListeners(sprite, scenarioObj, roomId);
    return null;
}

/**
 * An unreserved Tiled table_items object (processObject has already given it its own depth).
 * It joins the table it overlaps; with no overlap it is stored as an ordinary item at that depth
 * (seat box slice 3, plan Q4; it used to join the nearest table's group). Returns the group or null.
 */
function placeUnreservedTableItem(result, tableObjects, tableGroups, roomId) {
    const group = overlappingTableGroup(result.sprite, tableObjects, tableGroups);
    if (group) {
        group.items.push(result);
        return group;
    }
    rooms[roomId].objects[result.sprite.objectId] = result.sprite;
    console.log(`[table group] unreserved table item ${result.sprite.name} overlaps no table: stored at its own depth`);
    return null;
}

// ===== END: ITEM POOL MANAGEMENT (PHASE 2 IMPROVEMENTS) =====

// Static tileset props that become 8-direction swivel props at runtime.
// base: rotation texture prefix (frames <base>1..8, ordered S, SW, W, NW, N, NE, E, SE).
// frameNumber: starting frame that matches the static image's facing.
// offsetX/offsetY: shift applied after the texture swap so the starting frame
// lands on the static image's pixels.
// body (optional): collision box {w, h, x, y} in rotation-frame pixels, used in place
// of the generic chair box (bottom third, 5px inset) when that box doesn't fit the prop.
const STATIC_SWIVEL_PROPS = {
    crash_cart1: { base: 'crash-cart-rotate', frameNumber: 1 },
    wheelchair1: { base: 'wheelchair-rotate', frameNumber: 2, offsetX: -11, offsetY: -8 },
    linen_cart1: { base: 'linen-cart-rotate', frameNumber: 1, offsetX: 2, offsetY: -2 },
    // corridor IV stand (the ward's bedside infusion_pump sprites stay static)
    iv_stand1: { base: 'iv-stand-rotate', frameNumber: 1, offsetX: 0, offsetY: -2,
        body: { w: 20, h: 10, x: 3, y: 52 } },
    // frames are 64x63; a bed-sized box round its middle that suits every facing
    bed_empty: { base: 'bed-empty-rotate', frameNumber: 1, offsetX: -13, offsetY: 0,
        body: { w: 40, h: 28, x: 12, y: 26 } },
    // ward drug trolley: 34x47 sprite, frames 48x48 with the south view bottom-centred
    drug_trolley1: { base: 'drug-trolley-rotate', frameNumber: 1, offsetX: -7, offsetY: -1,
        body: { w: 30, h: 12, x: 9, y: 35 } },
    // user, 2026-10-16: wheeled kit and office chairs rotate and collide like the hospital set.
    // PixelLab 8-rotation frames on a padded canvas, the original sprite kept as its own frame
    // (the offsets undo the padding, so the starting frame sits on the static image's pixels).
    instrument_trolley1: { base: 'instrument-trolley-rotate', frameNumber: 2, offsetX: -9, offsetY: -14,
        body: { w: 30, h: 12, x: 13, y: 42 } },
    aes_tool_trolley1: { base: 'tool-trolley-rotate', frameNumber: 1, offsetX: -3, offsetY: -8,
        body: { w: 22, h: 8, x: 5, y: 23 } },
    book_trolley1: { base: 'book-trolley-rotate', frameNumber: 1, offsetX: -5, offsetY: -4,
        body: { w: 32, h: 10, x: 8, y: 37 } },
    'chair-grey-4': { base: 'chair-grey-4-rotate', frameNumber: 1, offsetX: -8, offsetY: -3,
        body: { w: 18, h: 8, x: 11, y: 31 } },
    'chair-darkgray-1': { base: 'chair-darkgray-1-rotate', frameNumber: 1, offsetX: -8, offsetY: -2,
        body: { w: 18, h: 8, x: 11, y: 31 } },
    'chair-grey-1': { base: 'chair-grey-1-rotate', frameNumber: 1, offsetX: -8, offsetY: -1,
        body: { w: 18, h: 8, x: 11, y: 31 } },
    // the darkgray-1 chair in green and speckled grey: frames recoloured from the darkgray set
    // (tools/recolour_chair_rotation.py); offsets line frame 1's base up with the static's
    'chair-darkgreen-1': { base: 'chair-darkgreen-1-rotate', frameNumber: 1, offsetX: -8, offsetY: -1,
        body: { w: 18, h: 8, x: 11, y: 31 } },
    'chair-grey-2': { base: 'chair-grey-2-rotate', frameNumber: 1, offsetX: -7, offsetY: -2,
        body: { w: 18, h: 8, x: 11, y: 31 } },
};

// Define scale factors for different object types
const OBJECT_SCALES = {
    'notes': 0.75,
    'key': 0.75,
    'phone': 1,
    'tablet': 0.75,
    'bluetooth_scanner': 0.7
};

// In-flight loads by room id. Two overlapping loadRoom calls (a route NPC's unlockRoom
// and the player clicking the same door) share one load instead of each fetching and
// loading the room's NPCs. The entry is removed when the load settles, so a failed
// load can be retried.
const roomLoadsInFlight = new Map();

// Function to load a room lazily via API endpoint
async function loadRoom(roomId, opts = {}) {
    if (opts.preview) {
        // Room preload (systems/room-preload.js): off unless the switch says on; a preview is
        // always speculative (quiet 403, never reported as an error)
        if (!window.roomPreload?.enabled?.()) return;
        opts = { ...opts, speculative: true };
    }
    const existing = window.rooms && window.rooms[roomId];
    if (existing) {
        // A preview build that threw part-way left a half-built room: a normal load starts again
        if (existing.buildFailed && !opts.preview) discardFailedRoom(roomId);
        else {
            console.log(`Room ${roomId} is already loaded, skipping reload`);
            return;
        }
    }
    const pending = roomLoadsInFlight.get(roomId);
    if (pending) {
        if (opts.speculative || !pending.speculative) {
            if (!opts.preview || pending.preview || opts.retriedPreview) return pending.load;
            // A preview that joined a plain speculative load (a route NPC's early fetch) shares its
            // answer; if that load ended with no room built (a quiet 403 it was allowed to swallow),
            // the preview asks once for itself, so a room the planner reaches is not lost to the race.
            return pending.load.catch(() => {}).then(() => {
                if (window.rooms && window.rooms[roomId]) return;
                return loadRoom(roomId, { ...opts, retriedPreview: true });
            });
        }
        // A player load that meets a preview waits for it (below) and never fetches twice; the
        // preview moves to the head of the build queue so the door is not held for an idle callback
        // Only the player's own join jumps the queue (S2 R2 n5); an NPC opener waits its turn
        if (pending.preview) window.roomPreload?.promoteBuild?.(roomId, { byPlayer: !opts.byNpc });
        // The player's load joined a speculative one, which may end quietly (a 403 it was
        // allowed to swallow, a skip). Wait for it, then make the player's own request.
        try { await pending.load; } catch (e) { /* the player's own load reports its own */ }
        const built = window.rooms && window.rooms[roomId];
        if (built && !built.buildFailed) {
            if (pending.preview) window.roomDormancy?.wakeOnLoad?.(roomId, { by: opts.byNpc ? 'npc' : 'player' });
            return;
        }
        if (built) discardFailedRoom(roomId);
        return loadRoom(roomId, opts);
    }
    // A preview never rejects: a failed build is logged and marked, and the plan goes on
    const load = opts.preview
        ? loadRoomOnce(roomId, opts).catch((e) => { console.error(`Room preview ${roomId} failed:`, e); })
        : loadRoomOnce(roomId, opts);
    roomLoadsInFlight.set(roomId, { load, speculative: !!opts.speculative, preview: !!opts.preview });
    try {
        return await load;
    } finally {
        if (roomLoadsInFlight.get(roomId)?.load === load) roomLoadsInFlight.delete(roomId);
    }
}

// Drop a room a preview build left half-built, so a normal load can build it again. S3a supplies
// roomDormancy.discardRoom to take its sprites down.
function discardFailedRoom(roomId) {
    console.error(`Room ${roomId} was left half-built by a failed preview; loading it again`);
    window.roomDormancy?.discardRoom?.(roomId);
    delete window.rooms[roomId];
    // The sloped-doorway cuts copy a painter room's column and sit on an owner room: take them down with the room
    window.hideSlopedCutsForDiscarded?.(roomId);
    window.roomPreload?.abandonPreview?.(roomId);
}

async function loadRoomOnce(roomId, { speculative = false, preview = false } = {}) {
    const position = window.roomPositions[roomId];

    if (!position) {
        console.error(`Cannot load room ${roomId}: missing position`);
        return;
    }

    // Check if room is already loaded - prevent reloading
    if (window.rooms && window.rooms[roomId]) {
        console.log(`Room ${roomId} is already loaded, skipping reload`);
        return;
    }

    let roomData;
    let promoted = false;
    let routeRoom = false;

    // Check if roomData is cached (from unlock API response)
    if (preview && roomDataCache.has(roomId)) {
        // The unlock answer already carries this room; the player's own load will use it
        return;
    }
    if (roomDataCache.has(roomId)) {
        console.log(`✅ Using cached room data for ${roomId} (from unlock response)`);
        roomData = roomDataCache.get(roomId);
        roomDataCache.delete(roomId); // Clear from cache after use
    } else {
        // A speculative load (opts.speculative: an NPC walking in, a route pre-load) of a room
        // the client knows is shut, or that the server has just refused, is not sent: the server
        // is right to refuse it and the answer would only be logged as an error
        if (speculative) {
            const known = isKnownLocked(roomId, {
                scenario: window.gameScenario,
                rooms: window.rooms
            });
            if (known || (preview ? window.roomPreload.isRefused(roomId) : roomRefusals.has(roomId))) {
                console.log(`Room ${roomId} is not open yet, not requesting it`);
                return;
            }
        }
        console.log(`Lazy loading room from API: ${roomId}`);
        // Read before the request: an unlock that lands while it is in flight makes a 403 stale
        const refusalGen = preview ? window.roomPreload.reachGeneration() : roomRefusals.generation(roomId);

        try {
            // Fetch room data from server endpoint
            const gameId = window.breakEscapeConfig?.gameId;
            if (!gameId) {
                console.error('Game ID not available in breakEscapeConfig');
                return;
            }

            const url = preview
                ? `/break_escape/games/${gameId}/room/${roomId}?preview=1${window.roomPreload.forced() ? '&preload=1' : ''}`
                : `/break_escape/games/${gameId}/room/${roomId}`;
            const response = await fetch(url);

            if (!response.ok) {
                if (preview && response.status === 403) {
                    // Its own memo, keyed on the reach generation: asked again once a room wakes or unlocks
                    window.roomPreload.noteRefusal(roomId, refusalGen);
                    return;
                }
                if (speculative && response.status === 403) {
                    // "Not yet": the server's answer for a room not open to the player. Asked for again
                    // after it is unlocked (the unlock answer carries the room data).
                    if (roomRefusals.note(roomId, refusalGen)) console.log(`Room ${roomId} is not open yet (403); not asking again until it is unlocked`);
                    return;
                }
                console.error(`Failed to load room ${roomId}: ${response.status} ${response.statusText}`);
                return;
            }

            const data = await response.json();
            roomData = data.room;
            promoted = data.promoted === true;
            routeRoom = data.routeRoom === true;

            if (!roomData) {
                console.error(`No room data returned for ${roomId}`);
                return;
            }

            console.log(`✅ Received room data from API for ${roomId}`);
        } catch (error) {
            console.error(`Error loading room ${roomId}:`, error);
            return;
        }
    }

    // Room preview (paced build, ROOM_PRELOAD_R3 M2/m8). Stage A runs outside the build slot: the
    // NPCs' ink stories and textures are fetched first. Inside the slot only register, create, sync
    // and reveal run (cache hits and synchronous work), one build per idle callback, never while a
    // player load is in flight. The flags go in roomPreload's sets (rooms[id] does not exist yet,
    // and createRoom returns early when it does); roomDormancy.beginBuild (S3a) comes before the
    // room's NPCs register, so their timers and listeners start dormant.
    // A snuffable candle's unlit picture loads before the room is built, so a candle already out is built unlit
    try { await window.candleSnuff?.preloadRoom?.(roomData); } catch (e) { /* cosmetic */ }
    // Art-set props and door styles this room names (systems/art-sets.js), loaded before it is built
    try { await window.ArtSets?.preloadRoom?.(roomData); } catch (e) { /* nothing stands in: a missing prop draws as missing, a missing map fails the build */ }
    // The room's map, if it is not loaded yet (systems/room-maps.js; a failure is reported there)
    let mapReady = false;
    try { mapReady = await window.RoomMaps?.ensureRoomMap?.(roomData); } catch (e) { console.error('Room map check failed:', e); }
    // A registered map that did not load: build and record nothing, so the next approach tries again
    if (!mapReady && window.RoomMaps?.roomMapUrl?.(roomData?.type)) return;
    let releaseSlot = null;
    let slotAt = 0;
    let inSlotMs = 0;
    const rp = window.roomPreload;
    const playerLoading = () => !rp?.isUrgent?.(roomId) && [...roomLoadsInFlight.values()].some(e => !e.speculative);
    if (preview) {
        rp.notePayload(roomId, roomData);
        const fetchAt = performance.now();
        try { await window.npcLazyLoader?.prefetchForRoom?.(roomId, roomData); } catch (e) { /* logged by the loader */ }
        // S2 R2 n3: a failed prefetch is retried here, outside the slot. If it still did not land,
        // skip the preview (a door open loads the room normally) rather than wait on the network
        // inside the build slot.
        if (window.npcLazyLoader?.prefetchIncomplete?.(roomData)) {
            try { await window.npcLazyLoader.prefetchForRoom(roomId, roomData); } catch (e) { /* logged */ }
            if (window.npcLazyLoader.prefetchIncomplete(roomData)) {
                console.warn(`Room preview ${roomId} skipped: its NPC stories did not prefetch`);
                return;
            }
        }
        rp.noteFetchMs(roomId, performance.now() - fetchAt);
        releaseSlot = await rp.acquireBuildSlot(playerLoading, roomId);
        slotAt = performance.now();
        if (releaseSlot.stale) { releaseSlot = null; return; }   // the game was reset while waiting (n4)
    }
    try {
    // An early return after beginBuild must leave nothing dormant or building behind (S3a R1 M6)
    const giveUpPreview = () => {
        window.roomDormancy?.abort?.(roomId);
        rp.abandonPreview(roomId);
    };
    if (preview) {
        if (window.rooms && window.rooms[roomId]) return;
        rp.beginPreview(roomId, { promoted });
        window.roomDormancy?.beginBuild?.(roomId);
    }
    // Load NPCs BEFORE creating room visuals
    // This ensures NPCs are registered before room objects/sprites are created
    if (window.npcLazyLoader && roomData) {
        try {
            await window.npcLazyLoader.loadNPCsForRoom(roomId, roomData);
        } catch (error) {
            console.error(`Failed to load NPCs for room ${roomId}:`, error);
            // Continue with room creation even if NPC loading fails
        }
    }

    if (preview && playerLoading()) {
        // A player load started since the slot was granted: give the slot back and wait for another
        inSlotMs += performance.now() - slotAt;
        const give = releaseSlot;
        releaseSlot = null;
        give();
        releaseSlot = await rp.acquireBuildSlot(playerLoading, roomId);
        slotAt = performance.now();
        if (releaseSlot.stale) { releaseSlot = null; giveUpPreview(); return; }
        if (window.rooms && window.rooms[roomId]) { giveUpPreview(); return; }
    }

    createRoom(roomId, roomData, position);

    // A PC whose owner is already away with the screen locked gets its locked look, silently
    window.screenStates?.syncRoom(roomId);
    // A jack with a device in it shows its plantedSprite (slice 9.3a, network-links.js)
    window.networkLinks?.syncRoom?.(roomId);
    // Plants that can take a held device, and the overlay of a hidden one (plant-hiding.js)
    window.plantHiding?.syncRoom?.(roomId);
    // Coffee machines, water coolers and fridges in the room's decor become interactable (dispensers.js)
    window.dispensers?.syncRoom?.(roomId);
    // The red tint and bolt on a PC, device or jack the player holds by compromise (compromise-marks.js);
    // after the planted look and the hiding, so the bolt is placed on the sprite's final size
    window.compromiseMarks?.syncRoom?.(roomId);
    // A tint_objects colour given before this room was made (object-tints.js)
    window.objectTints?.syncRoom?.(roomId);
    // The sticky note picture on a sign-in PC whose screen shows a note (slice 9.1, 5.3)
    window.postitMarks?.syncRoom(roomId);
    // A door a frustrated NPC propped stays open after a reload (slice 9.2 B, npc-workarounds.js)
    window.npcWorkarounds?.syncRoom?.(roomId);

    // Reveal (make visible) but do NOT mark as discovered
    // The room will only be marked as "discovered" when the player
    // actually enters it via door transition
    if (preview) {
        rp.copyFlags(roomId, window.rooms?.[roomId]);
        // A route room's access runs through its own path, so there is nothing for the first-entry handshake to confirm
        if (routeRoom && window.rooms?.[roomId]) {
            window.rooms[roomId].routeRoom = true;
            delete window.rooms[roomId].unpromoted;
            rp.clearUnpromoted(roomId);
        }
        // The whole reveal body runs, but the player's current room is untouched
        revealRoom(roomId, { setCurrent: false });
        window.roomDormancy?.endBuild?.(roomId);
        rp.endPreview(roomId);
    } else {
        revealRoom(roomId);
        // Built from a preview answer an NPC opener cached: the server has not promoted it, so first entry confirms it
        if (window.roomPreload?.enabled?.() && window.roomPreload.isUnpromoted?.(roomId) && window.rooms?.[roomId]) {
            window.rooms[roomId].unpromoted = true;
        }
        // The plan grows from a room built the normal way too (it never wakes, so afterWake does not run)
        try { window.roomWake?.afterLoad?.(roomId); } catch (e) { console.error('afterLoad preview failed:', e); }
    }
    } catch (error) {
        if (preview) {
            // Marked first: endBuild sees buildFailed and takes the half-built room down instead of waking it.
            // A room that exists but was not finished stays in rooms[] marked, so a joining player loads it again.
            // A throw after endBuild ran (endPreview) leaves a finished room parked: abort would un-park it, so it
            // only runs while the build was still open (S3a R2 N4)
            const stillBuilding = window.roomDormancy?.isBuilding?.(roomId) === true;
            if (window.rooms?.[roomId]) rp.markFailed(roomId, window.rooms[roomId]);
            else rp.abandonPreview(roomId);
            try { window.roomDormancy?.endBuild?.(roomId); } catch (e) { /* the build already failed */ }
            if (stillBuilding) { try { window.roomDormancy?.abort?.(roomId); } catch (e) { /* nothing left to clear */ } }
        }
        throw error;
    } finally {
        if (releaseSlot) {
            if (preview) rp.noteBuildMs(roomId, inSlotMs + performance.now() - slotAt);
            releaseSlot();
        }
    }
}

export function initializeRooms(gameInstance) {
    gameRef = gameInstance;
    console.log('Initializing rooms');
    resetOutdoorState();
    rooms = {};
    window.rooms = rooms; // Ensure window.rooms references the same object
    window.doorGates?.reset?.(); // gate doors belong to the previous scenario's sprites
    window.roomDormancy?.reset?.();
    window.roomPreload?.reset?.(); // room preload: forget the last game and read the switch once, now the scenario is set
    currentRoom = '';
    currentPlayerRoom = '';
    window.currentPlayerRoom = '';
    window.lastPlayerRoom = '';
    
    // Clear discovered rooms on scenario load
    // This ensures "first visit" detection works correctly for NPC events
    discoveredRooms = new Set();
    // Update global reference
    window.discoveredRooms = discoveredRooms;
    
    // Calculate room positions for lazy loading
    window.roomPositions = calculateRoomPositions(gameInstance);
    console.log('Room positions calculated for lazy loading');
    // Who owns a point, for systems that must not import this module (the east room owns a shared column)
    window.roomOwnsPoint = (id, x, y) => ownsPoint(id, x, y, window.rooms, window.roomDimensions);
    // Paint-order bias for a room's wall-depth parts (side doors), the same one its tile layers get
    window.applySeamHiding = applySeamHiding;
    window.restoreSeamHiding = restoreSeamHiding;
    // The seams a room takes part in (west/east ids and shared rows), for the sloped doorway's wall cut
    window.seamPairsForRoom = (id) => seamPairsFor(id, window.rooms, window.roomDimensions);
    window.roomSeamBias = (id) => {
        const pos = window.rooms?.[id]?.position ?? window.roomPositions?.[id];
        return seamDepthBias(window.roomDimensions?.[id]?.widthTiles, pos?.x);
    };
    // A room's tile-layer depths (floor ... other), for the sloped doorway's open threshold
    window.roomLayerDepthsFor = (id) => {
        const pos = window.rooms?.[id]?.position ?? window.roomPositions?.[id];
        const w = window.roomDimensions?.[id]?.widthTiles;
        return pos && w ? roomLayerDepths(w, pos) : null;
    };

    // Initialize the new system modules
    initializeDoors(gameInstance, rooms);
    initializeObjectPhysics(gameInstance, rooms);
    initializePlayerEffects(gameInstance, rooms);
    initializeCollision(gameInstance, rooms);
    
    // Initialize pathfinding manager for NPC patrol routes
    pathfindingManager = new NPCPathfindingManager(gameInstance);
    window.pathfindingManager = pathfindingManager;
}

// Door validation is now handled by the sprite-based door system
export function validateDoorsByRoomOverlap() {
    console.log('Door validation is now handled by the sprite-based door system');
}

// Calculate world bounds
export function calculateWorldBounds(gameInstance) {
    console.log('Calculating world bounds');
    const gameScenario = window.gameScenario;
    if (!gameScenario || !gameScenario.rooms) {
        console.error('Game scenario not loaded properly');
        return {
            x: -1800,
            y: -1800,
            width: 3600,
            height: 3600
        };
    }

    let minX = -1800, minY = -1800, maxX = 1800, maxY = 1800;
    
    // Check all room positions to determine world bounds
    const roomPositions = calculateRoomPositions(gameInstance);
    Object.entries(gameScenario.rooms).forEach(([roomId, room]) => {
        const position = roomPositions[roomId];
        if (position) {
            // Get actual room dimensions
            const map = gameInstance.cache.tilemap.get(room.type);
            let roomWidth = 800, roomHeight = 600; // fallback
            
            if (map) {
                let width, height;
                if (map.json) {
                    width = map.json.width;
                    height = map.json.height;
                } else if (map.data) {
                    width = map.data.width;
                    height = map.data.height;
                } else {
                    width = map.width;
                    height = map.height;
                }
                
                if (width && height) {
                    roomWidth = width * TILE_SIZE;   // tile width is TILE_SIZE
                    roomHeight = height * TILE_SIZE; // tile height is TILE_SIZE
                }
            }
            
            minX = Math.min(minX, position.x);
            minY = Math.min(minY, position.y);
            maxX = Math.max(maxX, position.x + roomWidth);
            maxY = Math.max(maxY, position.y + roomHeight);
        }
    });

    // Add some padding
    const padding = 200;
    return {
        x: minX - padding,
        y: minY - padding,
        width: (maxX - minX) + (padding * 2),
        height: (maxY - minY) + (padding * 2)
    };
}

// ============================================================================
// GRID UNIT CONVERSION FUNCTIONS
// ============================================================================

/**
 * Convert tile dimensions to grid units
 *
 * Grid units are the base stacking size: 5 tiles wide × 4 tiles tall
 * (excluding top 2 visual wall tiles)
 *
 * @param {number} widthTiles - Room width in tiles
 * @param {number} heightTiles - Room height in tiles (including visual wall)
 * @returns {{gridWidth: number, gridHeight: number}}
 */
function tilesToGridUnits(widthTiles, heightTiles) {
    const gridWidth = Math.floor(widthTiles / GRID_UNIT_WIDTH_TILES);

    // Subtract visual top wall tiles before calculating grid height
    const stackingHeightTiles = heightTiles - VISUAL_TOP_TILES;
    const gridHeight = Math.floor(stackingHeightTiles / GRID_UNIT_HEIGHT_TILES);

    return { gridWidth, gridHeight };
}

/**
 * Convert grid coordinates to world position
 *
 * Grid coordinates are positions in grid unit space.
 * This converts them to pixel world coordinates.
 *
 * @param {number} gridX - Grid X coordinate
 * @param {number} gridY - Grid Y coordinate
 * @returns {{x: number, y: number}}
 */
function gridToWorld(gridX, gridY) {
    return {
        x: gridX * GRID_UNIT_WIDTH_PX,
        y: gridY * GRID_UNIT_HEIGHT_PX
    };
}

/**
 * Convert world position to grid coordinates
 *
 * @param {number} worldX - World X position in pixels
 * @param {number} worldY - World Y position in pixels
 * @returns {{gridX: number, gridY: number}}
 */
function worldToGrid(worldX, worldY) {
    return {
        gridX: Math.floor(worldX / GRID_UNIT_WIDTH_PX),
        gridY: Math.floor(worldY / GRID_UNIT_HEIGHT_PX)
    };
}

/**
 * Align a world position to the nearest grid boundary
 *
 * Uses Math.floor for consistent rounding of negative numbers
 * (always rounds toward negative infinity)
 *
 * @param {number} worldX - World X position
 * @param {number} worldY - World Y position
 * @returns {{x: number, y: number}}
 */
function alignToGrid(worldX, worldY) {
    // Use floor for consistent rounding of negative numbers
    const gridX = Math.floor(worldX / GRID_UNIT_WIDTH_PX);
    const gridY = Math.floor(worldY / GRID_UNIT_HEIGHT_PX);

    return {
        x: gridX * GRID_UNIT_WIDTH_PX,
        y: gridY * GRID_UNIT_HEIGHT_PX
    };
}

/**
 * Extract room dimensions from Tiled JSON data
 *
 * Reads the tilemap to get room size and calculates:
 * - Tile dimensions
 * - Pixel dimensions
 * - Grid units
 * - Stacking height (for positioning calculations)
 *
 * @param {string} roomId - Room identifier
 * @param {Object} roomData - Room data from scenario
 * @param {Phaser.Game} gameInstance - Game instance for accessing tilemaps
 * @returns {Object} Dimension data
 */
function getRoomDimensions(roomId, roomData, gameInstance) {
    const map = gameInstance.cache.tilemap.get(roomData.type);

    let widthTiles, heightTiles;

    // Try different ways to access tilemap data
    if (map && map.json) {
        widthTiles = map.json.width;
        heightTiles = map.json.height;
    } else if (map && map.data) {
        widthTiles = map.data.width;
        heightTiles = map.data.height;
    } else {
        // Fallback to standard room size
        console.warn(`Could not read dimensions for ${roomId}, using default 10×10`);
        widthTiles = 10;
        heightTiles = 10;
    }

    // Calculate grid units
    const { gridWidth, gridHeight } = tilesToGridUnits(widthTiles, heightTiles);

    // Calculate pixel dimensions
    const widthPx = widthTiles * TILE_SIZE;
    const heightPx = heightTiles * TILE_SIZE;
    const stackingHeightPx = (heightTiles - VISUAL_TOP_TILES) * TILE_SIZE;
    // Sheets 11, 16 and 21 tiles wide are placed as if one tile narrower, sharing their last wall column
    // with the room to their east (utils/room-stacking.js). Everything else: stackingWidthPx === widthPx.
    const stackingWidthPx = stackingWidthTiles(widthTiles) * TILE_SIZE;
    const sharedEastWall = isStackedWidthTiles(widthTiles);

    return {
        widthTiles,
        heightTiles,
        widthPx,
        heightPx,
        stackingWidthPx,
        sharedEastWall,
        stackingHeightPx,
        gridWidth,
        gridHeight
    };
}

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate that a room's dimensions are multiples of grid units
 *
 * @param {string} roomId - Room identifier
 * @param {Object} dimensions - Room dimensions from getRoomDimensions
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateRoomSize(roomId, dimensions) {
    const errors = [];

    // Check if width is multiple of grid unit width
    // (a remainder of 1 is allowed: 11, 16 and 21 tile sheets share their last wall column with the east room)
    const widthRemainder = dimensions.widthTiles % GRID_UNIT_WIDTH_TILES;
    if (widthRemainder !== 0 && widthRemainder !== 1) {
        errors.push(`Room ${roomId} width ${dimensions.widthTiles} tiles is not a multiple of ${GRID_UNIT_WIDTH_TILES} (grid unit width), or one more for a shared east wall. Remainder: ${widthRemainder} tiles`);
    }

    // Check if stacking height is multiple of grid unit height
    const stackingHeightTiles = dimensions.heightTiles - VISUAL_TOP_TILES;
    const heightRemainder = stackingHeightTiles % GRID_UNIT_HEIGHT_TILES;
    if (heightRemainder !== 0) {
        errors.push(`Room ${roomId} stacking height ${stackingHeightTiles} tiles is not a multiple of ${GRID_UNIT_HEIGHT_TILES} (grid unit height). Remainder: ${heightRemainder} tiles`);
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

/**
 * Validate that all room positions are grid-aligned
 *
 * @param {Object} positions - Map of roomId -> {x, y}
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateGridAlignment(positions) {
    const errors = [];

    Object.entries(positions).forEach(([roomId, pos]) => {
        // Check X alignment
        const xRemainder = pos.x % GRID_UNIT_WIDTH_PX;
        if (xRemainder !== 0) {
            errors.push(`Room ${roomId} X position ${pos.x} is not grid-aligned (remainder: ${xRemainder}px, should be multiple of ${GRID_UNIT_WIDTH_PX}px)`);
        }

        // Check Y alignment
        const yRemainder = pos.y % GRID_UNIT_HEIGHT_PX;
        if (yRemainder !== 0) {
            errors.push(`Room ${roomId} Y position ${pos.y} is not grid-aligned (remainder: ${yRemainder}px, should be multiple of ${GRID_UNIT_HEIGHT_PX}px)`);
        }
    });

    return {
        valid: errors.length === 0,
        errors
    };
}

/**
 * Check if two rooms overlap
 *
 * @param {string} roomId1 - First room ID
 * @param {string} roomId2 - Second room ID
 * @param {Object} positions - Map of roomId -> {x, y}
 * @param {Object} dimensions - Map of roomId -> dimensions
 * @returns {boolean} True if rooms overlap
 */
function roomsOverlap(roomId1, roomId2, positions, dimensions) {
    const pos1 = positions[roomId1];
    const dim1 = dimensions[roomId1];
    const pos2 = positions[roomId2];
    const dim2 = dimensions[roomId2];

    // Check for overlap using AABB (Axis-Aligned Bounding Box) collision
    const overlap = !(
        pos1.x + (dim1.stackingWidthPx ?? dim1.widthPx) <= pos2.x ||
        pos2.x + (dim2.stackingWidthPx ?? dim2.widthPx) <= pos1.x ||
        pos1.y + dim1.stackingHeightPx <= pos2.y ||
        pos2.y + dim2.stackingHeightPx <= pos1.y
    );

    return overlap;
}

/**
 * Validate that no rooms overlap
 *
 * @param {Object} positions - Map of roomId -> {x, y}
 * @param {Object} dimensions - Map of roomId -> dimensions
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateNoOverlaps(positions, dimensions) {
    const errors = [];
    const roomIds = Object.keys(positions);

    // Check each pair of rooms
    for (let i = 0; i < roomIds.length; i++) {
        for (let j = i + 1; j < roomIds.length; j++) {
            const roomId1 = roomIds[i];
            const roomId2 = roomIds[j];

            if (roomsOverlap(roomId1, roomId2, positions, dimensions)) {
                const pos1 = positions[roomId1];
                const pos2 = positions[roomId2];
                errors.push(`Rooms ${roomId1} and ${roomId2} overlap! ${roomId1} at (${pos1.x}, ${pos1.y}), ${roomId2} at (${pos2.x}, ${pos2.y})`);
            }
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

/**
 * Validate all room layout constraints
 *
 * @param {Object} dimensions - Map of roomId -> dimensions
 * @param {Object} positions - Map of roomId -> {x, y}
 * @returns {{valid: boolean, errors: string[], warnings: string[]}}
 */
function validateRoomLayout(dimensions, positions) {
    const errors = [];
    const warnings = [];

    console.log('\n=== Validating Room Layout ===');

    // Validate room sizes
    console.log('Validating room sizes...');
    Object.entries(dimensions).forEach(([roomId, dim]) => {
        const result = validateRoomSize(roomId, dim);
        if (!result.valid) {
            warnings.push(...result.errors); // Size issues are warnings, not errors
        }
    });

    // Validate grid alignment
    console.log('Validating grid alignment...');
    const alignmentResult = validateGridAlignment(positions);
    if (!alignmentResult.valid) {
        errors.push(...alignmentResult.errors);
    }

    // Validate no overlaps
    console.log('Validating room overlaps...');
    const overlapResult = validateNoOverlaps(positions, dimensions);
    if (!overlapResult.valid) {
        errors.push(...overlapResult.errors);
    }

    const valid = errors.length === 0;

    console.log(`Validation ${valid ? 'PASSED' : 'FAILED'}`);
    if (warnings.length > 0) {
        console.log(`${warnings.length} warnings:`);
        warnings.forEach(w => console.warn(`  ⚠️  ${w}`));
    }
    if (errors.length > 0) {
        console.log(`${errors.length} errors:`);
        errors.forEach(e => console.error(`  ❌ ${e}`));
    }

    return { valid, errors, warnings };
}

// ============================================================================
// ROOM POSITIONING FUNCTIONS
// ============================================================================

/**
 * Position a single room to the north of current room
 */
function positionNorthSingle(currentRoom, connectedRoom, currentPos, dimensions) {
    const currentDim = dimensions[currentRoom];
    const connectedDim = dimensions[connectedRoom];

    const y = currentPos.y - connectedDim.stackingHeightPx;

    // When rooms have different widths, align edges to match door placement parity.
    // Door sprites use (gridX + gridY) % 2 of each room to pick NW (left) or NE (right) corner.
    // For both rooms to produce the same absolute door X, they must share that edge:
    //   even sum → left-align (both door sprites at roomX + 1.5 tiles)
    //   odd sum  → right-align (both door sprites at roomX + width - 1.5 tiles)
    // For equal-width rooms this is identical to centering.
    let x;
    if (currentDim.stackingWidthPx !== connectedDim.stackingWidthPx) {
        const gridCoords = worldToGrid(currentPos.x, currentPos.y);
        const sum = gridCoords.gridX + gridCoords.gridY;
        const useRightSide = ((sum % 2) + 2) % 2 === 1;
        x = useRightSide
            ? currentPos.x + currentDim.stackingWidthPx - connectedDim.stackingWidthPx
            : currentPos.x;
    } else {
        x = currentPos.x;
    }

    return alignToGrid(x, y);
}

/**
 * Position multiple rooms to the north of current room
 * CRITICAL: Ensures all connected rooms have at least 1 GU overlap with current room's edge
 */
function positionNorthMultiple(currentRoom, connectedRooms, currentPos, dimensions) {
    const currentDim = dimensions[currentRoom];
    const positions = {};

    // Calculate total width of all connected rooms
    const totalWidth = connectedRooms.reduce((sum, roomId) => {
        return sum + dimensions[roomId].stackingWidthPx;
    }, 0);

    // Calculate starting X position to center the group over current room
    const groupStartX = currentPos.x + (currentDim.stackingWidthPx - totalWidth) / 2;

    // Align the starting position to grid
    let alignedStartX = alignToGrid(groupStartX, 0).x;

    // CRITICAL: Ensure each room has at least 1 GU overlap with parent room
    // After grid alignment, check if all rooms will have minimum overlap
    const minOverlap = GRID_UNIT_WIDTH_PX;

    // Check first room overlap
    const firstDim = dimensions[connectedRooms[0]];
    const firstRoomEnd = alignedStartX + firstDim.stackingWidthPx;
    const firstOverlap = Math.min(firstRoomEnd, currentPos.x + currentDim.stackingWidthPx) - Math.max(alignedStartX, currentPos.x);

    if (firstOverlap < minOverlap) {
        // First room doesn't have enough overlap, shift group to the right
        alignedStartX = currentPos.x - firstDim.stackingWidthPx + minOverlap;
        alignedStartX = alignToGrid(alignedStartX, 0).x;
    }

    // Check last room overlap (after potential adjustment for first room)
    const lastRoomStartX = alignedStartX + totalWidth - dimensions[connectedRooms[connectedRooms.length - 1]].stackingWidthPx;
    const lastRoomEndX = alignedStartX + totalWidth;
    const lastOverlap = Math.min(lastRoomEndX, currentPos.x + currentDim.stackingWidthPx) - Math.max(lastRoomStartX, currentPos.x);

    if (lastOverlap < minOverlap) {
        // Last room doesn't have enough overlap, shift group to the left
        const lastDim = dimensions[connectedRooms[connectedRooms.length - 1]];
        alignedStartX = currentPos.x + currentDim.stackingWidthPx - totalWidth - lastDim.stackingWidthPx + minOverlap;
        alignedStartX = alignToGrid(alignedStartX, 0).x;
    }

    // Position each room side-by-side starting from adjusted aligned position
    let currentX = alignedStartX;

    connectedRooms.forEach(roomId => {
        const connectedDim = dimensions[roomId];

        // Calculate Y position based on room's stacking height
        const roomY = currentPos.y - connectedDim.stackingHeightPx;
        const alignedY = alignToGrid(0, roomY).y;

        positions[roomId] = { x: currentX, y: alignedY };

        // Move X position for next room
        currentX += connectedDim.stackingWidthPx;
    });

    return positions;
}

/**
 * Position a single room to the south of current room
 */
function positionSouthSingle(currentRoom, connectedRoom, currentPos, dimensions) {
    const currentDim = dimensions[currentRoom];
    const connectedDim = dimensions[connectedRoom];

    const y = currentPos.y + currentDim.stackingHeightPx;

    // Same parity-based edge alignment as positionNorthSingle — see comment there,
    // except the parity is taken at the SHARED wall (the current room's bottom
    // edge, where its south door sprite picks its side), not at the current
    // room's origin. For the north case the shared wall is the origin, so the
    // two already agree there.
    let x;
    if (currentDim.stackingWidthPx !== connectedDim.stackingWidthPx) {
        const gridCoords = worldToGrid(currentPos.x, currentPos.y + currentDim.stackingHeightPx);
        const sum = gridCoords.gridX + gridCoords.gridY;
        const useRightSide = ((sum % 2) + 2) % 2 === 1;
        x = useRightSide
            ? currentPos.x + currentDim.stackingWidthPx - connectedDim.stackingWidthPx
            : currentPos.x;
    } else {
        x = currentPos.x;
    }

    return alignToGrid(x, y);
}

/**
 * Position multiple rooms to the south of current room
 * CRITICAL: Ensures all connected rooms have at least 1 GU overlap with current room's edge
 */
function positionSouthMultiple(currentRoom, connectedRooms, currentPos, dimensions) {
    const currentDim = dimensions[currentRoom];
    const positions = {};

    // Calculate total width of all connected rooms
    const totalWidth = connectedRooms.reduce((sum, roomId) => {
        return sum + dimensions[roomId].stackingWidthPx;
    }, 0);

    // Calculate starting X position to center the group over current room
    const groupStartX = currentPos.x + (currentDim.stackingWidthPx - totalWidth) / 2;

    // Align the starting position to grid
    let alignedStartX = alignToGrid(groupStartX, 0).x;

    // CRITICAL: Ensure each room has at least 1 GU overlap with parent room
    const minOverlap = GRID_UNIT_WIDTH_PX;

    // Check first room overlap
    const firstDim = dimensions[connectedRooms[0]];
    const firstRoomEnd = alignedStartX + firstDim.stackingWidthPx;
    const firstOverlap = Math.min(firstRoomEnd, currentPos.x + currentDim.stackingWidthPx) - Math.max(alignedStartX, currentPos.x);

    if (firstOverlap < minOverlap) {
        // First room doesn't have enough overlap, shift group to the right
        alignedStartX = currentPos.x - firstDim.stackingWidthPx + minOverlap;
        alignedStartX = alignToGrid(alignedStartX, 0).x;
    }

    // Check last room overlap
    const lastRoomStartX = alignedStartX + totalWidth - dimensions[connectedRooms[connectedRooms.length - 1]].stackingWidthPx;
    const lastRoomEndX = alignedStartX + totalWidth;
    const lastOverlap = Math.min(lastRoomEndX, currentPos.x + currentDim.stackingWidthPx) - Math.max(lastRoomStartX, currentPos.x);

    if (lastOverlap < minOverlap) {
        // Last room doesn't have enough overlap, shift group to the left
        const lastDim = dimensions[connectedRooms[connectedRooms.length - 1]];
        alignedStartX = currentPos.x + currentDim.stackingWidthPx - totalWidth - lastDim.stackingWidthPx + minOverlap;
        alignedStartX = alignToGrid(alignedStartX, 0).x;
    }

    // Position each room side-by-side
    let currentX = alignedStartX;
    const y = currentPos.y + currentDim.stackingHeightPx;
    const alignedY = alignToGrid(0, y).y;

    connectedRooms.forEach(roomId => {
        const connectedDim = dimensions[roomId];

        positions[roomId] = { x: currentX, y: alignedY };

        // Move X position for next room
        currentX += connectedDim.stackingWidthPx;
    });

    return positions;
}

/**
 * Position a single room to the east of current room
 */
function positionEastSingle(currentRoom, connectedRoom, currentPos, dimensions) {
    const currentDim = dimensions[currentRoom];
    const connectedDim = dimensions[connectedRoom];

    // Position to the right, aligned at north edge
    const x = currentPos.x + currentDim.stackingWidthPx;
    const y = currentPos.y;

    // Align to grid
    return alignToGrid(x, y);
}

/**
 * Position multiple rooms to the east of current room
 * CRITICAL: Ensures all connected rooms have at least 1 GU overlap with current room's edge
 */
function positionEastMultiple(currentRoom, connectedRooms, currentPos, dimensions) {
    const currentDim = dimensions[currentRoom];
    const positions = {};

    // Calculate total height of all connected rooms (using stacking height)
    const totalHeight = connectedRooms.reduce((sum, roomId) => {
        return sum + dimensions[roomId].stackingHeightPx;
    }, 0);

    // Calculate starting Y position to center the group along current room's edge
    const groupStartY = currentPos.y + (currentDim.stackingHeightPx - totalHeight) / 2;

    // Align the starting position to grid
    let alignedStartY = alignToGrid(0, groupStartY).y;

    // CRITICAL: Ensure each room has at least 1 GU overlap with parent room
    const minOverlap = GRID_UNIT_HEIGHT_PX;

    // Check first room overlap
    const firstDim = dimensions[connectedRooms[0]];
    const firstRoomEnd = alignedStartY + firstDim.stackingHeightPx;
    const firstOverlap = Math.min(firstRoomEnd, currentPos.y + currentDim.stackingHeightPx) - Math.max(alignedStartY, currentPos.y);

    if (firstOverlap < minOverlap) {
        // First room doesn't have enough overlap, shift group down
        alignedStartY = currentPos.y - firstDim.stackingHeightPx + minOverlap;
        alignedStartY = alignToGrid(0, alignedStartY).y;
    }

    // Check last room overlap
    const lastRoomStartY = alignedStartY + totalHeight - dimensions[connectedRooms[connectedRooms.length - 1]].stackingHeightPx;
    const lastRoomEndY = alignedStartY + totalHeight;
    const lastOverlap = Math.min(lastRoomEndY, currentPos.y + currentDim.stackingHeightPx) - Math.max(lastRoomStartY, currentPos.y);

    if (lastOverlap < minOverlap) {
        // Last room doesn't have enough overlap, shift group up
        const lastDim = dimensions[connectedRooms[connectedRooms.length - 1]];
        alignedStartY = currentPos.y + currentDim.stackingHeightPx - totalHeight - lastDim.stackingHeightPx + minOverlap;
        alignedStartY = alignToGrid(0, alignedStartY).y;
    }

    // Position each room stacked vertically
    const x = currentPos.x + currentDim.stackingWidthPx;
    const alignedX = alignToGrid(x, 0).x;
    let currentY = alignedStartY;

    connectedRooms.forEach(roomId => {
        const connectedDim = dimensions[roomId];

        positions[roomId] = { x: alignedX, y: currentY };

        // Move Y position for next room
        currentY += connectedDim.stackingHeightPx;
    });

    return positions;
}

/**
 * Position a single room to the west of current room
 */
function positionWestSingle(currentRoom, connectedRoom, currentPos, dimensions) {
    const connectedDim = dimensions[connectedRoom];

    // Position to the left, aligned at north edge
    const x = currentPos.x - connectedDim.stackingWidthPx;
    const y = currentPos.y;

    // Align to grid
    return alignToGrid(x, y);
}

/**
 * Position multiple rooms to the west of current room
 * CRITICAL: Ensures all connected rooms have at least 1 GU overlap with current room's edge
 */
function positionWestMultiple(currentRoom, connectedRooms, currentPos, dimensions) {
    const currentDim = dimensions[currentRoom];
    const positions = {};

    // Calculate total height of all connected rooms (using stacking height)
    const totalHeight = connectedRooms.reduce((sum, roomId) => {
        return sum + dimensions[roomId].stackingHeightPx;
    }, 0);

    // Calculate starting Y position to center the group along current room's edge
    const groupStartY = currentPos.y + (currentDim.stackingHeightPx - totalHeight) / 2;

    // Align the starting position to grid
    let alignedStartY = alignToGrid(0, groupStartY).y;

    // CRITICAL: Ensure each room has at least 1 GU overlap with parent room
    const minOverlap = GRID_UNIT_HEIGHT_PX;

    // Check first room overlap
    const firstDim = dimensions[connectedRooms[0]];
    const firstRoomEnd = alignedStartY + firstDim.stackingHeightPx;
    const firstOverlap = Math.min(firstRoomEnd, currentPos.y + currentDim.stackingHeightPx) - Math.max(alignedStartY, currentPos.y);

    if (firstOverlap < minOverlap) {
        // First room doesn't have enough overlap, shift group down
        alignedStartY = currentPos.y - firstDim.stackingHeightPx + minOverlap;
        alignedStartY = alignToGrid(0, alignedStartY).y;
    }

    // Check last room overlap
    const lastRoomStartY = alignedStartY + totalHeight - dimensions[connectedRooms[connectedRooms.length - 1]].stackingHeightPx;
    const lastRoomEndY = alignedStartY + totalHeight;
    const lastOverlap = Math.min(lastRoomEndY, currentPos.y + currentDim.stackingHeightPx) - Math.max(lastRoomStartY, currentPos.y);

    if (lastOverlap < minOverlap) {
        // Last room doesn't have enough overlap, shift group up
        const lastDim = dimensions[connectedRooms[connectedRooms.length - 1]];
        alignedStartY = currentPos.y + currentDim.stackingHeightPx - totalHeight - lastDim.stackingHeightPx + minOverlap;
        alignedStartY = alignToGrid(0, alignedStartY).y;
    }

    // Position each room stacked vertically
    let currentY = alignedStartY;

    connectedRooms.forEach(roomId => {
        const connectedDim = dimensions[roomId];

        // Position to the left
        const x = currentPos.x - connectedDim.stackingWidthPx;
        const alignedX = alignToGrid(x, 0).x;

        positions[roomId] = { x: alignedX, y: currentY };

        // Move Y position for next room
        currentY += connectedDim.stackingHeightPx;
    });

    return positions;
}

/**
 * Route single room positioning to appropriate direction function
 */
function positionSingleRoom(direction, currentRoom, connectedRoom, currentPos, dimensions) {
    switch (direction) {
        case 'north': return positionNorthSingle(currentRoom, connectedRoom, currentPos, dimensions);
        case 'south': return positionSouthSingle(currentRoom, connectedRoom, currentPos, dimensions);
        case 'east': return positionEastSingle(currentRoom, connectedRoom, currentPos, dimensions);
        case 'west': return positionWestSingle(currentRoom, connectedRoom, currentPos, dimensions);
        default:
            console.error(`Unknown direction: ${direction}`);
            return currentPos;
    }
}

/**
 * Route multiple room positioning to appropriate direction function
 */
function positionMultipleRooms(direction, currentRoom, connectedRooms, currentPos, dimensions) {
    switch (direction) {
        case 'north': return positionNorthMultiple(currentRoom, connectedRooms, currentPos, dimensions);
        case 'south': return positionSouthMultiple(currentRoom, connectedRooms, currentPos, dimensions);
        case 'east': return positionEastMultiple(currentRoom, connectedRooms, currentPos, dimensions);
        case 'west': return positionWestMultiple(currentRoom, connectedRooms, currentPos, dimensions);
        default:
            console.error(`Unknown direction: ${direction}`);
            return {};
    }
}

export function calculateRoomPositions(gameInstance) {
    const positions = {};
    const dimensions = {};
    const processed = new Set();
    const queue = [];
    const gameScenario = window.gameScenario;

    console.log('=== NEW ROOM LAYOUT SYSTEM: Starting Room Position Calculations ===');

    // Phase 1: Extract all room dimensions
    console.log('\n--- Phase 1: Extracting Room Dimensions ---');
    Object.entries(gameScenario.rooms).forEach(([roomId, roomData]) => {
        dimensions[roomId] = getRoomDimensions(roomId, roomData, gameInstance);
        console.log(`Room ${roomId} (${roomData.type}): ${dimensions[roomId].widthTiles}×${dimensions[roomId].heightTiles} tiles = ${dimensions[roomId].gridWidth}×${dimensions[roomId].gridHeight} grid units`);
    });

    // Phase 2: Place starting room at origin
    console.log('\n--- Phase 2: Placing Starting Room ---');
    const startRoomId = gameScenario.startRoom;
    positions[startRoomId] = { x: 0, y: 0 };
    processed.add(startRoomId);
    queue.push(startRoomId);
    console.log(`Starting room "${startRoomId}" positioned at (0, 0)`);

    // Phase 3: Process rooms breadth-first
    console.log('\n--- Phase 3: Processing Rooms Breadth-First ---');
    while (queue.length > 0) {
        const currentRoomId = queue.shift();
        const currentRoom = gameScenario.rooms[currentRoomId];
        const currentPos = positions[currentRoomId];

        console.log(`\nProcessing room: ${currentRoomId}`);
        console.log(`  Position: (${currentPos.x}, ${currentPos.y})`);

        // Skip rooms without connections
        if (!currentRoom.connections) {
            console.log(`  No connections for ${currentRoomId}`);
            continue;
        }

        // Process each direction
        ['north', 'south', 'east', 'west'].forEach(direction => {
            const connected = currentRoom.connections[direction];
            if (!connected) return;

            // Convert to array if single connection
            const connectedRooms = Array.isArray(connected) ? connected : [connected];

            // Filter out already processed rooms
            const unprocessed = connectedRooms.filter(roomId => !processed.has(roomId));
            if (unprocessed.length === 0) {
                console.log(`  ${direction}: all rooms already processed`);
                return;
            }

            console.log(`  ${direction}: positioning ${unprocessed.length} room(s) - ${unprocessed.join(', ')}`);

            // Position rooms based on count
            if (unprocessed.length === 1) {
                // Single room connection
                const roomId = unprocessed[0];
                const position = positionSingleRoom(direction, currentRoomId, roomId, currentPos, dimensions);
                positions[roomId] = position;
                processed.add(roomId);
                queue.push(roomId);

                const gridCoords = worldToGrid(position.x, position.y);
                console.log(`    ${roomId}: positioned at world(${position.x}, ${position.y}) = grid(${gridCoords.gridX}, ${gridCoords.gridY})`);
            } else {
                // Multiple room connections placed side-by-side by
                // positionMultipleRooms. Correctness is verified afterwards by
                // validateNoOverlaps on the final positions — we deliberately
                // do NOT pre-check with a door-span heuristic here, because that
                // heuristic does not model the actual side-by-side placement and
                // raised false alarms on valid multi-door corridors.
                const newPositions = positionMultipleRooms(direction, currentRoomId, unprocessed, currentPos, dimensions);

                unprocessed.forEach(roomId => {
                    positions[roomId] = newPositions[roomId];
                    processed.add(roomId);
                    queue.push(roomId);

                    const gridCoords = worldToGrid(newPositions[roomId].x, newPositions[roomId].y);
                    console.log(`    ${roomId}: positioned at world(${newPositions[roomId].x}, ${newPositions[roomId].y}) = grid(${gridCoords.gridX}, ${gridCoords.gridY})`);
                });
            }
        });
    }

    // Phase 4: Log final positions
    console.log('\n--- Phase 4: Final Room Positions ---');
    Object.entries(positions).forEach(([roomId, pos]) => {
        const gridCoords = worldToGrid(pos.x, pos.y);
        console.log(`${roomId}: world(${pos.x}, ${pos.y}) = grid(${gridCoords.gridX}, ${gridCoords.gridY})`);
    });

    // Phase 5: Validate room layout
    const validation = validateRoomLayout(dimensions, positions);

    // Store dimensions and positions globally for use by door placement and validation
    window.roomDimensions = dimensions;
    window.roomPositions = positions;

    console.log('\n=== Room Position Calculations Complete ===\n');

    // If validation failed, log but don't block (existing scenarios may have issues)
    if (!validation.valid) {
        console.error('⚠️  Room layout validation found errors. The game may not work correctly.');
    }

    return positions;
}

// The collision box of a table (Tiled `tables` layer or a scenario-made table). `mode` is the
// room's deskBoxes: 'footprint' uses the desk's floor footprint from table_surfaces.json when
// the texture has an entry; anything else keeps today's box (bottom quarter, inset 10 px).
// Call on a static body inside the delayedCall(0) that follows physics.add.existing.
export function applyTableBody(sprite, mode) {
    const data = gameRef?.cache?.json?.get?.('tableSurfaces');
    const box = tableBodyBox(sprite, mode, data);
    sprite.body.setSize(box.w, box.h);
    sprite.body.setOffset(box.x, box.y);
    return box;
}

// ===== Outdoor rooms (systems/outdoor-rooms.js; config and rules are documented there) =====

const OUTDOOR_TILE = TILE_SIZE;
// The dispatcher the room_entered listener is on (reset with the rooms: a new game gets a new dispatcher)
let outdoorListenerOn = null;
const outdoorJoinsInFlight = new Set();
const outdoorAheadInFlight = new Set();   // load-ahead: rooms being loaded two steps out (at most LOAD_AHEAD_CAP)
const outdoorAheadWaiting = new Map();    // room -> { from, join } waiting for one of those slots
const outdoorAheadHeld = new Set();       // rooms asked for ahead: their people's timers wait (npc-manager.js)
const outdoorRetryTimers = new Map();   // join key -> timeout id
let outdoorBumpTimer = null;
let outdoorLastToast = 0;
const outdoorFailedRooms = new Set();   // outdoor rooms whose build threw (kept half-built, joins shut)
const outdoorLastAttempt = new Map();   // join key -> ms of the last attempt start
const OUTDOOR_BUMP_RANGE = 10;          // px from a join guard that counts as bumping it

function neighbourStateOf(id) {
    // A dormant (preview) neighbour is not done: its guard stays until it wakes (room preload S3b)
    if (window.roomDormancy?.isDormant?.(id) && rooms[id]?.buildComplete) return 'pending';
    return outdoorRoomsLib.joinNeighbourState(rooms[id] || (outdoorFailedRooms.has(id) ? { buildFailed: true } : null));
}

function outdoorRectOf(id) {
    const pos = window.roomPositions?.[id], dim = window.roomDimensions?.[id];
    if (!pos || !dim) return null;
    return { x: pos.x, y: pos.y, w: dim.widthPx ?? dim.widthTiles * OUTDOOR_TILE, h: dim.heightPx ?? dim.heightTiles * OUTDOOR_TILE };
}

// window.outdoorRooms lets doors.js, interaction-walls, room-hearing and the test bridge ask about joins
// without a static import. Every function answers "no join" for a scenario with no outdoor room.
window.outdoorRooms = {
    openJoinPair: outdoorRoomsLib.openJoinPair,
    joinSideBetween: outdoorRoomsLib.joinSideBetween,
    // The open joins of a room: [{ side, to, span }]
    joinsOf: (id) => outdoorRoomsLib.openJoins(window.gameScenario?.rooms, id, outdoorRectOf),
    // Rects (interaction-walls shape) a reach line crosses to pass from room a to room b through a join
    crossRects: (a, b) => {
        const side = outdoorRoomsLib.joinSideBetween(window.gameScenario?.rooms, a, b);
        const ra = outdoorRectOf(a), rb = outdoorRectOf(b);
        if (!side || !ra || !rb) return [];
        const span = outdoorRoomsLib.sharedSpan(ra, rb, side);
        return span ? [outdoorRoomsLib.joinCrossRect(ra, rb, side, span)] : [];
    },
    // Loaded ahead and still more than one open join from the player: npc-manager.js holds its people's timers
    isAheadHeld: (id) => outdoorAheadHeld.has(id) && outdoorStepsFromPlayer(id) > 1
};

// Forget the previous game's join state (initializeRooms)
function resetOutdoorState() {
    outdoorListenerOn = null;
    outdoorJoinsInFlight.clear();
    outdoorAheadInFlight.clear();
    outdoorAheadWaiting.clear();
    outdoorAheadHeld.clear();
    outdoorFailedRooms.clear();
    outdoorRetryTimers.forEach(t => clearTimeout(t));
    outdoorRetryTimers.clear();
    outdoorLastAttempt.clear();
    if (outdoorBumpTimer) { try { outdoorBumpTimer.remove(false); } catch (e) { /* scene gone */ } }
    outdoorBumpTimer = null;
    try { window.outdoorSurround?.reset?.(); } catch (e) { /* none */ }
}

// True when the room's north side is open: back-wall items stand on the ground, not on a wall
function northOpenAt(roomId) {
    return !!rooms[roomId]?.outdoor?.open?.has('north');
}

// Reads the room's outdoor config (the bootstrap scenario carries it; the full room data is the fallback)
// and records it on the room. Returns the open-side set, empty for an ordinary room.
function initOutdoorRoom(roomId, roomData, position, map) {
    const scenarioRoom = window.gameScenario?.rooms?.[roomId];
    const source = scenarioRoom?.outdoor ? scenarioRoom : roomData;
    const open = outdoorRoomsLib.openSidesOf(source);
    if (!open.size) return open;
    const joins = outdoorRoomsLib.openJoins(window.gameScenario?.rooms, roomId, outdoorRectOf);
    rooms[roomId].outdoor = {
        open,
        joins,
        joinGuards: [],
        backdrop: outdoorRoomsLib.backdropOf(source),
        joinFeatherPx: Number.isFinite(source.outdoor?.joinFeatherPx) ? source.outdoor.joinFeatherPx : 48,
        // outdoor.surround: the full room data carries it (the bootstrap slice does not); the bootstrap is the fallback.
        // Checked and clamped in systems/outdoor-surround.js (kept out of this file's imports for the test harnesses).
        surround: Array.isArray(roomData?.outdoor?.surround) ? roomData.outdoor.surround
            : (Array.isArray(scenarioRoom?.outdoor?.surround) ? scenarioRoom.outdoor.surround : [])
    };
    if (outdoorListenerOn !== window.eventDispatcher && window.eventDispatcher?.on) {
        outdoorListenerOn = window.eventDispatcher;
        window.eventDispatcher.on('room_entered', ({ roomId: entered }) => {
            releaseAheadTimers(entered);
            openOutdoorJoinsFor(entered);
        });
        // A door opened onto a room loaded ahead makes it a neighbour of the player too
        window.eventDispatcher.on('door_opened', ({ roomId: from, connectedRoom }) => {
            releaseAheadTimers(from);
            releaseAheadTimers(connectedRoom);
        });
        // A person's open does the same, when the door is in or out of the room the player is in
        window.eventDispatcher.on('door_opened_by_npc', ({ roomId: from, connectedRoom }) => {
            const here = window.currentPlayerRoom || window.lastPlayerRoom || window.gameScenario?.startRoom;
            if (here !== from && here !== connectedRoom) return;
            releaseAheadTimers(from);
            releaseAheadTimers(connectedRoom);
        });
    }
    if (!outdoorBumpTimer && gameRef?.time) {
        outdoorBumpTimer = gameRef.time.addEvent({ delay: 250, loop: true, callback: checkOutdoorJoinBump });
    }
    return open;
}

function removeOpenSideWallTiles(layer, map, open) {
    const removed = outdoorRoomsLib.removeOpenSideTiles(layer, map.width, map.height, open);
    console.log(`Outdoor room: removed ${removed} wall tiles on open sides [${[...open].join(', ')}]`);
}

// One invisible static box, collided with the player (now, or when the room finishes building)
function makeOutdoorGuardBox(roomId, rect) {
    const box = gameRef.add.rectangle(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h, 0x000000, 0);
    box.setVisible(false);
    gameRef.physics.add.existing(box, true);
    gameRef.time.delayedCall(0, () => { if (box.body) box.body.immovable = true; });
    box.outdoorGuardSide = rect.side;
    const player = window.player;
    if (player && player.body) {
        box.outdoorCollider = gameRef.physics.add.collider(player, box);
    } else {
        const room = rooms[roomId];
        if (!room.pendingWallCollisionBoxes) room.pendingWallCollisionBoxes = [];
        room.pendingWallCollisionBoxes.push(box);
    }
    return box;
}

// Void guards on the open sides (never over an open join), the join guards over the joins whose
// neighbour is not loaded yet, and the backdrop strip.
function buildOutdoorGuards(roomId, position) {
    const room = rooms[roomId];
    const cfg = room.outdoor;
    const rect = { x: position.x, y: position.y, w: room.map.widthInPixels, h: room.map.heightInPixels };
    if (!room.wallCollisionBoxes) room.wallCollisionBoxes = [];
    // An ordinary door on an open side keeps a gap in the guard, so it can be reached and used
    let gaps = [];
    try {
        const sc = window.gameScenario;
        gaps = outdoorRoomsLib.doorGapSpans(calculateDoorPositionsForRoom(roomId, position, window.roomDimensions?.[roomId],
            sc?.rooms?.[roomId]?.connections || {}, window.roomPositions || {}, window.roomDimensions || {}, sc));
    } catch (e) { console.warn(`Outdoor room ${roomId}: door gaps not computed`, e); }
    const guards = outdoorRoomsLib.voidGuardRects(rect, cfg.open, cfg.joins, gaps);
    guards.forEach(g => room.wallCollisionBoxes.push(makeOutdoorGuardBox(roomId, g)));
    outdoorRoomsLib.cornerCapRects(rect, cfg.open).forEach(g => room.wallCollisionBoxes.push(makeOutdoorGuardBox(roomId, g)));
    cfg.joins.forEach(join => {
        if (rooms[join.to]?.buildComplete) return;
        const g = outdoorRoomsLib.joinGuardRect(rect, join);
        if (g) cfg.joinGuards.push({ join, box: makeOutdoorGuardBox(roomId, g) });
    });
    console.log(`Outdoor room ${roomId}: ${guards.length} void guards, ${cfg.joinGuards.length} join guards`);

    if (cfg.backdrop) {
        try {
            if (!gameRef.textures.exists(cfg.backdrop)) throw new Error('texture not loaded');
            const b = outdoorRoomsLib.backdropRect(rect);
            const img = gameRef.add.image(b.x, b.y, cfg.backdrop).setOrigin(0, 0);
            img.setDisplaySize(b.w, b.h);
            img.setDepth(position.y + TILE_SIZE * 2 + (window.roomSeamBias?.(roomId) ?? 0) + 0.1);
            img.setVisible(false);
            img.setAlpha(0);
            room.layers[`${roomId}_backdrop`] = img;
            cfg.backdropImage = img;
        } catch (e) {
            console.warn(`Outdoor room ${roomId}: backdrop "${cfg.backdrop}" not drawn`, e);
        }
    }

    // Painted scenery beyond the open sides (systems/outdoor-surround-layers.js), after the tile layers in room.layers
    if (cfg.surround?.length) {
        try { window.outdoorSurround?.build?.(gameRef, roomId, room, position, cfg.surround); }
        catch (e) { console.warn(`Outdoor room ${roomId}: surround not drawn`, e); }
    }
}

// Remove the join guard of every outdoor room whose neighbour is now loaded
function releaseOutdoorJoinGuards() {
    let released = 0;
    Object.values(rooms).forEach(room => {
        const guards = room?.outdoor?.joinGuards;
        if (!guards || !guards.length) return;
        room.outdoor.joinGuards = guards.filter(entry => {
            // Only a finished build releases the guard (a half-built room would leave a hole into nothing)
            if (!rooms[entry.join.to]?.buildComplete) return true;
            if (window.roomDormancy?.isDormant?.(entry.join.to)) return true;   // asleep: it would be an invisible floor
            const box = entry.box;
            if (box.outdoorCollider) { try { gameRef.physics.world.removeCollider(box.outdoorCollider); } catch (e) { /* already gone */ } }
            if (box.body) box.body.enable = false;
            if (room.pendingWallCollisionBoxes) room.pendingWallCollisionBoxes = room.pendingWallCollisionBoxes.filter(b => b !== box);
            box.destroy();
            released++;
            return false;
        });
    });
    if (released) {
        console.log(`Outdoor joins: released ${released} join guard(s)`);
        // NPCs plan over the world grid, which counted the guard as a wall
        const pm = window.pathfindingManager;
        if (pm?.rebuildWorldGrid) gameRef.time.delayedCall(250, () => pm.rebuildWorldGrid());
    }
}

// Load the neighbours behind a room's open joins (on entering the room, and for the start room at build).
// A failed load retries with backoff (1, 2, 4, 8, then every 15 s) and again whenever the player bumps the
// join guard, so the player is never left at an invisible bar for good.
function openOutdoorJoinsFor(roomId, { immediate = false } = {}) {
    if (window.roomDormancy?.isDormant?.(roomId)) return;   // a dormant room opens nothing (S3b wakes it first)
    const cfg = rooms[roomId]?.outdoor;
    if (!cfg) return;
    cfg.joins.forEach(join => {
        const state = neighbourStateOf(join.to);
        // Already built (an earlier load-ahead, or the way the player came): load-ahead looks past it
        if (state === 'ready') { loadOutdoorAhead(join.to); return; }
        if (state !== 'pending') return;   // failed (never retried)
        attemptOutdoorJoin(roomId, join, 0, immediate);
    });
    previewOutdoorDoorways(roomId);
}

// Outdoor doorways (scenario outdoorLoadAhead only): the area behind each plain doorway to another outdoor
// area is built hidden and asleep (a read-only preview: nobody met). A door with a leaf stays shut and then
// opens at once; a doorway drawn as an opening opens by itself once the area beyond is ready.
function previewOutdoorDoorways(roomId) {
    if (!outdoorRoomsLib.loadAheadOn(window.gameScenario) || !window.roomPreload?.enabled?.()) return;
    // Only the room the player stands in (a join guard's bump can ask for a neighbour's)
    if ((window.currentPlayerRoom || window.lastPlayerRoom || window.gameScenario?.startRoom) !== roomId) return;
    const room = rooms[roomId];
    if (!room?.buildComplete || room.buildFailed || window.roomDormancy?.isDormant?.(roomId)) return;
    const maybeOpenGap = (sprite, to) => {
        const props = sprite.doorProperties;
        if (sprite.active === false || !props || props.open || props.opening) return;
        // The player's own open may be coming: look again once its time has passed, in case it failed
        const since = sprite.playerTappedAt ? Date.now() - sprite.playerTappedAt : Infinity;
        if (since < 5000) { setTimeout(() => maybeOpenGap(sprite, to), 5000 - since + 50); return; }
        const here = window.currentPlayerRoom || window.lastPlayerRoom || window.gameScenario?.startRoom;
        if (here !== roomId || !rooms[to]?.buildComplete || rooms[to].buildFailed) return;
        const axis = props.direction === 'north' || props.direction === 'south' ? 'ns' : 'side';
        if (!window.DoorStyles?.isLeaflessDoorway?.(props.doorStyle, axis)) return;
        // A guard or a fighter beyond: the gap waits for the player's tap (which still opens it at once)
        const watched = [...(window.npcManager?.npcs?.values?.() || [])].some(n => n?.roomId === to &&
            (n.los?.enabled === true || n.behavior?.hostile === true || window.npcHostileSystem?.isNPCHostile?.(n.id)));
        if (watched) return;
        window.roomDormancy?.wake?.(to, { by: 'door' });
        window.openLeaflessDoorway?.(sprite);
    };
    let targets = 0;
    for (const sprite of [...(room.doorSprites || [])]) {   // a copy: opening one destroys it
        const to = outdoorRoomsLib.doorwayPreviewTarget(window.gameScenario?.rooms, roomId, sprite.doorProperties,
            window.doorGates?.isGate?.(sprite) === true);
        if (!to) continue;
        try {
            if (rooms[to]?.buildComplete) maybeOpenGap(sprite, to);
            // The cap counts loads started: an area already built costs nothing
            else if (targets < outdoorRoomsLib.DOORWAY_PREVIEW_CAP && window.roomPreload.doorwayBudgetOpen()) {
                targets += 1;
                window.loadRoom(to, { preview: true })?.then(() => maybeOpenGap(sprite, to))
                    .catch((e) => console.warn(`Outdoor doorway to ${to} not loaded ahead:`, e));
            }
        } catch (e) {
            console.warn(`Outdoor doorway to ${to} not loaded ahead:`, e);
        }
    }
}

// Open joins from the player's current room to `id`: 0, 1, 2, or Infinity for anything further
function outdoorStepsFromPlayer(id) {
    const from = window.currentPlayerRoom || window.lastPlayerRoom || window.gameScenario?.startRoom;
    return outdoorRoomsLib.openJoinSteps(window.outdoorRooms.joinsOf, from, id);
}

// Load-ahead (scenario outdoorLoadAhead only): ask for the open joins of a built room. Only those exactly
// two steps from the player are loaded, so it does nothing much unless the room is the player's neighbour.
function loadOutdoorAhead(roomId) {
    try {
        if (!outdoorRoomsLib.loadAheadOn(window.gameScenario) || window.roomDormancy?.isDormant?.(roomId)) return;
        rooms[roomId]?.outdoor?.joins.forEach(join => requestAheadLoad(roomId, join));
    } catch (e) {
        console.warn(`Outdoor room ${roomId}: load-ahead failed`, e);
    }
}

// Start one ahead load, or queue it while LOAD_AHEAD_CAP are in progress. The distance is checked here,
// at the moment of starting, so a waiting load the player has moved away from (or up to) is dropped.
function requestAheadLoad(from, join) {
    const to = join.to;
    if (neighbourStateOf(to) !== 'pending' || outdoorStepsFromPlayer(to) !== 2) return;
    // Already on its way (through this neighbour or another), or waiting for a retry
    if (outdoorAheadInFlight.has(to)
        || [...outdoorJoinsInFlight, ...outdoorRetryTimers.keys()].some(k => k.endsWith(`>${to}`))) return;
    if (outdoorAheadInFlight.size >= outdoorRoomsLib.LOAD_AHEAD_CAP) {
        outdoorAheadWaiting.set(to, { from, join });
        return;
    }
    outdoorAheadInFlight.add(to);
    outdoorAheadHeld.add(to);
    attemptOutdoorJoin(from, join, 0, false, true);
}

function startWaitingAheadLoads() {
    for (const [to, { from, join }] of [...outdoorAheadWaiting]) {
        if (outdoorAheadInFlight.size >= outdoorRoomsLib.LOAD_AHEAD_CAP) return;
        outdoorAheadWaiting.delete(to);
        requestAheadLoad(from, join);
    }
}

// The player is in `roomId`: it and its direct neighbours are where timers start without load-ahead
function releaseAheadTimers(roomId) {
    if (!outdoorAheadHeld.size || !roomId) return;
    for (const id of [roomId, ...window.outdoorRooms.joinsOf(roomId).map(j => j.to)]) {
        if (outdoorAheadHeld.delete(id)) window.npcManager?.startHeldTimers?.(id);
    }
}

function attemptOutdoorJoin(roomId, join, attempt, immediate, isAhead = false) {
    const key = `${roomId}>${join.to}`;
    // A bump retries at once, but never more than about every 2 s per join (it would defeat the backoff)
    if (immediate && !outdoorRoomsLib.immediateRetryAllowed(outdoorLastAttempt.get(key), Date.now())) return;
    if (immediate && outdoorRetryTimers.has(key)) { clearTimeout(outdoorRetryTimers.get(key)); outdoorRetryTimers.delete(key); }
    if (outdoorJoinsInFlight.has(key) || outdoorRetryTimers.has(key)) return;
    outdoorJoinsInFlight.add(key);
    outdoorLastAttempt.set(key, Date.now());
    openOutdoorJoin(roomId, join)
        .catch(err => { console.warn(`Outdoor join ${key} failed:`, err); return false; })
        .then(ok => {
            outdoorJoinsInFlight.delete(key);
            if (isAhead) outdoorAheadInFlight.delete(join.to);
            releaseOutdoorJoinGuards();
            if (isAhead) startWaitingAheadLoads();
            if (ok === true && neighbourStateOf(join.to) === 'ready') loadOutdoorAhead(join.to);
            if (neighbourStateOf(join.to) !== 'pending') return;   // built, or failed: the guard stays and nothing retries
            if (!rooms[roomId]?.outdoor) return;
            // An ahead load never retries on a timer (the next room change asks again, through the distance
            // check). If the player is now next to the room it is an ordinary neighbour, retried as one.
            if (isAhead && outdoorStepsFromPlayer(join.to) > 1) return;
            const pos = window.roomPositions || {};
            const dimOf = id => { const d = window.roomDimensions?.[id] || {}; return { w: d.widthPx || 320, h: d.stackingHeightPx || d.heightPx || 256 }; };
            const away = outdoorRoomsLib.roomGridDistance(pos[window.currentPlayerRoom], pos[join.to], dimOf(window.currentPlayerRoom), dimOf(join.to));
            if (outdoorRoomsLib.shouldStopRetrying(attempt, away)) {
                console.warn(`Outdoor join ${key}: giving up the timed retries (attempt ${attempt + 1}, ${away} rooms away); a bump retries again`);
                return;
            }
            const wait = outdoorRoomsLib.retryDelay(attempt);
            console.warn(`Outdoor join ${key} not open yet, retrying in ${wait} ms`);
            outdoorRetryTimers.set(key, setTimeout(() => {
                outdoorRetryTimers.delete(key);
                if (neighbourStateOf(join.to) !== 'pending') return;
                attemptOutdoorJoin(roomId, join, attempt + 1, false);
            }, wait));
        });
}

// The player is pressed against a join guard whose neighbour has not loaded: retry now and say why
// the way is shut (never a bar the player cannot explain)
function checkOutdoorJoinBump() {
    const player = window.player;
    const body = player?.body;
    if (!body) return;
    const px0 = body.x - OUTDOOR_BUMP_RANGE, px1 = body.x + body.width + OUTDOOR_BUMP_RANGE;
    const py0 = body.y - OUTDOOR_BUMP_RANGE, py1 = body.y + body.height + OUTDOOR_BUMP_RANGE;
    for (const [roomId, room] of Object.entries(rooms)) {
        for (const entry of room?.outdoor?.joinGuards || []) {
            const b = entry.box?.body;
            if (!b || !b.enable) continue;
            if (px1 < b.x || px0 > b.x + b.width || py1 < b.y || py0 > b.y + b.height) continue;
            openOutdoorJoinsFor(roomId, { immediate: true });   // a no-op for a failed neighbour
            const now = Date.now();
            if (now - outdoorLastToast > 4000 && typeof window.showNotification === 'function') {
                outdoorLastToast = now;
                window.showNotification(outdoorRoomsLib.joinBumpMessage(neighbourStateOf(entry.join.to)), 'info', '', 2500, { kind: 'feedback' });
            }
            return;
        }
    }
}


export function createRoom(roomId, roomData, position) {
    try {
        // Check if room already exists - prevent recreating
        if (rooms[roomId]) {
            console.log(`Room ${roomId} already exists, skipping recreation`);
            return;
        }

        console.log(`Creating room ${roomId} of type ${roomData.type}`);

        // An object the server serves unlocked meets its unlock_object task (reload heal). Here, not in
        // loadRoomOnce, because the boot room (core/game.js) reaches createRoom without the loader.
        // A dormant preview build must not post unlock_object: roomDormancy runs it at wake instead.
        if (!window.roomDormancy?.deferReconcile?.(roomId, roomData)) {
            try { window.objectivesManager?.reconcileRoomObjects?.(roomData); } catch (error) { console.warn('Objects reconcile failed:', error); }
        }
        const gameScenario = window.gameScenario;

        // Build a set of item types that are in startItemsInInventory
        // These should NOT be created as sprites in rooms
        const startInventoryTypes = new Set();
        if (gameScenario && gameScenario.startItemsInInventory && Array.isArray(gameScenario.startItemsInInventory)) {
            gameScenario.startItemsInInventory.forEach(item => {
                startInventoryTypes.add(item.type);
                console.log(`Marking item type "${item.type}" as starting inventory (will not create sprite in rooms)`);
            });
        }
        
        // Safety check: if gameRef is null, use window.game as fallback
        if (!gameRef && window.game) {
            console.log('gameRef was null, using window.game as fallback');
            gameRef = window.game;
        }
        
        if (!gameRef) {
            throw new Error('Game reference is null - cannot create room. This should not happen if called after game initialization.');
        }
        
        const map = gameRef.make.tilemap({ key: roomData.type });
        const tilesets = [];
        
        // Add tilesets
        console.log('Available tilesets:', map.tilesets.map(t => ({
            name: t.name,
            columns: t.columns,
            firstgid: t.firstgid,
            tilecount: t.tilecount
        })));
        
        const regularTilesets = map.tilesets.filter(t => 
            !t.name.includes('Interiors_48x48') && 
            t.name !== 'objects' && // Skip the objects tileset as it's handled separately
            t.name !== 'tables' && // Skip the tables tileset as it's also an ImageCollection
            // Phaser makes a tileset of every image-collection entry, named by its image path
            // ("../objects/x.png", "../art_holding/<set>/objects/x.png"): skip those
            !/^\.\.\/(.*\/)?(objects|tables)\//.test(t.name) &&
            t.columns > 0 // Only process tilesets with columns (regular tilesets)
        );
        
        console.log('Filtered tilesets to process:', regularTilesets.map(t => t.name));
        
        regularTilesets.forEach(tileset => {
            console.log(`Attempting to add tileset: ${tileset.name}`);
            const loadedTileset = map.addTilesetImage(tileset.name, window.WallTops?.textureFor?.(roomId, tileset.name, gameRef) ?? tileset.name);
            if (loadedTileset) {
                tilesets.push(loadedTileset);
                console.log(`Added regular tileset: ${tileset.name}`);
            } else {
                console.log(`Failed to add tileset: ${tileset.name}`);
            }
        });

        // Initialize room data structure first
        rooms[roomId] = {
            map,
            // Desk collision boxes: 'footprint' only when the map opts in with the Tiled map
            // property deskBoxes = footprint (SEAT_BOX_PLAN.md slice 2); window.__deskBoxes
            // overrides it for the walk audit. Read by applyTableBody.
            deskBoxes: deskBoxModeFor(map, typeof window !== 'undefined' ? window.__deskBoxes : undefined),
            layers: {},
            wallsLayers: [],
            objects: {},
            position
        };
        // Outdoor rooms (systems/outdoor-rooms.js): opt-in, empty for every ordinary room
        const outdoorOpen = initOutdoorRoom(roomId, roomData, position, map);
        // NPC needs room leash (npc-needs.js): the bootstrap scenario strips this room field
        if (Array.isArray(roomData?.needsPrivateTo)) rooms[roomId].needsPrivateTo = roomData.needsPrivateTo.slice();
        // The room's camera look (systems/camera-look.js): the bootstrap scenario strips this room field too
        if (roomData?.cameraLook && typeof roomData.cameraLook === 'object') rooms[roomId].cameraLook = { ...roomData.cameraLook };

        // Ensure window.rooms is updated
        window.rooms = rooms;

        const layers = rooms[roomId].layers;
        const wallsLayers = rooms[roomId].wallsLayers;
        
        // IMPORTANT: This counter ensures unique layer IDs across ALL rooms and should not be removed
        if (!window.globalLayerCounter) window.globalLayerCounter = 0;

        // Calculate base depth for this room's layers
        // Use world Y position + layer offset (room Y is 2 tiles south of actual room position)
        // Room Y is 2 tiles south of room position. A stacked room adds a tiny bias that falls eastward so the
        // WEST room paints on top at a shared wall column (utils/room-stacking.js seamDepthBias); 0 otherwise.
        const layerDepth = roomLayerDepths(map.width, position);
        
        // Create door sprites based on gameScenario connections
        // roomData is the full room from /room/:id: its `doors` (gate config) is not in the bootstrap scenario
        const doorSprites = createDoorSpritesForRoom(roomId, position, roomData);
        rooms[roomId].doorSprites = doorSprites;
        console.log(`Stored ${doorSprites.length} door sprites in room ${roomId}`);
        
        // Store door positions for wall tile removal
        const doorPositions = doorSprites.map(doorSprite => ({
            x: doorSprite.x,
            y: doorSprite.y,
            width: doorSprite.body ? doorSprite.body.width : TILE_SIZE,
            height: doorSprite.body ? doorSprite.body.height : TILE_SIZE * 2
        }));

        // Create other layers with appropriate depths
        map.layers.forEach((layerData, index) => {
            // Skip the doors layer since we're using sprite-based doors
            if (layerData.name.toLowerCase().includes('doors')) {
                console.log(`Skipping doors layer: ${layerData.name} in room ${roomId}`);
                return;
            }

            window.globalLayerCounter++;
            const uniqueLayerId = `${roomId}_${layerData.name}_${window.globalLayerCounter}`;
            
            const layer = map.createLayer(index, tilesets, Math.round(position.x), Math.round(position.y));
            if (layer) {
                layer.name = uniqueLayerId;
                // remove tiles under doors (a sloped doorway keeps the sheet tile: only walls layers lose it)
                // the same classification as the depth branch below (floor is tested first) and door-styles layerKindOf
                const layerKind = window.DoorStyles?.layerKindOf?.(layerData.name) ??
                    (layerData.name.toLowerCase().includes('floor') ? 'floor' : layerData.name.toLowerCase().includes('walls') ? 'walls' : 'other');
                removeTilesUnderDoor(layer, roomId, position, { layerKind });

                
                // Set depth based on layer type and room position
                if (layerData.name.toLowerCase().includes('floor')) {
                    layer.setDepth(layerDepth.floor);
                    console.log(`Floor layer depth: ${layerDepth.floor}`);
                } else if (layerData.name.toLowerCase().includes('walls')) {
                    layer.setDepth(layerDepth.walls);
                    console.log(`Wall layer depth: ${layerDepth.walls}`);
                    
                    // Remove wall tiles under doors
                    removeTilesUnderDoor(layer, roomId, position, { layerKind });
                    
                    // Set up wall layer (collision disabled - using custom collision boxes instead)
                    try {
                        // Disabled: layer.setCollisionByExclusion([-1]);
                        console.log(`Wall layer ${uniqueLayerId} - using custom collision boxes instead of tile collision`);
                        
                        wallsLayers.push(layer);
                        console.log(`Added wall layer: ${uniqueLayerId}`);
                        
                        // Disabled: Old collision system between player and wall layer
                        // const player = window.player;
                        // if (player && player.body) {
                        //     gameRef.physics.add.collider(player, layer);
                        //     console.log(`Added collision between player and wall layer: ${uniqueLayerId}`);
                        // }
                        
                        // Open sides lose their wall tiles first, so no wall box is made for them
                        if (outdoorOpen.size) removeOpenSideWallTiles(layer, map, outdoorOpen);

                        // Create thin collision boxes for wall tiles
                        createWallCollisionBoxes(layer, roomId, position);
                    } catch (e) {
                        console.warn(`Error setting up collisions for ${uniqueLayerId}:`, e);
                    }
                } else if (layerData.name.toLowerCase().includes('collision')) {
                    layer.setDepth(layerDepth.collision);
                    console.log(`Collision layer depth: ${layerDepth.collision}`);
                    
                    // Set up collision layer (collision disabled - using custom collision boxes instead)
                    try {
                        // Disabled: layer.setCollisionByExclusion([-1]);
                        console.log(`Collision layer ${uniqueLayerId} - using custom collision boxes instead of tile collision`);
                        
                        // Disabled: Old collision system between player and collision layer
                        // const player = window.player;
                        // if (player && player.body) {
                        //     gameRef.physics.add.collider(player, layer);
                        //     console.log(`Added collision between player and collision layer: ${uniqueLayerId}`);
                        // }
                    } catch (e) {
                        console.warn(`Error setting up collision layer ${uniqueLayerId}:`, e);
                    }
                } else if (layerData.name.toLowerCase().includes('props')) {
                    layer.setDepth(layerDepth.props);
                    console.log(`Props layer depth: ${layerDepth.props}`);
                } else {
                    // Other layers (decorations, etc.)
                    layer.setDepth(layerDepth.other);
                    console.log(`Other layer depth: ${layerDepth.other}`);
                }
                
                layers[uniqueLayerId] = layer;
                layer.setVisible(false);
                layer.setAlpha(0);
            }
        });

        // Seams this room is part of (as west or east room): the east copy of the shared column is not painted
        try { applySeamHiding(roomId); } catch (error) { console.warn('Seam column hiding failed:', error); }

        if (outdoorOpen.size) buildOutdoorGuards(roomId, position);

        // Sloped (sd2) doorways: the square and the wall cut, built once per doorway by whichever room loads first
        try { window.buildDoorStyleParts?.(roomId); } catch (error) { console.warn('Sloped door parts failed:', error); }

        // Handle new Tiled object layers with grouping logic
        const objectLayers = [
            'tables', 'table_items', 'conditional_table_items', 
            'items', 'conditional_items'
        ];
        
        // First, collect all objects by layer
        const objectsByLayer = {};
        objectLayers.forEach(layerName => {
            const objectLayer = map.getObjectLayer(layerName);
            if (objectLayer && objectLayer.objects.length > 0) {
                objectsByLayer[layerName] = objectLayer.objects;
                console.log(`Collected ${layerName} layer with ${objectLayer.objects.length} objects`);
            }
        });
        
        // Process tables first to establish base positions
        const tableObjects = [];
        if (objectsByLayer.tables) {
            objectsByLayer.tables.forEach(obj => {
                const processedObj = processObject(obj, position, roomId, 'table', map);
                if (processedObj) {
                    tableObjects.push(processedObj);
                }
            });
        }
        
        // Group table items with their closest tables
        const tableGroups = [];
        tableObjects.forEach(table => {
            const group = {
                table: table,
                items: [],
                baseDepth: table.sprite.depth
            };
            tableGroups.push(group);
        });
        
        // NOTE: Table items (both regular and conditional) are now processed through the item pool
        // in processScenarioObjectsWithConditionalMatching(). They will be handled there
        // with proper priority ordering (regular table items before conditional ones).
        
        // Tiled objects already turned into sprites by the scenario pass below, so
        // the regular-items loop doesn't build a second, hidden copy of each one
        const processedTiledItems = new Set();

        // Process scenario objects with conditional item matching first
        const usedItems = processScenarioObjectsWithConditionalMatching(roomId, roomData, position, objectsByLayer, map);
        
        // Process all non-conditional items (chairs, plants, lamps, PCs, etc.)
        // These should ALWAYS be visible (not conditional)
        // They get default properties if not customized by scenario
        if (objectsByLayer.items) {
            objectsByLayer.items.forEach(obj => {
                const imageName = getImageNameFromObjectWithMap(obj, map);
                // Extract base type from image name
                let baseType = imageName ? imageName.replace(/\d+$/, '').replace(/\.png$/, '') : 'unknown';
                if (baseType === 'note') {
                    const number = imageName ? imageName.match(/\d+/) : null;
                    baseType = number ? 'notes' + number[0] : 'notes';
                }
                
                // Skip if this item type is in starting inventory
                if (startInventoryTypes.has(baseType)) {
                    console.log(`Skipping regular item ${imageName} (baseType: ${baseType}) - marked as starting inventory item`);
                    return;
                }
                
                // Already created as an unreserved item by the scenario pass
                if (processedTiledItems.has(obj)) {
                    return;
                }

                // Skip if this exact item was used by scenario objects
                // BUT: Create it anyway if we haven't used ALL items of this type
                if (imageName && usedItems.has(imageName)) {
                    console.log(`Skipping regular item ${imageName} (exact item used by scenario)`);
                    return;
                }
                
                // Process the item and store it
                const result = processObject(obj, position, roomId, 'item', map);
                if (result && result.sprite) {
                    // Store unconditional items in the objects collection so they're revealed
                    rooms[roomId].objects[result.sprite.objectId] = result.sprite;
                }
            });
        }
        
        // ===== NEW: ITEM POOL MANAGEMENT (PHASE 2 IMPROVEMENTS) =====
        
        // Helper function to process scenario objects with conditional matching
        function processScenarioObjectsWithConditionalMatching(roomId, roomData, position, objectsByLayer, map) {
            if (!roomData.objects) {
                return new Set();
            }

            // 1. Initialize item pool with all available Tiled items
            const itemPool = new TiledItemPool(objectsByLayer, map); // Pass map here
            const usedItems = new Set();

            console.log(`Processing ${roomData.objects.length} scenario objects for room ${roomId}`);

            // Track which Tiled table group to assign to next when scenario defines table objects
            let scenarioTableIndex = 0;

            // 2. Process each scenario object, holding the slots of objects the player has taken
            // (slotGaps) in their place in the order, so every other object keeps its slot
            slotWalkOrder(roomData.objects, roomData.slotGaps).forEach(({ obj: scenarioObj, index, gap }) => {
                if (gap) {
                    holdGapSlot(itemPool, gap, usedItems);
                    return;
                }
                // A patch-panel jack (panelOf) lives only on the panel's UI, never in the room.
                // Keep its data on the room entry: the panel finds it there (the bootstrap
                // scenario holds no room objects and createRoom's data is not stored back).
                if (scenarioObj.panelOf) {
                    if (scenarioObj.id) (rooms[roomId].panelJacks ||= {})[scenarioObj.id] = scenarioObj;
                    return;
                }
                // hiddenWith: drawn as an overlay by plant-hiding.js; it gets this room's console fields.
                if (scenarioObj.hiddenWith) return void window.plantHiding?.noteHiddenWith?.(roomId, scenarioObj);
                const objType = scenarioObj.type;

                // Handle table objects with explicit tableItems list.
                //
                // Two modes depending on whether the scenario specifies a custom sprite or
                // coordinates for the table:
                //
                // A) Dynamic table (sprite and/or x/y provided):
                //    A brand-new table sprite is created at the given coordinates (or at a
                //    random room position when coordinates are omitted).  Items are laid out
                //    evenly across the table surface.
                //
                // B) Tiled table (neither sprite nor x/y provided – default):
                //    The nth occurrence of type "table" in the scenario maps to the nth
                //    table already placed in the Tiled map (tableGroups[n]).  Items keep
                //    their Tiled pixel positions.
                //
                // Scenario examples:
                //   // Mode A – explicit table:
                //   { "type": "table", "sprite": "smalldesk2", "x": 80, "y": 140,
                //     "tableItems": [...] }
                //   // Mode A – random position (sprite only):
                //   { "type": "table", "sprite": "desk-ceo2", "tableItems": [...] }
                //   // Mode B – pair with Tiled table:
                //   { "type": "table", "tableItems": [...] }
                if (objType === 'table' && Array.isArray(scenarioObj.tableItems)) {
                    const hasDynamicSprite = !!scenarioObj.sprite;
                    const hasDynamicCoords = (scenarioObj.position?.x !== undefined || scenarioObj.position?.y !== undefined);
                    const isDynamic = hasDynamicSprite || hasDynamicCoords;

                    let group;

                    if (isDynamic) {
                        // --- Mode A: create a brand-new table at the specified position ---
                        const textureKey = scenarioObj.sprite || 'smalldesk2';

                        // Derive room pixel dimensions from the Tiled map
                        let roomWidth = 10 * TILE_SIZE;
                        let roomHeight = 10 * TILE_SIZE;
                        if (map) {
                            const mapSrc = map.json || map.data || map;
                            if (mapSrc.width)  roomWidth  = mapSrc.width  * TILE_SIZE;
                            if (mapSrc.height) roomHeight = mapSrc.height * TILE_SIZE;
                        }

                        // Resolve pixel coordinates (room-relative)
                        const tableRandom = placeRandom(scenarioObj, roomId, index);
                        const tableX = scenarioObj.position?.x !== undefined
                            ? Math.round(position.x + scenarioObj.position.x * TILE_SIZE)
                            : Math.round(position.x + TILE_SIZE * 2 + tableRandom() * (roomWidth  - TILE_SIZE * 5));
                        const tableY = scenarioObj.position?.y !== undefined
                            ? Math.round(position.y + scenarioObj.position.y * TILE_SIZE)
                            : Math.round(position.y + TILE_SIZE * 2 + tableRandom() * (roomHeight - TILE_SIZE * 6));

                        const tableSprite = gameRef.add.sprite(tableX, tableY, textureKey);
                        tableSprite.setOrigin(0, 0);
                        tableSprite.name = textureKey;
                        tableSprite.objectId = `${roomId}_dynamic_table_${index}`;
                        tableSprite.setInteractive({ useHandCursor: true });
                        tableSprite.scenarioData = {
                            name: scenarioObj.name || decorDisplayName(textureKey),
                            type: 'table',
                            takeable: false,
                            readable: false,
                            observations: scenarioObj.observations || ''
                        };
                        dropHandCursorIfInert(tableSprite);   // no text and no action: no hand cursor

                        // Depth: same formula as regular objects (bottom-Y + 0.5)
                        const tableDepth = (tableSprite.y + tableSprite.height) + 0.5;
                        tableSprite.setDepth(tableDepth);
                        tableSprite.elevation = 0;
                        rooms[roomId].objects[tableSprite.objectId] = tableSprite;

                        group = { table: { sprite: tableSprite }, items: [], baseDepth: tableDepth, isDynamic: true };
                        tableGroups.push(group);
                        console.log(`Created dynamic table "${textureKey}" at room-relative (${tableX - position.x}, ${tableY - position.y})`);

                        // Add physics collision box – identical to the setup used for Tiled tables
                        // in processObject() so dynamic tables block the player the same way.
                        gameRef.physics.add.existing(tableSprite, true);
                        gameRef.time.delayedCall(0, () => {
                            if (tableSprite.body) {
                                tableSprite.body.immovable = true;
                                const box = applyTableBody(tableSprite, rooms[roomId]?.deskBoxes);
                                console.log(`Set dynamic table "${textureKey}" collision box (${box.kind}): ${box.w}x${box.h} at offset (${box.x}, ${box.y})`);
                                const player = window.player;
                                if (player && player.body) {
                                    gameRef.physics.add.collider(player, tableSprite);
                                    console.log(`Added collision between player and dynamic table: ${textureKey}`);
                                }
                            }
                        });

                    } else {
                        // --- Mode B: pair with the next available Tiled table ---
                        if (scenarioTableIndex < tableGroups.length) {
                            group = tableGroups[scenarioTableIndex];
                            scenarioTableIndex++;
                            console.log(`Assigning scenario tableItems to tableGroup[${scenarioTableIndex - 1}] (${scenarioObj.tableItems.length} items)`);
                        } else {
                            console.warn(`Scenario defines a table object but no matching Tiled table exists (scenarioTableIndex=${scenarioTableIndex}, tableGroups.length=${tableGroups.length})`);
                            return;
                        }
                    }

                    // Process each item in tableItems for the resolved group
                    scenarioObj.tableItems.forEach((tableItemObj, itemIndex) => {
                        const tiledItem = itemPool.findMatchFor(tableItemObj);
                        let sprite;
                        // True when the matched Tiled item lives in a table_items or
                        // conditional_table_items layer and therefore already has a
                        // designer-correct position relative to its table.
                        let fromTableLayer = false;

                        if (tiledItem) {
                            const imageName = itemPool.getImageNameFromObject(tiledItem);
                            const baseType = itemPool.extractBaseTypeFromImageName(imageName);
                            fromTableLayer = (
                                (itemPool.tableItemsByType[baseType]?.includes(tiledItem)) ||
                                (itemPool.conditionalTableItemsByType[baseType]?.includes(tiledItem))
                            );
                            sprite = createSpriteFromMatch(tiledItem, tableItemObj, position, roomId, index * 100 + itemIndex, map);
                            usedItems.add(imageName);
                            usedItems.add(baseType);
                            itemPool.reserve(tiledItem);
                            console.log(`Placed scenario table item: ${tableItemObj.type} using ${imageName} (fromTableLayer=${fromTableLayer})`);
                        } else {
                            // No Tiled item found – fall back to random room position;
                            // the repositioning below will move it onto the table.
                            sprite = createSpriteAtRandomPosition(tableItemObj, position, roomId, index * 100 + itemIndex, map);
                            console.warn(`No Tiled item found for scenario table item type "${tableItemObj.type}", will position on table surface`);
                        }

                        if (sprite) {
                            const tableSprite = group.table.sprite;

                            if (tableItemObj.x !== undefined || tableItemObj.y !== undefined) {
                                // Explicit table-relative coordinates: place the item at the
                                // given offset from the table's top-left corner.
                                // The scenario author is responsible for keeping the item
                                // within the table surface bounds.
                                if (tableItemObj.x !== undefined) sprite.x = Math.round(tableSprite.x + tableItemObj.x);
                                if (tableItemObj.y !== undefined) sprite.y = Math.round(tableSprite.y + tableItemObj.y);
                            } else if (group.isDynamic || !fromTableLayer) {
                                // Auto-position: reposition the item so it sits visually ON
                                // the table surface when:
                                //   • Mode A (dynamic table) – the table is at an arbitrary
                                //     position, so any Tiled item coordinates are for a
                                //     different table.
                                //   • Mode B (Tiled table) – only when the item did NOT come
                                //     from a table_items / conditional_table_items layer (i.e.
                                //     a floor item such as a bag whose Tiled Y is on the floor).
                                const itemSlot  = itemIndex + 1;
                                const slotCount = scenarioObj.tableItems.length + 1;

                                // Spread items evenly across the table width, centred on each slot.
                                sprite.x = Math.round(
                                    tableSprite.x + tableSprite.width * (itemSlot / slotCount) - sprite.width / 2
                                );

                                // Place the item so its BOTTOM sits at the bottom edge of the table
                                // sprite (which represents the front/surface in the top-down view).
                                //   target bottom Y  =  tableSprite.y + tableSprite.height
                                //   →  sprite.y       =  targetBottom - sprite.height
                                // Clamped to tableSprite.y so a tall item never floats above the table.
                                const targetBottomY = tableSprite.y + tableSprite.height;
                                sprite.y = Math.round(Math.max(tableSprite.y, targetBottomY - sprite.height));
                            }
                            // else: fromTableLayer && no explicit coords → keep Tiled position

                            // Depth will be recalculated by the final tableGroups pass
                            addScenarioItemToTableGroup(group, sprite, 'scenario_table_item', tableItemObj, roomId);
                        }
                    });

                    return; // This object is fully handled; skip the regular item-pool path
                }

                let sprite = null;
                let usedItem = null;
                let isTableItem = false;
                
                console.log(`Looking for scenario object type: ${objType}`);
                console.log(`Available regular items for ${objType}: ${itemPool.itemsByType[objType] ? itemPool.itemsByType[objType].length : 0}`);
                console.log(`Available conditional items for ${objType}: ${itemPool.conditionalItemsByType[objType] ? itemPool.conditionalItemsByType[objType].length : 0}`);
                console.log(`Available conditional table items for ${objType}: ${itemPool.conditionalTableItemsByType[objType] ? itemPool.conditionalTableItemsByType[objType].length : 0}`);
                
                // Find matching Tiled item using centralized pool matching
                // Priority: "as-type:" position (e.g. "as-type:pc" uses PC slots) > sprite name > object's own type
                usedItem = matchScenarioSlot(itemPool, scenarioObj);
                
                if (usedItem) {
                    // Check which layer this item came from to determine if it's a table item
                    const imageName = itemPool.getImageNameFromObject(usedItem);
                    const baseType = itemPool.extractBaseTypeFromImageName(imageName);
                    
                    // Determine source layer and log appropriately
                    let sourceLayer = 'unknown';
                    if (itemPool.itemsByType[baseType] && itemPool.itemsByType[baseType].includes(usedItem)) {
                        sourceLayer = 'items (regular)';
                        isTableItem = false;
                    } else if (itemPool.tableItemsByType[baseType] && itemPool.tableItemsByType[baseType].includes(usedItem)) {
                        sourceLayer = 'table_items (regular)';
                        isTableItem = true;
                    } else if (itemPool.conditionalItemsByType[baseType] && itemPool.conditionalItemsByType[baseType].includes(usedItem)) {
                        sourceLayer = 'conditional_items';
                        isTableItem = false;
                    } else if (itemPool.conditionalTableItemsByType[baseType] && itemPool.conditionalTableItemsByType[baseType].includes(usedItem)) {
                        sourceLayer = 'conditional_table_items';
                        isTableItem = true;
                    }
                    
                    console.log(`Using ${objType} from ${sourceLayer} layer`);
                    
                    // Create sprite from matched item
                    sprite = createSpriteFromMatch(usedItem, scenarioObj, position, roomId, index, map);

                    console.log(`Created ${objType} using ${imageName}`);

                    // Track this item as used
                    usedItems.add(imageName);
                    usedItems.add(baseType);
                    itemPool.reserve(usedItem);

                    // Override with explicit room-relative coordinates when specified.
                    // Tiled designer positions are ignored for coordinates-specified items.
                    // Coordinates are tile-based and converted to pixels (multiply by TILE_SIZE);
                    // an NPC put-down's px/py world-pixel centre is honoured too
                    applyScenarioObjectPosition(sprite, scenarioObj.position, position, roomPixelSize(map));

                    // A table-layer match joins the table it overlaps; anything else (or a
                    // table-layer match moved off every table) is stored at its own depth
                    placeMatchedScenarioItem({ sprite, isTableItem, sourceLayer, placeholder: imageName,
                        scenarioObj, tableObjects, tableGroups, position, roomId });

                } else {
                    // No matching item found, create at random position (existing fallback behavior)
                    sprite = createSpriteAtRandomPosition(scenarioObj, position, roomId, index, map);

                    // Override with explicit room-relative coordinates when specified.
                    // Coordinates are tile-based and converted to pixels (multiply by TILE_SIZE);
                    // an NPC put-down's px/py world-pixel centre is honoured too
                    applyScenarioObjectPosition(sprite, scenarioObj.position, position, roomPixelSize(map));

                    // Set depth and store
                    setDepthAndStore(sprite, position, roomId, false, scenarioObj);
                    registerSpriteVariantListeners(sprite, scenarioObj, roomId);
                }
            });
            
            // 3. Process unreserved Tiled items (existing background decoration items)
            // These are unconditional items that were not used by any scenario object
            const unreservedItems = itemPool.getUnreservedItems();
            
            // Separate table items from regular items for special processing
            const unreservedTableItems = [];
            const unreservedRegularItems = [];
            
            unreservedItems.forEach(tiledItem => {
                const imageName = itemPool.getImageNameFromObject(tiledItem);
                
                // Skip if this exact item was already used by scenario objects
                if (usedItems.has(imageName)) {
                    return;
                }
                
                // Skip if this item type is in starting inventory
                const baseType = itemPool.extractBaseTypeFromImageName(imageName);
                if (startInventoryTypes.has(baseType)) {
                    console.log(`Skipping unreserved item ${imageName} (baseType: ${baseType}) - marked as starting inventory item`);
                    return;
                }
                
                // Check if this is a table item by seeing if it's in tableItemsByType
                if (itemPool.tableItemsByType[baseType] && 
                    itemPool.tableItemsByType[baseType].includes(tiledItem)) {
                    unreservedTableItems.push(tiledItem);
                } else {
                    unreservedRegularItems.push(tiledItem);
                }
            });
            
            // Process regular unreserved items (chairs, lamps, etc.)
            unreservedRegularItems.forEach(tiledItem => {
                const imageName = itemPool.getImageNameFromObject(tiledItem);
                
                // Use processObject to create sprite with all properties (collision, animation, etc.)
                const result = processObject(tiledItem, position, roomId, 'item', map);
                processedTiledItems.add(tiledItem);
                if (result && result.sprite) {
                    // Store unreserved items so they're revealed
                    rooms[roomId].objects[result.sprite.objectId] = result.sprite;
                    console.log(`Added unreserved item ${imageName} to room objects`);
                }
            });
            
            // Process unreserved table items - need to group them with tables and set depth
            unreservedTableItems.forEach(tiledItem => {
                const imageName = itemPool.getImageNameFromObject(tiledItem);
                
                // Use processObject to create sprite with all properties
                const result = processObject(tiledItem, position, roomId, 'table_item', map);
                if (result && result.sprite) {
                    // Joins the table it overlaps; otherwise stored at processObject's depth
                    if (placeUnreservedTableItem(result, tableObjects, tableGroups, roomId)) {
                        console.log(`Added unreserved table item ${imageName} to table group`);
                    }
                }
            });
            
            // Final re-sort and depth assignment for all table groups 
            // (includes both scenario and unreserved table items)
            tableGroups.forEach(group => {
                // Sort items from north to south (lower Y values first)
                group.items.sort((a, b) => a.sprite.y - b.sprite.y);
                
                // Recalculate depths for all items in the group
                group.items.forEach((item, index) => {
                    // Table items don't need elevation - they're grouped with the table
                    const itemDepth = group.baseDepth + (index + 1) * 0.01;
                    item.sprite.setDepth(itemDepth);
                    
                    // No elevation for table items
                    item.sprite.elevation = 0;
                    console.log(`Final depth: table item ${item.sprite.name} to depth ${itemDepth} (position ${index + 1} of ${group.items.length})`);
                });
                
                // The behind-wall fade (systems/behind-wall-fade.js) fades a table's items with it
                group.table.sprite._tableItems = new Set(group.items.map(item => item.sprite));

                // Store all group items in room objects
                group.items.forEach(item => {
                    rooms[roomId].objects[item.sprite.objectId] = item.sprite;
                });
            });
            
            // Log summary of item usage
            console.log(`=== Item Usage Summary ===`);
            Object.entries(itemPool.itemsByType).forEach(([baseType, items]) => {
                console.log(`Regular items for ${baseType}: ${items.length} available`);
            });
            Object.entries(itemPool.tableItemsByType).forEach(([baseType, items]) => {
                console.log(`Regular table items for ${baseType}: ${items.length} available`);
            });
            Object.entries(itemPool.conditionalItemsByType).forEach(([baseType, items]) => {
                console.log(`Conditional items for ${baseType}: ${items.length} available`);
            });
            Object.entries(itemPool.conditionalTableItemsByType).forEach(([baseType, items]) => {
                console.log(`Conditional table items for ${baseType}: ${items.length} available`);
            });
            
            return usedItems;
        }
        
        // Helper function to process individual objects
        function processObject(obj, position, roomId, type, map) {
            // Find the tileset that contains this GID
            // Handle multiple tileset instances by finding the most recent one
            let tileset = null;
            let localTileId = 0;
            let bestMatch = null;
            let bestMatchIndex = -1;
            
            for (let i = 0; i < map.tilesets.length; i++) {
                const ts = map.tilesets[i];
                // Handle tilesets with undefined tilecount (individual object tilesets)
                const maxGid = ts.tilecount ? ts.firstgid + ts.tilecount : ts.firstgid + 1;
                if (obj.gid >= ts.firstgid && obj.gid < maxGid) {
                    // Prefer objects tilesets, and among those, prefer the most recent (highest index)
                    if (ts.name === 'objects' || ts.name.includes('objects/') || ts.name.includes('tables/')) {
                        if (bestMatchIndex < i) {
                            bestMatch = ts;
                            bestMatchIndex = i;
                            tileset = ts;
                            localTileId = obj.gid - ts.firstgid;
                        }
                    } else if (!bestMatch) {
                        // Fallback to any matching tileset if no objects tileset found
                        tileset = ts;
                        localTileId = obj.gid - ts.firstgid;
                    }
                }
            }
            
            if (tileset && (tileset.name === 'objects' || tileset.name.includes('objects/') || tileset.name.includes('tables/'))) {
                // This is an ImageCollection or individual object tileset, get the image data
                let imageName = null;
                
                // Check if this is an ImageCollection with images array
                if (tileset.images && tileset.images[localTileId]) {
                    // Get image from the images array
                    const imageData = tileset.images[localTileId];
                    if (imageData && imageData.name) {
                        imageName = imageData.name;
                    }
                } else if (tileset.tileData && tileset.tileData[localTileId]) {
                    // Fallback: get from tileData
                    const tileData = tileset.tileData[localTileId];
                    if (tileData && tileData.image) {
                        const imagePath = tileData.image;
                        imageName = imagePath.split('/').pop().replace('.png', '');
                    }
                } else if (tileset.name.includes('objects/') || tileset.name.includes('tables/')) {
                    // This is an individual object or table tileset, extract name from tileset name
                    imageName = tileset.name.split('/').pop().replace('.png', '');
                }
                
                if (imageName) {
                    console.log(`Creating object from ImageCollection: ${imageName} at (${obj.x}, ${obj.y})`);
                    
                    // Create sprite at the object's position with pixel-perfect coordinates
                    // A map's own notes5 left as decoration is a found-looking note, not the Notepad
                    const sprite = gameRef.add.sprite(
                        Math.round(position.x + obj.x),
                        Math.round(position.y + obj.y - obj.height), // Adjust for Tiled's coordinate system
                        notePicture(imageName, null)
                    );
                    if (imageName === 'notes5' || imageName === 'lockpick') fitSwappedToSlot(sprite, obj.width, obj.height);
                    
                    // Animated prop (candle flames): a no-op unless the scenario opts in
                    window.applyPropAnimation?.(sprite, imageName, window.gameScenario);

                    // Set sprite properties
                    sprite.setOrigin(0, 0);
                    sprite.name = imageName;
                    sprite.objectId = `${roomId}_${imageName}_${obj.id}`;
                    sprite.setInteractive({ useHandCursor: true });
                    
                    // Check if this is a wheeled, spinnable prop.
                    // Swivel props are named "<base>-rotate<N>" with 8 rotation frames
                    // (chairs). Some static props placed from a tileset are treated as
                    // swivel props too: they swap to an 8-direction sheet at runtime, so
                    // every existing placement rolls and spins like a chair.
                    const rotateMatch = imageName.match(/^(.*)-rotate(\d+)$/);
                    // A swivel prop placed as a table (things set on it, e.g. m08's server-room
                    // tool trolley with a printout) stays put, so its items don't float.
                    const staticSwivel = type === 'table' ? null : STATIC_SWIVEL_PROPS[imageName];
                    if ((imageName.startsWith('chair-') && !imageName.startsWith('chair-waiting')) || rotateMatch || staticSwivel) {
                        sprite.hasWheels = true;
                        sprite.fixedChair = isFixedChair(obj);   // Tiled property fixed = true: never shoved
                        sprite.walkToChair = isWalkToChair(obj); // Tiled property walkTo = true: a needs NPC walks to it

                        // Check if this is a swivel prop (rotating chair, crash cart, wheelchair)
                        if (rotateMatch || staticSwivel) {
                            sprite.isSwivelChair = true;

                            // Determine the rotation base and starting frame
                            let base, frameNumber;
                            if (staticSwivel) {
                                ({ base, frameNumber } = staticSwivel);
                            } else {
                                base = `${rotateMatch[1]}-rotate`;
                                frameNumber = parseInt(rotateMatch[2]);
                            }

                            sprite.currentFrame = frameNumber - 1; // Convert to 0-based index
                            sprite.rotationSpeed = 0;
                            sprite.maxRotationSpeed = 0.15; // Slower maximum rotation speed
                            sprite.originalTexture = `${base}${frameNumber}`; // Rotation texture name
                            sprite.spinDirection = 0; // -1 for counter-clockwise, 1 for clockwise, 0 for no spin

                            // Swap the static prop to its rotation sheet so its
                            // dimensions (used for elevation + collision box below) match.
                            // The rotation frames sit on a larger canvas; the per-prop
                            // offset lines the starting frame up with the static image.
                            if (staticSwivel && gameRef.textures.exists(sprite.originalTexture)) {
                                sprite.setTexture(sprite.originalTexture);
                                sprite.x += staticSwivel.offsetX || 0;
                                sprite.y += staticSwivel.offsetY || 0;
                                sprite.swivelBody = staticSwivel.body || null;
                            }
                            // A seat family's measured block is its body (SEAT_BOX_PLAN.md Q0,
                            // section 5): the exec chairs' 18 x 8 on the castor base; white
                            // chairs' block equals the generic box below.
                            if (!staticSwivel) sprite.swivelBody = bodyOfBlock(blockFor(sprite));
                        }

                        // Calculate elevation for chairs (same as other objects)
                        const roomTopY = position.y;
                        const backWallThreshold = roomTopY + (2 * 32); // Back wall is top 2 tiles
                        const itemBottomY = sprite.y + sprite.height;
                        const elevation = itemBottomY < backWallThreshold && !northOpenAt(roomId) ? (backWallThreshold - itemBottomY) : 0;
                        sprite.elevation = elevation;
                        
                    }
                    
                    // Check if this is an animated plant
                    if (imageName.startsWith('plant-large11-top-ani') || 
                        imageName.startsWith('plant-large12-top-ani') || 
                        imageName.startsWith('plant-large13-top-ani') ||
                        imageName.startsWith('planter-fig1-top-ani')) {
                        
                        sprite.isAnimatedPlant = true;
                        sprite.originalScaleX = sprite.scaleX;
                        sprite.originalScaleY = sprite.scaleY;
                        sprite.originalX = Math.round(sprite.x); // Store pixel-perfect position
                        sprite.originalY = Math.round(sprite.y); // Store pixel-perfect position
                        sprite.originalWidth = Math.round(sprite.width);
                        sprite.originalHeight = Math.round(sprite.height);
                        
                        // Determine which animation to use based on the plant type
                        if (imageName.startsWith('plant-large11-top-ani')) {
                            sprite.animationKey = 'plant-large11-bump';
                        } else if (imageName.startsWith('plant-large12-top-ani')) {
                            sprite.animationKey = 'plant-large12-bump';
                        } else if (imageName.startsWith('plant-large13-top-ani')) {
                            sprite.animationKey = 'plant-large13-bump';
                        } else if (imageName.startsWith('planter-fig1-top-ani')) {
                            sprite.animationKey = 'planter-fig1-bump';
                        }
                        
                        // Ensure the sprite is positioned on pixel boundaries
                        sprite.x = Math.round(sprite.x);
                        sprite.y = Math.round(sprite.y);
                        
                        console.log(`Animated plant ${imageName} ready with animation ${sprite.animationKey}`);
                    }
                    
                    // Set depth based on world Y position with elevation
                    const objectBottomY = sprite.y + sprite.height;
                    
                    // Calculate elevation for items on the back wall (top 2 tiles of room)
                    const roomTopY = position.y;
                    const backWallThreshold = roomTopY + (2 * 32); // Back wall is top 2 tiles
                    const itemBottomY = sprite.y + sprite.height;
                    const elevation = itemBottomY < backWallThreshold && !northOpenAt(roomId) ? (backWallThreshold - itemBottomY) : 0;
                    
                    // Tie-break back-wall items by feet position (see setDepthAndStore)
                    const wallTieBreak = elevation > 0 ? (itemBottomY - roomTopY) * 0.001 : 0;
                    const objectDepth = objectBottomY + 0.5 + elevation + wallTieBreak;
                    sprite.setDepth(objectDepth);
                    
                    // Store elevation for debugging
                    sprite.elevation = elevation;
                    
                    // Apply rotation if specified
                    if (obj.rotation) {
                        sprite.setRotation(Phaser.Math.DegToRad(obj.rotation));
                    }
                    
                    // Initially hide the object
                    sprite.setVisible(false);
                    
                    // Set up collision for tables
                    if (type === 'table') {
                        // Add physics body to table (static body)
                        gameRef.physics.add.existing(sprite, true);
                        
                        // Wait for the next frame to ensure body is fully initialized
                        gameRef.time.delayedCall(0, () => {
                            if (sprite.body) {
                                // Use direct property assignment (fallback method)
                                sprite.body.immovable = true;
                                
                                // Collision box: today's bottom quarter inset 10 px, or the desk's
                                // floor footprint when the map has opted in (applyTableBody)
                                const box = applyTableBody(sprite, rooms[roomId]?.deskBoxes);

                                console.log(`Set table ${imageName} collision box (${box.kind}): ${box.w}x${box.h} at offset (${box.x}, ${box.y})`);
                                
                                // Add collision with player
                                const player = window.player;
                                if (player && player.body) {
                                    gameRef.physics.add.collider(player, sprite);
                                    console.log(`Added collision between player and table: ${imageName}`);
                                }
                            }
                        });
                    }
                    
                    // Set up physics for chairs with wheels
                    if (sprite.hasWheels) {
                        // Add physics body to chair (dynamic body for movement)
                        gameRef.physics.add.existing(sprite, false);
                        
                        // Wait for the next frame to ensure body is fully initialized
                        gameRef.time.delayedCall(0, () => {
                            if (sprite.body) {
                                // Set chair as movable
                                const motion = chairMotion(sprite.fixedChair);
                                sprite.body.immovable = motion.immovable;
                                sprite.body.setImmovable(motion.immovable);
                                
                                // Set collision box at base of chair
                                const chairWidth = sprite.width;
                                const chairHeight = sprite.height;
                                const collisionWidth = chairWidth - 10; // 5px inset on each side
                                const collisionHeight = chairHeight / 3; // Bottom third
                                const offsetX = 5; // 5px inset from left
                                const offsetY = chairHeight - collisionHeight; // Bottom third
                                
                                if (sprite.swivelBody) {
                                    const b = sprite.swivelBody;
                                    sprite.body.setSize(b.w, b.h);
                                    sprite.body.setOffset(b.x, b.y);
                                } else {
                                    sprite.body.setSize(collisionWidth, collisionHeight);
                                    sprite.body.setOffset(offsetX, offsetY);
                                }
                                
                                // Set physics properties for bouncing
                                sprite.body.setBounce(motion.bounce, motion.bounce);
                                sprite.body.setDrag(motion.drag, motion.drag);
                                sprite.body.setMaxVelocity(200, 200);
                                
                                
                                // Add collision with player
                                const player = window.player;
                                if (player && player.body) {
                                    // Create collision callback function
                                    const collisionCallback = (player, chair) => {
                                        if (chair.isSwivelChair) {
                                            calculateChairSpinDirection(player, chair);
                                        }
                                    };
                                    
                                    gameRef.physics.add.collider(player, sprite, collisionCallback);
                                }
                                
                                // Store chair reference for collision detection
                                if (!window.chairs) {
                                    window.chairs = [];
                                }
                                window.chairs.push(sprite);
                                
                                // Set up collision with other chairs and items
                                setupChairCollisions(sprite);
                            }
                        });
                    }
                    
                    // Store the object in the room
                    if (!rooms[roomId].objects) {
                        rooms[roomId].objects = {};
                    }
                    rooms[roomId].objects[sprite.objectId] = sprite;
                    
                    // Give default properties to tables (so NPC table collision detection works)
                    if (type === 'table') {
                        const cleanName = decorTypeKey(imageName);
                        sprite.scenarioData = {
                            name: decorDisplayName(imageName),
                            type: 'table',  // Mark explicitly as table type
                            takeable: false,
                            readable: false,
                            observations: ''   // undressed decor has no authored description: clicking it shows nothing
                        };
                        console.log(`Applied table properties to ${imageName}`);
                    }
                    
                    // Give default properties to regular items (non-scenario items)
                    if (type === 'item' || type === 'table_item') {
                        // Strip out suffix after first dash and any numbers for cleaner names
                        const cleanName = decorTypeKey(imageName);
                        sprite.scenarioData = {
                            name: decorDisplayName(imageName),
                            type: cleanName,
                            takeable: false,
                            readable: false,
                            observations: ''   // undressed decor has no authored description: clicking it shows nothing
                        };
                        console.log(`Applied default properties to ${type} ${imageName} -> ${cleanName}`);

                        // A cup of coffee or tea on the map is picked up like any
                        // consumable, then drunk from the inventory (consumables.js).
                        // Its object id is its stable item id, so the server's
                        // inventory and the used-up global both know it by that.
                        const cupName = drinkableCupName(imageName);
                        // ambientConsumables: false leaves the cup as scenery (no pickup)
                        if (cupName && window.gameScenario?.ambientConsumables !== false) {
                            Object.assign(sprite.scenarioData, {
                                id: sprite.objectId, name: cupName, type: imageName,
                                decor: true, takeable: true,
                                observations: window.gameScenario?.disableAttacks === true
                                    ? `${cupName}, still warm. Take it with you and drink it whenever you like.`
                                    : `${cupName}, still warm. Take it with you; drinking it gives back a little health.`
                            });
                            if (isObjectConsumed(sprite.objectId) || heldInSavedInventory(sprite.objectId)) {
                                sprite.scenarioData.consumed = true;
                                sprite.setVisible(false);
                                sprite.active = false;
                            } else {
                                sprite.interactable = true;
                            }
                        }
                    }
                    
                    // Make swivel chairs interactable but don't highlight them
                    if (sprite.isSwivelChair) {
                        sprite.interactable = true;
                        sprite.noInteractionHighlight = true;
                        console.log(`Marked swivel chair ${sprite.objectId} as interactable (no highlight)`);
                    }

                    // Static chairs the player can sit on (seating.js), likewise unhighlighted
                    if (!sprite.isSwivelChair && window.seating?.isStaticSeatTexture(imageName)) {
                        sprite.interactable = true;
                        sprite.noInteractionHighlight = true;
                        sprite.isSeat = true;
                    }
                    
                    // Note: Click handling is now done by the main scene's pointerdown handler
                    // which checks for all objects at the clicked position
                    
                    // Undressed decor (no authored text, no action) gets no hand cursor; a scenario object
                    // applied to this sprite later sets its own cursor again (applyScenarioProperties)
                    dropHandCursorIfInert(sprite);

                    console.log(`Created Tiled object: ${sprite.objectId} at (${sprite.x}, ${sprite.y})`);
                    
                    return { sprite, type };
                } else {
                    console.log(`No image data found for GID ${obj.gid} in objects tileset`);
                }
            } else if (tileset && tileset.name !== 'objects' && !tileset.name.includes('objects/')) {
                // Handle other tilesets (like tables) normally
                console.log(`Skipping non-objects tileset: ${tileset.name}`);
            } else {
                console.log(`No tileset found for GID ${obj.gid}`);
            }
            
            return null;
        }
        
        // Declared here (not after the Object Layer 1 block) so collision rectangles can use it
        const room = rooms[roomId];

        // Handle objects layer (legacy)
        const objectsLayer = map.getObjectLayer('Object Layer 1');
        console.log(`Object layer found for room ${roomId}:`, objectsLayer ? `${objectsLayer.objects.length} objects` : 'No objects layer');
        if (objectsLayer) {
            
            // Handle collision objects
            objectsLayer.objects.forEach(obj => {
                if (obj.name.toLowerCase().includes('collision') || obj.type === 'collision') {
                    console.log(`Creating collision object: ${obj.name} at (${obj.x}, ${obj.y})`);
                    
                    // Create invisible collision body with pixel-perfect coordinates
                    const collisionBody = gameRef.add.rectangle(
                        Math.round(position.x + obj.x + obj.width/2),
                        Math.round(position.y + obj.y + obj.height/2),
                        Math.round(obj.width),
                        Math.round(obj.height)
                    );
                    
                    // Make it invisible but with collision
                    collisionBody.setVisible(false);
                    collisionBody.setAlpha(0);
                    gameRef.physics.add.existing(collisionBody, true);
                    
                    // Add collision with player
                    const player = window.player;
                    if (player && player.body) {
                        gameRef.physics.add.collider(player, collisionBody);
                        console.log(`Added collision object: ${obj.name}`);
                    }
                    
                    // Store collision body in room for cleanup
                    if (!room.collisionBodies) {
                        room.collisionBodies = [];
                    }
                    room.collisionBodies.push(collisionBody);
                    // Outdoor rooms: the scenery edge also stops NPCs and pushables (like a wall box)
                    if (room.outdoor) {
                        if (!room.wallCollisionBoxes) room.wallCollisionBoxes = [];
                        room.wallCollisionBoxes.push(collisionBody);
                    }
                }
            });
            
            // Create a map of room objects by type for easy lookup
            const roomObjectsByType = {};
            objectsLayer.objects.forEach(obj => {
                if (!roomObjectsByType[obj.name]) {
                    roomObjectsByType[obj.name] = [];
                }
                roomObjectsByType[obj.name].push(obj);
            });
            
            // Legacy scenario object processing removed - now handled by conditional matching system
        }
        
        // Set up pending wall collision boxes if player is ready
        if (room && room.pendingWallCollisionBoxes && window.player && window.player.body) {
            room.pendingWallCollisionBoxes.forEach(collisionBox => {
                gameRef.physics.add.collider(window.player, collisionBox);
            });
            console.log(`Set up ${room.pendingWallCollisionBoxes.length} pending wall collision boxes for room ${roomId}`);
            // Clear pending collision boxes
            room.pendingWallCollisionBoxes = [];
        }
        
        // Set up collisions between existing chairs and new room objects
        setupExistingChairsWithNewRoom(roomId);
        
        // Initialize pathfinding for NPC patrol routes in this room
        const pfManager = pathfindingManager || window.pathfindingManager;
        if (pfManager && rooms[roomId]) {
            console.log(`🔧 Initializing pathfinding for room ${roomId}...`);
            pfManager.initializeRoomPathfinding(roomId, rooms[roomId], position);
        } else {
            console.warn(`⚠️ Cannot initialize pathfinding: pfManager=${!!pfManager}, room=${!!rooms[roomId]}`);
        }
        
        // ===== NPC SPRITE CREATION =====
        // Create NPC sprites for person-type NPCs in this room
        createNPCSpritesForRoom(roomId, rooms[roomId]);
        // A drop lying by a knocked-out body is drawn above it again after a reload
        window.npcHostileSystem?.liftDropsAboveBodies?.();
        // Office-life NPCs start in place (seated at their post), not walking there after the room shows
        window.seating?.settleRoomNPCs?.(roomId);

        window.lightingSystem?.registerRoom(roomId, roomData);

        // A new room can be the neighbour that releases an open join; the room the player is in opens its joins.
        // buildComplete is set only when every step above ran, so a half-built room never releases a guard.
        rooms[roomId].buildComplete = true;
        releaseOutdoorJoinGuards();
        if (rooms[roomId].outdoor && (window.currentPlayerRoom === roomId || window.gameScenario?.startRoom === roomId)) {
            openOutdoorJoinsFor(roomId);
        }
    } catch (error) {
        console.error(`Error creating room ${roomId}:`, error);
        console.error('Error details:', error.stack);
        // A half-built outdoor room stays in `rooms` (rooms are never unloaded, and teardown of its sprites, guards and
        // NPCs would be new risky code). It is marked buildFailed: no join guard is released into it, nothing retries it,
        // and a bump on the guard says the way is blocked.
        const failedOutdoor = roomData?.outdoor || window.gameScenario?.rooms?.[roomId]?.outdoor;
        if (failedOutdoor && !rooms[roomId]?.buildComplete) {
            if (rooms[roomId]) rooms[roomId].buildFailed = true;
            if (!outdoorFailedRooms.has(roomId)) {
                outdoorFailedRooms.add(roomId);
                console.error(`Outdoor room ${roomId} failed to build: its joins stay shut`);
            }
        }
    }
}

// True when a global variable is currently set to boolean true. Used by the
// revealOnGlobal object property so a planted/revealed object shows after a
// reload (the global is restored before the room reveals).
function isGlobalTrue(name) {
    return window.gameState?.globalVariables?.[name] === true;
}

// Keep a revealOnGlobal object hidden and non-interactive, and register (once)
// a listener that reveals it when its global turns true. Called from revealRoom
// for objects whose global is not yet true.
function hideUntilReveal(obj) {
    obj.setVisible(false);
    obj.interactable = false;
    try { obj.disableInteractive?.(); } catch (e) { /* sprite may lack an input zone */ }
    if (!obj._revealListenerRegistered && window.eventDispatcher) {
        obj._revealListenerRegistered = true;
        window.eventDispatcher.on(`global_variable_changed:${obj.revealOnGlobal}`, (data) => {
            if (data && data.value === true) showRevealedObject(obj);
        });
    }
}

// Hide a revealOnGlobal object again, without a listener: the first half of
// hideUntilReveal. Used by the needs system to stow a reveal slot (a printout
// filed away) so it can be revealed again by a direct showRevealedObject call
// (OFFICE_LIFE_PLAN 2.2 Part A). Its global is the caller's to reset.
export function hideRevealedObject(obj) {
    if (!obj || !obj.setVisible) return;
    obj.setVisible(false);
    obj.interactable = false;
    try { obj.disableInteractive?.(); } catch (e) { /* sprite may lack an input zone */ }
    if (obj.proximityGhost) {
        try { obj.proximityGhost.destroy?.(); } catch (e) { /* already gone */ }
        delete obj.proximityGhost;
    }
}

// Reveal an object previously held back by revealOnGlobal: make it visible and
// interactive again. Exported (and on window) for the needs system's reveal slots.
export function showRevealedObject(obj) {
    if (!obj || !obj.setVisible) return;
    obj.setVisible(true);
    obj.alpha = obj.originalAlpha || 1;
    try { obj.setInteractive?.({ useHandCursor: true }); } catch (e) { /* already interactive */ }
    returnToPlay(obj);
    console.log(`Revealed object on global ${obj.revealOnGlobal}: ${obj.objectId}`);
}

export function revealRoom(roomId, { setCurrent = true } = {}) {
    // IMPORTANT: revealRoom() makes graphics VISIBLE but does NOT mark as DISCOVERED
    // 
    // "Revealed" = graphics are loaded and visible (for rendering/performance)
    // "Discovered" = player has actually ENTERED the room (for gameplay/events)
    //
    // This separation allows us to:
    // 1. Preload/reveal rooms for performance without marking them as "visited"
    // 2. Trigger "room_discovered" events when player first ENTERS a room
    // 3. Keep "first visit" detection accurate for NPC reactions
    //
    // Rooms are marked as "discovered" in the door transition code, AFTER
    // the room_discovered event is emitted.
    
    if (rooms[roomId]) {
        const room = rooms[roomId];
        
        // Reveal all layers
        Object.values(room.layers).forEach(layer => {
            if (layer && layer.setVisible) {
                layer.setVisible(true);
                layer.setAlpha(1);
            }
        });
        
        // Show door sprites for this room
        if (room.doorSprites) {
            room.doorSprites.forEach(doorSprite => {
                if (doorSprite.visualSuppressed) return; // the hidden twin of a shared doorway (doors.js)
                doorSprite.setVisible(true);
                doorSprite.setAlpha(1);
                console.log(`Made door sprite visible for room ${roomId}`);
            });
        }
        
        // Show all objects
        if (room.objects) {
            console.log(`Revealing ${Object.keys(room.objects).length} objects in room ${roomId}`);
            Object.values(room.objects).forEach(obj => {
                if (obj && obj.setVisible && obj.active) { // Only show active objects
                    // revealOnGlobal: an object that stays hidden and non-interactive until a
                    // named global turns true, then appears — e.g. a keylogger that only shows
                    // on the PC once the player has planted it. Because globals are restored
                    // before the room reveals, a reload after the reveal shows it straight away.
                    // A one-time listener reveals it the moment the global flips while the
                    // player is already in the room.
                    if (obj.revealOnGlobal && !isGlobalTrue(obj.revealOnGlobal)) {
                        hideUntilReveal(obj);
                        return;
                    }
                    obj.setVisible(true);
                    obj.alpha = obj.active ? (obj.originalAlpha || 1) : 0.3;
                    console.log(`Made object visible: ${obj.objectId} at (${obj.x}, ${obj.y})`);
                }
            });
        } else {
            console.log(`No objects found in room ${roomId}`);
        }
        
        // NOTE: We do NOT add to discoveredRooms here!
        // Rooms are only marked as "discovered" when the player actually enters them
        // via door transition. This allows revealRoom() to be used for preloading/visibility
        // without affecting the "first visit" detection for NPC events.
    }
    if (setCurrent) currentRoom = roomId;
}

export function updatePlayerRoom() {
    const player = window.player;
    if (!player) {
        return;
    }

    const previousRoom = currentPlayerRoom;

    // Detect room by player's feet position — since each tile belongs to exactly one room,
    // the room whose floor area contains the player's feet is the current room.
    // The top 2 tile rows of each room are wall tiles, so floor starts at tile row 3.
    const playerBody = player.body;
    const playerFeetY = playerBody.y + playerBody.height;
    const playerCenterX = playerBody.x + playerBody.width / 2;
    const wallInset = TILE_SIZE * 2;

    let detectedRoom = null;
    for (const [roomId, room] of Object.entries(rooms)) {
        if (!room.map) continue;
        const floorTop = room.position.y + wallInset;
        const floorBottom = room.position.y + room.map.heightInPixels;
        const roomLeft = room.position.x;
        const roomRight = room.position.x + room.map.widthInPixels;

        if (playerFeetY >= floorTop && playerFeetY <= floorBottom &&
            playerCenterX >= roomLeft && playerCenterX <= roomRight &&
            ownsPoint(roomId, playerCenterX, playerFeetY, rooms, window.roomDimensions)) {
            detectedRoom = roomId;
            break;
        }
    }

    if (detectedRoom === currentPlayerRoom) {
        return;
    }

    // Room preload S3b: the first real entry to a previewed, unpromoted room waits for the server's yes (room-wake.js).
    // currentPlayerRoom is not set meanwhile, so this tick repeats and room_entered fires once, after release
    if (window.firstEntry) {
        window.firstEntry.onLeave?.(previousRoom);
        if (detectedRoom && window.firstEntry.holdEntry(detectedRoom)) return;
    }

    currentPlayerRoom = detectedRoom;
    window.currentPlayerRoom = detectedRoom;
    // The last room the player stood in, kept while they are in a doorway or gap ('' above)
    if (detectedRoom) window.lastPlayerRoom = detectedRoom;

    ensureAmbientListenersRegistered();
    recalculateAmbientVolume(detectedRoom);

    if (!detectedRoom) {
        return; // Player is in a wall/gap area — keep previous for events
    }

    if (!discoveredRooms.has(detectedRoom)) {
        revealRoom(detectedRoom);
    }

    if (window.eventDispatcher) {
        const isFirstVisit = !discoveredRooms.has(detectedRoom);
        window.eventDispatcher.emit('room_entered', {
            roomId: detectedRoom,
            previousRoom: previousRoom,
            firstVisit: isFirstVisit
        });
        window.eventDispatcher.emit(`room_entered:${detectedRoom}`, {
            roomId: detectedRoom,
            previousRoom: previousRoom,
            firstVisit: isFirstVisit
        });
        if (isFirstVisit) {
            window.eventDispatcher.emit('room_discovered', {
                roomId: detectedRoom,
                previousRoom: previousRoom
            });
            discoveredRooms.add(detectedRoom);
            window.discoveredRooms = discoveredRooms;
        }
        if (previousRoom) {
            window.eventDispatcher.emit('room_exited', {
                roomId: previousRoom,
                nextRoom: detectedRoom
            });
        }
    }
}

// --- Ambient sound: event-driven zone model ---
// Zone 0 (source room): 1.0 — always, regardless of door state
// Zone 1 (directly adjacent room): 0.125 if connecting door is open, 0.01 if closed (barely audible)
// Zone 2+: 0 (silent)

let ambientListenersRegistered = false;

function ensureAmbientListenersRegistered() {
    if (ambientListenersRegistered || !window.eventDispatcher) return;
    ambientListenersRegistered = true;
    window.eventDispatcher.on('door_opened', ({ roomId, connectedRoom }) => {
        if (currentPlayerRoom === roomId || currentPlayerRoom === connectedRoom) {
            recalculateAmbientVolume(currentPlayerRoom);
        }
    });
    window.eventDispatcher.on('outdoor_join_opened', ({ roomId, connectedRoom }) => {
        if (currentPlayerRoom === roomId || currentPlayerRoom === connectedRoom) {
            recalculateAmbientVolume(currentPlayerRoom);
        }
    });
}

// The choice of key and level is the pure systems/ambient-choice.js (slice 20). Without
// roomTone it gives exactly the old rooms-order loop; with it, the four-step bed order.
function recalculateAmbientVolume(playerRoom) {
    const sm = window.soundManager;
    if (!sm || !window.gameScenario?.rooms) return;
    const roomTone = window.gameScenario.roomTone === true;
    // A lodge loop still queued for the room the player is in jumps the download queue
    const ownLoop = window.gameScenario.rooms[playerRoom]?.ambientSound;
    if (ownLoop) sm.prioritiseLoop?.(ownLoop);

    // Is roomId directly adjacent to the player's room via any door, and is one open?
    const link = (roomId) => {
        let adjacent = false, open = false;
        for (const room of Object.values(rooms)) {
            if (!room.doorSprites) continue;
            for (const door of room.doorSprites) {
                const props = door.doorProperties;
                if (!props) continue;
                if ((props.roomId === playerRoom && props.connectedRoom === roomId) ||
                    (props.roomId === roomId && props.connectedRoom === playerRoom)) {
                    adjacent = true;
                    if (props.open) open = true;
                }
            }
        }
        // An outdoor open join has no door sprite and nothing shuts it: adjacent and open
        if (!adjacent && outdoorRoomsLib.joinSideBetween(window.gameScenario?.rooms, playerRoom, roomId)) { adjacent = true; open = true; }
        return { adjacent, open };
    };
    const choice = chooseAmbient({
        rooms: Object.entries(window.gameScenario.rooms), playerRoom, link, roomTone,
        profileFor: (id) => window.officeRoomTone?.profileFor?.(id) || null,
        isLoaded: (key) => !!sm.sounds?.[key],
        isDormant: (id) => window.roomDormancy?.isDormant?.(id) === true
    });
    if (roomTone) window.ambientChoice = { room: playerRoom, ...choice };
    if (choice.keep) return; // a north or south doorway: the bed carries on
    const opts = roomTone ? { crossfade: true } : undefined;
    if (choice.key) { sm.fadeAmbientTo(choice.key, choice.level, 400, opts); return; }
    // Not in or adjacent to any ambient room (or no bed) — fade out
    if (sm.currentAmbient) sm.fadeAmbientTo(sm.currentAmbient, 0, 400, opts);
}

/** Recalculate the ambient loop for the player's current room (room tone at spawn, slice 20). */
export function refreshAmbient() {
    recalculateAmbientVolume(currentPlayerRoom || null);
}
if (typeof window !== 'undefined') window.refreshAmbient = refreshAmbient;


// Door collisions are now handled by sprite-based system
export function setupDoorCollisions() {
    console.log('Door collisions are now handled by sprite-based system');
}

/**
 * Create NPC sprites for all person-type NPCs in a room
 * @param {string} roomId - Room ID
 * @param {Object} roomData - Room data object
 */
function createNPCSpritesForRoom(roomId, roomData) {
    if (!window.npcManager) {
        console.warn('⚠️ NPCManager not available, skipping NPC sprite creation');
        return;
    }
    
    if (!gameRef) {
        console.warn('⚠️ Game instance not available, skipping NPC sprite creation');
        return;
    }
    
    // Get all NPCs that should appear in this room
    const npcsInRoom = getNPCsForRoom(roomId);
    
    if (npcsInRoom.length === 0) {
        return; // No NPCs for this room
    }
    
    console.log(`Creating ${npcsInRoom.length} NPC sprites for room ${roomId}`);
    
    // Initialize NPC sprites array if needed
    if (!roomData.npcSprites) {
        roomData.npcSprites = [];
    }
    
    npcsInRoom.forEach(npc => {
        // Only create sprites for person-type NPCs
        if (npc.npcType === 'person' || npc.npcType === 'both') {
            try {
                const sprite = NPCSpriteManager.createNPCSprite(gameRef, npc, roomData);
                
                if (sprite) {
                    // Store sprite reference
                    roomData.npcSprites.push(sprite);
                    
                    // Set up collision with player
                    if (window.player) {
                        NPCSpriteManager.createNPCCollision(gameRef, sprite, window.player);
                    }
                    
                    // Set up wall and chair collisions (same as player gets)
                    NPCSpriteManager.setupNPCEnvironmentCollisions(gameRef, sprite, roomId);

                    // Set up NPC-to-NPC collisions with all other NPCs in this room
                    NPCSpriteManager.setupNPCToNPCCollisions(gameRef, sprite, roomId, roomData.npcSprites);

                    // Register behavior for all sprite-based NPCs
                    // Even NPCs without explicit behavior get registered to enable
                    // home return behavior when pushed by player
                    if (window.npcBehaviorManager) {
                        window.npcBehaviorManager.registerBehavior(
                            npc.id,
                            sprite,
                            npc.behavior || {} // Use empty config if no behavior specified
                        );
                        if (npc.behavior) {
                            console.log(`🤖 Behavior registered for ${npc.id}`);
                        } else {
                            console.log(`🏠 Default behavior (home return) registered for ${npc.id}`);
                        }
                    }

                    console.log(`✅ NPC sprite created: ${npc.id} in room ${roomId}`);
                }
            } catch (error) {
                console.error(`❌ Error creating NPC sprite for ${npc.id}:`, error);
            }
        }
    });
    
    // Auto-enable LOS visualization if any NPC has los.visualize = true
    if (window.npcManager && gameRef) {
        console.log(`👁️ Checking ${npcsInRoom.length} NPCs for LOS visualization requests...`);
        npcsInRoom.forEach(npc => {
            console.log(`   NPC "${npc.id}": los=${!!npc.los}, visualize=${npc.los?.visualize}`);
        });
        
        const hasVisualNPC = npcsInRoom.some(npc => npc.los?.visualize === true);
        console.log(`👁️ hasVisualNPC: ${hasVisualNPC}`);
        
        if (hasVisualNPC) {
            console.log(`👁️ Auto-enabling LOS visualization for room ${roomId}`);
            console.log(`   npcManager: ${!!window.npcManager}`);
            console.log(`   gameRef: ${!!gameRef}`);
            
            // Get the current scene instance - need to get it from the scene manager
            // gameRef.scene is the SceneManager, we need gameRef.scene.getScene() to get the actual scene
            let currentScene = null;
            if (gameRef && gameRef.scene && typeof gameRef.scene.getScene === 'function') {
                // Get the running scene from the scene manager
                currentScene = gameRef.scene.getScene('default') || 
                               gameRef.scene.scenes?.[0];
            }
            // Same typeof guard as the branch above: window.game is not always a
            // Phaser.Game. On a Scene, .scene is a ScenePlugin, which has get()
            // and no getScene() -- calling it threw TypeError during room
            // creation. Fall back through both shapes rather than assuming.
            if (!currentScene && window.game?.scene) {
                const mgr = window.game.scene;
                if (typeof mgr.getScene === 'function') {
                    currentScene = mgr.getScene('default');
                } else if (typeof mgr.get === 'function') {
                    currentScene = mgr.get('default');
                }
                currentScene = currentScene || mgr.scenes?.[0];
            }
            
            console.log(`   currentScene: ${!!currentScene}, key: ${currentScene?.key}, isScene: ${currentScene?.add ? 'yes' : 'no'}`);
            
            if (currentScene && typeof currentScene.add?.graphics === 'function') {
                window.npcManager.setLOSVisualization(true, currentScene, false);
            } else {
                console.warn(`⚠️ Cannot get valid Phaser scene for LOS visualization`, {
                    currentScene: !!currentScene,
                    hasAddMethod: !!currentScene?.add,
                    hasGraphicsMethod: typeof currentScene?.add?.graphics
                });
            }
        } else {
            console.log(`👁️ No NPCs requesting LOS visualization in room ${roomId}`);
        }
    } else {
        console.log(`👁️ Cannot auto-enable LOS: npcManager=${!!window.npcManager}, gameRef=${!!gameRef}`);
    }
}

/**
 * Get all NPCs configured to appear in a specific room
 * @param {string} roomId - Room ID to check
 * @returns {Array} Array of NPC objects for this room
 */
function getNPCsForRoom(roomId) {
    if (!window.npcManager) {
        return [];
    }
    
    const allNPCs = Array.from(window.npcManager.npcs.values());
    return allNPCs.filter(npc => npc.roomId === roomId);
}

/**
 * Destroy NPC sprites when room is unloaded
 * @param {string} roomId - Room ID being unloaded
 */
export function unloadNPCSprites(roomId) {
    if (!rooms[roomId]) return;
    
    const roomData = rooms[roomId];
    
    if (roomData.npcSprites && Array.isArray(roomData.npcSprites)) {
        console.log(`Destroying ${roomData.npcSprites.length} NPC sprites for room ${roomId}`);
        
        roomData.npcSprites.forEach(sprite => {
            if (sprite && !isGone(sprite)) {
                // A swing on a destroyed sprite never completes: close its record and give back its attack token now
                if (sprite.npcId) { window.npcCombat?.cancelAttack?.(sprite.npcId, 'phase'); window.npcCombat?.clearHold?.(sprite.npcId); }
                NPCSpriteManager.destroyNPCSprite(sprite);
            }
        });
        
        roomData.npcSprites = [];
    }
}

// Export for global access
window.initializeRooms = initializeRooms;
window.setupDoorCollisions = setupDoorCollisions;
window.loadRoom = loadRoom;
window.unloadNPCSprites = unloadNPCSprites;
window.relocateNPCSprite = NPCSpriteManager.relocateNPCSprite;

// Export functions for module imports
export { updateDoorSpritesVisibility };

// The needs system (npc-needs.js) reaches these through window, so it needs no static import
if (typeof window !== 'undefined') {
    window.showRevealedObject = showRevealedObject;
    window.hideRevealedObject = hideRevealedObject;
}
