// ─────────────────────────────────────────────────────────────────────────────
// DEBUG FLAG — flip this single constant to true to enable all debug visuals:
//   • Phaser physics collision-box overlay
//   • Player path-finding line with waypoint circles and index labels
//   • NPC hostile chase-path overlay
//   • Console pathfinding spam (window.pathfindingDebug)
// You can also toggle at runtime with the backtick key (visual) or
// Shift+backtick (console), or set window.breakEscapeDebug = true in DevTools.
// ─────────────────────────────────────────────────────────────────────────────
export const BREAK_ESCAPE_DEBUG = false;

// Game constants
export const TILE_SIZE = 32;

// Room lighting draws a light map at LIGHT_DEPTH (systems/lighting.js). Markers that
// must stay readable in a dark room (talk icons, health bars, damage numbers) go
// above it, keeping their order among themselves.
export const LIGHT_DEPTH = 100000;
export function overlayDepth(depth) {
    return window.lightingSystem ? LIGHT_DEPTH + 10 + depth / 100 : depth;
}

// A fight's warnings (the "!" and the guard's shield) tell the player to stop or hit now, so they go over the
// damage numbers (1000) and the speaker's own bubble (npc-world-bubbles.js: 8500 with lighting off), and under the
// combat flash (10000).
export function fightMarkDepth() {
    return window.lightingSystem ? overlayDepth(1010) : 8600;
}
export const DOOR_ALIGN_OVERLAP = 32 * 3;
export const GRID_SIZE = 32;

// Grid unit system constants for room layout
// Grid units are the base stacking size for rooms
export const GRID_UNIT_WIDTH_TILES = 5;    // 5 tiles wide
export const GRID_UNIT_HEIGHT_TILES = 4;   // 4 tiles tall (stacking area)
export const VISUAL_TOP_TILES = 2;         // Top 2 rows are visual wall overlay

// Calculated grid unit sizes in pixels
export const GRID_UNIT_WIDTH_PX = GRID_UNIT_WIDTH_TILES * TILE_SIZE;    // 160px
export const GRID_UNIT_HEIGHT_PX = GRID_UNIT_HEIGHT_TILES * TILE_SIZE;  // 128px

// Pathfinding grid resolution (px per cell). Smaller than TILE_SIZE so the
// player can navigate gaps narrower than a full 32px tile.
export const PATHFINDING_STEP = 8;

export const MOVEMENT_SPEED = 150;
export const RUN_SPEED_MULTIPLIER = 1.5; // Speed multiplier when holding shift
export const RUN_ANIMATION_MULTIPLIER = 1.5; // Animation speed multiplier when holding shift
export const ARRIVAL_THRESHOLD = 8;
export const PATH_UPDATE_INTERVAL = 500;
export const STUCK_THRESHOLD = 1;
export const STUCK_TIME = 500;
export const INVENTORY_X_OFFSET = 50;
export const INVENTORY_Y_OFFSET = 50;
export const CLICK_INDICATOR_DURATION = 800; // milliseconds
export const CLICK_INDICATOR_SIZE = 20; // pixels
export const PLAYER_FEET_OFFSET_Y = 30; // Adjust based on your sprite's feet position (64px sprite)

// Sprite dimensions and padding
export const SPRITE_SIZE_ATLAS = 80; // Atlas sprites (PixelLab) are 80x80px
export const SPRITE_SIZE_LEGACY = 64; // Legacy sprites are 64x64px
export const SPRITE_PADDING_BOTTOM_ATLAS = 6; // Atlas sprites have 16px padding at bottom
export const SPRITE_PADDING_BOTTOM_LEGACY = 4; // Legacy sprites have minimal bottom padding

// Large atlases (a big character such as dagon: 128x128 cells, native size) say
// their cell size and feet row in the atlas JSON meta (frameSize, feetY, written by
// tools/convert_pixellab_to_spritesheet.py with canvas "auto"). 80x80 atlases have no such
// meta and keep the numbers below: feet on row 69, a 20x10 body at (30, 66), 6px of padding.
export const ATLAS_FEET_Y_DEFAULT = 69;
export const ATLAS_BODY_SMALL = { w: 20, h: 10 };   // 80px atlases
export const ATLAS_BODY_LARGE = { w: 40, h: 14 };   // atlases with a cell over 80px

/**
 * The feet-anchored collision body, the bottom padding used for depth sorting, and the KO
 * drop for an atlas whose frames are frameW x frameH with the feet on row feetY.
 * An 80x80 atlas gives exactly the old hard-coded values (20x10 at 30,66; padding 6).
 *   body.bottom sits 7px (small) or 9px (large) under the feet row; the padding puts the
 *   depth line 5px under the feet row.
 * @param {number} frameW
 * @param {number} frameH
 * @param {number} [feetY] - feet row in the cell; default ATLAS_FEET_Y_DEFAULT for 80px, else frameH - 11
 * @param {number} [koDrop=40] - px a knocked-out body is lowered (40 = the stock death fall)
 * @returns {{bodyW:number, bodyH:number, offsetX:number, offsetY:number, paddingBottom:number, feetY:number, koDrop:number}}
 */
export function atlasBodyMetrics(frameW = SPRITE_SIZE_ATLAS, frameH = SPRITE_SIZE_ATLAS, feetY, koDrop = 40) {
    const large = Math.max(frameW, frameH) > SPRITE_SIZE_ATLAS;
    const feet = Number.isFinite(feetY) ? feetY : (large ? frameH - 11 : ATLAS_FEET_Y_DEFAULT);
    const { w: bodyW, h: bodyH } = large ? ATLAS_BODY_LARGE : ATLAS_BODY_SMALL;
    // Small: feet - 3 (66 for feet 69); large: feet - 5, so the body straddles the feet row.
    const offsetY = feet - (large ? 5 : 3);
    return {
        bodyW, bodyH,
        offsetX: Math.round((frameW - bodyW) / 2),
        offsetY,
        paddingBottom: frameH - feet - 5,
        feetY: feet,
        koDrop
    };
}

/**
 * How far an overhead marker (talk icon, health bar, influence pips, damage number, "!") sits
 * higher for a sprite taller than the stock 80px cell: half the extra height, because the
 * sprite's origin is its centre. 0 for every 80px (and legacy 64px) sprite, so the stock
 * offsets (-40 bars, -38 icons, -30 numbers) are unchanged for the existing cast.
 */
export function overheadLift(sprite) {
    return Math.max(0, (sprite?.displayHeight || SPRITE_SIZE_ATLAS) - SPRITE_SIZE_ATLAS) / 2;
}

/** Bottom padding of a sprite's frame for depth sorting: its atlas metrics, else the stock value. */
export function spritePaddingBottom(sprite) {
    if (Number.isFinite(sprite?._paddingBottom)) return sprite._paddingBottom;
    return sprite?.isAtlas ? SPRITE_PADDING_BOTTOM_ATLAS : SPRITE_PADDING_BOTTOM_LEGACY;
}

// Room visibility settings
export const HIDE_ROOMS_INITIALLY = true;
export const HIDE_ROOMS_ON_EXIT = false;
export const HIDE_NON_ADJACENT_ROOMS = false;

// Interaction constants
export const INTERACTION_CHECK_INTERVAL = 100; // Only check interactions every 100ms
export const INTERACTION_RANGE = 1 * TILE_SIZE; // Half of previous range (32px)
export const INTERACTION_RANGE_SQ = INTERACTION_RANGE * INTERACTION_RANGE;
export const DOOR_INTERACTION_RANGE = 2 * TILE_SIZE; // 64px — range at which players can interact with doors
export const DOOR_INTERACTION_RANGE_SQ = DOOR_INTERACTION_RANGE * DOOR_INTERACTION_RANGE;
export const ROOM_CHECK_THRESHOLD = 32; // Only check for room changes when player moves this many pixels

// Bluetooth constants
export const BLUETOOTH_SCAN_RANGE = TILE_SIZE * 2; // 2 tiles range for Bluetooth scanning
export const BLUETOOTH_SCAN_INTERVAL = 200; // Scan every 200ms for more responsive updates

// Game configuration (only available when Phaser is loaded)
export const GAME_CONFIG = typeof Phaser !== 'undefined' ? {
    type: Phaser.AUTO,
    width: 640,  // Classic pixel art base resolution (scales cleanly: 1x=320, 2x=640, 3x=960, 4x=1280)
    height: 480, // Classic pixel art base resolution (scales cleanly: 1x=240, 2x=480, 3x=720, 4x=960)
    parent: 'game-container',
    pixelArt: true,
    loader: {
        baseURL: (window.breakEscapeConfig?.assetsPath || '/break_escape/assets') + '/'
    },
    scale: {
        // Sized by hand in main.js (applyPixelPerfectScale): the canvas is drawn at an
        // integer number of *device* pixels per game pixel, and the game size flexes to
        // fill the window. ENVELOP/FIT stretch by a fractional factor, which makes
        // nearest-neighbour drop or double pixel columns as the camera scrolls.
        mode: Phaser.Scale.NONE,
        autoCenter: Phaser.Scale.NO_CENTER,
        width: 640,
        height: 480
    },
    render: {
        pixelArt: true,
        antialias: false,
        roundPixels: true
    },
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 0 },
            debug: BREAK_ESCAPE_DEBUG // Toggle via BREAK_ESCAPE_DEBUG constant above
        }
    }
} : null; 