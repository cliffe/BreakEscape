// Player System
// Handles player creation, movement, and animation

// Player management system
import {
    MOVEMENT_SPEED,
    TILE_SIZE,
    RUN_SPEED_MULTIPLIER,
    RUN_ANIMATION_MULTIPLIER,
    ARRIVAL_THRESHOLD,
    ROOM_CHECK_THRESHOLD,
    CLICK_INDICATOR_SIZE,
    CLICK_INDICATOR_DURATION,
    SPRITE_PADDING_BOTTOM_ATLAS
} from '../utils/constants.js';
import { ensureCharacterTexture, ensureCharacterTextures, gunAtlasKeys } from '../systems/character-textures.js';
import { playerTalkPath, syncScenarioPlayer } from '../utils/player-avatar.js';
import { insertDoorwayWaypoints, directWalkStall, directWalkNextLeg, directWalkForMove, shortcutLosOpts, walkNoProgressArrived, arrivalRadiusNow, finishTightArrival, doorCatchVelocity, routeThroughPeople, personAgainst, THROUGH_PEOPLE_STALL_MS, THROUGH_PEOPLE_STALL_SHARE, THROUGH_PEOPLE_GAP_MS, THROUGH_PEOPLE_WAIT_MS, PEOPLE_WAIT_RETRY_MS, PEOPLE_SAME_BLOCK_PX } from '../systems/path-doorways.js';
import { openModalCount } from '../ui/modal-stack.js';

export let player = null;
export let targetPoint = null;
export let isMoving = false;
export let lastPlayerPosition = { x: 0, y: 0 };
// Counts the player's own move requests (a tap, a hold, a stop, the arrow keys): a walk a door's tap
// queued for later (gate-walk-through.js) is dropped when this has moved on since the tap
let moveSerial = 0;
let lastMoveTarget = null;
export function getMoveSerial() { return moveSerial; }
/** A click-to-move walk to this point (within 2 px) is already under way. */
export function isWalkingTo(x, y) {
    return !!isMoving && !!lastMoveTarget && Math.hypot(lastMoveTarget.x - x, lastMoveTarget.y - y) <= 2;
}
let gameRef = null;

// Keyboard input state
const keyboardInput = {
    up: false,
    down: false,
    left: false,
    right: false,
    space: false,
    shift: false
};
let isKeyboardMoving = false;

// Keyboard pause state (for when minigames need keyboard input)
let keyboardPaused = false;

// Click-to-move pathfinding state
let playerPath = [];           // Array of world {x, y} waypoints from EasyStar pathfinding
let playerPathIndex = 0;       // Next waypoint index to head toward
let playerPathRequestId = 0;   // Incremented on each click to discard stale async callbacks

/** Read-only: lets the test bridge show that a pending path was discarded. */
export function getPlayerPathRequestId() { return playerPathRequestId; }

// Hold-to-walk state — when the player presses to move and keeps the button held,
// the character continuously walks toward the live cursor position (joystick-like)
// once the press has been held past HOLD_WALK_DELAY. A quick click still does a
// normal one-shot pathfinding move.
let holdWalkActive = false;
let holdWalkStartTime = 0;
const HOLD_WALK_DELAY = 250; // ms the press must be held before continuous-walk engages

// Footstep sound state
let footstepSound = null;
let footstepPlaying = false;

function updateFootstepSound(isPlayerMoving) {
    if (player?.isSeated) isPlayerMoving = false; // rolling on a chair: no footsteps
    try {
        if (!window.game || !window.game.sound) return;
        if (isPlayerMoving) {
            if (!footstepPlaying) {
                if (!footstepSound) {
                    footstepSound = window.game.sound.get('footsteps') || window.game.sound.add('footsteps');
                }
                footstepSound.play({ loop: true, volume: 0.5 });
                footstepPlaying = true;
            }
        } else {
            if (footstepPlaying && footstepSound && footstepSound.isPlaying) {
                footstepSound.stop();
            }
            footstepPlaying = false;
        }
    } catch (e) {
        // Sound not available
    }
}
let playerFollowingPath = false; // True when actively following an EasyStar route (skip physics collision-stop)
let playerFinalGoal = null;    // Original click destination (world coords); cleared when we go direct or arrive
// Line-of-sight options for the current click-to-move walk: { avoidNpcs: true } for a far
// tap's walk, so its straight-line shortcuts go round standing NPCs (tap pick review R3 m1)
let playerLosOpts = null;
// A direct walk's stall watch (directWalkStall): armed only on movePlayerToPoint's straight walk
let directWalk = { armed: false, hist: [], replanned: false };
// How close the feet must get to end a walk: ARRIVAL_THRESHOLD, or a tighter opts.arrival for a short last step
let walkArrival = ARRIVAL_THRESHOLD;
let waypointApproach = { target: null, distSq: Infinity }; // last frame's distance to targetPoint
let pathDebugGraphics = null;  // Phaser Graphics object used to draw the path overlay
// Per tap (BL1, a person in a doorway): the one search that may route through people, and the
// caller's "someone's in the way" (opts.onPersonBlocks, said at most once). A replan keeps it.
let tapPeople = { tried: false, onBlocked: null, said: false, rounded: false, heldShort: null, toward: null };
// The stall watch of a route through people ({ hist, dest, goal } for directWalkStall), or null on any other walk
let throughPeople = null;
// A walk through people that stalled: standing, still a walk (isMoving), until a way round opens or
// THROUGH_PEOPLE_WAIT_MS passes. Every cancel path nulls it; null also makes a late search stale.
let peopleWait = null;
// The stall watch of an ordinary grid route ({ hist, dest, goal, apply, asking }): a route can lead into
// someone who will not move (made immovable after the grid was built, or unpushable), and a route is never
// stopped by a contact, so the feet walked on the spot until the next tap (BL1 walk-blocked). Cleared by
// a new tap or a stop; one left by any other cancel is never read, since it needs playerFollowingPath.
let gridWalk = null;

/**
 * Returns the world position of the player's physics body centre (feet collider).
 * All pathfinding and movement comparisons should use this rather than player.x/y
 * (which is the sprite centre, not where the collision box sits).
 */
function playerBodyPos() {
    if (player?.body) {
        return { x: player.body.center.x, y: player.body.center.y };
    }
    return { x: player.x, y: player.y };
}

// Export functions to pause/resume keyboard interception
export function pauseKeyboardInput() {
    keyboardPaused = true;
    console.log('🔒 Keyboard input PAUSED for minigame (keyboardPaused = true)');
}

// Drop every held key: nothing keeps walking once input is taken away.
function clearKeyboardMovement() {
    keyboardInput.up = false;
    keyboardInput.down = false;
    keyboardInput.left = false;
    keyboardInput.right = false;
    keyboardInput.space = false;
    keyboardInput.shift = false;
    isKeyboardMoving = false;
}

export function resumeKeyboardInput() {
    keyboardPaused = false;
    // Clear all keyboard state when resuming
    clearKeyboardMovement();
    console.log('🔓 Keyboard input RESUMED (keyboardPaused = false)');
}

/**
 * Update the player sprite to use a different character
 * This allows changing the player's appearance mid-game
 * @param {string} newSpriteKey - The texture key for the new sprite
 */
export async function updatePlayerSprite(newSpriteKey) {
    if (!player || !gameRef) {
        console.error('❌ Cannot update player sprite - player or game not initialized');
        return false;
    }
    
    console.log('🔄 Updating player sprite from', player.texture.key, 'to', newSpriteKey);
    
    // Load the atlas if this character isn't in use yet (only the scenario's are preloaded)
    if (!await ensureCharacterTexture(gameRef, newSpriteKey, { expected: true })) {
        console.error('❌ Failed to load new sprite:', newSpriteKey);
        return false;
    }
    // The new look's gun-only shot frames (a mission with the revolver); not waited for
    ensureCharacterTextures(gameRef, gunAtlasKeys(window.gameScenario, newSpriteKey));
    
    // Store current state
    const currentDirection = player.direction || 'down';
    const wasMoving = player.isMoving;
    
    player.body.setSize(18, 10);
    player.body.setOffset(31, 66);
    
    // Update scenario reference BEFORE recreating animations so createPlayerAnimations() uses the new sprite
    if (window.gameScenario) syncScenarioPlayer(window.gameScenario, newSpriteKey);

    // Keep character registry in sync so person-chat portraits use the right talk image
    if (window.characterRegistry?.player) {
        window.characterRegistry.player.spriteSheet = newSpriteKey;
        window.characterRegistry.player.spriteTalk = playerTalkPath(newSpriteKey, window.gameScenario?.player?.spriteTalk);
    }
    
    // Destroy old animations before creating new ones (they reference the old sprite texture)
    const animKeysToDestroy = [
        'idle-down', 'idle-up', 'idle-left', 'idle-right',
        'idle-down-left', 'idle-down-right', 'idle-up-left', 'idle-up-right',
        'walk-down', 'walk-up', 'walk-left', 'walk-right',
        'walk-down-left', 'walk-down-right', 'walk-up-left', 'walk-up-right',
        'punch-down', 'punch-up', 'punch-left', 'punch-right'
    ];
    
    // Also destroy punch animations with compass directions
    const punchDirections = ['north', 'south', 'east', 'west', 'north-east', 'north-west', 'south-east', 'south-west'];
    punchDirections.forEach(dir => {
        animKeysToDestroy.push(`cross-punch_${dir}`);
        animKeysToDestroy.push(`lead-jab_${dir}`);
        // Pose frames (systems/player-poses.js): a new atlas without them must not keep the old ones
        for (const pose of ['drink', 'use', 'phone']) animKeysToDestroy.push(`pose_${pose}_${dir}`);
    });
    
    animKeysToDestroy.forEach(key => {
        if (gameRef.anims.exists(key)) {
            gameRef.anims.remove(key);
        }
    });
    
    console.log('🗑️ Removed old animations');
    
    // Change the texture of the existing sprite
    const frames = gameRef.textures.get(newSpriteKey).getFrameNames();
    const breathingIdleFrames = frames.filter(f => f.startsWith('breathing-idle_south_frame_'));
    const initialFrame = breathingIdleFrames.length > 0 ? breathingIdleFrames[0] : frames[0];

    player.setTexture(newSpriteKey, initialFrame);
    
    // Recreate animations for the new sprite
    createPlayerAnimations(newSpriteKey);
    
    // Play appropriate animation
    const animKey = wasMoving ? `walk-${currentDirection}` : `idle-${currentDirection}`;
    // Check the global animation manager: player.anims.exists() only sees animations
    // local to the sprite, so it was always false and the player froze until they moved.
    // Play without ignoreIfPlaying: the sprite still holds the removed animation under
    // the same key, and that one's frames belong to the old texture.
    if (gameRef.anims.exists(animKey)) {
        player.anims.play(animKey);
    }
    
    console.log('✅ Player sprite updated successfully to', newSpriteKey);
    return true;
}

// Create player sprite
export function createPlayer(gameInstance) {
    gameRef = gameInstance;
    console.log('Creating player');
    
    // Get starting room position and calculate center
    const scenario = window.gameScenario;
    const startRoomId = scenario ? scenario.startRoom : 'reception';
    const startRoomPosition = getStartingRoomCenter(startRoomId);
    
    // Get player sprite - prioritize saved preference over scenario default
    const playerSprite = window.breakEscapeConfig?.playerSprite || window.gameScenario?.player?.spriteSheet || 'male_hacker_hood_v2';
    console.log(`🎮 Loading player sprite: ${playerSprite}`);

    // Update scenario to match saved preference (also initialises player object for scenarios that omit it).
    // The talk portrait follows the chosen avatar: a scenario's spriteTalk for another character is replaced (aw9).
    if (window.gameScenario && window.breakEscapeConfig?.playerSprite) {
        syncScenarioPlayer(window.gameScenario, window.breakEscapeConfig.playerSprite);
    }

    // Find initial frame (first breathing-idle_south frame)
    const texture = gameInstance.textures.get(playerSprite);
    const frames = texture ? texture.getFrameNames() : [];
    const breathingIdleFrames = frames.filter(f => f.startsWith('breathing-idle_south_frame_'));
    const initialFrame = breathingIdleFrames.length > 0 ? breathingIdleFrames[0] : frames[0];

    player = gameInstance.add.sprite(startRoomPosition.x, startRoomPosition.y, playerSprite, initialFrame);
    gameInstance.physics.add.existing(player);

    // Keep the character at original size
    player.setScale(1);

    // Collision box at feet (80x80 atlas sprites)
    player.body.setSize(18, 10);
    player.body.setOffset(31, 66);
    
    player.body.setCollideWorldBounds(true);
    player.body.setBounce(0);
    player.body.setDrag(0);
    player.body.setFriction(0);
    
    // Set initial player depth (will be updated dynamically during movement)
    updatePlayerDepth(startRoomPosition.x, startRoomPosition.y);
    
    // Track player direction and movement state
    player.direction = 'down'; // Initial direction
    player.isMoving = false;
    player.lastDirection = 'down';
    
    // Create animations
    createPlayerAnimations();
    
    // Set initial animation
    player.anims.play('idle-down', true);
    
    // Initialize last position
    lastPlayerPosition = { x: player.x, y: player.y };
    
    // Store player globally immediately for safety
    window.player = player;
    // True while a click-to-move walk or a held walk is under way (the episode runner waits on it
    // before it reopens the kiosk over a learner who is walking to someone).
    window.isPlayerWalking = () => !!(isMoving || player?.isMoving);
    // Standing on purpose in a walk that waits for someone to move: not arrived, and not blocked yet
    window.isWalkWaiting = () => !!peopleWait;
    
    // Setup keyboard input listeners
    setupKeyboardInput();

    // No first-run character picker here: games_controller#create and #show send a player with no
    // sprite (or one this mission does not allow) to the configuration page before the game loads.

    return player;
}

const FOCUSABLE_CONTROL = 'button, input, textarea, select, a[href], [contenteditable]:not([contenteditable="false"])';
// Controls that take typed keys (and a select's arrows): every key is theirs
const TYPING_CONTROL = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
// The keys a focused button or link uses itself
const BUTTON_KEYS = new Set([' ', 'Spacebar', 'Enter']);

/**
 * True when a key event belongs to the interface and not the player: a minigame is open, the
 * focus is in a field that types, or the focus is on a button or link and the key is one it
 * uses (Space and Enter press it) or one its own handler already took. A clicked HUD button keeps
 * the focus, so F, Q, E and the walk keys still reach the game from there (m04 R4: punches after
 * the objectives toggle were dropped). The game keys otherwise neither move the player nor have
 * their default action cancelled.
 */
function keysBelongToUi(event) {
    if (window.MinigameFramework?.currentMinigame) return true;
    const target = event?.target;
    if (!(target && typeof target.closest === 'function' && target.closest(FOCUSABLE_CONTROL))) return false;
    if (target.closest(TYPING_CONTROL)) return true;
    return BUTTON_KEYS.has(event.key) || !!event.defaultPrevented;
}

function setupKeyboardInput() {
    // Handle keydown events
    document.addEventListener('keydown', (event) => {
        // Skip if keyboard input is paused (for minigames that need keyboard input)
        if (keyboardPaused) {
            console.log('⏸️ Keydown blocked (paused):', event.key);
            return;
        }

        // A confirm or display dialog is open (ui/modal-stack.js): it holds the game's keys, so E
        // can't open a second copy of the same confirm, the arrows can't walk away from it, and F
        // and Space don't punch or jump behind it. A held arrow stops here too. Enter and Space on
        // the dialog's focused button are left to the dialog.
        if (openModalCount() > 0) {
            clearKeyboardMovement();
            return;
        }
        
        // A minigame is open or a control has the focus: the key is the interface's
        if (keysBelongToUi(event)) {
            clearKeyboardMovement();
            return;
        }

        const key = event.key.toLowerCase();
        
        // Shift key for running
        if (key === 'shift') {
            keyboardInput.shift = true;
            event.preventDefault();
            return;
        }
        
        // Spacebar for jump
        if (key === ' ') {
            window.endWaitingWalk?.();
            keyboardInput.space = true;
            if (window.seating?.isSeated()) { // on a chair: sit -> stand on it -> jump off
                if (!event.repeat) window.seating.onJumpKey();
                event.preventDefault();
                return;
            }
            if (window.createPlayerJump) {
                window.createPlayerJump();
            }
            event.preventDefault();
            return;
        }
        
        // F punches (jab, jab, cross for presses in a row); Q held blocks.
        // A held key's auto-repeat doesn't count as more presses.
        if (key === 'f' || key === 'q') window.mythosCast?.disarm(); // fists, not Mythos
        if (key === 'f') {
            // The revolver drawn (player-gun.js): F fires at the nearest hostile in a clear line instead
            if (window.playerGun?.isDrawn?.()) {
                if (!event.repeat) window.playerGun.fireKey();
                event.preventDefault();
                return;
            }
            if (!event.repeat && window.playerCombat) {
                window.endWaitingWalk?.(); window.playerCombat.attack();
            }
            event.preventDefault();
            return;
        }
        if (key === 'q') {
            if (!event.repeat && window.playerCombat) window.playerCombat.startBlock('key');
            event.preventDefault();
            return;
        }

        // E key for interaction: always interacts (a hostile NPC is punched)
        if (key === 'e') {
            // E acts on what is near now, so a far tap's use on arrival is dropped (tap-pick.js)
            window.endWaitingWalk?.();
            window.doorWalkDropOnward?.();   // ...and the far thing waiting behind an opening door
            window.__clearPendingTapUse?.();
            if (window.tryInteractWithNearest) {
                window.tryInteractWithNearest();
            }
            event.preventDefault();
            return;
        }
        
        // Arrow keys
        if (key === 'arrowup') {
            keyboardInput.up = true;
            isKeyboardMoving = true;
            event.preventDefault();
        } else if (key === 'arrowdown') {
            keyboardInput.down = true;
            isKeyboardMoving = true;
            event.preventDefault();
        } else if (key === 'arrowleft') {
            keyboardInput.left = true;
            isKeyboardMoving = true;
            event.preventDefault();
        } else if (key === 'arrowright') {
            keyboardInput.right = true;
            isKeyboardMoving = true;
            event.preventDefault();
        }
        
        // WASD keys
        if (key === 'w') {
            keyboardInput.up = true;
            isKeyboardMoving = true;
            event.preventDefault();
        } else if (key === 's') {
            keyboardInput.down = true;
            isKeyboardMoving = true;
            event.preventDefault();
        } else if (key === 'a') {
            keyboardInput.left = true;
            isKeyboardMoving = true;
            event.preventDefault();
        } else if (key === 'd') {
            keyboardInput.right = true;
            isKeyboardMoving = true;
            event.preventDefault();
        }
    });
    
    // Leaving the window (alt-tab, a click into the VM console) never delivers the keyups: lower the
    // guard, let go of the walk keys, Shift and Space, and stop a walk the keys drove. A click walk
    // goes on (it holds no key).
    window.addEventListener('blur', () => {
        window.playerCombat?.endBlock();
        const keyWalk = isKeyboardMoving;
        clearKeyboardMovement();
        if (keyWalk) window.player?.body?.setVelocity?.(0, 0);
    });

    // Handle keyup events
    document.addEventListener('keyup', (event) => {
        // Releasing Q lowers the guard even if a minigame paused the keyboard
        // meanwhile, so the guard can't stick up
        if (event.key.toLowerCase() === 'q') {
            window.playerCombat?.endBlock();
            return;
        }

        // Skip if keyboard input is paused (for minigames that need keyboard input)
        if (keyboardPaused) {
            return;
        }
        
        // Same rule as keydown: leave the key's default to the open minigame or focused control,
        // but let go of anything the player was holding
        if (keysBelongToUi(event)) {
            clearKeyboardMovement();
            return;
        }

        const key = event.key.toLowerCase();
        
        // Shift key
        if (key === 'shift') {
            keyboardInput.shift = false;
            event.preventDefault();
            return;
        }
        
        // Spacebar
        if (key === ' ') {
            keyboardInput.space = false;
            event.preventDefault();
            return;
        }
        
        // Arrow keys
        if (key === 'arrowup') {
            keyboardInput.up = false;
            event.preventDefault();
        } else if (key === 'arrowdown') {
            keyboardInput.down = false;
            event.preventDefault();
        } else if (key === 'arrowleft') {
            keyboardInput.left = false;
            event.preventDefault();
        } else if (key === 'arrowright') {
            keyboardInput.right = false;
            event.preventDefault();
        }
        
        // WASD keys
        if (key === 'w') {
            keyboardInput.up = false;
            event.preventDefault();
        } else if (key === 's') {
            keyboardInput.down = false;
            event.preventDefault();
        } else if (key === 'a') {
            keyboardInput.left = false;
            event.preventDefault();
        } else if (key === 'd') {
            keyboardInput.right = false;
            event.preventDefault();
        }
        
        // Check if any keys are still pressed
        isKeyboardMoving = keyboardInput.up || keyboardInput.down || keyboardInput.left || keyboardInput.right;
    });
}

function getAnimationKey(direction) {
    // Check if player uses atlas-based animations (has native left directions)
    // For atlas sprites, all 8 directions exist natively
    const hasNativeLeft = gameRef?.anims?.exists(`idle-left`) || gameRef?.anims?.exists(`walk-left`);
    
    if (hasNativeLeft) {
        // Atlas sprite - use native directions
        return direction;
    }
    
    // Legacy sprite - map left directions to their right counterparts (sprite is flipped)
    switch(direction) {
        case 'left':
            return 'right';
        case 'down-left':
            return 'down-right';
        case 'up-left':
            return 'up-right';
        default:
            return direction;
    }
}

/**
 * Map player directions to compass directions for punch animations
 * @param {string} direction - Player direction (down, up, left, right, down-left, etc.)
 * @returns {string} - Compass direction (south, north, west, east, south-west, etc.)
 */
function mapPlayerDirectionToCompass(direction) {
    const directionMap = {
        'right': 'east',
        'left': 'west',
        'up': 'north',
        'down': 'south',
        'up-right': 'north-east',
        'up-left': 'north-west',
        'down-right': 'south-east',
        'down-left': 'south-west'
    };
    return directionMap[direction] || 'south';
}

function updateAnimationSpeed(isRunning) {
    // Update animation speed based on whether player is running
    if (!player || !player.anims) {
        return;
    }
    
    const frameRate = isRunning ? 8 * RUN_ANIMATION_MULTIPLIER : 8;
    
    // If there's a current animation playing, update its frameRate
    if (player.anims.currentAnim) {
        player.anims.currentAnim.frameRate = frameRate;
    }
}

function createPlayerAnimations(spriteKey) {
    // An explicit key (a costume swap) wins over the chosen avatar; otherwise its idle animation
    // would be built from the chosen avatar's frames and put the old texture straight back.
    const playerSprite = spriteKey || window.breakEscapeConfig?.playerSprite || window.gameScenario?.player?.spriteSheet || 'male_hacker_hood_v2';
    createAtlasPlayerAnimations(playerSprite);
}

function createAtlasPlayerAnimations(spriteSheet) {
    // Get texture and build animation data from frame names
    const texture = gameRef.textures.get(spriteSheet);
    const frameNames = texture.getFrameNames();
    
    // Build animations object from frame names
    const animations = {};
    frameNames.forEach(frameName => {
        // Parse frame name: "breathing-idle_south_frame_000" -> animation: "breathing-idle_south"
        const match = frameName.match(/^(.+)_frame_\d+$/);
        if (match) {
            const animKey = match[1];
            if (!animations[animKey]) {
                animations[animKey] = [];
            }
            animations[animKey].push(frameName);
        }
    });
    
    // Sort frames within each animation
    Object.keys(animations).forEach(key => {
        animations[key].sort();
    });
    
    if (Object.keys(animations).length === 0) {
        console.warn(`⚠️ No animation data found in atlas: ${spriteSheet}`);
        return;
    }

    // Get frame rates from player config
    const playerConfig = window.gameScenario?.player?.spriteConfig || {};
    const idleFrameRate = playerConfig.idleFrameRate || 6; // Slower for breathing effect
    const walkFrameRate = playerConfig.walkFrameRate || 10;
    const punchFrameRate = playerConfig.punchFrameRate || 12; // Faster for action animations

    // Direction mapping: atlas directions → player directions
    const directionMap = {
        'east': 'right',
        'west': 'left',
        'north': 'up',
        'south': 'down',
        'north-east': 'up-right',
        'north-west': 'up-left',
        'south-east': 'down-right',
        'south-west': 'down-left'
    };

    // Animation type mapping: atlas animations → player animations
    const animTypeMap = {
        'breathing-idle': 'idle',
        'walk': 'walk',
        'taking-punch': 'hit'
    };
    
    // Animation type framework (for grouping and frame rate)
    const animationFramework = {
        'idle': { frameRate: idleFrameRate, repeat: -1, name: 'idle' },
        'walk': { frameRate: walkFrameRate, repeat: -1, name: 'walk' },
        'cross-punch': { frameRate: punchFrameRate, repeat: 0, name: 'attack' },
        'lead-jab': { frameRate: punchFrameRate, repeat: 0, name: 'attack' },
        'taking-punch': { frameRate: 12, repeat: 0, name: 'hit' },
        // animTypeMap turns 'taking-punch' into 'hit' before this lookup; without this entry the hit fell back to the looping walk config
        'hit': { frameRate: 12, repeat: 0, name: 'hit' },
        'falling-back-death': { frameRate: 10, repeat: 0, name: 'death' }
    };

    // Create animations from atlas metadata
    for (const [atlasAnimKey, frames] of Object.entries(animations)) {
        // Parse animation key: "breathing-idle_east" → type: "breathing-idle", direction: "east"
        const parts = atlasAnimKey.split('_');
        const atlasDirection = parts[parts.length - 1];
        const atlasType = parts.slice(0, -1).join('_');

        // Map to player direction and type
        const playerDirection = directionMap[atlasDirection] || atlasDirection;
        const playerType = animTypeMap[atlasType] || atlasType;

        // Create animation key: "walk-right", "idle-down", "cross-punch_east", "lead-jab_south", etc.
        const animKey = playerType === 'idle' || playerType === 'walk' 
            ? `${playerType}-${playerDirection}` 
            : `${playerType}_${atlasDirection}`; // Keep atlas direction for punch animations
            
        // Debug for punch animations
        if (playerType === 'cross-punch' || playerType === 'lead-jab') {
            console.log(`  - Punch anim: ${atlasAnimKey} → type: ${playerType}, direction: ${atlasDirection}, key: ${animKey}, frames: ${frames.length}`);
        }

        // For idle animations, create a custom sequence: hold rotation frame for 2s, then loop breathing animation
        if (playerType === 'idle') {
            // Use the first frame of the rotation image (e.g., breathing-idle_{direction}_frame_000)
            const rotationFrame = frames[0];
            // Remaining frames are the breathing animation
            const breathFrames = frames.slice(1);
            // Build custom animation sequence
            const idleAnimFrames = [
                { key: spriteSheet, frame: rotationFrame, duration: 2000 }, // Hold for 2s
                ...breathFrames.map(frameName => ({ key: spriteSheet, frame: frameName, duration: 200 }))
            ];
            if (!gameRef.anims.exists(animKey)) {
                gameRef.anims.create({
                    key: animKey,
                    frames: idleAnimFrames,
                    frameRate: idleFrameRate,
                    repeat: -1
                });
                console.log(`  ✓ Created custom idle animation: ${animKey} (rotation + breath, ${idleAnimFrames.length} frames)`);
            }
        } else {
            // Standard animation (walk, cross-punch, lead-jab, etc.)
            const frameConfig = animationFramework[playerType] || { frameRate: walkFrameRate, repeat: -1 };
            if (!gameRef.anims.exists(animKey)) {
                const frameArray = frames.map(frameName => ({ key: spriteSheet, frame: frameName }));
                console.log(`  - Creating ${animKey} with ${frameArray.length} frames, frameRate: ${frameConfig.frameRate}, repeat: ${frameConfig.repeat}`);
                if (frameArray.length === 0) {
                    console.warn(`    ⚠️ Warning: Animation has 0 frames!`);
                }
                gameRef.anims.create({
                    key: animKey,
                    frames: frameArray,
                    frameRate: frameConfig.frameRate,
                    repeat: frameConfig.repeat
                });
                console.log(`  ✓ Created ${frameConfig.name} animation: ${animKey} (${frames.length} frames @ ${frameConfig.frameRate} fps, repeat: ${frameConfig.repeat})`);
            }
        }
    }

    console.log(`✅ Player atlas animations created for ${spriteSheet} (idle: ${idleFrameRate} fps, walk: ${walkFrameRate} fps, punch: ${punchFrameRate} fps)`);
    
    // Log all punch animations created
    const punchAnims = Object.keys(animations).filter(key => key.includes('cross-punch') || key.includes('lead-jab'));
    if (punchAnims.length > 0) {
        console.log(`🥊 Punch animations available (${punchAnims.length} total):`);
        punchAnims.forEach(animName => {
            const frameCount = animations[animName].length;
            console.log(`   - ${animName}: ${frameCount} frames`);
        });
    } else {
        console.warn('⚠️ No punch animations found in atlas!');
    }
}


/**
 * Draw a fading visual overlay showing the raw EasyStar path (grey nodes)
 * and the smoothed player path (cyan line + numbered circles).
 * Clears any previous overlay automatically.
 *
 * @param {number}   fromX     - player start world X
 * @param {number}   fromY     - player start world Y
 * @param {Array}    smoothed  - smoothed waypoints [{x,y},...]
 * @param {Array}    [raw]     - optional raw EasyStar waypoints for comparison
 */
function drawPathDebug(fromX, fromY, smoothed, raw) {
    // Destroy previous overlay
    if (pathDebugGraphics) {
        pathDebugGraphics.destroy();
        pathDebugGraphics = null;
    }
    if (!gameRef || !smoothed || smoothed.length === 0) return;

    const debugMode = !!window.breakEscapeDebug;
    const g = gameRef.add.graphics();
    g.setDepth(900); // above most objects, below UI
    pathDebugGraphics = g;

    const allPoints = [{ x: fromX, y: fromY }, ...smoothed];

    if (debugMode) {
        // ── FULL DEBUG VIEW ──────────────────────────────────────────────────
        // Raw path nodes (small grey circles)
        if (raw && raw.length > 0) {
            g.fillStyle(0x888888, 0.55);
            for (const p of raw) g.fillCircle(p.x, p.y, 3);
        }

        // Smoothed path — cyan line
        g.lineStyle(2, 0x00ffff, 0.9);
        g.beginPath();
        g.moveTo(allPoints[0].x, allPoints[0].y);
        for (let i = 1; i < allPoints.length; i++) g.lineTo(allPoints[i].x, allPoints[i].y);
        g.strokePath();

        // Waypoint circles + index labels
        for (let i = 0; i < smoothed.length; i++) {
            const p = smoothed[i];
            g.lineStyle(2, 0x00ffff, 1);
            g.fillStyle(0x003333, 0.7);
            g.fillCircle(p.x, p.y, 7);
            g.strokeCircle(p.x, p.y, 7);
            const label = gameRef.add.text(p.x + 9, p.y - 7, String(i + 1), {
                fontSize: '10px', color: '#00ffff', stroke: '#000000', strokeThickness: 2
            }).setDepth(901).setAlpha(0.9);
            if (!g._debugLabels) g._debugLabels = [];
            g._debugLabels.push(label);
        }

        // 3 s fade
        gameRef.tweens.add({
            targets: g,
            alpha: { from: 1, to: 0 },
            duration: 3000,
            ease: 'Linear',
            onUpdate: () => {
                if (g._debugLabels) for (const lbl of g._debugLabels) lbl.setAlpha(g.alpha);
            },
            onComplete: () => {
                if (g._debugLabels) for (const lbl of g._debugLabels) lbl.destroy();
                g.destroy();
                if (pathDebugGraphics === g) pathDebugGraphics = null;
            }
        });
    } else {
        // ── NORMAL VIEW — thin white line, same color/duration as click indicator ──
        g.lineStyle(1.5, 0xffffff, 0.6);
        g.beginPath();
        g.moveTo(allPoints[0].x, allPoints[0].y);
        for (let i = 1; i < allPoints.length; i++) g.lineTo(allPoints[i].x, allPoints[i].y);
        g.strokePath();

        // Match click-indicator fade duration (CLICK_INDICATOR_DURATION = 800 ms)
        gameRef.tweens.add({
            targets: g,
            alpha: { from: 0.7, to: 0 },
            duration: CLICK_INDICATOR_DURATION,
            ease: 'Sine.easeOut',
            onComplete: () => {
                g.destroy();
                if (pathDebugGraphics === g) pathDebugGraphics = null;
            }
        });
    }
}

// Every NPC sprite in the loaded rooms
function npcSpritesForPath() {
    const out = [];
    for (const id in (window.rooms || {})) for (const s of window.rooms[id]?.npcSprites || []) out.push(s);
    return out;
}
const npcIsDown = (s) => !!(s?.npcId && window.npcHostileSystem?.isNPCKO?.(s.npcId));
// Someone the player cannot shove today: the route must not lead into them (a guard in a gap stays a guard)
function npcHoldsGround(s) {
    const b = s?.body;
    if (!b || npcIsDown(s)) return false;
    return !!(b.immovable || b.pushable === false || s._holdsGround
        || (s.npcId && window.npcHostileSystem?.isNPCHostile?.(s.npcId)));
}
// Someone whose body will not give way to the player (immovable, or unpushable), standing or held. Not a
// hostile (fights and chases keep their own rules) and not a body on the floor.
function npcStandsFixed(s) {
    const b = s?.body;
    if (!b || npcIsDown(s) || (s.npcId && window.npcHostileSystem?.isNPCHostile?.(s.npcId))) return false;
    return !!(b.immovable || b.pushable === false || s._holdsGround);
}
// An open gate that bars the player (door-gates blocksPlayer, the one rule): a route through it is refused,
// so the gate's own bump or refusal is the only answer. The doorway matches the gate by its centre.
function doorwayBarsPlayer(d) {
    const gates = window.doorGates;
    for (const g of gates?.groups?.values?.() || []) {
        if (Math.abs(g.cx - d.cx) < 2 && Math.abs(g.cy - d.cy) < 2 && g.open && !gates.isInert(g) && gates.blocksPlayer(g)) return true;
    }
    return false;
}
// Where the walk was heading as it stopped: its last velocity, else the way to its target. Read before
// stopMouseWalk clears them.
function walkHeading(px, py) {
    const v = player?.body?.velocity;
    if (v && Math.hypot(v.x, v.y) > 1) return { x: v.x, y: v.y };
    return targetPoint ? { x: targetPoint.x - px, y: targetPoint.y - py } : null;
}
// The walk stopped short: if a person is against the player, ahead of him, say so once per tap (the caller's words).
// `held`: a person is known to hold the only way, though maybe not beside the player
function notePersonBlocked(heading, wasAgainst = false, held = false) {
    if (!tapPeople.onBlocked || tapPeople.said) return;
    if (!wasAgainst && !personAgainst(player?.body, npcSpritesForPath(), npcIsDown, undefined, heading)) return;
    tapPeople.said = true;
    tapPeople.onBlocked(held);
}

// How far a floor tap's end may move to clear a body-less machine (3 tiles): past that, the tap is left alone
const OUTSIDE_PROPS_REACH = 96;

// How close a walk ending beside such a machine must get: the usual 8 px short could still be inside it
const BESIDE_PROPS_ARRIVAL = 2;

/**
 * A floor tap whose end would leave the feet inside a body-less "route around" prop (a vending machine or
 * kit cooler: cost-only on the grid, so a walk can end in it): the nearest cell the player can reach whose
 * body clears every such footprint, near the tap. Anything else, or nothing clear close by, keeps the tap.
 * `beside`: the end is clear, but stopping ARRIVAL_THRESHOLD short of it might not be.
 */
function standOutsideProps(x, y) {
    const pfm = window.pathfindingManager;
    if (!pfm?.worldGrid || typeof pfm.getPreferAvoidRects !== 'function') return { x, y };
    const rects = pfm.getPreferAvoidRects();
    if (!rects?.length) return { x, y };
    const hw = player?.body?.halfWidth ?? 9, hh = player?.body?.halfHeight ?? 5;
    const clear = (p, pad = 0) => !rects.some(r => p.x - hw - pad < r.right && p.x + hw + pad > r.left
        && p.y - hh - pad < r.bottom && p.y + hh + pad > r.top);
    if (clear({ x, y })) return { x, y, beside: !clear({ x, y }, ARRIVAL_THRESHOLD) };
    const { x: px, y: py } = playerBodyPos();
    const cell = pfm.findNearestReachableWorldCell(px, py, x, y, { accept: (p) => clear(p) });
    return cell && Math.hypot(cell.x - x, cell.y - y) <= OUTSIDE_PROPS_REACH
        ? { x: cell.x, y: cell.y, beside: !clear(cell, ARRIVAL_THRESHOLD) } : { x, y };
}

export function movePlayerToPoint(x, y, opts = null) {
    const replan = !!opts?.replan; // a stalled direct walk going through the grid once (R1 m4)
    if (!replan) { moveSerial++; lastMoveTarget = { x, y }; }
    // A static chair: hop off first. A tap walk off a swivel chair too, unless it rolls over open floor (opts.roll)
    if (!replan) window.seating?.onMoveIntent(null, { tap: true, roll: !!opts?.roll, to: { x, y } });
    // A stall replan routes round bodies (findWorldPath avoids NPCs), so its smoothing must not cut
    // back through them either, whether or not the tap asked for NPC-aware line of sight.
    playerLosOpts = (opts?.avoidNpcs || replan) ? { avoidNpcs: true } : null;
    directWalk = directWalkForMove(directWalk, replan);
    // A stall replan keeps the walk's own arrival (R2 m1); a fresh walk sets it.
    if (!replan) walkArrival = opts?.arrival > 0 ? Math.min(opts.arrival, ARRIVAL_THRESHOLD) : ARRIVAL_THRESHOLD;
    if (!replan) tapPeople = { tried: false, onBlocked: typeof opts?.onPersonBlocks === 'function' ? opts.onPersonBlocks : null, said: false, rounded: false, heldShort: null, toward: opts?.toward || null };
    throughPeople = null;
    peopleWait = null;
    gridWalk = null;
    const worldBounds = gameRef.physics.world.bounds;

    // Ensure coordinates are within bounds
    x = Phaser.Math.Clamp(x, worldBounds.x, worldBounds.x + worldBounds.width);
    y = Phaser.Math.Clamp(y, worldBounds.y, worldBounds.y + worldBounds.height);
    // A floor tap ends clear of a machine with no body, not inside it (opts.outsideProps, game.js)
    if (!replan && opts?.outsideProps) {
        const end = standOutsideProps(x, y);
        ({ x, y } = end);
        if (end.beside) walkArrival = Math.min(walkArrival, BESIDE_PROPS_ARRIVAL);
    }

    // Create click indicator (kept so it can be relocated if we end up
    // navigating to a nearby reachable point instead of the exact click).
    const clickIndicator = replan ? null : createClickIndicator(x, y);

    // Reset path state and bump request ID to cancel any in-flight async callbacks
    playerPath = [];
    playerPathIndex = 0;
    const requestId = ++playerPathRequestId;

    const pathfindingManager = window.pathfindingManager;

    if (pathfindingManager && pathfindingManager.worldPathfinder) {
        // Use the body centre (feet collider) as the start position so all LOS
        // and pathfinding queries are relative to what actually collides with walls.
        const { x: px, y: py } = playerBodyPos();

        console.log(`🖱️ movePlayerToPoint: feet(${px.toFixed(0)},${py.toFixed(0)}) → target(${x.toFixed(0)},${y.toFixed(0)})`);

        // Prefer a direct route when the full width of the player body has clear
        // physics LOS to the destination (world-aware: checks all rooms' wall boxes).
        // hasPlayerLineOfSight also refuses a line through a "prefer to route
        // around" object (systems/path-avoid.js); EasyStar then decides.
        if (!replan && pathfindingManager.hasPlayerLineOfSight(px, py, x, y, null, playerLosOpts)) {
            console.log('  → Direct LOS clear — going straight');
            directWalk.armed = true;
            drawPathDebug(px, py, [{ x, y }], null);
            playerFollowingPath = false;
            playerFinalGoal = null;
            targetPoint = { x, y };
            isMoving = true;
        } else {
            // Snap destination to nearest walkable world-grid cell if the click
            // landed inside an obstacle — EasyStar cannot path to blocked cells.
            const snappedDest = pathfindingManager.findNearestWalkableWorldCell(x, y, 8, { avoidSeated: true }) || { x, y };
            if (snappedDest.x !== x || snappedDest.y !== y) {
                console.log(`  → Dest snapped from (${x.toFixed(0)},${y.toFixed(0)}) to (${snappedDest.x.toFixed(0)},${snappedDest.y.toFixed(0)})`);
            }
            console.log('  → LOS blocked — requesting EasyStar path...');

            // Apply a returned path: smooth it and start following. `goal` is the
            // point used for the LOS shortcut once on the last leg.
            const applyPath = (path, goal, through = false) => {
                const { x: cx, y: cy } = playerBodyPos();
                // Pin the centre line of every doorway the route passes through,
                // so the feet go through the opening square instead of clipping
                // its frame on a diagonal (path-doorways.js).
                path = insertDoorwayWaypoints({ x: cx, y: cy }, path, pathfindingManager.openDoorways);
                const smoothed = pathfindingManager.smoothWorldPathForPlayer(cx, cy, path, true, playerLosOpts);
                console.log(`  → Smoothed to ${smoothed.length} waypoints:`,
                    smoothed.map((p, i) => `[${i}](${p.x.toFixed(0)},${p.y.toFixed(0)})`).join(' → '));

                drawPathDebug(cx, cy, smoothed, path);

                playerFinalGoal = goal;
                throughPeople = through ? { hist: [], dest: snappedDest, goal: { x, y }, apply: applyPath } : null;
                gridWalk = through ? null : { hist: [], dest: path[path.length - 1], goal, apply: applyPath, asking: false };
                playerPath = smoothed;
                playerPathIndex = 0;
                playerFollowingPath = true;
                targetPoint = playerPath[playerPathIndex++];
                isMoving = true;
            };

            // No route at all: walk to the nearest cell the player can reach instead (the old fallback).
            const noRouteFallback = () => {
                // The click target sits in a region the player can't reach (e.g.
                // walled-off area). Instead of bee-lining, walk to the nearest cell
                // that is actually reachable from the player and path there.
                console.warn('  ⚠️ No path to target — finding nearest reachable cell');
                const reachable = pathfindingManager.findNearestReachableWorldCell(px, py, x, y);

                if (reachable) {
                    // Someone the grid holds stands in the only way (a guard in a doorway): this walk ends
                    // as an ordinary arrival. Remember where it was meant to go: the arrival asks why (BL1)
                    if (tapPeople.onBlocked && Math.hypot(reachable.x - snappedDest.x, reachable.y - snappedDest.y) > TILE_SIZE) {
                        tapPeople.heldShort = { x: snappedDest.x, y: snappedDest.y };
                    }
                    console.log(`  → Nearest reachable cell (${reachable.x.toFixed(0)},${reachable.y.toFixed(0)})`);
                    // Move the click effect to where we're actually navigating so the
                    // player understands their destination.
                    if (clickIndicator?.active) clickIndicator.setPosition(reachable.x, reachable.y);

                    pathfindingManager.findWorldPath(px, py, reachable.x, reachable.y, (path2) => {
                        if (requestId !== playerPathRequestId) return;
                        if (path2 && path2.length > 0) {
                            applyPath(path2, reachable);
                        } else {
                            // Should not happen (cell came from a flood-fill of the
                            // player's own component) — fall back to a direct move.
                            const { x: cx, y: cy } = playerBodyPos();
                            drawPathDebug(cx, cy, [reachable], null);
                            playerFollowingPath = false;
                            targetPoint = reachable;
                            isMoving = true;
                            directWalk = directWalkNextLeg(directWalk); // a contact replans (capped) instead of stopping silently
                        }
                    }, true);
                } else {
                    console.warn('  ⚠️ No reachable cell found — falling back to snapped dest');
                    const { x: cx, y: cy } = playerBodyPos();
                    drawPathDebug(cx, cy, [snappedDest], null);
                    playerFollowingPath = false;
                    targetPoint = snappedDest;
                    isMoving = true;
                    directWalk = directWalkNextLeg(directWalk);
                }
            };

            // Route via the unified world grid (works across room boundaries)
            pathfindingManager.findWorldPath(px, py, snappedDest.x, snappedDest.y, (path) => {
                // Ignore if player has already clicked somewhere else
                if (requestId !== playerPathRequestId) return;

                if (path && path.length > 0) {
                    console.log(`  → EasyStar returned ${path.length} raw waypoints`);
                    applyPath(path, { x, y }); // original click for LOS shortcut
                    return;
                }

                // Nothing round the people: maybe one stands in the only gap (a doorway). One search
                // per tap goes through them instead, before the straight-line fallback below, which
                // from an angle walks into the wall beside the door (BL1).
                if (!tapPeople.tried) {
                    tapPeople.tried = true;
                    routeThroughPeople(pathfindingManager, { x: px, y: py }, snappedDest, npcSpritesForPath(), npcHoldsGround, (tp) => {
                        if (requestId !== playerPathRequestId) return;
                        if (!tp) { noRouteFallback(); return; }
                        console.log(`  → Route through people: ${tp.length} raw waypoints`);
                        applyPath(tp, { x, y }, true);
                    }, doorwayBarsPlayer);
                    return;
                }
                noRouteFallback();
            }, true);
        }
    } else {
        // World grid not yet available — go direct
        playerFollowingPath = false;
        targetPoint = { x, y };
        isMoving = true;
        directWalk = directWalkNextLeg(directWalk);
    }

    // Notify tutorial of movement
    if (window.getTutorialManager) {
        const tutorialManager = window.getTutorialManager();
        tutorialManager.notifyPlayerMoved();
        tutorialManager.notifyPlayerClickedToMove();
    }
}

/**
 * Begin tracking a held press so that, once held past HOLD_WALK_DELAY, the player
 * continuously walks toward the live cursor position. Called from the pointerdown
 * handler when a plain click-to-move is issued.
 */
export function startHoldWalk() {
    holdWalkActive = true;
    holdWalkStartTime = (typeof performance !== 'undefined' ? performance.now() : Date.now());
}

/**
 * Stop a click-to-move walk where the player stands (the pick menu opening, overlap plan D13),
 * clearing what the keyboard's cancel clears and showing the idle pose, so a walk under way
 * cannot carry him into another room while he chooses.
 */
export function stopClickToMove() {
    moveSerial++; lastMoveTarget = null;
    isMoving = false;
    targetPoint = null;
    playerPath = [];
    playerPathIndex = 0;
    playerFollowingPath = false;
    playerFinalGoal = null;
    holdWalkActive = false;
    peopleWait = null;
    if (!player) return;
    try { player.body?.setVelocity?.(0, 0); } catch (e) { /* no body yet */ }
    if (player.isMoving) {
        player.isMoving = false;
        const currentAnim = player.anims?.currentAnim?.key || '';
        if (!/punch|jab|death|taking-punch|^hit_/.test(currentAnim)) {
            try { player.anims.play(`idle-${getAnimationKey(player.direction)}`, true); } catch (e) { /* no anims */ }
        }
    }
}

/** Stop continuous hold-to-walk (called on pointer release). */
export function stopHoldWalk() {
    holdWalkActive = false;
}

/**
 * While the press is held past the delay, steer the player straight toward the
 * current cursor position. Returns true if hold-walk is currently driving movement.
 * Physics collisions naturally stop the player at walls (joystick-like control).
 */
function updateHoldWalk() {
    if (!holdWalkActive || !gameRef) return false;

    const pointer = gameRef.input.activePointer;
    // Safety: if the button was released without a pointerup event reaching us, stop.
    if (!pointer || !pointer.isDown) {
        holdWalkActive = false;
        return false;
    }

    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (now - holdWalkStartTime < HOLD_WALK_DELAY) return false; // still within click window

    // Take over from any in-flight pathfinding route and head straight for the cursor.
    // Screen to world with the camera zoom (same mapping as tap-pick.js tapWorldPoint; inline so
    // this module gains no import): scroll + half + (point - half) / zoom
    const holdCam = gameRef.cameras.main;
    const holdZoom = holdCam.zoom || 1;
    const holdHalfW = (holdCam.width || 0) / 2;
    const holdHalfH = (holdCam.height || 0) / 2;
    const worldX = holdCam.scrollX + holdHalfW + (pointer.x - holdHalfW) / holdZoom;
    const worldY = holdCam.scrollY + holdHalfH + (pointer.y - holdHalfH) / holdZoom;
    playerPath = [];
    playerPathIndex = 0;
    playerFollowingPath = false;
    playerFinalGoal = null;
    ++playerPathRequestId; // discard any pending EasyStar callback from the initial click
    moveSerial++; lastMoveTarget = null; // a held button steers him now
    directWalk.armed = false;
    throughPeople = null;
    peopleWait = null;
    tapPeople.onBlocked = null; // a held walk is steered into whatever he likes: no toast
    // A cursor on the back wall of his own room steers to the wall's foot (systems/back-wall-tap.js),
    // read each frame: a press dragged onto the wall stays in the room too
    const feet = player?.body?.center;
    const wallFoot = feet ? window.backWallFoot?.({ x: worldX, y: worldY },
        { x: feet.x, y: feet.y, half: player.body.height / 2 }) : null;
    targetPoint = wallFoot || { x: worldX, y: worldY };
    isMoving = true;

    if (window.getTutorialManager) window.getTutorialManager().notifyPlayerUsedHoldWalk();
    return true;
}

// Exposed globally so teleport handlers (collision.js) can cancel in-flight paths
// without creating a circular import.
// A jump, E or punch ends a waiting walk and its use on arrival, so it cannot set off later.
// Any other walk carries on, and is still used on arrival.
window.endWaitingWalk = () => {
    if (!window.isWalkWaiting?.()) return;
    stopClickToMove();
    window.__clearPendingTapUse?.();
};

window.cancelClickToMove = () => {
    moveSerial++; lastMoveTarget = null;
    playerPath          = [];
    playerPathIndex     = 0;
    playerFollowingPath = false;
    playerFinalGoal     = null;
    ++playerPathRequestId; // invalidate any pending EasyStar callbacks
    directWalk.armed = false;
    isMoving            = false;
    targetPoint         = null;
    holdWalkActive      = false;
    peopleWait          = null;
};

// For seating.js: the walk onto a chair and the step off it move the player without input.
window.updatePlayerDepth = (x, y) => { if (player) updatePlayerDepth(x, y); };

/**
 * Turn the player to face a world position, updating direction and idle animation.
 * Call this before triggering a click-based interaction so the player visually
 * faces the object/NPC they are acting on.
 */
export function facePlayerToward(targetX, targetY) {
    if (!player) return;

    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    let direction;
    if (absX > absY * 2) {
        direction = dx > 0 ? 'right' : 'left';
    } else if (absY > absX * 2) {
        direction = dy > 0 ? 'down' : 'up';
    } else {
        direction = dy > 0 ? (dx > 0 ? 'down-right' : 'down-left')
                           : (dx > 0 ? 'up-right' : 'up-left');
    }

    player.direction = direction;
    player.lastDirection = direction;

    // Play idle animation for the new direction (handles atlas vs legacy sprite mapping)
    const animDir = getAnimationKey(direction);
    const currentAnim = player.anims.currentAnim?.key || '';
    if (!currentAnim.includes('punch') && !currentAnim.includes('jab') &&
        !currentAnim.includes('death') && !currentAnim.includes('taking-punch') && !currentAnim.startsWith('hit_')) {
        player.anims.play(`idle-${animDir}`, true);
    }
}

function updatePlayerDepth(x, y) {
    // Get the bottom of the player sprite, accounting for padding
    const spriteCenterToBottom = (player.height * player.scaleY) / 2;
    const paddingOffset = SPRITE_PADDING_BOTTOM_ATLAS;
    const playerBottomY = y + spriteCenterToBottom - paddingOffset;
    
    // Simple depth calculation: world Y position + layer offset
    const playerDepth = playerBottomY + 0.5; // World Y + sprite layer offset
    
    // Set the player depth (always update, no threshold)
    if (player) {
        player.setDepth(playerDepth);
        
        // Debug logging - only show when depth actually changes significantly
        const lastDepth = player.lastDepth || 0;
        if (Math.abs(playerDepth - lastDepth) > 25) { // Reduced threshold for finer granularity
            console.log(`Player depth: ${playerDepth} (Feet Y: ${playerBottomY}, Padding: ${paddingOffset}px)`);
            console.log(`  Player layers: feetY(${playerBottomY}) + 0.5`);
            player.lastDepth = playerDepth;
        }
    }
}

function createClickIndicator(x, y) {
    // Create a circle at the click position
    const indicator = gameRef.add.circle(x, y, CLICK_INDICATOR_SIZE, 0xffffff, 0.7);
    indicator.setDepth(1000); // Above ground but below player
    
    // Add a pulsing animation
    gameRef.tweens.add({
        targets: indicator,
        scale: { from: 0.5, to: 1.5 },
        alpha: { from: 0.7, to: 0 },
        duration: CLICK_INDICATOR_DURATION,
        ease: 'Sine.easeOut',
        onComplete: () => {
            indicator.destroy();
        }
    });

    return indicator;
}

export function updatePlayerMovement() {
    // Safety check: ensure player exists
    if (!player || !player.body) {
        return;
    }

    // A KO or a cutscene (movement disabled) ends a waiting walk
    if (peopleWait && (window.playerHealth?.isKO() || player.disableMovement)) stopMouseWalk();

    // Check if player is KO (knocked out) - disable movement
    if (window.playerHealth && window.playerHealth.isKO()) {
        player.body.setVelocity(0, 0);
        return;
    }

    // Check if movement is explicitly disabled
    if (player.disableMovement) {
        player.body.setVelocity(0, 0);
        return;
    }

    // Blocking: stand in guard, no walking (player-combat.js startBlock)
    if (window.playerCombat?.isBlocking) {
        player.body.setVelocity(0, 0);
        player.isMoving = false;
        window.playerCombat.showGuardPose();
        updateFootstepSound(false);
        return;
    }

    // A dialog opened while an arrow was held: stop walking (the keydown guard drops new presses)
    if (isKeyboardMoving && openModalCount() > 0) {
        clearKeyboardMovement();
        player.body.setVelocity(0, 0);
    }

    // Handle keyboard movement (takes priority over mouse movement)
    if (isKeyboardMoving) {
        moveSerial++; // the arrow keys are a newer move request than any tap
        window.seating?.onMoveIntent({ x: !!keyboardInput.right - !!keyboardInput.left, y: !!keyboardInput.down - !!keyboardInput.up }); // a static chair: hop off first, the key's way
        updatePlayerKeyboardMovement();
    } else if (window.seating?.drivesPlayer?.()) {
        // seating.js walks the player onto a seat or off it (afterPlayerMovement, next): the
        // no-target branch below would stop the walk and play idle each frame, so the walk
        // cycle restarted every frame and the last stretch to the chair glided.
    } else {
        // Handle mouse-based movement (original behavior)
        updatePlayerMouseMovement();
    }

    // Door catch: pushing into the wall just beside an open doorway slides onto its centre line
    // (path-doorways.js doorCatchVelocity), for the keyboard and for touch/hold steering alike.
    if (!window.seating?.drivesPlayer?.()) applyDoorCatch();
    
    // Final check: if velocity is 0 and player is marked as moving, switch to idle
    if (player.body.velocity.x === 0 && player.body.velocity.y === 0 && player.isMoving && !window.seating?.drivesPlayer?.()) {
        player.isMoving = false;
        const animDir = getAnimationKey(player.direction);
        // Don't interrupt special animations: punch, death, hit, etc.
        const currentAnim = player.anims.currentAnim?.key || '';
        if (!currentAnim.includes('punch') && !currentAnim.includes('jab') &&
            !currentAnim.includes('death') && !currentAnim.includes('taking-punch') && !currentAnim.startsWith('hit_')) {
            player.anims.play(`idle-${animDir}`, true);
        }
    }

    // Depth follows the feet every frame, idle or not: a player placed by setPosition (the start
    // spot, a returned-to spot) never walked, so the movement paths above never sorted it, and a
    // walking NPC drew over it from the north.
    updatePlayerDepth(player.x, player.y);

    // Footstep sound: play while moving, stop when idle
    const actuallyMoving = player.body.velocity.x !== 0 || player.body.velocity.y !== 0;
    updateFootstepSound(actuallyMoving);
}

let doorCatchLatch = null; // the doorway the last frame slid towards
/** Door catch wiring (path-doorways.js doorCatchVelocity): owns the latch life cycle. */
function applyDoorCatch() {
    const b = player.body;
    const doorways = window.pathfindingManager?.openDoorways;
    if (!b || (b.velocity.x === 0 && b.velocity.y === 0) || !doorways?.length
        || (b.blocked.none && !doorCatchLatch)) { doorCatchLatch = null; return; }
    // gameRef is the Phaser Scene: the loop lives on scene.game. The larger of the smoothed and the
    // raw frame time bounds the step a hitch frame can take (a bigger dt only slows the slide).
    const loop = gameRef?.game?.loop;
    const dt = Math.min(0.25, Math.max(1 / 60, (Math.max(loop?.delta || 0, loop?.rawDelta || 0) || 16.7) / 1000));
    const v = doorCatchVelocity({ x: b.center.x, y: b.center.y, halfW: b.halfWidth, halfH: b.halfHeight },
        { x: b.velocity.x, y: b.velocity.y }, b.blocked, doorways, doorCatchLatch, dt);
    doorCatchLatch = v ? v.doorway : null;
    if (v) {
        b.setVelocity(v.x, v.y);
        // Live proofs read this; test bridge only
        if (window.__test) window.__doorCatchFrames = (window.__doorCatchFrames || 0) + 1;
    }
}

function updatePlayerKeyboardMovement() {
    // A far tap's use goes with the walk the keys replace (tap-pick.js, code review R2 M1)
    window.__clearPendingTapUse?.();
    // Cancel click-to-move (and any hold-to-walk) when keyboard input is detected
    if (isMoving || targetPoint) {
        isMoving = false;
        targetPoint = null;
        playerPath = [];
        playerPathIndex = 0;
        playerFollowingPath = false;
        playerFinalGoal = null;
        holdWalkActive = false;
        peopleWait = null;
    }
    
    // Calculate movement direction based on keyboard input
    let dirX = 0;
    let dirY = 0;
    
    if (keyboardInput.right) dirX += 1;
    if (keyboardInput.left) dirX -= 1;
    if (keyboardInput.down) dirY += 1;
    if (keyboardInput.up) dirY -= 1;
    
    // Normalize diagonal movement to maintain consistent speed
    let velocityX = 0;
    let velocityY = 0;
    
    if (dirX !== 0 || dirY !== 0) {
        const magnitude = Math.sqrt(dirX * dirX + dirY * dirY);
        // Apply run speed multiplier if shift is held
        const speed = keyboardInput.shift ? MOVEMENT_SPEED * RUN_SPEED_MULTIPLIER : MOVEMENT_SPEED;
        velocityX = (dirX / magnitude) * speed;
        velocityY = (dirY / magnitude) * speed;

        // Notify tutorial of movement and running
        if (window.getTutorialManager) {
            const tutorialManager = window.getTutorialManager();
            tutorialManager.notifyPlayerMoved();
            if (keyboardInput.shift) {
                tutorialManager.notifyPlayerRan();
            }
        }
    }
    
    // Update animation speed every frame while moving
    if (player.isMoving) {
        updateAnimationSpeed(keyboardInput.shift);
    }
    
    // Apply velocity
    player.body.setVelocity(velocityX, velocityY);
    
    // Update player depth based on actual player position
    updatePlayerDepth(player.x, player.y);
    
    // Update last player position for depth calculations
    lastPlayerPosition.x = player.x;
    lastPlayerPosition.y = player.y;
    
    // Determine direction based on velocity
    const absVX = Math.abs(velocityX);
    const absVY = Math.abs(velocityY);
    
    // Set player direction and animation
    if (velocityX === 0 && velocityY === 0) {
        // No movement - stop
        if (player.isMoving) {
            player.isMoving = false;
            const animDir = getAnimationKey(player.direction);
            // Don't interrupt special animations: punch, death, hit, etc. A punch
            // plays out and then returns to idle itself (player-combat.js).
            const currentAnim = player.anims.currentAnim?.key || '';
            if (!currentAnim.includes('punch') && !currentAnim.includes('jab') &&
                !currentAnim.includes('death') && !currentAnim.includes('taking-punch') && !currentAnim.startsWith('hit_')) {
                player.anims.stop();
                player.anims.play(`idle-${animDir}`, true);
            }
        }
    } else if (absVX > absVY * 2) {
        // Mostly horizontal movement
        player.direction = velocityX > 0 ? 'right' : 'left';
        
        // Check if we have native left animations (atlas sprite)
        const hasNativeLeft = gameRef.anims.exists('walk-left');
        const animDir = hasNativeLeft ? player.direction : (velocityX > 0 ? 'right' : 'right');
        const shouldFlip = !hasNativeLeft && velocityX < 0;
        
        player.setFlipX(shouldFlip);
        
        if (!player.isMoving || player.lastDirection !== player.direction) {
            const currentAnim = player.anims.currentAnim?.key || '';
            
            // If punching, restart punch animation in new direction
            if (currentAnim.includes('punch') || currentAnim.includes('jab')) {
                const animType = currentAnim.includes('cross-punch') ? 'cross-punch' : 'lead-jab';
                const compassDir = mapPlayerDirectionToCompass(player.direction);
                const newPunchKey = `${animType}_${compassDir}`;
                
                if (gameRef.anims.exists(newPunchKey)) {
                    player.anims.play(newPunchKey, true);
                    console.log(`🥊 Direction changed during punch, restarting: ${newPunchKey}`);
                }
            } else {
                // Normal walk animation
                player.anims.play(`walk-${animDir}`, true);
            }
            player.isMoving = true;
            player.lastDirection = player.direction;
        }
    } else if (absVY > absVX * 2) {
        // Mostly vertical movement
        player.direction = velocityY > 0 ? 'down' : 'up';
        player.setFlipX(false);
        
        if (!player.isMoving || player.lastDirection !== player.direction) {
            const currentAnim = player.anims.currentAnim?.key || '';
            
            // If punching, restart punch animation in new direction
            if (currentAnim.includes('punch') || currentAnim.includes('jab')) {
                const animType = currentAnim.includes('cross-punch') ? 'cross-punch' : 'lead-jab';
                const compassDir = mapPlayerDirectionToCompass(player.direction);
                const newPunchKey = `${animType}_${compassDir}`;
                
                if (gameRef.anims.exists(newPunchKey)) {
                    player.anims.play(newPunchKey, true);
                    console.log(`🥊 Direction changed during punch, restarting: ${newPunchKey}`);
                }
            } else {
                // Normal walk animation
                player.anims.play(`walk-${player.direction}`, true);
            }
            player.isMoving = true;
            player.lastDirection = player.direction;
        }
    } else {
        // Diagonal movement
        if (velocityY > 0) {
            player.direction = velocityX > 0 ? 'down-right' : 'down-left';
        } else {
            player.direction = velocityX > 0 ? 'up-right' : 'up-left';
        }
        
        // Check if we have native left animations (atlas sprite)
        const hasNativeLeft = gameRef.anims.exists('walk-down-left') || gameRef.anims.exists('walk-up-left');
        const baseDir = hasNativeLeft ? player.direction : (velocityY > 0 ? 'down-right' : 'up-right');
        const shouldFlip = !hasNativeLeft && velocityX < 0;
        
        player.setFlipX(shouldFlip);
        
        if (!player.isMoving || player.lastDirection !== player.direction) {
            const currentAnim = player.anims.currentAnim?.key || '';
            
            // If punching, restart punch animation in new direction
            if (currentAnim.includes('punch') || currentAnim.includes('jab')) {
                const animType = currentAnim.includes('cross-punch') ? 'cross-punch' : 'lead-jab';
                const compassDir = mapPlayerDirectionToCompass(player.direction);
                const newPunchKey = `${animType}_${compassDir}`;
                
                if (gameRef.anims.exists(newPunchKey)) {
                    player.anims.play(newPunchKey, true);
                    console.log(`🥊 Direction changed during punch, restarting: ${newPunchKey}`);
                }
            } else {
                // Normal walk animation
                player.anims.play(`walk-${baseDir}`, true);
            }
            player.isMoving = true;
            player.lastDirection = player.direction;
        }
    }
}

function updatePlayerMouseMovement() {
    // If the press is being held, continuously retarget toward the live cursor.
    updateHoldWalk();

    if (peopleWait) {
        updatePeopleWait();
        return;
    }

    if (!isMoving || !targetPoint) {
        if (player.body.velocity.x !== 0 || player.body.velocity.y !== 0) {
            player.body.setVelocity(0, 0);
            player.isMoving = false;
            
            // Play idle animation based on last direction
            // Don't interrupt special animations: punch, death, hit, etc.
            const currentAnim = player.anims.currentAnim?.key || '';
            if (!currentAnim.includes('punch') && !currentAnim.includes('jab') &&
                !currentAnim.includes('death') && !currentAnim.includes('taking-punch') && !currentAnim.startsWith('hit_')) {
                player.anims.play(`idle-${player.direction}`, true);
            }
        }
        return;
    }

    // A route stalled on someone who will not move: stand while the way round is searched for
    if (gridWalk?.asking && playerFollowingPath) {
        if (gridWalk.answer) actOnRoundAnswer();
        else showStanding();
        return;
    }

    // Update depth every frame based on sprite position so layering is correct
    // while the player walks along a click-to-move path.
    updatePlayerDepth(player.x, player.y);

    // Use the body centre (feet collider) as the reference position.
    // This matches what physically collides with walls, and is consistent with
    // how the click destination was recorded (player should put their feet on the target).
    const { x: px, y: py } = playerBodyPos();

    // --- Direct-path shortcut ---
    // While following a computed route, check every frame whether there is already
    // a clear physics LOS to the FINAL destination.  The moment there is, we ditch
    // the remaining waypoints and head straight there, giving smooth arrival.
    // ...unless a pinned doorway waypoint is still ahead: those must be walked
    // through, or the shortcut cuts the doorway corner the pin exists to avoid.
    const pinnedAhead = playerFollowingPath && (targetPoint?.pinned
        || playerPath.slice(playerPathIndex).some(p => p.pinned));
    if (playerFollowingPath && playerFinalGoal && !pinnedAhead) {
        const pm  = window.pathfindingManager;
        if (pm && pm.hasPlayerLineOfSight(px, py, playerFinalGoal.x, playerFinalGoal.y,
                [targetPoint, ...playerPath.slice(playerPathIndex)], shortcutLosOpts(directWalk, playerLosOpts))) {
            targetPoint = playerFinalGoal;
            playerFinalGoal = null;
            playerPath = [];
            playerPathIndex = 0;
            playerFollowingPath = false;
            // The straight leg now gets the stall watch too: a moving NPC's contact waits, then
            // replans, instead of ending the walk. A fresh leg gets its own replan; the tap's total is
            // capped (directWalkNextLeg), and the tap watchers say why if it still stops short.
            directWalk = directWalkNextLeg(directWalk);
            throughPeople = null; // past the gap: the direct leg's own stall watch takes over
            if (window.pathfindingDebug) console.log(`✂️ LOS shortcut to final goal (${targetPoint.x.toFixed(0)},${targetPoint.y.toFixed(0)})`);
        }
    }
    // Distance from feet to current waypoint / final target
    const dx = targetPoint.x - px;
    const dy = targetPoint.y - py;
    const distanceSq = dx * dx + dy * dy;

    // Reached current waypoint / final target.
    // An intermediate waypoint is a corner of the route, and only the straight
    // line FROM it was checked for clearance. Turning for the next one while
    // still ARRIVAL_THRESHOLD (8px, one grid cell) short of it cuts the corner
    // and catches the feet on whatever the corner was routing round. So:
    // pinned (doorway) waypoints must be reached within WAYPOINT_TIGHT, and any
    // other waypoint is left early only if the next one is clear from here.
    const WAYPOINT_TIGHT = 3;
    const moreWaypoints = playerPathIndex < playerPath.length;
    const arrivalNow = arrivalRadiusNow({ arrival: walkArrival, threshold: ARRIVAL_THRESHOLD, moreWaypoints });
    let arrived = distanceSq < arrivalNow * arrivalNow;
    // Only hold out for the tight radius while still closing in. Once the
    // player stops getting closer (a big frame step overshooting it, or the
    // body touching something) move on as before, so it can never jitter
    // round a point or push at one it can't reach.
    const closing = waypointApproach.target !== targetPoint || distanceSq < waypointApproach.distSq;
    waypointApproach = { target: targetPoint, distSq: distanceSq };
    // A tight arrival (opts.arrival) ends once the final target stops getting closer (R2 m2)
    if (!arrived && walkNoProgressArrived({ arrival: walkArrival, threshold: ARRIVAL_THRESHOLD, closing,
        moreWaypoints, distSq: distanceSq })) arrived = true;
    if (arrived && playerFollowingPath && playerPathIndex < playerPath.length
        && distanceSq >= WAYPOINT_TIGHT * WAYPOINT_TIGHT && closing && player.body.blocked.none) {
        const next = playerPath[playerPathIndex];
        const pm = window.pathfindingManager;
        if (targetPoint.pinned) {
            arrived = false;
        } else if (pm && !pm.hasPlayerLineOfSight(px, py, next.x, next.y, [targetPoint], playerLosOpts)) {
            arrived = false;
        }
    }
    if (arrived) {
        // If there are more path waypoints, advance to the next one without stopping
        if (playerPathIndex < playerPath.length) {
            targetPoint = playerPath[playerPathIndex++];
            return;
        }

        // All waypoints exhausted — stop at the final destination. A tight arrival ends exactly on it.
        if (finishTightArrival({ arrival: walkArrival, threshold: ARRIVAL_THRESHOLD, distSq: distanceSq,
            blocked: player.body.blocked, touching: player.body.touching,
            lineClear: () => !!window.pathfindingManager?.hasPlayerLineOfSight(px, py, targetPoint.x, targetPoint.y,
                [targetPoint], { avoidNpcs: true }) })) {
            player.setPosition(player.x + dx, player.y + dy);
        }
        isMoving = false;
        playerPath = [];
        playerPathIndex = 0;
        playerFollowingPath = false;
        playerFinalGoal = null;
        player.body.setVelocity(0, 0);
        // Asked here and not at the tap, so somebody who has stepped aside meanwhile isn't blamed
        if (tapPeople.heldShort && !holdWalkActive) {
            const { heldShort: { x: goalX, y: goalY }, toward } = tapPeople;
            const feet = playerBodyPos();
            tapPeople.heldShort = null;
            const people = npcSpritesForPath().filter((n) => n !== toward && npcStandsFixed(n));   // never the person walked to
            if (window.pathfindingManager?.peopleHoldTheWay?.(feet.x, feet.y, goalX, goalY, people)) {
                notePersonBlocked(null, true, true);
            }
        }
        if (player.isMoving) {
            player.isMoving = false;
            const animDir = getAnimationKey(player.direction);
            // Don't interrupt special animations: punch, death, hit, etc. A punch
            // plays out and then returns to idle itself (player-combat.js).
            const currentAnim = player.anims.currentAnim?.key || '';
            if (!currentAnim.includes('punch') && !currentAnim.includes('jab') &&
                !currentAnim.includes('death') && !currentAnim.includes('taking-punch') && !currentAnim.startsWith('hit_')) {
                player.anims.stop();
                player.anims.play(`idle-${animDir}`, true);
            }
        }
        return;
    }

    // Update last player position for depth calculations
    lastPlayerPosition.x = player.x;
    lastPlayerPosition.y = player.y;

    // Normalize movement vector for consistent speed
    const distance = Math.sqrt(distanceSq);
    const velocityX = (dx / distance) * MOVEMENT_SPEED;
    const velocityY = (dy / distance) * MOVEMENT_SPEED;

    // Set velocity directly without checking for changes
    player.body.setVelocity(velocityX, velocityY);
    
    // Determine direction based on velocity
    const absVX = Math.abs(velocityX);
    const absVY = Math.abs(velocityY);
    
    // Check if we have native left animations (atlas sprite)
    const hasNativeLeft = gameRef.anims.exists('walk-left') || gameRef.anims.exists('walk-down-left');
    
    // Set player direction and animation
    if (absVX > absVY * 2) {
        // Mostly horizontal movement
        player.direction = velocityX > 0 ? 'right' : (hasNativeLeft ? 'left' : 'right');
        player.setFlipX(!hasNativeLeft && velocityX < 0);
    } else if (absVY > absVX * 2) {
        // Mostly vertical movement
        player.direction = velocityY > 0 ? 'down' : 'up';
        player.setFlipX(false);
    } else {
        // Diagonal movement
        if (velocityY > 0) {
            player.direction = velocityX > 0 ? 'down-right' : (hasNativeLeft ? 'down-left' : 'down-right');
        } else {
            player.direction = velocityX > 0 ? 'up-right' : (hasNativeLeft ? 'up-left' : 'up-right');
        }
        player.setFlipX(!hasNativeLeft && velocityX < 0);
    }
    
    // Play appropriate animation if not already playing
    if (!player.isMoving || player.lastDirection !== player.direction) {
        const currentAnim = player.anims.currentAnim?.key || '';
        
        // If punching, restart punch animation in new direction
        if (currentAnim.includes('punch') || currentAnim.includes('jab')) {
            const animType = currentAnim.includes('cross-punch') ? 'cross-punch' : 'lead-jab';
            const compassDir = mapPlayerDirectionToCompass(player.direction);
            const newPunchKey = `${animType}_${compassDir}`;
            
            if (gameRef.anims.exists(newPunchKey)) {
                player.anims.play(newPunchKey, true);
                console.log(`🥊 Mouse movement: direction changed during punch, restarting: ${newPunchKey}`);
            }
        } else {
            // Normal walk animation
            player.anims.play(`walk-${player.direction}`, true);
        }
        player.isMoving = true;
        player.lastDirection = player.direction;
    }

    // Stop if collision detected — but only for straight-line (non-pathfinded) movement.
    // When following a computed route, trust the waypoints to navigate around obstacles;
    // stopping here would cancel a valid path just from grazing a tile corner.
    // Skip while hold-to-walk is active: the player is steering into the obstacle on
    // purpose, so cancelling movement here would just be re-engaged next frame,
    // flickering between walk and idle animations. Physics already holds them at the wall.
    // A straight walk from movePlayerToPoint first watches for a stall: line of sight was checked
    // once, against fixed bodies, and a chair turns solid when its sitter mounts (R1 m4). With
    // under a third of the free-walk gain over DIRECT_WALK_STALL_MS (wall time, so a 360 Hz display is no different) it replans through the grid
    // (up to DIRECT_WALK_MAX_REPLANS per tap); blocked on one axis while sliding along a wall still gains ground, so that walk goes on.
    // Once the replans are spent a contact stops it as before; the tap watchers explain the stop.
    // A route through people (routeThroughPeople) is followed like any other, but if the nudge stops
    // working (someone who will not budge, or keeps walking into him) it ends after
    // THROUGH_PEOPLE_STALL_MS without progress, and says why if a person is the reason.
    if (playerFollowingPath && throughPeople && !holdWalkActive) {
        const remaining = routeRemaining(Math.sqrt(distanceSq));
        const now = gameRef?.loop?.time ?? performance.now();
        // frames the walk was not updated (a dialog, KO, seating) are no stall: start the history again
        if (now - (throughPeople.lastAt ?? now) > THROUGH_PEOPLE_GAP_MS) throughPeople.hist = [];
        throughPeople.lastAt = now;
        const verdict = directWalkStall(throughPeople, { blocked: false, dist: remaining, now },
            { windowMs: THROUGH_PEOPLE_STALL_MS, speed: MOVEMENT_SPEED, share: THROUGH_PEOPLE_STALL_SHARE });
        if (verdict === 'replan') {
            console.log(`🖱️ Route through people stalled at feet(${px.toFixed(0)},${py.toFixed(0)}): waiting`);
            startPeopleWait(walkHeading(px, py));
            return;
        }
    }
    // Any other route, watched the same way: a stall against someone who will not move (not a hostile:
    // fights and chases are untouched) gets one search round them, then ends with the tap's words.
    // A stall on anything else carries on as before.
    if (playerFollowingPath && gridWalk && !throughPeople && !holdWalkActive) {
        const now = gameRef?.loop?.time ?? performance.now();
        if (now - (gridWalk.lastAt ?? now) > THROUGH_PEOPLE_GAP_MS) gridWalk.hist = [];
        gridWalk.lastAt = now;
        const verdict = directWalkStall(gridWalk, { blocked: false, dist: routeRemaining(Math.sqrt(distanceSq)), now },
            { windowMs: THROUGH_PEOPLE_STALL_MS, speed: MOVEMENT_SPEED, share: THROUGH_PEOPLE_STALL_SHARE });
        if (verdict === 'replan') {
            gridWalk.replanned = false;
            gridWalk.hist = [];
            const heading = walkHeading(px, py);
            if (personAgainst(player.body, npcSpritesForPath().filter(npcStandsFixed), npcIsDown, undefined, heading)) {
                console.log(`🖱️ Route stalled against someone who will not move at feet(${px.toFixed(0)},${py.toFixed(0)})`);
                routeRoundFixedPerson(heading);
                return;
            }
        }
    }
    if (!playerFollowingPath && !holdWalkActive && directWalk.armed) {
        const verdict = directWalkStall(directWalk, { blocked: player.body.blocked.none === false, dist: Math.sqrt(distanceSq), now: gameRef?.loop?.time ?? performance.now() }, { speed: MOVEMENT_SPEED });
        if (verdict === 'wait') return;
        if (verdict === 'replan') {
            const goal = targetPoint;
            player.body.setVelocity(0, 0);
            console.log(`🖱️ Direct walk stalled at feet(${px.toFixed(0)},${py.toFixed(0)}): replanning to (${goal.x.toFixed(0)},${goal.y.toFixed(0)}) through the grid`);
            window.__playerWalkReplans = (window.__playerWalkReplans || 0) + 1;
            movePlayerToPoint(goal.x, goal.y, { avoidNpcs: !!playerLosOpts?.avoidNpcs, replan: true });
            return;
        }
    }
    if (!playerFollowingPath && !holdWalkActive && player.body.blocked.none === false) {
        const heading = walkHeading(px, py);
        stopMouseWalk();
        notePersonBlocked(heading);
    }
}

// Path length left: feet to the current waypoint, then waypoint to waypoint
function routeRemaining(toTarget) {
    let remaining = toTarget, from = targetPoint;
    for (let i = playerPathIndex; i < playerPath.length; i++) {
        remaining += Math.hypot(playerPath[i].x - from.x, playerPath[i].y - from.y);
        from = playerPath[i];
    }
    return remaining;
}

// Once per tap, search a way round everyone, held bodies included (the player's own search leaves
// immovable bodies to the grid, which may not have them). None, or a second stall: the walk ends and
// the tap's words are said (notePersonBlocked, once per tap).
function routeRoundFixedPerson(heading) {
    const w = gridWalk;
    const pm = window.pathfindingManager;
    if (tapPeople.rounded || !pm?.findWorldPath) { stopMouseWalk(); notePersonBlocked(heading, true); return; }
    tapPeople.rounded = true;
    w.asking = true;
    showStanding();
    const rid = playerPathRequestId;
    const { x, y } = playerBodyPos();
    const ask = (tight) => pm.findWorldPath(x, y, w.dest.x, w.dest.y, (path) => {
        if (rid !== playerPathRequestId || gridWalk !== w || !playerFollowingPath) return; // cancelled or a new tap
        // No way with everyone's clearance kept: once more by the bodies' real reach, so an aisle
        // with chairs along it is not refused
        if (!path?.length && !tight) { ask(true); return; }
        // The answer only marks the walk: the next update acts on it, so nothing starts under a
        // dialog, a KO or a pause that began since
        w.answer = { path: path?.length ? path : null, heading };
    }, true, { avoidDynamic: { exceptSprite: player, includeHeld: true, tight } });
    ask(false);
}

// The search's answer: walk the way round, else end the walk and say why
function actOnRoundAnswer() {
    const w = gridWalk;
    const { path, heading } = w.answer;
    w.answer = null;
    w.asking = false;
    if (path) { w.apply(path, w.goal); return; }
    // They moved off, turned hostile or went down since: the route itself goes on
    if (!personAgainst(player.body, npcSpritesForPath().filter(npcStandsFixed), npcIsDown, undefined, heading)) return;
    stopMouseWalk();
    notePersonBlocked(heading, true);
}

// Stop pushing but keep the walk: stand idle (facing the way it was going) until a way round opens
function startPeopleWait(heading) {
    const { dest, goal, apply, block } = throughPeople;
    const at = playerBodyPos();
    // Stalling again where the last wait began is the same block (the retry's path can lead straight
    // into someone who has since become immovable): its wait carries on, plus the push just spent
    const same = !!block && Math.hypot(at.x - block.feet.x, at.y - block.feet.y) < PEOPLE_SAME_BLOCK_PX;
    const waited = same ? block.waited + THROUGH_PEOPLE_STALL_MS : 0;
    peopleWait = { dest, goal, apply, heading, waited, askedAt: waited, lastAt: performance.now(),
        feet: same ? block.feet : at, path: null, asking: false,
        against: (same && block.against)
            || personAgainst(player.body, npcSpritesForPath(), npcIsDown, undefined, heading) };
    throughPeople = null;
    playerPath = [];
    playerPathIndex = 0;
    playerFollowingPath = false;
    playerFinalGoal = null;
    targetPoint = null;
    showStanding();
}

function updatePeopleWait() {
    const w = peopleWait;
    player.body.setVelocity(0, 0);
    // Clock time, with each gap between updates capped: a pause costs one capped step, slow frames still add up
    const now = performance.now();
    w.waited += Math.min(now - w.lastAt, THROUGH_PEOPLE_GAP_MS);
    w.lastAt = now;
    if (w.path) {
        // Walk the very path the retry found, still watched as a route through people: if they have
        // stepped back it stalls and waits again, never a straight line at the goal
        peopleWait = null;
        playerLosOpts = { avoidNpcs: true };
        directWalk = directWalkForMove(directWalk, true);
        w.apply(w.path, w.goal, true);
        throughPeople.block = { feet: w.feet, waited: w.waited, against: w.against };
        return;
    }
    if (w.waited >= THROUGH_PEOPLE_WAIT_MS) {
        stopMouseWalk();
        notePersonBlocked(w.heading, w.against);
        return;
    }
    if (w.asking || w.waited - w.askedAt < PEOPLE_WAIT_RETRY_MS) return;
    w.asking = true;
    w.askedAt = w.waited;
    const { x, y } = playerBodyPos();
    // The answer only marks the wait: the next update resumes, so nothing starts in a KO or a pause
    window.pathfindingManager.findWorldPath(x, y, w.dest.x, w.dest.y, (path) => {
        if (peopleWait !== w) return; // cancelled or timed out
        w.asking = false;
        w.path = path?.length ? path : null;
    }, true);
}

// Zero velocity and the idle pose
function showStanding() {
    player.body.setVelocity(0, 0);
    player.isMoving = false;

    // Switch walk animations to idle, but preserve special animations
    const currentAnim = player.anims.currentAnim?.key || '';
    if (currentAnim.includes('walk')) {
        const animDir = getAnimationKey(player.direction);
        player.anims.play(`idle-${animDir}`, true);
    }
}

// End a click-to-move walk where the feet are (a contact, or a wait that found no way)
function stopMouseWalk() {
    peopleWait = null;
    gridWalk = null;
    isMoving = false;
    playerPath = [];
    playerPathIndex = 0;
    playerFollowingPath = false;
    playerFinalGoal = null;
    showStanding();
}

function getStartingRoomCenter(startRoomId) {
    // Default position if rooms not initialized yet
    const defaultPos = { x: 160, y: 144 };
    
    // If rooms are available, get the actual room position
    if (window.rooms && window.rooms[startRoomId]) {
        const roomPos = window.rooms[startRoomId].position;
        // Center of 320x288 room
        return {
            x: roomPos.x + 160,
            y: roomPos.y + 144
        };
    }
    
    // Fallback to reasonable center position for reception room
    // Reception is typically at (0,0) so center would be (160, 144)
    return defaultPos;
}

// Export for global access
window.createPlayer = createPlayer;
window.pauseKeyboardInput = pauseKeyboardInput;
window.resumeKeyboardInput = resumeKeyboardInput;
window.updatePlayerSprite = updatePlayerSprite;

console.log('✅ Player module loaded - keyboard control functions exported to window:', {
    createPlayer: typeof window.createPlayer,
    pauseKeyboardInput: typeof window.pauseKeyboardInput,
    resumeKeyboardInput: typeof window.resumeKeyboardInput,
    updatePlayerSprite: typeof window.updatePlayerSprite
}); 