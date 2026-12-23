/**
 * OBJECT PHYSICS SYSTEM
 * =====================
 * 
 * Handles physics bodies, collision setup, and object behavior for chairs and other objects.
 * Separated from rooms.js for better modularity and maintainability.
 */

import { TILE_SIZE } from '../utils/constants.js';

let gameRef = null;
let rooms = null;

// Initialize object physics system
export function initializeObjectPhysics(gameInstance, roomsRef) {
    gameRef = gameInstance;
    rooms = roomsRef;
}

// Set up collision detection between chairs and other objects
export function setupChairCollisions(chair) {
    if (!chair || !chair.body) return;
    
    // Ensure we have a valid game reference
    const game = gameRef || window.game;
    if (!game) {
        console.error('No game reference available, cannot set up chair collisions');
        return;
    }
    
    // Use window.rooms to ensure we see the latest state
    const allRooms = window.rooms || {};
    
    // Collision with other chairs
    if (window.chairs) {
        window.chairs.forEach(otherChair => {
            if (otherChair !== chair && otherChair.body) {
                game.physics.add.collider(chair, otherChair);
            }
        });
    }
    
    // Collision with tables and other static objects
    Object.values(allRooms).forEach(room => {
        if (room.objects) {
            Object.values(room.objects).forEach(obj => {
                if (obj !== chair && obj.body && obj.body.immovable) {
                    game.physics.add.collider(chair, obj);
                }
            });
        }
    });
    
    // Collision with wall collision boxes
    Object.values(allRooms).forEach(room => {
        if (room.wallCollisionBoxes) {
            room.wallCollisionBoxes.forEach(wallBox => {
                if (wallBox.body) {
                    // Add collision callback for swivel chairs to modify spin on wall hit
                    if (chair.isSwivelChair) {
                        game.physics.add.collider(chair, wallBox, () => {
                            handleChairWallCollision(chair);
                        });
                    } else {
                        game.physics.add.collider(chair, wallBox);
                    }
                }
            });
        }
    });
    
    // Collision with the map's furniture collision rectangles (Object Layer 1: the boxes
    // under cabinets, benches, sofas). They were player-only, so a pushed chair or trolley
    // rolled straight over a lab bench (user review 2026-10-16).
    Object.values(allRooms).forEach(room => {
        (room.collisionBodies || []).forEach(box => {
            if (box.body) {
                if (chair.isSwivelChair) {
                    game.physics.add.collider(chair, box, () => handleChairWallCollision(chair));
                } else {
                    game.physics.add.collider(chair, box);
                }
            }
        });
    });

    // Collision with closed door sprites
    Object.values(allRooms).forEach(room => {
        if (room.doorSprites) {
            room.doorSprites.forEach(doorSprite => {
                // Only collide with closed doors (doors that haven't been opened)
                if (doorSprite.body && doorSprite.body.immovable) {
                    // Add collision callback for swivel chairs to modify spin on wall hit
                    if (chair.isSwivelChair) {
                        game.physics.add.collider(chair, doorSprite, () => {
                            handleChairWallCollision(chair);
                        });
                    } else {
                        game.physics.add.collider(chair, doorSprite);
                    }
                }
            });
        }
    });
}

// Set up collisions between existing chairs and new room objects
export function setupExistingChairsWithNewRoom(roomId) {
    if (!window.chairs) return;
    
    // Use window.rooms to ensure we see the latest state
    const room = window.rooms ? window.rooms[roomId] : null;
    if (!room) return;
    
    // Ensure we have a valid game reference
    const game = gameRef || window.game;
    if (!game) {
        console.error('No game reference available, cannot set up chair collisions');
        return;
    }
    
    // Collision with new room's tables and static objects
    if (room.objects) {
        Object.values(room.objects).forEach(obj => {
            if (obj.body && obj.body.immovable) {
                window.chairs.forEach(chair => {
                    if (chair.body) {
                        game.physics.add.collider(chair, obj);
                    }
                });
            }
        });
    }
    
    // Collision with new room's wall collision boxes
    if (room.wallCollisionBoxes) {
        room.wallCollisionBoxes.forEach(wallBox => {
            if (wallBox.body) {
                window.chairs.forEach(chair => {
                    if (chair.body) {
                        game.physics.add.collider(chair, wallBox);
                    }
                });
            }
        });
    }
    
    // Collision with new room's door sprites
    if (room.doorSprites) {
        room.doorSprites.forEach(doorSprite => {
            // Only collide with closed doors (doors that haven't been opened)
            if (doorSprite.body && doorSprite.body.immovable) {
                window.chairs.forEach(chair => {
                    if (chair.body) {
                        game.physics.add.collider(chair, doorSprite);
                    }
                });
            }
        });
    }
    
    console.log(`Set up chair collisions for room ${roomId} with ${window.chairs.length} existing chairs`);
}

// Handle collision between swivel chair and wall - modify spin on impact
function handleChairWallCollision(chair) {
    if (!chair.isSwivelChair) return;
    
    // Check if chair is actually moving - if velocity is near zero, don't process collision
    // This prevents continuous collision spam when chair is at rest against a wall
    const velocity = Math.sqrt(
        chair.body.velocity.x * chair.body.velocity.x + 
        chair.body.velocity.y * chair.body.velocity.y
    );
    
    // Only process collision if chair has meaningful velocity
    if (velocity < 5) {
        return; // Chair is at rest or moving too slowly - ignore collision
    }
    
    // When chair hits a wall, reverse the spin direction and give it a speed boost
    // This creates a dynamic "bounce" effect
    if (chair.spinDirection !== 0) {
        chair.spinDirection *= -1; // Reverse spin
        
        // Give spin animation a nudge - speed it up temporarily
        // Add a boost to the rotation speed (up to 30% faster, but cap at max)
        const speedBoost = 1.3;
        chair.rotationSpeed = Math.min(chair.rotationSpeed * speedBoost, chair.maxRotationSpeed);
        
        console.log('Chair hit wall - spin reversed with boost', {
            newDirection: chair.spinDirection,
            newRotationSpeed: chair.rotationSpeed,
            maxRotationSpeed: chair.maxRotationSpeed
        });
    }
}

// Calculate chair spin direction based on contact point
export function calculateChairSpinDirection(player, chair) {
    if (!chair.isSwivelChair) return;
    
    // Get relative position of player to chair SPRITE center (not collision box)
    const chairSpriteCenterX = chair.x + chair.width / 2;
    const chairSpriteCenterY = chair.y + chair.height / 2;
    const playerX = player.x + player.width / 2;
    const playerY = player.y + player.height / 2;
    
    // Calculate offset from chair sprite center
    const offsetX = playerX - chairSpriteCenterX;
    const offsetY = playerY - chairSpriteCenterY;
    
    // Calculate distance from center using sprite dimensions (not collision box)
    const distanceFromCenter = Math.sqrt(offsetX * offsetX + offsetY * offsetY);
    // Use the larger sprite dimension for maxDistance to make center area larger
    const maxDistance = Math.max(chair.width, chair.height) / 2;
    const centerRatio = distanceFromCenter / maxDistance;
    
    
    // Determine spin based on distance from center (EXTREMELY large center area)
    if (centerRatio > 1.2) { // 120% from center - edge hit (strong spin) - ONLY VERY EDGES
        // Determine spin direction based on which side of chair player is on
        if (Math.abs(offsetX) > Math.abs(offsetY)) {
            // Horizontal contact - spin based on X offset
            chair.spinDirection = offsetX > 0 ? 1 : -1; // Right side = clockwise, left side = counter-clockwise
        } else {
            // Vertical contact - spin based on Y offset and player movement
            const playerVelocityX = player.body.velocity.x;
            if (Math.abs(playerVelocityX) > 10) {
                // Player is moving horizontally - use that for spin direction
                chair.spinDirection = playerVelocityX > 0 ? 1 : -1;
            } else {
                // Use Y offset for spin direction
                chair.spinDirection = offsetY > 0 ? 1 : -1;
            }
        }
        
        // Strong spin for edge hits
        const spinIntensity = Math.min(centerRatio, 1.0);
        chair.maxRotationSpeed = 0.15 * spinIntensity;
        chair.rotationSpeed = Math.max(chair.rotationSpeed, 0.05); // Strong rotation start
        
        
    } else if (centerRatio > 0.8) { // 80-120% from center - moderate hit
        // Moderate spin
        if (Math.abs(offsetX) > Math.abs(offsetY)) {
            chair.spinDirection = offsetX > 0 ? 1 : -1;
        } else {
            const playerVelocityX = player.body.velocity.x;
            chair.spinDirection = Math.abs(playerVelocityX) > 10 ? (playerVelocityX > 0 ? 1 : -1) : (offsetY > 0 ? 1 : -1);
        }
        
        const spinIntensity = centerRatio * 0.3; // Reduced intensity
        chair.maxRotationSpeed = 0.06 * spinIntensity;
        chair.rotationSpeed = Math.max(chair.rotationSpeed, 0.015); // Moderate rotation start
        
        
    } else { // 0-80% from center - center hit (minimal spin) - MASSIVE CENTER AREA
        // Very minimal or no spin for center hits
        chair.spinDirection = 0;
        chair.maxRotationSpeed = 0.01; // Very slow spin
        chair.rotationSpeed = Math.max(chair.rotationSpeed, 0.002); // Minimal rotation start
        
    }
}

// ---------------------------------------------------------------- pushables stay in view
//
// A room's top two wall rows are drawn over the bottom of the room to its north. The player may
// walk into that strip, behind the wall (an intended 3D effect); a pushed chair must not, or it
// is hidden there. The wall's own collision is two 8 px boxes per tile, and Arcade separates a
// chair from them only when the overlap is within the chair's own move this step plus 4 px (and
// not at all when both are still): a chair shoved by the player moves by the player-chair
// separation, not its own velocity, so it sinks past that window and through the box (m01
// reception, BL1 item 10). So, after each physics step, any pushable whose body overlaps a back
// wall band is put back out by the shortest move that clears every band, towards home first.

const BACK_WALL_ROWS = 2;

/**
 * The strips a room's back wall covers: one rectangle per run of columns with a wall tile in the
 * top two rows, door gaps left open (rooms.js removes the tiles under doors). Read fresh on every
 * call, never cached: opening a door (collision.js removeWallTilesForDoorInRoom) can take a wall
 * tile away after the room has loaded, and a stale band would throw a chair out of the doorway.
 * keepPushablesInView only asks for a room whose top strip a pushed chair touches, so this is
 * at most cols x 2 tile reads per such room per frame.
 */
export function backWallBands(room, tile = TILE_SIZE) {
    if (!room) return [];
    const layers = room.wallsLayers || [];
    const pos = room.position, cols = room.map?.width;
    if (!layers.length || !pos || !(cols > 0)) return [];
    const wallAt = c => layers.some(l => {
        for (let r = 0; r < BACK_WALL_ROWS; r++) {
            const t = l?.getTileAt?.(c, r);
            if (t && t.index !== -1) return true;
        }
        return false;
    });
    const bands = [];
    let start = -1;
    for (let c = 0; c <= cols; c++) {
        const wall = c < cols && wallAt(c);
        if (wall && start < 0) start = c;
        if (!wall && start >= 0) {
            bands.push({ x: pos.x + start * tile, y: pos.y, w: (c - start) * tile, h: BACK_WALL_ROWS * tile });
            start = -1;
        }
    }
    return bands;
}

const overlapsRect = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * The shortest move { dx, dy } (one axis) that takes `rect` ({ x, y, w, h }) clear of every band,
 * or null when it overlaps none (or no single move clears them all). With `home` (the rect on its
 * map spot), a move up or down away from home's side is used only when no other move will do.
 */
export function bandPushOut(rect, bands, home = null) {
    const hit = bands.filter(b => overlapsRect(rect, b));
    if (!hit.length) return null;
    const moves = [];
    for (const b of hit) {
        moves.push({ dx: 0, dy: b.y - (rect.y + rect.h) }, { dx: 0, dy: b.y + b.h - rect.y },
                   { dx: b.x - (rect.x + rect.w), dy: 0 }, { dx: b.x + b.w - rect.x, dy: 0 });
    }
    const away = m => (home && m.dy && (home.y - rect.y) * m.dy < 0) ? 1 : 0;
    moves.sort((m, n) => away(m) - away(n) || (Math.abs(m.dx) + Math.abs(m.dy)) - (Math.abs(n.dx) + Math.abs(n.dy)));
    for (const m of moves) {
        const moved = { x: rect.x + m.dx, y: rect.y + m.dy, w: rect.w, h: rect.h };
        if (!bands.some(b => overlapsRect(moved, b))) return m;
    }
    return null;
}

/**
 * A band as it stops a chair whose map spot `home` already reaches into its rows: only the part
 * deeper than home is left. Map spots are reached from the room to the north, so deeper is south;
 * one hanging below the band is reached from the south. null when nothing is left.
 */
function bandBeyondHome(band, home) {
    const top = band.y, bottom = band.y + band.h;
    if (home.y >= bottom || home.y + home.h <= top) return band;
    const [y, end] = home.y + home.h > bottom ? [top, home.y] : [home.y + home.h, bottom];
    return end > y ? { ...band, y, h: end - y } : null;
}

/**
 * Put every free pushable (window.chairs: chairs, carts, trolleys) that a push left inside a back
 * wall band back out of it. Only a pushable that has moved from where it was first seen is
 * touched: maps place some chairs in the bottom 64 px of a room (room_lw_records, the lw open
 * plans and others), which a room to the south draws its back wall over, and those must stay on
 * their map spots; they may be pushed about, but no deeper into the wall than that spot. A chair
 * someone sits on moves with its sitter and is left alone.
 * Runs in the scene update, after the physics step and before the body-to-sprite write-back, so
 * the sprite and the body are moved together. Returns how many were moved.
 * Cost per frame: one rect test per pushed chair per loaded room; tiles are read only for a room
 * whose top strip a pushed chair touches.
 */
export function keepPushablesInView(chairs = window.chairs, rooms = window.rooms, tile = TILE_SIZE) {
    if (!chairs?.length || !rooms) return 0;
    const roomList = Object.values(rooms);
    const bandsOf = new Map();
    let moved = 0;
    for (const chair of chairs) {
        const b = chair?.body;
        if (!b || !b.enable || chair.active === false || chair.seatedBy) continue;
        if (!chair._pushHome) chair._pushHome = { x: chair.x, y: chair.y };
        if (!chair._pushedOnce) {
            if (Math.abs(chair.x - chair._pushHome.x) <= 1 && Math.abs(chair.y - chair._pushHome.y) <= 1) continue;
            chair._pushedOnce = true;
        }
        const rect = { x: b.position.x, y: b.position.y, w: b.width, h: b.height };
        // Where the body was on its map spot (same offset as now, so no wait for the body's sizing)
        const home = { ...rect, x: rect.x - (chair.x - chair._pushHome.x), y: rect.y - (chair.y - chair._pushHome.y) };
        const bands = [];
        for (const room of roomList) {
            const pos = room?.position, cols = room?.map?.width;
            if (!pos || !(cols > 0)) continue;
            const strip = { x: pos.x, y: pos.y, w: cols * tile, h: BACK_WALL_ROWS * tile };
            if (!overlapsRect(rect, strip) && !overlapsRect(home, strip)) continue;
            if (!bandsOf.has(room)) bandsOf.set(room, backWallBands(room, tile));
            bands.push(...bandsOf.get(room));
        }
        if (!bands.length) continue;
        // A chair the map put under a back wall keeps that much of it, and no more
        const m = bandPushOut(rect, bands.map(bd => bandBeyondHome(bd, home)).filter(Boolean), home);
        if (!m) continue;
        chair.x += m.dx;
        chair.y += m.dy;
        for (const v of [b.position, b.prev, b.prevFrame]) {
            if (v) { v.x += m.dx; v.y += m.dy; }
        }
        if (m.dx) b.velocity.x = 0;
        if (m.dy) b.velocity.y = 0;
        b.updateCenter?.();
        updateSpriteDepth(chair, chair.elevation || 0);
        moved++;
    }
    return moved;
}

// Update swivel chair rotation based on movement
export function updateSwivelChairRotation() {
    if (!window.chairs) return;

    // Ensure we have a valid game reference
    const game = gameRef || window.game;
    if (!game) return; // Silently return if no game reference

    keepPushablesInView(); // a push never leaves a chair behind a back wall

    window.chairs.forEach(chair => {
        if (!chair.hasWheels || !chair.body) return;
        
        // Update chair depth based on current position (for all chairs with wheels)
        updateSpriteDepth(chair, chair.elevation || 0);
        
        // Only process rotation for swivel chairs; a sat-on chair turns with its sitter (seating.js)
        if (!chair.isSwivelChair || chair.seatedBy) return;
        
        // Calculate movement speed
        const velocity = Math.sqrt(
            chair.body.velocity.x * chair.body.velocity.x + 
            chair.body.velocity.y * chair.body.velocity.y
        );
        
        // Update rotation speed based on movement
        if (velocity > 10) {
            // Chair is moving - increase rotation speed (slower acceleration)
            chair.rotationSpeed = Math.min(chair.rotationSpeed + 0.01, chair.maxRotationSpeed);
            
            // If no spin direction set, set a default one for testing
            if (chair.spinDirection === 0) {
                chair.spinDirection = 1; // Default to clockwise
            }
        } else {
            // Chair is slowing down - decrease rotation speed (slower deceleration)
            chair.rotationSpeed = Math.max(chair.rotationSpeed - 0.005, 0);
            
            // Reset spin direction when chair stops moving
            if (chair.rotationSpeed < 0.01) {
                chair.spinDirection = 0;
            }
        }
        
        // Update frame based on rotation speed and direction
        if (chair.rotationSpeed > 0.01) {
            // Apply spin direction to rotation
            const rotationDelta = chair.rotationSpeed * chair.spinDirection;
            chair.currentFrame += rotationDelta;
            
            // Handle frame wrapping (8 frames total: 0-7)
            if (chair.currentFrame >= 8) {
                chair.currentFrame = 0; // Loop back to first frame
            } else if (chair.currentFrame < 0) {
                chair.currentFrame = 7; // Loop back to last frame (for counter-clockwise)
            }
            
            // Set the texture based on current frame and prop type
            const frameIndex = Math.floor(chair.currentFrame) + 1; // Convert to 1-based index

            // Derive the rotation base by stripping the trailing frame number from the
            // original texture (e.g. "crash-cart-rotate1" -> "crash-cart-rotate"). This
            // works for every "<base>-rotate<N>" prop: exec/white chairs, crash cart, etc.
            const base = chair.originalTexture
                ? chair.originalTexture.replace(/\d+$/, '')
                : 'chair-exec-rotate';
            const newTexture = `${base}${frameIndex}`;
            
            // Check if texture exists before setting
            if (game.textures.exists(newTexture)) {
                chair.setTexture(newTexture);
            } else {
                console.warn(`Texture not found: ${newTexture}`);
            }
        }
    });
}

// Reusable function to update sprite depth based on Y position and elevation
export function updateSpriteDepth(sprite, elevation = 0) {
    if (!sprite || !sprite.active) return;
    
    // Get the bottom of the sprite (feet position)
    const spriteBottomY = sprite.y + (sprite.height * sprite.scaleY);
    
    // Calculate depth: world Y position + layer offset + elevation
    const spriteDepth = spriteBottomY + 0.5 + elevation;
    
    // Set the sprite depth
    sprite.setDepth(spriteDepth);
}

// Export for global access (guarded: back-wall-tap.js imports this module in node tests)
if (typeof window !== 'undefined') {
    window.setupChairCollisions = setupChairCollisions;
    window.setupExistingChairsWithNewRoom = setupExistingChairsWithNewRoom;
    window.calculateChairSpinDirection = calculateChairSpinDirection;
    window.updateSwivelChairRotation = updateSwivelChairRotation;
    window.updateSpriteDepth = updateSpriteDepth;
}
